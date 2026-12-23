'use strict';

/**
 * Nutrición Granular — requerimiento nutricional.
 * Cultivo, rendimiento del módulo, extracción, suelo, eficiencia y requerimiento real.
 * No usa el cultivo ni la t/ha de la tarjeta.
 */

const { createClient } = require('@supabase/supabase-js');
const write = require('./public-mcp-write');
const catalogs = require('./nutrition-catalogs');

const NUTRIENTS = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];
const BUILTIN_NAMES = {
  maiz: 'Maíz',
  maiz_grano: 'Maíz (solo grano)',
  cana: 'Caña',
  aguacate: 'Aguacate',
  limon: 'Limón',
  banano: 'Banano',
  trigo: 'Trigo',
  sorgo: 'Sorgo',
  arroz: 'Arroz',
  cebada: 'Cebada'
};
const BUILTIN_IDS = Object.keys(BUILTIN_NAMES);
const DELETE_PHRASE = 'BORRAR CULTIVO';
const GRANULAR_SOIL_FLOOR_PCT = 25;
const DEFAULT_EFFICIENCY = {
  N: 75,
  P2O5: 50,
  K2O: 90,
  CaO: 90,
  MgO: 90,
  SO4: 90,
  Fe: 85,
  Mn: 85,
  B: 85,
  Zn: 85,
  Cu: 85,
  Mo: 85,
  SiO2: 90
};
const SOIL_MAP = {
  N: 'nNo3',
  P2O5: 'p',
  K2O: 'k',
  CaO: 'ca',
  MgO: 'mg',
  SO4: 's',
  Fe: 'fe',
  Mn: 'mn',
  B: 'b',
  Zn: 'zn',
  Cu: 'cu',
  Mo: 'moly'
};
const OXIDE_FACTOR = {
  P2O5: 2.291,
  K2O: 1.204,
  CaO: 1.399,
  MgO: 1.658,
  SO4: 96.062 / 32.065,
  SiO2: 2.139
};

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function cropIdFromName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round3(n) {
  return Math.round(Number(n) * 1000) / 1000;
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function builtinDb() {
  return (catalogs.builtin && catalogs.builtin.granular_crops) || {};
}

function normalizeCustom(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  Object.keys(raw).forEach((id) => {
    const entry = raw[id];
    if (!entry || typeof entry !== 'object') return;
    const extraction = entry.extraction && typeof entry.extraction === 'object' ? entry.extraction : entry;
    out[id] = { name: entry.name || id, extraction: extraction };
  });
  return out;
}

function extractionOf(source) {
  const out = {};
  NUTRIENTS.forEach((key) => {
    const value = num(source && source[key]);
    out[key] = value == null ? 0 : value;
  });
  if (source && num(source.S) && !num(source.SO4)) out.SO4 = round3(num(source.S) * 3);
  out.S = 0;
  return out;
}

async function loadCustom(supabase, userId) {
  const { data, error } = await supabase.from('profiles').select('id, custom_granular_crops').eq('id', userId).maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  if (!data) return { ok: false, error: 'Perfil no encontrado.' };
  return { ok: true, custom: normalizeCustom(data.custom_granular_crops) };
}

async function saveCustom(supabase, userId, custom) {
  const { error } = await supabase
    .from('profiles')
    .update({ custom_granular_crops: custom, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) return { ok: false, error: 'No se pudo guardar el catálogo de cultivos: ' + error.message };
  return { ok: true };
}

function resolveCrop(token, custom) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  const builtin = builtinDb();
  if (builtin[raw]) return { id: raw, name: BUILTIN_NAMES[raw] || raw, source: 'builtin', extraction: extractionOf(builtin[raw]) };
  if (custom[raw]) return { id: raw, name: custom[raw].name, source: 'user', extraction: extractionOf(custom[raw].extraction) };
  const key = fold(raw);
  const aliases = {
    'maiz solo grano': 'maiz_grano',
    'maiz extraccion grano': 'maiz_grano',
    'maiz extraccion de grano': 'maiz_grano',
    'maiz grano': 'maiz_grano'
  };
  const aliasId = aliases[key.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()];
  const builtinHit = aliasId || BUILTIN_IDS.find((id) => fold(id) === key || fold(BUILTIN_NAMES[id]) === key);
  if (builtinHit) {
    return { id: builtinHit, name: BUILTIN_NAMES[builtinHit], source: 'builtin', extraction: extractionOf(builtin[builtinHit]) };
  }
  const customId = Object.keys(custom).find((id) => fold(id) === key || fold(custom[id].name) === key);
  if (customId) return { id: customId, name: custom[customId].name, source: 'user', extraction: extractionOf(custom[customId].extraction) };
  return null;
}

function readRequirements(data) {
  const granular = data && data.granular && typeof data.granular === 'object' ? data.granular : {};
  const req =
    granular.requirements && typeof granular.requirements === 'object'
      ? granular.requirements
      : data && data.granularRequirements && typeof data.granularRequirements === 'object'
        ? data.granularRequirements
        : {};
  return { granular: granular, req: req };
}

function soilAnalysesOf(data) {
  const list = data && Array.isArray(data.soilAnalyses) ? data.soilAnalyses : [];
  return list.filter((row) => row && typeof row === 'object');
}

function soilLabel(analysis, index) {
  const title = analysis && analysis.title ? String(analysis.title).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis de suelo #' + (index + 1);
}

function findSoilAnalysis(data, token) {
  const raw = String(token || '').trim();
  if (!raw) return { ok: false, error: 'Di el análisis de suelo que hay que traer.' };
  const list = soilAnalysesOf(data);
  if (!list.length) return { ok: false, error: 'Este proyecto no tiene análisis de suelo en Análisis.' };
  const byId = list.find((row) => row.id && String(row.id) === raw);
  if (byId) return { ok: true, analysis: byId };
  const key = fold(raw);
  const hits = list.filter((row, index) => {
    const label = soilLabel(row, index);
    return fold(label) === key || fold(row.title) === key || fold(row.id) === key;
  });
  if (hits.length === 1) return { ok: true, analysis: hits[0] };
  if (hits.length > 1) {
    return { ok: false, error: 'Hay más de un análisis con ese nombre. Di el id o el título con la fecha.' };
  }
  return {
    ok: false,
    error: 'No encontré ese análisis de suelo. Los de este proyecto: ' + list.map((row, index) => soilLabel(row, index)).join('; ') + '.'
  };
}

function consideredOxide(analysis) {
  if (!analysis || !analysis.fertility) return null;
  const fert = analysis.fertility;
  const ideal = fert.ideal && typeof fert.ideal === 'object' ? fert.ideal : {};
  let bulk = num(analysis.physical && analysis.physical.bulkDensity);
  const bulkFallback = !(bulk > 0);
  if (!(bulk > 0)) bulk = 1;
  let depth = num(fert.depthCm);
  const depthFallback = !(depth > 0);
  if (!(depth > 0)) depth = 20;
  let reach = num(fert.reachPct);
  const reachFallback = !(reach > 0);
  if (!(reach > 0)) reach = 100;
  const volFactor = 0.1 * depth * bulk * (reach / 100);
  const cycleFactors = fert.cycleFactorPct && typeof fert.cycleFactorPct === 'object' ? fert.cycleFactorPct : {};
  const cycleManual = fert.cycleFactorManual && typeof fert.cycleFactorManual === 'object' ? fert.cycleFactorManual : {};
  const out = {};
  Object.keys(SOIL_MAP).forEach((nutrient) => {
    const key = SOIL_MAP[nutrient];
    const lab = num(fert[key]);
    const idealVal = num(ideal[key]);
    if (lab == null || idealVal == null || idealVal === 0) {
      out[nutrient] = null;
      return;
    }
    const kgHa = (lab - idealVal) * volFactor;
    const sufficiency = (lab / idealVal) * 100;
    const savedFactor = num(cycleFactors[key]);
    const cyclePct = cycleManual[key] && savedFactor != null ? Math.max(0, Math.min(100, savedFactor)) : sufficiency >= 50 ? 10 : 5;
    const consideredElem = kgHa * (cyclePct / 100);
    const factor = OXIDE_FACTOR[nutrient];
    out[nutrient] = factor ? consideredElem * factor : consideredElem;
  });
  return {
    considered: out,
    depth_cm: depth,
    bulk_density: bulk,
    reach_pct: reach,
    used_fallback: bulkFallback || depthFallback || reachFallback
  };
}

function readNutrientMap(source, opts) {
  const src = source && typeof source === 'object' ? source : null;
  if (!src) return { ok: true, values: {}, any: false };
  const values = {};
  let any = false;
  for (let i = 0; i < NUTRIENTS.length; i += 1) {
    const key = NUTRIENTS[i];
    const aliases = [key, key.toLowerCase()];
    let found = null;
    for (let a = 0; a < aliases.length; a += 1) {
      if (src[aliases[a]] == null || src[aliases[a]] === '') continue;
      found = num(src[aliases[a]]);
      break;
    }
    if (found == null && (src[key] != null && src[key] !== '')) {
      return { ok: false, error: 'El valor de ' + key + ' no es un número.' };
    }
    if (found == null) continue;
    if (opts && opts.min != null && found < opts.min) {
      return { ok: false, error: key + ' va de ' + opts.min + ' a ' + (opts.max != null ? opts.max : 'más') + '.' };
    }
    if (opts && opts.max != null && found > opts.max) {
      return { ok: false, error: key + ' va de ' + (opts.min != null ? opts.min : 0) + ' a ' + opts.max + '.' };
    }
    values[key] = found;
    any = true;
  }
  return { ok: true, values: values, any: any };
}

function granularAdjWithFloor(total, considered) {
  const tot = Number(total) || 0;
  const raw = Math.max(0, tot - (Number(considered) || 0));
  const floorVal = tot * (GRANULAR_SOIL_FLOOR_PCT / 100);
  const usedFloor = tot > 0 && floorVal > raw + 1e-9;
  return { value: round2(Math.max(floorVal, raw)), usedFloor: usedFloor };
}

function calculateTable(req, crop, data) {
  const yieldT = num(req && req.targetYield);
  const overrides = crop && req && req.extractionOverrides && req.extractionOverrides[crop.id] ? req.extractionOverrides[crop.id] : null;
  const extraction = crop ? extractionOf(Object.assign({}, crop.extraction, overrides || {})) : null;
  const total = {};
  const adjustment = {};
  const efficiency = {};
  const real = {};
  const savedAdj = req && req.adjustment && typeof req.adjustment === 'object' ? req.adjustment : null;
  const savedEff = req && req.efficiency && typeof req.efficiency === 'object' ? req.efficiency : null;
  const hasSavedAdj = !!(savedAdj && Object.keys(savedAdj).length && req.adjustmentsAuto !== true);
  if (extraction && yieldT != null && yieldT > 0) {
    NUTRIENTS.forEach((key) => {
      total[key] = round2((extraction[key] || 0) * yieldT);
      if (hasSavedAdj && num(savedAdj[key]) != null) adjustment[key] = num(savedAdj[key]);
      else adjustment[key] = total[key];
      const eff = savedEff && num(savedEff[key]) != null ? num(savedEff[key]) : DEFAULT_EFFICIENCY[key];
      efficiency[key] = eff;
    });
  }
  const soilId = req && req.soilAnalysisId ? String(req.soilAnalysisId) : '';
  const analysis = soilId ? soilAnalysesOf(data).find((row) => row.id && String(row.id) === soilId) : null;
  let soil = null;
  const floorNuts = [];
  if (analysis && extraction && yieldT != null && yieldT > 0) {
    soil = consideredOxide(analysis);
    if (soil && soil.considered) {
      Object.keys(soil.considered).forEach((key) => {
        if (soil.considered[key] == null || !Number.isFinite(soil.considered[key])) return;
        const floored = granularAdjWithFloor(total[key] || 0, soil.considered[key]);
        adjustment[key] = floored.value;
        if (floored.usedFloor) floorNuts.push(key);
      });
    }
  }
  if (extraction && yieldT != null && yieldT > 0) {
    NUTRIENTS.forEach((key) => {
      const eff = efficiency[key] > 0 ? efficiency[key] / 100 : 1;
      real[key] = round2((adjustment[key] || 0) / eff);
    });
  }
  return {
    extraction: extraction,
    total: extraction && yieldT != null && yieldT > 0 ? total : null,
    adjustment: extraction && yieldT != null && yieldT > 0 ? adjustment : null,
    efficiency: extraction && yieldT != null && yieldT > 0 ? efficiency : null,
    real: extraction && yieldT != null && yieldT > 0 ? real : null,
    extraction_edited: !!overrides,
    soil_analysis_id: analysis ? String(analysis.id) : '',
    soil_analysis: analysis ? soilLabel(analysis, 0) : null,
    soil_considered_kg_ha: soil ? soil.considered : null,
    soil_fallback: soil ? soil.used_fallback : false,
    soil_floor_nutrients: floorNuts,
    soil_floor_pct: GRANULAR_SOIL_FLOOR_PCT
  };
}

function buildView(data, projectName, custom) {
  const state = readRequirements(data);
  const last = state.granular.lastUI && typeof state.granular.lastUI === 'object' ? state.granular.lastUI : {};
  const cropId = state.req.cropType || last.cropType || '';
  const crop = cropId ? resolveCrop(cropId, custom) : null;
  const yieldT = num(state.req.targetYield != null ? state.req.targetYield : last.targetYield);
  const reqForTable = Object.assign({}, state.req);
  if (!reqForTable.cropType && cropId) reqForTable.cropType = cropId;
  if (reqForTable.targetYield == null && yieldT != null) reqForTable.targetYield = yieldT;
  const table = calculateTable(reqForTable, crop, data);
  const customList = Object.keys(custom).map((id) => ({
    id: id,
    name: custom[id].name,
    extraction_kg_t: extractionOf(custom[id].extraction)
  }));
  const soils = soilAnalysesOf(data).map((row, index) => ({
    id: row.id || null,
    label: soilLabel(row, index)
  }));
  return {
    kind: 'granular_requirement',
    project: projectName || '',
    card_crop: (data && (data.cultivo || data.crop_type)) || null,
    card_yield: data && data.rendimientoEsperado != null ? data.rendimientoEsperado : null,
    crop_id: crop ? crop.id : null,
    crop_name: crop ? crop.name : null,
    crop_source: crop ? crop.source : null,
    target_yield_t_ha: yieldT,
    extraction_kg_t: table.extraction,
    extraction_total_kg_ha: table.total,
    extraction_edited: table.extraction_edited,
    soil_adjustment_kg_ha: table.adjustment,
    efficiency_pct: table.efficiency,
    efficiency_default: DEFAULT_EFFICIENCY,
    real_requirement_kg_ha: table.real,
    soil_analysis_id: table.soil_analysis_id || null,
    soil_analysis: table.soil_analysis,
    soil_considered_kg_ha: table.soil_considered_kg_ha,
    soil_fallback: table.soil_fallback,
    soil_floor_nutrients: table.soil_floor_nutrients,
    soil_floor_pct: table.soil_floor_pct,
    soil_analyses: soils,
    custom_crops: customList,
    catalog: BUILTIN_IDS.map((id) => ({ id: id, name: BUILTIN_NAMES[id], source: 'builtin' })).concat(
      customList.map((row) => ({ id: row.id, name: row.name, source: 'user' }))
    )
  };
}

function readExtractionInput(params, previous) {
  const src = params && params.extraccion && typeof params.extraccion === 'object' ? params.extraccion : params || {};
  const out = extractionOf(previous || {});
  let any = false;
  for (let n = 0; n < NUTRIENTS.length; n += 1) {
    const key = NUTRIENTS[n];
    const aliases = [
      key,
      key.toLowerCase(),
      key === 'P2O5' ? 'p' : null,
      key === 'K2O' ? 'k' : null,
      key === 'CaO' ? 'ca' : null,
      key === 'MgO' ? 'mg' : null,
      key === 'SO4' ? 'so4' : null,
      key === 'SiO2' ? 'si' : null
    ].filter(Boolean);
    let found = false;
    for (let i = 0; i < aliases.length; i += 1) {
      if (src[aliases[i]] == null || src[aliases[i]] === '') continue;
      const value = num(src[aliases[i]]);
      if (value == null || value < 0) return { ok: false, error: 'La extracción de ' + key + ' va en kg/t, 0 o más.' };
      out[key] = value;
      any = true;
      found = true;
      break;
    }
    if (!found && key === 'SO4' && src.s != null && src.s !== '') {
      const sulfur = num(src.s);
      if (sulfur == null || sulfur < 0) return { ok: false, error: 'La extracción de SO4 va en kg/t, 0 o más.' };
      out.SO4 = round3(sulfur * 3);
      any = true;
    }
  }
  out.S = 0;
  return { ok: true, extraction: out, any: any };
}

async function updateMyGranularRequirement(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;

  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const state = readRequirements(data);
  const req = Object.assign({}, state.req);
  const cropToken = p.cultivo != null ? p.cultivo : p.crop;
  if (cropToken != null && String(cropToken).trim()) {
    const crop = resolveCrop(cropToken, customLoaded.custom);
    if (!crop) {
      return {
        ok: false,
        error: 'Ese cultivo no está en el catálogo granular. Pide list_my_crop_catalog con module granular, o da de alta un cultivo personalizado.'
      };
    }
    req.cropType = crop.id;
  }
  if (p.rendimiento != null || p.target_yield != null || p.rendimiento_objetivo != null) {
    const yieldT = num(p.rendimiento != null ? p.rendimiento : p.rendimiento_objetivo != null ? p.rendimiento_objetivo : p.target_yield);
    if (yieldT == null || yieldT < 0) return { ok: false, error: 'Di el rendimiento objetivo de este módulo, en t/ha.' };
    req.targetYield = yieldT;
  }
  if (!req.cropType && req.targetYield == null) {
    return { ok: false, error: 'Elige el cultivo del catálogo granular y coloca el rendimiento objetivo de este módulo.' };
  }

  const crop = req.cropType ? resolveCrop(req.cropType, customLoaded.custom) : null;
  const extractionEdit = readNutrientMap(p.extraccion, { min: 0 });
  if (!extractionEdit.ok) return extractionEdit;
  if (extractionEdit.any) {
    if (!crop) return { ok: false, error: 'Primero elige el cultivo. La extracción se ajusta sobre ese cultivo.' };
    const overrides = Object.assign({}, req.extractionOverrides && typeof req.extractionOverrides === 'object' ? req.extractionOverrides : {});
    const current = extractionOf(Object.assign({}, crop.extraction, overrides[crop.id] || {}));
    Object.keys(extractionEdit.values).forEach((key) => {
      current[key] = extractionEdit.values[key];
    });
    overrides[crop.id] = current;
    req.extractionOverrides = overrides;
  }

  const bring = p.traer_analisis != null ? p.traer_analisis : p.analisis_suelo;
  if (bring != null && String(bring).trim()) {
    const found = findSoilAnalysis(data, bring);
    if (!found.ok) return found;
    if (!found.analysis.id) return { ok: false, error: 'Ese análisis no tiene id. Ábrelo en la web y vuelve a traerlo.' };
    req.soilAnalysisId = String(found.analysis.id);
    req.adjustmentsAuto = false;
  } else if (p.quitar_analisis === true || bring === '') {
    req.soilAnalysisId = '';
    req.adjustmentsAuto = true;
    req.adjustment = {};
  }

  const soilBring = require('./public-mcp-soil-bring');

  const adjEdit = readNutrientMap(p.ajuste_suelo, { min: 0 });
  if (!adjEdit.ok) return adjEdit;
  const effEdit = readNutrientMap(p.eficiencia, { min: 1, max: 100 });
  if (!effEdit.ok) return effEdit;

  if (crop && num(req.targetYield) != null && num(req.targetYield) > 0) {
    const autoSoil = soilBring.applyAutoSoilBring(data, req, p, 'granular');
    if (!autoSoil.ok) return autoSoil;
    const table = calculateTable(req, crop, data);
    const adjustment = Object.assign({}, table.adjustment || {});
    const efficiency = Object.assign({}, table.efficiency || DEFAULT_EFFICIENCY);
    if (adjEdit.any) {
      Object.keys(adjEdit.values).forEach((key) => {
        adjustment[key] = round2(adjEdit.values[key]);
      });
      req.soilAnalysisId = '';
      req.adjustmentsAuto = false;
    }
    if (effEdit.any) {
      Object.keys(effEdit.values).forEach((key) => {
        efficiency[key] = effEdit.values[key];
      });
    }
    req.adjustment = adjustment;
    req.efficiency = efficiency;
    if (!adjEdit.any && req.soilAnalysisId) req.adjustmentsAuto = false;
    else if (!adjEdit.any && req.adjustmentsAuto !== true && !(req.adjustment && Object.keys(state.req.adjustment || {}).length)) {
      req.adjustmentsAuto = false;
    }
  } else if (extractionEdit.any || adjEdit.any || effEdit.any || (bring != null && String(bring).trim())) {
    return { ok: false, error: 'Primero deja cultivo y Rendimiento Objetivo de este módulo. Después se arma la tabla.' };
  }

  const granular = Object.assign({}, state.granular);
  granular.requirements = req;
  granular.lastUI = { cropType: req.cropType || '', targetYield: req.targetYield != null ? req.targetYield : '' };
  data.granular = granular;
  data.granularRequirements = req;

  const saved = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    p.expected_updated_at
  );
  if (!saved.ok) return saved;
  const view = buildView(saved.row.data || data, saved.row.name || saved.row.title, customLoaded.custom);
  return {
    ok: true,
    message:
      'Quedó el requerimiento granular' +
      (view.crop_name ? ' con ' + view.crop_name : '') +
      (view.target_yield_t_ha != null ? ' y ' + view.target_yield_t_ha + ' t/ha' : '') +
      (view.soil_analysis ? '. Suelo traído de ' + view.soil_analysis : '') +
      (view.real_requirement_kg_ha ? '. Requerimiento real de N: ' + view.real_requirement_kg_ha.N + ' kg/ha' : '') +
      (view.soil_floor_nutrients && view.soil_floor_nutrients.length
        ? '. Granular dejó el 25 % de mantenimiento en ' + view.soil_floor_nutrients.join(', ') + '. Esa casilla se puede cambiar'
        : '') +
      (adjEdit.any ? '. El ajuste quedó manual y granular soltó el análisis' : '') +
      '. El cultivo y la t/ha de la tarjeta no se copiaron.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').GRANULAR_REQ_VIEW_URI
  };
}

