'use strict';

/**
 * Solución nutritiva — Cálculo de fertilizantes.
 * Objetivo ppm desde hidroponia.stages.
 * Agua desde el análisis traído o de las casillas.
 * Requerimiento = objetivo − agua. La propuesta automática usa la lógica del botón.
 */

const write = require('./public-mcp-write');
const catalog = require('./public-mcp-fertirriego-catalog');
require('../../../assets/hydro-acid-legend.js');
const acidLegend = globalThis.NpHydroAcidLegend;

const NUTS = ['N_NH4', 'N_NO3', 'P', 'S', 'K', 'Ca', 'Mg', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'Cl'];
const EQ = { N_NO3: 14, N_NH4: 14, P: 31, K: 39.1, Ca: 20.04, Mg: 12.15, S: 16.03 };
const OXIDE = { P2O5_TO_P: 2.291, K2O_TO_K: 1.204, CaO_TO_Ca: 1.399, MgO_TO_Mg: 1.658 };

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round2(v) {
  return Math.round(num(v) * 100) / 100;
}

function hydroOf(data) {
  return data && data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {};
}

function activeStage(hydro) {
  const stages = Array.isArray(hydro.stages) ? hydro.stages : [];
  return stages.find((st) => st && hydro.activeStageId && st.id === hydro.activeStageId) || stages[0] || null;
}

function objectivePpm(stage) {
  const out = {};
  NUTS.forEach((k) => {
    out[k] = 0;
  });
  if (!stage) return out;
  const meq = stage.meq || {};
  const ppm = stage.ppm || {};
  ['N_NO3', 'N_NH4', 'P', 'K', 'Ca', 'Mg', 'S'].forEach((k) => {
    if (stage.ppm && stage.ppm[k] != null && stage.ppm[k] !== '' && Number.isFinite(Number(stage.ppm[k]))) {
      out[k] = round2(stage.ppm[k]);
    } else {
      out[k] = round2(num(meq[k]) * EQ[k]);
    }
  });
  ['Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'Cl'].forEach((k) => {
    out[k] = round2(ppm[k]);
  });
  return out;
}

function waterPpm(hydro) {
  const out = {};
  NUTS.forEach((k) => {
    out[k] = round2(hydro.water && hydro.water[k]);
  });
  return out;
}

function requirementOf(objective, water) {
  const out = {};
  NUTS.forEach((k) => {
    out[k] = round2(objective[k] - water[k]);
  });
  return out;
}

function analysesOf(data) {
  return Array.isArray(data && data.aguaAnalyses) ? data.aguaAnalyses : [];
}

function analysisLabel(analysis, index) {
  const title = analysis && analysis.title ? String(analysis.title).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  return 'Análisis de agua #' + (index + 1);
}

function findAnalysis(data, token) {
  const list = analysesOf(data);
  const wanted = fold(token);
  if (!wanted) return null;
  const hits = [];
  list.forEach((row, index) => {
    if (!row) return;
    if (fold(row.id) === wanted || fold(row.title) === wanted || fold(analysisLabel(row, index)) === wanted) hits.push(row);
  });
  if (hits.length === 1) return hits[0];
  const partial = list.filter((row, index) => row && (fold(row.title).indexOf(wanted) >= 0 || fold(analysisLabel(row, index)).indexOf(wanted) >= 0));
  if (partial.length === 1) return partial[0];
  return null;
}

function pasteAnalysesOf(data) {
  return Array.isArray(data && data.extractoPastaAnalyses) ? data.extractoPastaAnalyses : [];
}

function pasteLabel(analysis, index) {
  const title = analysis && analysis.title ? String(analysis.title).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  return 'Extracto de pasta #' + (index + 1);
}

function findPaste(data, token) {
  const list = pasteAnalysesOf(data);
  const wanted = fold(token);
  if (!wanted) return null;
  const hits = [];
  list.forEach((row, index) => {
    if (!row) return;
    if (fold(row.id) === wanted || fold(row.title) === wanted || fold(pasteLabel(row, index)) === wanted) hits.push(row);
  });
  if (hits.length === 1) return hits[0];
  const partial = list.filter((row, index) => row && (fold(row.title).indexOf(wanted) >= 0 || fold(pasteLabel(row, index)).indexOf(wanted) >= 0));
  if (partial.length === 1) return partial[0];
  return null;
}

function ppmFromPaste(analysis) {
  const cations = (analysis && analysis.cations) || {};
  const anions = (analysis && analysis.anions) || {};
  const micros = (analysis && analysis.micros) || {};
  return {
    N_NH4: round2(micros.n_nh4),
    N_NO3: round2(anions.no3_ppm),
    P: round2(anions.po4_ppm),
    S: round2(anions.so4_ppm),
    K: round2(cations.k_ppm),
    Ca: round2(cations.ca_ppm),
    Mg: round2(cations.mg_ppm),
    Fe: round2(micros.fe),
    Mn: round2(micros.mn),
    B: round2(micros.b),
    Zn: round2(micros.zn),
    Cu: round2(micros.cu),
    Mo: round2(micros.mo),
    Cl: round2(anions.cl_ppm)
  };
}

