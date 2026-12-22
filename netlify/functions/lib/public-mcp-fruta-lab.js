'use strict';

/**
 * Análisis de fruta del proyecto.
 * ICC = ((valor − óptimo) / óptimo) × 100. Misma cuenta que el DOP foliar, con nombre de calidad.
 * Macros en %. Micros en ppm. Firmeza canónica en kg/cm².
 * Si el óptimo no se editó, se usa el de la plataforma.
 */

const MACRO_KEYS = ['N', 'P', 'K', 'Ca', 'Mg', 'S'];
const MICRO_KEYS = ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'];
const CALIDAD_KEYS = ['materiaSeca', 'brix', 'firmeza', 'acidezTitulable'];
const CALCIO_KEYS = ['caTotal', 'caSolublePct', 'caLigadoPct', 'caInsolublePct'];

const DEFAULT_MACRO = { N: 1.8, P: 0.25, K: 1.5, Ca: 0.25, Mg: 0.2, S: 0.18 };
const DEFAULT_MICRO = { Fe: 80, Mn: 40, Zn: 35, Cu: 10, B: 50, Mo: 0.5 };
const DEFAULT_CALIDAD = { materiaSeca: 15, brix: 12, firmeza: 5, acidezTitulable: 0.5 };
const DEFAULT_CALCIO = { caTotal: 20, caSolublePct: 18, caLigadoPct: 25, caInsolublePct: 55 };

const MACRO_ALIAS = {
  n: 'N', nitrogeno: 'N', nitrógeno: 'N',
  p: 'P', fosforo: 'P', fósforo: 'P',
  k: 'K', potasio: 'K',
  ca: 'Ca', calcio: 'Ca',
  mg: 'Mg', magnesio: 'Mg',
  s: 'S', azufre: 'S'
};
const MICRO_ALIAS = {
  fe: 'Fe', hierro: 'Fe',
  mn: 'Mn', manganeso: 'Mn',
  zn: 'Zn', zinc: 'Zn',
  cu: 'Cu', cobre: 'Cu',
  b: 'B', boro: 'B',
  mo: 'Mo', molibdeno: 'Mo'
};
const CALIDAD_ALIAS = {
  materiaseca: 'materiaSeca', materia_seca: 'materiaSeca', 'materia seca': 'materiaSeca',
  brix: 'brix', '°brix': 'brix',
  firmeza: 'firmeza',
  acidez: 'acidezTitulable', acideztitulable: 'acidezTitulable', acidez_titulable: 'acidezTitulable'
};
const CALCIO_ALIAS = {
  catotal: 'caTotal', ca_total: 'caTotal', 'ca total': 'caTotal',
  casolublepct: 'caSolublePct', ca_soluble: 'caSolublePct', soluble: 'caSolublePct',
  caligadopct: 'caLigadoPct', ca_ligado: 'caLigadoPct', ligado: 'caLigadoPct',
  cainsolublepct: 'caInsolublePct', ca_insoluble: 'caInsolublePct', insoluble: 'caInsolublePct'
};

const CALIDAD_META = {
  materiaSeca: { label: 'Materia seca', unit: '%' },
  brix: { label: '°Brix', unit: '°Brix' },
  firmeza: { label: 'Firmeza', unit: 'kg/cm²' },
  acidezTitulable: { label: 'Acidez titulable', unit: '%' }
};
const CALCIO_META = {
  caTotal: { label: 'Ca total', unit: 'mg/100 g MF' },
  caSolublePct: { label: 'Ca soluble', unit: '%' },
  caLigadoPct: { label: 'Ca ligado', unit: '%' },
  caInsolublePct: { label: 'Ca insoluble', unit: '%' }
};

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function num(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') {
    if (v.value != null && v.value !== '') return num(v.value);
    if (v.resultado != null && v.resultado !== '') return num(v.resultado);
    return null;
  }
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function clone(value) {
  if (!value || typeof value !== 'object') return {};
  return JSON.parse(JSON.stringify(value));
}

function canon(raw, keys, alias) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (keys.indexOf(text) >= 0) return text;
  const low = text.toLowerCase();
  if (alias[low]) return alias[low];
  const compact = low.replace(/\s+/g, '');
  return alias[compact] || '';
}

function bagOf(src, keys, alias) {
  const out = {};
  keys.forEach(function (key) { out[key] = ''; });
  if (!src || typeof src !== 'object') return out;
  Object.keys(src).forEach(function (raw) {
    const key = canon(raw, keys, alias);
    if (!key) return;
    const value = src[raw];
    if (value && typeof value === 'object' && value.value !== undefined) out[key] = value.value;
    else out[key] = value;
  });
  return out;
}

function mergeBag(base, incoming, keys, alias) {
  const out = bagOf(base, keys, alias);
  if (!incoming || typeof incoming !== 'object') return out;
  Object.keys(incoming).forEach(function (raw) {
    const key = canon(raw, keys, alias);
    if (!key) return;
    const value = incoming[raw];
    if (value && typeof value === 'object' && value.value !== undefined) out[key] = value.value;
    else out[key] = value;
  });
  return out;
}

