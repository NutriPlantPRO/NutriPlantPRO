'use strict';

/**
 * Balance de Bases del dashboard.
 * Misma lógica que dashboard.js: CIC = suma de cationes, ajuste ideal
 * K 5 % / Ca 70 % / Mg 13 %, H Na Al a 0, y Calcular Enmienda.
 */

const { createClient } = require('@supabase/supabase-js');
const write = require('./public-mcp-write');

const FACTORY = [
  { id: 'gypsum', name: 'Yeso Agrícola', formula: 'CaSO₄·2H₂O', molecularWeight: 172.2, ca: 23.3, mg: 0, k: 0, so4: 55.8, co3: 0, h2o: 20.9, si: 0, type: 'sulfate' },
  { id: 'lime', name: 'Cal Agrícola', formula: 'CaCO₃', molecularWeight: 100, ca: 40, mg: 0, k: 0, so4: 0, co3: 60, h2o: 0, si: 0, type: 'carbonate' },
  { id: 'dolomite', name: 'Cal Dolomítica', formula: 'CaCO₃ + MgCO₃', molecularWeight: 184, ca: 21.7, mg: 13.2, k: 0, so4: 0, co3: 65.2, h2o: 0, si: 0, type: 'carbonate' },
  { id: 'mgso4-mono', name: 'Sulfato de Magnesio Monohidrato', formula: 'MgSO₄·H₂O', molecularWeight: 138, ca: 0, mg: 17, k: 0, so4: 69, co3: 0, h2o: 14, si: 0, type: 'sulfate' },
  { id: 'sop-granular', name: 'Sulfato de Potasio Granular', formula: 'K₂SO₄', molecularWeight: 174, ca: 0, mg: 0, k: 41.5, so4: 54.1, co3: 0, h2o: 0, si: 0, type: 'sulfate' }
];

const EQ = { k: 39.1, ca: 20.04, mg: 12.15, h: 1.008, na: 23, al: 8.99 };
const CATIONS = ['k', 'ca', 'mg', 'h', 'na', 'al'];

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function pctOf(part, cic) {
  if (!(cic > 0)) return null;
  return round2((part / cic) * 100);
}

function idealAdjustments(initial) {
  const cic = CATIONS.reduce((sum, key) => sum + (Number(initial[key]) || 0), 0);
  if (!(cic > 0)) {
    return { k: 0, ca: 0, mg: 0, h: 0, na: 0, al: 0, cic: 0 };
  }
  return {
    cic: round2(cic),
    k: round2(cic * 0.05 - (Number(initial.k) || 0)),
    ca: round2(cic * 0.7 - (Number(initial.ca) || 0)),
    mg: round2(cic * 0.13 - (Number(initial.mg) || 0)),
    h: round2(0 - (Number(initial.h) || 0)),
    na: round2(0 - (Number(initial.na) || 0)),
    al: round2(0 - (Number(initial.al) || 0))
  };
}

function meqToKgHa(meq, eqWeight, depthCm, density) {
  return meq * eqWeight * 10 * (100 * 100 * (depthCm / 100) * density) / 1000;
}

function kgHaToMeq(kgHa, eqWeight, depthCm, density) {
  const one = meqToKgHa(1, eqWeight, depthCm, density);
  return one ? kgHa / one : 0;
}

function comp(amendment, key, fallback) {
  const fromComp = amendment && amendment.composition ? num(amendment.composition[key]) : null;
  if (fromComp != null) return fromComp;
  const direct = amendment ? num(amendment[key]) : null;
  if (direct != null) return direct;
  return fallback || 0;
}

function mostLimiting(needs) {
  const rows = [];
  if (needs.k > 0) rows.push({ elemento: 'K', meq: needs.k });
  if (needs.ca > 0) rows.push({ elemento: 'Ca', meq: needs.ca });
  if (needs.mg > 0) rows.push({ elemento: 'Mg', meq: needs.mg });
  if (!rows.length) return null;
  return rows.reduce((max, row) => (row.meq > max.meq ? row : max));
}

