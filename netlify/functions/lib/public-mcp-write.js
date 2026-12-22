'use strict';

/**
 * Escritura MCP público — proyectos de nutrición del suscriptor.
 * Service role + siempre .eq('user_id'). Insert only al crear (nunca upsert por id).
 */

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const guard = require('./public-mcp-guard');
const soilLab = require('./public-mcp-soil-lab');
const fluidLab = require('./public-mcp-fluid-lab');
const waterLab = require('./public-mcp-water-lab');
const foliarLab = require('./public-mcp-foliar-lab');
const frutaLab = require('./public-mcp-fruta-lab');

const SITE = 'https://nutriplantpro.com';
const DASHBOARD = SITE + '/dashboard.html';

const ALLOWED_SECTIONS = {
  amendments: true,
  soilAnalysis: true,
  granular: true,
  fertirriego: true,
  hidroponia: true,
  hydroponics: true,
  vpdAnalysis: true,
  climateAnalysis: true
};

const LAB_KEYS = {
  suelo: 'soilAnalyses',
  soil: 'soilAnalyses',
  solucion_nutritiva: 'solucionNutritivaAnalyses',
  sn: 'solucionNutritivaAnalyses',
  extracto_pasta: 'extractoPastaAnalyses',
  pasta: 'extractoPastaAnalyses',
  agua: 'aguaAnalyses',
  water: 'aguaAnalyses',
  foliar: 'foliarAnalyses',
  fruta: 'frutaAnalyses',
  fruit: 'frutaAnalyses'
};

const DELETE_PHRASE = 'BORRAR PROYECTO';
const OVERWRITE_PHRASE = 'SOBRESCRIBIR SECCION';

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function requireUser(user) {
  const userId = user && user.userId;
  if (!userId) return { ok: false, error: 'Sesión NutriPlant requerida. Conecta cuenta.' };
  return { ok: true, userId: String(userId), email: (user && user.email) || '' };
}

function isSoftDeleted(row) {
  const d = row && row.data ? row.data : {};
  return !!(d._is_deleted || d.is_deleted || d.deleted_at);
}

