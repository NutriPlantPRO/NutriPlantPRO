/**
 * Radar del cultivo (NDVI/NDMI Sentinel-2 ~10 m) via Google Earth Engine.
 *
 * Variables Netlify:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *   GOOGLE_APPLICATION_CREDENTIALS_JSON  — JSON completo de la cuenta de servicio EE (una línea o objeto)
 *   EE_PROJECT_ID                         — ID del proyecto GCP con EE habilitado
 *   RADAR_MONTHLY_CREDITS                 — opcional, default 20
 *   RADAR_AREA_TIER2_HA                   — opcional, default 30 (> esto = 2 créditos)
 *   RADAR_AREA_TIER3_HA                   — opcional, default 100 (> esto = 3 créditos)
 *   RADAR_CREDITS_TIER2                   — opcional, default 2
 *   RADAR_CREDITS_TIER3                   — opcional, default 3
 *   RADAR_ADMIN_SECRET                    — opcional; cabecera X-Radar-Admin-Secret para action "admin_status"
 *   NUTRIPLANT_ADMIN_KEY                  — opcional; admin_key en body (misma clave ?k= del panel admin)
 *
 * Body JSON:
 *   action: "status" | "view" | "generate" | "delete" | "lectura_status" | "lectura_recover" | "dem_status" | "generate_dem" | "admin_status" | "admin_dem_status" | "admin_lectura_status" | "admin_user_credits" | "admin_list" | "admin_delete"
 *   project_id: string
 *   access_token: string (JWT usuario; también se acepta Authorization: Bearer)
 */

const DEFAULT_MONTHLY = 20;
const BUCKET = 'radar-ndvi';
const LOOKBACK_DAYS_FIRST = 120;
const LOOKBACK_DAYS_FALLBACK = 365;
const crypto = require('crypto');
const radarCredits = require('./lib/radar-credits');
const { sumMonthlyRadarCreditsUsed, getPendingPilotJobForStatus, getLatestFailedPilotJob, getRadarRowsByIds } = require('./lib/radar-pilot-job');
const { findCopDemGlo30Urls, bboxFromPolygon } = require('./lib/radar-pilot-stac');
const { renderDemSlopePng } = require('./lib/radar-pilot-render');

function demSlopeStoragePath(userId, projectId) {
  return String(userId) + '/' + String(projectId) + '/dem_slope.png';
}

function demElevStoragePath(userId, projectId) {
  return String(userId) + '/' + String(projectId) + '/dem_elev.png';
}

function demSlopeMetaPath(userId, projectId) {
  return String(userId) + '/' + String(projectId) + '/dem_slope.meta.json';
}

function normalizePolygonForHash(polygon) {
  if (!Array.isArray(polygon)) return [];
  return polygon
    .map((pt) => {
      if (Array.isArray(pt) && pt.length >= 2) {
        return [Number(Number(pt[0]).toFixed(6)), Number(Number(pt[1]).toFixed(6))];
      }
      if (pt && typeof pt === 'object') {
        return [Number(Number(pt.lat).toFixed(6)), Number(Number(pt.lng).toFixed(6))];
      }
      return null;
    })
    .filter((pt) => pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1]));
}

function polygonHash(polygon) {
  const norm = normalizePolygonForHash(polygon);
  return crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex').slice(0, 24);
}

function locationPolygonFromProject(proj) {
  const loc = proj && proj.data && proj.data.location ? proj.data.location : null;
  const snap = buildLocationSnapshot(loc);
  return snap && snap.polygon ? snap.polygon : null;
}

async function downloadDemMeta(supabase, userId, projectId) {
  const path = demSlopeMetaPath(userId, projectId);
  try {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) return null;
    const text = await data.text();
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

async function demAssetExists(supabase, userId, projectId) {
  const path = demSlopeStoragePath(userId, projectId);
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
    if (error || !data?.signedUrl) return false;
    return true;
  } catch (e) {
    return false;
  }
}

async function demElevAssetExists(supabase, userId, projectId) {
  const path = demElevStoragePath(userId, projectId);
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
    if (error || !data?.signedUrl) return false;
    return true;
  } catch (e) {
    return false;
  }
}

async function buildDemStatusPayload(supabase, userId, projectId, polygon) {
  const path = demSlopeStoragePath(userId, projectId);
  const elevPath = demElevStoragePath(userId, projectId);
  const meta = await downloadDemMeta(supabase, userId, projectId);
  const exists = await demAssetExists(supabase, userId, projectId);
  const elevExists = await demElevAssetExists(supabase, userId, projectId);
  const currentHash = polygon && polygon.length >= 3 ? polygonHash(polygon) : null;
  const storedHash = meta && meta.polygon_hash ? String(meta.polygon_hash) : null;
  const stale = !!(
    exists &&
    currentHash &&
    storedHash &&
    (currentHash !== storedHash || !elevExists)
  );
  let signedUrl = null;
  let elevSignedUrl = null;
  if (exists) {
    signedUrl = await signedUrlForPath(supabase, path, 3600);
  }
  if (elevExists) {
    elevSignedUrl = await signedUrlForPath(supabase, elevPath, 3600);
  }
  return {
    has_dem: !!(exists && signedUrl),
    has_elev: !!(elevExists && elevSignedUrl),
    dem_signed_url: signedUrl,
    elev_signed_url: elevSignedUrl,
    dem_stale: stale,
    dem_meta: meta
      ? {
          polygon_hash: meta.polygon_hash || null,
          generated_at: meta.generated_at || null,
          slope_min: meta.slope_min != null ? meta.slope_min : null,
          slope_max: meta.slope_max != null ? meta.slope_max : null,
          slope_mean: meta.slope_mean != null ? meta.slope_mean : null,
          elev_min: meta.elev_min != null ? meta.elev_min : null,
          elev_max: meta.elev_max != null ? meta.elev_max : null,
          elev_mean: meta.elev_mean != null ? meta.elev_mean : null,
          source: meta.source || 'cop-dem-glo-30',
          width: meta.width || null,
          height: meta.height || null,
          vis: meta.vis || null,
          elev_vis: meta.elev_vis || null
        }
      : null,
    current_polygon_hash: currentHash
  };
}

function corsHeaders() {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  };
}

function jsonResponse(statusCode, body) {
  return { statusCode, headers: corsHeaders(), body: JSON.stringify(body) };
}

function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

let eeInitPromise = null;

function ensureEarthEngine(ee) {
  if (eeInitPromise) return eeInitPromise;
  const raw = (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || '')
    .trim()
    .replace(/^\uFEFF/, '');
  if (!raw) {
    return Promise.reject(
      new Error(
        'Netlify no está pasando GOOGLE_APPLICATION_CREDENTIALS_JSON a la función. En Environment variables: edita esa variable y marca alcances Functions + Runtime (y Production). Guarda y Deploy sin caché.'
      )
    );
  }
  let creds;
  try {
    creds = JSON.parse(raw);
  } catch (err) {
    console.error('radar-ndvi credentials JSON.parse:', err.message);
    return Promise.reject(
      new Error(
        'JSON inválido en GOOGLE_APPLICATION_CREDENTIALS_JSON. Pega otra vez el archivo .json completo, sin texto de más.'
      )
    );
  }
  if (!creds.client_email || !creds.private_key) {
    return Promise.reject(
      new Error(
        'El JSON no trae client_email o private_key. Debe ser el archivo de cuenta de servicio de Google sin editar.'
      )
    );
  }
  const projectId = (process.env.EE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  if (!projectId) {
    return Promise.reject(
      new Error(
        'Falta EE_PROJECT_ID en Netlify. Añádela en Environment variables y redeploy.'
      )
    );
  }
  eeInitPromise = new Promise((resolve, reject) => {
    ee.data.authenticateViaPrivateKey(
      creds,
      () => {
        ee.initialize(
          null,
          null,
          () => resolve(ee),
          (err) => reject(err || new Error('ee.initialize falló')),
          undefined,
          projectId
        );
      },
      (err) => reject(err || new Error('authenticateViaPrivateKey falló'))
    );
  });
  return eeInitPromise;
}

function latLngPolygonToEeRing(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  const ring = polygon.map((pt) => {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return [lng, lat];
  });
  if (ring.some((x) => x === null)) return null;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([...first]);
  }
  return ring;
}