function calcularEstrategia(selected, needs, depthCm, density) {
  const estrategia = [];
  let caRestante = needs.ca;
  let mgRestante = needs.mg;
  let kRestante = needs.k;
  const so4Necesario = needs.so4;

  const multi = selected.filter((a) => {
    const count = (comp(a, 'k') > 0 ? 1 : 0) + (comp(a, 'ca') > 0 ? 1 : 0) + (comp(a, 'mg') > 0 ? 1 : 0);
    return count >= 2;
  });
  if (multi.length && (kRestante > 0 || caRestante > 0 || mgRestante > 0)) {
    const amendment = multi[0];
    const limit = mostLimiting({ k: kRestante, ca: caRestante, mg: mgRestante });
    const kPercent = comp(amendment, 'k');
    const caPercent = comp(amendment, 'ca');
    const mgPercent = comp(amendment, 'mg');
    let kAmount = 0;
    let caAmount = 0;
    let mgAmount = 0;
    if (kRestante > 0 && kPercent > 0) kAmount = meqToKgHa(kRestante, EQ.k, depthCm, density) / (kPercent / 100);
    if (caRestante > 0 && caPercent > 0) caAmount = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
    if (mgRestante > 0 && mgPercent > 0) mgAmount = meqToKgHa(mgRestante, EQ.mg, depthCm, density) / (mgPercent / 100);
    let dosis = 0;
    if (limit && limit.elemento === 'K') dosis = kAmount;
    else if (limit && limit.elemento === 'Ca') dosis = caAmount;
    else if (limit && limit.elemento === 'Mg') dosis = mgAmount;
    estrategia.push({
      tipo: amendment.id,
      dosis: dosis,
      razon: 'Enmienda multi-elemento - Elemento limitante: ' + (limit ? limit.elemento : ''),
      elementoLimitante: limit
    });
    if (kPercent > 0) kRestante = Math.max(0, kRestante - kgHaToMeq(dosis * (kPercent / 100), EQ.k, depthCm, density));
    if (caPercent > 0) caRestante = Math.max(0, caRestante - kgHaToMeq(dosis * (caPercent / 100), EQ.ca, depthCm, density));
    if (mgPercent > 0) mgRestante = Math.max(0, mgRestante - kgHaToMeq(dosis * (mgPercent / 100), EQ.mg, depthCm, density));
  }

  const dolomite = selected.find((a) => a.id === 'dolomite');
  if (dolomite && caRestante > 0 && mgRestante > 0) {
    const limit = mostLimiting({ k: kRestante, ca: caRestante, mg: mgRestante });
    const caPercent = comp(dolomite, 'ca', 21.7) || 21.7;
    const mgPercent = comp(dolomite, 'mg', 13.2) || 13.2;
    const caAmount = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
    const mgAmount = meqToKgHa(mgRestante, EQ.mg, depthCm, density) / (mgPercent / 100);
    let kAmount = 0;
    const kPercent = comp(dolomite, 'k');
    if (kRestante > 0 && kPercent > 0) kAmount = meqToKgHa(kRestante, EQ.k, depthCm, density) / (kPercent / 100);
    let dosis = 0;
    if (limit && limit.elemento === 'Ca') dosis = caAmount;
    else if (limit && limit.elemento === 'Mg') dosis = mgAmount;
    else if (limit && limit.elemento === 'K') dosis = kAmount;
    const warn = needs.pH >= 7;
    estrategia.push({
      tipo: 'dolomite',
      dosis: dosis,
      razon: warn
        ? 'pH ' + needs.pH + ': Cal Dolomítica no recomendada'
        : 'Elemento limitante: ' + (limit ? limit.elemento : ''),
      elementoLimitante: limit,
      advertencia: warn
    });
    caRestante = Math.max(0, caRestante - kgHaToMeq(dosis * (caPercent / 100), EQ.ca, depthCm, density));
    mgRestante = Math.max(0, mgRestante - kgHaToMeq(dosis * (mgPercent / 100), EQ.mg, depthCm, density));
  }

  const gypsum = selected.find((a) => a.id === 'gypsum');
  const lime = selected.find((a) => a.id === 'lime');
  if (caRestante > 0) {
    if (gypsum) {
      const caPercent = comp(gypsum, 'ca', 23.3) || 23.3;
      const dosis = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
      estrategia.push({ tipo: 'gypsum', dosis: dosis, razon: 'Yeso para Ca (' + caPercent + '% Ca)' });
      caRestante = 0;
    } else if (lime && needs.pH < 7) {
      const caPercent = comp(lime, 'ca', 40) || 40;
      const dosis = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
      estrategia.push({ tipo: 'lime', dosis: dosis, razon: 'Cal Agrícola para Ca y elevar pH' });
      caRestante = 0;
    } else if (lime && needs.pH >= 7) {
      const caPercent = comp(lime, 'ca', 40) || 40;
      const dosis = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
      estrategia.push({
        tipo: 'lime',
        dosis: dosis,
        razon: 'pH ' + needs.pH + ': Cal Agrícola no recomendada',
        advertencia: true
      });
    }
    if (caRestante > 0) {
      selected
        .filter((a) => a.id !== 'gypsum' && a.id !== 'lime' && a.id !== 'dolomite' && comp(a, 'ca') > 0 && !estrategia.some((e) => e.tipo === a.id))
        .forEach((a) => {
          const caPercent = comp(a, 'ca');
          if (!(caPercent > 0) || !(caRestante > 0)) return;
          const dosis = meqToKgHa(caRestante, EQ.ca, depthCm, density) / (caPercent / 100);
          estrategia.push({ tipo: a.id, dosis: dosis, razon: 'Calcio adicional requerido (' + caPercent + '% Ca)' });
          caRestante = 0;
        });
    }
  }

  const mgso4 = selected.find((a) => a.id === 'mgso4-mono');
  if (mgRestante > 0 && mgso4) {
    const mgPercent = comp(mgso4, 'mg', 17) || 17;
    const dosis = meqToKgHa(mgRestante, EQ.mg, depthCm, density) / (mgPercent / 100);
    estrategia.push({ tipo: 'mgso4-mono', dosis: dosis, razon: 'Magnesio adicional requerido (' + mgPercent + '% Mg)' });
    mgRestante = 0;
  }
  if (mgRestante > 0) {
    selected
      .filter((a) => a.id !== 'mgso4-mono' && a.id !== 'dolomite' && comp(a, 'mg') > 0 && !estrategia.some((e) => e.tipo === a.id))
      .forEach((a) => {
        const mgPercent = comp(a, 'mg');
        if (!(mgPercent > 0) || !(mgRestante > 0)) return;
        const dosis = meqToKgHa(mgRestante, EQ.mg, depthCm, density) / (mgPercent / 100);
        estrategia.push({ tipo: a.id, dosis: dosis, razon: 'Magnesio adicional requerido (' + mgPercent + '% Mg)' });
        mgRestante = 0;
      });
  }

  const sop = selected.find((a) => a.id === 'sop-granular');
  if (kRestante > 0 && sop) {
    const kPercent = comp(sop, 'k', 41.5) || 41.5;
    const dosis = meqToKgHa(kRestante, EQ.k, depthCm, density) / (kPercent / 100);
    estrategia.push({ tipo: 'sop-granular', dosis: dosis, razon: 'Potasio requerido (' + kPercent + '% K)' });
    kRestante = 0;
  }
  if (kRestante > 0) {
    selected
      .filter((a) => a.id !== 'sop-granular' && comp(a, 'k') > 0 && !estrategia.some((e) => e.tipo === a.id))
      .forEach((a) => {
        const kPercent = comp(a, 'k');
        if (!(kPercent > 0) || !(kRestante > 0)) return;
        const dosis = meqToKgHa(kRestante, EQ.k, depthCm, density) / (kPercent / 100);
        estrategia.push({ tipo: a.id, dosis: dosis, razon: 'Potasio adicional requerido (' + kPercent + '% K)' });
        kRestante = 0;
      });
  }

  const so4Ya = estrategia.reduce((total, row) => {
    const amendment = selected.find((a) => a.id === row.tipo);
    if (!amendment) return total;
    const so4Percent =
      comp(amendment, 'so4') ||
      (row.tipo === 'gypsum' ? 55.8 : row.tipo === 'sop-granular' ? 54.1 : row.tipo === 'mgso4-mono' ? 69 : 0);
    return total + row.dosis * (so4Percent / 100);
  }, 0);
  const so4Restante = Math.max(0, so4Necesario - so4Ya);
  if (so4Restante > 0 && gypsum) {
    const so4Percent = comp(gypsum, 'so4', 55.8) || 55.8;
    estrategia.push({
      tipo: 'gypsum',
      dosis: so4Restante / (so4Percent / 100),
      razon: 'SO₄ adicional para desplazar Na⁺'
    });
  }
  return estrategia;
}

