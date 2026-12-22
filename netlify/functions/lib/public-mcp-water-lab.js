'use strict';

/**
 * Análisis de agua del proyecto.
 * Volumen de referencia en m³. Iones en meq/L y ppm.
 * kg = ppm × m³ / 1000. El ácido se elige de la lista. La dosis la calcula la plataforma.
 */

const CATION_KEYS = ['k', 'ca', 'mg', 'na'];
const ANION_KEYS = ['no3', 'po4', 'so4', 'cl', 'hco3', 'co3'];
const MICRO_KEYS = ['b', 'fe', 'mn', 'zn', 'cu'];
const WEIGHT = {
  k: 39.1,
  ca: 20.04,
  mg: 12.15,
  na: 23,
  no3: 14,
  po4: 30.97,
  so4: 16.03,
  cl: 35.45,
  hco3: 61,
  co3: 30
};
const OXIDE = { ca: 1.399, mg: 1.658, k: 1.205, p: 2.291, s: 2.497 };
const ACIDS = [
  { id: 'acido_nitrico_55', name: 'Ácido Nítrico 55%', meqPerMl: 11.6, densityKgL: 1.37, solid: false },
  { id: 'acido_sulfurico_98', name: 'Ácido Sulfúrico 98%', meqPerMl: 36.7, densityKgL: 1.84, solid: false },
  { id: 'acido_fosforico_75', name: 'Ácido Fosfórico 75%', meqPerMl: 12.0, densityKgL: 1.57, solid: false },
  { id: 'acido_fosforico_85', name: 'Ácido Fosfórico 85%', meqPerMl: 14.6, densityKgL: 1.69, solid: false },
  { id: 'acido_citrico_anhidro', name: 'Ácido Cítrico Anhidro 99.5%', meqPerMl: 25.9, densityKgL: 1.665, solid: true }
];

function round(n, digits) {
  const f = Math.pow(10, digits == null ? 2 : digits);
  return Math.round(Number(n) * f) / f;
}

function num(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') {
    if (v.ppm != null && v.ppm !== '') return num(v.ppm);
    if (v.value != null && v.value !== '') return num(v.value);
    return null;
  }
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function pick(bag, key) {
  if (!bag || typeof bag !== 'object') return undefined;
  if (bag[key] !== undefined && bag[key] !== '') return bag[key];
  const up = String(key).toUpperCase();
  if (bag[up] !== undefined && bag[up] !== '') return bag[up];
  if (bag[key] !== undefined) return bag[key];
  return bag[up];
}

function clone(value) {
  if (!value || typeof value !== 'object') return {};
  return JSON.parse(JSON.stringify(value));
}

function emptyReport() {
  return {
    m3Riego: '',
    acidResidualMeq: 1,
    acidId: 'acido_nitrico_55',
    general: { ce: '', ph: '', ras: '' },
    cations: { k_meq: '', k_ppm: '', ca_meq: '', ca_ppm: '', mg_meq: '', mg_ppm: '', na_meq: '', na_ppm: '' },
    anions: {
      no3_meq: '', no3_ppm: '', po4_meq: '', po4_ppm: '', so4_meq: '', so4_ppm: '',
      cl_meq: '', cl_ppm: '', hco3_meq: '', hco3_ppm: '', co3_meq: '', co3_ppm: ''
    },
    micros: { b: '', fe: '', mn: '', zn: '', cu: '' }
  };
}

function resolveAcidId(raw) {
  if (raw == null || raw === '') return '';
  const text = String(raw).trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const exact = ACIDS.find(function (acid) { return acid.id === String(raw).trim(); });
  if (exact) return exact.id;
  if (text.indexOf('citric') >= 0) return 'acido_citrico_anhidro';
  if (text.indexOf('sulfur') >= 0 || text.indexOf('h2so4') >= 0) return 'acido_sulfurico_98';
  if (text.indexOf('fosfor') >= 0 || text.indexOf('phosphor') >= 0 || text.indexOf('h3po4') >= 0) {
    if (text.indexOf('85') >= 0) return 'acido_fosforico_85';
    if (text.indexOf('75') >= 0) return 'acido_fosforico_75';
    return '';
  }
  if (text.indexOf('nitric') >= 0 || text.indexOf('hno3') >= 0) return 'acido_nitrico_55';
  return '';
}

function syncIon(bag, key) {
  const ppmKey = key + '_ppm';
  const meqKey = key + '_meq';
  let ppm = num(bag[ppmKey]);
  let meq = num(bag[meqKey]);
  const bare = pick(bag, key);
  if (ppm == null && bare && typeof bare === 'object') ppm = num(bare.ppm);
  if (meq == null && bare && typeof bare === 'object') meq = num(bare.meq);
  if (ppm == null && meq == null && bare != null && typeof bare !== 'object') ppm = num(bare);
  const weight = WEIGHT[key];
  if (ppm == null && meq != null && weight) ppm = round(meq * weight, 2);
  if (meq == null && ppm != null && weight) meq = round(ppm / weight, 2);
  if (ppm != null) bag[ppmKey] = ppm;
  if (meq != null) bag[meqKey] = meq;
}