function pasteFactor(hydro) {
  const f = Number(hydro && hydro.pasteAdjustFactor);
  if (!Number.isFinite(f)) return 0.3;
  return Math.min(1, Math.max(0, f));
}

function pasteSuggestion(hydro, objective) {
  if (!hydro.pasteAnalysisId || !hydro.pastePpm) return null;
  const factor = pasteFactor(hydro);
  const cuts = {};
  const next = {};
  let any = false;
  NUTS.forEach((k) => {
    const excess = num(hydro.pastePpm[k]) - num(objective[k]);
    const cut = excess > 0.01 ? excess * factor : 0;
    cuts[k] = round2(cut);
    next[k] = cut > 0.01 ? round2(Math.max(0, num(objective[k]) - cut)) : round2(objective[k]);
    if (cut > 0.01) any = true;
  });
  return {
    factor: factor,
    any: any,
    applied: hydro.pasteSuggestionAppliedId && hydro.pasteSuggestionAppliedId === hydro.pasteAnalysisId,
    paste_ppm: hydro.pastePpm,
    difference_ppm: Object.fromEntries(NUTS.map((k) => [k, round2(num(hydro.pastePpm[k]) - num(objective[k]))])),
    cut_ppm: cuts,
    objective_after_ppm: next
  };
}

function applyPasteCut(stage, cuts) {
  const objective = objectivePpm(stage);
  const next = Object.assign({}, stage, {
    ppm: Object.assign({}, stage.ppm || {}, objective),
    meq: Object.assign({}, stage.meq || {})
  });
  NUTS.forEach((k) => {
    const cut = num(cuts[k]);
    if (cut > 0.01) next.ppm[k] = round2(Math.max(0, num(objective[k]) - cut));
  });
  ['N_NO3', 'N_NH4', 'P', 'K', 'Ca', 'Mg', 'S'].forEach((k) => {
    next.meq[k] = round2(num(next.ppm[k]) / EQ[k]);
    next.ppm[k] = round2(next.meq[k] * EQ[k]);
  });
  return next;
}

function ppmFromAnalysis(analysis) {
  const cations = (analysis && analysis.cations) || {};
  const anions = (analysis && analysis.anions) || {};
  const micros = (analysis && analysis.micros) || {};
  return {
    N_NH4: 0,
    N_NO3: round2(anions.no3_ppm),
    P: round2(anions.po4_ppm),
    S: round2(anions.so4_ppm),
    K: round2(cations.k_ppm),
    Ca: round2(cations.ca_ppm),
    Mg: round2(cations.mg_ppm),
    Fe: round2(micros.fe),
    Mn: round2(micros.mn),
    B: round2(micros.b),
    Zn: round2(micros.zn),
    Cu: round2(micros.cu),
    Mo: 0,
    Cl: round2(anions.cl_ppm)
  };
}

function elementalMaterial(row) {
  const pct = (val, div) => num(val) / (div || 1);
  const sulfur = num(row.S);
  const so4 = num(row.SO4);
  return {
    id: String(row.id || ''),
    name: String(row.name || row.id || ''),
    unit: String(row.id || '').indexOf('citrico') >= 0 ? 'kg' : row.unit || 'kg',
    density: num(row.density) || null,
    N_NH4: num(row.N_NH4),
    N_NO3: num(row.N_NO3),
    P: pct(row.P2O5, OXIDE.P2O5_TO_P) || num(row.P),
    K: pct(row.K2O, OXIDE.K2O_TO_K) || num(row.K),
    Ca: pct(row.CaO, OXIDE.CaO_TO_Ca) || num(row.Ca),
    Mg: pct(row.MgO, OXIDE.MgO_TO_Mg) || num(row.Mg),
    S: sulfur > 0 ? sulfur : so4 > 0 ? so4 / 3 : 0,
    Fe: num(row.Fe),
    Mn: num(row.Mn),
    B: num(row.B),
    Zn: num(row.Zn),
    Cu: num(row.Cu),
    Mo: num(row.Mo),
    Cl: num(row.Cl),
    priceUsdPerTonne: num(row.priceUsdPerTonne) || num(row.price_usd_t)
  };
}

function isAcid(id) {
  const s = String(id || '');
  return s.indexOf('acido_nitrico') >= 0 || s.indexOf('acido_fosforico') >= 0 || s.indexOf('acido_sulfurico') >= 0 || s.indexOf('acido_citrico') >= 0;
}

function isChelated(mat) {
  const s = fold((mat && mat.id) + ' ' + (mat && mat.name));
  return /edta|eddha|edha|dtpa|quelato|chelat/.test(s);
}

function acidDose(data, hydro) {
  const list = analysesOf(data);
  const id = hydro.waterAnalysisId ? String(hydro.waterAnalysisId) : '';
  const analysis = id ? list.find((row) => row && String(row.id) === id) : null;
  if (!analysis || !acidLegend || typeof acidLegend.calculate !== 'function') return null;
  const vol = Math.max(0, num(hydro.volumeWaterM3) || 100);
  const calc = acidLegend.calculate(analysis, vol);
  if (!calc || !(calc.mlPerM3 > 0)) return null;
  const citric = String(calc.acidId || '').indexOf('citrico') >= 0;
  return {
    acidId: calc.acidId,
    mlPerM3: round2(calc.mlPerM3),
    liters: round2(calc.totalLiters),
    massKg: round2(calc.totalKg),
    productAmount: citric ? round2(calc.totalKg) : round2(calc.totalLiters),
    citric: citric
  };
}

