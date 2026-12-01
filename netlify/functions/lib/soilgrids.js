/**
 * SoilGrids (ISRIC) — consulta REST + conversión/agregación para Radar Edáfico.
 * Docs: https://docs.isric.org/globaldata/soilgrids/
 * REST: https://rest.isric.org/soilgrids/v2.0/properties/query
 */

'use strict';

const crypto = require('crypto');
const https = require('https');
const dns = require('dns');

// En Netlify, fetch/undici a menudo cae con "fetch failed" (IPv6). Preferir IPv4 + https nativo.
try {
  if (typeof dns.setDefaultResultOrder === 'function') {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch (eDns) {
  /* ignore */
}

const REST_BASE = 'https://rest.isric.org/soilgrids/v2.0/properties/query';
const SOURCE_LABEL = 'SoilGrids – ISRIC';
const LICENSE = 'CC BY 4.0';
const VERSION_HINT = '2.0';

const DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];

const DEPTH_THICKNESS_M = {
  '0-5cm': 0.05,
  '5-15cm': 0.1,
  '15-30cm': 0.15,
  '30-60cm': 0.3,
  '60-100cm': 0.4,
  '100-200cm': 1.0
};

/** Divisor SoilGrids → unidad agronómica final (validar vs metadatos). */
const CONVERT = {
  phh2o: { div: 10, unit: 'pH', label: 'pH en agua' },
  cec: { div: 10, unit: 'cmol(+)/kg', label: 'CIC a pH 7' },
  soc: { div: 100, unit: '%', label: 'Carbono orgánico' },
  nitrogen: { div: 1000, unit: '%', label: 'Nitrógeno total' },
  sand: { div: 10, unit: '%', label: 'Arena' },
  silt: { div: 10, unit: '%', label: 'Limo' },
  clay: { div: 10, unit: '%', label: 'Arcilla' },
  bdod: { div: 100, unit: 'g/cm³', label: 'Densidad aparente' },
  cfvo: { div: 10, unit: '% vol.', label: 'Fragmentos gruesos' },
  wv0010: { div: 10, unit: '% vol.', label: 'Retención agua 10 kPa' },
  wv0033: { div: 10, unit: '% vol.', label: 'Retención agua 33 kPa' },
  wv1500: { div: 10, unit: '% vol.', label: 'Retención agua 1500 kPa' }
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
        // [[lat,lng]] NutriPlant vs [lng,lat]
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

/**
 * Muestra puntos ~250 m dentro del polígono (máx. maxPoints).
 * En predios chicos (<1 píxel) cae al centroide + vecinos del bbox.
 */
function samplePointsInPolygon(polygon, maxPoints) {
  const ring = normalizePolygon(polygon);
  if (ring.length < 3) return [];
  const cap = Math.max(1, Math.min(Number(maxPoints) || 9, 16));
  const bb = bboxOf(ring);
  const stepDeg = 250 / 111320; // ~250 m en lat
  const midLat = (bb.minLat + bb.maxLat) / 2;
  const stepLng = 250 / (111320 * Math.max(0.2, Math.cos((midLat * Math.PI) / 180)));

  const pts = [];
  for (let lat = bb.minLat; lat <= bb.maxLat + 1e-12; lat += stepDeg) {
    for (let lng = bb.minLng; lng <= bb.maxLng + 1e-12; lng += stepLng) {
      if (pointInPolygon(lat, lng, ring)) pts.push({ lat, lng });
    }
  }

  if (!pts.length) {
    const c = centroid(ring);
    pts.push(c);
    const deltas = [
      [stepDeg * 0.35, 0],
      [-stepDeg * 0.35, 0],
      [0, stepLng * 0.35],
      [0, -stepLng * 0.35]
    ];
    for (const d of deltas) {
      const lat = c.lat + d[0];
      const lng = c.lng + d[1];
      if (pointInPolygon(lat, lng, ring)) pts.push({ lat, lng });
    }
  }

  if (pts.length <= cap) return pts;
  // Submuestreo uniforme
  const out = [];
  const stride = pts.length / cap;
  for (let i = 0; i < cap; i++) {
    out.push(pts[Math.min(pts.length - 1, Math.floor(i * stride))]);
  }
  return out;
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

function parseRestLayers(json) {
  const layers =
    (json && json.properties && json.properties.layers) ||
    (json && json.layers) ||
    [];
  const byProp = {};
  for (const layer of layers) {
    const name = String(layer.name || layer.property || '').trim();
    if (!name) continue;
    const depths = {};
    const depthArr = layer.depths || layer.depth || [];
    for (const d of depthArr) {
      const label = String(d.label || d.depth || d.name || '')
        .replace(/\s+/g, '')
        .toLowerCase();
      const values = d.values || d.value || {};
      depths[label] = {
        q05: values['Q0.05'] != null ? Number(values['Q0.05']) : values.Q05 != null ? Number(values.Q05) : null,
        q50:
          values['Q0.5'] != null
            ? Number(values['Q0.5'])
            : values.mean != null
              ? Number(values.mean)
              : values.Q50 != null
                ? Number(values.Q50)
                : null,
        q95: values['Q0.95'] != null ? Number(values['Q0.95']) : values.Q95 != null ? Number(values.Q95) : null
      };
    }
    byProp[name] = depths;
  }
  return byProp;
}

function httpsGetText(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          Accept: 'application/json',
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
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode || 0, text });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('SoilGrids timeout'));
    });
    req.on('error', (err) => {
      reject(new Error('SoilGrids red: ' + (err && err.message ? err.message : String(err))));
    });
  });
}

