'use strict';

/**
 * Vista de laboratorio de solución nutritiva o de extracto de pasta.
 * Cada tipo compara solo los reportes de su propia lista.
 */

const write = require('./public-mcp-write');
const fluid = require('./public-mcp-fluid-lab');

const COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#dc2626'];

function kindOf(labType) {
  const raw = String(labType || '').trim().toLowerCase();
  if (raw === 'extracto_pasta' || raw === 'pasta') return 'extracto_pasta';
  if (raw === 'solucion_nutritiva' || raw === 'sn' || raw === 'solucion') return 'solucion_nutritiva';
  return '';
}

function listKey(kind) {
  return kind === 'extracto_pasta' ? 'extractoPastaAnalyses' : 'solucionNutritivaAnalyses';
}

function labelOf(analysis, index) {
  const title = analysis && (analysis.title || analysis.name) ? String(analysis.title || analysis.name).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis ' + (index + 1);
}

function block(id, title, chart, rows, reports) {
  return {
    id: id,
    title: title,
    chart: chart,
    rows: rows.map(function (row) {
      return {
        label: row.label,
        unit: row.unit || 'ppm',
        ideal: null,
        values: reports.map(function (report) { return row.read(report); })
      };
    })
  };
}

function buildFluidView(list, projectName, labType, params) {
  const kind = kindOf(labType);
  const analyses = (Array.isArray(list) ? list : [])
    .filter(function (row) { return row && typeof row === 'object'; })
    .map(function (row) { return fluid.prepareFluidReport(row, {}, kind); });
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  const vista = params && params.vista === 'tabla' ? 'tabla' : params && params.vista === 'grafica' ? 'grafica' : 'ambas';
  const reports = analyses.map(function (analysis, index) {
    const readout = fluid.fluidReadout(analysis, kind);
    return {
      id: analysis.id || null,
      title: analysis.title || analysis.name || null,
      date: analysis.date || null,
      label: labelOf(analysis, index),
      color: COLORS[index % COLORS.length],
      general: readout.general,
      micros: readout.micros,
      ratios: readout.ratios,
      cations: readout.cations,
      anions: readout.anions
    };
  });
  const focus = reports.find(function (row) { return focusId && String(row.id) === focusId; }) || reports[0] || null;
  const cationRows = fluid.CATION_KEYS.map(function (key) {
    return { label: key.toUpperCase(), read: function (report) { return fluid.num(report.cations && report.cations[key + '_ppm']); } };
  });
  const anionRows = fluid.ANION_KEYS.map(function (key) {
    return { label: key.toUpperCase(), read: function (report) { return fluid.num(report.anions && report.anions[key + '_ppm']); } };
  });
  const microRows = fluid.MICRO_KEYS.map(function (key) {
    return { label: key.toUpperCase(), read: function (report) { return fluid.num(report.micros && report.micros[key]); } };
  });
  const blocks = [
    block('cations_ppm', 'Cationes (ppm)', 'line', cationRows, analyses),
    block('anions_ppm', 'Aniones (ppm)', 'line', anionRows, analyses),
    block('micros', 'Micros (ppm)', 'line', microRows, analyses)
  ];
  if (kind === 'extracto_pasta') {
    blocks.push({
      id: 'ratios',
      title: 'Relaciones (meq/L)',
      chart: null,
      rows: [
        { key: 'no3_k', label: 'N-NO₃ / K' },
        { key: 'k_ca', label: 'K / Ca' },
        { key: 'k_mg', label: 'K / Mg' },
        { key: 'ca_mg', label: 'Ca / Mg' },
        { key: 'ca_na', label: 'Ca / Na' }
      ].map(function (row) {
        return {
          label: row.label,
          unit: '',
          ideal: null,
          values: analyses.map(function (analysis) {
            const ratios = fluid.pastaRatios(analysis);
            return ratios[row.key] ? ratios[row.key].value : null;
          })
        };
      })
    });
  }
  return {
    kind: 'fluid_analysis',
    lab_type: kind,
    title: kind === 'extracto_pasta' ? 'Extracto de pasta' : 'Solución nutritiva',
    project: projectName || null,
    vista: vista,
    compare: analyses.length >= 2,
    focus_id: focus ? focus.id : null,
    reports: reports,
    blocks: blocks,
    note: kind === 'extracto_pasta'
      ? 'Solo extracto de pasta de este proyecto. Micros en ppm. Diferencia = ppm − ideal. Relaciones desde meq/L.'
      : 'Solo solución nutritiva de este proyecto. No es el diseño de hidroponía. Micros en ppm. Diferencia = ppm − ideal.'
  };
}

async function showMyFluidAnalysis(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const kind = kindOf(params && params.lab_type);
  if (!kind) {
    return { ok: false, error: 'lab_type debe ser solucion_nutritiva o extracto_pasta. Van en carpetas separadas.' };
  }
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const list = Array.isArray(data[listKey(kind)]) ? data[listKey(kind)] : [];
  if (!list.length) {
    return {
      ok: false,
      error: kind === 'extracto_pasta'
        ? 'Este proyecto todavía no tiene análisis de extracto de pasta.'
        : 'Este proyecto todavía no tiene análisis de solución nutritiva.'
    };
  }
  const focusId = params && params.analysis_id ? String(params.analysis_id).trim() : '';
  if (focusId && !list.some(function (row) { return row && String(row.id) === focusId; })) {
    return { ok: false, error: 'analysis_id no está en esa lista de este proyecto.' };
  }
  const view = buildFluidView(list, loaded.row.name || loaded.row.title, kind, params || {});
  const count = view.reports.length;
  return {
    ok: true,
    message: count >= 2
      ? 'Comparación de ' + count + ' análisis de ' + view.title.toLowerCase() + ' del proyecto.'
      : view.title + ' lista para mostrar, con micros, ideal y diferencia.',
    analisis: focusId
      ? fluid.fluidReadout(list.find(function (row) { return row && String(row.id) === focusId; }), kind)
      : fluid.fluidReadout(list[0], kind),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').FLUID_ANALYSIS_VIEW_URI
  };
}

module.exports = {
  kindOf,
  buildFluidView,
  showMyFluidAnalysis
};
