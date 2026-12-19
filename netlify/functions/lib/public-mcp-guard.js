'use strict';

/**
 * Guardas MCP público: suscriptor vigente, tamaño de payload, idempotencia.
 * Misma regla de acceso que Chat IA / openai-assistant.
 */

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const MAX_JSON_BYTES = 256 * 1024; // 256 KB por sección / report

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function isActiveSubscriberProfile(p) {
  if (!p || typeof p !== 'object') return false;
  const status = String(p.subscription_status || '').toLowerCase();
  if (status === 'active') return true;
  if (status === 'cancelled' && p.cancelled_by_admin !== true && p.next_payment_date) {
    const end = new Date(String(p.next_payment_date) + 'T23:59:59');
    if (!isNaN(end.getTime()) && new Date() <= end) return true;
  }
  return false;
}

/**
 * Solo suscriptores vigentes (active, o cancelled con periodo pagado aún vigente).
 * Admins de la plataforma también pasan (is_admin).
 */
async function assertActiveSubscriber(userId) {
  if (!userId) {
    return { ok: false, error: 'Sesión requerida.', code: 'auth_required' };
  }
  const supabase = serviceClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase no configurado (SERVICE_ROLE_KEY).', code: 'config' };
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, subscription_status, cancelled_by_admin, next_payment_date, is_admin')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message, code: 'profiles' };
  if (!data) return { ok: false, error: 'Perfil no encontrado.', code: 'not_found' };
  if (data.is_admin === true) {
    return { ok: true, profile: data, admin: true };
  }
  if (!isActiveSubscriberProfile(data)) {
    return {
      ok: false,
      error:
        'Tu suscripción NutriPlant PRO no está vigente. Actívala o renueva para consultar y guardar tu cuenta desde ChatGPT. Mientras tanto puedes usar el Manual y las herramientas free sin login.',
      code: 'subscription_inactive',
      subscription_status: data.subscription_status || 'inactive'
    };
  }
  return { ok: true, profile: data };
}

function assertPayloadSize(value, label) {
  let size = 0;
  try {
    size = Buffer.byteLength(JSON.stringify(value == null ? null : value), 'utf8');
  } catch (e) {
    return { ok: false, error: (label || 'payload') + ' no es JSON válido.' };
  }
  if (size > MAX_JSON_BYTES) {
    return {
      ok: false,
      error:
        (label || 'payload') +
        ' es demasiado grande (' +
        Math.round(size / 1024) +
        ' KB). Máximo ' +
        Math.round(MAX_JSON_BYTES / 1024) +
        ' KB. Parte el guardado o resume datos.',
      code: 'payload_too_large',
      bytes: size,
      max_bytes: MAX_JSON_BYTES
    };
  }
  return { ok: true, bytes: size };
}

function normalizeIdempotencyKey(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length > 128) return s.slice(0, 128);
  return s;
}

function hashKey(userId, key) {
  return crypto
    .createHash('sha256')
    .update(String(userId) + '\n' + String(key))
    .digest('hex');
}

/** ID de proyecto determinista (≤50 chars) a partir de idempotency_key. */
function projectIdFromKey(userId, key) {
  const h = hashKey(userId, key).slice(0, 24);
  return ('NP_MCP_' + h).slice(0, 50);
}

/** UUID v5-like (determinista) para filas Farm. */
function uuidFromKey(userId, key) {
  const h = hashKey(userId, key);
  return (
    h.slice(0, 8) +
    '-' +
    h.slice(8, 12) +
    '-5' +
    h.slice(13, 16) +
    '-a' +
    h.slice(17, 20) +
    '-' +
    h.slice(20, 32)
  );
}

function ionIdFromKey(prefix, userId, key) {
  return prefix + hashKey(userId, key).slice(0, 20);
}

module.exports = {
  MAX_JSON_BYTES,
  serviceClient,
  isActiveSubscriberProfile,
  assertActiveSubscriber,
  assertPayloadSize,
  normalizeIdempotencyKey,
  hashKey,
  projectIdFromKey,
  uuidFromKey,
  ionIdFromKey
};