function rowComputed(row, materials, volume) {
  const mat = materials.find((m) => m.id === row.materialId) || null;
  const vol = Math.max(0, num(volume) || 100);
  let dose = 0;
  if (row.calcMode === 'product' && mat) {
    const amount = num(row.productTotalL);
    const unit = String(mat.unit || '').toUpperCase();
    const kgEq = unit === 'KG' ? amount : amount * (num(mat.density) || 1);
    dose = vol > 0 ? (kgEq * 1000) / vol : 0;
  } else if (mat) {
    const pct = num(mat[row.element]);
    dose = pct > 0 ? (num(row.targetPpm) * 100) / pct : 0;
  }
  const contributions = {};
  NUTS.forEach((k) => {
    contributions[k] = mat ? round2((dose * num(mat[k])) / 100) : 0;
  });
  return { dose: round2(dose), contributions: contributions, name: mat ? mat.name : row.materialId };
}

const TANKS = ['A', 'B', 'C', 'D', 'E'];

function productTotal(row, materials, volume) {
  const mat = materials.find((m) => m.id === row.materialId) || null;
  const computed = rowComputed(row, materials, volume);
  const kgEquivalent = (computed.dose * Math.max(0, num(volume) || 100)) / 1000;
  if (!mat) return { value: round2(kgEquivalent), unit: 'kg', kgEquivalent: round2(kgEquivalent) };
  const unit = String(mat.unit || '').toUpperCase();
  const density = num(mat.density);
  const citric = String(mat.id || '').indexOf('citrico') >= 0;
  if (row.calcMode === 'product' && num(row.productTotalL) > 0 && (isAcid(row.materialId) || (unit === 'L' && density > 0))) {
    if (citric || unit === 'KG') return { value: round2(row.productTotalL), unit: 'kg', kgEquivalent: round2(row.productTotalL) };
    return { value: round2(row.productTotalL), unit: 'L', kgEquivalent: round2(num(row.productTotalL) * (density || 1)) };
  }
  if (unit === 'L' && density > 0) return { value: round2(kgEquivalent / density), unit: 'L', kgEquivalent: round2(kgEquivalent) };
  return { value: round2(kgEquivalent), unit: 'kg', kgEquivalent: round2(kgEquivalent) };
}

function tankSummary(rows, materials, volume, tankL, rate) {
  const byTank = {};
  TANKS.forEach((tank) => {
    byTank[tank] = { tank: tank, total_kg: 0, total_l: 0, items: [] };
  });
  (rows || []).forEach((row) => {
    const total = productTotal(row, materials, volume);
    if (!(total.value > 0)) return;
    const tank = TANKS.indexOf(row.tank) >= 0 ? row.tank : 'A';
    const mat = materials.find((m) => m.id === row.materialId);
    if (total.unit === 'L') byTank[tank].total_l = round2(byTank[tank].total_l + total.value);
    else byTank[tank].total_kg = round2(byTank[tank].total_kg + total.value);
    byTank[tank].items.push({
      name: mat ? mat.name : row.materialId,
      value: total.value,
      unit: total.unit,
      kg_equivalent: total.kgEquivalent
    });
  });
  const concentrate = round2(Math.max(0, num(volume)) * Math.max(0, num(rate)));
  const fills = tankL > 0 ? Math.ceil(concentrate / tankL) : 0;
  return {
    concentrate_l: concentrate,
    fills: fills,
    tanks: TANKS.map((tank) => byTank[tank]).filter((block) => block.total_kg > 0 || block.total_l > 0).map((block) => {
      if (!(fills > 1)) return block;
      return Object.assign({}, block, {
        per_fill_kg: round2(block.total_kg / fills),
        per_fill_l: round2(block.total_l / fills),
        items: block.items.map((item) => Object.assign({}, item, { per_fill: round2(item.value / fills) }))
      });
    })
  };
}

function fertTotals(rows, materials, volume) {
  const totals = {};
  NUTS.forEach((k) => {
    totals[k] = 0;
  });
  (rows || []).forEach((row) => {
    const computed = rowComputed(row, materials, volume);
    NUTS.forEach((k) => {
      totals[k] = round2(totals[k] + computed.contributions[k]);
    });
  });
  return totals;
}

