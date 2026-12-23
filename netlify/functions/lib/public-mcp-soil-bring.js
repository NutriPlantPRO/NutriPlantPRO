'use strict';

/**
 * Si el proyecto ya tiene análisis de suelo del usuario, el requerimiento
 * de granular y el de fertirriego no se cierran sin traerlo.
 * El reporte de ejemplo sa_ejemplo no se trae solo.
 */

function soilAnalysesOf(data) {
  const list = data && Array.isArray(data.soilAnalyses) ? data.soilAnalyses : [];
  return list.filter((row) => row && typeof row === 'object');
}

function isExampleSoil(row) {
  return !!(row && String(row.id || '') === 'sa_ejemplo');
}

function userSoilAnalyses(data) {
  return soilAnalysesOf(data).filter((row) => row.id && !isExampleSoil(row));
}

function soilLabel(analysis, index) {
  const title = analysis && analysis.title ? String(analysis.title).trim() : '';
  const date = analysis && analysis.date ? String(analysis.date).trim() : '';
  if (title && date) return title + ' · ' + date;
  if (title) return title;
  if (date) return 'Análisis · ' + date;
  return 'Análisis de suelo #' + ((index || 0) + 1);
}

function soilListText(rows) {
  return rows.map((row, index) => soilLabel(row, index)).join('; ');
}

function requirementOf(data, moduleName) {
  if (moduleName === 'granular') {
    if (data && data.granular && data.granular.requirements && typeof data.granular.requirements === 'object') {
      return data.granular.requirements;
    }
    return data && data.granularRequirements && typeof data.granularRequirements === 'object' ? data.granularRequirements : {};
  }
  if (data && data.fertirriego && data.fertirriego.requirements && typeof data.fertirriego.requirements === 'object') {
    return data.fertirriego.requirements;
  }
  return data && data.fertirriegoRequirements && typeof data.fertirriegoRequirements === 'object' ? data.fertirriegoRequirements : {};
}

function broughtSoilId(req) {
  const id = req && req.soilAnalysisId ? String(req.soilAnalysisId).trim() : '';
  if (!id || id === 'sa_ejemplo') return '';
  return id;
}

function explicitSoilChoice(params) {
  const p = params || {};
  const bring = p.traer_analisis != null ? p.traer_analisis : p.analisis_suelo;
  return p.quitar_analisis === true || bring === '';
}

function applyAutoSoilBring(data, req, params, moduleName) {
  if (explicitSoilChoice(params)) return { ok: true, req: req };
  if (broughtSoilId(req)) return { ok: true, req: req };
  const soils = userSoilAnalyses(data);
  if (!soils.length) return { ok: true, req: req };
  if (soils.length === 1) {
    req.soilAnalysisId = String(soils[0].id);
    req.adjustmentsAuto = false;
    if (moduleName === 'fertirriego') req.soilAdjManual = [];
    return { ok: true, req: req, brought: soils[0] };
  }
  return {
    ok: false,
    error:
      'Este proyecto tiene más de un análisis de suelo. Trae uno con traer_analisis antes de cerrar el requerimiento. Los de este proyecto: ' +
      soilListText(soils) +
      '.'
  };
}

function pendingSoilMessage(data, moduleName) {
  const soils = userSoilAnalyses(data);
  if (!soils.length) return '';
  if (broughtSoilId(requirementOf(data, moduleName))) return '';
  if (soils.length === 1) {
    return 'Este requerimiento todavía no trae el análisis de suelo ' + soilLabel(soils[0], 0) + '.';
  }
  return 'Este requerimiento todavía no trae el análisis de suelo. Los de este proyecto: ' + soilListText(soils) + '.';
}

function programSoilBlock(data, moduleName) {
  const pending = pendingSoilMessage(data, moduleName);
  if (!pending) return '';
  const where = moduleName === 'granular' ? 'granular' : 'fertirriego';
  return pending + ' Tráelo en el requerimiento de ' + where + ' con traer_analisis antes del programa.';
}

module.exports = {
  userSoilAnalyses,
  soilLabel,
  applyAutoSoilBring,
  pendingSoilMessage,
  programSoilBlock
};
