/**
 * Traducción bajo demanda (Community PRO).
 * POST /api/community-translate
 * Body JSON: { text: string, target?: 'es'|'en' }
 *
 * Env (Netlify): GOOGLE_TRANSLATE_API_KEY
 * Solo traduce cuando el usuario pulsa «Traducir» — no autotraduce el muro.
 */

var ALLOWED = { es: true, en: true };
var MAX_CHARS = 5000;

function json(status, body) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    },
    body: JSON.stringify(body)
  };
}

function normalizeTarget(raw) {
  var t = String(raw || '')
    .trim()
    .toLowerCase()
    .slice(0, 2);
  return ALLOWED[t] ? t : 'en';
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return json(204, {});
  }
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'Method not allowed' });
  }

  var apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || '').trim();
  if (!apiKey) {
    return json(503, {
      ok: false,
      error: 'Traducción no configurada (falta GOOGLE_TRANSLATE_API_KEY en Netlify).'
    });
  }

  var payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { ok: false, error: 'JSON inválido' });
  }

  var text = String((payload && payload.text) || '').trim();
  if (!text) {
    return json(400, { ok: false, error: 'Falta text' });
  }
  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS);
  }

  var target = normalizeTarget(payload && payload.target);

  var url =
    'https://translation.googleapis.com/language/translate/v2?key=' +
    encodeURIComponent(apiKey);

  var res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text,
        target: target,
        format: 'text'
      })
    });
  } catch (e) {
    return json(502, { ok: false, error: 'No se pudo contactar Google Translate' });
  }

  var data;
  try {
    data = await res.json();
  } catch (e) {
    return json(502, { ok: false, error: 'Respuesta inválida de Translate' });
  }

  if (!res.ok) {
    var msg =
      (data && data.error && data.error.message) ||
      'Error de Google Translate (' + res.status + ')';
    return json(res.status >= 400 && res.status < 600 ? res.status : 502, {
      ok: false,
      error: msg
    });
  }

  var translations =
    data && data.data && Array.isArray(data.data.translations)
      ? data.data.translations
      : [];
  var first = translations[0] || {};
  var translated = String(first.translatedText || '').trim();
  if (!translated) {
    return json(502, { ok: false, error: 'Sin texto traducido' });
  }

  return json(200, {
    ok: true,
    translatedText: translated,
    detectedSourceLanguage: first.detectedSourceLanguage || null,
    target: target
  });
};