/** Polígono del predio en el momento de generar Radar (para anclar NDVI/NDMI al lugar correcto). */
function buildLocationSnapshot(location) {
  if (!location || !Array.isArray(location.polygon) || location.polygon.length < 3) return null;
  const polygon = location.polygon
    .map((pt) => {
      if (Array.isArray(pt) && pt.length >= 2) {
        const lat = Number(pt[0]);
        const lng = Number(pt[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
      }
      if (pt && typeof pt === 'object' && pt.lat != null && pt.lng != null) {
        const lat = Number(pt.lat);
        const lng = Number(pt.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
      }
      return null;
    })
    .filter(Boolean);
  if (polygon.length < 3) return null;

  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;
  let sumLat = 0;
  let sumLng = 0;
  polygon.forEach(([lat, lng]) => {
    north = Math.max(north, lat);
    south = Math.min(south, lat);
    east = Math.max(east, lng);
    west = Math.min(west, lng);
    sumLat += lat;
    sumLng += lng;
  });

  const centerFromLoc =
    location.center &&
    typeof location.center === 'object' &&
    location.center.lat != null &&
    location.center.lng != null
      ? { lat: Number(location.center.lat), lng: Number(location.center.lng) }
      : { lat: sumLat / polygon.length, lng: sumLng / polygon.length };

  return {
    polygon,
    vertex_count: polygon.length,
    center: centerFromLoc,
    bounds: { north, south, east, west },
    area_hectares:
      location.areaHectares != null && Number.isFinite(Number(location.areaHectares))
        ? Number(location.areaHectares)
        : null,
    area_m2: location.area != null && Number.isFinite(Number(location.area)) ? Number(location.area) : null,
    perimeter_m:
      location.perimeter != null && Number.isFinite(Number(location.perimeter))
        ? Number(location.perimeter)
        : null,
    captured_at: new Date().toISOString()
  };
}

function radarThumbUrl(ee, geometry, lookbackDays, indexType) {
  const end = new Date();
  const start = new Date(end.getTime() - lookbackDays * 86400000);
  const s = start.toISOString().slice(0, 10);
  const e = end.toISOString().slice(0, 10);
  const type = String(indexType || 'ndvi').toLowerCase();

  const coll = ee
    .ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filterBounds(geometry)
    .filterDate(s, e)
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 80));

  const image = coll.median();
  const isNdmi = type === 'ndmi';
  const index = isNdmi
    ? image.normalizedDifference(['B8', 'B11']).rename('NDMI').clip(geometry)
    : image.normalizedDifference(['B8', 'B4']).rename('NDVI').clip(geometry);
  // Mantener píxeles nítidos: el suavizado bilinear hacía que el índice se perdiera sobre el satélite.
  const displayIndex = index.clip(geometry);
  const vis = displayIndex.visualize(isNdmi
    ? {
        min: -0.25,
        max: 0.55,
        palette: ['7c2d12', 'ea580c', 'f59e0b', 'fde68a', 'bbf7d0', '22c55e', '0f766e', '0369a1']
      }
    : {
        min: 0.10,
        max: 0.92,
        palette: ['7f1d1d', 'b91c1c', 'ea580c', 'f59e0b', 'fde68a', 'bef264', '65a30d', '15803d', '064e3b']
      });

  return new Promise((resolve, reject) => {
    vis.getThumbURL(
      {
        dimensions: 2048,
        region: geometry,
        format: 'png'
      },
      (url, err) => {
        if (err) reject(new Error(String(err)));
        else if (!url) reject(new Error('Sin URL de miniatura'));
        else resolve({ url, dateStart: s, dateEnd: e, type });
      }
    );
  });
}

function ndviThumbUrl(ee, geometry, lookbackDays) {
  return radarThumbUrl(ee, geometry, lookbackDays, 'ndvi');
}

function ndmiThumbUrl(ee, geometry, lookbackDays) {
  return radarThumbUrl(ee, geometry, lookbackDays, 'ndmi');
}

async function getSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key);
}

async function sumMonthlyCreditsUsed(supabase, userId, mk) {
  return sumMonthlyRadarCreditsUsed(supabase, userId, mk);
}

async function getBonusCredits(supabase, userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('radar_credits_bonus')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('getBonusCredits:', error.message);
    return 0;
  }
  return Math.max(0, Math.floor(Number(data?.radar_credits_bonus) || 0));
}

function isLecturaRadarRow(row) {
  return !!(row && row.meta && row.meta.lectura);
}

function isSoilMoistureRadarRow(row) {
  return !!(row && row.meta && row.meta.soil_moisture);
}

function isPilotRadarRow(row) {
  return !!row && !isLecturaRadarRow(row) && !isSoilMoistureRadarRow(row);
}

async function getLatestRadarRow(supabase, userId, projectId) {
  // Trae varias para saltar jobs de Lectura Satelital (histórico por periodos).
  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, month_key, image_storage_path, meta')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .not('image_storage_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) {
    console.warn('getLatestRadarRow:', error.message);
    return null;
  }
  return (data || []).find(isPilotRadarRow) || null;
}

async function getRadarHistoryRows(supabase, userId, projectId, limit) {
  const want = Math.min(Math.max(Number(limit) || 24, 1), 36);
  // Pide de más porque Lectura Satelital comparte la misma tabla y no debe salir en el selector Pilot.
  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, month_key, image_storage_path, meta')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .not('image_storage_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(Math.min(want * 4, 80));
  if (error) {
    console.warn('getRadarHistoryRows:', error.message);
    return [];
  }
  return (data || []).filter(isPilotRadarRow).slice(0, want);
}

async function getRadarRowById(supabase, userId, projectId, requestId) {
  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, month_key, image_storage_path, meta')
    .eq('id', requestId)
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .not('image_storage_path', 'is', null)
    .maybeSingle();
  if (error) {
    console.warn('getRadarRowById:', error.message);
    return null;
  }
  return data;
}

function historyItemFromRow(row) {
  if (!row) return null;
  const meta = row.meta || {};
  const ndmiPath = meta.ndmi_storage_path || meta.images?.ndmi?.storage_path || null;
  const loc = meta.location_snapshot || null;
  const sceneDates = Array.isArray(meta.scene_dates)
    ? meta.scene_dates.map((d) => String(d).slice(0, 10)).filter(Boolean)
    : [];
  return {
    id: row.id,
    created_at: row.created_at,
    month_key: row.month_key,
    lectura: !!meta.lectura,
    sentinel_period: {
      from: meta.date_start || null,
      to: meta.date_end || null
    },
    scene_dates: sceneDates.length ? sceneDates : null,
    ndvi_mean: meta.ndvi_mean != null ? meta.ndvi_mean : null,
    ndmi_mean: meta.ndmi_mean != null ? meta.ndmi_mean : null,
    ndre_mean: meta.ndre_mean != null ? meta.ndre_mean : null,
    has_ndmi: !!ndmiPath,
    has_location_snapshot: !!(loc && Array.isArray(loc.polygon) && loc.polygon.length >= 3),
    location_center: loc && loc.center ? loc.center : null,
    area_hectares: loc && loc.area_hectares != null ? loc.area_hectares : null
  };
}

async function signRadarRow(supabase, row) {
  if (!row?.image_storage_path) {
    return {
      ndviSignedUrl: null,
      ndmiSignedUrl: null,
      ndreSignedUrl: null,
      rgbSignedUrl: null,
      cloudMaskSignedUrl: null
    };
  }
  const meta = row.meta || {};
  const ndmiPath = meta.ndmi_storage_path || meta.images?.ndmi?.storage_path || null;
  const ndrePath = meta.ndre_storage_path || meta.images?.ndre?.storage_path || null;
  const rgbPath = meta.rgb_storage_path || meta.images?.rgb?.storage_path || null;
  const cloudMaskPath =
    meta.cloud_mask_storage_path || meta.images?.clouds?.storage_path || null;
  const [ndviSignedUrl, ndmiSignedUrl, ndreSignedUrl, rgbSignedUrl, cloudMaskSignedUrl] =
    await Promise.all([
    signedUrlForPath(supabase, row.image_storage_path),
    signedUrlForPath(supabase, ndmiPath),
    signedUrlForPath(supabase, ndrePath),
    signedUrlForPath(supabase, rgbPath),
    signedUrlForPath(supabase, cloudMaskPath)
  ]);
  return { ndviSignedUrl, ndmiSignedUrl, ndreSignedUrl, rgbSignedUrl, cloudMaskSignedUrl };
}

async function signedUrlForPath(supabase, path, ttlSec = 3600) {
  if (!path || typeof path !== 'string' || !String(path).trim()) return null;
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(String(path).trim(), ttlSec);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch (e) {
    console.warn('signedUrlForPath:', e && e.message ? e.message : e);
    return null;
  }
}

function isAdminRadarAuthorized(event, body) {
  const hdr = event.headers || {};
  const adminSecretCfg = (process.env.RADAR_ADMIN_SECRET || '').trim();
  const adminHdrRaw = (
    hdr['x-radar-admin-secret'] ||
    hdr['X-Radar-Admin-Secret'] ||
    ''
  ).trim();
  if (adminSecretCfg && adminHdrRaw === adminSecretCfg) {
    return true;
  }
  const expectedAdminKey = (process.env.NUTRIPLANT_ADMIN_KEY || 'np_admin_key_8f4a2b9c1e7d').trim();
  const bodyAdminKey = body && body.admin_key != null ? String(body.admin_key).trim() : '';
  return !!(expectedAdminKey && bodyAdminKey === expectedAdminKey);
}

function sanitizeSearchTerm(raw) {
  return String(raw || '')
    .trim()
    .replace(/[%_,]/g, ' ')
    .slice(0, 80);
}

