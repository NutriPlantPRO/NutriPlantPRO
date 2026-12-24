/**
 * Humedad en suelo: Sentinel-1 RTC (humedad relativa de superficie)
 * + Open-Meteo (humedad volumétrica horaria en el centro del predio).
 */
const sharp = require('sharp');
const proj4 = require('proj4');

const PC_STAC = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
const PC_TOKEN = 'https://planetarycomputer.microsoft.com/api/sas/v1/token/sentinel-1-rtc';
const BUCKET = 'radar-ndvi';
const ACTIVE = new Set(['pending', 'processing']);
const STALE_MS = 45 * 60 * 1000;
const MAX_PASSES = 6;

const DEPTHS = [
  { key: 'sm_0_1', label: '0–1 cm', hourly: 'soil_moisture_0_to_1cm', color: '#ea580c' },
  { key: 'sm_1_3', label: '1–3 cm', hourly: 'soil_moisture_1_to_3cm', color: '#2563eb' },
  { key: 'sm_3_9', label: '3–9 cm', hourly: 'soil_moisture_3_to_9cm', color: '#7c3aed' },
  { key: 'sm_9_27', label: '9–27 cm', hourly: 'soil_moisture_9_to_27cm', color: '#166534' }
];

const MOISTURE_PALETTE = ['d7eef8', 'a9d7ef', '6bb8e0', '3b91c4', '1d6aa3', '123f73'];

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

/** Capacidad de campo y marchitez del estrato 15–30 cm, ya guardados en Radar Edáfico. */
function fieldReferenceFromEdafico(cache) {
  const block = cache && cache.by_depth && cache.by_depth['15-30cm'];
  const props = block && block.properties;
  if (!props) return { available: false };
  const cc33 = props.wv0033 && Number(props.wv0033.q50);
  const cc10 = props.wv0010 && Number(props.wv0010.q50);
  const pmp = props.wv1500 && Number(props.wv1500.q50);
  const use33 = Number.isFinite(cc33);
  const cc = use33 ? cc33 : cc10;
  if (!Number.isFinite(cc) || !Number.isFinite(pmp)) return { available: false };
  return {
    available: true,
    depth: '15-30cm',
    depth_label: '15–30 cm',
    compare_line: '9–27 cm',
    cc_vol_pct: round1(cc),
    pmp_vol_pct: round1(pmp),
    au_vol_pct: round1(Math.max(0, cc - pmp)),
    target_low_pct: round1(round1(pmp) + 0.4 * Math.max(0, round1(cc) - round1(pmp))),
    target_high_pct: round1(round1(pmp) + 0.6 * Math.max(0, round1(cc) - round1(pmp))),
    cc_kpa: use33 ? 33 : 10
  };
}

function monthKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

/** Ventana: mismo día del mes anterior → hoy (fecha civil YYYY-MM-DD). */
function soilMoistureWindow(todayIso) {
  const today = String(todayIso || '').slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  const now = m ? null : new Date();
  const y = m ? Number(m[1]) : now.getUTCFullYear();
  const mo = m ? Number(m[2]) : now.getUTCMonth() + 1;
  const day = m ? Number(m[3]) : now.getUTCDate();
  const end = y + '-' + pad2(mo) + '-' + pad2(day);
  let py = y;
  let pm = mo - 1;
  if (pm < 1) {
    pm = 12;
    py -= 1;
  }
  const lastPrev = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  const startDay = Math.min(day, lastPrev);
  return { start: py + '-' + pad2(pm) + '-' + pad2(startDay), end: end };
}

function soilMapBounds(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  const b = bboxFromPolygon(polygon);
  return { west: b[0], south: b[1], east: b[2], north: b[3] };
}

function bboxFromPolygon(polygon) {
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  polygon.forEach(function (pt) {
    minLat = Math.min(minLat, pt[0]);
    maxLat = Math.max(maxLat, pt[0]);
    minLng = Math.min(minLng, pt[1]);
    maxLng = Math.max(maxLng, pt[1]);
  });
  const pad = 0.002;
  return [minLng - pad, minLat - pad, maxLng + pad, maxLat + pad];
}

