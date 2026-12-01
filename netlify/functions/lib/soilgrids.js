/**
 * SoilGrids (ISRIC) — Radar Edáfico vía WCS (sin REST).
 * Docs: https://docs.isric.org/globaldata/soilgrids/wcs.html
 * WebDAV (referencia): https://files.isric.org/soilgrids/latest/data/
 *
 * Coberturas: {prop}_{depth}_{Q0.05|Q0.5|Q0.95}
 * NoData oficial Int16: -32768. En salida EPSG:4326 del WCS, 0 suele ser relleno de hueco Homolosine.
 */

'use strict';

const crypto = require('crypto');
const https = require('https');
const dns = require('dns');

try {
  if (typeof dns.setDefaultResultOrder === 'function') {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch (eDns) {
  /* ignore */
}

/**
 * geotiff@2 + quick-lru@6 son ESM-only.
 * En Netlify, require('geotiff') rompe con:
 *   require() of ES Module .../quick-lru/index.js ... not supported
 * Usar import() dinámico (mismo patrón que radar-pilot-render.js).
 */
let geotiffLoadPromise = null;
function loadGeoTIFF() {
  if (!geotiffLoadPromise) {
    geotiffLoadPromise = import('geotiff').then((mod) => {
      // Namespace ESM: fromArrayBuffer vive en el módulo, no en default.
      if (mod && typeof mod.fromArrayBuffer === 'function') return mod;
      if (mod && mod.default && typeof mod.default.fromArrayBuffer === 'function') {
        return mod.default;
      }
      return mod;
    });
  }
  return geotiffLoadPromise;
}

const WCS_MAP_BASE = 'https://maps.isric.org/mapserv';
const SOURCE_LABEL = 'SoilGrids – ISRIC';
const LICENSE = 'CC BY 4.0';
const VERSION_HINT = '2.0';
const METHOD = 'wcs_polygon_pixels';
const METHOD_FAST = 'wcs_polygon_pixels_fast';

/** NoData oficial SoilGrids (Int16). */
const NODATA_OFFICIAL = -32768;

/** Tope de búsqueda de píxeles externos al polígono (m). */
const FALLBACK_MAX_M = 500;
/** Máx. vecinos externos a agregar (mediana). */
const FALLBACK_MAX_PIXELS = 9;

const DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];
const FAST_DEPTHS = ['0-5cm', '5-15cm', '15-30cm'];
const QUANTILES = ['Q0.05', 'Q0.5', 'Q0.95'];

const DEPTH_THICKNESS_M = {
  '0-5cm': 0.05,
  '5-15cm': 0.1,
  '15-30cm': 0.15,
  '30-60cm': 0.3,
  '60-100cm': 0.4,
  '100-200cm': 1.0
};

/**
 * Factores SoilGrids → unidad agronómica (raw / div).
 * Fuente: metadatos ISRIC / soilDB fetchSoilGrids (mapped units).
 */
const CONVERT = {
  phh2o: { div: 10, unit: 'pH', label: 'pH en agua', mapped: 'pH×10' },
  cec: { div: 10, unit: 'cmol(+)/kg', label: 'CIC a pH 7', mapped: 'mmol(c)/kg' },
  soc: { div: 100, unit: '%', label: 'Carbono orgánico', mapped: 'dg/kg → %' },
  nitrogen: { div: 1000, unit: '%', label: 'Nitrógeno total', mapped: 'cg/kg → %' },
  sand: { div: 10, unit: '%', label: 'Arena', mapped: 'g/kg×0.1' },
  silt: { div: 10, unit: '%', label: 'Limo', mapped: 'g/kg×0.1' },
  clay: { div: 10, unit: '%', label: 'Arcilla', mapped: 'g/kg×0.1' },
  bdod: { div: 100, unit: 'g/cm³', label: 'Densidad aparente', mapped: 'cg/cm³' },
  cfvo: { div: 10, unit: '% vol.', label: 'Fragmentos gruesos', mapped: 'cm³/dm³×0.1' },
  wv0010: { div: 10, unit: '% vol.', label: 'Retención agua 10 kPa', mapped: '0.1 vol%' },
  wv0033: { div: 10, unit: '% vol.', label: 'Retención agua 33 kPa', mapped: '0.1 vol%' },
  wv1500: { div: 10, unit: '% vol.', label: 'Retención agua 1500 kPa', mapped: '0.1 vol%' }
};

const CORE_PROPERTIES = [
  'phh2o',
  'cec',
  'soc',
  'nitrogen',
  'sand',
  'silt',
  'clay',
  'bdod',
  'cfvo'
];

const WATER_PROPERTIES = ['wv0010', 'wv0033', 'wv1500'];
const ALL_PROPERTIES = CORE_PROPERTIES.concat(WATER_PROPERTIES);

function normalizePolygon(polygon) {
  if (!Array.isArray(polygon)) return [];
  return polygon
    .map((pt) => {
      if (Array.isArray(pt) && pt.length >= 2) {
        const a = Number(pt[0]);
        const b = Number(pt[1]);
        if (Math.abs(a) <= 90 && Math.abs(b) <= 180) return { lat: a, lng: b };
        if (Math.abs(b) <= 90 && Math.abs(a) <= 180) return { lat: b, lng: a };
        return { lat: a, lng: b };
      }
      if (pt && typeof pt === 'object') {
        const lat = Number(pt.lat != null ? pt.lat : pt.latitude);
        const lng = Number(pt.lng != null ? pt.lng : pt.lon != null ? pt.lon : pt.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
      }
      return null;
    })
    .filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

function polygonHash(polygon) {
  const norm = normalizePolygon(polygon).map((p) => [
    Number(p.lat.toFixed(6)),
    Number(p.lng.toFixed(6))
  ]);
  return crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex').slice(0, 24);
}

function ringAreaHa(ring) {
  if (!ring || ring.length < 3) return 0;
  const R = 6378137;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum +=
      ((b.lng * Math.PI) / 180 - (a.lng * Math.PI) / 180) *
      (2 + Math.sin((a.lat * Math.PI) / 180) + Math.sin((b.lat * Math.PI) / 180));
  }
  const m2 = Math.abs((sum * R * R) / 2);
  return m2 / 10000;
}

function pointInPolygon(lat, lng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i].lat;
    const xi = ring[i].lng;
    const yj = ring[j].lat;
    const xj = ring[j].lng;
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function bboxOf(ring) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of ring) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  return { minLat, maxLat, minLng, maxLng };
}

