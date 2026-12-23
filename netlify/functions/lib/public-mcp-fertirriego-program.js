'use strict';

/**
 * Fertirriego — programa de nutrición.
 * Traer de programa granular carga el aporte total de este proyecto.
 * No copia las aplicaciones granulares al programa de fertirriego.
 */

const write = require('./public-mcp-write');
const ferti = require('./public-mcp-fertirriego');
const granularReq = require('./public-mcp-granular');
const catalog = require('./public-mcp-fertirriego-catalog');
const generator = require('../../../assets/np-fertigation-program-generator.js');
const curveApi = require('./public-mcp-fertirriego-curve');
require('../../../assets/hydro-acid-legend.js');
const acidLegend = globalThis.NpHydroAcidLegend;

const BASE_KEYS = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'S', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2', 'Cl'];

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function granularProgramOf(data) {
  const granular = data && data.granular && typeof data.granular === 'object' ? data.granular : {};
  if (granular.program && Array.isArray(granular.program.applications)) return granular.program;
  if (data && data.granularProgram && Array.isArray(data.granularProgram.applications)) return data.granularProgram;
  return null;
}

function granularCropLabel(data, granular, custom) {
  const snap = granular && granular.cropSnapshot && typeof granular.cropSnapshot === 'object' ? granular.cropSnapshot : null;
  if (snap && snap.cropLabel) return String(snap.cropLabel);
  const granularData = data && data.granular && typeof data.granular === 'object' ? data.granular : {};
  const req = granularData.requirements && typeof granularData.requirements === 'object' ? granularData.requirements : {};
  const last = granularData.lastUI && typeof granularData.lastUI === 'object' ? granularData.lastUI : {};
  const token = (snap && snap.cropType) || req.cropType || last.cropType || '';
  if (!token) return null;
  const crop = granularReq.resolveCrop(token, {});
  return crop && crop.name ? crop.name : String(token);
}

function granularResultsFromMaterials(application) {
  const materials = application && Array.isArray(application.materials) ? application.materials : [];
  if (!materials.length) return null;
  const composition = {};
  let any = false;
  BASE_KEYS.forEach((key) => {
    composition[key] = 0;
  });
  materials.forEach((material) => {
    if (!material || typeof material !== 'object') return;
    BASE_KEYS.forEach((key) => {
      const value = Number(material[key]);
      if (!Number.isFinite(value)) return;
      composition[key] += value;
      if (value !== 0) any = true;
    });
  });
  if (!any) return null;
  const dose = Number(application && application.doseKgHa) || 0;
  const result = {};
  BASE_KEYS.forEach((key) => {
    result[key] = (dose * composition[key]) / 100;
  });
  return result;
}

function aggregateGranularProgramContribution(program) {
  const totals = {};
  BASE_KEYS.forEach((key) => {
    totals[key] = 0;
  });
  const applications = program && Array.isArray(program.applications) ? program.applications : [];
  applications.forEach((application) => {
    const stored = application && application.results && typeof application.results === 'object' ? application.results : {};
    const hasStored =
      BASE_KEYS.some((key) => (Number(stored[key]) || 0) !== 0) ||
      (Number(stored.N_NO3) || 0) !== 0 ||
      (Number(stored.N_NH4) || 0) !== 0;
    let result = granularResultsFromMaterials(application);
    if (!result && hasStored) result = stored;
    if (!result) {
      const dose = Number(application && application.doseKgHa) || 0;
      const composition = application && application.composition && typeof application.composition === 'object' ? application.composition : {};
      result = {};
      BASE_KEYS.forEach((key) => {
        result[key] = (dose * (Number(composition[key]) || 0)) / 100;
      });
    }
    BASE_KEYS.forEach((key) => {
      if (key === 'S' || key === 'SO4') return;
      const value = Number(result[key]);
      if (Number.isFinite(value)) totals[key] += value;
    });
    if (!Number.isFinite(Number(result.N))) {
      totals.N += (Number(result.N_NO3) || 0) + (Number(result.N_NH4) || 0);
    }
    totals.SO4 += (Number(result.SO4) || 0) + (Number(result.S) || 0) * 3;
  });
  BASE_KEYS.forEach((key) => {
    totals[key] = round2(totals[key]);
  });
  return totals;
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
  for (let i = 0; i < n; i += 1) {
    out.push(Math.max(0, Number(chart[i]) || 0, Number(curve[i]) || 0));
  }
  return out;
}

function waterAnalysisOf(data, program) {
  const id = program && program.waterAnalysisId ? String(program.waterAnalysisId) : '';
  const list = Array.isArray(data && data.aguaAnalyses) ? data.aguaAnalyses : [];
  const analysis = id ? list.find((row) => row && String(row.id) === id) : null;
  if (!analysis) return { id: '', label: null, lamina: null };
  const title = analysis.title || analysis.name || id;
  const date = analysis.date || '';
  return {
    id: id,
    label: date ? title + ' · ' + date : title,
    lamina: num(analysis.m3Riego)
  };
}