function polygonCenter(polygon) {
  let lat = 0;
  let lng = 0;
  polygon.forEach(function (pt) {
    lat += pt[0];
    lng += pt[1];
  });
  return { lat: lat / polygon.length, lng: lng / polygon.length };
}

function pointInPolygon(lat, lng, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const latI = polygon[i][0];
    const lngI = polygon[i][1];
    const latJ = polygon[j][0];
    const lngJ = polygon[j][1];
    const crosses = latI > lat !== latJ > lat;
    const lngEdge = ((lngJ - lngI) * (lat - latI)) / (latJ - latI || 1e-12) + lngI;
    if (crosses && lng < lngEdge) inside = !inside;
  }
  return inside;
}

function utmBbox(bbox4326) {
  const west = bbox4326[0];
  const south = bbox4326[1];
  const east = bbox4326[2];
  const north = bbox4326[3];
  const lng = (west + east) / 2;
  const lat = (south + north) / 2;
  const zone = Math.floor((lng + 180) / 6) + 1;
  const utm =
    '+proj=utm +zone=' + zone + (lat < 0 ? ' +south' : '') + ' +datum=WGS84 +units=m +no_defs';
  const sw = proj4('EPSG:4326', utm, [west, south]);
  const ne = proj4('EPSG:4326', utm, [east, north]);
  return {
    minX: Math.min(sw[0], ne[0]),
    maxX: Math.max(sw[0], ne[0]),
    minY: Math.min(sw[1], ne[1]),
    maxY: Math.max(sw[1], ne[1])
  };
}

function pixelWindow(image, geo) {
  const fd = image.fileDirectory || image.getFileDirectory();
  const scale = fd.ModelPixelScale;
  const tie = fd.ModelTiepoint;
  if (!scale || !tie) throw new Error('GeoTIFF Sentinel-1 sin georreferencia');
  const col0 = (geo.minX - tie[3]) / scale[0];
  const col1 = (geo.maxX - tie[3]) / scale[0];
  const row0 = (tie[4] - geo.maxY) / scale[1];
  const row1 = (tie[4] - geo.minY) / scale[1];
  const left = Math.max(0, Math.floor(Math.min(col0, col1)));
  const right = Math.min(image.getWidth(), Math.ceil(Math.max(col0, col1)));
  const top = Math.max(0, Math.floor(Math.min(row0, row1)));
  const bottom = Math.min(image.getHeight(), Math.ceil(Math.max(row0, row1)));
  if (right - left < 2 || bottom - top < 2) throw new Error('La pasada Sentinel-1 no cubre el predio');
  return [left, top, right, bottom];
}

function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

function hexToRgb(hex) {
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorFor(t) {
  const x = Math.max(0, Math.min(1, t));
  const pos = x * (MOISTURE_PALETTE.length - 1);
  const i = Math.min(MOISTURE_PALETTE.length - 2, Math.floor(pos));
  const f = pos - i;
  const a = hexToRgb(MOISTURE_PALETTE[i]);
  const b = hexToRgb(MOISTURE_PALETTE[i + 1]);
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f)
  ];
}

/**
 * Entre las pasadas del mes, se queda con la órbita que más se repite.
 * Empate: la órbita de la pasada más reciente.
 */
function chooseOrbitPasses(scenes) {
  const groups = {};
  (scenes || []).forEach(function (scene) {
    const key = String(scene.orbitState || '') + '|' + String(scene.relativeOrbit || '');
    if (!groups[key]) groups[key] = [];
    groups[key].push(scene);
  });
  let best = [];
  let bestLatest = '';
  Object.keys(groups).forEach(function (key) {
    const list = groups[key].slice().sort(function (a, b) {
      return String(a.datetime).localeCompare(String(b.datetime));
    });
    const latest = list.length ? String(list[list.length - 1].datetime) : '';
    if (list.length > best.length || (list.length === best.length && latest > bestLatest)) {
      best = list;
      bestLatest = latest;
    }
  });
  if (best.length > MAX_PASSES) best = best.slice(best.length - MAX_PASSES);
  return best;
}

