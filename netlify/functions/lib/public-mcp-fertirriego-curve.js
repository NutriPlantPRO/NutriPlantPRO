'use strict';

/**
 * Fertirriego — distribución objetivo por etapa.
 * Semana o mes, fenología confirmada y % que suman 100.
 * Sugerir % usa el mismo criterio de la pantalla.
 */

const write = require('./public-mcp-write');
const ferti = require('./public-mcp-fertirriego');
const suggest = require('../../../assets/np-fertigation-dist-suggest.js');

const NUTS = [
  { id: 'n', ferti: 'N', label: 'N' },
  { id: 'p', ferti: 'P2O5', label: 'P2O5' },
  { id: 'k', ferti: 'K2O', label: 'K2O' },
  { id: 'ca', ferti: 'CaO', label: 'CaO' },
  { id: 'mg', ferti: 'MgO', label: 'MgO' },
  { id: 's', ferti: 'SO4', label: 'SO4' },
  { id: 'fe', ferti: 'Fe', label: 'Fe' },
  { id: 'mn', ferti: 'Mn', label: 'Mn' },
  { id: 'b', ferti: 'B', label: 'B' },
  { id: 'zn', ferti: 'Zn', label: 'Zn' },
  { id: 'cu', ferti: 'Cu', label: 'Cu' },
  { id: 'mo', ferti: 'Mo', label: 'Mo' },
  { id: 'si', ferti: 'SiO2', label: 'SiO2' }
];

const PHENO = [
  'Brotación',
  'Establecimiento',
  'Vegetativo',
  'Prefloración',
  'Floración',
  'Amarre',
  'Llenado',
  'Maduración',
  'Cosecha'
];

const PHENO_NAME = {
  brotacion: 'Brotación',
  establecimiento: 'Establecimiento',
  vegetativo: 'Vegetativo',
  prefloracion: 'Prefloración',
  floracion: 'Floración',
  amarre: 'Amarre',
  llenado: 'Llenado',
  maduracion: 'Maduración',
  cosecha: 'Cosecha'
};

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function readAxis(value) {
  const key = fold(value);
  if (!key) return '';
  if (key === 'semana' || key === 'semanal' || key === 'week' || key === 'weekly') return 'semana';
  if (key === 'mes' || key === 'mensual' || key === 'month' || key === 'monthly') return 'mes';
  return null;
}

function canonicalStage(name) {
  const key = suggest.stageKey(name);
  return key && PHENO_NAME[key] ? PHENO_NAME[key] : '';
}

function readCurve(data) {
  const calc = data && data.calculators && typeof data.calculators === 'object' ? data.calculators : {};
  const raw =
    (calc.extraccionEtapa && typeof calc.extraccionEtapa === 'object' && calc.extraccionEtapa) ||
    (data && data.extraccionEtapa && typeof data.extraccionEtapa === 'object' && data.extraccionEtapa) ||
    null;
  return raw;
}

function programOf(data) {
  const fertiData = data && data.fertirriego && typeof data.fertirriego === 'object' ? data.fertirriego : {};
  if (fertiData.program && typeof fertiData.program === 'object') return fertiData.program;
  if (data && data.fertirriegoProgram && typeof data.fertirriegoProgram === 'object') return data.fertirriegoProgram;
  return {};
}

function creditMap(source) {
  const src = source && typeof source === 'object' ? source : {};
  const out = {};
  NUTS.forEach((n) => {
    out[n.ferti] = Math.max(0, Number(src[n.ferti]) || 0);
  });
  out.SO4 = Math.max(0, (Number(src.SO4) || 0) + (Number(src.S) || 0) * 3);
  return out;
}

function pendingTotals(data, custom) {
  const view = ferti.buildView(data, '', custom || {});
  const real = view && view.real_requirement_kg_ha ? view.real_requirement_kg_ha : null;
  if (!real) return null;
  const program = programOf(data);
  const water = program.waterAnalysisId ? creditMap(program.waterContribution) : {};
  const base = program.granularProgramLinked === true ? creditMap(program.baseContribution) : {};
  const totals = {};
  NUTS.forEach((n) => {
    const req = Math.max(0, Number(real[n.ferti]) || 0);
    totals[n.ferti] = Math.max(0, req - (Number(water[n.ferti]) || 0) - (Number(base[n.ferti]) || 0));
  });
  return { real: real, pending: totals, crop_name: view.crop_name || null, target_yield_t_ha: view.target_yield_t_ha };
}

function normalizeStages(list) {
  if (!Array.isArray(list) || !list.length) {
    return { ok: false, error: 'Falta la etapa de cada periodo. Pregunta qué etapa corresponde a la semana 1, la semana 2, o al mes 1, mes 2, y así. Etapas: ' + PHENO.join(', ') + '.' };
  }
  const stages = [];
  for (let i = 0; i < list.length; i += 1) {
    const canon = canonicalStage(list[i]);
    if (!canon) {
      return {
        ok: false,
        error: 'La etapa del periodo ' + (i + 1) + ' no está clara. Pregunta cuál es. Etapas: ' + PHENO.join(', ') + '.'
      };
    }
    stages.push(canon);
  }
  return { ok: true, stages: stages };
}

