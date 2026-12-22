'use strict';

/**
 * Fertirriego — Dinámica nutricional.
 * Lee el mismo fertirriego.program. No guarda y no ajusta dosis.
 * ppm y meq usan la lámina de la etapa elegida.
 */

const write = require('./public-mcp-write');
const ferti = require('./public-mcp-fertirriego');
const catalog = require('./public-mcp-fertirriego-catalog');

const CONV = { P2O5_TO_P: 2.291, K2O_TO_K: 1.204, CaO_TO_Ca: 1.399, MgO_TO_Mg: 1.658, SO4_TO_S: 96 / 32 };
const EQ = { N_NO3: 14, N_NH4: 14, P: 31, SO4: 16.03, Cl: 35.45, K: 39.1, Ca: 20.04, Mg: 12.15 };
const SHARE = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo'];
const MACROS = ['N_NO3', 'N_NH4', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4'];
const MICROS = ['Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo'];
const IONS = [
  ['N_NO3', 'N-NO₃⁻'],
  ['P', 'P-H₂PO₄⁻'],
  ['SO4', 'S-SO₄²⁻'],
  ['Cl', 'Cl⁻'],
  ['K', 'K⁺'],
  ['Ca', 'Ca²⁺'],
  ['Mg', 'Mg²⁺'],
  ['N_NH4', 'N-NH₄⁺']
];

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round(n, d) {
  const f = Math.pow(10, d);
  return Math.round(num(n) * f) / f;
}

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function programOf(data) {
  const fertiData = data && data.fertirriego && typeof data.fertirriego === 'object' ? data.fertirriego : {};
  if (fertiData.program && typeof fertiData.program === 'object') return fertiData.program;
  if (data && data.fertirriegoProgram && typeof data.fertirriegoProgram === 'object') return data.fertirriegoProgram;
  return {};
}

function laminaOf(data, program) {
  const chart = Array.isArray(program.chartWaterByStageM3ha) ? program.chartWaterByStageM3ha : [];
  const curve =
    data && data.calculators && data.calculators.extraccionEtapa && Array.isArray(data.calculators.extraccionEtapa.waterDepthByStageM3ha)
      ? data.calculators.extraccionEtapa.waterDepthByStageM3ha
      : [];
  const n = Math.max(chart.length, curve.length, Array.isArray(program.weeks) ? program.weeks.length : 0);
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(Math.max(0, num(chart[i]), num(curve[i])));
  return out;
}

function contributionFor(amount, material) {
  const mat = material || {};
  const amountNum = num(amount);
  const productKg = mat.unit === 'L' && num(mat.density) ? amountNum * num(mat.density) : amountNum;
  const contrib = {};
  ['N_NO3', 'N_NH4', 'P2O5', 'K2O', 'CaO', 'MgO', 'S', 'SO4', 'Cl', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo'].forEach((key) => {
    contrib[key] = productKg * (num(mat[key]) / 100);
  });
  contrib.P = contrib.P2O5 / CONV.P2O5_TO_P;
  contrib.K = contrib.K2O / CONV.K2O_TO_K;
  contrib.Ca = contrib.CaO / CONV.CaO_TO_Ca;
  contrib.Mg = contrib.MgO / CONV.MgO_TO_Mg;
  return contrib;
}

function weekTotals(week, columns, materials) {
  const totals = { N_NO3: 0, N_NH4: 0, P: 0, P2O5: 0, K: 0, K2O: 0, Ca: 0, CaO: 0, Mg: 0, MgO: 0, S: 0, SO4: 0, Cl: 0, Fe: 0, Mn: 0, B: 0, Zn: 0, Cu: 0, Mo: 0 };
  (columns || []).forEach((col) => {
    const mat = (materials || []).find((row) => row && row.id === col.materialId) || {};
    const contrib = contributionFor(week && week.kgByCol ? week.kgByCol[col.id] : 0, mat);
    Object.keys(totals).forEach((key) => {
      totals[key] += num(contrib[key]);
    });
  });
  return totals;
}