async function pcToken() {
  const res = await fetch(PC_TOKEN);
  if (!res.ok) throw new Error('No se pudo firmar Sentinel-1 (' + res.status + ')');
  const data = await res.json();
  if (!data || !data.token) throw new Error('Planetary Computer no devolvió firma Sentinel-1');
  return data.token;
}

async function searchSentinel1Passes(polygon, startIso, endIso) {
  const bbox = bboxFromPolygon(polygon);
  const res = await fetch(PC_STAC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      collections: ['sentinel-1-rtc'],
      bbox: bbox,
      datetime: startIso + 'T00:00:00Z/' + endIso + 'T23:59:59Z',
      limit: 40
    })
  });
  if (!res.ok) throw new Error('Búsqueda Sentinel-1 HTTP ' + res.status);
  const data = await res.json();
  const scenes = (data.features || [])
    .map(function (f) {
      const p = f.properties || {};
      const vv = f.assets && f.assets.vv;
      if (!vv || !vv.href) return null;
      return {
        id: f.id,
        datetime: p.datetime || p.start_datetime || null,
        orbitState: p['sat:orbit_state'] || '',
        relativeOrbit: p['sat:relative_orbit'] != null ? p['sat:relative_orbit'] : '',
        platform: p.platform || '',
        vvHref: vv.href
      };
    })
    .filter(Boolean);
  return chooseOrbitPasses(scenes);
}

async function readVvWindow(url, bbox4326, outW, outH) {
  const { fromUrl } = await import('geotiff');
  const tiff = await fromUrl(url, { allowFullFile: false, rangeChunkSize: 65536 });
  const image = await tiff.getImage();
  const window = pixelWindow(image, utmBbox(bbox4326));
  const rasters = await image.readRasters({
    window: window,
    width: outW,
    height: outH,
    resampleMethod: 'bilinear'
  });
  return { data: rasters[0], width: outW, height: outH, noData: image.getGDALNoData ? image.getGDALNoData() : -32768 };
}

async function renderPassPng(scene, polygon, token) {
  const bbox = bboxFromPolygon(polygon);
  const spanX = Math.max(0.0001, bbox[2] - bbox[0]);
  const spanY = Math.max(0.0001, bbox[3] - bbox[1]);
  const outW = spanX >= spanY ? 512 : Math.max(160, Math.round((512 * spanX) / spanY));
  const outH = spanY > spanX ? 512 : Math.max(160, Math.round((512 * spanY) / spanX));
  const url = scene.vvHref + (scene.vvHref.indexOf('?') >= 0 ? '&' : '?') + token;
  const band = await readVvWindow(url, bbox, outW, outH);
  const db = new Float32Array(outW * outH);
  const insideVals = [];
  for (let row = 0; row < outH; row++) {
    for (let col = 0; col < outW; col++) {
      const i = row * outW + col;
      const lat = bbox[3] - ((row + 0.5) / outH) * (bbox[3] - bbox[1]);
      const lng = bbox[0] + ((col + 0.5) / outW) * (bbox[2] - bbox[0]);
      const raw = band.data[i];
      const ok =
        pointInPolygon(lat, lng, polygon) &&
        Number.isFinite(raw) &&
        raw > 0 &&
        raw !== band.noData;
      if (!ok) {
        db[i] = NaN;
        continue;
      }
      const v = 10 * Math.log10(raw);
      db[i] = v;
      insideVals.push(v);
    }
  }
  if (insideVals.length < 8) throw new Error('La pasada Sentinel-1 no dejó píxeles útiles sobre el predio');
  insideVals.sort(function (a, b) { return a - b; });
  let lo = percentile(insideVals, 10);
  let hi = percentile(insideVals, 90);
  if (!(hi - lo > 0.4)) {
    const mid = (lo + hi) / 2;
    lo = mid - 0.4;
    hi = mid + 0.4;
  }
  const rgba = Buffer.alloc(outW * outH * 4);
  let sum = 0;
  let sumRel = 0;
  for (let i = 0; i < db.length; i++) {
    const o = i * 4;
    if (!Number.isFinite(db[i])) {
      rgba[o + 3] = 0;
      continue;
    }
    const t = (db[i] - lo) / (hi - lo);
    const rgb = colorFor(t);
    rgba[o] = rgb[0];
    rgba[o + 1] = rgb[1];
    rgba[o + 2] = rgb[2];
    rgba[o + 3] = 230;
    sum += db[i];
    sumRel += Math.max(0, Math.min(1, t));
  }
  const png = await sharp(rgba, { raw: { width: outW, height: outH, channels: 4 } }).png().toBuffer();
  return {
    png: png,
    meanDb: Math.round((sum / insideVals.length) * 100) / 100,
    meanRelative: Math.round((sumRel / insideVals.length) * 1000) / 10,
    validPixels: insideVals.length
  };
}