function centroid(ring) {
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p.lng;
    y += p.lat;
  }
  return { lat: y / ring.length, lng: x / ring.length };
}

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distancia en m al segmento (proyección local equirectangular). */
function distPointToSegmentM(lat, lng, a, b) {
  const lat0 = (((a.lat + b.lat + lat) / 3) * Math.PI) / 180;
  const mPerDegLat = 111320;
  const mPerDegLng = Math.max(1e-6, 111320 * Math.cos(lat0));
  const ax = a.lng * mPerDegLng;
  const ay = a.lat * mPerDegLat;
  const bx = b.lng * mPerDegLng;
  const by = b.lat * mPerDegLat;
  const px = lng * mPerDegLng;
  const py = lat * mPerDegLat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 < 1e-12 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 0 si está dentro; si no, distancia mínima al borde del polígono (m). */
function distanceToPolygonM(lat, lng, ring) {
  if (!ring || ring.length < 3) return null;
  if (pointInPolygon(lat, lng, ring)) return 0;
  let minD = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const d = distPointToSegmentM(lat, lng, ring[i], ring[(i + 1) % ring.length]);
    if (d < minD) minD = d;
  }
  return Number.isFinite(minD) ? minD : null;
}

function round1(n) {
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 10) / 10;
}

/**
 * Bbox WCS con padding.
 * Importante: ventanas muy chicas en EPSG:4326 pueden caer enteras en el
 * relleno 0 del Homolosine interrumpido (WCS). Mínimo ~0.1° (~11 km) de lado.
 */
function wcsBboxFromRing(ring, padDeg) {
  const bb = bboxOf(ring);
  const pad = Number.isFinite(padDeg) ? padDeg : 0.01;
  let west = bb.minLng - pad;
  let east = bb.maxLng + pad;
  let south = bb.minLat - pad;
  let north = bb.maxLat + pad;
  const minSpan = 0.1; // ~11 km — evita ventanas todo-cero por huecos Homolosine
  if (east - west < minSpan) {
    const c = (west + east) / 2;
    west = c - minSpan / 2;
    east = c + minSpan / 2;
  }
  if (north - south < minSpan) {
    const c = (south + north) / 2;
    south = c - minSpan / 2;
    north = c + minSpan / 2;
  }
  const fmt = (n) => Number(n).toFixed(6);
  return {
    west: Number(fmt(west)),
    east: Number(fmt(east)),
    south: Number(fmt(south)),
    north: Number(fmt(north))
  };
}

function coverageId(prop, depth, quantile) {
  return String(prop) + '_' + String(depth) + '_' + String(quantile);
}

function wcsUrl(prop, depth, quantile, bbox) {
  const cov = coverageId(prop, depth, quantile);
  const params = new URLSearchParams({
    map: '/map/' + prop + '.map',
    SERVICE: 'WCS',
    VERSION: '2.0.1',
    REQUEST: 'GetCoverage',
    COVERAGEID: cov,
    FORMAT: 'image/tiff',
    SUBSETTINGCRS: 'http://www.opengis.net/def/crs/EPSG/0/4326',
    OUTPUTCRS: 'http://www.opengis.net/def/crs/EPSG/0/4326'
  });
  // SUBSET repetido: URLSearchParams no duplica bien → armar a mano
  return (
    WCS_MAP_BASE +
    '?' +
    params.toString() +
    '&SUBSET=long(' +
    bbox.west +
    ',' +
    bbox.east +
    ')&SUBSET=lat(' +
    bbox.south +
    ',' +
    bbox.north +
    ')'
  );
}

function httpsGetBuffer(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          Accept: 'image/tiff,*/*',
          'User-Agent': 'NutriPlantPRO-RadarEdafico/1.0',
          Connection: 'close'
        },
        timeout: timeoutMs,
        family: 4
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            buffer: Buffer.concat(chunks),
            contentType: String((res.headers && res.headers['content-type']) || '')
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('SoilGrids WCS timeout'));
    });
    req.on('error', (err) => {
      reject(new Error('SoilGrids WCS red: ' + (err && err.message ? err.message : String(err))));
    });
  });
}