function calculateDoses(input) {
  const depthCm = input.depthCm;
  const density = input.density;
  const adj = input.adjustments;
  const selected = input.selected;
  const neededKg = {
    ca: Math.max(0, meqToKgHa(adj.ca, EQ.ca, depthCm, density)),
    mg: Math.max(0, meqToKgHa(adj.mg, EQ.mg, depthCm, density)),
    k: Math.max(0, meqToKgHa(adj.k, EQ.k, depthCm, density))
  };
  const strategy = calcularEstrategia(
    selected,
    {
      ca: adj.ca > 0 ? adj.ca : 0,
      mg: adj.mg > 0 ? adj.mg : 0,
      k: adj.k > 0 ? adj.k : 0,
      so4: adj.na < 0 ? Math.abs(adj.na) : 0,
      pH: input.ph
    },
    depthCm,
    density
  ).filter((row) => row.dosis >= 100);

  const details = [];
  let totalCa = 0;
  let totalMg = 0;
  let totalK = 0;
  let totalSi = 0;
  strategy.forEach((row) => {
    const amendment = selected.find((a) => a.id === row.tipo);
    if (!amendment || !(row.dosis > 0)) return;
    const ca = row.dosis * (comp(amendment, 'ca') / 100);
    const mg = row.dosis * (comp(amendment, 'mg', amendment.id === 'dolomite' ? 13.2 : amendment.id === 'mgso4-mono' ? 17 : 0) / 100);
    const k = row.dosis * (comp(amendment, 'k', amendment.id === 'sop-granular' ? 41.5 : 0) / 100);
    const so4 = row.dosis * (comp(amendment, 'so4', amendment.id === 'gypsum' ? 55.8 : amendment.id === 'sop-granular' ? 54.1 : amendment.id === 'mgso4-mono' ? 69 : 0) / 100);
    const si = row.dosis * (comp(amendment, 'si') / 100);
    const over = [];
    if (neededKg.ca > 0 && ca > neededKg.ca * 1.01) over.push('Ca');
    if (neededKg.mg > 0 && mg > neededKg.mg * 1.01) over.push('Mg');
    if (neededKg.k > 0 && k > neededKg.k * 1.01) over.push('K');
    totalCa += ca;
    totalMg += mg;
    totalK += k;
    totalSi += si;
    details.push({
      id: amendment.id,
      name: amendment.name,
      amount: row.dosis,
      ca: ca,
      mg: mg,
      k: k,
      so4: so4,
      si: si,
      naRemoval: 0,
      razon: row.razon,
      elementoLimitante: row.elementoLimitante || null,
      advertencia: !!(row.advertencia || over.length),
      advertenciaMensaje: row.advertencia ? 'pH alto: cal no recomendada' : over.length ? 'Excede objetivo de ' + over.join(', ') : ''
    });
  });
  return {
    details: details,
    totals: { totalCa: totalCa, totalMg: totalMg, totalK: totalK, totalSi: totalSi, totalNaRemoval: 0 }
  };
}