function normalizePhrase(s) {
  return String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function assertConfirmPhrase(got, expected) {
  const g = normalizePhrase(got);
  const e = normalizePhrase(expected);
  if (!g || g !== e) {
    return {
      ok: false,
      error:
        'Confirmación textual requerida. El usuario debe escribir exactamente: «' +
        expected +
        '». No basta un «sí».',
      confirm_phrase_required: expected
    };
  }
  return { ok: true };
}

function todayYmd() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function fallbackTitle() {
  return 'Proyecto elaborado de ChatGPT · ' + todayYmd();
}

function newProjectId(title) {
  const raw = String(title || 'NP')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase()
    .slice(0, 18);
  const initials = (raw || 'NP').slice(0, 12);
  const now = new Date();
  const stamp =
    now.getUTCFullYear().toString() +
    String(now.getUTCMonth() + 1).padStart(2, '0') +
    String(now.getUTCDate()).padStart(2, '0') +
    '_' +
    String(now.getUTCHours()).padStart(2, '0') +
    String(now.getUTCMinutes()).padStart(2, '0') +
    String(now.getUTCSeconds()).padStart(2, '0');
  const hex = crypto.randomBytes(2).toString('hex');
  let id = initials + '_' + stamp + '_' + hex;
  if (id.length > 50) id = 'NP_' + stamp + '_' + hex;
  return id.slice(0, 50);
}

function emptyProjectData(projectId, userId, email, params) {
  const now = new Date().toISOString();
  let title = String((params && (params.title || params.name)) || '').trim();
  if (!title) title = fallbackTitle();
  const crop = String((params && (params.cultivo || params.crop)) || '').trim() || null;
  const variety = String((params && (params.variedad || params.variety)) || '').trim() || null;
  const campo = String((params && (params.campoOsector || params.campo || params.field)) || '').trim() || null;
  const rend =
    params && params.rendimientoEsperado != null
      ? params.rendimientoEsperado
      : params && params.t_ha != null
        ? params.t_ha
        : params && params.yield != null
          ? params.yield
          : null;
  return {
    id: projectId,
    code: projectId,
    name: title,
    title: title,
    user_id: userId,
    userId: userId,
    user_email: email || '',
    cultivo: crop,
    crop_type: crop,
    variedad: variety,
    campoOsector: campo,
    rendimientoEsperado: rend,
    unidadRendimiento: (params && params.unidadRendimiento) || 't/ha',
    location: {
      projectId: projectId,
      coordinates: '',
      surface: '',
      perimeter: '',
      polygon: null,
      city: '',
      state: '',
      country: '',
      center: null,
      area: null,
      areaHectares: null,
      areaAcres: null
    },
    amendments: { selected: [], results: {}, lastUpdated: null },
    soilAnalysis: {
      initial: { k: 0, ca: 0, mg: 0, h: 0, na: 0, al: 0, cic: 0 },
      properties: { ph: 0, density: 0, depth: 0 },
      adjustments: { k: 0, ca: 0, mg: 0, h: 0, na: 0, al: 0 },
      lastUpdated: null
    },
    granular: null,
    fertirriego: null,
    hidroponia: null,
    hydroponics: null,
    vpdAnalysis: {
      environmental: {},
      advanced: {},
      history: [],
      rangeState: { granularity: 'daily', startDate: '', endDate: '' },
      currentRangeTable: null,
      rangeTables: [],
      lastUpdated: null
    },
    climateAnalysis: null,
    soilAnalyses: [],
    aguaAnalyses: [],
    foliarAnalyses: [],
    frutaAnalyses: [],
    extractoPastaAnalyses: [],
    solucionNutritivaAnalyses: [],
    chat_history: [],
    calculations: {},
    documents: [],
    created_via: 'chatgpt_mcp',
    status: 'active',
    version: '1.0',
    created_at: now,
    createdAt: now,
    updated_at: now,
    updatedAt: now
  };
}

function summarizeCard(row) {
  const data = (row && row.data) || {};
  return {
    id: row.id,
    name: row.name || row.title || data.title || 'Sin nombre',
    crop: data.cultivo || data.crop_type || null,
    variedad: data.variedad || null,
    campoOsector: data.campoOsector || null,
    rendimientoEsperado: data.rendimientoEsperado != null ? data.rendimientoEsperado : null,
    updated_at: row.updated_at || data.updated_at || null,
    deep_link: DASHBOARD
  };
}

async function loadOwnProject(userId, projectId) {
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const id = String(projectId || '').trim();
  if (!id) return { ok: false, error: 'project_id exacto requerido (no uses nombre parcial para escribir).' };
  const { data, error } = await supabase
    .from('projects')
    .select('id, user_id, name, title, data, updated_at, created_at')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'projects: ' + error.message };
  if (!data || data.user_id !== userId) {
    return { ok: false, error: 'Proyecto no encontrado o no te pertenece.', not_found: true };
  }
  if (isSoftDeleted(data)) {
    return { ok: false, error: 'El proyecto está en papelera (borrado lógico).', soft_deleted: true };
  }
  return { ok: true, supabase: supabase, row: data };
}

async function persistProjectRow(supabase, userId, rowId, name, title, dataObj, expectedUpdatedAt) {
  const now = new Date().toISOString();
  const nextData = Object.assign({}, dataObj, { updated_at: now, updatedAt: now });
  let q = supabase
    .from('projects')
    .update({
      name: name || nextData.name || nextData.title || 'Sin nombre',
      title: title || nextData.title || nextData.name || 'Sin nombre',
      data: nextData,
      updated_at: now
    })
    .eq('id', rowId)
    .eq('user_id', userId);
  if (expectedUpdatedAt) {
    q = q.eq('updated_at', expectedUpdatedAt);
  }
  const { data, error } = await q
    .select('id, user_id, name, title, data, updated_at, created_at')
    .maybeSingle();
  if (error) return { ok: false, error: 'update: ' + error.message };
  if (!data) {
    return {
      ok: false,
      error: expectedUpdatedAt
        ? 'El proyecto cambió en la web mientras guardabas. Vuelve a leerlo (get_my_project) y reintenta.'
        : 'No se actualizó ninguna fila (¿pertenece a otro usuario?).',
      code: expectedUpdatedAt ? 'conflict' : 'not_updated',
      conflict: !!expectedUpdatedAt
    };
  }
  return { ok: true, row: data, saved_at: now };
}