/**
 * Válido según metadatos (NoData oficial / GDAL).
 * El 0 NO se descarta aquí: según ISRIC NoData es −32768.
 * El relleno Homolosine WCS→4326 (0) se filtra después al elegir mediana.
 */
function isMetadataValidRaw(raw, gdalNoData) {
  if (raw == null || !Number.isFinite(Number(raw))) return false;
  const v = Number(raw);
  if (v === NODATA_OFFICIAL) return false;
  if (gdalNoData != null && Number.isFinite(Number(gdalNoData)) && v === Number(gdalNoData)) {
    return false;
  }
  return true;
}

function preferNonZero(samples) {
  const nz = (samples || []).filter((s) => s && Number(s.raw) !== 0);
  return nz.length ? nz : samples || [];
}

function buildSamplingMeta(ring, usedSamples, mode, extras) {
  const ex = extras || {};
  const pixels = (usedSamples || []).map((s) => ({
    lat: round4(s.lat),
    lng: round4(s.lng),
    role: s.role || (mode === 'interior' ? 'interior' : 'exterior'),
    distance_m: round1(s.distance_m != null ? s.distance_m : 0),
    raw: s.raw
  }));
  const dists = pixels.map((p) => p.distance_m).filter((d) => d != null && Number.isFinite(d));
  const ringOut = (ring || []).map((p) => ({ lat: round4(p.lat), lng: round4(p.lng) }));
  return {
    mode: mode,
    max_search_m: FALLBACK_MAX_M,
    resolution_m: 250,
    pixels_interior: ex.pixels_interior != null ? ex.pixels_interior : pixels.filter((p) => p.role === 'interior').length,
    pixels_exterior_used: ex.pixels_exterior_used != null ? ex.pixels_exterior_used : pixels.filter((p) => p.role === 'exterior').length,
    pixels_exterior_candidates_500m: ex.pixels_exterior_candidates_500m != null ? ex.pixels_exterior_candidates_500m : 0,
    pixels_bbox_metadata_valid: ex.pixels_bbox_metadata_valid != null ? ex.pixels_bbox_metadata_valid : 0,
    zeros_seen_bbox: ex.zeros_seen_bbox != null ? ex.zeros_seen_bbox : 0,
    zero_policy:
      'Metadatos: NoData=−32768 (0 no es NoData). Para la mediana se prefieren ≠0; si solo hay 0 (posible relleno Homolosine WCS→4326), no se inventa valor.',
    distance_min_m: dists.length ? round1(Math.min.apply(null, dists)) : null,
    distance_max_m: dists.length ? round1(Math.max.apply(null, dists)) : null,
    polygon_ring: ringOut,
    pixels: pixels
  };
}

/**
 * Lee GeoTIFF WCS y junta valores de píxeles cuyo centro intersecta el polígono.
 * Si no hay usable dentro: vecinos externos ≤ 500 m al borde (máx. 9).
 */
async function extractPolygonValuesFromTiff(buffer, ring) {
  const GeoTIFF = await loadGeoTIFF();
  const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const tiff = await GeoTIFF.fromArrayBuffer(ab);
  const image = await tiff.getImage();
  const width = image.getWidth();
  const height = image.getHeight();
  const gdalNoData = image.getGDALNoData ? image.getGDALNoData() : null;
  const origin = image.getOrigin();
  const resolution = image.getResolution();
  const rasters = await image.readRasters();
  const data = rasters[0];

  const originX = origin[0];
  const originY = origin[1];
  const dx = resolution[0];
  const dy = resolution[1];

  const interior = [];
  const exterior = [];
  let zerosSeen = 0;
  let bboxMetaValid = 0;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const raw = data[row * width + col];
      if (!isMetadataValidRaw(raw, gdalNoData)) continue;
      bboxMetaValid += 1;
      const v = Number(raw);
      if (v === 0) zerosSeen += 1;
      const lng = originX + (col + 0.5) * dx;
      const lat = originY + (row + 0.5) * dy;
      const dist = distanceToPolygonM(lat, lng, ring);
      const sample = {
        lat,
        lng,
        raw: v,
        distance_m: dist == null ? null : dist,
        role: dist === 0 ? 'interior' : 'exterior'
      };
      if (sample.role === 'interior') interior.push(sample);
      else if (dist != null && dist <= FALLBACK_MAX_M) exterior.push(sample);
    }
  }

  const interiorUsable = preferNonZero(interior);
  if (interiorUsable.length) {
    const sampling = buildSamplingMeta(ring, interiorUsable, 'interior', {
      pixels_interior: interiorUsable.length,
      pixels_exterior_used: 0,
      pixels_exterior_candidates_500m: exterior.length,
      pixels_bbox_metadata_valid: bboxMetaValid,
      zeros_seen_bbox: zerosSeen
    });
    return {
      samples: interiorUsable,
      pixels_used: interiorUsable.length,
      pixels_bbox_valid: bboxMetaValid,
      used_bbox_fallback: false,
      sampling,
      nodata_official: NODATA_OFFICIAL,
      gdal_nodata: gdalNoData
    };
  }

  const exteriorUsable = preferNonZero(exterior);
  exteriorUsable.sort((a, b) => (a.distance_m || 0) - (b.distance_m || 0));
  const take = exteriorUsable.slice(0, Math.min(FALLBACK_MAX_PIXELS, exteriorUsable.length));

  if (!take.length) {
    const sampling = buildSamplingMeta(ring, [], 'unavailable', {
      pixels_interior: 0,
      pixels_exterior_used: 0,
      pixels_exterior_candidates_500m: exterior.length,
      pixels_bbox_metadata_valid: bboxMetaValid,
      zeros_seen_bbox: zerosSeen
    });
    sampling.reason_code = 'no_usable_pixels_within_search_radius';
    sampling.reason =
      'Sin píxeles usables en el predio ni ≤' +
      FALLBACK_MAX_M +
      ' m del borde (bbox con ' +
      bboxMetaValid +
      ' válidos por metadato; ceros vistos: ' +
      zerosSeen +
      '; candidatos ≤' +
      FALLBACK_MAX_M +
      ' m: ' +
      exterior.length +
      '). Causas típicas: georreferenciación WCS→EPSG:4326 / hueco Homolosine, NoData (−32768) o solo relleno 0. No se busca más lejos.';
    sampling.reason_en =
      'No usable pixels inside the field or within ' +
      FALLBACK_MAX_M +
      ' m of the edge (bbox has ' +
      bboxMetaValid +
      ' metadata-valid cells; zeros seen: ' +
      zerosSeen +
      '; candidates ≤' +
      FALLBACK_MAX_M +
      ' m: ' +
      exterior.length +
      '). Typical causes: WCS→EPSG:4326 georeferencing / Homolosine gap, NoData (−32768), or non-usable 0 fill. Search is not extended farther.';
    return {
      samples: [],
      pixels_used: 0,
      pixels_bbox_valid: bboxMetaValid,
      used_bbox_fallback: true,
      sampling,
      nodata_official: NODATA_OFFICIAL,
      gdal_nodata: gdalNoData
    };
  }

  const sampling = buildSamplingMeta(ring, take, 'exterior_fallback', {
    pixels_interior: 0,
    pixels_exterior_used: take.length,
    pixels_exterior_candidates_500m: exterior.length,
    pixels_bbox_metadata_valid: bboxMetaValid,
    zeros_seen_bbox: zerosSeen
  });
  return {
    samples: take,
    pixels_used: take.length,
    pixels_bbox_valid: bboxMetaValid,
    used_bbox_fallback: true,
    sampling,
    nodata_official: NODATA_OFFICIAL,
    gdal_nodata: gdalNoData
  };
}