async function fetchPointProperties(lat, lng, properties, depths, opts) {
  const props = properties && properties.length ? properties : CORE_PROPERTIES;
  const deps = depths && depths.length ? depths : DEPTHS;
  const params = new URLSearchParams();
  params.set('lon', String(Number(lng).toFixed(6)));
  params.set('lat', String(Number(lat).toFixed(6)));
  for (const p of props) params.append('property', p);
  for (const d of deps) params.append('depth', d);
  params.append('value', 'Q0.5');
  params.append('value', 'Q0.05');
  params.append('value', 'Q0.95');

  const url = REST_BASE + '?' + params.toString();
  const timeoutMs = (opts && opts.timeoutMs) || 15000;
  const { status, text } = await httpsGetText(url, timeoutMs);
  if (status < 200 || status >= 300) {
    const err = new Error('SoilGrids REST HTTP ' + status + ': ' + String(text || '').slice(0, 180));
    err.status = status;
    throw err;
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error('SoilGrids REST JSON inválido');
  }
  return parseRestLayers(json);
}

function emptyAgg() {
  return { sum05: 0, sum50: 0, sum95: 0, n05: 0, n50: 0, n95: 0 };
}

function pushAgg(bucket, q) {
  if (!bucket || !q) return;
  if (Number.isFinite(q.q05)) {
    bucket.sum05 += q.q05;
    bucket.n05 += 1;
  }
  if (Number.isFinite(q.q50)) {
    bucket.sum50 += q.q50;
    bucket.n50 += 1;
  }
  if (Number.isFinite(q.q95)) {
    bucket.sum95 += q.q95;
    bucket.n95 += 1;
  }
}

function finishAgg(bucket, prop) {
  if (!bucket || !bucket.n50) return null;
  const raw05 = bucket.n05 ? bucket.sum05 / bucket.n05 : null;
  const raw50 = bucket.sum50 / bucket.n50;
  const raw95 = bucket.n95 ? bucket.sum95 / bucket.n95 : null;
  const c50 = convertRaw(prop, raw50);
  const c05 = convertRaw(prop, raw05);
  const c95 = convertRaw(prop, raw95);
  return {
    raw_q05: raw05,
    raw_q50: raw50,
    raw_q95: raw95,
    q05: c05 ? round4(c05.value) : null,
    q50: c50 ? round4(c50.value) : null,
    q95: c95 ? round4(c95.value) : null,
    unit: (CONVERT[prop] && CONVERT[prop].unit) || '',
    label: (CONVERT[prop] && CONVERT[prop].label) || prop,
    samples: bucket.n50
  };
}