function statusOf(icc) {
  if (icc == null || !Number.isFinite(icc)) {
    return { status: '—', color: '#94a3b8', icon: '—' };
  }
  const abs = Math.abs(icc);
  const color = abs <= 10 ? '#16a34a' : abs <= 25 ? '#d97706' : abs <= 50 ? '#ea580c' : '#dc2626';
  const icon = abs <= 10 ? '🟢' : abs <= 25 ? '🔶' : abs <= 50 ? '🟠' : '🔴';
  const status = abs <= 10
    ? 'Óptimo'
    : icc < 0
      ? (abs > 50 ? 'Muy bajo' : 'Bajo')
      : (abs > 50 ? 'Muy alto' : 'Alto');
  return { status: status, color: color, icon: icon };
}

function optimalOf(stored, fallback) {
  const n = num(stored);
  return n == null ? fallback : n;
}

function elementRow(key, label, value, optimal, unit) {
  const v = num(value);
  const icc = v == null || !optimal ? null : round1(((v - optimal) / optimal) * 100);
  const meta = statusOf(icc);
  return {
    key: key,
    label: label || key,
    value: v,
    optimal: optimal,
    unit: unit,
    icc_percent: icc,
    status: meta.status,
    color: meta.color,
    icon: meta.icon
  };
}

function prepareFrutaReport(existing, incoming) {
  const base = existing && typeof existing === 'object' ? clone(existing) : {};
  const next = incoming && typeof incoming === 'object' ? incoming : {};
  const out = Object.assign({}, base);
  out.macros = next.macros || next.macro
    ? mergeBag(base.macros, next.macros || next.macro, MACRO_KEYS, MACRO_ALIAS)
    : bagOf(base.macros, MACRO_KEYS, MACRO_ALIAS);
  out.micros = next.micros || next.micro
    ? mergeBag(base.micros, next.micros || next.micro, MICRO_KEYS, MICRO_ALIAS)
    : bagOf(base.micros, MICRO_KEYS, MICRO_ALIAS);
  out.calidad = next.calidad
    ? mergeBag(base.calidad, next.calidad, CALIDAD_KEYS, CALIDAD_ALIAS)
    : bagOf(base.calidad, CALIDAD_KEYS, CALIDAD_ALIAS);
  out.calcio = next.calcio
    ? mergeBag(base.calcio, next.calcio, CALCIO_KEYS, CALCIO_ALIAS)
    : bagOf(base.calcio, CALCIO_KEYS, CALCIO_ALIAS);
  out.optimalMacro = next.optimalMacro || next.optimoMacro
    ? mergeBag(base.optimalMacro, next.optimalMacro || next.optimoMacro, MACRO_KEYS, MACRO_ALIAS)
    : bagOf(base.optimalMacro, MACRO_KEYS, MACRO_ALIAS);
  out.optimalMicro = next.optimalMicro || next.optimoMicro
    ? mergeBag(base.optimalMicro, next.optimalMicro || next.optimoMicro, MICRO_KEYS, MICRO_ALIAS)
    : bagOf(base.optimalMicro, MICRO_KEYS, MICRO_ALIAS);
  out.optimalCalidad = next.optimalCalidad || next.optimoCalidad
    ? mergeBag(base.optimalCalidad, next.optimalCalidad || next.optimoCalidad, CALIDAD_KEYS, CALIDAD_ALIAS)
    : bagOf(base.optimalCalidad, CALIDAD_KEYS, CALIDAD_ALIAS);
  out.optimalCalcio = next.optimalCalcio || next.optimoCalcio
    ? mergeBag(base.optimalCalcio, next.optimalCalcio || next.optimoCalcio, CALCIO_KEYS, CALCIO_ALIAS)
    : bagOf(base.optimalCalcio, CALCIO_KEYS, CALCIO_ALIAS);
  if (next.title || next.name) {
    out.title = String(next.title || next.name).trim();
    out.name = out.title;
  }
  if (next.date) out.date = String(next.date).trim();
  return out;
}

function frutaReadout(analysis) {
  const row = prepareFrutaReport(null, analysis || {});
  return {
    title: row.title || row.name || null,
    date: row.date || null,
    macros: MACRO_KEYS.map(function (key) {
      return elementRow(key, key, row.macros[key], optimalOf(row.optimalMacro[key], DEFAULT_MACRO[key]), '%');
    }),
    micros: MICRO_KEYS.map(function (key) {
      return elementRow(key, key, row.micros[key], optimalOf(row.optimalMicro[key], DEFAULT_MICRO[key]), 'ppm');
    }),
    calidad: CALIDAD_KEYS.map(function (key) {
      return elementRow(key, CALIDAD_META[key].label, row.calidad[key], optimalOf(row.optimalCalidad[key], DEFAULT_CALIDAD[key]), CALIDAD_META[key].unit);
    }),
    calcio: CALCIO_KEYS.map(function (key) {
      return elementRow(key, CALCIO_META[key].label, row.calcio[key], optimalOf(row.optimalCalcio[key], DEFAULT_CALCIO[key]), CALCIO_META[key].unit);
    }),
    note: 'ICC = ((valor − óptimo) / óptimo) × 100. Es la misma desviación del DOP foliar, con nombre de índice comparativo de calidad. La barra sale del centro: negativo a la izquierda, positivo a la derecha. Firmeza en kg/cm².'
  };
}

module.exports = {
  MACRO_KEYS,
  MICRO_KEYS,
  CALIDAD_KEYS,
  CALCIO_KEYS,
  DEFAULT_MACRO,
  DEFAULT_MICRO,
  DEFAULT_CALIDAD,
  DEFAULT_CALCIO,
  num,
  statusOf,
  prepareFrutaReport,
  frutaReadout
};