async function createMyProject(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado (SERVICE_ROLE_KEY).' };

  const idem = guard.normalizeIdempotencyKey(
    params && (params.idempotency_key || params.request_id)
  );

  if (idem) {
    const existingId = guard.projectIdFromKey(gate.userId, idem);
    const { data: existing } = await supabase
      .from('projects')
      .select('id, user_id, name, title, data, updated_at, created_at')
      .eq('id', existingId)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing && !isSoftDeleted(existing)) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía (misma idempotency_key). No se duplicó.',
        project: summarizeCard(existing)
      };
    }
  }

  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const titleHint = (params && (params.title || params.name)) || '';
    const projectId = idem && attempt === 0 ? guard.projectIdFromKey(gate.userId, idem) : newProjectId(titleHint || 'ChatGPT');
    const dataObj = emptyProjectData(projectId, gate.userId, gate.email, params || {});
    if (idem) dataObj.mcp_idempotency_key = idem;
    const row = {
      id: projectId,
      user_id: gate.userId,
      name: dataObj.name,
      title: dataObj.title,
      data: dataObj,
      updated_at: dataObj.updated_at
    };
    const { data, error } = await supabase
      .from('projects')
      .insert(row)
      .select('id, user_id, name, title, data, updated_at, created_at')
      .single();
    if (!error && data) {
      return {
        ok: true,
        created: true,
        message: 'Quedó guardado en «' + dataObj.title + '» (tarjeta del proyecto).',
        project: summarizeCard(data),
        note:
          'Identidad de tarjeta: t/ha de la tarjeta no alimenta cálculos. Para programas usa t objetivo en granular/ferti.'
      };
    }
    lastErr = error;
    if (error && /duplicate|unique|23505/i.test(error.message || '')) {
      if (idem) {
        const { data: again } = await supabase
          .from('projects')
          .select('id, user_id, name, title, data, updated_at, created_at')
          .eq('id', projectId)
          .eq('user_id', gate.userId)
          .maybeSingle();
        if (again) {
          return {
            ok: true,
            created: false,
            idempotent: true,
            message: 'Ya existía (misma idempotency_key). No se duplicó.',
            project: summarizeCard(again)
          };
        }
      }
      continue;
    }
    break;
  }
  return { ok: false, error: 'create: ' + ((lastErr && lastErr.message) || 'falló el alta') };
}

async function updateMyProjectCard(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;

  const current = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const next = Object.assign({}, current);
  const changed = [];

  if (params.title != null || params.name != null) {
    const label = String(params.title || params.name || '').trim();
    if (label) {
      next.name = label;
      next.title = label;
      changed.push('title');
    }
  }
  if (params.cultivo != null || params.crop != null) {
    const crop = String(params.cultivo || params.crop || '').trim() || null;
    next.cultivo = crop;
    next.crop_type = crop;
    changed.push('cultivo');
  }
  if (params.variedad != null || params.variety != null) {
    next.variedad = String(params.variedad || params.variety || '').trim() || null;
    changed.push('variedad');
  }
  if (params.campoOsector != null || params.campo != null || params.field != null) {
    next.campoOsector = String(params.campoOsector || params.campo || params.field || '').trim() || null;
    changed.push('campo');
  }
  if (params.rendimientoEsperado != null || params.t_ha != null || params.yield != null) {
    const v = params.rendimientoEsperado != null ? params.rendimientoEsperado : params.t_ha != null ? params.t_ha : params.yield;
    next.rendimientoEsperado = v;
    changed.push('rendimiento_tarjeta');
  }
  if (params.unidadRendimiento != null) {
    next.unidadRendimiento = String(params.unidadRendimiento || 't/ha');
    changed.push('unidad');
  }

  if (!changed.length) return { ok: false, error: 'Nada que actualizar en la tarjeta.' };

  const saved = await persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    next.name || loaded.row.name,
    next.title || loaded.row.title,
    next,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    updated: true,
    changed: changed,
    message: 'Quedó guardado en «' + (saved.row.name || saved.row.title) + '» · tarjeta.',
    project: summarizeCard(saved.row)
  };
}

function normalizePolygonPoints(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i];
    let lat;
    let lng;
    if (Array.isArray(p) && p.length >= 2) {
      lat = Number(p[0]);
      lng = Number(p[1]);
    } else if (p && typeof p === 'object') {
      lat = Number(p.lat != null ? p.lat : p.latitude);
      lng = Number(p.lng != null ? p.lng : p.lon != null ? p.lon : p.longitude);
    } else {
      continue;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push([lat, lng]);
  }
  return out.length >= 3 ? out : null;
}