function kgFromTotals(totals) {
  const t = totals || {};
  return {
    N_NO3: num(t.N_NO3),
    N_NH4: num(t.N_NH4),
    P: num(t.P),
    SO4: num(t.SO4) / CONV.SO4_TO_S + num(t.S),
    Cl: num(t.Cl),
    K: num(t.K),
    Ca: num(t.Ca),
    Mg: num(t.Mg),
    Fe: num(t.Fe),
    Mn: num(t.Mn),
    B: num(t.B),
    Zn: num(t.Zn),
    Cu: num(t.Cu),
    Mo: num(t.Mo)
  };
}

function waterKgElemental(waterOx) {
  const w = waterOx || {};
  return {
    N_NO3: num(w.N),
    N_NH4: 0,
    P: num(w.P2O5) / CONV.P2O5_TO_P,
    SO4: num(w.SO4) / CONV.SO4_TO_S + num(w.S),
    Cl: num(w.Cl),
    K: num(w.K2O) / CONV.K2O_TO_K,
    Ca: num(w.CaO) / CONV.CaO_TO_Ca,
    Mg: num(w.MgO) / CONV.MgO_TO_Mg,
    Fe: num(w.Fe),
    Mn: num(w.Mn),
    B: num(w.B),
    Zn: num(w.Zn),
    Cu: num(w.Cu),
    Mo: num(w.Mo)
  };
}

function waterForStage(waterOx, depths, stageIndex) {
  const list = (depths || []).map((v) => Math.max(0, num(v)));
  const total = list.reduce((sum, v) => sum + v, 0);
  const factor = total > 0 ? (list[stageIndex] || 0) / total : 0;
  const out = {};
  Object.keys(waterOx || {}).forEach((key) => {
    out[key] = num(waterOx[key]) * factor;
  });
  return out;
}

function mergeKg(a, b) {
  const out = Object.assign({}, a);
  Object.keys(b || {}).forEach((key) => {
    out[key] = num(out[key]) + num(b[key]);
  });
  return out;
}

function ionicSummary(kg, m3ha) {
  if (!(m3ha > 0)) return { m3ha: m3ha, kg: kg, lamina_ok: false };
  const ppm = {};
  Object.keys(kg).forEach((key) => {
    ppm[key] = (num(kg[key]) * 1000) / m3ha;
  });
  const meq = {
    N_NO3: ppm.N_NO3 / EQ.N_NO3,
    N_NH4: ppm.N_NH4 / EQ.N_NH4,
    P: ppm.P / EQ.P,
    SO4: ppm.SO4 / EQ.SO4,
    Cl: ppm.Cl / EQ.Cl,
    K: ppm.K / EQ.K,
    Ca: ppm.Ca / EQ.Ca,
    Mg: ppm.Mg / EQ.Mg
  };
  const anionsTriangle = meq.N_NO3 + meq.P + meq.SO4;
  const anionsTotal = anionsTriangle + meq.Cl;
  const cations = meq.K + meq.Ca + meq.Mg;
  const cationsTotal = cations + meq.N_NH4;
  const pct = {
    N_NO3: anionsTriangle > 0 ? (meq.N_NO3 / anionsTriangle) * 100 : 0,
    P: anionsTriangle > 0 ? (meq.P / anionsTriangle) * 100 : 0,
    SO4: anionsTriangle > 0 ? (meq.SO4 / anionsTriangle) * 100 : 0,
    Cl: anionsTotal > 0 ? (meq.Cl / anionsTotal) * 100 : 0,
    K: cations > 0 ? (meq.K / cations) * 100 : 0,
    Ca: cations > 0 ? (meq.Ca / cations) * 100 : 0,
    Mg: cations > 0 ? (meq.Mg / cations) * 100 : 0,
    N_NH4: cationsTotal > 0 ? (meq.N_NH4 / cationsTotal) * 100 : 0
  };
  const nTotal = meq.N_NO3 + meq.N_NH4;
  return {
    lamina_ok: true,
    m3ha: round(m3ha, 4),
    rows: IONS.map((ion) => ({
      id: ion[0],
      name: ion[1],
      kg_ha: round(kg[ion[0]], 3),
      ppm: round(ppm[ion[0]], 1),
      meq_l: round(meq[ion[0]], 2),
      pct: round(pct[ion[0]], 1)
    })),
    micros: MICROS.map((key) => ({
      id: key,
      kg_ha: round(kg[key], 3),
      ppm: round(ppm[key], 2)
    })),
    pct: {
      N_NO3: round(pct.N_NO3, 1),
      P: round(pct.P, 1),
      SO4: round(pct.SO4, 1),
      Cl: round(pct.Cl, 1),
      K: round(pct.K, 1),
      Ca: round(pct.Ca, 1),
      Mg: round(pct.Mg, 1),
      N_NH4: round(pct.N_NH4, 1)
    },
    n_split: {
      NO3: round(nTotal > 0 ? (meq.N_NO3 / nTotal) * 100 : 0, 1),
      NH4: round(nTotal > 0 ? (meq.N_NH4 / nTotal) * 100 : 0, 1)
    },
    sum_anions_meq: round(anionsTotal, 2),
    sum_cations_meq: round(cationsTotal, 2),
    ce_ref_ds_m: round((anionsTotal + cationsTotal) / 20, 2)
  };
}

