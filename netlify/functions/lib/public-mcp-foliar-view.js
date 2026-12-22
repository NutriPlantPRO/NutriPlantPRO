'use strict';

const write = require('./public-mcp-write');
const foliar = require('./public-mcp-foliar-lab');

const COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#db2777', '#0891b2'];

function labelOf(analysis, index) {
  const title = analysis && (analysis.title || analysis.name) ? String(analysis.title || analysis.name).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis ' + (index + 1);
}

function buildFoliarView(list, projectName, params) {
  const analyses = (Array.isArray(list) ? list : [])
    .filter(function (row) { return row && typeof row === 'object'; })
    .map(function (row) { return foliar.prepareFoliarReport(null, row); });
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  const vista = params && params.vista === 'tabla' ? 'tabla' : params && params.vista === 'grafica' ? 'grafica' : 'ambas';
  const reports = analyses.map(function (analysis, index) {
    return {
      id: analysis.id || null,
      title: analysis.title || analysis.name || null,
      date: analysis.date || null,
      label: labelOf(analysis, index),
      color: COLORS[index % COLORS.length],
      readout: foliar.foliarReadout(analysis)
    };
  });
  const focus = reports.find(function (row) { return focusId && String(row.id) === focusId; }) || reports[0] || null;
  function elementBlock(id, title, group, chart) {
    const keys = group === 'macros' ? foliar.MACRO_KEYS : foliar.MICRO_KEYS;
    return {
      id: id,
      title: title,
      chart: chart,
      rows: keys.map(function (key) {
        return {
          label: key,
          unit: group === 'macros' ? '%' : 'ppm',
          values: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === key; });
            return found ? found.value : null;
          }),
          optima: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === key; });
            return found ? found.optimal : null;
          }),
          dops: reports.map(function (report) {
            const found = (report.readout[group] || []).find(function (row) { return row.key === key; });
            return found ? found.dop_percent : null;
          })
        };
      })
    };
  }
  const ratioIds = (reports[0] && reports[0].readout.ratios) || [];
  const blocks = [
    elementBlock('macros', 'Macros (% MS)', 'macros', 'candle'),
    elementBlock('micros', 'Micros (ppm)', 'micros', 'candle'),
    {
      id: 'ratios',
      title: 'Relaciones nutrimentales',
      chart: null,
      rows: ratioIds.map(function (ratio) {
        return {
          label: ratio.label,
          unit: '',
          values: reports.map(function (report) {
            const found = (report.readout.ratios || []).find(function (row) { return row.id === ratio.id; });
            return found ? found.actual : null;
          }),
          ideals: reports.map(function (report) {
            const found = (report.readout.ratios || []).find(function (row) { return row.id === ratio.id; });
            return found ? found.ideal : null;
          }),
          dops: reports.map(function (report) {
            const found = (report.readout.ratios || []).find(function (row) { return row.id === ratio.id; });
            return found ? found.dop_percent : null;
          })
        };
      })
    }
  ];
  return {
    kind: 'foliar_analysis',
    project: projectName || null,
    vista: vista,
    compare: analyses.length >= 2,
    focus_id: focus ? focus.id : null,
    reports: reports,
    blocks: blocks,
    note: 'DOP = ((valor − óptimo) / óptimo) × 100. Cada columna usa el óptimo de ese reporte. Las velas van en % del óptimo. La franja verde es DOP ±10 %. Las relaciones van en tabla.'
  };
}

async function showMyFoliarAnalysis(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(data.foliarAnalyses) ? data.foliarAnalyses : [];
  if (!list.length) return { ok: false, error: 'Este proyecto todavía no tiene análisis foliar.' };
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  if (focusId && !list.some(function (row) { return row && String(row.id) === focusId; })) {
    return { ok: false, error: 'analysis_id no está en los análisis foliares de este proyecto.' };
  }
  const view = buildFoliarView(list, loaded.row.name || loaded.row.title, params || {});
  const focus = focusId
    ? list.find(function (row) { return row && String(row.id) === focusId; })
    : list[0];
  return {
    ok: true,
    message: view.reports.length >= 2
      ? 'Comparación de ' + view.reports.length + ' análisis foliares del proyecto, con DOP, relaciones y velas.'
      : 'Análisis foliar listo para mostrar, con DOP, estado y relaciones.',
    analisis: foliar.foliarReadout(focus),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FOLIAR_ANALYSIS_VIEW_URI
  };
}

module.exports = {
  buildFoliarView,
  showMyFoliarAnalysis
};
