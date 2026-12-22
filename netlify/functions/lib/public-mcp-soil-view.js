'use strict';

/**
 * Vista de Análisis → Suelo para ChatGPT.
 * Relaciones de cationes y comparación de los reportes del mismo proyecto.
 */

const write = require('./public-mcp-write');
const soilLab = require('./public-mcp-soil-lab');

const COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#dc2626', '#4f46e5', '#059669'];

const CYCLE_LABELS = {
  mo: 'MO',
  nNo3: 'N-NO₃',
  p: 'P',
  k: 'K',
  ca: 'Ca',
  mg: 'Mg',
  na: 'Na',
  s: 'S',
  fe: 'Fe',
  mn: 'Mn',
  b: 'B',
  zn: 'Zn',
  cu: 'Cu',
  moly: 'Mo',
  al: 'Al'
};

const BLOCKS = [
  {
    id: 'ph',
    title: 'pH',
    chart: null,
    rows: [
      { path: 'phSection.ph', label: 'pH', unit: '' },
      { path: 'phSection.phBuffer', label: 'pH Buffer', unit: '' }
    ]
  },
  {
    id: 'physical',
    title: 'Físicos / salinidad / MO',
    chart: null,
    rows: [
      { path: 'phSection.totalCarbonates', label: 'Carbonatos totales', unit: '%' },
      { path: 'phSection.salinity', label: 'CE', unit: 'dS/m' },
      { path: 'physical.saturationPoint', label: 'Punto saturación', unit: '%' },
      { path: 'physical.fieldCapacity', label: 'Capacidad de campo', unit: '%' },
      { path: 'physical.wiltingPoint', label: 'Punto marchitez', unit: '%' },
      { path: 'physical.bulkDensity', label: 'Densidad aparente', unit: 'g/cm³' },
      { path: 'physical.hydraulicConductivity', label: 'Cond. hidráulica', unit: 'cm/h' },
      { path: 'fertility.mo', label: 'MO', unit: '%' }
    ]
  },
  {
    id: 'macros',
    title: 'Macros (ppm)',
    chart: 'line',
    rows: [
      { path: 'fertility.nNo3', label: 'N-NO₃', unit: 'ppm' },
      { path: 'fertility.p', label: 'P', unit: 'ppm' },
      { path: 'fertility.k', label: 'K', unit: 'ppm' },
      { path: 'fertility.ca', label: 'Ca', unit: 'ppm' },
      { path: 'fertility.mg', label: 'Mg', unit: 'ppm' },
      { path: 'fertility.na', label: 'Na', unit: 'ppm' },
      { path: 'fertility.s', label: 'S', unit: 'ppm' }
    ]
  },
  {
    id: 'micros',
    title: 'Micros (ppm)',
    chart: 'line',
    rows: [
      { path: 'fertility.fe', label: 'Fe', unit: 'ppm' },
      { path: 'fertility.mn', label: 'Mn', unit: 'ppm' },
      { path: 'fertility.b', label: 'B', unit: 'ppm' },
      { path: 'fertility.zn', label: 'Zn', unit: 'ppm' },
      { path: 'fertility.cu', label: 'Cu', unit: 'ppm' },
      { path: 'fertility.moly', label: 'Mo', unit: 'ppm' },
      { path: 'fertility.al', label: 'Al', unit: 'ppm' }
    ]
  },
  {
    id: 'cec_pct',
    title: '% saturación CIC',
    chart: 'bar',
    rows: [
      { pct: 'ca', label: '% Ca', unit: '%' },
      { pct: 'mg', label: '% Mg', unit: '%' },
      { pct: 'k', label: '% K', unit: '%' },
      { pct: 'na', label: '% Na', unit: '%' }
    ]
  },
  {
    id: 'cations',
    title: 'Cationes (meq) / CIC',
    chart: null,
    rows: [
      { path: 'cations.ca', label: 'Ca', unit: 'meq' },
      { path: 'cations.mg', label: 'Mg', unit: 'meq' },
      { path: 'cations.k', label: 'K', unit: 'meq' },
      { path: 'cations.na', label: 'Na', unit: 'meq' },
      { path: 'cations.cic', label: 'CIC', unit: 'meq' }
    ]
  },
  {
    id: 'ratios',
    title: 'Relaciones',
    chart: null,
    rows: [
      { ratio: 'ca_mg', label: 'Ca/Mg', unit: '', ideal: 6 },
      { ratio: 'mg_k', label: 'Mg/K', unit: '', ideal: 3.5 },
      { ratio: 'ca_mg_k', label: '(Ca+Mg)/K', unit: '', ideal: 18 },
      { ratio: 'ca_k', label: 'Ca/K', unit: '', ideal: 14 }
    ]
  }
];