function readPctInput(raw, stageCount) {
  if (raw == null) return { ok: true, pct: null };
  if (typeof raw !== 'object') return { ok: false, error: 'Los % van por nutriente, una lista por cada uno.' };
  const pct = {};
  for (let i = 0; i < NUTS.length; i += 1) {
    const nut = NUTS[i];
    const arr = raw[nut.id] != null ? raw[nut.id] : raw[nut.ferti] != null ? raw[nut.ferti] : raw[nut.label];
    if (!Array.isArray(arr) || arr.length !== stageCount) {
      return { ok: false, error: 'El % de ' + nut.label + ' necesita un número por cada etapa.' };
    }
    const nums = arr.map((v) => num(v));
    if (nums.some((v) => v == null || v < 0)) return { ok: false, error: 'El % de ' + nut.label + ' va de 0 a 100.' };
    const sum = nums.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.2) return { ok: false, error: 'El % de ' + nut.label + ' suma ' + round1(sum) + '. Cada nutriente suma 100 %.' };
    pct[nut.id] = nums.map(round1);
  }
  return { ok: true, pct: pct };
}

function pctSums(pct, stageCount) {
  const sums = {};
  NUTS.forEach((n) => {
    const arr = pct && Array.isArray(pct[n.id]) ? pct[n.id] : [];
    sums[n.id] = round1(arr.slice(0, stageCount).reduce((a, b) => a + (Number(b) || 0), 0));
  });
  return sums;
}

function buildCurveView(data, projectName, custom) {
  const saved = readCurve(data);
  const axis = saved && (saved.axis === 'mes' || saved.axis === 'semana') ? saved.axis : null;
  const stages = saved && Array.isArray(saved.stages) ? saved.stages.map((s) => String(s || '')) : [];
  const pct = {};
  NUTS.forEach((n) => {
    const arr = saved && saved.pct && Array.isArray(saved.pct[n.id]) ? saved.pct[n.id] : [];
    pct[n.id] = stages.map((_, i) => round1(Number(arr[i]) || 0));
  });
  const totals = pendingTotals(data, custom);
  const water = saved && Array.isArray(saved.waterDepthByStageM3ha) ? saved.waterDepthByStageM3ha.map((v) => Math.max(0, Number(v) || 0)) : [];
  return {
    kind: 'fertirriego_distribution',
    project: projectName || '',
    axis: axis,
    period_label: axis === 'mes' ? 'Mes' : axis === 'semana' ? 'Semana' : null,
    stages: stages,
    pct: stages.length ? pct : null,
    pct_sums: stages.length ? pctSums(pct, stages.length) : null,
    requirement_kg_ha: totals ? totals.real : null,
    pending_kg_ha: totals ? totals.pending : null,
    crop_name: totals ? totals.crop_name : null,
    target_yield_t_ha: totals ? totals.target_yield_t_ha : null,
    water_depth_m3ha: stages.length ? stages.map((_, i) => water[i] || 0) : [],
    phenology: PHENO.slice(),
    saved: !!(saved && stages.length),
    note: stages.length
      ? 'Distribución objetivo. Cada nutriente suma 100 %. Sugerir % usa la fenología de cada periodo. No escribe el programa.'
      : 'Todavía no hay curva guardada. Falta semana o mes, y la etapa de cada periodo.'
  };
}

function applySuggestion(stages, data, custom) {
  const totals = pendingTotals(data, custom);
  if (!totals) {
    return { ok: false, error: 'Primero deja el requerimiento real de fertirriego. La curva reparte ese requerimiento.' };
  }
  const result = suggest.suggestPct(stages, { totals: totals.pending });
  return {
    ok: true,
    pct: result.pct,
    stagesInZone: result.stagesInZone !== false,
    cycleInZone: result.cycleInZone === true,
    pending: totals.pending
  };
}

async function showMyFertirriegoDistribution(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await ferti.loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const view = buildCurveView(loaded.row.data || {}, loaded.row.name || loaded.row.title, customLoaded.custom);
  return {
    ok: true,
    message: view.saved
      ? 'Distribución objetivo de ' + (view.project || 'este proyecto') + ': ' + view.period_label + ', ' + view.stages.length + ' etapas.'
      : view.note,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_DIST_VIEW_URI
  };
}