function mergeIons(base, incoming, keys) {
  const out = Object.assign({}, base && typeof base === 'object' ? base : {});
  if (incoming && typeof incoming === 'object') {
    keys.forEach(function (key) {
      const ppmKey = key + '_ppm';
      const meqKey = key + '_meq';
      if (incoming[ppmKey] !== undefined) out[ppmKey] = incoming[ppmKey];
      if (incoming[meqKey] !== undefined) out[meqKey] = incoming[meqKey];
      const bare = pick(incoming, key);
      if (bare !== undefined && incoming[ppmKey] === undefined && incoming[meqKey] === undefined) {
        if (bare && typeof bare === 'object') {
          if (bare.ppm !== undefined) out[ppmKey] = bare.ppm;
          if (bare.meq !== undefined) out[meqKey] = bare.meq;
        } else {
          out[ppmKey] = bare;
        }
      }
    });
  }
  keys.forEach(function (key) { syncIon(out, key); });
  return out;
}

function mergeMicros(base, incoming) {
  const out = Object.assign({}, base && typeof base === 'object' ? base : {});
  MICRO_KEYS.forEach(function (key) {
    if (incoming && typeof incoming === 'object') {
      const raw = pick(incoming, key);
      if (raw !== undefined) {
        const n = num(raw);
        out[key] = n != null ? n : raw === '' || raw == null ? '' : raw;
      }
    }
    const kept = num(out[key]);
    if (kept != null) out[key] = kept;
    else if (out[key] === undefined) out[key] = '';
  });
  return out;
}

function firstDefined() {
  for (let i = 0; i < arguments.length; i++) {
    if (arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== '') return arguments[i];
  }
  return undefined;
}

function prepareWaterReport(previous, incoming) {
  const creating = !previous;
  const prev = previous && typeof previous === 'object' ? clone(previous) : {};
  const nextIn = incoming && typeof incoming === 'object' ? incoming : {};
  const base = Object.assign(emptyReport(), prev);
  const out = Object.assign({}, base, nextIn);
  const volume = firstDefined(nextIn.m3Riego, nextIn.m3_riego, nextIn.volumen_m3, nextIn.volume_m3, base.m3Riego);
  out.m3Riego = volume === undefined ? '' : volume;
  const residual = firstDefined(nextIn.acidResidualMeq, nextIn.acid_residual_meq_L, nextIn.residual, base.acidResidualMeq);
  out.acidResidualMeq = residual === undefined ? (creating ? 1 : '') : residual;
  const acidRaw = firstDefined(nextIn.acidId, nextIn.acid_id, nextIn.acid, nextIn.acido, base.acidId);
  const acidId = resolveAcidId(acidRaw);
  out.acidId = acidId || (creating && !acidRaw ? 'acido_nitrico_55' : (base.acidId || ''));
  if (acidRaw && !acidId && !base.acidId) out.acidId = '';
  out.general = Object.assign({}, base.general || {}, nextIn.general || {});
  if (nextIn.ce !== undefined && out.general.ce === undefined) out.general.ce = nextIn.ce;
  if (nextIn.ph !== undefined && out.general.ph === undefined) out.general.ph = nextIn.ph;
  if (nextIn.ras !== undefined && out.general.ras === undefined) out.general.ras = nextIn.ras;
  out.cations = mergeIons(base.cations, nextIn.cations, CATION_KEYS);
  out.anions = mergeIons(base.anions, nextIn.anions, ANION_KEYS);
  out.micros = mergeMicros(base.micros, nextIn.micros);
  return out;
}

function kgFromPpm(ppm, m3, digits) {
  if (ppm == null || !(m3 > 0)) return null;
  return round((ppm * m3) / 1000, digits == null ? 2 : digits);
}