function median(nums) {
  if (!nums || !nums.length) return null;
  const a = nums.slice().sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  if (a.length % 2) return a[mid];
  return (a[mid - 1] + a[mid]) / 2;
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  const runners = [];
  const n = Math.max(1, Math.min(concurrency || 4, items.length || 1));
  for (let r = 0; r < n; r++) {
    runners.push(
      (async () => {
        while (idx < items.length) {
          const i = idx++;
          results[i] = await worker(items[i], i);
        }
      })()
    );
  }
  await Promise.all(runners);
  return results;
}

async function fetchWcsCoverage(prop, depth, quantile, bbox, timeoutMs) {
  const url = wcsUrl(prop, depth, quantile, bbox);
  const { status, buffer, contentType } = await httpsGetBuffer(url, timeoutMs || 20000);
  if (status < 200 || status >= 300) {
    const err = new Error('SoilGrids WCS HTTP ' + status + ' (' + coverageId(prop, depth, quantile) + ')');
    err.status = status;
    throw err;
  }
  const head = buffer.slice(0, 200).toString('utf8');
  if (/Exception|ServiceException|error/i.test(head) || (contentType && /xml|html/i.test(contentType) && buffer[0] !== 0x49)) {
    const err = new Error(
      'SoilGrids WCS excepción (' + coverageId(prop, depth, quantile) + '): ' + head.replace(/\s+/g, ' ').slice(0, 160)
    );
    throw err;
  }
  // TIFF magic II* or MM*
  if (!(buffer[0] === 0x49 && buffer[1] === 0x49) && !(buffer[0] === 0x4d && buffer[1] === 0x4d)) {
    throw new Error('SoilGrids WCS no devolvió GeoTIFF (' + coverageId(prop, depth, quantile) + ')');
  }
  return buffer;
}

function convertRaw(prop, raw) {
  if (raw == null || !Number.isFinite(Number(raw))) return null;
  const meta = CONVERT[prop];
  if (!meta) return { raw: Number(raw), value: Number(raw), unit: '', label: prop };
  return {
    raw: Number(raw),
    value: Number(raw) / meta.div,
    unit: meta.unit,
    label: meta.label
  };
}

function round4(n) {
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 10000) / 10000;
}

function finishQuantileBlock(prop, rawByQ, pixelsUsed) {
  const raw05 = rawByQ['Q0.05'];
  const raw50 = rawByQ['Q0.5'];
  const raw95 = rawByQ['Q0.95'];
  if (!Number.isFinite(raw50)) return null;
  const c50 = convertRaw(prop, raw50);
  const c05 = convertRaw(prop, raw05);
  const c95 = convertRaw(prop, raw95);
  return {
    raw_q05: Number.isFinite(raw05) ? raw05 : null,
    raw_q50: raw50,
    raw_q95: Number.isFinite(raw95) ? raw95 : null,
    q05: c05 ? round4(c05.value) : null,
    q50: c50 ? round4(c50.value) : null,
    q95: c95 ? round4(c95.value) : null,
    unit: (CONVERT[prop] && CONVERT[prop].unit) || '',
    label: (CONVERT[prop] && CONVERT[prop].label) || prop,
    samples: pixelsUsed || 0
  };
}