function buildProposal(data, hydro, materials) {
  const stage = activeStage(hydro);
  if (!stage) return { ok: false, error: 'Primero arma la solución nutritiva.' };
  const objective = objectivePpm(stage);
  const water = waterPpm(hydro);
  const required = {};
  NUTS.forEach((k) => {
    required[k] = Math.max(0, objective[k] - water[k]);
  });
  const byId = (id) => materials.find((m) => m && m.id === id);
  const rows = [];
  const addTarget = (materialId, element, targetPpm, tank, order) => {
    const mat = byId(materialId);
    const target = Math.max(0, num(targetPpm));
    if (!mat || !(num(mat[element]) > 0) || target <= 0.001) return null;
    const row = {
      id: 'fert_auto_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      materialId: materialId,
      element: element,
      targetPpm: round2(target),
      calcMode: 'ppm',
      productTotalL: 0,
      tank: tank || 'B',
      autoOrder: order || 50
    };
    rows.push(row);
    return row;
  };
  const totals = () => fertTotals(rows, materials, hydro.volumeWaterM3 || 100);
  const remaining = (n) => Math.max(0, (required[n] || 0) - (totals()[n] || 0));
  const ratio = (materialId, numerator, denominator) => {
    const mat = byId(materialId);
    const den = num(mat && mat[denominator]);
    return den > 0 ? num(mat[numerator]) / den : 0;
  };

  const dose = acidDose(data, hydro);
  if (dose && dose.productAmount > 0) {
    rows.push({
      id: 'fert_auto_acid_' + Date.now(),
      materialId: dose.acidId,
      element: String(dose.acidId).indexOf('nitrico') >= 0 ? 'N_NO3' : String(dose.acidId).indexOf('fosforico') >= 0 ? 'P' : String(dose.acidId).indexOf('citrico') >= 0 ? '' : 'S',
      targetPpm: 0,
      calcMode: 'product',
      productTotalL: dose.productAmount,
      tank: 'C',
      autoOrder: 1
    });
  }

  addTarget('nitrato_calcio_granular', 'Ca', remaining('Ca'), 'A', 10);
  const mapNh4Target = Math.min(remaining('N_NH4'), remaining('P') * ratio('map', 'N_NH4', 'P'));
  addTarget('map', 'N_NH4', mapNh4Target, 'B', 30);
  addTarget('mkp', 'P', remaining('P'), 'B', 31);
  const nksNTarget = Math.min(remaining('N_NO3'), remaining('K') * ratio('nks', 'N_NO3', 'K'));
  addTarget('nks', 'N_NO3', nksNTarget, 'B', 40);
  const mgFromNitrate = Math.min(remaining('Mg'), remaining('N_NO3') * ratio('nitrato_magnesio', 'Mg', 'N_NO3'));
  addTarget('nitrato_magnesio', 'Mg', mgFromNitrate, 'A', 20);
  addTarget('sop', 'K', remaining('K'), 'B', 41);
  const anNo3PerNh4 = ratio('sulfonit_33_00_00_2s', 'N_NO3', 'N_NH4');
  const anNo3Target = Math.min(remaining('N_NO3'), remaining('N_NH4') * anNo3PerNh4);
  addTarget('sulfonit_33_00_00_2s', 'N_NO3', anNo3Target, 'B', 42);
  addTarget('sulfato_amonio_soluble', 'N_NH4', remaining('N_NH4'), 'B', 50);
  const mgSulfateRow = addTarget('sulfato_magnesio', 'Mg', remaining('Mg'), 'B', 55);
  const sStillNeeded = remaining('S');
  if (sStillNeeded > 0.05) {
    if (mgSulfateRow) {
      const mat = byId('sulfato_magnesio');
      const sPct = num(mat && mat.S);
      const mgPct = num(mat && mat.Mg);
      if (sPct > 0 && mgPct > 0) mgSulfateRow.targetPpm = round2(num(mgSulfateRow.targetPpm) + sStillNeeded * (mgPct / sPct));
    } else {
      addTarget('sulfato_magnesio', 'S', sStillNeeded, 'B', 56);
    }
  }
  [
    ['fe_eddha', 'Fe'],
    ['quelato_mn', 'Mn'],
    ['acido_borico', 'B'],
    ['quelato_zn', 'Zn'],
    ['quelato_cu', 'Cu'],
    ['molibdato_sodio', 'Mo']
  ].forEach((pair, index) => {
    const mat = byId(pair[0]);
    const chelated = isChelated(mat || { id: pair[0] });
    addTarget(pair[0], pair[1], remaining(pair[1]), chelated ? 'A' : 'B', (chelated ? 15 : 60) + index);
  });
  rows.sort((a, b) => (a.autoOrder || 50) - (b.autoOrder || 50));
  return { ok: true, fertilizers: rows, acid: dose };
}

const MEQ_KEYS = ['N_NH4', 'N_NO3', 'P', 'S', 'K', 'Ca', 'Mg'];
const ANIONS = ['N_NO3', 'P', 'S'];
const CATIONS = ['K', 'Ca', 'Mg'];

function ppmToMeq(totals) {
  const meq = {};
  MEQ_KEYS.forEach((k) => {
    meq[k] = round2(num(totals[k]) / EQ[k]);
  });
  meq.Cl = round2(num(totals.Cl) / 35.45);
  return meq;
}