async function updateMyFertirriegoDistribution(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await ferti.loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;

  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const saved = readCurve(data) || {};
  const axisIn = p.periodo != null ? p.periodo : p.axis != null ? p.axis : p.semana_o_mes;
  let axis = axisIn != null && String(axisIn).trim() ? readAxis(axisIn) : saved.axis === 'mes' || saved.axis === 'semana' ? saved.axis : '';
  if (axisIn != null && String(axisIn).trim() && axis == null) {
    return { ok: false, error: 'El periodo es semana o mes.' };
  }
  if (!axis) return { ok: false, error: 'Pregunta si la distribución va por semana o por mes.' };

  const stageSource = p.etapas != null ? p.etapas : p.stages;
  let stages;
  if (stageSource != null) {
    const parsed = normalizeStages(stageSource);
    if (!parsed.ok) return parsed;
    stages = parsed.stages;
  } else if (Array.isArray(saved.stages) && saved.stages.length) {
    const parsed = normalizeStages(saved.stages);
    if (!parsed.ok) return parsed;
    stages = parsed.stages;
  } else {
    return {
      ok: false,
      error: 'Pregunta cuántos periodos hay y qué etapa corresponde a cada uno. No uses las etapas de arranque de la pantalla.'
    };
  }

  const wantSuggest = p.sugerir === true || p.sugerir_pct === true || (p.pct == null && p.porcentajes == null);
  let pct = null;
  let zoneNote = '';
  if (p.pct != null || p.porcentajes != null) {
    const parsedPct = readPctInput(p.pct != null ? p.pct : p.porcentajes, stages.length);
    if (!parsedPct.ok) return parsedPct;
    pct = parsedPct.pct;
  } else if (wantSuggest) {
    const suggested = applySuggestion(stages, data, customLoaded.custom);
    if (!suggested.ok) return suggested;
    pct = suggested.pct;
    if (suggested.stagesInZone === false) {
      zoneNote = ' El requerimiento del ciclo ya sale de los rangos de los triángulos N-P-S o K-Ca-Mg.';
    }
  }

  const prevWater = Array.isArray(saved.waterDepthByStageM3ha) ? saved.waterDepthByStageM3ha : [];
  const totals = pendingTotals(data, customLoaded.custom);
  const state = {
    version: 1,
    source: 'fertirriego',
    title: 'Distribución objetivo ' + (loaded.row.name || loaded.row.title || ''),
    updatedAt: Date.now(),
    nutrients: NUTS.map((n) => ({
      id: n.id,
      label: n.label,
      total: totals && totals.real ? Math.max(0, Number(totals.real[n.ferti]) || 0) : 0,
      optional: false
    })),
    stages: stages,
    pct: pct,
    waterDepthByStageM3ha: stages.map((_, i) => Math.max(0, Number(prevWater[i]) || 0)),
    axis: axis,
    drivesProgram: saved.drivesProgram === true,
    structureEdited: true,
    activePresetId: ''
  };

  const calculators = data.calculators && typeof data.calculators === 'object' ? Object.assign({}, data.calculators) : {};
  calculators.extraccionEtapa = state;
  data.calculators = calculators;

  const fertiData = data.fertirriego && typeof data.fertirriego === 'object' ? Object.assign({}, data.fertirriego) : {};
  let programNote = '';
  if (fertiData.program && typeof fertiData.program === 'object') {
    const program = Object.assign({}, fertiData.program, { timeUnit: axis });
    if (Array.isArray(program.weeks)) {
      program.weeks = program.weeks.map((week, index) =>
        Object.assign({}, week, { label: (axis === 'mes' ? 'Mes ' : 'Semana ') + (index + 1) })
      );
      if (program.weeks.length !== stages.length) {
        programNote =
          ' El programa todavía tiene ' +
          program.weeks.length +
          ' periodos y las dosis anteriores. Ajústalo a mano o vuelve a armar la propuesta.';
      }
    }
    fertiData.program = program;
    data.fertirriego = fertiData;
    if (data.fertirriegoProgram && typeof data.fertirriegoProgram === 'object') {
      data.fertirriegoProgram = Object.assign({}, data.fertirriegoProgram, program);
    }
  }

  const persisted = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    p.expected_updated_at
  );
  if (!persisted.ok) return persisted;
  const view = buildCurveView(persisted.row.data || data, persisted.row.name || persisted.row.title, customLoaded.custom);
  const periodWord = axis === 'mes' ? 'mes' : 'semana';
  return {
    ok: true,
    message:
      'Quedó la distribución objetivo por ' +
      periodWord +
      ', con ' +
      stages.length +
      ' etapas: ' +
      stages.join(', ') +
      '. Cada nutriente suma 100 %.' +
      (wantSuggest && p.pct == null && p.porcentajes == null ? ' Los % salieron de Sugerir %.' : '') +
      zoneNote +
      ' El programa de fertilizantes no se escribió.' +
      programNote,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_DIST_VIEW_URI
  };
}

module.exports = {
  PHENO,
  NUTS,
  readAxis,
  canonicalStage,
  normalizeStages,
  buildCurveView,
  applySuggestion,
  showMyFertirriegoDistribution,
  updateMyFertirriegoDistribution
};
