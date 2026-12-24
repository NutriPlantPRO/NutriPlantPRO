/**
 * Humedad en suelo — encola o consulta descargas guardadas.
 * POST: status | generate | view | delete | admin_status
 */
const radarCredits = require('./lib/radar-credits');
const { sumMonthlyRadarCreditsUsed } = require('./lib/radar-pilot-job');
const { resolveRadarUserId } = require('./lib/radar-user-auth');
const core = require('./lib/radar-soil-moisture-core');

function corsHeaders() {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Radar-Admin-Secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };
}

function jsonResponse(statusCode, body) {
  return { statusCode, headers: corsHeaders(), body: JSON.stringify(body) };
}

async function getSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key);
}

async function getBonusCredits(supabase, userId) {
  const { data, error } = await supabase.from('profiles').select('radar_credits_bonus').eq('id', userId).maybeSingle();
  if (error) return 0;
  return Math.max(0, Math.floor(Number(data && data.radar_credits_bonus) || 0));
}

function isAdminAuthorized(event, body) {
  const hdr = event.headers || {};
  const adminSecretCfg = (process.env.RADAR_ADMIN_SECRET || '').trim();
  const adminHdr = String(hdr['x-radar-admin-secret'] || hdr['X-Radar-Admin-Secret'] || '').trim();
  if (adminSecretCfg && adminHdr === adminSecretCfg) return true;
  const expected = (process.env.NUTRIPLANT_ADMIN_KEY || 'np_admin_key_8f4a2b9c1e7d').trim();
  const bodyKey = body && body.admin_key != null ? String(body.admin_key).trim() : '';
  return !!(expected && bodyKey === expected);
}

function normalizePolygon(raw) {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const out = [];
  raw.forEach(function (pt) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const lat = Number(pt[0]);
      const lng = Number(pt[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) out.push([lat, lng]);
    } else if (pt && pt.lat != null && pt.lng != null) {
      const lat = Number(pt.lat);
      const lng = Number(pt.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) out.push([lat, lng]);
    }
  });
  return out.length >= 3 ? out : null;
}

function isSoilRow(row) {
  return !!(row && row.meta && row.meta.soil_moisture);
}

async function listSoilRows(supabase, userId, projectId) {
  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, month_key, image_storage_path, meta')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) throw new Error(error.message);
  return (data || []).filter(isSoilRow);
}

async function creditsPayload(supabase, userId) {
  const mk = core.monthKey();
  const used = await sumMonthlyRadarCreditsUsed(supabase, userId, mk);
  const bonus = await getBonusCredits(supabase, userId);
  const view = radarCredits.buildRadarCreditsView(radarCredits.getMonthlyBaseLimit(), bonus, used);
  return radarCredits.creditsApiPayload(view, { month_key: mk });
}

async function triggerBackground(requestId, accessToken) {
  const base = (process.env.URL || process.env.DEPLOY_PRIME_URL || '').replace(/\/$/, '');
  if (!base) return false;
  try {
    const res = await fetch(base + '/.netlify/functions/radar-soil-moisture-background', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
      body: JSON.stringify({ request_id: requestId })
    });
    return res.status === 202 || res.ok;
  } catch (e) {
    console.error('soil moisture background:', e);
    return false;
  }
}

async function projectEdaficoCache(supabase, projectId) {
  const { data } = await supabase.from('projects').select('data').eq('id', projectId).maybeSingle();
  return data && data.data ? data.data.radarEdafico || null : null;
}