function pctMeq(meq) {
  const sumAn = ANIONS.reduce((acc, k) => acc + num(meq[k]), 0);
  const sumCat = CATIONS.reduce((acc, k) => acc + num(meq[k]), 0);
  const sumAll = sumCat + num(meq.N_NH4);
  const pct = {};
  MEQ_KEYS.forEach((k) => {
    if (ANIONS.indexOf(k) >= 0) pct[k] = sumAn > 0 ? round2((num(meq[k]) / sumAn) * 100) : 0;
    else if (CATIONS.indexOf(k) >= 0) pct[k] = sumCat > 0 ? round2((num(meq[k]) / sumCat) * 100) : 0;
    else pct[k] = sumAll > 0 ? round2((num(meq[k]) / sumAll) * 100) : 0;
  });
  return pct;
}

function nRelations(totals, water) {
  const fertNo3 = num(totals.N_NO3) / 14;
  const fertNh4 = num(totals.N_NH4) / 14;
  const fertCl = num(totals.Cl) / 35.45;
  const solNo3 = fertNo3 + num(water && water.N_NO3) / 14;
  const solNh4 = fertNh4 + num(water && water.N_NH4) / 14;
  const solCl = fertCl + num(water && water.Cl) / 35.45;
  const part = (no3, nh4, cl) => {
    const n = no3 + nh4;
    const nc = no3 + cl;
    return {
      n_no3_pct: n > 0 ? round2((no3 / n) * 100) : 0,
      n_nh4_pct: n > 0 ? round2((nh4 / n) * 100) : 0,
      no3_of_no3_cl_pct: nc > 0 ? round2((no3 / nc) * 100) : 0,
      cl_of_no3_cl_pct: nc > 0 ? round2((cl / nc) * 100) : 0
    };
  };
  return {
    fertilizers: part(fertNo3, fertNh4, fertCl),
    final_solution: part(solNo3, solNh4, solCl)
  };
}

function rowCost(row, materials, volume) {
  const mat = materials.find((m) => m.id === row.materialId);
  const price = num(mat && mat.priceUsdPerTonne);
  const kg = productTotal(row, materials, volume).kgEquivalent;
  if (!(price > 0) || !(kg > 0)) return 0;
  return round2((kg / 1000) * price);
}

function buildCalcView(data, projectName, materials) {
  const hydro = hydroOf(data);
  const stage = activeStage(hydro);
  if (!stage) return { ok: false, error: 'Todavía no hay solución nutritiva en este proyecto.' };
  const objective = objectivePpm(stage);
  const water = waterPpm(hydro);
  const requirement = requirementOf(objective, water);
  const volume = num(hydro.volumeWaterM3) || 100;
  const tankL = num(hydro.tankVolumeL) || 1000;
  const rate = num(hydro.injectionRateLperM3) || 10;
  const rows = Array.isArray(hydro.fertilizers) ? hydro.fertilizers : [];
  const totals = fertTotals(rows, materials, volume);
  const tanks = tankSummary(rows, materials, volume, tankL, rate);
  const remaining = {};
  const finalPpm = {};
  const difference = {};
  NUTS.forEach((k) => {
    remaining[k] = round2(requirement[k] - totals[k]);
    finalPpm[k] = round2(water[k] + totals[k]);
    difference[k] = round2(finalPpm[k] - objective[k]);
  });
  const dose = acidDose(data, hydro);
  const fertMeq = ppmToMeq(totals);
  const finalMeq = ppmToMeq(finalPpm);
  let batchCost = 0;
  return {
    ok: true,
    view: {
      kind: 'hydro_fertilizer_calc',
      project: projectName || '',
      solution: stage.name || 'Solución nutritiva',
      volume_m3: volume,
      tank_l: tankL,
      injection_l_m3: rate,
      injection_ratio: rate > 0 ? '1:' + (Number.isInteger(1000 / rate) ? String(1000 / rate) : (1000 / rate).toFixed(1)) : null,
      concentrate_l: tanks.concentrate_l,
      tank_fills: tanks.fills,
      tanks: tanks.tanks,
      water_analysis: hydro.waterAnalysisId || null,
      analyses: analysesOf(data).map((row, index) => ({ id: row.id || null, label: analysisLabel(row, index) })),
      objective_ppm: objective,
      water_ppm: water,
      requirement_ppm: requirement,
      fertilizers: rows.map((row, index) => {
        const computed = rowComputed(row, materials, volume);
        const total = productTotal(row, materials, volume);
        const cost = rowCost(row, materials, volume);
        batchCost = round2(batchCost + cost);
        return {
          numero: index + 1,
          name: computed.name,
          materialId: row.materialId || '',
          element: row.element || '',
          target_ppm: row.targetPpm == null ? null : round2(row.targetPpm),
          dose_g_m3: computed.dose,
          tank: row.tank || '',
          product: total.value,
          product_unit: total.unit,
          cost_usd: cost > 0 ? cost : null,
          acid: isAcid(row.materialId),
          calc_mode: row.calcMode || 'ppm',
          contributions_ppm: computed.contributions
        };
      }),
      totals_ppm: totals,
      totals_meq: fertMeq,
      pct_meq: pctMeq(fertMeq),
      final_ppm: finalPpm,
      final_meq: finalMeq,
      final_pct_meq: pctMeq(finalMeq),
      relations_meq: nRelations(totals, water),
      difference_ppm: difference,
      paste: pasteSuggestion(hydro, objective),
      paste_analyses: pasteAnalysesOf(data).map((row, index) => ({ id: row.id || null, label: pasteLabel(row, index) })),
      paste_analysis: hydro.pasteAnalysisId || null,
      remaining_ppm: remaining,
      batch_cost_usd: batchCost > 0 ? batchCost : null,
      acid: dose,
      note: 'Cálculo de fertilizantes. La tabla trae la dosis y las ppm de cada elemento. Abajo va el aporte total en ppm y en meq/L, el costo si hay precio, y la dosis por tanque. La solución final suma fertilizantes y agua. La diferencia es solución final − objetivo: positivo se pasó, negativo faltó. Las relaciones en meq se leen primero solo con fertilizantes y después con el agua.'
    }
  };
}