function sharePct(fertilizerKg, granularKg) {
  const f = Math.max(0, num(fertilizerKg));
  const g = Math.max(0, num(granularKg));
  const t = f + g;
  if (!(t > 1e-12)) return { ferti: null, granular: null };
  const ferti = Math.round((1000 * f) / t) / 10;
  return { ferti: ferti, granular: Math.round((100 - ferti) * 10) / 10 };
}

function programSupply(weeksTotals) {
  const out = { N: 0, P2O5: 0, K2O: 0, CaO: 0, MgO: 0, SO4: 0, Fe: 0, Mn: 0, B: 0, Zn: 0, Cu: 0, Mo: 0 };
  weeksTotals.forEach((t) => {
    out.N += num(t.N_NO3) + num(t.N_NH4);
    out.P2O5 += num(t.P2O5);
    out.K2O += num(t.K2O);
    out.CaO += num(t.CaO);
    out.MgO += num(t.MgO);
    out.SO4 += num(t.SO4) + num(t.S) * CONV.SO4_TO_S;
    out.Fe += num(t.Fe);
    out.Mn += num(t.Mn);
    out.B += num(t.B);
    out.Zn += num(t.Zn);
    out.Cu += num(t.Cu);
    out.Mo += num(t.Mo);
  });
  return out;
}

function baseMap(program) {
  const linked = program.granularProgramLinked === true;
  const b = linked && program.baseContribution && typeof program.baseContribution === 'object' ? program.baseContribution : {};
  return {
    linked: linked,
    kg: {
      N: num(b.N),
      P2O5: num(b.P2O5),
      K2O: num(b.K2O),
      CaO: num(b.CaO),
      MgO: num(b.MgO),
      SO4: num(b.SO4) + num(b.S) * CONV.SO4_TO_S,
      Fe: num(b.Fe),
      Mn: num(b.Mn),
      B: num(b.B),
      Zn: num(b.Zn),
      Cu: num(b.Cu),
      Mo: num(b.Mo)
    }
  };
}

function pickStage(weeks, params) {
  const p = params || {};
  if (p.periodo != null && String(p.periodo).trim() !== '') {
    const index = Math.round(Number(p.periodo)) - 1;
    if (!Number.isFinite(index) || index < 0 || index >= weeks.length) {
      return { ok: false, error: 'Ese periodo no está en el programa. Los periodos van del 1 al ' + weeks.length + '.' };
    }
    return { ok: true, index: index };
  }
  const wanted = fold(p.etapa);
  if (wanted) {
    const hits = [];
    weeks.forEach((week, index) => {
      if (fold(week.stage) === wanted || fold(week.label) === wanted) hits.push(index);
    });
    if (!hits.length) return { ok: false, error: 'Esa etapa no está en el programa. Elige una de las etapas agregadas.' };
    if (hits.length > 1) {
      return { ok: false, error: 'Esa etapa está en más de un periodo. Di el número de periodo.' };
    }
    return { ok: true, index: hits[0] };
  }
  return { ok: true, index: 0, defaulted: true };
}