function polygonCenter(polygon) {
  const points = normalizePolygonPoints(polygon);
  if (!points) return null;
  let lat = 0;
  let lng = 0;
  points.forEach(function (p) {
    lat += p[0];
    lng += p[1];
  });
  return { lat: lat / points.length, lng: lng / points.length };
}

function polygonMetrics(polygon) {
  const points = normalizePolygonPoints(polygon);
  if (!points) return null;
  const radius = 6371000;
  const rad = Math.PI / 180;
  let sum = 0;
  let perimeter = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    const lat1 = points[i][0] * rad;
    const lat2 = points[j][0] * rad;
    const dLng = (points[j][1] - points[i][1]) * rad;
    sum += dLng * (2 + Math.sin(lat1) + Math.sin(lat2));
    const dLat = lat2 - lat1;
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    perimeter += 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  const areaM2 = Math.abs((sum * radius * radius) / 2);
  const areaHectares = Math.round((areaM2 / 10000) * 1000) / 1000;
  return {
    polygon: points,
    area: areaM2,
    areaHectares: areaHectares,
    areaAcres: Math.round(areaHectares * 2.47105 * 1000) / 1000,
    perimeter: Math.round(perimeter * 100) / 100
  };
}

async function setMyProjectLocation(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;

  const metrics = polygonMetrics(params && params.polygon);
  if (!metrics) {
    return {
      ok: false,
      error:
        'Se requiere polygon con ≥3 vértices [[lat,lng],…]. Clima PRO usa el centro del polígono; no hay atajo de punto suelto.'
    };
  }
  const polygon = metrics.polygon;
  const center = polygonCenter(polygon);
  if (!center || center.lat == null || center.lng == null) {
    return { ok: false, error: 'No se pudo calcular el centro del polígono.' };
  }

  const current = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const prevLoc = current.location && typeof current.location === 'object' ? current.location : {};
  const now = new Date().toISOString();
  const areaHa = metrics.areaHectares;
  const location = Object.assign({}, prevLoc, {
    projectId: loaded.row.id,
    polygon: polygon,
    center: { lat: Number(center.lat), lng: Number(center.lng) },
    areaHectares: areaHa,
    area: metrics.area,
    areaAcres: metrics.areaAcres,
    perimeter: metrics.perimeter,
    coordinates: Number(center.lat).toFixed(5) + ', ' + Number(center.lng).toFixed(5),
    surface: String(areaHa) + ' ha',
    lastUpdated: now
  });

  const next = Object.assign({}, current, { location: location });
  const saved = await persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    next,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    updated: true,
    message: 'Quedó guardado el polígono · centro listo para clima PRO.',
    location: {
      center: location.center,
      areaHectares: location.areaHectares,
      perimeter_m: location.perimeter,
      vertices: polygon.length,
      polygon: polygon
    },
    project: summarizeCard(saved.row)
  };
}

function deepMerge(base, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out = base && typeof base === 'object' && !Array.isArray(base) ? Object.assign({}, base) : {};
  Object.keys(patch).forEach(function (k) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    const pv = patch[k];
    if (pv && typeof pv === 'object' && !Array.isArray(pv) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], pv);
    } else {
      out[k] = pv;
    }
  });
  return out;
}

