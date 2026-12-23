/**
 * Humedad en suelo — worker en segundo plano.
 */
const { resolveRadarUserId } = require('./lib/radar-user-auth');
const { processSoilMoistureJob } = require('./lib/radar-soil-moisture-core');

async function getSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key);
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' };
  }
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Método no permitido' };

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, body: 'JSON inválido' };
  }
  const requestId = body.request_id != null ? String(body.request_id).trim() : '';
  if (!requestId) return { statusCode: 400, body: 'request_id requerido' };

  const supabase = await getSupabaseAdmin();
  if (!supabase) return { statusCode: 500, body: 'Supabase no configurado' };

  const authHeader = (event.headers && (event.headers.Authorization || event.headers.authorization)) || '';
  const bearer = authHeader.indexOf('Bearer ') === 0 ? authHeader.slice(7).trim() : '';
  const accessToken = (body.access_token && String(body.access_token).trim()) || bearer;
  if (!accessToken) return { statusCode: 401, body: 'Falta token' };
  const userId = await resolveRadarUserId(supabase, accessToken);
  if (!userId) return { statusCode: 401, body: 'Token inválido' };

  try {
    await processSoilMoistureJob(supabase, requestId, userId);
  } catch (e) {
    console.error('radar-soil-moisture-background:', requestId, e);
  }
  return { statusCode: 202, body: '' };
};
