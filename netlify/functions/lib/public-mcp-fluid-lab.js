'use strict';

/**
 * Solución nutritiva y extracto de pasta.
 * Carpetas separadas. Macros en meq/L y ppm. Micros en ppm.
 * Ideal opcional. Diferencia = ppm del lab − ideal. Negativo = falta.
 */

const MICRO_KEYS = ['b', 'fe', 'mn', 'zn', 'cu', 'mo'];
const CATION_KEYS = ['k', 'ca', 'mg', 'na'];
const ANION_KEYS = ['no3', 'po4', 'so4', 'cl', 'hco3', 'co3'];
const IDEAL_KEYS = CATION_KEYS.concat(ANION_KEYS, MICRO_KEYS);
const WEIGHT = {
  k: 39.1,
  ca: 20.04,
  mg: 12.15,
  na: 23,
  no3: 14,
  po4: 31,
  so4: 16.03,
  cl: 35.45,
  hco3: 61,
  co3: 30
};
const PASTA_RATIO_RANGE = {
  no3_k: [2, 2.5],
  k_ca: [0.2, 0.4],
  k_mg: [0.2, 0.5],
  ca_mg: [1.2, 2],
  ca_na: [1.5, 3]
};

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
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

function emptyReport(labType) {
  const pasta = labType === 'extracto_pasta';
  return {
    general: pasta ? { cee: '', ras: '', phe: '' } : { ce: '', ph: '', ras: '' },
    cations: { k_meq: '', k_ppm: '', ca_meq: '', ca_ppm: '', mg_meq: '', mg_ppm: '', na_meq: '', na_ppm: '' },
    anions: {
      no3_meq: '', no3_ppm: '', po4_meq: '', po4_ppm: '', so4_meq: '', so4_ppm: '',
      cl_meq: '', cl_ppm: '', hco3_meq: '', hco3_ppm: '', co3_meq: '', co3_ppm: ''
    },
    micros: { b: '', fe: '', mn: '', zn: '', cu: '', mo: '' },
    ideal: {}
  };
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
  if (ppm == null && meq != null && weight) ppm = round2(meq * weight);
  if (meq == null && ppm != null && weight) meq = round2(ppm / weight);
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

function mergeIdeal(base, incoming) {
  const out = Object.assign({}, base && typeof base === 'object' ? base : {});
  if (!incoming || typeof incoming !== 'object') return out;
  IDEAL_KEYS.forEach(function (key) {
    const raw = pick(incoming, key);
    if (raw === undefined) return;
    const n = num(raw);
    if (n != null) out[key] = n;
    else if (raw === '' || raw == null) delete out[key];
  });
  return out;
}

function mergeGeneral(base, incoming, labType) {
  const out = Object.assign({}, base && typeof base === 'object' ? base : {});
  const src = incoming && typeof incoming === 'object' ? incoming : {};
  if (labType === 'extracto_pasta') {
    if (src.cee !== undefined) out.cee = src.cee;
    else if (src.ce !== undefined && (out.cee === undefined || out.cee === '')) out.cee = src.ce;
    if (src.phe !== undefined) out.phe = src.phe;
    else if (src.ph !== undefined && (out.phe === undefined || out.phe === '')) out.phe = src.ph;
    if (src.ras !== undefined) out.ras = src.ras;
    if ((out.cee === undefined || out.cee === '') && out.ce != null && out.ce !== '') out.cee = out.ce;
    if ((out.phe === undefined || out.phe === '') && out.ph != null && out.ph !== '') out.phe = out.ph;
  } else {
    ['ce', 'ph', 'ras'].forEach(function (key) {
      if (src[key] !== undefined) out[key] = src[key];
    });
  }
  return out;
}

function prepareFluidReport(previous, incoming, labType) {
  const kind = labType === 'extracto_pasta' || labType === 'pasta' ? 'extracto_pasta' : 'solucion_nutritiva';
  const prev = previous && typeof previous === 'object' ? clone(previous) : {};
  const nextIn = incoming && typeof incoming === 'object' ? incoming : {};
  const base = Object.assign(emptyReport(kind), prev);
  const out = Object.assign({}, base, nextIn);
  out.general = mergeGeneral(base.general, nextIn.general, kind);
  out.cations = mergeIons(base.cations, nextIn.cations, CATION_KEYS);
  out.anions = mergeIons(base.anions, nextIn.anions, ANION_KEYS);
  out.micros = mergeMicros(base.micros, nextIn.micros);
  out.ideal = mergeIdeal(base.ideal, nextIn.ideal);
  if (kind === 'solucion_nutritiva' && base.micros && base.micros.n_nh4 !== undefined && out.micros.n_nh4 === undefined) {
    out.micros.n_nh4 = base.micros.n_nh4;
  }
  if (kind === 'solucion_nutritiva' && nextIn.micros && nextIn.micros.n_nh4 !== undefined) {
    const n = num(nextIn.micros.n_nh4);
    out.micros.n_nh4 = n != null ? n : nextIn.micros.n_nh4;
  }
  return out;
}

function statusVsIdeal(lab, ideal) {
  if (lab == null || ideal == null) return null;
  if (Math.abs(ideal) < 1e-12) return Math.abs(lab) < 1e-9 ? 'ok' : 'alto';
  const pct = Math.abs((lab - ideal) / ideal) * 100;
  if (pct <= 10) return 'ok';
  return lab < ideal ? 'bajo' : 'alto';
}

function diffOf(lab, ideal) {
  if (lab == null || ideal == null) return null;
  return round2(lab - ideal);
}

function ionPct(bag, keys) {
  let sum = 0;
  const meq = {};
  keys.forEach(function (key) {
    const v = num(bag && bag[key + '_meq']);
    meq[key] = v;
    if (v != null) sum += v;
  });
  const pct = {};
  keys.forEach(function (key) {
    pct[key] = meq[key] != null && sum > 0 ? round2((meq[key] / sum) * 100) : null;
  });
  return { sum_meq: sum > 0 ? round2(sum) : null, pct: pct };
}

function ratioRow(value, range) {
  if (value == null) return { value: null, min: range[0], max: range[1], status: null };
  let status = 'ok';
  if (value < range[0]) status = 'bajo';
  else if (value > range[1]) status = 'alto';
  return { value: round2(value), min: range[0], max: range[1], status: status };
}

function pastaRatios(report) {
  const cat = (report && report.cations) || {};
  const an = (report && report.anions) || {};
  const k = num(cat.k_meq);
  const ca = num(cat.ca_meq);
  const mg = num(cat.mg_meq);
  const na = num(cat.na_meq);
  const no3 = num(an.no3_meq);
  function div(a, b) {
    if (a == null || b == null || b === 0) return null;
    return a / b;
  }
  return {
    no3_k: ratioRow(div(no3, k), PASTA_RATIO_RANGE.no3_k),
    k_ca: ratioRow(div(k, ca), PASTA_RATIO_RANGE.k_ca),
    k_mg: ratioRow(div(k, mg), PASTA_RATIO_RANGE.k_mg),
    ca_mg: ratioRow(div(ca, mg), PASTA_RATIO_RANGE.ca_mg),
    ca_na: ratioRow(div(ca, na), PASTA_RATIO_RANGE.ca_na)
  };
}

function ionReadout(bag, keys, ideal, pct) {
  const out = {};
  keys.forEach(function (key) {
    const ppm = num(bag && bag[key + '_ppm']);
    const meq = num(bag && bag[key + '_meq']);
    const idealPpm = num(ideal && ideal[key]);
    out[key] = {
      ppm: ppm,
      meq: meq,
      pct_of_group: pct && pct[key] != null ? pct[key] : null,
      ideal_ppm: idealPpm,
      diff_vs_ideal_ppm: diffOf(ppm, idealPpm),
      status: statusVsIdeal(ppm, idealPpm)
    };
  });
  return out;
}

function fluidReadout(report, labType) {
  const kind = labType === 'extracto_pasta' || labType === 'pasta' ? 'extracto_pasta' : 'solucion_nutritiva';
  const a = prepareFluidReport(report, {}, kind);
  const ideal = a.ideal || {};
  const catPct = ionPct(a.cations, CATION_KEYS);
  const anPct = ionPct(a.anions, ANION_KEYS);
  const micros = {};
  MICRO_KEYS.forEach(function (key) {
    const ppm = num(a.micros && a.micros[key]);
    const idealPpm = num(ideal[key]);
    micros[key] = {
      ppm: ppm,
      ideal_ppm: idealPpm,
      diff_vs_ideal_ppm: diffOf(ppm, idealPpm),
      status: statusVsIdeal(ppm, idealPpm)
    };
  });
  const general = kind === 'extracto_pasta'
    ? { ce: num(a.general.cee), ph: num(a.general.phe), ras: num(a.general.ras) }
    : { ce: num(a.general.ce), ph: num(a.general.ph), ras: num(a.general.ras) };
  return {
    lab_type: kind,
    general: general,
    cations: ionReadout(a.cations, CATION_KEYS, ideal, catPct.pct),
    anions: ionReadout(a.anions, ANION_KEYS, ideal, anPct.pct),
    micros: micros,
    cation_sum_meq: catPct.sum_meq,
    anion_sum_meq: anPct.sum_meq,
    ratios: kind === 'extracto_pasta' ? pastaRatios(a) : null,
    note: 'Diferencia = ppm del lab − ideal. Negativo = falta. Positivo = exceso. Micros en ppm. Ideal opcional.'
  };
}

module.exports = {
  MICRO_KEYS,
  CATION_KEYS,
  ANION_KEYS,
  IDEAL_KEYS,
  prepareFluidReport,
  fluidReadout,
  pastaRatios,
  num
};
