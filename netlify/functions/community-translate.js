/**
 * Traducción bajo demanda (Community PRO).
 * POST /api/community-translate
 * Body JSON: { text: string, target?: 'es'|'en' }
 *
 * Sin variable nueva en Netlify (paquete env ~tope 4 KB):
 * usa OPENAI_API_KEY que ya está en el sitio.
 * Opcional: GOOGLE_TRANSLATE_API_KEY si algún día cabe en env.
 *
 * Solo traduce cuando el usuario pulsa «Traducir».
 */

var ALLOWED = { es: true, en: true };
var MAX_CHARS = 5000;
var OPENAI_MODEL = 'gpt-6-luna';
/** Anti-abuso: por IP, en instancia caliente de la función. */
var RATE_WINDOW_MS = 10 * 60 * 1000;
var RATE_MAX = 20;
var rateBuckets = Object.create(null);
var resultCache = Object.create(null);
var RESULT_CACHE_MAX = 200;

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

function clientIp(event) {
  var h = (event && event.headers) || {};
  var raw =
    h['x-nf-client-connection-ip'] ||
    h['x-forwarded-for'] ||
    h['client-ip'] ||
    '';
  return String(raw)
    .split(',')[0]
    .trim()
    .slice(0, 80) || 'unknown';
}

function allowRate(ip) {
  var now = Date.now();
  var bucket = rateBuckets[ip];
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    rateBuckets[ip] = { start: now, count: 1 };
    return true;
  }
  if (bucket.count >= RATE_MAX) return false;
  bucket.count += 1;
  return true;
}

function cacheGet(key) {
  var hit = resultCache[key];
  return hit && hit.text ? hit.text : null;
}

function cacheSet(key, text) {
  var keys = Object.keys(resultCache);
  if (keys.length >= RESULT_CACHE_MAX) {
    delete resultCache[keys[0]];
  }
  resultCache[key] = { text: text, at: Date.now() };
}

function monthKey() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

/** gpt-6-luna: $0.10 / 1M in, $0.50 / 1M out */
function estimateUsdFromTokens(promptTokens, completionTokens) {
  var pin = Number(promptTokens) || 0;
  var pout = Number(completionTokens) || 0;
  var usd = (pin / 1e6) * 0.1 + (pout / 1e6) * 0.5;
  return Math.round(usd * 1e8) / 1e8;
}

function estimateUsdFallback(chars) {
  var c = Math.max(1, Number(chars) || 1);
  // ~0.0002 por ~900 chars (texto típico de post)
  var usd = (c / 900) * 0.0002;
  return Math.max(0.00005, Math.round(usd * 1e8) / 1e8);
}

async function recordTranslateUsage(opts) {
  var supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  var serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) return;

  var chars = Math.max(0, Number(opts.chars) || 0);
  var usd =
    typeof opts.usd === 'number' && opts.usd > 0
      ? opts.usd
      : estimateUsdFallback(chars);
  var target = String(opts.target || '').slice(0, 8);
  var provider = String(opts.provider || 'openai').slice(0, 24);
  var mk = monthKey();
  var headers = {
    apikey: serviceKey,
    Authorization: 'Bearer ' + serviceKey,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };

  try {
    await fetch(supabaseUrl + '/rest/v1/community_translate_usage_events', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        usd_est: usd,
        chars: chars,
        target: target,
        provider: provider
      })
    });
  } catch (e) {}

  try {
    var sel = await fetch(
      supabaseUrl +
        '/rest/v1/community_translate_usage?id=eq.default&select=total_requests,total_usd_est,total_chars,month_key,month_requests,month_usd_est,month_chars',
      { headers: headers }
    );
    var rows = sel.ok ? await sel.json() : [];
    var row = Array.isArray(rows) && rows[0] ? rows[0] : null;
    var totalRequests = Number(row && row.total_requests) || 0;
    var totalUsd = Number(row && row.total_usd_est) || 0;
    var totalChars = Number(row && row.total_chars) || 0;
    var monthRequests = Number(row && row.month_requests) || 0;
    var monthUsd = Number(row && row.month_usd_est) || 0;
    var monthChars = Number(row && row.month_chars) || 0;
    if ((row && row.month_key) !== mk) {
      monthRequests = 0;
      monthUsd = 0;
      monthChars = 0;
    }
    totalRequests += 1;
    totalUsd = Math.round((totalUsd + usd) * 1e8) / 1e8;
    totalChars += chars;
    monthRequests += 1;
    monthUsd = Math.round((monthUsd + usd) * 1e8) / 1e8;
    monthChars += chars;
    var body = {
      id: 'default',
      total_requests: totalRequests,
      total_usd_est: totalUsd,
      total_chars: totalChars,
      month_key: mk,
      month_requests: monthRequests,
      month_usd_est: monthUsd,
      month_chars: monthChars,
      updated_at: new Date().toISOString()
    };
    await fetch(supabaseUrl + '/rest/v1/community_translate_usage', {
      method: 'POST',
      headers: Object.assign({}, headers, {
        Prefer: 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify(body)
    });
  } catch (e) {}
}

async function translateWithGoogle(text, target, apiKey) {
  var url =
    'https://translation.googleapis.com/language/translate/v2?key=' +
    encodeURIComponent(apiKey);
  var res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: text, target: target, format: 'text' })
  });
  var data = {};
  try {
    data = await res.json();
  } catch (e) {
    data = {};
  }
  if (!res.ok) {
    var msg =
      (data && data.error && data.error.message) ||
      'Error de Google Translate (' + res.status + ')';
    var err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  var translations =
    data && data.data && Array.isArray(data.data.translations)
      ? data.data.translations
      : [];
  var first = translations[0] || {};
  var translated = String(first.translatedText || '').trim();
  if (!translated) throw new Error('Sin texto traducido');
  return {
    translatedText: translated,
    detectedSourceLanguage: first.detectedSourceLanguage || null,
    provider: 'google'
  };
}