function num(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function pathValue(obj, path) {
  return String(path || '')
    .split('.')
    .reduce(function (acc, key) {
      if (!acc || acc[key] == null || acc[key] === '') return null;
      return acc[key];
    }, obj);
}

function labelOf(analysis, index) {
  const title = analysis && (analysis.title || analysis.name) ? String(analysis.title || analysis.name).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis ' + (index + 1);
}

function methodSet(list, key) {
  const seen = {};
  list.forEach(function (row) {
    const fert = row.fertility || {};
    const value = fert[key] ? String(fert[key]) : '';
    if (value) seen[value] = true;
  });
  return Object.keys(seen);
}

function buildSoilView(list, projectName, params) {
  const analyses = Array.isArray(list) ? list.filter(function (row) { return row && typeof row === 'object'; }) : [];
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  const vista = params && params.vista === 'tabla' ? 'tabla' : params && params.vista === 'grafica' ? 'grafica' : 'ambas';
  const reports = analyses.map(function (analysis, index) {
    const ratios = soilLab.ratiosReadout(analysis);
    const pct = soilLab.cationPctReadout(analysis);
    const kgHa = soilLab.kgHaPack(analysis);
    return {
      id: analysis.id || null,
      title: analysis.title || analysis.name || null,
      date: analysis.date || null,
      label: labelOf(analysis, index),
      color: COLORS[index % COLORS.length],
      example: analysis.id === 'sa_ejemplo',
      p_method: analysis.fertility && analysis.fertility.pMethod ? analysis.fertility.pMethod : null,
      micro_method: analysis.fertility && analysis.fertility.microMethod ? analysis.fertility.microMethod : null,
      b_method: analysis.fertility && analysis.fertility.bMethod ? analysis.fertility.bMethod : null,
      ratios: ratios,
      pct_cic: pct,
      kg_ha: kgHa
    };
  });
  const focus = reports.find(function (row) { return focusId && row.id === focusId; }) || reports[0] || null;
  const cycleKeys = soilLab.FERT_KEYS;
  function cycleBlock(id, title, field) {
    return {
      id: id,
      title: title,
      chart: null,
      rows: cycleKeys.map(function (key) {
        return {
          label: CYCLE_LABELS[key] || key,
          unit: field === 'cycle_factor_pct' || field === 'sufficiency_pct' ? '%' : 'kg/ha',
          values: reports.map(function (report) {
            const row = report.kg_ha && report.kg_ha.nutrients ? report.kg_ha.nutrients[key] : null;
            return row && row[field] != null ? row[field] : null;
          })
        };
      })
    };
  }
  const blocks = BLOCKS.map(function (block) {
    return {
      id: block.id,
      title: block.title,
      chart: block.chart,
      rows: block.rows.map(function (row) {
        const values = analyses.map(function (analysis) {
          if (row.ratio) {
            const pack = soilLab.ratiosReadout(analysis);
            return pack[row.ratio] ? pack[row.ratio].value : null;
          }
          if (row.pct) {
            const pct = soilLab.cationPctReadout(analysis);
            return pct[row.pct];
          }
          if (row.path === 'cations.cic') {
            const saved = num(pathValue(analysis, row.path));
            if (saved != null) return saved;
            const cat = analysis.cations || {};
            const keys = ['ca', 'mg', 'k', 'na', 'al', 'h'];
            let sum = 0;
            let any = false;
            keys.forEach(function (key) {
              const v = num(cat[key]);
              if (v != null) any = true;
              sum += v == null ? 0 : v;
            });
            return any && sum > 0 ? Math.round(sum * 100) / 100 : null;
          }
          return num(pathValue(analysis, row.path));
        });
        return {
          label: row.label,
          unit: row.unit,
          ideal: row.ideal != null ? row.ideal : null,
          values: values
        };
      })
    };
  });
  const pMethods = methodSet(analyses, 'pMethod');
  const microMethods = methodSet(analyses, 'microMethod');
  const bMethods = methodSet(analyses, 'bMethod');
  const mixed = pMethods.length > 1 || microMethods.length > 1 || bMethods.length > 1;
  return {
    kind: 'soil_analysis',
    project: projectName || null,
    vista: vista,
    compare: analyses.length >= 2,
    focus_id: focus ? focus.id : null,
    reports: reports,
    blocks: blocks.concat([
      cycleBlock('cycle_factor', 'Factor considerado este ciclo', 'cycle_factor_pct'),
      cycleBlock('considered', 'Diferencia considerada', 'considered_kg_ha')
    ]),
    method_warning: mixed
      ? 'Hay análisis con distinto método de extracción. Las ppm de P, micros o boro no se comparan 1 a 1.'
      : null,
    example_note: reports.some(function (row) { return row.example; })
      ? 'El reporte Rancho Agrícola Junio 2025 es el ejemplo de la plataforma, no un lab del usuario.'
      : null,
    note:
      'Relaciones desde meq. Ideal Ca/Mg 6, Mg/K 3.5, (Ca+Mg)/K 18, Ca/K 14. Semáforo ±5 % de esa referencia, mínimo 0.15. Macros y micros en línea. % saturación CIC en barras. pH, físicos, cationes y relaciones en tabla. Factor del ciclo: 10 % si la suficiencia es ≥ 50 %; 5 % si es menor. Diferencia considerada = kg/ha × factor / 100. Negativo = corregir este ciclo. Positivo = aporte potencial del suelo. Traer de análisis en granular y en fertirriego usa esa diferencia considerada, no el kg/ha completo. Al pasar a óxido, P, K, Ca, Mg y S se convierten. Req. ajustado = extracción total − diferencia considerada. Sin traer el análisis, esa fila queda igual a la extracción total.'
  };
}

async function showMySoilAnalysis(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(data.soilAnalyses) ? data.soilAnalyses : [];
  if (!list.length) {
    return { ok: false, error: 'Este proyecto todavía no tiene análisis de suelo.' };
  }
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  if (focusId && !list.some(function (row) { return row && String(row.id) === focusId; })) {
    return { ok: false, error: 'analysis_id no está en los análisis de suelo de este proyecto.' };
  }
  const view = buildSoilView(list, loaded.row.name || loaded.row.title, params || {});
  const count = view.reports.length;
  return {
    ok: true,
    message:
      count >= 2
        ? 'Comparación de ' + count + ' análisis de suelo del proyecto, con la diferencia considerada del ciclo, relaciones, tabla y gráficas.'
        : 'Análisis de suelo listo para mostrar, con el factor del ciclo y la diferencia considerada que traen granular y fertirriego.',
    analisis: soilLab.soilReadout(focusId ? list.find(function (row) { return row && String(row.id) === focusId; }) : list[0]),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').SOIL_ANALYSIS_VIEW_URI
  };
}

module.exports = {
  buildSoilView,
  showMySoilAnalysis
};