function catalogOf(custom) {
  const list = FACTORY.map((row) => Object.assign({}, row));
  (Array.isArray(custom) ? custom : []).forEach((row) => {
    if (!row || !row.id) return;
    list.push(Object.assign({}, row, { type: 'custom' }));
  });
  return list;
}

function resolveAmendment(catalog, token) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  const byId = catalog.find((row) => row.id === raw);
  if (byId) return byId;
  const key = fold(raw);
  return (
    catalog.find((row) => fold(row.name) === key) ||
    catalog.find((row) => fold(row.name).indexOf(key) >= 0 || key.indexOf(fold(row.name)) >= 0) ||
    null
  );
}

function readInitial(data) {
  const sa = data && data.soilAnalysis && typeof data.soilAnalysis === 'object' ? data.soilAnalysis : {};
  const initial = sa.initial && typeof sa.initial === 'object' ? sa.initial : {};
  const props = sa.properties && typeof sa.properties === 'object' ? sa.properties : {};
  const adj = sa.adjustments && typeof sa.adjustments === 'object' ? sa.adjustments : {};
  const cations = {};
  CATIONS.forEach((key) => {
    cations[key] = num(initial[key]) || 0;
  });
  return {
    initial: cations,
    density: num(props.density) > 0 ? num(props.density) : 1.1,
    depth: num(props.depth) > 0 ? num(props.depth) : 30,
    ph: num(props.ph),
    adjustments: {
      k: num(adj.k) || 0,
      ca: num(adj.ca) || 0,
      mg: num(adj.mg) || 0,
      h: num(adj.h) || 0,
      na: num(adj.na) || 0,
      al: num(adj.al) || 0
    }
  };
}

