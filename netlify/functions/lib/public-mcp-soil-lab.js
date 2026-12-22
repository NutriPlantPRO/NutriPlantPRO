'use strict';

/**
 * Lab de suelo — misma cuenta que Análisis → Suelo.
 * CIC, ideales, kg/ha, suficiencia y factor del ciclo.
 */

const FERT_KEYS = ['mo', 'nNo3', 'p', 'k', 'ca', 'mg', 'na', 's', 'fe', 'mn', 'b', 'zn', 'cu', 'moly', 'al'];
const CYCLE_LOCKED = { mo: true, na: true, al: true };
const GENERAL_IDEAL = { mo: 3, nNo3: 20, na: 0, s: 15, fe: 20, mn: 20, zn: 3, cu: 1.5, b: 1, moly: 0.1, al: 0 };
const P_IDEAL = { Bray: 40, Olsen: 25, Merich: 40 };
const MICRO_IDEAL = {
  DTPA: { fe: 20, mn: 20, zn: 3, cu: 1.5 },
  Merich: { fe: 50, mn: 20, zn: 3, cu: 2 }
};
const B_IDEAL = { AguaCaliente: 1, Merich: 1.2 };
const SAT_FRAC = { k: 0.05, ca: 0.7, mg: 0.13 };
const MEQ_TO_PPM = { k: 391, ca: 200.4, mg: 121.5 };
const FERT_ALIAS = {
  n_no3: 'nNo3',
  nNo3: 'nNo3',
  mo: 'mo',
  p: 'p',
  k: 'k',
  ca: 'ca',
  mg: 'mg',
  na: 'na',
  s: 's',
  fe: 'fe',
  mn: 'mn',
  b: 'b',
  zn: 'zn',
  cu: 'cu',
  moly: 'moly',
  mo_ppm: 'mo',
  al: 'al'
};

function num(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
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

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizePMethod(method) {
  const m = fold(method);
  if (!m) return '';
  if (m.indexOf('olsen') >= 0) return 'Olsen';
  if (m.indexOf('mehlich') >= 0 || m.indexOf('merich') >= 0) return 'Merich';
  if (m.indexOf('bray') >= 0) return 'Bray';
  return String(method).trim();
}

function normalizeMicroMethod(method) {
  const m = fold(method);
  if (!m) return '';
  if (m.indexOf('dtpa') >= 0) return 'DTPA';
  if (m.indexOf('mehlich') >= 0 || m.indexOf('merich') >= 0) return 'Merich';
  if (m === 'otro' || m === 'other') return 'Otro';
  return String(method).trim();
}

function normalizeBMethod(method) {
  const m = fold(method).replace(/\s+/g, '');
  if (!m) return '';
  if (m.indexOf('aguacaliente') >= 0 || m.indexOf('hotwater') >= 0 || m === 'agua') return 'AguaCaliente';
  if (m.indexOf('mehlich') >= 0 || m.indexOf('merich') >= 0) return 'Merich';
  if (m === 'otro' || m === 'other') return 'Otro';
  return String(method).trim();
}

function idealFromCic(cic) {
  const c = num(cic);
  if (!(c > 0)) return null;
  function ppm(frac, meqToPpm) {
    return Math.round(c * frac * meqToPpm * 10) / 10;
  }
  return {
    k: ppm(SAT_FRAC.k, MEQ_TO_PPM.k),
    ca: ppm(SAT_FRAC.ca, MEQ_TO_PPM.ca),
    mg: ppm(SAT_FRAC.mg, MEQ_TO_PPM.mg)
  };
}

function applyPlatformIdeals(report) {
  const fert = report.fertility;
  if (!fert.ideal || typeof fert.ideal !== 'object') fert.ideal = {};
  const pMethod = fert.pMethod || 'Bray';
  const microMethod = fert.microMethod || 'DTPA';
  const bMethod = fert.bMethod || 'AguaCaliente';
  const pIdeal = P_IDEAL[pMethod] != null ? P_IDEAL[pMethod] : 40;
  const microDefaults = MICRO_IDEAL[microMethod] || MICRO_IDEAL.DTPA;
  let bIdeal = B_IDEAL[bMethod];
  if (bIdeal == null) bIdeal = GENERAL_IDEAL.b;
  Object.keys(GENERAL_IDEAL).forEach(function (key) {
    fert.ideal[key] = GENERAL_IDEAL[key];
  });
  fert.ideal.p = pIdeal;
  fert.ideal.fe = microDefaults.fe;
  fert.ideal.mn = microDefaults.mn;
  fert.ideal.zn = microDefaults.zn;
  fert.ideal.cu = microDefaults.cu;
  fert.ideal.b = bIdeal;
  const cicIdeal = idealFromCic(report.cations && report.cations.cic);
  if (cicIdeal) {
    fert.ideal.k = cicIdeal.k;
    fert.ideal.ca = cicIdeal.ca;
    fert.ideal.mg = cicIdeal.mg;
  }
}

function applyMethodIdeals(report, previous) {
  const fert = report.fertility;
  const prev = previous && previous.fertility ? previous.fertility : null;
  if (!fert.ideal || typeof fert.ideal !== 'object') fert.ideal = {};
  if (!prev) return;
  if (fert.pMethod && fert.pMethod !== (prev.pMethod || 'Bray')) {
    fert.ideal.p = P_IDEAL[fert.pMethod] != null ? P_IDEAL[fert.pMethod] : 40;
  }
  if (fert.microMethod && fert.microMethod !== (prev.microMethod || 'DTPA')) {
    const defaults = MICRO_IDEAL[fert.microMethod];
    if (defaults) {
      fert.ideal.fe = defaults.fe;
      fert.ideal.mn = defaults.mn;
      fert.ideal.zn = defaults.zn;
      fert.ideal.cu = defaults.cu;
    }
  }
  if (fert.bMethod && fert.bMethod !== (prev.bMethod || 'AguaCaliente')) {
    const bIdeal = B_IDEAL[fert.bMethod];
    if (bIdeal != null) fert.ideal.b = bIdeal;
  }
}

function cationSumChanged(report, previous) {
  if (!previous || !previous.cations) return true;
  const keys = ['ca', 'mg', 'k', 'na', 'al', 'h'];
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (String((report.cations && report.cations[key]) ?? '') !== String((previous.cations && previous.cations[key]) ?? '')) {
      return true;
    }
  }
  return false;
}