async function fetchHourlySoilMoisture(lat, lng, startIso, endIso) {
  const vars = DEPTHS.map(function (d) { return d.hourly; }).join(',');
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    encodeURIComponent(lat) +
    '&longitude=' +
    encodeURIComponent(lng) +
    '&hourly=' +
    vars +
    '&past_days=45&forecast_days=1&timezone=auto';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Open-Meteo humedad HTTP ' + res.status);
  const data = await res.json();
  const hourly = data && data.hourly;
  if (!hourly || !Array.isArray(hourly.time)) throw new Error('Open-Meteo no devolvió humedad horaria');
  const time = [];
  const series = {};
  DEPTHS.forEach(function (d) { series[d.key] = []; });
  for (let i = 0; i < hourly.time.length; i++) {
    const at = String(hourly.time[i] || '');
    const day = at.slice(0, 10);
    if (day < startIso || day > endIso) continue;
    time.push(at);
    DEPTHS.forEach(function (d) {
      const arr = hourly[d.hourly];
      const v = arr && arr[i] != null ? Number(arr[i]) : NaN;
      series[d.key].push(Number.isFinite(v) ? Math.round(v * 10000) / 10000 : null);
    });
  }
  if (time.length < 12) throw new Error('Open-Meteo no cubrió la ventana del mes');
  return {
    time: time,
    series: series,
    unit: 'm3/m3',
    timezone: data.timezone || null,
    source: 'Open-Meteo'
  };
}

function creditsForRow(row) {
  const c = row && row.meta && row.meta.credits_charged;
  if (c != null && Number.isFinite(Number(c))) return Math.max(0, Math.floor(Number(c)));
  return 1;
}

function jobStatus(meta) {
  return meta && meta.status ? String(meta.status) : '';
}

function isActiveSoilJob(row) {
  if (!row || row.image_storage_path) return false;
  if (!ACTIVE.has(jobStatus(row.meta))) return false;
  const created = row.created_at ? Date.parse(row.created_at) : 0;
  if (created && Date.now() - created > STALE_MS) return false;
  return true;
}

async function signPath(supabase, path) {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(String(path), 3600);
  if (error || !data || !data.signedUrl) return null;
  return data.signedUrl;
}