function phLabel(ph) {
  if (ph == null) return 'Ingrese pH';
  if (ph < 6.5) return 'Ácido';
  if (ph <= 7.3) return 'Neutro';
  return 'Alcalino';
}

function buildView(data, projectName, custom) {
  const state = readInitial(data);
  const cic = CATIONS.reduce((sum, key) => sum + state.initial[key], 0);
  const am = data && data.amendments && typeof data.amendments === 'object' ? data.amendments : {};
  const catalog = catalogOf(custom);
  const selectedIds = Array.isArray(am.selected) ? am.selected : [];
  const reach = num(am.soilReachPercent);
  const reachPct = reach != null && reach >= 10 && reach <= 100 ? reach : 100;
  const results = am.results && typeof am.results === 'object' ? am.results : {};
  const raw = Array.isArray(results.rawDetails) ? results.rawDetails : [];
  const factor = reachPct / 100;
  const doses = raw.map((row) => ({
    id: row.id,
    name: row.name,
    amount_kg_ha: round2((Number(row.amount) || 0) * factor),
    k_kg_ha: round2((Number(row.k) || 0) * factor),
    ca_kg_ha: round2((Number(row.ca) || 0) * factor),
    mg_kg_ha: round2((Number(row.mg) || 0) * factor),
    so4_kg_ha: round2((Number(row.so4) || 0) * factor),
    si_kg_ha: round2((Number(row.si) || 0) * factor),
    warning: !!row.advertencia,
    warning_message: row.advertenciaMensaje || '',
    reason: row.razon || ''
  }));
  const totals = doses.reduce(
    (acc, row) => {
      acc.k += row.k_kg_ha;
      acc.ca += row.ca_kg_ha;
      acc.mg += row.mg_kg_ha;
      acc.so4 += row.so4_kg_ha;
      acc.si += row.si_kg_ha;
      return acc;
    },
    { k: 0, ca: 0, mg: 0, so4: 0, si: 0 }
  );
  Object.keys(totals).forEach((key) => {
    totals[key] = round2(totals[key]);
  });
  return {
    kind: 'base_balance',
    project: projectName || '',
    cic: round2(cic),
    initial: CATIONS.map((key) => ({
      id: key,
      meq: round2(state.initial[key]),
      pct: pctOf(state.initial[key], cic)
    })),
    density: state.density,
    depth_cm: state.depth,
    ph: state.ph,
    ph_label: phLabel(state.ph),
    adjustments: CATIONS.map((key) => ({
      id: key,
      meq: round2(state.adjustments[key]),
      sense: state.adjustments[key] > 0 ? 'falta' : state.adjustments[key] < 0 ? 'sobra' : 'en nivel'
    })),
    catalog: catalog.map((row) => ({
      id: row.id,
      name: row.name,
      formula: row.formula || '',
      molecular_weight: row.molecularWeight,
      k: row.k || 0,
      ca: row.ca || 0,
      mg: row.mg || 0,
      so4: row.so4 || 0,
      co3: row.co3 || 0,
      h2o: row.h2o || 0,
      si: row.si || 0,
      custom: row.type === 'custom',
      selected: selectedIds.indexOf(row.id) >= 0
    })),
    selected: selectedIds,
    soil_reach_pct: reachPct,
    has_calculation: doses.length > 0 || !!results.isVisible,
    doses: doses,
    totals: totals,
    empty_result: !!results.isVisible && doses.length === 0
  };
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmt(n) {
  return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function resultsHtml(view) {
  let html = '<div class="np-amend-results-pro"><h3 class="np-amend-results-title">📊 Resultados del Cálculo de Enmiendas</h3>';
  if (!view.doses.length) {
    html += '<p class="np-amend-results-empty">No se requieren enmiendas con las seleccionadas actuales.</p></div>';
    return html;
  }
  html += '<div class="amendment-summary"><h4>🎯 Aportes Totales:</h4><ul>';
  if (view.totals.k > 0) html += '<li><strong>Potasio (K⁺):</strong> ' + fmt(view.totals.k) + ' kg/ha</li>';
  if (view.totals.ca > 0) html += '<li><strong>Calcio (Ca²⁺):</strong> ' + fmt(view.totals.ca) + ' kg/ha</li>';
  if (view.totals.mg > 0) html += '<li><strong>Magnesio (Mg²⁺):</strong> ' + fmt(view.totals.mg) + ' kg/ha</li>';
  if (view.totals.so4 > 0) html += '<li><strong>Sulfato (SO₄²⁻):</strong> ' + fmt(view.totals.so4) + ' kg/ha</li>';
  if (view.totals.si > 0) html += '<li><strong>Silicio (Si):</strong> ' + fmt(view.totals.si) + ' kg/ha</li>';
  html += '</ul><div class="np-amend-reach-note">% de superficie de suelo considerada (' + view.soil_reach_pct + '%).</div></div>';
  html += '<div class="amendment-details"><h4>📋 Detalles por Enmienda:</h4><table class="results-table"><thead><tr><th>Enmienda</th><th>Cantidad (kg/ha)</th><th>K⁺</th><th>Ca²⁺</th><th>Mg²⁺</th><th>SO₄²⁻</th><th>Si</th></tr></thead><tbody>';
  view.doses.forEach((row) => {
    html += '<tr><td>' + (row.warning ? '⚠️ ' : '') + esc(row.name) + '</td><td>' + fmt(row.amount_kg_ha) + '</td>';
    html += '<td>' + (row.k_kg_ha > 0 ? fmt(row.k_kg_ha) : '-') + '</td>';
    html += '<td>' + (row.ca_kg_ha > 0 ? fmt(row.ca_kg_ha) : '-') + '</td>';
    html += '<td>' + (row.mg_kg_ha > 0 ? fmt(row.mg_kg_ha) : '-') + '</td>';
    html += '<td>' + (row.so4_kg_ha > 0 ? fmt(row.so4_kg_ha) : '-') + '</td>';
    html += '<td>' + (row.si_kg_ha > 0 ? fmt(row.si_kg_ha) : '-') + '</td></tr>';
  });
  html += '</tbody></table></div></div>';
  return html;
}

async function loadCustom(supabase, userId) {
  const { data, error } = await supabase.from('profiles').select('id, custom_amendments').eq('id', userId).maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  if (!data) return { ok: false, error: 'Perfil no encontrado.' };
  return { ok: true, custom: Array.isArray(data.custom_amendments) ? data.custom_amendments : [] };
}

async function saveCustom(supabase, userId, custom) {
  const { error } = await supabase
    .from('profiles')
    .update({ custom_amendments: custom, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) return { ok: false, error: 'No se pudo guardar la enmienda nueva: ' + error.message };
  return { ok: true };
}

function pickNumber(params, keys) {
  for (let i = 0; i < keys.length; i += 1) {
    if (params[keys[i]] != null && params[keys[i]] !== '') return num(params[keys[i]]);
  }
  return undefined;
}

async function updateMyBaseBalance(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const supabase = loaded.supabase || serviceClient();
  const customLoaded = await loadCustom(supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  let custom = customLoaded.custom.slice();

  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const prev = readInitial(data);
  const soil = data.soilAnalysis && typeof data.soilAnalysis === 'object' ? Object.assign({}, data.soilAnalysis) : {};
  const initial = Object.assign({}, prev.initial);
  let cationsChanged = false;
  const cationKeys = {
    k: ['k', 'k_meq'],
    ca: ['ca', 'ca_meq'],
    mg: ['mg', 'mg_meq'],
    h: ['h', 'h_meq'],
    na: ['na', 'na_meq'],
    al: ['al', 'al_meq']
  };
  for (let i = 0; i < CATIONS.length; i += 1) {
    const key = CATIONS[i];
    const value = pickNumber(p, cationKeys[key]);
    if (value === undefined) continue;
    if (value == null || value < 0) return { ok: false, error: 'Di los meq de ' + key.toUpperCase() + ' en 0 o más.' };
    initial[key] = value;
    cationsChanged = true;
  }
  const cic = CATIONS.reduce((sum, key) => sum + initial[key], 0);

  let density = prev.density;
  const densityIn = pickNumber(p, ['densidad', 'density', 'densidad_aparente']);
  if (densityIn !== undefined) {
    if (densityIn == null || densityIn <= 0) return { ok: false, error: 'Di la densidad aparente en g/cm³.' };
    density = densityIn;
  }
  let depth = prev.depth;
  const depthIn = pickNumber(p, ['profundidad_cm', 'depth_cm', 'profundidad']);
  if (depthIn !== undefined) {
    if (depthIn == null || depthIn <= 0) return { ok: false, error: 'Di la profundidad del suelo en cm.' };
    depth = depthIn;
  }
  let ph = prev.ph;
  const phIn = pickNumber(p, ['ph', 'pH']);
  if (phIn !== undefined) {
    if (phIn == null || phIn < 4 || phIn > 9) return { ok: false, error: 'El pH del suelo va de 4.0 a 9.0.' };
    ph = phIn;
  }

  let adjustments = Object.assign({}, prev.adjustments);
  if (cationsChanged) adjustments = idealAdjustments(initial);
  const adjKeys = { k: ['ajuste_k'], ca: ['ajuste_ca'], mg: ['ajuste_mg'], h: ['ajuste_h'], na: ['ajuste_na'], al: ['ajuste_al'] };
  CATIONS.forEach((key) => {
    const value = pickNumber(p, adjKeys[key]);
    if (value !== undefined && value != null) adjustments[key] = value;
  });

  let created = null;
  if (p.nueva_enmienda && typeof p.nueva_enmienda === 'object') {
    const row = p.nueva_enmienda;
    const name = String(row.nombre || row.name || '').trim();
    const formula = String(row.formula || '').trim();
    const mw = num(row.peso_molecular != null ? row.peso_molecular : row.molecular_weight);
    if (!name || !formula || mw == null) {
      return { ok: false, error: 'La enmienda nueva pide nombre, fórmula y peso molecular.' };
    }
    created = {
      id: 'custom-' + Date.now(),
      name: name,
      formula: formula,
      molecularWeight: mw,
      k: num(row.k) || 0,
      ca: num(row.ca) || 0,
      mg: num(row.mg) || 0,
      so4: num(row.so4) || 0,
      co3: num(row.co3) || 0,
      h2o: num(row.h2o) || 0,
      si: num(row.si) || 0,
      type: 'custom'
    };
    custom.push(created);
    const savedCustom = await saveCustom(supabase, gate.userId, custom);
    if (!savedCustom.ok) return savedCustom;
  }

  const amendments = data.amendments && typeof data.amendments === 'object' ? Object.assign({}, data.amendments) : {};
  let selected = Array.isArray(amendments.selected) ? amendments.selected.slice() : [];
  const catalog = catalogOf(custom);
  if (Array.isArray(p.enmiendas)) {
    selected = [];
    for (let i = 0; i < p.enmiendas.length; i += 1) {
      const found = resolveAmendment(catalog, p.enmiendas[i]);
      if (!found) return { ok: false, error: 'No está la enmienda «' + p.enmiendas[i] + '». Usa el nombre de la tabla o el id.' };
      if (selected.indexOf(found.id) < 0) selected.push(found.id);
    }
  }
  if (created && p.seleccionar_nueva !== false && p.seleccionar_nueva !== 'false') {
    if (selected.indexOf(created.id) < 0) selected.push(created.id);
  }

  let reach = num(amendments.soilReachPercent);
  if (reach == null) reach = 100;
  const reachIn = pickNumber(p, ['superficie_pct', 'soil_reach_pct', 'superficie']);
  if (reachIn !== undefined) {
    if (reachIn == null) return { ok: false, error: 'Di la superficie de suelo considerada, en %.' };
    reach = reachIn < 10 ? 10 : reachIn > 100 ? 100 : reachIn;
  }

  const wantsCalc = p.calcular === true || p.calcular === 'true';
  let results = amendments.results && typeof amendments.results === 'object' ? Object.assign({}, amendments.results) : {};
  if (wantsCalc) {
    if (ph == null) return { ok: false, error: 'Coloca el pH del suelo antes de calcular la enmienda.' };
    if (!selected.length) return { ok: false, error: 'Selecciona al menos una enmienda antes de calcular.' };
    const chosen = selected.map((id) => catalog.find((row) => row.id === id)).filter(Boolean);
    if (!chosen.length) return { ok: false, error: 'La enmienda seleccionada ya no está en el catálogo.' };
    const calc = calculateDoses({
      adjustments: adjustments,
      selected: chosen,
      depthCm: depth,
      density: density,
      ph: ph
    });
    results = {
      rawDetails: calc.details,
      rawTotals: calc.totals,
      isVisible: true,
      type: calc.details[0] ? calc.details[0].name : '',
      amount: calc.details[0] ? fmt(calc.details[0].amount * (reach / 100)) : '',
      caContribution: '',
      naRemoval: '',
      detailedHTML: ''
    };
  }

  soil.initial = {
    k: initial.k,
    ca: initial.ca,
    mg: initial.mg,
    h: initial.h,
    na: initial.na,
    al: initial.al,
    cic: round2(cic)
  };
  soil.properties = { ph: ph == null ? 0 : ph, density: density, depth: depth };
  soil.adjustments = {
    k: round2(adjustments.k),
    ca: round2(adjustments.ca),
    mg: round2(adjustments.mg),
    h: round2(adjustments.h),
    na: round2(adjustments.na),
    al: round2(adjustments.al)
  };
  amendments.selected = selected;
  amendments.soilReachPercent = reach;
  amendments.results = results;
  amendments.lastUpdated = new Date().toISOString();
  data.soilAnalysis = soil;
  data.amendments = amendments;

  if (wantsCalc) {
    const viewNow = buildView(data, loaded.row.name || loaded.row.title, custom);
    amendments.results.detailedHTML = resultsHtml(viewNow);
    const caTotal = viewNow.totals.ca;
    amendments.results.caContribution = caTotal > 0 ? fmt(caTotal) : '';
    data.amendments = amendments;
  }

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
  const savedData = saved.row && saved.row.data ? saved.row.data : data;
  const view = buildView(savedData, saved.row && (saved.row.name || saved.row.title), custom);
  return {
    ok: true,
    message: wantsCalc
      ? view.doses.length
        ? 'Quedó el cálculo de enmienda. ' + view.doses.map((row) => row.name + ' ' + row.amount_kg_ha + ' kg/ha').join('; ') + '.'
        : 'Quedó el cálculo. Con las enmiendas seleccionadas no sale una dosis de 100 kg/ha o más.'
      : 'Quedó el Balance de Bases. CIC ' + view.cic + ' meq/100g.' + (created ? ' Enmienda nueva: ' + created.name + '.' : ''),
    created_amendment: created ? { id: created.id, name: created.name } : null,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').BASE_BALANCE_VIEW_URI
  };
}

async function showMyBaseBalance(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const view = buildView(data, loaded.row.name || loaded.row.title, customLoaded.custom);
  return {
    ok: true,
    message: view.has_calculation
      ? 'Balance de Bases listo para mostrar, con el cálculo de enmienda.'
      : 'Balance de Bases listo para mostrar. CIC ' + view.cic + ' meq/100g.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').BASE_BALANCE_VIEW_URI
  };
}

module.exports = {
  FACTORY,
  idealAdjustments,
  calculateDoses,
  buildView,
  resolveAmendment,
  updateMyBaseBalance,
  showMyBaseBalance
};