async function showMyGranularRequirement(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const view = buildView(data, loaded.row.name || loaded.row.title, customLoaded.custom);
  const pendingSoil = require('./public-mcp-soil-bring').pendingSoilMessage(data, 'granular');
  return {
    ok: true,
    message: view.crop_name
      ? 'Requerimiento granular: ' +
        view.crop_name +
        (view.target_yield_t_ha != null ? ', ' + view.target_yield_t_ha + ' t/ha' : ', sin rendimiento de este módulo') +
        (view.soil_analysis ? '. Suelo traído de ' + view.soil_analysis : '') +
        (view.real_requirement_kg_ha ? '. Requerimiento real de N: ' + view.real_requirement_kg_ha.N + ' kg/ha' : '') +
        (pendingSoil ? '. ' + pendingSoil : '') +
        '.'
      : 'Este requerimiento granular todavía no tiene cultivo guardado. El de la tarjeta no cuenta.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').GRANULAR_REQ_VIEW_URI
  };
}

async function upsertMyGranularCrop(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const customLoaded = await loadCustom(supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const custom = Object.assign({}, customLoaded.custom);

  const currentToken = p.cultivo_actual || p.crop_id || '';
  const name = String(p.nombre || p.name || '').trim();
  let previous = null;
  if (currentToken) {
    previous = resolveCrop(currentToken, custom);
    if (!previous || previous.source !== 'user') return { ok: false, error: 'Solo se editan los cultivos personalizados de la cuenta.' };
  }
  const finalName = name || (previous ? previous.name : '');
  if (!finalName) return { ok: false, error: 'Di el nombre del cultivo.' };
  const newId = cropIdFromName(finalName);
  if (BUILTIN_IDS.indexOf(newId) >= 0) return { ok: false, error: 'Ese nombre es de un cultivo de la plataforma. Elige otro nombre.' };
  if (!previous && custom[newId]) previous = resolveCrop(newId, custom);
  if (previous && previous.id !== newId && custom[newId]) {
    return { ok: false, error: 'Ya hay un cultivo personalizado con ese nombre.' };
  }

  const extracted = readExtractionInput(p, previous ? previous.extraction : {});
  if (!extracted.ok) return extracted;
  if (!previous && !extracted.any) return { ok: false, error: 'Di la extracción por tonelada, en kg/t, de cada nutriente que tengas.' };

  if (previous && previous.id !== newId) delete custom[previous.id];
  custom[newId] = { name: finalName, extraction: extracted.extraction };
  const savedCustom = await saveCustom(supabase, gate.userId, custom);
  if (!savedCustom.ok) return savedCustom;

  let view = null;
  if (p.project_id) {
    const loaded = await write.loadOwnProject(gate.userId, p.project_id);
    if (!loaded.ok) return loaded;
    const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
    const state = readRequirements(data);
    const req = Object.assign({}, state.req);
    const currentId = req.cropType || (state.granular.lastUI && state.granular.lastUI.cropType) || '';
    if (p.elegir === false) {
      if (previous && currentId === previous.id) req.cropType = newId;
    } else {
      req.cropType = newId;
    }
    const granular = Object.assign({}, state.granular);
    granular.requirements = req;
    granular.lastUI = { cropType: req.cropType || '', targetYield: req.targetYield != null ? req.targetYield : '' };
    data.granular = granular;
    data.granularRequirements = req;
    const saved = await write.persistProjectRow(
      loaded.supabase,
      gate.userId,
      loaded.row.id,
      loaded.row.name,
      loaded.row.title,
      data,
      p.expected_updated_at
    );
    if (!saved.ok) return saved;
    view = buildView(saved.row.data || data, saved.row.name || saved.row.title, custom);
  }

  return {
    ok: true,
    message: (previous ? 'Quedó editado' : 'Quedó en el catálogo') + ' el cultivo ' + finalName + '.',
    crop: { id: newId, name: finalName, extraction_kg_t: extracted.extraction },
    view: view,
    _uiResourceUri: view ? require('./public-mcp-ui').GRANULAR_REQ_VIEW_URI : undefined
  };
}

async function deleteMyGranularCrop(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const phrase = write.assertConfirmPhrase(p.confirm_phrase, DELETE_PHRASE);
  if (!phrase.ok) return phrase;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const customLoaded = await loadCustom(supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const custom = Object.assign({}, customLoaded.custom);
  const found = resolveCrop(p.cultivo || p.crop_id || p.nombre, custom);
  if (!found || found.source !== 'user') return { ok: false, error: 'Solo se eliminan cultivos personalizados de la cuenta.' };
  delete custom[found.id];
  const savedCustom = await saveCustom(supabase, gate.userId, custom);
  if (!savedCustom.ok) return savedCustom;

  let view = null;
  if (p.project_id) {
    const loaded = await write.loadOwnProject(gate.userId, p.project_id);
    if (loaded.ok) {
      const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
      const state = readRequirements(data);
      const req = Object.assign({}, state.req);
      if (req.customCrops && typeof req.customCrops === 'object' && req.customCrops[found.id]) {
        req.customCrops = Object.assign({}, req.customCrops);
        delete req.customCrops[found.id];
      }
      const selected = req.cropType || (state.granular.lastUI && state.granular.lastUI.cropType) || '';
      if (selected === found.id || (req.customCrops && state.req.customCrops)) {
        if (selected === found.id) req.cropType = 'maiz';
        const granular = Object.assign({}, state.granular);
        granular.requirements = req;
        granular.lastUI = { cropType: req.cropType || '', targetYield: req.targetYield != null ? req.targetYield : '' };
        data.granular = granular;
        data.granularRequirements = req;
        const saved = await write.persistProjectRow(loaded.supabase, gate.userId, loaded.row.id, loaded.row.name, loaded.row.title, data, p.expected_updated_at);
        if (!saved.ok) return saved;
        view = buildView(saved.row.data || data, saved.row.name || saved.row.title, custom);
      } else {
        view = buildView(data, loaded.row.name || loaded.row.title, custom);
      }
    }
  }
  return {
    ok: true,
    message: 'Se eliminó del catálogo el cultivo ' + found.name + '.',
    view: view,
    _uiResourceUri: view ? require('./public-mcp-ui').GRANULAR_REQ_VIEW_URI : undefined
  };
}

module.exports = {
  NUTRIENTS,
  BUILTIN_NAMES,
  resolveCrop,
  extractionOf,
  buildView,
  calculateTable,
  consideredOxide,
  granularAdjWithFloor,
  GRANULAR_SOIL_FLOOR_PCT,
  DEFAULT_EFFICIENCY,
  updateMyGranularRequirement,
  showMyGranularRequirement,
  upsertMyGranularCrop,
  deleteMyGranularCrop,
  DELETE_PHRASE
};