function computeCations(report) {
  if (!report.cations || typeof report.cations !== 'object') report.cations = {};
  const cat = report.cations;
  const keys = ['ca', 'mg', 'k', 'na', 'al', 'h'];
  const any = keys.some(function (key) {
    return num(cat[key]) != null;
  });
  if (!any) return;
  let sum = 0;
  keys.forEach(function (key) {
    const v = num(cat[key]);
    sum += v == null ? 0 : v;
  });
  if (!(sum > 0)) return;
  cat.cic = sum;
  cat.pctCa = ( (num(cat.ca) || 0) / sum) * 100;
  cat.pctMg = ( (num(cat.mg) || 0) / sum) * 100;
  cat.pctK = ( (num(cat.k) || 0) / sum) * 100;
  cat.pctNa = ( (num(cat.na) || 0) / sum) * 100;
  cat.pctAl = ( (num(cat.al) || 0) / sum) * 100;
  cat.pctH = ( (num(cat.h) || 0) / sum) * 100;
}

function computeRatios(report) {
  const cat = report.cations || {};
  const ca = num(cat.ca) || 0;
  const mg = num(cat.mg) || 0;
  const k = num(cat.k) || 0;
  report.ratios = report.ratios && typeof report.ratios === 'object' ? report.ratios : {};
  report.ratios.caMg = mg > 0 ? ca / mg : null;
  report.ratios.mgK = k > 0 ? mg / k : null;
  report.ratios.caMgK = k > 0 ? (ca + mg) / k : null;
  report.ratios.caK = k > 0 ? ca / k : null;
}

function liftAliases(patch) {
  const fert = patch.fertility && typeof patch.fertility === 'object' ? Object.assign({}, patch.fertility) : null;
  if (!fert) return patch;
  if (fert.depth_cm != null && fert.depthCm == null) fert.depthCm = fert.depth_cm;
  if (fert.reach_pct != null && fert.reachPct == null) fert.reachPct = fert.reach_pct;
  if (fert.p_method != null && fert.pMethod == null) fert.pMethod = fert.p_method;
  if (fert.micro_method != null && fert.microMethod == null) fert.microMethod = fert.micro_method;
  if (fert.b_method != null && fert.bMethod == null) fert.bMethod = fert.b_method;
  Object.keys(FERT_ALIAS).forEach(function (alias) {
    const key = FERT_ALIAS[alias];
    if (alias !== key && fert[alias] != null && fert[key] == null) fert[key] = fert[alias];
  });
  if (fert.ideal && typeof fert.ideal === 'object' && fert.ideal.n_no3 != null && fert.ideal.nNo3 == null) {
    fert.ideal = Object.assign({}, fert.ideal, { nNo3: fert.ideal.n_no3 });
  }
  patch.fertility = fert;
  return patch;
}