async function resolveProfileIdsByQuery(supabase, userQ) {
  const q = sanitizeSearchTerm(userQ);
  if (!q) return null;
  const term = '"%' + q.replace(/"/g, '') + '%"';
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .or('email.ilike.' + term + ',name.ilike.' + term)
    .limit(120);
  if (error) {
    console.warn('resolveProfileIdsByQuery:', error.message);
    return [];
  }
  return (data || []).map((r) => r.id).filter(Boolean);
}

async function resolveProjectIdsByQuery(supabase, projectQ) {
  const q = sanitizeSearchTerm(projectQ);
  if (!q) return null;
  const ids = new Set();
  const { data: byId } = await supabase.from('projects').select('id').eq('id', q).limit(5);
  (byId || []).forEach((r) => {
    if (r && r.id) ids.add(String(r.id));
  });
  const term = '"%' + q.replace(/"/g, '') + '%"';
  const { data: byName, error } = await supabase
    .from('projects')
    .select('id')
    .or('name.ilike.' + term + ',title.ilike.' + term)
    .limit(120);
  if (error) console.warn('resolveProjectIdsByQuery:', error.message);
  (byName || []).forEach((r) => {
    if (r && r.id) ids.add(String(r.id));
  });
  return Array.from(ids);
}

/**
 * Quita request_id / URLs de Lectura y radarSelectedRequestId de Pilot
 * cuando se borra una imagen (usuario o admin).
 * opts.byAdmin → mensaje "por administrador"; si no, "por el usuario".
 */
function scrubRequestIdFromProjectData(projectData, requestId, opts) {
  const id = String(requestId || '').trim();
  if (!id || !projectData || typeof projectData !== 'object') {
    return { changed: false, data: projectData };
  }
  const byAdmin = !!(opts && opts.byAdmin);
  const data = JSON.parse(JSON.stringify(projectData));
  const loc = data.location;
  if (!loc || typeof loc !== 'object') {
    return { changed: false, data: projectData };
  }
  let changed = false;

  if (String(loc.radarSelectedRequestId || '') === id) {
    delete loc.radarSelectedRequestId;
    changed = true;
  }

  function scrubRows(rows) {
    if (!Array.isArray(rows)) return rows;
    return rows.map((row) => {
      if (!row || String(row.request_id || '') !== id) return row;
      changed = true;
      const next = Object.assign({}, row);
      delete next.request_id;
      delete next.signed_url;
      delete next.ndmi_signed_url;
      delete next.ndre_signed_url;
      delete next.rgb_signed_url;
      delete next.cloud_mask_signed_url;
      next.status = 'deleted';
      next.error_code = byAdmin ? 'admin_deleted' : 'user_deleted';
      next.error_message = byAdmin
        ? 'Imagen eliminada por administrador'
        : 'Imagen eliminada por el usuario';
      return next;
    });
  }

  if (loc.lecturaSatelital && typeof loc.lecturaSatelital === 'object') {
    const ls = loc.lecturaSatelital;
    if (Array.isArray(ls.rows)) ls.rows = scrubRows(ls.rows);
    if (Array.isArray(ls.runs)) {
      ls.runs = ls.runs.map((run) => {
        if (!run || typeof run !== 'object') return run;
        const r = Object.assign({}, run);
        if (Array.isArray(r.rows)) r.rows = scrubRows(r.rows);
        return r;
      });
    }
  }

  return { changed, data };
}

/** Quita un bloque completo de Lectura Satelital del data del proyecto. */
function removeLecturaRunFromProjectData(projectData, runId) {
  const id = String(runId || '').trim();
  if (!id || !projectData || typeof projectData !== 'object') {
    return { changed: false, data: projectData };
  }
  const data = JSON.parse(JSON.stringify(projectData));
  const loc = data.location;
  if (!loc || typeof loc !== 'object' || !loc.lecturaSatelital || typeof loc.lecturaSatelital !== 'object') {
    return { changed: false, data: projectData };
  }
  const ls = loc.lecturaSatelital;
  if (!Array.isArray(ls.runs) || !ls.runs.length) {
    return { changed: false, data: projectData };
  }
  const before = ls.runs.length;
  ls.runs = ls.runs.filter((run) => run && String(run.id) !== id);
  if (ls.runs.length === before) {
    return { changed: false, data: projectData };
  }
  if (!ls.runs.length) {
    loc.lecturaSatelital = {
      runs: [],
      rows: [],
      activeRunId: null,
      updatedAt: new Date().toISOString()
    };
    return { changed: true, data };
  }
  if (String(ls.activeRunId || '') === id) {
    ls.activeRunId = ls.runs[0].id;
  }
  const active =
    ls.runs.find((r) => r && String(r.id) === String(ls.activeRunId)) || ls.runs[0];
  ls.activeRunId = active.id;
  ls.rows = Array.isArray(active.rows) ? active.rows : [];
  ls.frequency = active.frequency != null ? active.frequency : ls.frequency;
  ls.periods = active.periods != null ? active.periods : ls.periods;
  ls.endDate = active.endDate != null ? active.endDate : ls.endDate;
  ls.updatedAt = active.updatedAt || new Date().toISOString();
  if (active.franja_pct != null) ls.franja_pct = active.franja_pct;
  return { changed: true, data };
}

function collectDeleteRequestIds(body) {
  const ids = [];
  const seen = {};
  function push(raw) {
    const id = raw != null ? String(raw).trim() : '';
    if (!id || seen[id]) return;
    seen[id] = true;
    ids.push(id);
  }
  if (body && body.request_id != null) push(body.request_id);
  if (body && Array.isArray(body.request_ids)) {
    body.request_ids.forEach(push);
  }
  return ids;
}

/**
 * Borra filas radar_requests + archivos Storage y limpia referencias en el proyecto.
 * byAdmin: true usa scrub de admin; lecturaRunId quita el bloque entero de Lectura.
 */
async function purgeRadarRequestsAndScrubProject(supabase, {
  requestIds,
  projectId,
  userIdFilter,
  byAdmin,
  lecturaRunId
}) {
  const ids = (requestIds || []).map((x) => String(x).trim()).filter(Boolean);
  const result = {
    deleted_ids: [],
    missing_ids: [],
    storage: [],
    project_scrubbed: false,
    lectura_run_removed: false
  };

  let rows = [];
  if (ids.length) {
    let q = supabase
      .from('radar_requests')
      .select('id, created_at, month_key, image_storage_path, meta, user_id, project_id')
      .in('id', ids);
    if (projectId) q = q.eq('project_id', String(projectId));
    if (userIdFilter) q = q.eq('user_id', String(userIdFilter));
    const { data, error } = await q;
    if (error) {
      throw new Error(error.message || 'purge_select_failed');
    }
    rows = Array.isArray(data) ? data : [];
    const found = {};
    rows.forEach((r) => {
      found[String(r.id)] = true;
    });
    ids.forEach((id) => {
      if (!found[id]) result.missing_ids.push(id);
    });
  }

  for (const row of rows) {
    const storageResult = await deleteRadarStorageFiles(supabase, row);
    result.storage.push({ id: row.id, storage: storageResult });
    const { error: delErr } = await supabase.from('radar_requests').delete().eq('id', row.id);
    if (delErr) {
      throw new Error(delErr.message || 'purge_row_failed');
    }
    result.deleted_ids.push(String(row.id));
  }

  const projectIdDel =
    (projectId && String(projectId).trim()) ||
    (rows[0] && rows[0].project_id != null ? String(rows[0].project_id) : '');
  if (!projectIdDel) return result;

  const { data: projDel, error: projDelErr } = await supabase
    .from('projects')
    .select('id, data')
    .eq('id', projectIdDel)
    .maybeSingle();
  if (projDelErr || !projDel) return result;

  let nextData = projDel.data || {};
  let changed = false;
  const runId = lecturaRunId != null ? String(lecturaRunId).trim() : '';
  if (runId) {
    const rem = removeLecturaRunFromProjectData(nextData, runId);
    if (rem.changed) {
      nextData = rem.data;
      changed = true;
      result.lectura_run_removed = true;
    }
  }
  result.deleted_ids.forEach((rid) => {
    const scrub = scrubRequestIdFromProjectData(nextData, rid, { byAdmin: !!byAdmin });
    if (scrub.changed) {
      nextData = scrub.data;
      changed = true;
    }
  });

  if (changed) {
    const { error: updErr } = await supabase
      .from('projects')
      .update({ data: nextData, updated_at: new Date().toISOString() })
      .eq('id', projectIdDel);
    if (updErr) {
      console.warn('purgeRadarRequests scrub project:', updErr.message);
    } else {
      result.project_scrubbed = true;
    }
  }
  return result;
}

async function deleteRadarStorageFiles(supabase, row) {
  const paths = [];
  if (row && row.image_storage_path) paths.push(String(row.image_storage_path));
  const meta = (row && row.meta) || {};
  const ndmiPath = meta.ndmi_storage_path || (meta.images && meta.images.ndmi && meta.images.ndmi.storage_path) || null;
  const ndrePath = meta.ndre_storage_path || (meta.images && meta.images.ndre && meta.images.ndre.storage_path) || null;
  const rgbPath = meta.rgb_storage_path || (meta.images && meta.images.rgb && meta.images.rgb.storage_path) || null;
  const cloudMaskPath =
    meta.cloud_mask_storage_path ||
    (meta.images && meta.images.clouds && meta.images.clouds.storage_path) ||
    null;
  if (ndmiPath) paths.push(String(ndmiPath));
  if (ndrePath) paths.push(String(ndrePath));
  if (rgbPath) paths.push(String(rgbPath));
  if (cloudMaskPath) paths.push(String(cloudMaskPath));
  if (!paths.length) return { ok: true, removed: [] };
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) {
    console.warn('deleteRadarStorageFiles:', error.message);
    return { ok: false, error: error.message, removed: paths };
  }
  return { ok: true, removed: paths };
}

function latestResponse(
  latest,
  ndviSignedUrl,
  ndmiSignedUrl,
  ndreSignedUrl,
  rgbSignedUrl,
  cloudMaskSignedUrl
) {
  if (!latest) return null;
  const meta = latest.meta || {};
  const ndmiPath = meta.ndmi_storage_path || meta.images?.ndmi?.storage_path || null;
  const ndrePath = meta.ndre_storage_path || meta.images?.ndre?.storage_path || null;
  const rgbPath = meta.rgb_storage_path || meta.images?.rgb?.storage_path || null;
  const cloudMaskPath =
    meta.cloud_mask_storage_path || meta.images?.clouds?.storage_path || null;
  return {
    id: latest.id,
    created_at: latest.created_at,
    month_key: latest.month_key,
    image_storage_path: latest.image_storage_path,
    ndmi_storage_path: ndmiPath,
    ndre_storage_path: ndrePath,
    rgb_storage_path: rgbPath,
    cloud_mask_storage_path: cloudMaskPath,
    meta,
    signed_url: ndviSignedUrl,
    ndmi_signed_url: ndmiSignedUrl,
    ndre_signed_url: ndreSignedUrl || null,
    rgb_signed_url: rgbSignedUrl || null,
    cloud_mask_signed_url: cloudMaskSignedUrl || null,
    images: {
      ndvi: {
        storage_path: latest.image_storage_path,
        signed_url: ndviSignedUrl
      },
      ndmi: {
        storage_path: ndmiPath,
        signed_url: ndmiSignedUrl
      },
      ndre: {
        storage_path: ndrePath,
        signed_url: ndreSignedUrl || null
      },
      rgb: {
        storage_path: rgbPath,
        signed_url: rgbSignedUrl || null
      },
      clouds: {
        storage_path: cloudMaskPath,
        signed_url: cloudMaskSignedUrl || null
      }
    }
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Radar-Admin-Secret',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Método no permitido' });
  }

  const supabase = await getSupabaseAdmin();
  if (!supabase) {
    return jsonResponse(500, { error: 'Supabase no configurado en el servidor' });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return jsonResponse(400, { error: 'JSON inválido' });
  }

  const bodyActionEarly = String(body.action || 'status').toLowerCase();

  if (bodyActionEarly === 'admin_status') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }

    const projectIdAdm = body.project_id != null ? String(body.project_id).trim() : '';
    if (!projectIdAdm) {
      return jsonResponse(400, { error: 'project_id es obligatorio' });
    }
    const { data: projAdm, error: projAdmErr } = await supabase
      .from('projects')
      .select('id, user_id, data')
      .eq('id', projectIdAdm)
      .maybeSingle();

    if (projAdmErr || !projAdm) {
      return jsonResponse(404, {
        error: 'project_not_found',
        message: 'Proyecto no encontrado en la nube.'
      });
    }

    const ownerUserId = projAdm.user_id;
    const histLimitAdm = Math.min(Math.max(parseInt(body.history_limit, 10) || 36, 1), 48);
    const requestIdAdm = body.request_id != null ? String(body.request_id).trim() : '';
    const mkAdm = monthKey();
    const [latestAdm, historyRowsAdm, usedAdm, bonusAdm] = await Promise.all([
      getLatestRadarRow(supabase, ownerUserId, projectIdAdm),
      getRadarHistoryRows(supabase, ownerUserId, projectIdAdm, histLimitAdm),
      sumMonthlyCreditsUsed(supabase, ownerUserId, mkAdm),
      getBonusCredits(supabase, ownerUserId)
    ]);
    const baseLimitAdm = radarCredits.getMonthlyBaseLimit();
    const creditsAdm = radarCredits.buildRadarCreditsView(baseLimitAdm, bonusAdm, usedAdm);
    const historyAdm = historyRowsAdm.map(historyItemFromRow).filter(Boolean);

    let viewRowAdm = latestAdm;
    if (requestIdAdm) {
      viewRowAdm = await getRadarRowById(supabase, ownerUserId, projectIdAdm, requestIdAdm);
      if (!viewRowAdm) {
        return jsonResponse(404, {
          error: 'radar_snapshot_not_found',
          message: 'No se encontró esa imagen Radar en este proyecto.',
          history: historyAdm,
          history_count: historyAdm.length
        });
      }
    }

    let sigNdvi = null;
    let sigNdmi = null;
    let sigNdre = null;
    let sigRgb = null;
    let sigCloudMask = null;
    if (viewRowAdm?.image_storage_path) {
      const signed = await signRadarRow(supabase, viewRowAdm);
      sigNdvi = signed.ndviSignedUrl;
      sigNdmi = signed.ndmiSignedUrl;
      sigNdre = signed.ndreSignedUrl;
      sigRgb = signed.rgbSignedUrl;
      sigCloudMask = signed.cloudMaskSignedUrl;
    }

    const demPolygonAdm = locationPolygonFromProject(projAdm);
    const demInfoAdm = await buildDemStatusPayload(supabase, ownerUserId, projectIdAdm, demPolygonAdm);

    return jsonResponse(200, {
      ok: true,
      admin: true,
      project_id: projectIdAdm,
      owner_user_id: ownerUserId,
      latest: latestResponse(viewRowAdm, sigNdvi, sigNdmi, sigNdre, sigRgb, sigCloudMask),
      history: historyAdm,
      history_count: historyAdm.length,
      view_request_id: viewRowAdm ? viewRowAdm.id : null,
      is_latest:
        !latestAdm || !viewRowAdm || String(latestAdm.id) === String(viewRowAdm.id),
      credits: radarCredits.creditsApiPayload(creditsAdm, {
        month_key: mkAdm,
        selected_charged:
          viewRowAdm && viewRowAdm.meta && viewRowAdm.meta.credits_charged != null
            ? Number(viewRowAdm.meta.credits_charged)
            : null
      }),
      dem: demInfoAdm
    });
  }

  if (bodyActionEarly === 'admin_dem_status') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }
    const projectIdDem = body.project_id != null ? String(body.project_id).trim() : '';
    if (!projectIdDem) {
      return jsonResponse(400, { error: 'project_id es obligatorio' });
    }
    const { data: projDem, error: projDemErr } = await supabase
      .from('projects')
      .select('id, user_id, data')
      .eq('id', projectIdDem)
      .maybeSingle();
    if (projDemErr || !projDem) {
      return jsonResponse(404, {
        error: 'project_not_found',
        message: 'Proyecto no encontrado en la nube.'
      });
    }
    const demPolygon = locationPolygonFromProject(projDem);
    const demInfo = await buildDemStatusPayload(supabase, projDem.user_id, projectIdDem, demPolygon);
    return jsonResponse(200, {
      ok: true,
      admin: true,
      project_id: projectIdDem,
      owner_user_id: projDem.user_id,
      dem: demInfo
    });
  }

  if (bodyActionEarly === 'admin_lectura_status') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }
    const projectIdLect = body.project_id != null ? String(body.project_id).trim() : '';
    if (!projectIdLect) {
      return jsonResponse(400, { error: 'project_id es obligatorio' });
    }
    const { data: projLect, error: projLectErr } = await supabase
      .from('projects')
      .select('id, user_id, data')
      .eq('id', projectIdLect)
      .maybeSingle();
    if (projLectErr || !projLect) {
      return jsonResponse(404, {
        error: 'project_not_found',
        message: 'Proyecto no encontrado en la nube.'
      });
    }
    const ownerLect = projLect.user_id;
    const idsLect = Array.isArray(body.request_ids) ? body.request_ids : [];
    const rowsLect = await getRadarRowsByIds(supabase, ownerLect, projectIdLect, idsLect);
    const byIdLect = {};
    rowsLect.forEach((r) => { byIdLect[String(r.id)] = r; });
    const itemsLect = [];
    for (const rawId of idsLect) {
      const id = String(rawId);
      const row = byIdLect[id];
      if (!row) {
        itemsLect.push({ id, status: 'not_found' });
        continue;
      }
      const meta = row.meta || {};
      const status = row.image_storage_path
        ? 'done'
        : String(meta.status || 'pending').toLowerCase();
      let signedUrl = null;
      let ndmiSignedUrl = null;
      let ndreSignedUrl = null;
      let rgbSignedUrl = null;
      let cloudMaskSignedUrl = null;
      if (row.image_storage_path) {
        const signed = await signRadarRow(supabase, row);
        signedUrl = signed.ndviSignedUrl;
        ndmiSignedUrl = signed.ndmiSignedUrl;
        ndreSignedUrl = signed.ndreSignedUrl;
        rgbSignedUrl = signed.rgbSignedUrl;
        cloudMaskSignedUrl = signed.cloudMaskSignedUrl;
      }
      itemsLect.push({
        id,
        status,
        created_at: row.created_at,
        period_index: meta.period_index != null ? meta.period_index : null,
        period_label: meta.period_label || null,
        frequency: meta.frequency || null,
        date_start: meta.period_date_start || meta.date_start || null,
        date_end: meta.period_date_end || meta.date_end || null,
        search_date_start: meta.search_date_start || null,
        search_date_end: meta.search_date_end || null,
        scene_dates: meta.scene_dates || null,
        ndvi_mean: meta.ndvi_mean != null ? meta.ndvi_mean : null,
        ndmi_mean: meta.ndmi_mean != null ? meta.ndmi_mean : null,
        ndre_mean: meta.ndre_mean != null ? meta.ndre_mean : null,
        valid_pct: meta.valid_pct != null ? meta.valid_pct : null,
        avg_cloud_cover: meta.avg_cloud_cover != null ? meta.avg_cloud_cover : null,
        lookback_expanded: !!meta.lookback_expanded,
        expanded_to: meta.expanded_to || null,
        error_message: status === 'error' ? (meta.error_message || 'Error') : null,
        signed_url: signedUrl,
        ndmi_signed_url: ndmiSignedUrl,
        ndre_signed_url: ndreSignedUrl,
        rgb_signed_url: rgbSignedUrl,
        cloud_mask_signed_url: cloudMaskSignedUrl,
        cloud_stats: meta.cloud_stats || null
      });
    }
    const locSnap =
      (projLect.data && projLect.data.location && projLect.data.location.lecturaSatelital) ||
      null;
    return jsonResponse(200, {
      ok: true,
      admin: true,
      lectura: true,
      project_id: projectIdLect,
      owner_user_id: ownerLect,
      items: itemsLect,
      lectura_saved: locSnap
    });
  }

  if (bodyActionEarly === 'admin_user_credits') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }
    const userIdCred = body.user_id != null ? String(body.user_id).trim() : '';
    if (!userIdCred) {
      return jsonResponse(400, { error: 'user_id es obligatorio' });
    }
    const mkCred = monthKey();
    const baseCred = radarCredits.getMonthlyBaseLimit();
    const [usedCred, bonusCred] = await Promise.all([
      sumMonthlyCreditsUsed(supabase, userIdCred, mkCred),
      getBonusCredits(supabase, userIdCred)
    ]);
    const creditsCred = radarCredits.buildRadarCreditsView(baseCred, bonusCred, usedCred);
    return jsonResponse(200, {
      ok: true,
      admin: true,
      user_id: userIdCred,
      month_key: mkCred,
      credits: radarCredits.creditsApiPayload(creditsCred)
    });
  }

  if (bodyActionEarly === 'admin_list') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }

    const page = Math.max(1, parseInt(body.page, 10) || 1);
    const pageSize = Math.min(Math.max(parseInt(body.page_size, 10) || 24, 1), 48);
    const typeRaw = String(body.type || body.kind || 'all').toLowerCase();
    const type = typeRaw === 'pilot' || typeRaw === 'lectura' ? typeRaw : 'all';
    const dateFrom = body.date_from ? String(body.date_from).slice(0, 10) : '';
    const dateTo = body.date_to ? String(body.date_to).slice(0, 10) : '';

    const userIdsFilter = await resolveProfileIdsByQuery(supabase, body.user_q || body.user_query || '');
    const projectIdsFilter = await resolveProjectIdsByQuery(
      supabase,
      body.project_q || body.project_query || ''
    );

    if (userIdsFilter && !userIdsFilter.length) {
      return jsonResponse(200, {
        ok: true,
        admin: true,
        items: [],
        page,
        page_size: pageSize,
        total: 0,
        has_more: false,
        type
      });
    }
    if (projectIdsFilter && !projectIdsFilter.length) {
      return jsonResponse(200, {
        ok: true,
        admin: true,
        items: [],
        page,
        page_size: pageSize,
        total: 0,
        has_more: false,
        type
      });
    }

    // Pedimos de más y filtramos Pilot/Lectura en JS (meta.lectura no siempre está indexado).
    const fetchMul = type === 'all' ? 1 : 3;
    const fetchLimit = Math.min(page * pageSize * fetchMul + pageSize * fetchMul, 400);
    let q = supabase
      .from('radar_requests')
      .select('id, created_at, month_key, image_storage_path, meta, user_id, project_id')
      .not('image_storage_path', 'is', null)
      .order('created_at', { ascending: false })
      .limit(fetchLimit);

    if (userIdsFilter) q = q.in('user_id', userIdsFilter);
    if (projectIdsFilter) q = q.in('project_id', projectIdsFilter);
    if (dateFrom) q = q.gte('created_at', dateFrom + 'T00:00:00.000Z');
    if (dateTo) q = q.lte('created_at', dateTo + 'T23:59:59.999Z');

    const { data: rawRows, error: listErr } = await q;
    if (listErr) {
      console.error('admin_list:', listErr.message);
      return jsonResponse(500, { error: 'admin_list_failed', message: listErr.message });
    }

    let filtered = (rawRows || []).filter((row) => {
      if (type === 'lectura') return isLecturaRadarRow(row);
      if (type === 'pilot') return isPilotRadarRow(row);
      return !isSoilMoistureRadarRow(row);
    });

    const totalApprox = filtered.length;
    const start = (page - 1) * pageSize;
    const pageRows = filtered.slice(start, start + pageSize);
    const hasMore = filtered.length > start + pageSize || (rawRows || []).length >= fetchLimit;

    const userIds = [...new Set(pageRows.map((r) => r.user_id).filter(Boolean))];
    const projectIds = [...new Set(pageRows.map((r) => r.project_id).filter(Boolean))];

    const [profilesRes, projectsRes] = await Promise.all([
      userIds.length
        ? supabase.from('profiles').select('id, email, name').in('id', userIds)
        : Promise.resolve({ data: [] }),
      projectIds.length
        ? supabase.from('projects').select('id, user_id, name, title').in('id', projectIds)
        : Promise.resolve({ data: [] })
    ]);

    const profileById = {};
    (profilesRes.data || []).forEach((p) => {
      profileById[String(p.id)] = p;
    });
    const projectById = {};
    (projectsRes.data || []).forEach((p) => {
      projectById[String(p.id)] = p;
    });

    const items = [];
    for (const row of pageRows) {
      const meta = row.meta || {};
      const signed = await signRadarRow(supabase, row);
      const prof = profileById[String(row.user_id)] || null;
      const proj = projectById[String(row.project_id)] || null;
      const sceneDates = Array.isArray(meta.scene_dates)
        ? meta.scene_dates.map((d) => String(d).slice(0, 10)).filter(Boolean)
        : [];
      items.push({
        id: row.id,
        created_at: row.created_at,
        month_key: row.month_key,
        user_id: row.user_id,
        project_id: row.project_id,
        kind: isLecturaRadarRow(row) ? 'lectura' : 'pilot',
        user_email: prof && prof.email ? prof.email : null,
        user_name: prof && prof.name ? prof.name : null,
        project_name: (proj && (proj.name || proj.title)) || null,
        period_label: meta.period_label || null,
        period_index: meta.period_index != null ? meta.period_index : null,
        frequency: meta.frequency || null,
        date_start: meta.period_date_start || meta.date_start || null,
        date_end: meta.period_date_end || meta.date_end || null,
        scene_dates: sceneDates.length ? sceneDates : null,
        ndvi_mean: meta.ndvi_mean != null ? meta.ndvi_mean : null,
        ndmi_mean: meta.ndmi_mean != null ? meta.ndmi_mean : null,
        ndre_mean: meta.ndre_mean != null ? meta.ndre_mean : null,
        valid_pct: meta.valid_pct != null ? meta.valid_pct : null,
        avg_cloud_cover: meta.avg_cloud_cover != null ? meta.avg_cloud_cover : null,
        lookback_expanded: !!meta.lookback_expanded,
        scene_count: meta.scene_count != null ? meta.scene_count : (sceneDates.length || null),
        credits_charged: meta.credits_charged != null ? Number(meta.credits_charged) : null,
        signed_url: signed.ndviSignedUrl,
        ndmi_signed_url: signed.ndmiSignedUrl,
        ndre_signed_url: signed.ndreSignedUrl,
        rgb_signed_url: signed.rgbSignedUrl,
        cloud_mask_signed_url: signed.cloudMaskSignedUrl,
        cloud_stats: meta.cloud_stats || null,
        has_ndmi: !!(meta.ndmi_storage_path || (meta.images && meta.images.ndmi && meta.images.ndmi.storage_path)),
        has_ndre: !!(meta.ndre_storage_path || (meta.images && meta.images.ndre && meta.images.ndre.storage_path)),
        has_rgb: !!(meta.rgb_storage_path || (meta.images && meta.images.rgb && meta.images.rgb.storage_path)),
        has_cloud_mask: !!(
          meta.cloud_mask_storage_path ||
          (meta.images && meta.images.clouds && meta.images.clouds.storage_path)
        )
      });
    }

    return jsonResponse(200, {
      ok: true,
      admin: true,
      items,
      page,
      page_size: pageSize,
      total: totalApprox,
      has_more: hasMore,
      type
    });
  }

  if (bodyActionEarly === 'admin_delete') {
    if (!isAdminRadarAuthorized(event, body)) {
      return jsonResponse(403, {
        error: 'admin_unauthorized',
        message: 'Acceso admin denegado. Abre el panel con ?k= válido o usa X-Radar-Admin-Secret.'
      });
    }

    const requestIdsDel = collectDeleteRequestIds(body);
    const lecturaRunIdDel =
      body.lectura_run_id != null ? String(body.lectura_run_id).trim() : '';
    if (!requestIdsDel.length && !lecturaRunIdDel) {
      return jsonResponse(400, {
        error: 'request_id_required',
        message: 'Indica request_id, request_ids o lectura_run_id.'
      });
    }

    // Si solo llega el run, recolectar IDs desde el proyecto en nube.
    let idsToDelete = requestIdsDel.slice();
    let projectIdHint =
      body.project_id != null ? String(body.project_id).trim() : '';
    if (lecturaRunIdDel && !idsToDelete.length) {
      if (!projectIdHint) {
        return jsonResponse(400, {
          error: 'project_id_required',
          message: 'Con lectura_run_id hace falta project_id (o request_ids).'
        });
      }
      const { data: projHint, error: projHintErr } = await supabase
        .from('projects')
        .select('id, data')
        .eq('id', projectIdHint)
        .maybeSingle();
      if (projHintErr || !projHint) {
        return jsonResponse(404, {
          error: 'project_not_found',
          message: 'Proyecto no encontrado.'
        });
      }
      const ls =
        projHint.data &&
        projHint.data.location &&
        projHint.data.location.lecturaSatelital
          ? projHint.data.location.lecturaSatelital
          : null;
      const run =
        ls && Array.isArray(ls.runs)
          ? ls.runs.find((r) => r && String(r.id) === lecturaRunIdDel)
          : null;
      const rowsSrc =
        run && Array.isArray(run.rows)
          ? run.rows
          : ls && Array.isArray(ls.rows) && String(ls.activeRunId || '') === lecturaRunIdDel
            ? ls.rows
            : [];
      rowsSrc.forEach((row) => {
        if (row && row.request_id) idsToDelete.push(String(row.request_id));
      });
      // Dedup
      idsToDelete = collectDeleteRequestIds({ request_ids: idsToDelete });
    }

    if (!idsToDelete.length && !lecturaRunIdDel) {
      return jsonResponse(404, {
        error: 'radar_not_found',
        message: 'No se encontró esa imagen Radar.'
      });
    }

    let purge;
    try {
      purge = await purgeRadarRequestsAndScrubProject(supabase, {
        requestIds: idsToDelete,
        projectId: projectIdHint || undefined,
        userIdFilter: null,
        byAdmin: true,
        lecturaRunId: lecturaRunIdDel || undefined
      });
    } catch (purgeErr) {
      console.error('admin_delete purge:', purgeErr.message || purgeErr);
      return jsonResponse(500, {
        error: 'admin_delete_failed',
        message: purgeErr.message || String(purgeErr)
      });
    }

    if (!purge.deleted_ids.length && !purge.lectura_run_removed) {
      return jsonResponse(404, {
        error: 'radar_not_found',
        message: 'No se encontró esa imagen Radar.'
      });
    }

    const firstId = purge.deleted_ids[0] || requestIdsDel[0] || null;
    return jsonResponse(200, {
      ok: true,
      admin: true,
      deleted: true,
      request_id: firstId,
      request_ids: purge.deleted_ids,
      missing_ids: purge.missing_ids,
      kind: purge.deleted_ids.length > 1 || lecturaRunIdDel ? 'lectura' : 'pilot',
      project_id: projectIdHint || null,
      lectura_run_id: lecturaRunIdDel || null,
      lectura_run_removed: !!purge.lectura_run_removed,
      storage: purge.storage,
      project_scrubbed: !!purge.project_scrubbed
    });
  }

  const authHeader = (event.headers && (event.headers.Authorization || event.headers.authorization)) || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const accessToken = (body.access_token && String(body.access_token).trim()) || bearer;
  if (!accessToken) {
    return jsonResponse(401, { error: 'Falta access_token o cabecera Authorization' });
  }

  const { resolveRadarUserId } = require('./lib/radar-user-auth');
  const userId = await resolveRadarUserId(supabase, accessToken);
  if (!userId) {
    return jsonResponse(401, { error: 'Token inválido o expirado' });
  }

  const projectId = body.project_id != null ? String(body.project_id).trim() : '';
  if (!projectId) {
    return jsonResponse(400, { error: 'project_id es obligatorio' });
  }

  const action = String(body.action || 'status').toLowerCase();
  const mk = monthKey();
  const baseLimit = radarCredits.getMonthlyBaseLimit();
  const bonus = await getBonusCredits(supabase, userId);
  const used = await sumMonthlyCreditsUsed(supabase, userId, mk);
  let creditsView = radarCredits.buildRadarCreditsView(baseLimit, bonus, used);

  const { data: proj, error: projErr } = await supabase
    .from('projects')
    .select('id, user_id, data')
    .eq('id', projectId)
    .maybeSingle();

  if (projErr || !proj) {
    return jsonResponse(404, {
      error: 'project_not_found',
      message: 'Proyecto no encontrado en la nube. Sincroniza proyectos o revisa el ID.'
    });
  }
  if (proj.user_id !== userId) {
    return jsonResponse(403, { error: 'Este proyecto no pertenece a tu cuenta.' });
  }

  const historyLimit = Math.min(Math.max(parseInt(body.history_limit, 10) || 24, 1), 36);
  const latest = await getLatestRadarRow(supabase, userId, projectId);
  const historyRows = await getRadarHistoryRows(supabase, userId, projectId, historyLimit);
  const history = historyRows.map(historyItemFromRow).filter(Boolean);

  if (action === 'status') {
    let lastSignedUrl = null;
    let lastNdmiSignedUrl = null;
    let lastNdreSignedUrl = null;
    let lastRgbSignedUrl = null;
    let lastCloudMaskSignedUrl = null;
    if (latest?.image_storage_path) {
      const signed = await signRadarRow(supabase, latest);
      lastSignedUrl = signed.ndviSignedUrl;
      lastNdmiSignedUrl = signed.ndmiSignedUrl;
      lastNdreSignedUrl = signed.ndreSignedUrl;
      lastRgbSignedUrl = signed.rgbSignedUrl;
      lastCloudMaskSignedUrl = signed.cloudMaskSignedUrl;
    }
    const pendingJob = await getPendingPilotJobForStatus(supabase, userId, projectId);
    const lastFailedJob = pendingJob
      ? null
      : await getLatestFailedPilotJob(supabase, userId, projectId);
    const areaHa = radarCredits.getAreaHectaresFromLocation(proj.data?.location);
    const pricing = radarCredits.getRadarCreditPricingInfo(areaHa);
    const demPolygon = locationPolygonFromProject(proj);
    const demInfo = await buildDemStatusPayload(supabase, userId, projectId, demPolygon);
    return jsonResponse(200, {
      ok: true,
      month_key: mk,
      credits: radarCredits.creditsApiPayload(creditsView),
      pricing,
      latest: latestResponse(
        latest,
        lastSignedUrl,
        lastNdmiSignedUrl,
        lastNdreSignedUrl,
        lastRgbSignedUrl,
        lastCloudMaskSignedUrl
      ),
      pending_job: pendingJob,
      last_failed_job: lastFailedJob,
      history,
      dem: demInfo
    });
  }

  if (action === 'view') {
    const requestId = body.request_id != null ? String(body.request_id).trim() : '';
    let row = latest;
    if (requestId) {
      row = await getRadarRowById(supabase, userId, projectId, requestId);
      if (!row) {
        return jsonResponse(404, {
          error: 'radar_snapshot_not_found',
          message: 'No se encontró esa imagen Radar en este proyecto.'
        });
      }
    }
    if (!row?.image_storage_path) {
      return jsonResponse(404, {
        error: 'no_radar_image',
        message: 'Aún no hay imágenes Radar guardadas para este proyecto.'
      });
    }
    const signed = await signRadarRow(supabase, row);
    return jsonResponse(200, {
      ok: true,
      snapshot: latestResponse(
        row,
        signed.ndviSignedUrl,
        signed.ndmiSignedUrl,
        signed.ndreSignedUrl,
        signed.rgbSignedUrl,
        signed.cloudMaskSignedUrl
      )
    });
  }

  if (action === 'delete') {
    const requestIdsDel = collectDeleteRequestIds(body);
    const lecturaRunIdDel =
      body.lectura_run_id != null ? String(body.lectura_run_id).trim() : '';
    if (!requestIdsDel.length && !lecturaRunIdDel) {
      return jsonResponse(400, {
        error: 'request_id_required',
        message: 'Indica la imagen o el bloque de Lectura a eliminar.'
      });
    }

    let idsToDelete = requestIdsDel.slice();
    if (lecturaRunIdDel && !idsToDelete.length) {
      const ls =
        proj.data && proj.data.location && proj.data.location.lecturaSatelital
          ? proj.data.location.lecturaSatelital
          : null;
      const run =
        ls && Array.isArray(ls.runs)
          ? ls.runs.find((r) => r && String(r.id) === lecturaRunIdDel)
          : null;
      const rowsSrc =
        run && Array.isArray(run.rows)
          ? run.rows
          : ls && Array.isArray(ls.rows) && String(ls.activeRunId || '') === lecturaRunIdDel
            ? ls.rows
            : [];
      rowsSrc.forEach((row) => {
        if (row && row.request_id) idsToDelete.push(String(row.request_id));
      });
      idsToDelete = collectDeleteRequestIds({ request_ids: idsToDelete });
    }

    if (!idsToDelete.length && !lecturaRunIdDel) {
      return jsonResponse(404, {
        error: 'radar_not_found',
        message: 'No se encontró esa imagen Radar en este proyecto.'
      });
    }

    let purge;
    try {
      purge = await purgeRadarRequestsAndScrubProject(supabase, {
        requestIds: idsToDelete,
        projectId,
        userIdFilter: userId,
        byAdmin: false,
        lecturaRunId: lecturaRunIdDel || undefined
      });
    } catch (purgeErr) {
      console.error('user delete purge:', purgeErr.message || purgeErr);
      return jsonResponse(500, {
        error: 'delete_failed',
        message: purgeErr.message || String(purgeErr)
      });
    }

    if (!purge.deleted_ids.length && !purge.lectura_run_removed) {
      return jsonResponse(404, {
        error: 'radar_not_found',
        message: 'No se encontró esa imagen Radar en este proyecto.'
      });
    }

    // Refrescar créditos/historial tras borrar (no regenera nada).
    creditsView = radarCredits.buildRadarCreditsView(
      baseLimit,
      bonus,
      await sumMonthlyCreditsUsed(supabase, userId, mk)
    );
    const historyAfter = (
      await getRadarHistoryRows(supabase, userId, projectId, historyLimit)
    )
      .map(historyItemFromRow)
      .filter(Boolean);

    return jsonResponse(200, {
      ok: true,
      deleted: true,
      request_id: purge.deleted_ids[0] || null,
      request_ids: purge.deleted_ids,
      missing_ids: purge.missing_ids,
      lectura_run_id: lecturaRunIdDel || null,
      lectura_run_removed: !!purge.lectura_run_removed,
      project_scrubbed: !!purge.project_scrubbed,
      storage: purge.storage,
      month_key: mk,
      credits: radarCredits.creditsApiPayload(creditsView),
      history: historyAfter
    });
  }

  if (action === 'lectura_status') {
    const ids = Array.isArray(body.request_ids) ? body.request_ids : [];
    const rows = await getRadarRowsByIds(supabase, userId, projectId, ids);
    const byId = {};
    rows.forEach((r) => { byId[String(r.id)] = r; });
    const items = [];
    for (const rawId of ids) {
      const id = String(rawId);
      const row = byId[id];
      if (!row) {
        items.push({ id, status: 'not_found' });
        continue;
      }
      const meta = row.meta || {};
      const status = row.image_storage_path
        ? 'done'
        : String(meta.status || 'pending').toLowerCase();
      let signedUrl = null;
      let ndmiSignedUrl = null;
      let ndreSignedUrl = null;
      let rgbSignedUrl = null;
      let cloudMaskSignedUrl = null;
      if (row.image_storage_path) {
        const signed = await signRadarRow(supabase, row);
        signedUrl = signed.ndviSignedUrl;
        ndmiSignedUrl = signed.ndmiSignedUrl;
        ndreSignedUrl = signed.ndreSignedUrl;
        rgbSignedUrl = signed.rgbSignedUrl;
        cloudMaskSignedUrl = signed.cloudMaskSignedUrl;
      }
      const lowCoverage = /radar_low_coverage|cobertura satelital útil|píxeles válidos|No hay escenas/i.test(
        String(meta.error_message || '')
      );
      const incomplete = !!(
        meta.image_incomplete ||
        meta.error_code === 'radar_incomplete_coverage'
      );
      const omitted = !!(meta.image_omitted && !row.image_storage_path);
      items.push({
        id,
        status,
        created_at: row.created_at,
        period_index: meta.period_index != null ? meta.period_index : null,
        period_label: meta.period_label || null,
        frequency: meta.frequency || null,
        date_start: meta.period_date_start || meta.date_start || null,
        date_end: meta.period_date_end || meta.date_end || null,
        search_date_start: meta.search_date_start || null,
        search_date_end: meta.search_date_end || null,
        scene_dates: meta.scene_dates || null,
        ndvi_mean: meta.ndvi_mean != null ? meta.ndvi_mean : null,
        ndmi_mean: meta.ndmi_mean != null ? meta.ndmi_mean : null,
        ndre_mean: meta.ndre_mean != null ? meta.ndre_mean : null,
        valid_pct: meta.valid_pct != null ? meta.valid_pct : null,
        avg_cloud_cover: meta.avg_cloud_cover != null ? meta.avg_cloud_cover : null,
        scene_count: meta.scene_count != null ? meta.scene_count : null,
        lookback_expanded: !!meta.lookback_expanded,
        expanded_to: meta.expanded_to || null,
        image_omitted: omitted,
        image_incomplete: incomplete && !omitted,
        incomplete_reason:
          meta.incomplete_reason ||
          (incomplete ? meta.status_message : null) ||
          null,
        omit_reason: omitted ? meta.omit_reason || meta.status_message || null : null,
        error_message:
          status === 'error'
            ? meta.error_message || 'Error'
            : omitted
              ? meta.omit_reason || meta.status_message || null
              : incomplete
                ? meta.incomplete_reason || meta.status_message || null
                : null,
        error_code:
          status === 'error' && lowCoverage
            ? 'radar_low_coverage'
            : omitted
              ? 'radar_incomplete_coverage'
              : incomplete
                ? 'radar_incomplete_coverage'
                : null,
        signed_url: signedUrl,
        ndmi_signed_url: ndmiSignedUrl,
        ndre_signed_url: ndreSignedUrl,
        rgb_signed_url: rgbSignedUrl,
        cloud_mask_signed_url: cloudMaskSignedUrl,
        cloud_stats: meta.cloud_stats || null
      });
    }
    return jsonResponse(200, { ok: true, items });
  }

  if (action === 'lectura_recover') {
    const { lecturaStateFromRequests, lecturaStateHasRows } = require('./lib/public-mcp-radar-write');
    const loc = proj.data && proj.data.location && typeof proj.data.location === 'object' ? proj.data.location : {};
    const existing = loc.lecturaSatelital && typeof loc.lecturaSatelital === 'object' ? loc.lecturaSatelital : null;
    if (lecturaStateHasRows(existing)) {
      return jsonResponse(200, { ok: true, recovered: false, state: existing });
    }
    const { data: lecturaRows, error: lecturaErr } = await supabase
      .from('radar_requests')
      .select('id, created_at, image_storage_path, meta')
      .eq('user_id', userId)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(80);
    if (lecturaErr) {
      return jsonResponse(500, {
        error: 'lectura_recover_failed',
        message: lecturaErr.message
      });
    }
    const recovered = lecturaStateFromRequests(lecturaRows);
    if (!recovered) {
      return jsonResponse(200, { ok: true, recovered: false, state: null });
    }
    const { data: freshProj, error: freshErr } = await supabase
      .from('projects')
      .select('id, data')
      .eq('id', projectId)
      .eq('user_id', userId)
      .maybeSingle();
    if (freshErr || !freshProj) {
      return jsonResponse(500, {
        error: 'lectura_recover_failed',
        message: (freshErr && freshErr.message) || 'No se pudo guardar el histórico recuperado.'
      });
    }
    const freshData = freshProj.data && typeof freshProj.data === 'object' ? freshProj.data : {};
    const freshLoc =
      freshData.location && typeof freshData.location === 'object' ? Object.assign({}, freshData.location) : {};
    if (lecturaStateHasRows(freshLoc.lecturaSatelital)) {
      return jsonResponse(200, { ok: true, recovered: false, state: freshLoc.lecturaSatelital });
    }
    freshLoc.lecturaSatelital = recovered;
    const { error: saveErr } = await supabase
      .from('projects')
      .update({
        data: Object.assign({}, freshData, { location: freshLoc }),
        updated_at: new Date().toISOString()
      })
      .eq('id', projectId)
      .eq('user_id', userId);
    if (saveErr) {
      return jsonResponse(500, { error: 'lectura_recover_failed', message: saveErr.message });
    }
    return jsonResponse(200, { ok: true, recovered: true, state: recovered });
  }

  if (action === 'dem_status') {
    const polygon = locationPolygonFromProject(proj);
    const demInfo = await buildDemStatusPayload(supabase, userId, projectId, polygon);
    return jsonResponse(200, { ok: true, project_id: projectId, dem: demInfo });
  }

  if (action === 'generate_dem') {
    const polygon = locationPolygonFromProject(proj);
    if (!polygon || polygon.length < 3) {
      return jsonResponse(400, {
        error: 'no_polygon',
        message: 'Guarda un polígono del predio en la nube antes de generar el relieve.'
      });
    }
    const areaHa = radarCredits.getAreaHectaresFromLocation(proj.data?.location);
    const areaLimitErr = radarCredits.getRadarAreaLimitError(areaHa);
    if (areaLimitErr) {
      return jsonResponse(400, {
        error: areaLimitErr.code || 'area_limit',
        message: areaLimitErr.message
      });
    }

    const force = body.force === true || body.force === 'true' || body.force === 1;
    const hash = polygonHash(polygon);
    const existing = await buildDemStatusPayload(supabase, userId, projectId, polygon);
    if (
      !force &&
      existing.has_dem &&
      existing.has_elev &&
      !existing.dem_stale &&
      existing.dem_signed_url
    ) {
      return jsonResponse(200, {
        ok: true,
        cached: true,
        project_id: projectId,
        dem_signed_url: existing.dem_signed_url,
        elev_signed_url: existing.elev_signed_url,
        dem: existing
      });
    }

    try {
      const demTiles = await findCopDemGlo30Urls(polygon);
      const rendered = await renderDemSlopePng(
        {
          urls: demTiles.urls,
          bbox4326: demTiles.bbox4326 || bboxFromPolygon(polygon),
          polygon
        },
        { maxDim: Math.min(Math.max(parseInt(body.max_dim, 10) || 512, 128), 1024) }
      );

      const storagePath = demSlopeStoragePath(userId, projectId);
      const elevStoragePath = demElevStoragePath(userId, projectId);
      const metaPath = demSlopeMetaPath(userId, projectId);
      const meta = {
        polygon_hash: hash,
        generated_at: new Date().toISOString(),
        slope_min: rendered.slope_min,
        slope_max: rendered.slope_max,
        slope_mean: rendered.slope_mean,
        elev_min: rendered.elev_min,
        elev_max: rendered.elev_max,
        elev_mean: rendered.elev_mean,
        source: rendered.source || 'cop-dem-glo-30',
        width: rendered.width,
        height: rendered.height,
        item_ids: demTiles.itemIds || [],
        vis: rendered.vis || null,
        elev_vis: rendered.elev_vis || null
      };

      const uploads = [
        supabase.storage.from(BUCKET).upload(storagePath, rendered.png, {
          contentType: 'image/png',
          upsert: true
        }),
        supabase.storage.from(BUCKET).upload(metaPath, Buffer.from(JSON.stringify(meta), 'utf8'), {
          contentType: 'application/json',
          upsert: true
        })
      ];
      if (rendered.elevPng) {
        uploads.push(
          supabase.storage.from(BUCKET).upload(elevStoragePath, rendered.elevPng, {
            contentType: 'image/png',
            upsert: true
          })
        );
      }
      const [upPng, upMeta, upElev] = await Promise.all(uploads);
      if (upPng.error) {
        console.error('generate_dem upload png:', upPng.error.message);
        return jsonResponse(500, {
          error: 'dem_upload_failed',
          message: upPng.error.message || 'No se pudo guardar la imagen de relieve.'
        });
      }
      if (upMeta.error) {
        console.warn('generate_dem upload meta:', upMeta.error.message);
      }
      if (upElev && upElev.error) {
        console.warn('generate_dem upload elev:', upElev.error.message);
      }

      const [signedUrl, elevSignedUrl] = await Promise.all([
        signedUrlForPath(supabase, storagePath, 3600),
        rendered.elevPng ? signedUrlForPath(supabase, elevStoragePath, 3600) : Promise.resolve(null)
      ]);
      const demInfo = await buildDemStatusPayload(supabase, userId, projectId, polygon);
      return jsonResponse(200, {
        ok: true,
        cached: false,
        project_id: projectId,
        dem_signed_url: signedUrl || demInfo.dem_signed_url,
        elev_signed_url: elevSignedUrl || demInfo.elev_signed_url,
        dem: demInfo.has_dem
          ? demInfo
          : {
              ...demInfo,
              has_dem: !!signedUrl,
              has_elev: !!elevSignedUrl,
              dem_signed_url: signedUrl,
              elev_signed_url: elevSignedUrl,
              dem_meta: meta
            }
      });
    } catch (e) {
      console.error('generate_dem:', e && e.message ? e.message : e);
      return jsonResponse(500, {
        error: 'dem_generate_failed',
        message: (e && e.message) || 'No se pudo generar el relieve del predio.'
      });
    }
  }

  if (action !== 'generate') {
    return jsonResponse(400, {
      error: 'action debe ser status, view, generate, dem_status o generate_dem'
    });
  }

  let lastSignedUrl = null;
  let lastNdmiSignedUrl = null;
  let lastNdreSignedUrl = null;
  let lastRgbSignedUrl = null;
  let lastCloudMaskSignedUrl = null;
  if (latest?.image_storage_path) {
    const signedLatest = await signRadarRow(supabase, latest);
    lastSignedUrl = signedLatest.ndviSignedUrl;
    lastNdmiSignedUrl = signedLatest.ndmiSignedUrl;
    lastNdreSignedUrl = signedLatest.ndreSignedUrl;
    lastRgbSignedUrl = signedLatest.rgbSignedUrl;
    lastCloudMaskSignedUrl = signedLatest.cloudMaskSignedUrl;
  }

  const polygon = proj.data?.location?.polygon;
  const ring = latLngPolygonToEeRing(polygon);
  if (!ring) {
    return jsonResponse(400, {
      error: 'no_polygon',
      message: 'El proyecto no tiene polígono en la nube. Guarda la ubicación y sincroniza.'
    });
  }

  const areaHa = radarCredits.getAreaHectaresFromLocation(proj.data?.location);
  const creditCost = radarCredits.getRadarCreditCostForArea(areaHa);
  const pricing = radarCredits.getRadarCreditPricingInfo(areaHa);
  const areaLimitErr = radarCredits.getRadarAreaLimitError(areaHa);
  if (areaLimitErr) {
    return jsonResponse(400, {
      ...areaLimitErr,
      credits: radarCredits.creditsApiPayload(creditsView),
      pricing
    });
  }

  if (!radarCredits.canAffordRadarCredits(creditsView, creditCost)) {
    return jsonResponse(429, {
      error: 'radar_quota_exceeded',
      message:
        'No tienes créditos Radar suficientes este mes. Este predio requiere ' +
        creditCost +
        ' crédito' +
        (creditCost === 1 ? '' : 's') +
        (areaHa != null ? ' (' + areaHa.toFixed(2) + ' ha).' : '.'),
      credits: radarCredits.creditsApiPayload(creditsView, { required: creditCost }),
      pricing
    });
  }

  const { count: snapshotMonthCount, error: snapErr } = await supabase
    .from('radar_requests')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .eq('month_key', mk)
    .not('image_storage_path', 'is', null);

  if (snapErr) {
    console.warn('snapshot month check:', snapErr.message);
  }
  const hasSnapshotThisMonth = (snapshotMonthCount || 0) > 0;
  if (hasSnapshotThisMonth && !body.force) {
    return jsonResponse(409, {
      error: 'already_generated_this_month',
      message: 'Este mes ya hay un Radar para este proyecto. Usa «Ver última» o reintenta con force si debes regenerar.',
      pricing,
      latest: latestResponse(
        latest,
        lastSignedUrl,
        lastNdmiSignedUrl,
        lastNdreSignedUrl,
        lastRgbSignedUrl,
        lastCloudMaskSignedUrl
      ) || {
        signed_url: lastSignedUrl,
        ndmi_signed_url: lastNdmiSignedUrl,
        ndre_signed_url: lastNdreSignedUrl,
        rgb_signed_url: lastRgbSignedUrl,
        cloud_mask_signed_url: lastCloudMaskSignedUrl,
        month_key: mk
      }
    });
  }

  let ee;
  try {
    ee = require('@google/earthengine');
    await ensureEarthEngine(ee);
  } catch (e) {
    console.error('EE init:', e);
    return jsonResponse(500, {
      error: 'earthengine_init_failed',
      message: e.message || 'No se pudo inicializar Earth Engine'
    });
  }

  const geometry = ee.Geometry.Polygon([ring]);
  let thumb;
  let ndmiThumb;
  try {
    [thumb, ndmiThumb] = await Promise.all([
      ndviThumbUrl(ee, geometry, LOOKBACK_DAYS_FIRST),
      ndmiThumbUrl(ee, geometry, LOOKBACK_DAYS_FIRST)
    ]);
  } catch (e1) {
    try {
      [thumb, ndmiThumb] = await Promise.all([
        ndviThumbUrl(ee, geometry, LOOKBACK_DAYS_FALLBACK),
        ndmiThumbUrl(ee, geometry, LOOKBACK_DAYS_FALLBACK)
      ]);
    } catch (e2) {
      console.error('Radar thumb:', e2);
      return jsonResponse(502, {
        error: 'radar_render_failed',
        message: (e2 && e2.message) || 'No se pudo generar la miniatura Radar'
      });
    }
  }

  let buf;
  let ndmiBuf;
  try {
    const [res, ndmiRes] = await Promise.all([fetch(thumb.url), fetch(ndmiThumb.url)]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!ndmiRes.ok) throw new Error(`NDMI HTTP ${ndmiRes.status}`);
    const [ndviAb, ndmiAb] = await Promise.all([res.arrayBuffer(), ndmiRes.arrayBuffer()]);
    buf = Buffer.from(ndviAb);
    ndmiBuf = Buffer.from(ndmiAb);
  } catch (e) {
    console.error('fetch thumb:', e);
    return jsonResponse(502, { error: 'thumb_download_failed', message: e.message });
  }

  const ts = Date.now();
  const storagePath = `${userId}/${projectId}/${mk}_${ts}_ndvi.png`;
  const ndmiStoragePath = `${userId}/${projectId}/${mk}_${ts}_ndmi.png`;

  const [upNdvi, upNdmi] = await Promise.all([
    supabase.storage.from(BUCKET).upload(storagePath, buf, {
      contentType: 'image/png',
      upsert: true
    }),
    supabase.storage.from(BUCKET).upload(ndmiStoragePath, ndmiBuf, {
      contentType: 'image/png',
      upsert: true
    })
  ]);
  if (upNdvi.error) {
    console.error('storage upload:', upNdvi.error);
    return jsonResponse(500, { error: 'storage_upload_failed', message: upNdvi.error.message });
  }
  if (upNdmi.error) {
    console.error('storage upload ndmi:', upNdmi.error);
    return jsonResponse(500, { error: 'storage_upload_failed', message: upNdmi.error.message });
  }

  const meta = {
    date_start: thumb.dateStart,
    date_end: thumb.dateEnd,
    source: 'COPERNICUS/S2_SR_HARMONIZED',
    location_snapshot: buildLocationSnapshot(proj.data?.location),
    area_hectares: areaHa,
    credits_charged: creditCost,
    ndvi_vis: { min: 0.10, max: 0.92, style: 'balanced_crisp' },
    ndmi_storage_path: ndmiStoragePath,
    ndmi_vis: { min: -0.25, max: 0.55, style: 'canopy_water_crisp' },
    images: {
      ndvi: { storage_path: storagePath, label: 'NDVI', description: 'Vigor relativo / actividad vegetativa' },
      ndmi: { storage_path: ndmiStoragePath, label: 'NDMI', description: 'Condición hídrica relativa del dosel' }
    }
  };

  const { data: insRow, error: insErr } = await supabase
    .from('radar_requests')
    .insert({
      user_id: userId,
      project_id: projectId,
      month_key: mk,
      image_storage_path: storagePath,
      meta
    })
    .select('id, created_at')
    .single();

  if (insErr) {
    console.error('radar_requests insert:', insErr);
    return jsonResponse(500, { error: 'db_insert_failed', message: insErr.message });
  }

  const charged = await radarCredits.applyRadarCreditCharge(
    supabase,
    userId,
    baseLimit,
    bonus,
    used,
    creditCost
  );
  creditsView = charged.ok ? charged.credits : radarCredits.buildRadarCreditsView(baseLimit, bonus, used + creditCost);

  const [signed, ndmiSigned] = await Promise.all([
    signedUrlForPath(supabase, storagePath),
    signedUrlForPath(supabase, ndmiStoragePath)
  ]);

  return jsonResponse(200, {
    ok: true,
    request: insRow,
    credits: radarCredits.creditsApiPayload(creditsView, {
      charged: creditCost,
      from_bonus: charged.ok ? charged.fromBonus : 0
    }),
    pricing,
    storage_path: storagePath,
    signed_url: signed,
    ndmi_storage_path: ndmiStoragePath,
    ndmi_signed_url: ndmiSigned,
    images: {
      ndvi: { storage_path: storagePath, signed_url: signed },
      ndmi: { storage_path: ndmiStoragePath, signed_url: ndmiSigned }
    },
    meta
  });
};