function round4(n) {
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 10000) / 10000;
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
  if (c < 20 && si < 50 && s >= 70 && (c + (s - 70) < 0 ? false : s - c >= 70)) {
    /* sandy loam / loamy sand / sand handled below */
  }
  if (c < 20 && s >= 85 && (si + 1.5 * c) < 15) return 'Arenoso';
  if (c < 15 && s >= 70 && s < 85 && (si + 1.5 * c) >= 15 && (si + 2 * c) < 30) return 'Areno francoso';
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
    Number.isFinite(volPct) ? round4((volPct / 100) * thick * 1000) : null; // mm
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
    if (ph < 5.5) notes.push('pH ácido en superficie: posible limitante para algunos cultivos; confirmar con laboratorio.');
    else if (ph > 7.8) notes.push('pH alcalino en superficie: vigilar disponibilidad de micronutrientes; confirmar con laboratorio.');
    else notes.push('pH superficial en rango moderado según estimación SoilGrids.');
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
 * Consulta SoilGrids para un polígono y agrega por profundidad.
 * Optimizado para Netlify: pocos puntos, props núcleo primero, timeouts cortos.
 */
async function queryPolygonSoilGrids(polygon, options) {
  const opts = options || {};
  const ring = normalizePolygon(polygon);
  if (ring.length < 3) {
    const err = new Error('Polígono inválido (mínimo 3 vértices)');
    err.code = 'bad_polygon';
    throw err;
  }

  // 1–3 puntos: evita 504 por demasiadas idas a ISRIC en serie.
  const maxPts = Math.min(Math.max(parseInt(opts.maxPoints, 10) || 1, 1), 3);
  const points = samplePointsInPolygon(ring, maxPts);
  // Preferir centroide primero (más estable / 1 request).
  if (points.length > 1) {
    const c = centroid(ring);
    points.sort((a, b) => {
      const da = (a.lat - c.lat) ** 2 + (a.lng - c.lng) ** 2;
      const db = (b.lat - c.lat) ** 2 + (b.lng - c.lng) ** 2;
      return da - db;
    });
  }
  const areaHa = ringAreaHa(ring);
  const hash = polygonHash(ring);

  const wantDepths = opts.depths || DEPTHS;
  // Núcleo primero (rápido). Agua solo si cabe y el núcleo respondió.
  const includeWater = opts.includeWater !== false;
  let usedProps = Array.isArray(opts.properties) && opts.properties.length
    ? opts.properties.slice()
    : CORE_PROPERTIES.slice();
  let pointResults = [];
  let warnings = [];
  let providerErrors = [];
  const timeoutMs = Math.min(Math.max(parseInt(opts.timeoutMs, 10) || 12000, 5000), 20000);

  async function fetchOne(pt, props) {
    try {
      const layers = await fetchPointProperties(pt.lat, pt.lng, props, wantDepths, { timeoutMs });
      return { point: pt, layers, ok: true };
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      providerErrors.push(msg);
      return { point: pt, layers: null, ok: false, error: msg };
    }
  }

  async function runBatch(props, pts) {
    // Paralelo acotado (máx. 3) para no alargar el wall-clock.
    return Promise.all((pts || points).map((pt) => fetchOne(pt, props)));
  }

  // 1) Un solo punto (centroide) + props núcleo — path rápido.
  const primaryPts = points.slice(0, 1);
  pointResults = await runBatch(usedProps, primaryPts);
  let okPoints = pointResults.filter((r) => r.ok);

  // 2) Si falló, un reintento corto solo núcleo en el mismo punto.
  if (!okPoints.length) {
    warnings.push('Primer intento SoilGrids falló; reintento rápido con propiedades núcleo.');
    usedProps = CORE_PROPERTIES.slice();
    pointResults = await runBatch(usedProps, primaryPts);
    okPoints = pointResults.filter((r) => r.ok);
  }

  // 3) Opcional: 1–2 puntos extra del predio (solo si el primero OK y maxPts > 1).
  if (okPoints.length && points.length > 1) {
    const extra = await runBatch(usedProps, points.slice(1));
    const extraOk = extra.filter((r) => r.ok);
    if (extraOk.length) {
      pointResults = pointResults.concat(extraOk);
      okPoints = pointResults.filter((r) => r.ok);
    } else {
      warnings.push('Puntos extra no respondieron; se usa solo el centroide.');
    }
  }

  // 4) Agua: una sola llamada al centroide si el núcleo ya OK (no bloquear si falla).
  if (okPoints.length && includeWater) {
    try {
      const waterLayers = await fetchPointProperties(
        primaryPts[0].lat,
        primaryPts[0].lng,
        WATER_PROPERTIES,
        wantDepths,
        { timeoutMs: Math.min(timeoutMs, 10000) }
      );
      const first = okPoints[0];
      if (first && first.layers) {
        WATER_PROPERTIES.forEach((p) => {
          if (waterLayers[p]) first.layers[p] = waterLayers[p];
        });
        usedProps = CORE_PROPERTIES.concat(WATER_PROPERTIES);
      }
    } catch (e) {
      warnings.push('Propiedades hídricas no disponibles en esta consulta; se muestran solo propiedades núcleo.');
    }
  }

  if (!okPoints.length) {
    const err = new Error(
      providerErrors[0] ||
        'SoilGrids no respondió a tiempo. Intenta de nuevo en unos minutos.'
    );
    err.code = 'soilgrids_unavailable';
    err.warnings = warnings;
    throw err;
  }

  // agg[depth][prop] = emptyAgg
  const agg = {};
  for (const d of wantDepths) {
    agg[d] = {};
    for (const prop of usedProps) agg[d][prop] = emptyAgg();
  }

  for (const pr of okPoints) {
    for (const prop of usedProps) {
      const depthMap = pr.layers[prop] || {};
      for (const d of wantDepths) {
        const key = String(d).replace(/\s+/g, '').toLowerCase();
        const q = depthMap[key];
        if (q) pushAgg(agg[d][prop], q);
      }
    }
  }

  const byDepth = {};
  for (const d of wantDepths) {
    const properties = {};
    for (const prop of usedProps) {
      const finished = finishAgg(agg[d][prop], prop);
      if (finished) properties[prop] = finished;
    }
    let derived = buildDerivedForDepth(properties);
    derived = attachWaterLamina(d, derived);
    byDepth[d] = { properties, derived };
  }

  return {
    ok: true,
    source: SOURCE_LABEL,
    license: LICENSE,
    version: VERSION_HINT,
    method: 'rest_point_sample',
    resolution_m: 250,
    polygon_hash: hash,
    area_ha: round4(areaHa),
    sample_points: okPoints.map((r) => r.point),
    sample_points_requested: points.length,
    sample_points_ok: okPoints.length,
    pixels_approx: Math.max(1, okPoints.length),
    queried_at: new Date().toISOString(),
    properties_queried: usedProps,
    depths: wantDepths,
    by_depth: byDepth,
    interpretations: buildInterpretations(byDepth),
    warnings,
    attribution:
      'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.',
    note_uncertainty:
      'Q05/Q50/Q95 son cuantiles por píxel/punto. Un promedio de cuantiles no es un intervalo de predicción válido para toda la parcela. Se usa Q50 como valor central.'
  };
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
      'Q05/Q50/Q95 son cuantiles por píxel/punto. Un promedio de cuantiles no es un intervalo de predicción válido para toda la parcela. Se usa Q50 como valor central.',
    presentation_hint:
      'Didáctico: 1) fecha queried_at + área/puntos/resolución, 2) tabla por profundidad con Q50 (y Q05–Q95), 3) textura USDA y derivados hídricos NutriPlant, 4) atribución + limitaciones. No formular fertilización solo con esto. ≠ análisis de laboratorio.',
    note:
      'Solo lectura de resultados ya almacenados (projects.data.radarEdafico). No dispara consulta nueva a SoilGrids desde la API.'
  };
}

module.exports = {
  DEPTHS,
  CONVERT,
  CORE_PROPERTIES,
  WATER_PROPERTIES,
  ALL_PROPERTIES,
  SOURCE_LABEL,
  LICENSE,
  normalizePolygon,
  polygonHash,
  ringAreaHa,
  samplePointsInPolygon,
  convertRaw,
  usdaTextureClass,
  queryPolygonSoilGrids,
  fetchPointProperties,
  formatRadarEdaficoForApi
};