/** Clasificación textural USDA simplificada (sand/silt/clay en %). */
function usdaTextureClass(sand, silt, clay) {
  if (![sand, silt, clay].every((v) => Number.isFinite(v))) return null;
  const s = sand;
  const si = silt;
  const c = clay;
  if (c >= 40 && s <= 45 && si < 40) return 'Arcilloso';
  if (c >= 40 && si >= 40) return 'Arcillo limoso';
  if (c >= 35 && s > 45) return 'Arcillo arenoso';
  if (c >= 27 && c < 40 && s > 20 && s <= 45) return 'Franco arcilloso';
  if (c >= 27 && c < 40 && s <= 20) return 'Franco arcillo limoso';
  if (c >= 20 && c < 35 && si < 28 && s > 45) return 'Franco arcillo arenoso';
  if (c < 20 && s >= 85 && si + 1.5 * c < 15) return 'Arenoso';
  if (c < 15 && s >= 70 && s < 85 && si + 1.5 * c >= 15 && si + 2 * c < 30) return 'Areno francoso';
  if (c < 7 && si < 50 && s >= 85) return 'Arenoso';
  if (c < 27 && si >= 50 && c >= 12) return 'Franco limoso';
  if (si >= 80 && c < 12) return 'Limoso';
  if (c >= 7 && c < 27 && si >= 28 && si < 50 && s < 52) return 'Franco';
  if (c < 20 && si < 28 && s >= 52) return 'Franco arenoso';
  if (c >= 20 && c < 27 && s > 45 && si < 28) return 'Franco arenoso';
  if (c < 12 && si >= 50 && si < 80) return 'Franco limoso';
  return 'Franco';
}

function normalizeTextureTriplet(sand, silt, clay) {
  if (![sand, silt, clay].every((v) => Number.isFinite(v))) {
    return { sand, silt, clay, normalized: false };
  }
  const sum = sand + silt + clay;
  if (sum <= 0) return { sand, silt, clay, normalized: false };
  if (Math.abs(sum - 100) < 0.6) return { sand, silt, clay, normalized: false, sum };
  return {
    sand: round4((sand / sum) * 100),
    silt: round4((silt / sum) * 100),
    clay: round4((clay / sum) * 100),
    normalized: true,
    sum_before: round4(sum)
  };
}

function buildDerivedForDepth(props) {
  const sand = props.sand && props.sand.q50;
  const silt = props.silt && props.silt.q50;
  const clay = props.clay && props.clay.q50;
  const tex = normalizeTextureTriplet(sand, silt, clay);
  const texture_class = usdaTextureClass(tex.sand, tex.silt, tex.clay);

  const w10 = props.wv0010 && props.wv0010.q50;
  const w33 = props.wv0033 && props.wv0033.q50;
  const w1500 = props.wv1500 && props.wv1500.q50;

  const awc_10_1500 =
    Number.isFinite(w10) && Number.isFinite(w1500) ? round4(Math.max(0, w10 - w1500)) : null;
  const awc_33_1500 =
    Number.isFinite(w33) && Number.isFinite(w1500) ? round4(Math.max(0, w33 - w1500)) : null;

  return {
    texture: {
      sand: tex.sand,
      silt: tex.silt,
      clay: tex.clay,
      class_usda: texture_class,
      fractions_normalized: !!tex.normalized,
      sum_before: tex.sum_before != null ? tex.sum_before : tex.sum
    },
    water: {
      awc_10_1500_vol_pct: awc_10_1500,
      awc_33_1500_vol_pct: awc_33_1500,
      note: 'Indicadores derivados por NutriPlant PRO a partir de retenciones SoilGrids.'
    }
  };
}

function attachWaterLamina(depthKey, derived) {
  const thick = DEPTH_THICKNESS_M[depthKey];
  if (!derived || !derived.water || !Number.isFinite(thick)) return derived;
  const w = derived.water;
  const lam = (volPct) =>
    Number.isFinite(volPct) ? round4((volPct / 100) * thick * 1000) : null;
  w.lamina_awc_10_1500_mm = lam(w.awc_10_1500_vol_pct);
  w.lamina_awc_33_1500_mm = lam(w.awc_33_1500_vol_pct);
  w.thickness_m = thick;
  return derived;
}