async function publicView(supabase, row) {
  if (!row) return null;
  const meta = row.meta || {};
  const passes = [];
  const raw = Array.isArray(meta.passes) ? meta.passes : [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] || {};
    passes.push({
      datetime: p.datetime || null,
      date: p.datetime ? String(p.datetime).slice(0, 10) : null,
      orbit_state: p.orbit_state || null,
      relative_orbit: p.relative_orbit != null ? p.relative_orbit : null,
      mean_db: p.mean_db != null ? p.mean_db : null,
      mean_relative: p.mean_relative != null ? p.mean_relative : null,
      signed_url: await signPath(supabase, p.storage_path)
    });
  }
  return {
    id: row.id,
    created_at: row.created_at,
    status: meta.status || (row.image_storage_path ? 'done' : null),
    status_message: meta.status_message || null,
    window_start: meta.window_start || null,
    window_end: meta.window_end || null,
    credits_charged: meta.credits_charged != null ? meta.credits_charged : null,
    area_hectares: meta.area_hectares != null ? meta.area_hectares : null,
    center: meta.center || null,
    hourly: meta.hourly || null,
    passes: passes,
    polygon: Array.isArray(meta.polygon) ? meta.polygon : null,
    bounds: soilMapBounds(meta.polygon),
    source: 'Sentinel-1 RTC + Open-Meteo'
  };
}

async function mapPassesForRow(supabase, row) {
  if (!row) return [];
  const meta = row.meta || {};
  const bounds = soilMapBounds(meta.polygon);
  if (!bounds) return [];
  const raw = Array.isArray(meta.passes) ? meta.passes : [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i] || {};
    if (!p.storage_path) continue;
    const signed = await signPath(supabase, p.storage_path);
    if (!signed) continue;
    out.push({
      key: String(row.id) + '|' + String(p.datetime || i),
      request_id: row.id,
      created_at: row.created_at || null,
      window_start: meta.window_start || null,
      window_end: meta.window_end || null,
      datetime: p.datetime || null,
      date: p.datetime ? String(p.datetime).slice(0, 10) : null,
      signed_url: signed,
      polygon: meta.polygon,
      bounds: bounds
    });
  }
  return out;
}

function latestMoisturePct(hourly, key) {
  const series = hourly && hourly.series && hourly.series[key];
  if (!Array.isArray(series)) return null;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i] == null || series[i] === '') continue;
    const v = Number(series[i]);
    if (Number.isFinite(v)) return Math.round(v * 1000) / 10;
  }
  return null;
}

function latestMoistureDay(hourly) {
  const time = hourly && Array.isArray(hourly.time) ? hourly.time : [];
  const series = hourly && hourly.series ? hourly.series : {};
  for (let i = time.length - 1; i >= 0; i--) {
    const has = DEPTHS.some(function (d) {
      const raw = series[d.key] && series[d.key][i];
      return raw != null && raw !== '' && Number.isFinite(Number(raw));
    });
    if (has) return String(time[i] || '').slice(0, 10);
  }
  return null;
}

function downloadSummaryFromRow(row) {
  if (!row) return null;
  const meta = row.meta || {};
  const hourly = meta.hourly || null;
  return {
    id: row.id,
    created_at: row.created_at || null,
    window_start: meta.window_start || null,
    window_end: meta.window_end || null,
    latest_day: latestMoistureDay(hourly),
    moisture: {
      sm_0_1: latestMoisturePct(hourly, 'sm_0_1'),
      sm_1_3: latestMoisturePct(hourly, 'sm_1_3'),
      sm_3_9: latestMoisturePct(hourly, 'sm_3_9'),
      sm_9_27: latestMoisturePct(hourly, 'sm_9_27')
    }
  };
}