function applyCalcEdit(data, params, materials) {
  const p = params || {};
  const keys = ['traer_analisis', 'agua', 'volumen_m3', 'tanque_l', 'inyeccion_l_m3', 'propuesta_automatica', 'agregar_fertilizante', 'quitar_fertilizante', 'fila', 'traer_pasta', 'fraccion_exceso', 'aplicar_pasta', 'permitir_pasta_otra_vez'].filter((key) => p[key] != null && p[key] !== '');
  if (!keys.length) return { ok: false, error: 'Di qué se cambia: traer análisis, agua, volumen, tanque, inyección, propuesta automática, fertilizante, pasta, fracción o aplicar la sugerencia.' };
  if (keys.length > 1) return { ok: false, error: 'Haz un cambio a la vez.' };
  const hydro = Object.assign({}, hydroOf(data));
  hydro.water = Object.assign({}, hydro.water || {});
  hydro.fertilizers = Array.isArray(hydro.fertilizers) ? hydro.fertilizers.slice() : [];
  hydro.volumeWaterM3 = num(hydro.volumeWaterM3) || 100;
  hydro.tankVolumeL = num(hydro.tankVolumeL) || 1000;
  hydro.injectionRateLperM3 = num(hydro.injectionRateLperM3) || 10;
  hydro.pasteAdjustFactor = pasteFactor(hydro);
  let stages = null;
  if (p.traer_analisis != null) {
    const analysis = findAnalysis(data, p.traer_analisis);
    if (!analysis) return { ok: false, error: 'Ese análisis de agua no está en el proyecto. Di el título.' };
    hydro.water = ppmFromAnalysis(analysis);
    hydro.waterAnalysisId = analysis.id || null;
  } else if (p.agua != null) {
    if (typeof p.agua !== 'object') return { ok: false, error: 'El agua va en ppm, una casilla por ion.' };
    NUTS.forEach((k) => {
      if (p.agua[k] == null || p.agua[k] === '') return;
      const value = Number(p.agua[k]);
      if (!Number.isFinite(value) || value < 0) return;
      hydro.water[k] = round2(value);
    });
  } else if (p.volumen_m3 != null) {
    const vol = Number(p.volumen_m3);
    if (!Number.isFinite(vol) || vol <= 0) return { ok: false, error: 'El volumen de agua va en m³, mayor que 0.' };
    const previousDose = acidDose(data, hydro);
    hydro.volumeWaterM3 = vol;
    const nextDose = acidDose(data, hydro);
    if (previousDose && nextDose) {
      hydro.fertilizers = hydro.fertilizers.map((row) => {
        if (!isAcid(row.materialId) || row.calcMode !== 'product') return row;
        if (Math.abs(num(row.productTotalL) - previousDose.productAmount) > 0.05) return row;
        return Object.assign({}, row, { productTotalL: nextDose.productAmount, materialId: nextDose.acidId || row.materialId });
      });
    }
  } else if (p.tanque_l != null) {
    const tank = Number(p.tanque_l);
    if (!Number.isFinite(tank) || tank <= 0) return { ok: false, error: 'El volumen del tanque va en litros, mayor que 0.' };
    hydro.tankVolumeL = tank;
  } else if (p.inyeccion_l_m3 != null) {
    const rate = Number(p.inyeccion_l_m3);
    if (!Number.isFinite(rate) || rate <= 0) return { ok: false, error: 'La tasa de inyección va en L/m³, mayor que 0.' };
    hydro.injectionRateLperM3 = rate;
  } else if (p.propuesta_automatica) {
    const built = buildProposal(data, hydro, materials);
    if (!built.ok) return built;
    hydro.fertilizers = built.fertilizers;
  } else if (p.agregar_fertilizante != null) {
    const spec = typeof p.agregar_fertilizante === 'object' ? p.agregar_fertilizante : { fertilizante: p.agregar_fertilizante };
    const found = catalog.resolveMaterial(spec.fertilizante || spec.nombre, materials.map((m) => ({ id: m.id, name: m.name })));
    if (!found) return { ok: false, error: 'Ese fertilizante no está en el catálogo soluble. Lístalo antes. Si es nuevo, primero se da de alta.' };
    const mat = materials.find((m) => m.id === found.id);
    const element = String(spec.elemento || spec.element || '').trim() || 'K';
    if (!mat || !(num(mat[element]) > 0)) return { ok: false, error: 'Di el elemento que ese fertilizante sí aporta.' };
    hydro.fertilizers.push({
      id: 'fert_' + Date.now(),
      materialId: mat.id,
      element: element,
      targetPpm: round2(spec.ppm != null ? spec.ppm : spec.targetPpm),
      calcMode: 'ppm',
      productTotalL: 0,
      tank: spec.tanque || spec.tank || 'A'
    });
  } else if (p.quitar_fertilizante != null) {
    const token = String(p.quitar_fertilizante);
    const asNum = Number(token);
    let index = -1;
    if (Number.isFinite(asNum) && token.trim() === String(Math.round(asNum))) index = Math.round(asNum) - 1;
    else {
      index = hydro.fertilizers.findIndex((row) => {
        const mat = materials.find((m) => m.id === row.materialId);
        return mat && (fold(mat.name) === fold(token) || fold(mat.id) === fold(token));
      });
    }
    if (index < 0 || index >= hydro.fertilizers.length) return { ok: false, error: 'Esa fila de fertilizante no está.' };
    if (isAcid(hydro.fertilizers[index].materialId)) return { ok: false, error: 'El ácido sale del análisis de agua. No se quita desde aquí.' };
    hydro.fertilizers.splice(index, 1);
  } else if (p.fila != null) {
    const index = Math.round(Number(p.fila)) - 1;
    if (index < 0 || index >= hydro.fertilizers.length) return { ok: false, error: 'Esa fila no está.' };
    const row = Object.assign({}, hydro.fertilizers[index]);
    const wantsTank = p.tanque != null && p.tanque !== '';
    const wantsPpm = p.ppm != null && p.ppm !== '';
    const wantsLiters = p.litros != null && p.litros !== '';
    const wantsKg = p.kg != null && p.kg !== '';
    const edits = [wantsTank, wantsPpm, wantsLiters || wantsKg].filter(Boolean).length;
    if (edits !== 1) return { ok: false, error: 'En la fila cambia una cosa: ppm de un nutriente, el tanque, o los litros o kg del ácido.' };
    if (wantsTank) {
      const tank = String(p.tanque).trim().toUpperCase();
      if (TANKS.indexOf(tank) < 0) return { ok: false, error: 'El tanque es A, B, C, D o E.' };
      row.tank = tank;
    } else if (wantsLiters || wantsKg) {
      if (!isAcid(row.materialId)) return { ok: false, error: 'Los litros o kg a mano son de la fila de ácido o de un líquido. En un sólido se edita la ppm del nutriente.' };
      const mat = materials.find((m) => m.id === row.materialId);
      const citric = String(row.materialId || '').indexOf('citrico') >= 0 || String((mat && mat.unit) || '').toUpperCase() === 'KG';
      const amount = Number(citric ? (p.kg != null ? p.kg : p.litros) : (p.litros != null ? p.litros : p.kg));
      if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: citric ? 'El cítrico va en kg.' : 'El ácido líquido va en litros.' };
      if (citric && p.litros != null && p.kg == null) return { ok: false, error: 'El ácido cítrico va en kg, no en litros.' };
      if (!citric && p.kg != null && p.litros == null) return { ok: false, error: 'Ese ácido va en litros.' };
      row.calcMode = 'product';
      row.productTotalL = round2(amount);
      row.targetPpm = 0;
    } else {
      const element = String(p.elemento || p.element || row.element || '').trim();
      if (!element || NUTS.indexOf(element) < 0) return { ok: false, error: 'Di el nutriente de esa celda.' };
      const mat = materials.find((m) => m.id === row.materialId);
      if (!isAcid(row.materialId) && (!mat || !(num(mat[element]) > 0))) return { ok: false, error: 'Ese fertilizante no aporta ese nutriente.' };
      if (isAcid(row.materialId) && !(num(mat && mat[element]) > 0) && String(row.materialId).indexOf('citrico') < 0) {
        return { ok: false, error: 'Ese ácido no aporta ese nutriente. La dosis ideal va en litros o kg.' };
      }
      if (isAcid(row.materialId) && String(row.materialId).indexOf('citrico') >= 0) {
        return { ok: false, error: 'El cítrico no aporta nutriente. Su dosis va en kg.' };
      }
      const ppm = Number(p.ppm);
      if (!Number.isFinite(ppm) || ppm < 0) return { ok: false, error: 'Los ppm de esa celda van en 0 o más.' };
      row.element = element;
      row.targetPpm = round2(ppm);
      row.calcMode = 'ppm';
      if (isAcid(row.materialId)) {
        const total = productTotal(row, materials, hydro.volumeWaterM3);
        row.productTotalL = total.value;
      }
    }
    hydro.fertilizers[index] = row;
  } else if (p.traer_pasta != null) {
    const analysis = findPaste(data, p.traer_pasta);
    if (!analysis) return { ok: false, error: 'Ese extracto de pasta no está en el proyecto. Di el título.' };
    const newId = analysis.id || analysis.title || 'pasta';
    if (hydro.pasteAnalysisId !== newId) hydro.pasteSuggestionAppliedId = null;
    hydro.pasteAnalysisId = newId;
    hydro.pastePpm = ppmFromPaste(analysis);
  } else if (p.fraccion_exceso != null) {
    let factor = Number(p.fraccion_exceso);
    if (!Number.isFinite(factor) || factor < 0) return { ok: false, error: 'La fracción del exceso va de 0 a 1, o en 25, 30 o 50.' };
    if (factor > 1) factor = factor / 100;
    if (factor > 1) return { ok: false, error: 'La fracción del exceso va de 0 a 1, o en 25, 30 o 50.' };
    hydro.pasteAdjustFactor = factor;
  } else if (p.aplicar_pasta) {
    const stage = activeStage(hydro);
    if (!stage) return { ok: false, error: 'Primero arma la solución nutritiva.' };
    if (!hydro.pasteAnalysisId || !hydro.pastePpm) return { ok: false, error: 'Primero trae un extracto de pasta.' };
    if (hydro.pasteSuggestionAppliedId && hydro.pasteSuggestionAppliedId === hydro.pasteAnalysisId) {
      return { ok: false, error: 'Esa sugerencia ya se aplicó. Usa permitir_pasta_otra_vez si hay que bajar el objetivo otra vez.' };
    }
    const pack = pasteSuggestion(hydro, objectivePpm(stage));
    if (!pack || !pack.any) return { ok: false, error: 'La pasta no pasa el objetivo. No hay nada que bajar con esa fracción.' };
    const updated = applyPasteCut(stage, pack.cut_ppm);
    const stageList = Array.isArray(hydro.stages) ? hydro.stages : [];
    const stageIndex = stageList.indexOf(stage);
    stages = stageList.map((row, i) => (i === stageIndex ? updated : row));
    hydro.pasteSuggestionAppliedId = hydro.pasteAnalysisId;
  } else if (p.permitir_pasta_otra_vez) {
    if (!hydro.pasteAnalysisId) return { ok: false, error: 'Primero trae un extracto de pasta.' };
    hydro.pasteSuggestionAppliedId = null;
  }
  hydro.lastUpdated = new Date().toISOString();
  return { ok: true, hydro: hydro, stages: stages };
}