function buildInterpretations(byDepth) {
  const top = byDepth['0-5cm'] || byDepth['5-15cm'] || Object.values(byDepth)[0];
  if (!top || !top.properties) return [];
  const p = top.properties;
  const notes = [];
  const ph = p.phh2o && p.phh2o.q50;
  if (Number.isFinite(ph)) {
    if (ph < 5.5) {
      notes.push(
        'pH ácido en superficie: posible limitante para algunos cultivos; confirmar con laboratorio.'
      );
    } else if (ph > 7.8) {
      notes.push(
        'pH alcalino en superficie: vigilar disponibilidad de micronutrientes; confirmar con laboratorio.'
      );
    } else notes.push('pH superficial en rango moderado según estimación SoilGrids.');
  }
  const cec = p.cec && p.cec.q50;
  if (Number.isFinite(cec)) {
    if (cec < 10) notes.push('CIC estimada baja: menor capacidad de retención de bases.');
    else if (cec > 25) notes.push('CIC estimada alta: buena retención de nutrientes a pH 7 (estimación).');
  }
  const soc = p.soc && p.soc.q50;
  if (Number.isFinite(soc)) {
    if (soc < 0.8) notes.push('Carbono orgánico estimado bajo (no equivale directamente a materia orgánica).');
    else if (soc > 2) notes.push('Carbono orgánico estimado relativamente alto.');
  }
  const tex = top.derived && top.derived.texture && top.derived.texture.class_usda;
  if (tex) notes.push('Textura estimada USDA (superficie): ' + tex + '.');
  notes.push(
    'El nitrógeno total no representa N disponible. No formular fertilización solo con estas estimaciones.'
  );
  return notes;
}

/**
 * Consulta WCS SoilGrids para el polígono: píxeles que intersectan + agregación mediana.
 */