function markManualFactors(report, incoming) {
  const fert = report.fertility;
  const sent = incoming && incoming.fertility && incoming.fertility.cycleFactorPct;
  const sentManual = incoming && incoming.fertility && incoming.fertility.cycleFactorManual;
  if (!fert.cycleFactorPct || typeof fert.cycleFactorPct !== 'object') fert.cycleFactorPct = {};
  if (!fert.cycleFactorManual || typeof fert.cycleFactorManual !== 'object') fert.cycleFactorManual = {};
  FERT_KEYS.forEach(function (key) {
    if (CYCLE_LOCKED[key]) {
      delete fert.cycleFactorPct[key];
      delete fert.cycleFactorManual[key];
      return;
    }
    if (sentManual && sentManual[key] === false) {
      delete fert.cycleFactorPct[key];
      delete fert.cycleFactorManual[key];
      return;
    }
    if (sent && num(sent[key]) != null) {
      fert.cycleFactorPct[key] = Math.max(0, Math.min(100, num(sent[key])));
      fert.cycleFactorManual[key] = true;
    }
  });
}

function idealEmpty(fert) {
  const ideal = fert && fert.ideal && typeof fert.ideal === 'object' ? fert.ideal : {};
  return FERT_KEYS.every(function (key) {
    return num(ideal[key]) == null;
  });
}

function wantsReload(params, report) {
  return !!(
    (params && (params.recargar_ideales === true || params.reload_ideals === true)) ||
    (report && (report.recargar_ideales === true || report.reload_ideals === true))
  );
}

function prepareSoilReport(previous, incoming, params) {
  const raw = incoming && typeof incoming === 'object' ? Object.assign({}, incoming) : {};
  const reload = wantsReload(params, raw);
  delete raw.recargar_ideales;
  delete raw.reload_ideals;
  liftAliases(raw);
  const report = previous ? deepMerge(previous, raw) : deepMerge({}, raw);
  if (!report.physical || typeof report.physical !== 'object') report.physical = {};
  if (!report.phSection || typeof report.phSection !== 'object') report.phSection = {};
  if (!report.cations || typeof report.cations !== 'object') report.cations = {};
  if (!report.fertility || typeof report.fertility !== 'object') report.fertility = {};
  const fert = report.fertility;
  if (!fert.ideal || typeof fert.ideal !== 'object') fert.ideal = {};
  if (!fert.cycleFactorPct || typeof fert.cycleFactorPct !== 'object') fert.cycleFactorPct = {};
  if (!fert.cycleFactorManual || typeof fert.cycleFactorManual !== 'object') fert.cycleFactorManual = {};
  if (!(num(fert.depthCm) > 0)) fert.depthCm = 20;
  if (!(num(fert.reachPct) > 0)) fert.reachPct = 100;
  fert.pMethod = normalizePMethod(fert.pMethod) || 'Bray';
  fert.microMethod = normalizeMicroMethod(fert.microMethod) || 'DTPA';
  fert.bMethod = normalizeBMethod(fert.bMethod) || 'AguaCaliente';
  computeCations(report);
  computeRatios(report);
  applyMethodIdeals(report, previous);
  if (!reload && previous && cationSumChanged(report, previous)) {
    const cicIdeal = idealFromCic(report.cations && report.cations.cic);
    if (cicIdeal) {
      fert.ideal.k = cicIdeal.k;
      fert.ideal.ca = cicIdeal.ca;
      fert.ideal.mg = cicIdeal.mg;
    }
  }
  if (reload || idealEmpty(fert)) applyPlatformIdeals(report);
  markManualFactors(report, raw);
  delete report.recargar_ideales;
  delete report.reload_ideals;
  return report;
}

function nutrientRow(fert, ideal, key, factor) {
  const lab = num(fert[key]);
  const idealVal = num(ideal[key]);
  if (lab == null) return null;
  const sufficiency = idealVal != null && idealVal !== 0 ? (lab / idealVal) * 100 : null;
  const diff = idealVal == null ? lab : lab - idealVal;
  const kgHa = diff * factor;
  const locked = !!CYCLE_LOCKED[key];
  const saved = num(fert.cycleFactorPct && fert.cycleFactorPct[key]);
  const manual = !!(fert.cycleFactorManual && fert.cycleFactorManual[key] && saved != null);
  let cyclePct = null;
  if (!locked && sufficiency != null) {
    cyclePct = manual ? Math.max(0, Math.min(100, saved)) : sufficiency >= 50 ? 10 : 5;
  }
  return {
    lab_ppm: lab,
    ideal_ppm: idealVal,
    diff_ppm: idealVal == null ? null : round2(lab - idealVal),
    kg_ha_adjustment: round2(kgHa),
    sufficiency_pct: sufficiency == null ? null : round2(sufficiency),
    cycle_factor_pct: cyclePct,
    cycle_factor_manual: locked ? false : manual,
    considered_kg_ha: cyclePct == null || idealVal == null ? null : round2(kgHa * (cyclePct / 100)),
    cycle_locked: locked
  };
}

