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
const { resolveRadarUserId } = require('./lib/radar-user-auth');
const {
  queryPolygonSoilGridsFast,
  polygonHash,
  normalizePolygon,
  DEPTHS
} = require('./lib/soilgrids');

function triggerEdaficoBackground(projectId, userId, polygonHashValue) {
  try {
    const base = (process.env.URL || process.env.DEPLOY_PRIME_URL || 'https://nutriplantpro.com').replace(
      /\/$/,
      ''
    );
    const url = base + '/.netlify/functions/radar-edafico-background';
    // Fire-and-forget: la variante -background responde 202 y sigue en servidor.
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_id: projectId,
        user_id: userId,
        polygon_hash: polygonHashValue || null
      })
    }).catch((err) => {
      console.warn('radar-edafico background trigger', err && err.message ? err.message : err);
    });
  } catch (e) {
    console.warn('radar-edafico background trigger sync', e && e.message ? e.message : e);
  }
}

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

function readEdaficoPrefs(proj) {
  const raw = proj && proj.data && proj.data.radarEdaficoPrefs;
  const prefs = raw && typeof raw === 'object' ? raw : {};
  return {
    root_cm: clampRootCm(prefs.root_cm, 60),
    wet_pct: clampPct(prefs.wet_pct, 100, 1, 100),
    deplete_pct: clampPct(prefs.deplete_pct, 50, 5, 95)
  };
}

function clampRootCm(value, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  const stepped = Math.round(n / 5) * 5;
  return Math.max(5, Math.min(200, stepped));
}

function clampPct(value, fallback, min, max) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeEdaficoPrefs(body, current) {
  const next = Object.assign({}, current);
  if (body.root_cm != null && body.root_cm !== '') {
    const n = Number(body.root_cm);
    if (!Number.isFinite(n) || n < 5 || n > 200 || Math.round(n) % 5 !== 0) {
      return { ok: false, error: 'La profundidad radicular va de 5 a 200 cm, de 5 en 5.' };
    }
    next.root_cm = Math.round(n);
  }
  if (body.wet_pct != null && body.wet_pct !== '') {
    const n = Number(body.wet_pct);
    if (!Number.isFinite(n) || n < 1 || n > 100) {
      return { ok: false, error: 'La superficie de suelo considerada va de 1 a 100%.' };
    }
    next.wet_pct = Math.round(n);
  }
  if (body.deplete_pct != null && body.deplete_pct !== '') {
    const n = Number(body.deplete_pct);
    if (!Number.isFinite(n) || n < 5 || n > 95 || Math.round(n) % 5 !== 0) {
      return { ok: false, error: 'El agotamiento permisible va de 5 a 95%, de 5 en 5.' };
    }
    next.deplete_pct = Math.round(n);
  }
  return { ok: true, value: next };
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

  const userId = await resolveRadarUserId(service, accessToken);
  if (!userId) {
    return jsonResponse(401, { error: 'Token inválido o expirado' });
  }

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
      prefs: readEdaficoPrefs(proj),
      cache_stale: stale,
      depths: DEPTHS
    });
  }

  if (action === 'save_prefs') {
    const prefs = normalizeEdaficoPrefs(body, readEdaficoPrefs(proj));
    if (!prefs.ok) return jsonResponse(400, { ok: false, error: prefs.error });
    const nextData = Object.assign({}, proj.data || {}, { radarEdaficoPrefs: prefs.value });
    const { error: prefErr } = await service
      .from('projects')
      .update({ data: nextData })
      .eq('id', projectId)
      .eq('user_id', userId);
    if (prefErr) {
      return jsonResponse(500, { ok: false, error: 'No se pudo guardar la zona radicular: ' + prefErr.message });
    }
    return jsonResponse(200, { ok: true, prefs: prefs.value });
  }

  if (action !== 'generate' && action !== 'refresh') {
    return jsonResponse(400, { error: 'action inválida (status|generate|refresh|save_prefs)' });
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
    // WCS rápido: núcleo × 0–30 cm × Q50 sobre píxeles del polígono.
    result = await queryPolygonSoilGridsFast(ring, { timeoutMs: 14000, concurrency: 6 });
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
          'SoilGrids WCS no respondió; se conservan los resultados previos almacenados.'
      });
    }
    const isTimeout = /abort|timeout|tardó|timed out|504|502|SoilGrids WCS red|SoilGrids WCS timeout/i.test(
      msg
    );
    return jsonResponse(isTimeout ? 504 : 502, {
      ok: false,
      error: isTimeout ? 'soilgrids_timeout' : code,
      message: isTimeout
        ? 'SoilGrids WCS tardó demasiado. Es el proveedor externo: espera 1–2 min e intenta de nuevo.'
        : msg
    });
  }

  const payload = {
    ...result,
    project_id: projectId,
    updated_at: new Date().toISOString(),
    enrich_pending: true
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
      enrich_pending: true,
      cache: payload,
      warning: 'Consulta OK pero no se pudo guardar en Supabase: ' + upErr.message
    });
  }

  // Completa 0–200 cm + cuantiles + agua en background (no bloquea la UI).
  triggerEdaficoBackground(projectId, userId, payload.polygon_hash);

  return jsonResponse(200, {
    ok: true,
    from_cache: false,
    saved: true,
    enrich_pending: true,
    cache: payload,
    message:
      'Caracterización WCS lista (0–30 cm, Q50). Se completa el perfil 0–200 cm + cuantiles + hídricas en segundo plano.'
  });
};