async function statusPayload(supabase, userId, projectId, requestId, todayIso) {
  const rows = await listSoilRows(supabase, userId, projectId);
  const done = rows.filter(function (r) { return r.image_storage_path && r.meta && r.meta.status === 'done'; });
  const pending = rows.find(core.isActiveSoilJob) || null;
  let viewRow = done[0] || null;
  if (requestId) {
    viewRow = done.find(function (r) { return String(r.id) === String(requestId); }) || null;
  }
  const history = done.map(function (r) {
    return {
      id: r.id,
      created_at: r.created_at,
      window_start: r.meta && r.meta.window_start,
      window_end: r.meta && r.meta.window_end,
      pass_count: r.meta && r.meta.pass_count,
      credits_charged: r.meta && r.meta.credits_charged
    };
  });
  const mapPasses = [];
  for (let i = 0; i < done.length; i++) {
    const rowsPasses = await core.mapPassesForRow(supabase, done[i]);
    for (let j = 0; j < rowsPasses.length; j++) mapPasses.push(rowsPasses[j]);
  }
  return {
    ok: true,
    window: core.soilMoistureWindow(todayIso),
    pending: pending
      ? { id: pending.id, status: pending.meta.status, status_message: pending.meta.status_message || null }
      : null,
    latest_error:
      !pending && rows[0] && rows[0].meta && rows[0].meta.status === 'error'
        ? rows[0].meta.error_message || rows[0].meta.status_message
        : null,
    history: history,
    history_count: history.length,
    map_passes: core.sortMapPassesNewestFirst(mapPasses),
    download_summaries: done.map(core.downloadSummaryFromRow).filter(Boolean),
    view: await core.publicView(supabase, viewRow),
    field_reference: core.fieldReferenceFromEdafico(await projectEdaficoCache(supabase, projectId)),
    credits: await creditsPayload(supabase, userId)
  };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: corsHeaders(), body: '' };
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Método no permitido' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return jsonResponse(400, { error: 'JSON inválido' });
  }

  const supabase = await getSupabaseAdmin();
  if (!supabase) return jsonResponse(500, { error: 'Supabase no configurado' });

  const action = String(body.action || 'status').toLowerCase();
  const projectId = body.project_id != null ? String(body.project_id).trim() : '';
  const todayIso = body.today != null ? String(body.today).slice(0, 10) : '';

  if (action === 'admin_status') {
    if (!isAdminAuthorized(event, body)) {
      return jsonResponse(403, { error: 'admin_unauthorized', message: 'Acceso admin denegado.' });
    }
    if (!projectId) return jsonResponse(400, { error: 'project_id es obligatorio' });
    const { data: proj, error } = await supabase.from('projects').select('id, user_id').eq('id', projectId).maybeSingle();
    if (error || !proj) return jsonResponse(404, { error: 'project_not_found' });
    const payload = await statusPayload(supabase, proj.user_id, projectId, body.request_id, todayIso);
    payload.admin = true;
    return jsonResponse(200, payload);
  }

  const authHeader = (event.headers && (event.headers.Authorization || event.headers.authorization)) || '';
  const bearer = authHeader.indexOf('Bearer ') === 0 ? authHeader.slice(7).trim() : '';
  const accessToken = (body.access_token && String(body.access_token).trim()) || bearer;
  if (!accessToken) return jsonResponse(401, { error: 'Falta access_token' });
  const userId = await resolveRadarUserId(supabase, accessToken);
  if (!userId) return jsonResponse(401, { error: 'Token inválido o expirado' });
  if (!projectId) return jsonResponse(400, { error: 'project_id es obligatorio' });

  const { data: proj, error: projErr } = await supabase
    .from('projects')
    .select('id, user_id, data')
    .eq('id', projectId)
    .maybeSingle();
  if (projErr || !proj) return jsonResponse(404, { error: 'project_not_found' });
  if (String(proj.user_id) !== String(userId)) return jsonResponse(403, { error: 'Este proyecto no pertenece a tu cuenta.' });

  if (action === 'status' || action === 'view') {
    return jsonResponse(200, await statusPayload(supabase, userId, projectId, body.request_id, todayIso));
  }

  if (action === 'delete') {
    const requestId = body.request_id != null ? String(body.request_id).trim() : '';
    if (!requestId) return jsonResponse(400, { error: 'request_id es obligatorio' });
    const rows = await listSoilRows(supabase, userId, projectId);
    const row = rows.find(function (r) { return String(r.id) === requestId; });
    if (!row) return jsonResponse(404, { error: 'soil_snapshot_not_found' });
    const paths = [];
    if (row.image_storage_path) paths.push(row.image_storage_path);
    ((row.meta && row.meta.passes) || []).forEach(function (p) {
      if (p && p.storage_path) paths.push(p.storage_path);
    });
    const unique = Array.from(new Set(paths));
    if (unique.length) await supabase.storage.from(core.BUCKET).remove(unique);
    await supabase.from('radar_requests').delete().eq('id', row.id).eq('user_id', userId);
    return jsonResponse(200, await statusPayload(supabase, userId, projectId, '', todayIso));
  }

  if (action !== 'generate') return jsonResponse(400, { error: 'Acción no reconocida' });

  const location = proj.data && proj.data.location;
  const polygon = normalizePolygon(location && location.polygon);
  if (!polygon) {
    return jsonResponse(400, { error: 'no_polygon', message: 'Guarda el polígono del predio antes de generar humedad en suelo.' });
  }
  const areaHa = radarCredits.getAreaHectaresFromLocation(location);
  const areaErr = radarCredits.getRadarAreaLimitError(areaHa);
  if (areaErr) return jsonResponse(400, areaErr);

  const rows = await listSoilRows(supabase, userId, projectId);
  if (rows.some(core.isActiveSoilJob)) {
    return jsonResponse(409, { error: 'soil_job_active', message: 'Ya hay una generación de humedad en suelo en curso.' });
  }

  const creditCost = radarCredits.getRadarCreditCostForArea(areaHa);
  const mk = core.monthKey();
  const used = await sumMonthlyRadarCreditsUsed(supabase, userId, mk);
  const bonus = await getBonusCredits(supabase, userId);
  const baseLimit = radarCredits.getMonthlyBaseLimit();
  const viewCredits = radarCredits.buildRadarCreditsView(baseLimit, bonus, used);
  if (!radarCredits.canAffordRadarCredits(viewCredits, creditCost)) {
    return jsonResponse(429, {
      error: 'radar_quota_exceeded',
      message: 'No tienes créditos Radar suficientes este mes. Humedad en suelo requiere ' + creditCost + (creditCost === 1 ? ' crédito.' : ' créditos.'),
      credits: radarCredits.creditsApiPayload(viewCredits, { month_key: mk })
    });
  }

  const window = core.soilMoistureWindow(todayIso);
  const center = core.polygonCenter(polygon);
  const split = radarCredits.splitRadarCreditCharge(baseLimit, bonus, used, creditCost);
  const meta = {
    soil_moisture: true,
    status: 'pending',
    status_message: 'Solicitud recibida. Preparando humedad en suelo…',
    polygon: polygon,
    center: center,
    window_start: window.start,
    window_end: window.end,
    area_hectares: areaHa,
    credits_charged: creditCost,
    credits_from_bonus: split.fromBonus || 0,
    queued_at: new Date().toISOString()
  };
  const { data: inserted, error: insErr } = await supabase
    .from('radar_requests')
    .insert({
      user_id: userId,
      project_id: projectId,
      month_key: core.monthKey(),
      image_storage_path: null,
      meta: meta
    })
    .select('id')
    .single();
  if (insErr || !inserted) return jsonResponse(500, { error: 'soil_queue_failed', message: insErr && insErr.message });

  const charged = await radarCredits.applyRadarCreditCharge(supabase, userId, baseLimit, bonus, used, creditCost);
  if (!charged.ok) {
    await supabase.from('radar_requests').delete().eq('id', inserted.id);
    return jsonResponse(429, { error: 'radar_quota_exceeded', message: 'No se pudieron reservar los créditos Radar.' });
  }

  const started = await triggerBackground(inserted.id, accessToken);
  if (!started) {
    try {
      await core.processSoilMoistureJob(supabase, inserted.id, userId);
    } catch (e) {
      return jsonResponse(500, {
        error: 'soil_generate_failed',
        message: e && e.message ? e.message : 'No se pudo generar humedad en suelo',
        request_id: inserted.id
      });
    }
  }

  const payload = await statusPayload(supabase, userId, projectId, inserted.id, todayIso);
  payload.queued = started;
  payload.request_id = inserted.id;
  payload.credits_charged = creditCost;
  return jsonResponse(started ? 202 : 200, payload);
};