function kgHaPack(analysis) {
  const fert = (analysis && analysis.fertility) || {};
  const ideal = fert.ideal && typeof fert.ideal === 'object' ? fert.ideal : {};
  const bulkSaved = num(analysis && analysis.physical && analysis.physical.bulkDensity);
  const depthSaved = num(fert.depthCm);
  const reachSaved = num(fert.reachPct);
  const bulk = bulkSaved > 0 ? bulkSaved : 1;
  const depth = depthSaved > 0 ? depthSaved : 20;
  const reach = reachSaved > 0 ? reachSaved : 100;
  const factor = 0.1 * depth * bulk * (reach / 100);
  const nutrients = {};
  FERT_KEYS.forEach(function (key) {
    const row = nutrientRow(fert, ideal, key, factor);
    if (row) nutrients[key] = row;
  });
  return {
    depth_cm: depth,
    bulk_density_g_cm3: bulk,
    root_reach_pct: reach,
    factor: round2(factor),
    used_depth_fallback: !(depthSaved > 0),
    used_bulk_fallback: !(bulkSaved > 0),
    nutrients: nutrients,
    note:
      'kg/ha = (lab−ideal)×0.1×prof×DA×(alcance/100). Suficiencia = lab/ideal×100. Factor del ciclo: 10 % si suficiencia ≥ 50 %; 5 % si es menor, salvo factor manual. Diferencia considerada = kg/ha × factor/100. MO, Na y Al no llevan factor. Negativo = corregir; positivo = aporte potencial. Criterio Análisis suelo (≠ enmiendas CIC).'
  };
}

const RATIO_IDEAL = { ca_mg: 6, mg_k: 3.5, ca_mg_k: 18, ca_k: 14 };

function ratioStatus(value, ideal) {
  if (value == null || ideal == null) return null;
  const tol = Math.max(ideal * 0.05, 0.15);
  if (Math.abs(value - ideal) <= tol) return 'ok';
  return value > ideal ? 'alto' : 'bajo';
}

function ratiosReadout(analysis) {
  const cat = (analysis && analysis.cations) || {};
  const stored = (analysis && analysis.ratios) || {};
  const ca = num(cat.ca);
  const mg = num(cat.mg);
  const k = num(cat.k);
  const hasCations = ca != null || mg != null || k != null;
  const caN = ca == null ? 0 : ca;
  const mgN = mg == null ? 0 : mg;
  const kN = k == null ? 0 : k;
  const values = hasCations
    ? {
        ca_mg: mgN > 0 ? caN / mgN : null,
        mg_k: kN > 0 ? mgN / kN : null,
        ca_mg_k: kN > 0 ? (caN + mgN) / kN : null,
        ca_k: kN > 0 ? caN / kN : null
      }
    : {
        ca_mg: num(stored.caMg),
        mg_k: num(stored.mgK),
        ca_mg_k: num(stored.caMgK),
        ca_k: num(stored.caK)
      };
  const out = {};
  Object.keys(RATIO_IDEAL).forEach(function (key) {
    const value = values[key] == null ? null : round2(values[key]);
    out[key] = {
      value: value,
      ideal: RATIO_IDEAL[key],
      status: ratioStatus(value, RATIO_IDEAL[key])
    };
  });
  return out;
}

function cationPctReadout(analysis) {
  const cat = (analysis && analysis.cations) || {};
  const keys = ['ca', 'mg', 'k', 'na', 'al', 'h'];
  const stored = {
    ca: num(cat.pctCa),
    mg: num(cat.pctMg),
    k: num(cat.pctK),
    na: num(cat.pctNa),
    al: num(cat.pctAl),
    h: num(cat.pctH)
  };
  if (stored.ca != null || stored.mg != null || stored.k != null) return stored;
  let sum = 0;
  let any = false;
  keys.forEach(function (key) {
    const v = num(cat[key]);
    if (v != null) any = true;
    sum += v == null ? 0 : v;
  });
  if (!any || !(sum > 0)) return stored;
  const out = {};
  keys.forEach(function (key) {
    out[key] = round2(((num(cat[key]) || 0) / sum) * 100);
  });
  return out;
}

function soilReadout(analysis) {
  const pack = kgHaPack(analysis);
  const fert = (analysis && analysis.fertility) || {};
  return {
    depth_cm: num(fert.depthCm),
    root_reach_pct: num(fert.reachPct),
    p_method: fert.pMethod || null,
    micro_method: fert.microMethod || null,
    b_method: fert.bMethod || null,
    cic: num(analysis && analysis.cations && analysis.cations.cic),
    ratios: ratiosReadout(analysis),
    kg_ha: pack,
    note: pack.note
  };
}

module.exports = {
  FERT_KEYS,
  prepareSoilReport,
  kgHaPack,
  soilReadout,
  applyPlatformIdeals,
  idealFromCic,
  normalizePMethod,
  normalizeMicroMethod,
  normalizeBMethod,
  RATIO_IDEAL,
  ratiosReadout,
  cationPctReadout,
  ratioStatus
};