async function upsertMyProjectSection(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;

  let section = String((params && params.section) || '').trim();
  if (section === 'hydroponics') section = 'hidroponia';
  if (!ALLOWED_SECTIONS[section]) {
    return {
      ok: false,
      error:
        'section inválida. Usa: amendments|soilAnalysis|granular|fertirriego|hidroponia|vpdAnalysis|climateAnalysis'
    };
  }

  const incoming = params && params.data;
  if (!incoming || typeof incoming !== 'object') {
    return { ok: false, error: 'data (objeto JSON de la sección) es obligatorio.' };
  }
  const sizeCheck = guard.assertPayloadSize(incoming, 'section data');
  if (!sizeCheck.ok) return sizeCheck;

  const replace = params.replace === true || params.replace === 'true';
  if (replace) {
    const conf = assertConfirmPhrase(params.confirm_phrase, OVERWRITE_PHRASE);
    if (!conf.ok) return conf;
  }

  const current = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const prev = current[section];
  const now = new Date().toISOString();
  let nextSection;
  if (replace || prev == null || typeof prev !== 'object' || Array.isArray(prev)) {
    nextSection = Object.assign({}, incoming, { lastUpdated: now });
  } else {
    nextSection = deepMerge(prev, incoming);
    nextSection.lastUpdated = now;
  }

  const next = Object.assign({}, current);
  next[section] = nextSection;
  if (section === 'hidroponia') {
    // Dashboard histórico a veces mira hydroponics; no duplicar cálculo, solo espejo ligero si estaba vacío.
    if (!next.hydroponics) next.hydroponics = null;
  }

  const saved = await persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    next,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    updated: true,
    section: section,
    replace: !!replace,
    message: 'Quedó guardado en «' + (saved.row.name || saved.row.title) + '» · ' + section + '.',
    project: summarizeCard(saved.row),
    reminder:
      section === 'granular' || section === 'fertirriego'
        ? 'Granular ≠ fertirriego: no copies programas entre módulos. Enganche válido: traer base granular al ferti.'
        : undefined
  };
}

function newAnalysisId(labType) {
  const prefix =
    labType === 'suelo' || labType === 'soil'
      ? 'sa_'
      : labType === 'agua' || labType === 'water'
        ? 'wa_'
        : labType === 'foliar'
          ? 'fo_'
          : labType === 'fruta' || labType === 'fruit'
            ? 'fr_'
            : labType.indexOf('pasta') >= 0
              ? 'ep_'
              : 'sn_';
  return prefix + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex');
}

async function upsertMyLabAnalysis(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;

  const labType = String((params && params.lab_type) || '').trim().toLowerCase();
  const key = LAB_KEYS[labType];
  if (!key) {
    return {
      ok: false,
      error: 'lab_type inválido. Usa: suelo|agua|foliar|fruta|extracto_pasta|solucion_nutritiva'
    };
  }

  const report = params && params.report;
  if (!report || typeof report !== 'object') {
    return { ok: false, error: 'report (objeto del análisis) es obligatorio.' };
  }
  const sizeCheck = guard.assertPayloadSize(report, 'lab report');
  if (!sizeCheck.ok) return sizeCheck;
  const title = String(report.title || report.name || params.title || '').trim();
  const date = String(report.date || (report.meta && report.meta.date) || params.date || '').trim();
  if (!title || !date) {
    return { ok: false, error: 'Cada análisis necesita title y date (YYYY-MM-DD).' };
  }

  const current = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(current[key]) ? current[key].slice() : [];
  const analysisId = String(params.analysis_id || report.id || '').trim();
  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const now = new Date().toISOString();
  let savedReport;
  let created = false;

  const isSoil = labType === 'suelo' || labType === 'soil';
  const fluidType = key === 'extractoPastaAnalyses' ? 'extracto_pasta' : key === 'solucionNutritivaAnalyses' ? 'solucion_nutritiva' : '';
  const isWater = key === 'aguaAnalyses';
  const isFoliar = key === 'foliarAnalyses';
  const isFruta = key === 'frutaAnalyses';
  if (analysisId) {
    const idx = list.findIndex(function (r) {
      return r && String(r.id) === analysisId;
    });
    if (idx < 0) return { ok: false, error: 'analysis_id no encontrado en este proyecto.' };
    const merged = isSoil
      ? soilLab.prepareSoilReport(list[idx], report, params)
      : fluidType
        ? fluidLab.prepareFluidReport(list[idx], report, fluidType)
        : isWater
          ? waterLab.prepareWaterReport(list[idx], report)
          : isFoliar
            ? foliarLab.prepareFoliarReport(list[idx], report)
            : isFruta
              ? frutaLab.prepareFrutaReport(list[idx], report)
              : Object.assign({}, list[idx], report);
    savedReport = Object.assign({}, merged, {
      id: analysisId,
      title: title,
      name: title,
      date: date,
      updated_at: now
    });
    list[idx] = savedReport;
  } else {
    const id = idem
      ? ('mcp_' + guard.hashKey(gate.userId, 'lab:' + labType + ':' + idem)).slice(0, 40)
      : newAnalysisId(labType);
    if (idem) {
      const existing = list.find(function (r) {
        return r && String(r.id) === id;
      });
      if (existing) {
        return {
          ok: true,
          created: false,
          idempotent: true,
          lab_type: labType,
          analysis_id: existing.id,
          message: 'Ya existía este análisis (misma idempotency_key). No se duplicó.',
          project: summarizeCard(loaded.row)
        };
      }
    }
    const createdReport = isSoil
      ? soilLab.prepareSoilReport(null, report, params)
      : fluidType
        ? fluidLab.prepareFluidReport(null, report, fluidType)
        : isWater
          ? waterLab.prepareWaterReport(null, report)
          : isFoliar
            ? foliarLab.prepareFoliarReport(null, report)
            : isFruta
              ? frutaLab.prepareFrutaReport(null, report)
              : report;
    savedReport = Object.assign({}, createdReport, {
      id: id,
      title: title,
      name: title,
      date: date,
      created_at: now,
      updated_at: now,
      source: report.source || 'chatgpt_mcp',
      mcp_idempotency_key: idem || undefined
    });
    list.unshift(savedReport);
    created = true;
  }

  const next = Object.assign({}, current);
  next[key] = list;
  const saved = await persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    next,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    created: created,
    updated: !created,
    lab_type: labType,
    analysis_id: savedReport.id,
    message:
      'Quedó guardado el análisis «' +
      title +
      '» (' +
      labType +
      ') en «' +
      (saved.row.name || saved.row.title) +
      '».',
    suelo: isSoil ? soilLab.soilReadout(savedReport) : undefined,
    analisis: fluidType
      ? fluidLab.fluidReadout(savedReport, fluidType)
      : isWater
        ? waterLab.waterReadout(savedReport)
        : isFoliar
          ? foliarLab.foliarReadout(savedReport)
          : isFruta
            ? frutaLab.frutaReadout(savedReport)
            : undefined,
    project: summarizeCard(saved.row)
  };
}