async function queryPolygonSoilGrids(polygon, options) {
  const opts = options || {};
  const ring = normalizePolygon(polygon);
  if (ring.length < 3) {
    const err = new Error('Polígono inválido (mínimo 3 vértices)');
    err.code = 'bad_polygon';
    throw err;
  }

  const wantDepths = opts.depths || DEPTHS;
  const includeWater = opts.includeWater !== false;
  const wantProps =
    Array.isArray(opts.properties) && opts.properties.length
      ? opts.properties.slice()
      : includeWater
        ? ALL_PROPERTIES.slice()
        : CORE_PROPERTIES.slice();
  const wantQuantiles =
    opts.quantiles === false
      ? ['Q0.5']
      : Array.isArray(opts.values) && opts.values.length
        ? opts.values.slice()
        : QUANTILES.slice();

  const areaHa = ringAreaHa(ring);
  const hash = polygonHash(ring);
  const bbox = wcsBboxFromRing(ring, opts.padDeg);
  const timeoutMs = Math.min(Math.max(parseInt(opts.timeoutMs, 10) || 18000, 5000), 55000);
  const concurrency = Math.min(Math.max(parseInt(opts.concurrency, 10) || 6, 2), 10);

  const jobs = [];
  for (const prop of wantProps) {
    for (const depth of wantDepths) {
      for (const q of wantQuantiles) {
        jobs.push({ prop, depth, quantile: q });
      }
    }
  }

  const warnings = [];
  const providerErrors = [];
  let anyFallback = false;
  let maxPixelsUsed = 0;

  // rawStore[depth][prop][quantile] = number
  const rawStore = {};
  for (const d of wantDepths) {
    rawStore[d] = {};
    for (const p of wantProps) rawStore[d][p] = {};
  }
  const pixelsByKey = {};

  const results = await mapPool(jobs, concurrency, async (job) => {
    try {
      const buf = await fetchWcsCoverage(job.prop, job.depth, job.quantile, bbox, timeoutMs);
      const extracted = await extractPolygonValuesFromTiff(buf, ring);
      const raws = extracted.samples.map((s) => s.raw);
      const med = median(raws);
      return { ok: true, job, med, extracted };
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      return { ok: false, job, error: msg };
    }
  });

  let okCount = 0;
  let samplingAgg = null;
  let unavailableCount = 0;
  for (const r of results) {
    if (!r || !r.ok) {
      if (r && r.error) providerErrors.push(r.error);
      continue;
    }
    okCount += 1;
    const { job, med, extracted } = r;
    if (extracted.used_bbox_fallback) anyFallback = true;
    if (extracted.pixels_used > maxPixelsUsed) maxPixelsUsed = extracted.pixels_used;
    if (extracted.sampling) {
      const s = extracted.sampling;
      if (s.mode === 'unavailable') unavailableCount += 1;
      if (!samplingAgg) samplingAgg = s;
      else if (samplingAgg.mode === 'interior' && s.mode === 'interior') {
        if ((s.pixels_interior || 0) > (samplingAgg.pixels_interior || 0)) samplingAgg = s;
      } else if (samplingAgg.mode !== 'exterior_fallback' && s.mode === 'exterior_fallback') {
        samplingAgg = s;
      } else if (samplingAgg.mode === 'exterior_fallback' && s.mode === 'exterior_fallback') {
        if ((s.pixels_exterior_used || 0) > (samplingAgg.pixels_exterior_used || 0)) samplingAgg = s;
      } else if (samplingAgg.mode === 'unavailable' && s.mode !== 'unavailable') {
        samplingAgg = s;
      }
    }
    if (Number.isFinite(med)) {
      rawStore[job.depth][job.prop][job.quantile] = med;
      const key = job.prop + '|' + job.depth;
      pixelsByKey[key] = Math.max(pixelsByKey[key] || 0, extracted.pixels_used);
    }
  }

  if (!okCount) {
    const err = new Error(
      providerErrors[0] || 'SoilGrids WCS no respondió. Intenta de nuevo en unos minutos.'
    );
    err.code = 'soilgrids_unavailable';
    err.warnings = warnings;
    throw err;
  }

  if (okCount < jobs.length) {
    warnings.push(
      'Algunas coberturas WCS no respondieron (' +
        (jobs.length - okCount) +
        '/' +
        jobs.length +
        '); se muestran las disponibles.'
    );
  }
  if (samplingAgg && samplingAgg.mode === 'exterior_fallback') {
    warnings.push(
      'Sin píxeles útiles dentro del polígono: se usaron ' +
        (samplingAgg.pixels_exterior_used || 0) +
        ' píxeles externos (≤' +
        FALLBACK_MAX_M +
        ' m del borde; dist. ' +
        (samplingAgg.distance_min_m != null ? samplingAgg.distance_min_m : '—') +
        '–' +
        (samplingAgg.distance_max_m != null ? samplingAgg.distance_max_m : '—') +
        ' m). Datos de superficies externas al predio.'
    );
  } else if (anyFallback) {
    warnings.push(
      'Algunas coberturas usaron píxeles externos (≤' +
        FALLBACK_MAX_M +
        ' m) porque el interior no tenía valor usable.'
    );
  }
  if (unavailableCount > 0 && (!samplingAgg || samplingAgg.mode === 'unavailable')) {
    warnings.push(
      'Información no disponible: no hay píxeles SoilGrids usables dentro del polígono ni en un radio de ' +
        FALLBACK_MAX_M +
        ' m desde el borde. Suele deberse a georreferenciación/proyección (huecos del mosaico Homolosine al pedir WCS en EPSG:4326), NoData (−32768) o relleno 0 no usable. No se inventan valores más lejos de ' +
        FALLBACK_MAX_M +
        ' m.'
    );
  }
  if (samplingAgg && samplingAgg.mode === 'unavailable') {
    samplingAgg.reason_code = 'no_usable_pixels_within_search_radius';
    if (!samplingAgg.reason) {
      samplingAgg.reason =
        'Sin píxeles usables en el predio ni ≤' +
        FALLBACK_MAX_M +
        ' m del borde. Causas típicas: hueco Homolosine en WCS→EPSG:4326, NoData oficial (−32768), o cobertura ausente en esa zona. No se extiende la búsqueda más allá de ' +
        FALLBACK_MAX_M +
        ' m para no mezclar suelos lejanos.';
    }
    if (!samplingAgg.reason_en) {
      samplingAgg.reason_en =
        'No usable pixels inside the field or within ' +
        FALLBACK_MAX_M +
        ' m of the edge. Typical causes: Homolosine gap in WCS→EPSG:4326, official NoData (−32768), or missing coverage there. Search is not extended beyond ' +
        FALLBACK_MAX_M +
        ' m to avoid mixing distant soils.';
    }
  }

  const byDepth = {};
  for (const d of wantDepths) {
    const properties = {};
    for (const prop of wantProps) {
      const finished = finishQuantileBlock(
        prop,
        rawStore[d][prop],
        pixelsByKey[prop + '|' + d] || 0
      );
      if (finished) properties[prop] = finished;
    }
    let derived = buildDerivedForDepth(properties);
    derived = attachWaterLamina(d, derived);
    byDepth[d] = { properties, derived };
  }

  const hasAnyProp = Object.keys(byDepth).some(
    (d) => byDepth[d].properties && Object.keys(byDepth[d].properties).length
  );
  if (!hasAnyProp) {
    const err = new Error(
      'WCS respondió pero sin valores válidos (NoData) sobre el polígono. Revisa ubicación o intenta más tarde.'
    );
    err.code = 'soilgrids_nodata';
    throw err;
  }

  return {
    ok: true,
    source: SOURCE_LABEL,
    license: LICENSE,
    version: VERSION_HINT,
    method: opts.methodHint || METHOD,
    resolution_m: 250,
    polygon_hash: hash,
    area_ha: round4(areaHa),
    bbox_wcs: bbox,
    sample_points: [centroid(ring)],
    sample_points_requested: 1,
    sample_points_ok: 1,
    pixels_approx: Math.max(0, maxPixelsUsed),
    pixels_intersecting: maxPixelsUsed,
    sampling: samplingAgg || null,
    nodata_policy: {
      official: NODATA_OFFICIAL,
      metadata_accepts_zero: true,
      median_prefers_nonzero: true,
      fallback_max_m: FALLBACK_MAX_M,
      note:
        'NoData oficial −32768. El 0 no es NoData en metadatos; si solo hay 0 se trata como relleno Homolosine WCS→4326 y no se usa. Fallback externo ≤' +
        FALLBACK_MAX_M +
        ' m del borde.'
    },
    aggregation: 'median_of_intersecting_or_near_pixels',
    queried_at: new Date().toISOString(),
    properties_queried: wantProps,
    depths: wantDepths,
    quantiles_queried: wantQuantiles,
    by_depth: byDepth,
    interpretations: buildInterpretations(byDepth),
    warnings,
    attribution:
      'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.',
    note_uncertainty:
      'Q05/Q50/Q95 son cuantiles por píxel. Agregación = mediana de píxeles interiores; si no hay, externos ≤' +
      FALLBACK_MAX_M +
      ' m del borde. Un promedio de cuantiles no es un intervalo de predicción válido para toda la parcela. Se usa Q50 como valor central.'
  };
}

/** Path rápido Netlify: núcleo × 0–30 cm × Q50. */
async function queryPolygonSoilGridsFast(polygon, options) {
  return queryPolygonSoilGrids(polygon, {
    properties: CORE_PROPERTIES,
    depths: FAST_DEPTHS,
    includeWater: false,
    quantiles: false,
    values: ['Q0.5'],
    timeoutMs: (options && options.timeoutMs) || 12000,
    concurrency: (options && options.concurrency) || 6,
    methodHint: METHOD_FAST
  });
}