function requirementOf(data, custom) {
  const view = ferti.buildView(data, '', custom || {});
  return view && view.real_requirement_kg_ha ? view.real_requirement_kg_ha : null;
}

function coveragePct(base, requirement) {
  if (!requirement) return null;
  const out = {};
  BASE_KEYS.forEach((key) => {
    const req = num(requirement[key]);
    if (req == null || !(req > 0)) {
      out[key] = null;
      return;
    }
    out[key] = round2((Math.max(0, Number(base && base[key]) || 0) / req) * 100);
  });
  return out;
}

const TARGET_KEYS = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];
const PCT_IDS = { N: 'n', P2O5: 'p', K2O: 'k', CaO: 'ca', MgO: 'mg', SO4: 's', Fe: 'fe', Mn: 'mn', B: 'b', Zn: 'zn', Cu: 'cu', Mo: 'mo', SiO2: 'si' };
const WEEK_TOTAL_KEYS = ['N_NO3', 'N_NH4', 'P', 'P2O5', 'K', 'K2O', 'Ca', 'CaO', 'Mg', 'MgO', 'S', 'SO4', 'Cl', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'Si', 'SiO2'];

function curveOf(data) {
  const calc = data && data.calculators && typeof data.calculators === 'object' ? data.calculators : {};
  if (calc.extraccionEtapa && typeof calc.extraccionEtapa === 'object') return calc.extraccionEtapa;
  if (data && data.extraccionEtapa && typeof data.extraccionEtapa === 'object') return data.extraccionEtapa;
  return null;
}

function creditMap(source) {
  const src = source && typeof source === 'object' ? source : {};
  const out = {};
  TARGET_KEYS.forEach((key) => {
    out[key] = Math.max(0, Number(src[key]) || 0);
  });
  out.SO4 = Math.max(0, (Number(src.SO4) || 0) + (Number(src.S) || 0) * 3);
  return out;
}

function pendingRequirement(requirement, program) {
  const water = program && program.waterAnalysisId ? creditMap(program.waterContribution) : creditMap(program && program.waterContribution);
  const base = program && (program.granularProgramLinked === true || program.baseContribution)
    ? creditMap(program.baseContribution)
    : creditMap({});
  const out = {};
  TARGET_KEYS.forEach((key) => {
    out[key] = Math.max(0, (Number(requirement && requirement[key]) || 0) - (Number(water[key]) || 0) - (Number(base[key]) || 0));
  });
  return out;
}

function stageTargets(curve, pending) {
  const stages = Array.isArray(curve && curve.stages) ? curve.stages : [];
  return stages.map((_, index) => {
    const out = {};
    TARGET_KEYS.forEach((key) => {
      const pct = curve.pct && Array.isArray(curve.pct[PCT_IDS[key]]) ? Number(curve.pct[PCT_IDS[key]][index]) || 0 : 0;
      out[key] = (Number(pending[key]) || 0) * (pct / 100);
    });
    return out;
  });
}

function pctSumsOk(curve) {
  const stages = Array.isArray(curve && curve.stages) ? curve.stages : [];
  if (!stages.length || !curve.pct) return false;
  return Object.keys(PCT_IDS).every((key) => {
    const arr = curve.pct[PCT_IDS[key]];
    if (!Array.isArray(arr) || arr.length !== stages.length) return false;
    const sum = arr.reduce((acc, value) => acc + (Number(value) || 0), 0);
    return Math.abs(sum - 100) <= 0.15;
  });
}

function linkedWaterAnalysis(data, program) {
  const id = program && program.waterAnalysisId ? String(program.waterAnalysisId) : '';
  const list = Array.isArray(data && data.aguaAnalyses) ? data.aguaAnalyses : [];
  return id ? list.find((row) => row && String(row.id) === id) || null : null;
}

function acidInput(data, program, materials) {
  const analysis = linkedWaterAnalysis(data, program);
  if (!analysis || !acidLegend || typeof acidLegend.calculate !== 'function') return null;
  const calc = acidLegend.calculate(analysis, 0);
  if (!calc || !(calc.mlPerM3 > 0)) return null;
  const mat = (materials || []).find((row) => row && row.id === calc.acidId);
  return {
    materialId: calc.acidId || 'acido_nitrico_55',
    mlPerM3: calc.mlPerM3,
    densityKgL: (mat && parseFloat(mat.density)) || (calc.acid && calc.acid.densityKgL) || 1.33
  };
}