async function deleteMyProject(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;

  const gotEarly = normalizePhrase(params && params.confirm_phrase);
  if (!gotEarly || (gotEarly !== DELETE_PHRASE && gotEarly.indexOf(DELETE_PHRASE) !== 0)) {
    return {
      ok: false,
      error:
        'Confirmación textual requerida. El usuario debe escribir exactamente «' +
        DELETE_PHRASE +
        '» (o «' +
        DELETE_PHRASE +
        '» + nombre del proyecto). No basta un «sí».',
      confirm_phrase_required: DELETE_PHRASE
    };
  }

  const loaded = await loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;

  const name = loaded.row.name || loaded.row.title || 'Sin nombre';
  const expectedFull = DELETE_PHRASE + ' ' + name;
  const got = normalizePhrase(params && params.confirm_phrase);
  const okPhrase = got === DELETE_PHRASE || got === normalizePhrase(expectedFull);
  if (!okPhrase) {
    return {
      ok: false,
      error:
        'Confirmación textual requerida. Escribe «' +
        DELETE_PHRASE +
        '» o «' +
        expectedFull +
        '».',
      confirm_phrase_required: DELETE_PHRASE,
      confirm_phrase_alt: expectedFull
    };
  }

  const current = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const nowIso = new Date().toISOString();
  const restoreUntil = new Date(nowIso);
  restoreUntil.setDate(restoreUntil.getDate() + 60);
  const soft = Object.assign({}, current, {
    _is_deleted: true,
    deleted_at: nowIso,
    deleted_by: 'chatgpt_mcp',
    restore_until: restoreUntil.toISOString(),
    updated_at: nowIso,
    updatedAt: nowIso
  });

  const saved = await persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    soft,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    deleted: true,
    soft_delete: true,
    message: 'Proyecto «' + name + '» enviado a papelera (recuperable ~60 días).',
    project_id: loaded.row.id,
    restore_until: restoreUntil.toISOString()
  };
}

module.exports = {
  requireUser,
  assertConfirmPhrase,
  loadOwnProject,
  persistProjectRow,
  deepMerge,
  createMyProject,
  updateMyProjectCard,
  polygonMetrics,
  setMyProjectLocation,
  upsertMyProjectSection,
  upsertMyLabAnalysis,
  deleteMyProject,
  DELETE_PHRASE,
  OVERWRITE_PHRASE,
  ALLOWED_SECTIONS,
  LAB_KEYS
};