function ionRow(bag, key, m3, kind) {
  const ppm = num(bag && bag[key + '_ppm']);
  const meq = num(bag && bag[key + '_meq']);
  const kgRaw = ppm != null && m3 > 0 ? (ppm * m3) / 1000 : null;
  const kg = kgRaw != null ? round(kgRaw, 2) : null;
  let oxideKg = null;
  let oxideName = null;
  let elementName = key;
  if (kind === 'cation') {
    elementName = key === 'k' ? 'K' : key === 'ca' ? 'Ca' : key === 'mg' ? 'Mg' : 'Na';
    if (key === 'k') { oxideName = 'K2O'; oxideKg = kgRaw != null ? round(kgRaw * OXIDE.k, 2) : null; }
    if (key === 'ca') { oxideName = 'CaO'; oxideKg = kgRaw != null ? round(kgRaw * OXIDE.ca, 2) : null; }
    if (key === 'mg') { oxideName = 'MgO'; oxideKg = kgRaw != null ? round(kgRaw * OXIDE.mg, 2) : null; }
  } else if (key === 'no3') {
    elementName = 'N';
  } else if (key === 'po4') {
    elementName = 'P';
    oxideName = 'P2O5';
    oxideKg = kgRaw != null ? round(kgRaw * OXIDE.p, 2) : null;
  } else if (key === 'so4') {
    elementName = 'S';
    oxideName = 'SO3';
    oxideKg = kgRaw != null ? round(kgRaw * OXIDE.s, 2) : null;
  }
  return {
    ppm: ppm,
    meq: meq,
    ppm_is: elementName,
    kg_element: kg,
    oxide: oxideName,
    kg_oxide: oxideKg
  };
}

function acidDose(report) {
  const a = report || {};
  const hco3 = num(a.anions && a.anions.hco3_meq) || 0;
  const co3 = num(a.anions && a.anions.co3_meq) || 0;
  let residual = num(a.acidResidualMeq);
  if (residual == null || residual < 0) residual = 1;
  const meqNeeded = Math.max(0, hco3 + co3 - residual);
  const acid = ACIDS.find(function (row) { return row.id === a.acidId; }) || null;
  const m3 = num(a.m3Riego);
  if (!acid) {
    return {
      acid_id: a.acidId || null,
      acid_name: null,
      residual_meq_L: residual,
      hco3_meq: num(a.anions && a.anions.hco3_meq),
      co3_meq: num(a.anions && a.anions.co3_meq),
      meq_needed: round(meqNeeded, 2),
      dose: null,
      note: 'Falta elegir el ácido de la lista.'
    };
  }
  const mlPerM3 = acid.meqPerMl > 0 ? (meqNeeded * 1000) / acid.meqPerMl : 0;
  const liters = m3 > 0 ? (mlPerM3 * m3) / 1000 : null;
  const kgPerM3 = (mlPerM3 / 1000) * acid.densityKgL;
  const kgTotal = liters != null ? liters * acid.densityKgL : null;
  return {
    acid_id: acid.id,
    acid_name: acid.name,
    meq_per_ml: acid.meqPerMl,
    solid_powder: acid.solid,
    residual_meq_L: residual,
    hco3_meq: num(a.anions && a.anions.hco3_meq),
    co3_meq: num(a.anions && a.anions.co3_meq),
    meq_needed: round(meqNeeded, 2),
    ml_per_m3: acid.solid ? null : round(mlPerM3, 2),
    liters_total: acid.solid ? null : (liters != null ? round(liters, 2) : null),
    kg_per_m3: round(kgPerM3, 3),
    kg_total: kgTotal != null ? round(kgTotal, 3) : null,
    volume_m3: m3,
    note: acid.solid
      ? 'El cítrico es polvo. La dosis va en kg, no en litros.'
      : 'mL/m³ = meq necesarios × 1000 ÷ meq por mL. Los litros totales usan el volumen de referencia.'
  };
}

function waterReadout(report) {
  const a = prepareWaterReport(report, {});
  const m3 = num(a.m3Riego);
  const cations = {};
  CATION_KEYS.forEach(function (key) { cations[key] = ionRow(a.cations, key, m3, 'cation'); });
  const anions = {};
  ANION_KEYS.forEach(function (key) { anions[key] = ionRow(a.anions, key, m3, 'anion'); });
  const micros = {};
  MICRO_KEYS.forEach(function (key) {
    const ppm = num(a.micros && a.micros[key]);
    micros[key] = { ppm: ppm, kg_element: kgFromPpm(ppm, m3, 3) };
  });
  return {
    title: a.title || a.name || null,
    date: a.date || null,
    m3_riego: m3,
    volume_note: 'En fertirriego, este volumen de referencia es la lámina total del ciclo, en m³/ha. En hidroponía, son los m³ de solución o agua a inyectar. Los kg de este reporte usan ese volumen.',
    general: {
      ce: num(a.general && a.general.ce),
      ph: num(a.general && a.general.ph),
      ras: num(a.general && (a.general.ras != null ? a.general.ras : a.general.sar))
    },
    cations: cations,
    anions: anions,
    micros: micros,
    acid: acidDose(a),
    note: 'N, P y S se guardan como ppm del elemento. kg elemento = ppm × m³ / 1000. Óxidos: K2O, CaO, MgO, P2O5 y SO3. Na, N y micros van solo como elemento.'
  };
}

module.exports = {
  ACIDS,
  CATION_KEYS,
  ANION_KEYS,
  MICRO_KEYS,
  prepareWaterReport,
  waterReadout,
  resolveAcidId,
  num
};