function sortMapPassesNewestFirst(passes) {
  return (passes || []).slice().sort(function (a, b) {
    const byDate = String(b.datetime || '').localeCompare(String(a.datetime || ''));
    if (byDate) return byDate;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

async function processSoilMoistureJob(supabase, requestId, userId) {
  const { data: job, error } = await supabase
    .from('radar_requests')
    .select('id, user_id, project_id, month_key, image_storage_path, meta, created_at')
    .eq('id', requestId)
    .maybeSingle();
  if (error || !job) throw new Error('Trabajo de humedad no encontrado');
  if (String(job.user_id) !== String(userId)) throw new Error('Trabajo de otra cuenta');
  if (job.image_storage_path && job.meta && job.meta.status === 'done') return { already_done: true };

  const meta0 = Object.assign({}, job.meta || {});
  meta0.status = 'processing';
  meta0.status_message = 'Buscando pasadas Sentinel-1 y humedad del modelo…';
  await supabase.from('radar_requests').update({ meta: meta0 }).eq('id', job.id);

  try {
    const polygon = meta0.polygon;
    if (!Array.isArray(polygon) || polygon.length < 3) throw new Error('Falta el polígono del predio');
    const window = {
      start: meta0.window_start,
      end: meta0.window_end
    };
    const center = meta0.center || polygonCenter(polygon);
    const scenes = await searchSentinel1Passes(polygon, window.start, window.end);
    if (!scenes.length) throw new Error('No hay pasadas Sentinel-1 de la misma órbita en este mes sobre el predio');
    const token = await pcToken();
    const hourly = await fetchHourlySoilMoisture(center.lat, center.lng, window.start, window.end);
    const passes = [];
    for (let i = 0; i < scenes.length; i++) {
      const rendered = await renderPassPng(scenes[i], polygon, token);
      const storagePath =
        userId + '/' + job.project_id + '/' + (job.month_key || monthKey()) + '_' + Date.now() + '_soil_' + i + '.png';
      const up = await supabase.storage.from(BUCKET).upload(storagePath, rendered.png, {
        contentType: 'image/png',
        upsert: true
      });
      if (up.error) throw new Error('No se pudo guardar el mapa: ' + up.error.message);
      passes.push({
        datetime: scenes[i].datetime,
        orbit_state: scenes[i].orbitState,
        relative_orbit: scenes[i].relativeOrbit,
        platform: scenes[i].platform,
        storage_path: storagePath,
        mean_db: rendered.meanDb,
        mean_relative: rendered.meanRelative
      });
    }
    const meta = Object.assign({}, meta0, {
      status: 'done',
      status_message: 'Humedad en suelo guardada.',
      hourly: hourly,
      passes: passes,
      pass_count: passes.length,
      finished_at: new Date().toISOString()
    });
    const { error: upErr } = await supabase
      .from('radar_requests')
      .update({ image_storage_path: passes[passes.length - 1].storage_path, meta: meta })
      .eq('id', job.id);
    if (upErr) throw new Error(upErr.message);
    return { ok: true, passes: passes.length };
  } catch (e) {
    const meta = Object.assign({}, meta0, {
      status: 'error',
      status_message: e && e.message ? e.message : 'Error al generar humedad en suelo',
      error_message: e && e.message ? e.message : 'Error'
    });
    await supabase.from('radar_requests').update({ meta: meta }).eq('id', job.id);
    const fromBonus = Math.max(0, Math.floor(Number(meta0.credits_from_bonus) || 0));
    if (fromBonus > 0 && !meta0.bonus_restored) {
      try {
        const radarCredits = require('./radar-credits');
        await radarCredits.restoreRadarBonusCredits(supabase, userId, fromBonus);
        meta.bonus_restored = true;
        await supabase.from('radar_requests').update({ meta: meta }).eq('id', job.id);
      } catch (eBonus) {
        console.warn('soil moisture bonus restore:', eBonus && eBonus.message);
      }
    }
    throw e;
  }
}

module.exports = {
  BUCKET,
  DEPTHS,
  fieldReferenceFromEdafico,
  monthKey,
  soilMoistureWindow,
  bboxFromPolygon,
  soilMapBounds,
  mapPassesForRow,
  sortMapPassesNewestFirst,
  downloadSummaryFromRow,
  polygonCenter,
  chooseOrbitPasses,
  searchSentinel1Passes,
  renderPassPng,
  pcToken,
  fetchHourlySoilMoisture,
  creditsForRow,
  isActiveSoilJob,
  publicView,
  processSoilMoistureJob
};