async function loadMaterials(supabase, userId, data) {
  const loaded = await catalog.loadProfileCatalog(supabase, userId);
  if (!loaded.ok) return loaded;
  const merged = catalog.mergeCatalog(loaded.fertiBlob, loaded.hydroBlob, catalog.projectCustomItems(data));
  const raw = catalog.materialsForGenerator(merged.items, loaded.fertiBlob, loaded.hydroBlob);
  const priceById = {};
  merged.items.forEach((item) => {
    if (item && item.id) priceById[item.id] = num(item.price_usd_t);
  });
  return {
    ok: true,
    materials: raw.map((row) => {
      const mat = elementalMaterial(row);
      mat.priceUsdPerTonne = priceById[row.id] || mat.priceUsdPerTonne || 0;
      return mat;
    })
  };
}

async function saveHydro(loaded, gate, hydro, expected, stages) {
  const data = Object.assign({}, loaded.row.data || {});
  const prev = hydroOf(data);
  data.hidroponia = Object.assign({}, prev, hydro, {
    stages: Array.isArray(stages) ? stages : prev.stages,
    cycleProgram: prev.cycleProgram,
    activeStageId: prev.activeStageId
  });
  return write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    expected
  );
}

async function updateMyHydroFertilizerCalc(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const mats = await loadMaterials(loaded.supabase, gate.userId, loaded.row.data || {});
  if (!mats.ok) return mats;
  const edited = applyCalcEdit(loaded.row.data || {}, p, mats.materials);
  if (!edited.ok) return edited;
  const saved = await saveHydro(loaded, gate, edited.hydro, p.expected_updated_at, edited.stages);
  if (!saved.ok) return saved;
  const again = await loadMaterials(saved.supabase || loaded.supabase, gate.userId, saved.row.data || {});
  const view = buildCalcView(saved.row.data || {}, saved.row.name || saved.row.title, again.ok ? again.materials : mats.materials);
  return {
    ok: true,
    message: 'Quedó el cálculo de fertilizantes en «' + (saved.row.name || saved.row.title) + '».',
    view: view.ok ? view.view : null,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_FERTILIZER_VIEW_URI
  };
}

async function showMyHydroFertilizerCalc(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const mats = await loadMaterials(loaded.supabase, gate.userId, loaded.row.data || {});
  if (!mats.ok) return mats;
  const built = buildCalcView(loaded.row.data || {}, loaded.row.name || loaded.row.title, mats.materials);
  if (!built.ok) return built;
  return {
    ok: true,
    message: 'Cálculo de fertilizantes de ' + (built.view.project || 'este proyecto') + '.',
    view: built.view,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_FERTILIZER_VIEW_URI
  };
}

module.exports = {
  objectivePpm,
  requirementOf,
  ppmFromAnalysis,
  ppmFromPaste,
  pasteSuggestion,
  buildProposal,
  buildCalcView,
  applyCalcEdit,
  updateMyHydroFertilizerCalc,
  showMyHydroFertilizerCalc
};
