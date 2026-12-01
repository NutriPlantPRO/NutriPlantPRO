/**
 * Radar Edáfico — SoilGrids (ISRIC) agregado al polígono del proyecto.
 *
 * Body JSON:
 *   action: "status" | "generate" | "refresh"
 *   project_id: string
 *   access_token | Authorization Bearer
 *   force?: boolean  (solo generate/refresh)
 */

'use strict';

const { assertProSubscription, getServiceSupabase } = require('./lib/chat-credits');
const {
  queryPolygonSoilGrids,
  polygonHash,
  normalizePolygon,
  DEPTHS
} = require('./lib/soilgrids');

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function jsonResponse(statusCode, body) {
  return { statusCode, headers: corsHeaders(), body: JSON.stringify(body) };
}

function locationPolygonFromProject(proj) {
  const loc = proj && proj.data && proj.data.location ? proj.data.location : null;
  if (!loc) return null;
  const poly = loc.polygon;
  const ring = normalizePolygon(poly);
  return ring.length >= 3 ? ring : null;
}

function cachedPayload(proj) {
  const data = (proj && proj.data) || {};
  return data.radarEdafico || null;
}

function cacheMatchesPolygon(cache, ring) {
  if (!cache || !ring) return false;
  const h = polygonHash(ring);
  return cache.polygon_hash && cache.polygon_hash === h;
}

exports.handler = async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(), body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Método no permitido' });
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return jsonResponse(400, { error: 'JSON inválido' });
  }

  const authHeader = (event.headers && (event.headers.Authorization || event.headers.authorization)) || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const accessToken = (body.access_token && String(body.access_token).trim()) || bearer;
  if (!accessToken) {
    return jsonResponse(401, { error: 'Falta access_token o cabecera Authorization' });
  }

  const service = getServiceSupabase();
  if (!service) {
    return jsonResponse(500, { error: 'Supabase no configurado' });
  }

  const { data: userData, error: userErr } = await service.auth.getUser(accessToken);
  if (userErr || !userData || !userData.user || !userData.user.id) {
    return jsonResponse(401, { error: 'Token inválido o expirado' });
  }
  const userId = userData.user.id;

  const pro = await assertProSubscription(userId);
  if (!pro.ok) {
    return jsonResponse(pro.status || 403, { error: pro.error, code: pro.code });
  }

  const projectId = body.project_id != null ? String(body.project_id).trim() : '';
  if (!projectId) {
    return jsonResponse(400, { error: 'project_id es obligatorio' });
  }

  const { data: proj, error: projErr } = await service
    .from('projects')
    .select('id, user_id, data')
    .eq('id', projectId)
    .maybeSingle();

  if (projErr || !proj) {
    return jsonResponse(404, {
      error: 'project_not_found',
      message: 'Proyecto no encontrado en la nube. Sincroniza el predio primero.'
    });
  }
  if (proj.user_id !== userId) {
    return jsonResponse(403, { error: 'Este proyecto no pertenece a tu cuenta.' });
  }

  const action = String(body.action || 'status').toLowerCase();
  const ring = locationPolygonFromProject(proj);
  const cache = cachedPayload(proj);
  const force = body.force === true || action === 'refresh';

  if (action === 'status') {
    const stale = !!(cache && ring && !cacheMatchesPolygon(cache, ring));
    return jsonResponse(200, {
      ok: true,
      has_polygon: !!ring,
      polygon_vertices: ring ? ring.length : 0,
      cache: cache || null,
      cache_stale: stale,
      depths: DEPTHS
    });
  }

  if (action !== 'generate' && action !== 'refresh') {
    return jsonResponse(400, { error: 'action inválida (status|generate|refresh)' });
  }

  if (!ring) {
    return jsonResponse(400, {
      error: 'missing_polygon',
      message: 'Guarda el predio (polígono) en Radar del cultivo antes de consultar el suelo.'
    });
  }

  if (!force && cache && cacheMatchesPolygon(cache, ring) && cache.by_depth) {
    return jsonResponse(200, {
      ok: true,
      from_cache: true,
      cache,
      message: 'Usando caracterización edáfica guardada para este polígono.'
    });
  }

  let result;
  try {
    // Path rápido: 1 punto (centroide) + props núcleo; agua opcional. Evita 504 en Netlify.
    result = await queryPolygonSoilGrids(ring, {
      maxPoints: 1,
      timeoutMs: 12000,
      includeWater: true
    });
  } catch (e) {
    const code = e && e.code ? e.code : 'soilgrids_error';
    const msg = String(e && e.message ? e.message : e);
    // Si hay caché previa y el proveedor falla, conservarla.
    if (cache && cache.by_depth) {
      return jsonResponse(200, {
        ok: true,
        from_cache: true,
        provider_error: msg,
        cache,
        message:
          'SoilGrids no respondió; se conservan los resultados previos almacenados.'
      });
    }
    const isTimeout = /abort|timeout|timed out|504|502/i.test(msg);
    return jsonResponse(isTimeout ? 504 : 502, {
      ok: false,
      error: isTimeout ? 'soilgrids_timeout' : code,
      message: isTimeout
        ? 'SoilGrids tardó demasiado (504). Intenta de nuevo en 1–2 minutos.'
        : msg
    });
  }

  const payload = {
    ...result,
    project_id: projectId,
    updated_at: new Date().toISOString()
  };

  const nextData = Object.assign({}, proj.data || {}, { radarEdafico: payload });
  const { error: upErr } = await service
    .from('projects')
    .update({ data: nextData })
    .eq('id', projectId)
    .eq('user_id', userId);

  if (upErr) {
    console.warn('radar-edafico save', upErr.message);
    return jsonResponse(200, {
      ok: true,
      from_cache: false,
      saved: false,
      cache: payload,
      warning: 'Consulta OK pero no se pudo guardar en Supabase: ' + upErr.message
    });
  }

  return jsonResponse(200, {
    ok: true,
    from_cache: false,
    saved: true,
    cache: payload
  });
};