function buildDynamicsView(data, projectName, materials, params) {
  const program = programOf(data);
  const weeks = Array.isArray(program.weeks) ? program.weeks : [];
  const columns = Array.isArray(program.columns) ? program.columns : [];
  if (!weeks.length || !columns.length) {
    return {
      ok: false,
      error: 'Todavía no hay programa de fertirriego con dosis. La dinámica lee ese programa.'
    };
  }
  const picked = pickStage(weeks, params);
  if (!picked.ok) return picked;
  const depths = laminaOf(data, program);
  const totals = weeks.map((week) => weekTotals(week, columns, materials || []));
  const axis = program.timeUnit === 'mes' ? 'Mes' : 'Semana';
  const water = program.waterContribution && typeof program.waterContribution === 'object' ? program.waterContribution : {};
  const base = baseMap(program);
  const supply = programSupply(totals);
  const sourceShare = SHARE.map((key) => {
    const share = sharePct(supply[key], base.kg[key]);
    return {
      id: key,
      fertirriego_kg_ha: round(supply[key], 2),
      granular_kg_ha: base.linked ? round(base.kg[key], 2) : 0,
      fertirriego_pct: share.ferti,
      granular_pct: share.granular
    };
  });
  const stages = weeks.map((week, index) => {
    const m3ha = num(depths[index]);
    const fertKg = kgFromTotals(totals[index]);
    const waterKg = waterKgElemental(waterForStage(water, depths, index));
    const withWater = mergeKg(fertKg, waterKg);
    return {
      periodo: index + 1,
      label: axis + ' ' + (index + 1),
      stage: week.stage || '',
      lamina_m3ha: round(m3ha, 4),
      fertilizer: ionicSummary(fertKg, m3ha),
      fertilizer_and_water: ionicSummary(withWater, m3ha)
    };
  });
  const selected = stages[picked.index];
  const chart = {
    labels: stages.map((row) => (row.stage ? row.stage + ' ' + row.label : row.label)),
    macros: {},
    micros: {}
  };
  MACROS.forEach((key) => {
    chart.macros[key] = totals.map((t) => round(t[key], 2));
  });
  MICROS.forEach((key) => {
    chart.micros[key] = totals.map((t) => round(t[key], 3));
  });
  return {
    ok: true,
    view: {
      kind: 'fertirriego_dynamics',
      project: projectName || '',
      selected_index: picked.index,
      selected_defaulted: picked.defaulted === true,
      granular_linked: base.linked,
      chart: chart,
      source_share: sourceShare,
      stages: stages,
      selected: selected,
      note: selected.lamina_m3ha > 0
        ? 'Dinámica nutricional del programa. Los ppm y los meq usan la lámina de la etapa elegida. El triángulo usa fertilizante más agua.'
        : 'Esta etapa no tiene lámina. Sin lámina se ven las curvas y el aporte. Los ppm, los meq y el triángulo salen cuando la etapa tiene lámina en el programa.'
    }
  };
}

async function catalogMaterials(supabase, userId, data) {
  const loaded = await catalog.loadProfileCatalog(supabase, userId);
  if (!loaded.ok) return loaded;
  const merged = catalog.mergeCatalog(loaded.fertiBlob, loaded.hydroBlob, catalog.projectCustomItems(data || {}));
  return {
    ok: true,
    materials: catalog.materialsForGenerator(merged.items, loaded.fertiBlob, loaded.hydroBlob)
  };
}

async function showMyFertirriegoDynamics(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await ferti.loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const catalogLoaded = await catalogMaterials(loaded.supabase, gate.userId, loaded.row.data || {});
  if (!catalogLoaded.ok) return catalogLoaded;
  const built = buildDynamicsView(loaded.row.data || {}, loaded.row.name || loaded.row.title, catalogLoaded.materials, params);
  if (!built.ok) return built;
  const view = built.view;
  const stage = view.selected || {};
  return {
    ok: true,
    message:
      'Dinámica nutricional de ' +
      (view.project || 'este proyecto') +
      ', ' +
      (stage.label || '') +
      (stage.stage ? ' · ' + stage.stage : '') +
      (stage.lamina_m3ha > 0 ? ', lámina ' + stage.lamina_m3ha + ' m³/ha.' : '. Esa etapa todavía no tiene lámina.'),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_DYNAMICS_VIEW_URI
  };
}

module.exports = {
  buildDynamicsView,
  showMyFertirriegoDynamics
};