function contributionFor(amount, material) {
  const mat = material || {};
  const amountNum = Number(amount) || 0;
  const productKg = mat.unit === 'L' && parseFloat(mat.density) ? amountNum * parseFloat(mat.density) : amountNum;
  const contrib = {};
  ['N_NO3', 'N_NH4', 'P2O5', 'K2O', 'CaO', 'MgO', 'S', 'SO4', 'Cl', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'].forEach((key) => {
    contrib[key] = productKg * ((parseFloat(mat[key]) || 0) / 100);
  });
  if (!(contrib.SO4 > 0) && parseFloat(mat.S) > 0) {
    contrib.SO4 = productKg * (parseFloat(mat.S) * 3 / 100);
    contrib.S = productKg * (parseFloat(mat.S) / 100);
  }
  contrib.P = contrib.P2O5 / 2.291;
  contrib.K = contrib.K2O / 1.204;
  contrib.Ca = contrib.CaO / 1.399;
  contrib.Mg = contrib.MgO / 1.658;
  contrib.Si = contrib.SiO2 / 2.139;
  if (!(contrib.N_NO3 > 0) && !(contrib.N_NH4 > 0) && parseFloat(mat.N) > 0) {
    contrib.N_NO3 = productKg * (parseFloat(mat.N) / 100);
  }
  return contrib;
}

function weekTotals(week, columns, materials) {
  const totals = {};
  WEEK_TOTAL_KEYS.forEach((key) => {
    totals[key] = 0;
  });
  columns.forEach((col) => {
    const mat = materials.find((row) => row && row.id === col.materialId) || {};
    const contrib = contributionFor(week.kgByCol[col.id] || 0, mat);
    WEEK_TOTAL_KEYS.forEach((key) => {
      totals[key] += Number(contrib[key]) || 0;
    });
  });
  WEEK_TOTAL_KEYS.forEach((key) => {
    totals[key] = round2(totals[key]);
  });
  return totals;
}

function fingerprint(curve) {
  const compact = {
    axis: curve.axis || '',
    stages: Array.isArray(curve.stages) ? curve.stages : [],
    nutrients: Array.isArray(curve.nutrients) ? curve.nutrients.map((n) => [n.id, Number(n.total) || 0]) : [],
    pct: curve.pct || {},
    waterDepthByStageM3ha: Array.isArray(curve.waterDepthByStageM3ha) ? curve.waterDepthByStageM3ha : []
  };
  try {
    return JSON.stringify(compact);
  } catch (err) {
    return '';
  }
}

function resolvePreferred(tokens, items) {
  const list = Array.isArray(tokens) ? tokens : tokens ? [tokens] : [];
  const ids = [];
  for (let i = 0; i < list.length; i += 1) {
    const found = catalog.resolveMaterial(list[i], items);
    if (!found) {
      return { ok: false, error: 'Ese fertilizante no está en el catálogo soluble: ' + list[i] + '. Pide list_my_fertirriego_fertilizers. Si es nuevo, primero se da de alta con su composición y precio.' };
    }
    if (/^acido_/i.test(found.id)) {
      return { ok: false, error: 'El ácido sale del análisis de agua. No se elige como fertilizante preferido.' };
    }
    if (ids.indexOf(found.id) < 0) ids.push(found.id);
  }
  if (ids.length > 3) return { ok: false, error: 'La propuesta usa hasta 3 fertilizantes pedidos. El resto lo completa la lógica del botón.' };
  return { ok: true, ids: ids };
}

function buildAutomaticProgram(data, custom, catalogItems, fertiBlob, preferredTokens, hydroBlob) {
  const requirement = requirementOf(data, custom);
  if (!requirement || !(Number(requirement.N) > 0 || Number(requirement.K2O) > 0 || Number(requirement.P2O5) > 0)) {
    return { ok: false, error: 'Primero cierra el requerimiento de fertirriego: cultivo y rendimiento de este módulo.' };
  }
  const curve = curveOf(data);
  if (!curve || !Array.isArray(curve.stages) || !curve.stages.length) {
    return { ok: false, error: 'Primero guarda la distribución objetivo, con semana o mes y la etapa de cada periodo.' };
  }
  if (curve.axis !== 'semana' && curve.axis !== 'mes') {
    return { ok: false, error: 'En la distribución elige semana o mes antes de armar el programa.' };
  }
  if (!pctSumsOk(curve)) {
    return { ok: false, error: 'La distribución debe sumar 100 % en cada nutriente.' };
  }
  const program = programOf(data);
  const preferred = resolvePreferred(preferredTokens, catalogItems || []);
  if (!preferred.ok) return preferred;
  const materials = catalog.materialsForGenerator(catalogItems || [], fertiBlob, hydroBlob);
  const depths = laminaOf(data, program);
  const pending = pendingRequirement(requirement, program);
  const generated = generator.generate({
    axis: curve.axis,
    stages: curve.stages,
    targetsByStage: stageTargets(curve, pending),
    waterContribution: {},
    baseContribution: {},
    waterDepths: depths,
    materials: materials,
    acid: acidInput(data, program, materials),
    preferredMaterials: preferred.ids
  });
  if (!generated || !generated.ok) {
    return { ok: false, error: 'No se pudo armar la propuesta automática.' };
  }
  const stamp = Date.now();
  const columns = generated.materialIds.map((materialId, index) => {
    const mat = materials.find((row) => row && row.id === materialId);
    return { id: 'col_auto_' + stamp + '_' + index, materialId: materialId, name: mat ? mat.name || materialId : materialId };
  });
  const weeks = generated.stages.map((stage, index) => {
    const kgByCol = {};
    columns.forEach((col) => {
      kgByCol[col.id] = 0;
    });
    stage.rows.forEach((row) => {
      const col = columns.find((item) => item.materialId === row.materialId);
      if (!col) return;
      const amount = row.doseAmount != null ? row.doseAmount : row.doseKgHa;
      kgByCol[col.id] = round2((Number(kgByCol[col.id]) || 0) + (Number(amount) || 0));
    });
    const week = {
      id: 'week_auto_' + stamp + '_' + index,
      label: (generated.axis === 'mes' ? 'Mes ' : 'Semana ') + (index + 1),
      stage: stage.name,
      kgByCol: kgByCol,
      totals: {}
    };
    week.totals = weekTotals(week, columns, materials);
    return week;
  });
  const acid = acidInput(data, program, materials);
  const laminaSum = depths.reduce((sum, value) => sum + value, 0);
  return {
    ok: true,
    generated: generated,
    columns: columns,
    weeks: weeks,
    axis: generated.axis,
    preferred: preferred.ids,
    acid_placed: !!(acid && laminaSum > 0 && columns.some((col) => col.materialId === acid.materialId)),
    acid_waiting_lamina: !!(acid && !(laminaSum > 0)),
    fingerprint: fingerprint(curve),
    curve: curve
  };
}

