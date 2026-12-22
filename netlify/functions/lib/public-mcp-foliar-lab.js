'use strict';

/**
 * Análisis foliar del proyecto.
 * Macros en % MS. Micros en ppm.
 * DOP = ((valor − óptimo) / óptimo) × 100.
 * Si el óptimo no se editó, se usa el de la plataforma.
 */

const ratios = require('../../../assets/np-foliar-ratios-core.js');

const MACRO_KEYS = ratios.MACRO_KEYS || ['N', 'P', 'K', 'Ca', 'Mg', 'S'];
const MICRO_KEYS = ratios.MICRO_KEYS || ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'];
const DEFAULT_MACRO = ratios.DEFAULT_MACRO;
const DEFAULT_MICRO = ratios.DEFAULT_MICRO;

const ALIAS = {
  n: 'N', nitrogeno: 'N', nitrógeno: 'N',
  p: 'P', fosforo: 'P', fósforo: 'P',
  k: 'K', potasio: 'K',
  ca: 'Ca', calcio: 'Ca',
  mg: 'Mg', magnesio: 'Mg',
  s: 'S', azufre: 'S',
  fe: 'Fe', hierro: 'Fe',
  mn: 'Mn', manganeso: 'Mn',
  zn: 'Zn', zinc: 'Zn',
  cu: 'Cu', cobre: 'Cu',
  b: 'B', boro: 'B',
  mo: 'Mo', molibdeno: 'Mo'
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

function canonKey(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (MACRO_KEYS.indexOf(text) >= 0 || MICRO_KEYS.indexOf(text) >= 0) return text;
  return ALIAS[text.toLowerCase()] || '';
}

function bagOf(src, keys) {
  const out = {};
  keys.forEach(function (key) { out[key] = ''; });
  if (!src || typeof src !== 'object') return out;
  Object.keys(src).forEach(function (raw) {
    const key = canonKey(raw);
    if (!key || keys.indexOf(key) < 0) return;
    const value = src[raw];
    if (value && typeof value === 'object' && value.value !== undefined) out[key] = value.value;
    else out[key] = value;
  });
  return out;
}

function mergeBag(base, incoming, keys) {
  const out = bagOf(base, keys);
  if (!incoming || typeof incoming !== 'object') return out;
  Object.keys(incoming).forEach(function (raw) {
    const key = canonKey(raw);
    if (!key || keys.indexOf(key) < 0) return;
    const value = incoming[raw];
    if (value && typeof value === 'object' && value.value !== undefined) out[key] = value.value;
    else out[key] = value;
  });
  return out;
}

function statusOf(dop) {
  if (dop == null || !Number.isFinite(dop)) {
    return { status: '—', color: '#94a3b8', icon: '—' };
  }
  const abs = Math.abs(dop);
  const color = abs <= 10 ? '#16a34a' : abs <= 25 ? '#d97706' : abs <= 50 ? '#ea580c' : '#dc2626';
  const icon = abs <= 10 ? '🟢' : abs <= 25 ? '🔶' : abs <= 50 ? '🟠' : '🔴';
  const status = abs <= 10
    ? 'Óptimo'
    : dop < 0
      ? (abs > 50 ? 'Muy bajo' : 'Bajo')
      : (abs > 50 ? 'Muy alto' : 'Alto');
  return { status: status, color: color, icon: icon };
}

function optimalOf(stored, fallback) {
  const n = num(stored);
  return n == null ? fallback : n;
}

function elementRow(key, value, optimal, unit) {
  const v = num(value);
  const dop = v == null || !optimal ? null : round1(((v - optimal) / optimal) * 100);
  const meta = statusOf(dop);
  return {
    key: key,
    value: v,
    optimal: optimal,
    unit: unit,
    dop_percent: dop,
    status: meta.status,
    color: meta.color,
    icon: meta.icon
  };
}

function prepareFoliarReport(existing, incoming) {
  const base = existing && typeof existing === 'object' ? clone(existing) : {};
  const next = incoming && typeof incoming === 'object' ? incoming : {};
  const macrosSrc = next.macros || next.macro || null;
  const microsSrc = next.micros || next.micro || null;
  const optMacroSrc = next.optimalMacro || next.optimoMacro || next.optimosMacro || null;
  const optMicroSrc = next.optimalMicro || next.optimoMicro || next.optimosMicro || null;
  const out = Object.assign({}, base);
  out.macros = macrosSrc ? mergeBag(base.macros, macrosSrc, MACRO_KEYS) : bagOf(base.macros, MACRO_KEYS);
  out.micros = microsSrc ? mergeBag(base.micros, microsSrc, MICRO_KEYS) : bagOf(base.micros, MICRO_KEYS);
  out.optimalMacro = optMacroSrc ? mergeBag(base.optimalMacro, optMacroSrc, MACRO_KEYS) : bagOf(base.optimalMacro, MACRO_KEYS);
  out.optimalMicro = optMicroSrc ? mergeBag(base.optimalMicro, optMicroSrc, MICRO_KEYS) : bagOf(base.optimalMicro, MICRO_KEYS);
  if (next.title || next.name) {
    out.title = String(next.title || next.name).trim();
    out.name = out.title;
  }
  if (next.date) out.date = String(next.date).trim();
  return out;
}

function foliarReadout(analysis) {
  const row = prepareFoliarReport(null, analysis || {});
  const macros = MACRO_KEYS.map(function (key) {
    return elementRow(key, row.macros[key], optimalOf(row.optimalMacro[key], DEFAULT_MACRO[key]), '%');
  });
  const micros = MICRO_KEYS.map(function (key) {
    return elementRow(key, row.micros[key], optimalOf(row.optimalMicro[key], DEFAULT_MICRO[key]), 'ppm');
  });
  const ratioRows = ratios.evaluateAnalysis(row).map(function (item) {
    const dop = Number.isFinite(item.dop) ? round1(item.dop) : null;
    const meta = statusOf(dop);
    return {
      id: item.id,
      label: item.label,
      actual: Number.isFinite(item.actual) ? item.actual : null,
      ideal: Number.isFinite(item.ideal) ? item.ideal : null,
      dop_percent: dop,
      status: meta.status,
      color: meta.color,
      icon: meta.icon
    };
  });
  return {
    title: row.title || row.name || null,
    date: row.date || null,
    macros: macros,
    micros: micros,
    ratios: ratioRows,
    note: 'DOP = ((valor − óptimo) / óptimo) × 100. La barra sale del centro: negativo a la izquierda, positivo a la derecha. El color es el semáforo: hasta 10 % óptimo, 10–25, 25–50 y más de 50.'
  };
}

function formatRatio(n) {
  return ratios.formatRatio(n);
}

module.exports = {
  MACRO_KEYS,
  MICRO_KEYS,
  DEFAULT_MACRO,
  DEFAULT_MICRO,
  num,
  statusOf,
  prepareFoliarReport,
  foliarReadout,
  formatRatio
};