/**
 * Payload legible para APIs (complemento ChatGPT + Socio Admin).
 * Solo lectura de lo ya guardado en projects.data.radarEdafico.
 */
function formatRadarEdaficoForApi(cache, opts) {
  const o = opts || {};
  if (!cache || typeof cache !== 'object' || !cache.by_depth) {
    return {
      has_data: false,
      message:
        o.emptyMessage ||
        'Sin Radar Edáfico guardado en este proyecto. El usuario lo genera en Dashboard → Radar Satelital → Radar Edáfico (PRO).',
      note:
        'Caracterización predictiva SoilGrids–ISRIC (CC BY 4.0), ~250 m. Orientativo; no sustituye laboratorio ni sirve solo para formular fertilización.'
    };
  }

  const depths = Array.isArray(cache.depths) && cache.depths.length ? cache.depths : DEPTHS;
  const depthFilter = o.depth ? String(o.depth).replace(/\s+/g, '').toLowerCase() : null;
  const byDepth = {};
  const depthKeys = Object.keys(cache.by_depth || {});
  for (let i = 0; i < depthKeys.length; i++) {
    const d = depthKeys[i];
    if (depthFilter && String(d).replace(/\s+/g, '').toLowerCase() !== depthFilter) continue;
    const block = cache.by_depth[d] || {};
    const propsIn = block.properties || {};
    const properties = {};
    Object.keys(propsIn).forEach((key) => {
      const p = propsIn[key] || {};
      properties[key] = {
        label: p.label || (CONVERT[key] && CONVERT[key].label) || key,
        unit: p.unit || (CONVERT[key] && CONVERT[key].unit) || '',
        q50: p.q50 != null ? p.q50 : null,
        q05: p.q05 != null ? p.q05 : null,
        q95: p.q95 != null ? p.q95 : null,
        raw_q50: p.raw_q50 != null ? p.raw_q50 : null,
        raw_q05: p.raw_q05 != null ? p.raw_q05 : null,
        raw_q95: p.raw_q95 != null ? p.raw_q95 : null,
        samples: p.samples != null ? p.samples : null
      };
    });
    byDepth[d] = {
      properties,
      derived: block.derived || null
    };
  }

  return {
    has_data: true,
    source: cache.source || SOURCE_LABEL,
    license: cache.license || LICENSE,
    version: cache.version || VERSION_HINT,
    method: cache.method || null,
    resolution_m: cache.resolution_m != null ? cache.resolution_m : 250,
    polygon_hash: cache.polygon_hash || null,
    area_ha: cache.area_ha != null ? cache.area_ha : null,
    sample_points_ok: cache.sample_points_ok != null ? cache.sample_points_ok : null,
    sample_points_requested: cache.sample_points_requested != null ? cache.sample_points_requested : null,
    pixels_approx: cache.pixels_approx != null ? cache.pixels_approx : null,
    pixels_intersecting: cache.pixels_intersecting != null ? cache.pixels_intersecting : null,
    sampling: cache.sampling || null,
    nodata_policy: cache.nodata_policy || null,
    queried_at: cache.queried_at || cache.updated_at || null,
    updated_at: cache.updated_at || null,
    properties_queried: cache.properties_queried || null,
    depths,
    by_depth: byDepth,
    interpretations: Array.isArray(cache.interpretations) ? cache.interpretations : [],
    warnings: Array.isArray(cache.warnings) ? cache.warnings : [],
    attribution:
      cache.attribution ||
      'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.',
    note_uncertainty:
      cache.note_uncertainty ||
      'Q05/Q50/Q95 son cuantiles por píxel. Se usa Q50 como valor central. Orientativo; no sustituye laboratorio.',
    presentation_hint:
      'Didáctico: 1) fecha queried_at + área/píxeles/resolución + sampling (interior vs exterior ≤500 m, distancias, coords), 2) tabla por profundidad con Q50 (y Q05–Q95), 3) textura USDA y derivados hídricos NutriPlant, 4) atribución + limitaciones. Si sampling.mode=exterior_fallback, avisar que los datos son de superficies externas. Si unavailable: sin dato ≤500 m. No formular fertilización solo con esto. ≠ laboratorio.',
    note:
      'Solo lectura de resultados ya almacenados (projects.data.radarEdafico), incluido sampling (píxeles, distancias, anillo). No dispara consulta nueva a SoilGrids desde la API.'
  };
}

module.exports = {
  DEPTHS,
  FAST_DEPTHS,
  QUANTILES,
  CONVERT,
  CORE_PROPERTIES,
  WATER_PROPERTIES,
  ALL_PROPERTIES,
  SOURCE_LABEL,
  LICENSE,
  NODATA_OFFICIAL,
  FALLBACK_MAX_M,
  METHOD,
  normalizePolygon,
  polygonHash,
  ringAreaHa,
  bboxOf,
  centroid,
  pointInPolygon,
  wcsBboxFromRing,
  convertRaw,
  usdaTextureClass,
  queryPolygonSoilGrids,
  queryPolygonSoilGridsFast,
  formatRadarEdaficoForApi
};