function foldName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function periodLabel(axis, index) {
  return (axis === 'mes' ? 'Mes ' : 'Semana ') + (index + 1);
}

function cloneProgram(program) {
  const src = program && typeof program === 'object' ? program : {};
  return {
    program: Object.assign({}, src),
    columns: (Array.isArray(src.columns) ? src.columns : []).map((col) => Object.assign({}, col)),
    weeks: (Array.isArray(src.weeks) ? src.weeks : []).map((week) =>
      Object.assign({}, week, { kgByCol: Object.assign({}, week && week.kgByCol), totals: Object.assign({}, week && week.totals) })
    )
  };
}

function hasManualEdit(params) {
  const p = params || {};
  return (
    p.periodo != null ||
    p.etapas != null ||
    p.agregar_fertilizante != null ||
    p.quitar_fertilizante != null ||
    p.cambiar_fertilizante != null ||
    p.fertilizante_nuevo != null ||
    p.dosis != null ||
    p.agregar_periodo != null ||
    p.quitar_periodo != null
  );
}

function columnsForFertilizer(columns, token, items) {
  const found = catalog.resolveMaterial(token, items || []);
  const key = foldName(token);
  return (columns || []).filter((col) => {
    if (found && col.materialId === found.id) return true;
    return foldName(col.name) === key || foldName(col.materialId) === key;
  });
}

function syncAcidDoses(program, data, materials) {
  const acid = acidInput(data, program, materials);
  if (!acid) return;
  const chart = Array.isArray(program.chartWaterByStageM3ha) ? program.chartWaterByStageM3ha : [];
  const depths = chart.length === (program.weeks || []).length ? chart : laminaOf(data, program);
  const locked = [];
  (program.columns || []).forEach((col) => {
    if (!col || col.materialId !== acid.materialId) return;
    locked.push(col.id);
    (program.weeks || []).forEach((week, index) => {
      if (!week.kgByCol) week.kgByCol = {};
      const lamina = Math.max(0, Number(depths[index]) || 0);
      week.kgByCol[col.id] = lamina > 0 ? round2((acid.mlPerM3 * lamina) / 1000) : 0;
    });
  });
  program.chartLockedColumnIds = locked;
}

function refreshWeekTotals(program, materials) {
  (program.weeks || []).forEach((week) => {
    week.totals = weekTotals(week, program.columns || [], materials || []);
  });
}