async function translateWithOpenAI(text, target, apiKey) {
  var langName = target === 'es' ? 'Spanish' : 'English';
  var res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      max_completion_tokens: 2000,
      reasoning_effort: 'none',
      messages: [
        {
          role: 'system',
          content:
            'You are a precise translator for agronomic technical text. ' +
            'Translate the user message into ' +
            langName +
            '. Keep units, formulas, ion symbols, and brand names (NutriPlant PRO, Community PRO) unchanged. ' +
            'Return ONLY the translation, no quotes or commentary.'
        },
        { role: 'user', content: text }
      ]
    })
  });
  var data = {};
  try {
    data = await res.json();
  } catch (e) {
    data = {};
  }
  if (!res.ok) {
    var msg =
      (data && data.error && data.error.message) ||
      'Error de OpenAI (' + res.status + ')';
    var err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  var translated = String(
    (data &&
      data.choices &&
      data.choices[0] &&
      data.choices[0].message &&
      data.choices[0].message.content) ||
      ''
  ).trim();
  if (!translated) throw new Error('Sin texto traducido');
  var usage = (data && data.usage) || {};
  return {
    translatedText: translated,
    detectedSourceLanguage: null,
    provider: 'openai',
    promptTokens: Number(usage.prompt_tokens) || 0,
    completionTokens: Number(usage.completion_tokens) || 0
  };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return json(204, {});
  }
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'Method not allowed' });
  }

  var ip = clientIp(event);
  if (!allowRate(ip)) {
    return json(429, {
      ok: false,
      error: 'Demasiadas traducciones. Espera unos minutos e intenta de nuevo.'
    });
  }

  var googleKey = (process.env.GOOGLE_TRANSLATE_API_KEY || '').trim();
  var openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!googleKey && !openaiKey) {
    return json(503, {
      ok: false,
      error: 'Traducción no configurada (hace falta OPENAI_API_KEY en Netlify).'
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
  var memoKey = target + ':' + text;
  var cached = cacheGet(memoKey);
  if (cached) {
    return json(200, {
      ok: true,
      translatedText: cached,
      detectedSourceLanguage: null,
      target: target,
      provider: 'cache'
    });
  }

  try {
    // Preferir OpenAI: ya está en Netlify y no abre otra variable.
    var out = openaiKey
      ? await translateWithOpenAI(text, target, openaiKey)
      : await translateWithGoogle(text, target, googleKey);
    cacheSet(memoKey, out.translatedText);
    var usdEst =
      out.provider === 'openai'
        ? estimateUsdFromTokens(out.promptTokens, out.completionTokens)
        : estimateUsdFallback(text.length);
    if (!(usdEst > 0)) usdEst = estimateUsdFallback(text.length);
    // No registrar hits de caché (solo llamadas reales a la API).
    recordTranslateUsage({
      usd: usdEst,
      chars: text.length,
      target: target,
      provider: out.provider
    }).catch(function () {});
    return json(200, {
      ok: true,
      translatedText: out.translatedText,
      detectedSourceLanguage: out.detectedSourceLanguage,
      target: target,
      provider: out.provider
    });
  } catch (e) {
    return json(e.status && e.status >= 400 ? e.status : 502, {
      ok: false,
      error: (e && e.message) || 'No se pudo traducir'
    });
  }
};
