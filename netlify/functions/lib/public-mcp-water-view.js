'use strict';

const write = require('./public-mcp-write');
const water = require('./public-mcp-water-lab');

const COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#db2777', '#0891b2'];

function labelOf(analysis, index) {
  const title = analysis && (analysis.title || analysis.name) ? String(analysis.title || analysis.name).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis ' + (index + 1);
}

function buildWaterView(list, projectName, params) {
  const analyses = (Array.isArray(list) ? list : [])
    .filter(function (row) { return row && typeof row === 'object'; })
    .map(function (row) { return water.prepareWaterReport(row, {}); });
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  const vista = params && params.vista === 'tabla' ? 'tabla' : params && params.vista === 'grafica' ? 'grafica' : 'ambas';
  const reports = analyses.map(function (analysis, index) {
    const readout = water.waterReadout(analysis);
    return {
      id: analysis.id || null,
      title: analysis.title || analysis.name || null,
      date: analysis.date || null,
      label: labelOf(analysis, index),
      color: COLORS[index % COLORS.length],
      readout: readout
    };
  });
  const focus = reports.find(function (row) { return focusId && String(row.id) === focusId; }) || reports[0] || null;
  function values(read) {
    return analyses.map(read);
  }
  const anionRows = [
    { key: 'no3', label: 'N-NO₃' },
    { key: 'po4', label: 'P' },
    { key: 'so4', label: 'S-SO₄' },
    { key: 'cl', label: 'Cl' },
    { key: 'hco3', label: 'HCO₃' },
    { key: 'co3', label: 'CO₃' }
  ];
  const blocks = [
    {
      id: 'general',
      title: 'General (CE / pH / RAS)',
      chart: null,
      rows: [
        { label: 'CE', unit: 'dS/m', values: values(function (row) { return water.num(row.general && row.general.ce); }) },
        { label: 'pH', unit: '', values: values(function (row) { return water.num(row.general && row.general.ph); }) },
        { label: 'RAS', unit: '', values: values(function (row) { return water.num(row.general && row.general.ras); }) },
        { label: 'Volumen', unit: 'm³', values: values(function (row) { return water.num(row.m3Riego); }) }
      ]
    },
    {
      id: 'cations_ppm',
      title: 'Cationes (ppm)',
      chart: 'line',
      rows: water.CATION_KEYS.map(function (key) {
        return { label: key.toUpperCase(), unit: 'ppm', values: values(function (row) { return water.num(row.cations && row.cations[key + '_ppm']); }) };
      })
    },
    {
      id: 'cations_meq',
      title: 'Cationes (meq/L)',
      chart: null,
      rows: water.CATION_KEYS.map(function (key) {
        return { label: key.toUpperCase(), unit: 'meq/L', values: values(function (row) { return water.num(row.cations && row.cations[key + '_meq']); }) };
      })
    },
    {
      id: 'anions_ppm',
      title: 'Aniones (ppm)',
      chart: 'line',
      rows: anionRows.map(function (row) {
        return { label: row.label, unit: 'ppm', values: values(function (analysis) { return water.num(analysis.anions && analysis.anions[row.key + '_ppm']); }) };
      })
    },
    {
      id: 'anions_meq',
      title: 'Aniones (meq/L)',
      chart: null,
      rows: anionRows.map(function (row) {
        return { label: row.label, unit: 'meq/L', values: values(function (analysis) { return water.num(analysis.anions && analysis.anions[row.key + '_meq']); }) };
      })
    },
    {
      id: 'micros',
      title: 'Micros (ppm)',
      chart: 'line',
      rows: water.MICRO_KEYS.map(function (key) {
        return { label: key.toUpperCase(), unit: 'ppm', values: values(function (row) { return water.num(row.micros && row.micros[key]); }) };
      })
    }
  ];
  return {
    kind: 'water_analysis',
    project: projectName || null,
    vista: vista,
    compare: analyses.length >= 2,
    focus_id: focus ? focus.id : null,
    reports: reports,
    blocks: blocks,
    note: 'Cada columna es un análisis de agua del mismo proyecto. Gráficas de línea: cationes ppm, aniones ppm y micros. CE, pH, RAS, meq y volumen van en tabla. kg = ppm × m³ / 1000.'
  };
}

async function showMyWaterAnalysis(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(data.aguaAnalyses) ? data.aguaAnalyses : [];
  if (!list.length) return { ok: false, error: 'Este proyecto todavía no tiene análisis de agua.' };
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  if (focusId && !list.some(function (row) { return row && String(row.id) === focusId; })) {
    return { ok: false, error: 'analysis_id no está en los análisis de agua de este proyecto.' };
  }
  const view = buildWaterView(list, loaded.row.name || loaded.row.title, params || {});
  const focus = focusId
    ? list.find(function (row) { return row && String(row.id) === focusId; })
    : list[0];
  return {
    ok: true,
    message: view.reports.length >= 2
      ? 'Comparación de ' + view.reports.length + ' análisis de agua del proyecto, con kg y ácido.'
      : 'Análisis de agua listo para mostrar, con volumen, kg y dosis de ácido.',
    analisis: water.waterReadout(focus),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').WATER_ANALYSIS_VIEW_URI
  };
}

module.exports = {
  buildWaterView,
  showMyWaterAnalysis
};