function applyManualProgramEdit(data, catalogItems, fertiBlob, hydroBlob, params) {
  const p = params || {};
  const curve = curveOf(data);
  const cloned = cloneProgram(programOf(data));
  const program = cloned.program;
  program.columns = cloned.columns;
  program.weeks = cloned.weeks;
  const items = catalogItems || [];
  const materials = catalog.materialsForGenerator(items, fertiBlob, hydroBlob);
  const notes = [];

  if (!program.weeks.length) {
    if (!curve || !Array.isArray(curve.stages) || !curve.stages.length) {
      return { ok: false, error: 'Primero guarda la distribución: semana o mes, y la etapa de cada periodo.' };
    }
    const axis = curve.axis === 'mes' ? 'mes' : 'semana';
    program.timeUnit = axis;
    program.weeks = curve.stages.map((stage, index) => ({
      id: 'week_man_' + Date.now() + '_' + index,
      label: periodLabel(axis, index),
      stage: stage,
      kgByCol: {},
      totals: {}
    }));
    notes.push('El programa manual partió de las etapas de la curva.');
  }

  let axis = program.timeUnit === 'mes' ? 'mes' : program.timeUnit === 'semana' ? 'semana' : curve && curve.axis === 'mes' ? 'mes' : 'semana';
  if (p.periodo != null && String(p.periodo).trim()) {
    const next = curveApi.readAxis(p.periodo);
    if (!next) return { ok: false, error: 'El periodo es semana o mes.' };
    axis = next;
    program.timeUnit = axis;
    notes.push('El periodo quedó en ' + axis + '. El número de periodos y las dosis se conservan.');
  }
  program.timeUnit = axis;
  program.weeks.forEach((week, index) => {
    week.label = periodLabel(axis, index);
  });

  if (p.etapas != null) {
    const parsed = curveApi.normalizeStages(p.etapas);
    if (!parsed.ok) return parsed;
    if (parsed.stages.length !== program.weeks.length) {
      return {
        ok: false,
        error:
          'Hay ' +
          program.weeks.length +
          ' periodos en el programa y llegaron ' +
          parsed.stages.length +
          ' etapas. Para cambiar cuántos periodos hay, corrige primero la curva y luego agrega o quita periodos.'
      };
    }
    parsed.stages.forEach((stage, index) => {
      program.weeks[index].stage = stage;
    });
  }

  if (p.quitar_periodo != null && p.quitar_periodo !== '') {
    const index = Math.round(Number(p.quitar_periodo)) - 1;
    if (!Number.isFinite(index) || index < 0 || index >= program.weeks.length) {
      return { ok: false, error: 'Di el número del periodo que se quita.' };
    }
    if (program.weeks.length === 1) return { ok: false, error: 'El programa necesita al menos un periodo.' };
    const depths = laminaOf(data, program);
    program.weeks.splice(index, 1);
    depths.splice(index, 1);
    program.chartWaterByStageM3ha = depths;
    program.weeks.forEach((week, i) => {
      week.label = periodLabel(axis, i);
    });
  }

  if (p.agregar_periodo != null && String(p.agregar_periodo).trim()) {
    const stage = curveApi.canonicalStage(p.agregar_periodo);
    if (!stage) return { ok: false, error: 'Esa etapa no está en la lista del cultivo. Di Brotación, Establecimiento, Vegetativo, Prefloración, Floración, Amarre, Llenado, Maduración o Cosecha.' };
    const week = {
      id: 'week_man_' + Date.now() + '_' + program.weeks.length,
      label: periodLabel(axis, program.weeks.length),
      stage: stage,
      kgByCol: {},
      totals: {}
    };
    program.columns.forEach((col) => {
      week.kgByCol[col.id] = 0;
    });
    const depths = laminaOf(data, program);
    program.weeks.push(week);
    depths.push(0);
    program.chartWaterByStageM3ha = depths;
  }

  if (p.agregar_fertilizante != null && String(p.agregar_fertilizante).trim()) {
    const found = catalog.resolveMaterial(p.agregar_fertilizante, items);
    if (!found) {
      return { ok: false, error: 'Ese fertilizante no está en el catálogo soluble: ' + p.agregar_fertilizante + '. Si es nuevo, primero se da de alta con su composición y precio.' };
    }
    const col = { id: 'col_man_' + Date.now(), materialId: found.id, name: found.name };
    program.columns.push(col);
    program.weeks.forEach((week) => {
      if (!week.kgByCol) week.kgByCol = {};
      week.kgByCol[col.id] = 0;
    });
  }

  if (p.cambiar_fertilizante != null && String(p.cambiar_fertilizante).trim()) {
    const nextName = p.fertilizante_nuevo != null ? p.fertilizante_nuevo : p.fertilizante;
    const next = catalog.resolveMaterial(nextName, items);
    if (!next) return { ok: false, error: 'El fertilizante nuevo no está en el catálogo soluble. Si es nuevo, primero se da de alta.' };
    const hits = columnsForFertilizer(program.columns, p.cambiar_fertilizante, items);
    if (!hits.length) return { ok: false, error: 'Ese fertilizante no está en el programa: ' + p.cambiar_fertilizante + '.' };
    if (hits.length > 1) return { ok: false, error: 'Hay más de una columna de ' + p.cambiar_fertilizante + '. Di cuál se cambia.' };
    const acidNow = acidInput(data, program, materials);
    if (acidNow && hits[0].materialId === acidNow.materialId) {
      return { ok: false, error: 'Este ácido sale del análisis de agua. Para cambiarlo, ve a Análisis de Agua y elige el ácido. Aquí la dosis se reparte con la lámina de cada etapa.' };
    }
    hits[0].materialId = next.id;
    hits[0].name = next.name;
    notes.push('Se cambió ' + p.cambiar_fertilizante + ' por ' + next.name + '. Las dosis de esa columna se conservaron.');
  }

  if (p.quitar_fertilizante != null && String(p.quitar_fertilizante).trim()) {
    const hits = columnsForFertilizer(program.columns, p.quitar_fertilizante, items);
    if (!hits.length) return { ok: false, error: 'Ese fertilizante no está en el programa: ' + p.quitar_fertilizante + '.' };
    if (hits.length > 1) return { ok: false, error: 'Hay más de una columna de ' + p.quitar_fertilizante + '. Di cuál se quita.' };
    const acidNow = acidInput(data, program, materials);
    if (acidNow && hits[0].materialId === acidNow.materialId) {
      return { ok: false, error: 'Este ácido sale del análisis de agua. Para cambiarlo, ve a Análisis de Agua y elige el ácido. Aquí la dosis se reparte con la lámina de cada etapa.' };
    }
    const colId = hits[0].id;
    program.columns = program.columns.filter((col) => col.id !== colId);
    program.weeks.forEach((week) => {
      if (week.kgByCol) delete week.kgByCol[colId];
    });
    program.chartLockedColumnIds = (Array.isArray(program.chartLockedColumnIds) ? program.chartLockedColumnIds : []).filter((id) => id !== colId);
  }

  if (p.dosis != null) {
    const rows = Array.isArray(p.dosis) ? p.dosis : [p.dosis];
    const acid = acidInput(data, program, materials);
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i] || {};
      const index = Math.round(Number(row.periodo != null ? row.periodo : row.etapa)) - 1;
      const amount = num(row.cantidad != null ? row.cantidad : row.dosis);
      if (!Number.isFinite(index) || index < 0 || index >= program.weeks.length) {
        return { ok: false, error: 'Cada dosis dice el número de periodo.' };
      }
      if (amount == null || amount < 0) return { ok: false, error: 'La dosis va en kg/ha, 0 o más. El ácido líquido va en L/ha y no se teclea.' };
      const hits = columnsForFertilizer(program.columns, row.fertilizante, items);
      if (!hits.length) return { ok: false, error: 'Ese fertilizante no está en el programa: ' + (row.fertilizante || '') + '.' };
      if (hits.length > 1) return { ok: false, error: 'Hay más de una columna de ' + row.fertilizante + '.' };
      if (acid && hits[0].materialId === acid.materialId) {
        return { ok: false, error: 'La dosis del ácido sale de la lámina de cada etapa. No se teclea.' };
      }
      if (!program.weeks[index].kgByCol) program.weeks[index].kgByCol = {};
      program.weeks[index].kgByCol[hits[0].id] = round2(amount);
    }
  }

  program.columns.forEach((col) => {
    program.weeks.forEach((week) => {
      if (!week.kgByCol) week.kgByCol = {};
      if (week.kgByCol[col.id] == null) week.kgByCol[col.id] = 0;
    });
  });
  syncAcidDoses(program, Object.assign({}, data, { fertirriego: Object.assign({}, data && data.fertirriego, { program: program }) }), materials);
  refreshWeekTotals(program, materials);
  program.timestamp = new Date().toISOString();

  let nextCurve = curve;
  if (curve && p.periodo != null && String(p.periodo).trim()) {
    nextCurve = Object.assign({}, curve, { axis: axis, updatedAt: Date.now() });
  }
  return { ok: true, program: program, curve: nextCurve, notes: notes, axis: axis };
}

