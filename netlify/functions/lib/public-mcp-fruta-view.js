'use strict';

const write = require('./public-mcp-write');
const fruta = require('./public-mcp-fruta-lab');

const COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#db2777', '#0891b2'];

function labelOf(analysis, index) {
  const title = analysis && (analysis.title || analysis.name) ? String(analysis.title || analysis.name).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis ' + (index + 1);
}

function buildFrutaView(list, projectName, params) {
  const analyses = (Array.isArray(list) ? list : [])
    .filter(function (row) { return row && typeof row === 'object'; })
    .map(function (row) { return fruta.prepareFrutaReport(null, row); });
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  const vista = params && params.vista === 'tabla' ? 'tabla' : params && params.vista === 'grafica' ? 'grafica' : 'ambas';
  const reports = analyses.map(function (analysis, index) {
    return {
      id: analysis.id || null,
      title: analysis.title || analysis.name || null,
      date: analysis.date || null,
      label: labelOf(analysis, index),
      color: COLORS[index % COLORS.length],
      readout: fruta.frutaReadout(analysis)
    };
  });
  const focus = reports.find(function (row) { return focusId && String(row.id) === focusId; }) || reports[0] || null;
  function block(id, title, group, chart) {
    const sample = (reports[0] && reports[0].readout[group]) || [];
    return {
      id: id,
      title: title,
      chart: chart,
      rows: sample.map(function (item) {
        return {
          label: item.label,
          unit: item.unit,
          values: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === item.key; });
            return found ? found.value : null;
          }),
          optima: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === item.key; });
            return found ? found.optimal : null;
          }),
          iccs: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === item.key; });
            return found ? found.icc_percent : null;
          })
        };
      })
    };
  }
  return {
    kind: 'fruta_analysis',
    project: projectName || null,
    vista: vista,
    compare: analyses.length >= 2,
    focus_id: focus ? focus.id : null,
    reports: reports,
    blocks: [
      block('macros', 'Macros (%)', 'macros', 'line'),
      block('micros', 'Micros (ppm)', 'micros', 'line'),
      block('calidad', 'Calidad', 'calidad', 'bar'),
      block('calcio', 'Calcio fruta', 'calcio', 'bar')
    ],
    note: 'Cada columna es un análisis de fruta del mismo proyecto. ICC = ((valor − óptimo) / óptimo) × 100. Gráficas: macros y micros en línea; calidad y calcio en barras. No se mezcla con foliar.'
  };
}

async function showMyFrutaAnalysis(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(data.frutaAnalyses) ? data.frutaAnalyses : [];
  if (!list.length) return { ok: false, error: 'Este proyecto todavía no tiene análisis de fruta.' };
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  if (focusId && !list.some(function (row) { return row && String(row.id) === focusId; })) {
    return { ok: false, error: 'analysis_id no está en los análisis de fruta de este proyecto.' };
  }
  const view = buildFrutaView(list, loaded.row.name || loaded.row.title, params || {});
  const focus = focusId
    ? list.find(function (row) { return row && String(row.id) === focusId; })
    : list[0];
  return {
    ok: true,
    message: view.reports.length >= 2
      ? 'Comparación de ' + view.reports.length + ' análisis de fruta del proyecto, con ICC.'
      : 'Análisis de fruta listo para mostrar, con ICC, calidad y calcio.',
    analisis: fruta.frutaReadout(focus),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FRUTA_ANALYSIS_VIEW_URI
  };
}

module.exports = {
  buildFrutaView,
  showMyFrutaAnalysis
};
