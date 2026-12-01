/**
 * Background: enriquece Radar Edáfico (todas las profundidades + Q05/Q95 + agua).
 * Netlify: respuesta 202 inmediata; corre hasta ~15 min según plan.
 *
 * Body: { project_id, user_id, polygon_hash? }
 */

'use strict';

const { getServiceSupabase } = require('./lib/chat-credits');
const {
  queryPolygonSoilGrids,
  normalizePolygon,
  polygonHash
} = require('./lib/soilgrids');

exports.handler = async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, body: '' };
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, body: 'bad json' };
  }

  const projectId = body.project_id != null ? String(body.project_id).trim() : '';
  const userId = body.user_id != null ? String(body.user_id).trim() : '';
  if (!projectId || !userId) {
    return { statusCode: 400, body: 'missing ids' };
  }

  const service = getServiceSupabase();
  if (!service) return { statusCode: 500, body: 'no supabase' };

  const { data: proj, error: projErr } = await service
    .from('projects')
    .select('id, user_id, data')
    .eq('id', projectId)
    .maybeSingle();

  if (projErr || !proj || proj.user_id !== userId) {
    return { statusCode: 404, body: 'project' };
  }

  const loc = proj.data && proj.data.location ? proj.data.location : null;
  const ring = normalizePolygon(loc && loc.polygon);
  if (ring.length < 3) return { statusCode: 400, body: 'no polygon' };

  const expectedHash = body.polygon_hash ? String(body.polygon_hash) : null;
  const currentHash = polygonHash(ring);
  if (expectedHash && expectedHash !== currentHash) {
    return { statusCode: 200, body: 'polygon changed; skip' };
  }

  try {
    const result = await queryPolygonSoilGrids(ring, {
      includeWater: true,
      quantiles: true,
      timeoutMs: 25000,
      concurrency: 6,
      methodHint: 'wcs_polygon_pixels_enriched'
    });
    const payload = Object.assign({}, result, {
      project_id: projectId,
      updated_at: new Date().toISOString(),
      enriched_at: new Date().toISOString(),
      enrich_pending: false,
      warnings: [].concat(result.warnings || [], [
        'Consulta WCS completa (12 propiedades × 6 profundidades × Q05/Q50/Q95; píxeles del polígono).'
      ])
    });
    const nextData = Object.assign({}, proj.data || {}, { radarEdafico: payload });
    const { error: upErr } = await service
      .from('projects')
      .update({ data: nextData })
      .eq('id', projectId)
      .eq('user_id', userId);
    if (upErr) {
      console.warn('radar-edafico-background save', upErr.message);
      return { statusCode: 500, body: upErr.message };
    }
    return { statusCode: 200, body: 'ok' };
  } catch (e) {
    console.warn('radar-edafico-background', e && e.message ? e.message : e);
    return { statusCode: 502, body: String(e && e.message ? e.message : e) };
  }
};