function programDoseRows(program, catalogItems) {
  const columns = Array.isArray(program.columns) ? program.columns : [];
  const weeks = Array.isArray(program.weeks) ? program.weeks : [];
  return {
    columns: columns.map((col) => {
      const found = (catalogItems || []).find((row) => row.id === col.materialId);
      return {
        id: col.id,
        material_id: col.materialId || null,
        name: (found && found.name) || col.name || col.materialId,
        unit: (found && found.unit) || 'kg',
        price_usd_t: found ? found.price_usd_t : 0
      };
    }),
    stages: weeks.map((week, index) => ({
      label: week.label || String(index + 1),
      stage: week.stage || '',
      doses: columns.map((col) => ({
        material_id: col.materialId || null,
        name: col.name || col.materialId,
        amount: round2(Number(week.kgByCol && week.kgByCol[col.id]) || 0)
      }))
    }))
  };
}

function buildProgramView(data, projectName, custom, catalogItems) {
  const program = programOf(data);
  const granular = granularProgramOf(data);
  const apps = granular && Array.isArray(granular.applications) ? granular.applications : [];
  const available = apps.length ? aggregateGranularProgramContribution(granular) : null;
  const linked = program.granularProgramLinked === true;
  const base = program.baseContribution && typeof program.baseContribution === 'object' ? program.baseContribution : null;
  const requirement = requirementOf(data, custom);
  const lamina = laminaOf(data, program);
  const cycle = lamina.reduce((sum, v) => sum + v, 0);
  const water = waterAnalysisOf(data, program);
  const crop = granularCropLabel(data, granular, custom);
  const doses = programDoseRows(program, catalogItems);
  const hasDoses = Array.isArray(program.weeks) && program.weeks.length > 0 && Array.isArray(program.columns) && program.columns.length > 0;
  return {
    kind: 'fertirriego_program',
    project: projectName || '',
    water_analysis: water.label,
    water_contribution_kg_ha: program.waterContribution || null,
    analysis_cycle_lamina_m3ha: water.lamina,
    lamina_m3ha_by_stage: lamina,
    lamina_cycle_m3ha: round2(cycle),
    granular_program_available: apps.length > 0,
    granular_application_count: apps.length,
    granular_crop: crop,
    granular_program_linked: linked,
    granular_program_kg_ha: available,
    base_contribution_kg_ha: linked ? base : base,
    base_share_of_requirement_pct: linked && base ? coveragePct(base, requirement) : null,
    requirement_kg_ha: requirement,
    has_doses: hasDoses,
    program_columns: doses.columns,
    program_stages: doses.stages,
    preferred_materials: program.generationMeta && Array.isArray(program.generationMeta.preferredMaterials) ? program.generationMeta.preferredMaterials : [],
    note: hasDoses
      ? 'Programa de fertirriego con dosis. El agua y la base ya están restadas de lo que cubren los fertilizantes. Revisa faltantes antes de usarlo.'
      : linked
        ? 'Programa granular traído. Esos kg/ha son el aporte de base de este proyecto. No se copiaron las aplicaciones granulares. El % de la tabla de Dinámica compara el fertilizante de fertirriego con esta base, sin el agua.'
        : apps.length
          ? 'Hay programa granular en este proyecto. Se trae solo si el usuario lo pide.'
          : 'Este proyecto no tiene programa granular. No se inventa base.'
  };
}

async function catalogForUser(supabase, userId, data) {
  const loaded = await catalog.loadProfileCatalog(supabase, userId);
  if (!loaded.ok) return loaded;
  const merged = catalog.mergeCatalog(loaded.fertiBlob, loaded.hydroBlob, catalog.projectCustomItems(data || {}));
  return { ok: true, items: merged.items, fertiBlob: loaded.fertiBlob, hydroBlob: loaded.hydroBlob };
}

async function showMyFertirriegoProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await ferti.loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;
  const catalogLoaded = await catalogForUser(loaded.supabase, gate.userId, loaded.row.data || {});
  if (!catalogLoaded.ok) return catalogLoaded;
  const view = buildProgramView(loaded.row.data || {}, loaded.row.name || loaded.row.title, customLoaded.custom, catalogLoaded.items);
  return {
    ok: true,
    message: view.has_doses
      ? 'Programa de fertirriego de ' + (view.project || 'este proyecto') + ', con dosis.'
      : view.granular_program_linked
        ? 'Programa de fertirriego de ' + (view.project || 'este proyecto') + '. La base granular ya está traída.'
        : view.note,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_PROGRAM_VIEW_URI
  };
}

async function updateMyFertirriegoProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const customLoaded = await ferti.loadCustom(loaded.supabase, gate.userId);
  if (!customLoaded.ok) return customLoaded;

  const soilBlock = require('./public-mcp-soil-bring').programSoilBlock(loaded.row.data || {}, 'fertirriego');
  if (soilBlock) return { ok: false, error: soilBlock };

  const propose = p.propuesta_automatica === true || p.propuesta === true;
  const bring = p.traer_base === true || p.traer_programa_granular === true;
  const manual = hasManualEdit(p);
  if ((propose && (bring || manual)) || (bring && manual)) {
    return { ok: false, error: 'Haz un cambio a la vez: traer la base, armar la propuesta, o editar el programa a mano.' };
  }
  if (manual) {
    const catalogLoaded = await catalogForUser(loaded.supabase, gate.userId, loaded.row.data || {});
    if (!catalogLoaded.ok) return catalogLoaded;
    const edited = applyManualProgramEdit(
      loaded.row.data || {},
      catalogLoaded.items,
      catalogLoaded.fertiBlob,
      catalogLoaded.hydroBlob,
      p
    );
    if (!edited.ok) return edited;
    const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
    const fertiData = data.fertirriego && typeof data.fertirriego === 'object' ? Object.assign({}, data.fertirriego) : {};
    fertiData.program = edited.program;
    data.fertirriego = fertiData;
    data.fertirriegoProgram = edited.program;
    if (edited.curve) {
      const calculators = data.calculators && typeof data.calculators === 'object' ? Object.assign({}, data.calculators) : {};
      calculators.extraccionEtapa = edited.curve;
      data.calculators = calculators;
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
    const view = buildProgramView(persisted.row.data || data, persisted.row.name || persisted.row.title, customLoaded.custom, catalogLoaded.items);
    return {
      ok: true,
      message: 'Quedó editado el programa de fertirriego.' + (edited.notes.length ? ' ' + edited.notes.join(' ') : '') + ' Revisa faltantes y compatibilidad.',
      view: view,
      _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_PROGRAM_VIEW_URI
    };
  }
  if (propose) {
    const catalogLoaded = await catalogForUser(loaded.supabase, gate.userId, loaded.row.data || {});
    if (!catalogLoaded.ok) return catalogLoaded;
    const built = buildAutomaticProgram(
      loaded.row.data || {},
      customLoaded.custom,
      catalogLoaded.items,
      catalogLoaded.fertiBlob,
      p.fertilizantes != null ? p.fertilizantes : p.preferidos,
      catalogLoaded.hydroBlob
    );
    if (!built.ok) return built;
    const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
    const fertiData = data.fertirriego && typeof data.fertirriego === 'object' ? Object.assign({}, data.fertirriego) : {};
    const program = fertiData.program && typeof fertiData.program === 'object' ? Object.assign({}, fertiData.program) : {};
    const depths = laminaOf(data, program);
    program.weeks = built.weeks;
    program.columns = built.columns;
    program.timeUnit = built.axis;
    program.chartWaterByStageM3ha = depths.slice(0, built.weeks.length);
    program.chartLockedColumnIds = built.columns.filter((col) => /^acido_/i.test(col.materialId)).map((col) => col.id);
    program.generationMeta = {
      generatorVersion: 4,
      generatedAt: new Date().toISOString(),
      distributionFingerprint: built.fingerprint,
      distributionUpdatedAt: Number(built.curve.updatedAt) || 0,
      distributionSnapshot: built.curve,
      preferredMaterials: built.preferred,
      axis: built.axis,
      stageCount: built.weeks.length,
      targetsByStage: built.generated.stages.map((stage) => stage.target),
      diagnostics: built.generated.stages.map((stage) => ({
        name: stage.name,
        target: stage.target,
        water: stage.water,
        base: stage.base,
        supplied: stage.supplied,
        remaining: stage.remaining,
        excess: stage.excess,
        unresolved: stage.unresolved.slice()
      }))
    };
    program.timestamp = new Date().toISOString();
    fertiData.program = program;
    data.fertirriego = fertiData;
    if (data.fertirriegoProgram && typeof data.fertirriegoProgram === 'object') {
      data.fertirriegoProgram = Object.assign({}, data.fertirriegoProgram, program);
    } else {
      data.fertirriegoProgram = program;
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
    const view = buildProgramView(persisted.row.data || data, persisted.row.name || persisted.row.title, customLoaded.custom, catalogLoaded.items);
    const names = built.columns.map((col) => col.name).join(', ');
    let message = 'Quedó la propuesta automática del programa. Fertilizantes: ' + names + '.';
    if (built.preferred.length) message += ' Primero entraron los fertilizantes que pediste; el resto lo completó la lógica del botón.';
    else message += ' Se usó la lógica del botón y el catálogo soluble.';
    if (built.acid_waiting_lamina) message += ' El análisis de agua trae ácido, y la dosis entra cuando esté la lámina de cada etapa.';
    if (built.generated.hasUnresolved) message += ' Quedaron faltantes para revisar.';
    message += ' Revisa compatibilidad y dosis antes de usarla.';
    return {
      ok: true,
      message: message,
      view: view,
      _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_PROGRAM_VIEW_URI
    };
  }
  if (!bring) {
    return {
      ok: false,
      error: 'Para traer la base, pide traer el programa granular. Para armar dosis, pide la propuesta automática del programa. No se copia el programa granular dentro de fertirriego.'
    };
  }

  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const granular = granularProgramOf(data);
  if (!granular || !Array.isArray(granular.applications) || !granular.applications.length) {
    return { ok: false, error: 'Este proyecto no tiene programa granular guardado. No se inventa la base.' };
  }

  const contribution = aggregateGranularProgramContribution(granular);
  const fertiData = data.fertirriego && typeof data.fertirriego === 'object' ? Object.assign({}, data.fertirriego) : {};
  const program = fertiData.program && typeof fertiData.program === 'object' ? Object.assign({}, fertiData.program) : {};
  program.baseContribution = contribution;
  program.granularProgramLinked = true;
  program.timestamp = new Date().toISOString();
  fertiData.program = program;
  data.fertirriego = fertiData;
  if (data.fertirriegoProgram && typeof data.fertirriegoProgram === 'object') {
    data.fertirriegoProgram = Object.assign({}, data.fertirriegoProgram, {
      baseContribution: contribution,
      granularProgramLinked: true,
      timestamp: program.timestamp
    });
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
  const catalogLoaded = await catalogForUser(persisted.supabase || loaded.supabase, gate.userId, persisted.row.data || data);
  const view = buildProgramView(
    persisted.row.data || data,
    persisted.row.name || persisted.row.title,
    customLoaded.custom,
    catalogLoaded.ok ? catalogLoaded.items : []
  );
  return {
    ok: true,
    message:
      'Quedó traído el programa granular de este proyecto. El aporte de base es N ' +
      contribution.N +
      ' kg/ha, P2O5 ' +
      contribution.P2O5 +
      ' kg/ha y K2O ' +
      contribution.K2O +
      ' kg/ha. Esos kg se restan del requerimiento. No se copiaron las aplicaciones granulares al programa de fertirriego.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FERTIRRIEGO_PROGRAM_VIEW_URI
  };
}

module.exports = {
  aggregateGranularProgramContribution,
  buildAutomaticProgram,
  applyManualProgramEdit,
  buildProgramView,
  showMyFertirriegoProgram,
  updateMyFertirriegoProgram
};
