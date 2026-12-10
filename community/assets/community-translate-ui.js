/**
 * Botón Traducir en páginas públicas Community PRO.
 * Llama a /api/community-translate (GOOGLE_TRANSLATE_API_KEY en Netlify).
 */
(function () {
  'use strict';

  var cache = {};

  function targetLang() {
    try {
      var prefs = localStorage.getItem('np_prefs');
      if (prefs) {
        var p = JSON.parse(prefs);
        if (p && (p.language === 'es' || p.language === 'en')) return p.language;
      }
    } catch (e) {}
    var lang = String((document.documentElement && document.documentElement.lang) || 'es')
      .toLowerCase()
      .slice(0, 2);
    return lang === 'en' ? 'en' : 'es';
  }

  function cacheKey(text, target) {
    return target + ':' + String(text || '').slice(0, 120) + ':' + String(text || '').length;
  }

  async function translateText(text) {
    var target = targetLang();
    var key = cacheKey(text, target);
    if (cache[key]) return cache[key];
    var res = await fetch('/api/community-translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, target: target })
    });
    var data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }
    if (!res.ok || !data.ok || !data.translatedText) {
      throw new Error((data && data.error) || 'translate_failed');
    }
    cache[key] = data.translatedText;
    return data.translatedText;
  }

  function bind(btn) {
    if (!btn || btn.__npTranslateBound) return;
    btn.__npTranslateBound = true;
    var targetSel = btn.getAttribute('data-translate-target');
    var original = btn.getAttribute('data-original') || '';
    var showingTranslated = false;
    var labelTranslate = btn.getAttribute('data-label-translate') || 'Traducir';
    var labelOriginal = btn.getAttribute('data-label-original') || 'Ver original';
    var labelLoading = btn.getAttribute('data-label-loading') || 'Traduciendo…';
    var labelError = btn.getAttribute('data-label-error') || 'No se pudo traducir.';

    btn.addEventListener('click', async function () {
      var el = targetSel ? document.querySelector(targetSel) : null;
      if (!el) return;
      if (showingTranslated) {
        el.innerHTML = btn.__npOriginalHtml || original;
        showingTranslated = false;
        btn.textContent = labelTranslate;
        return;
      }
      if (!original) original = el.innerText || el.textContent || '';
      if (!btn.__npOriginalHtml) btn.__npOriginalHtml = el.innerHTML;
      btn.disabled = true;
      btn.textContent = labelLoading;
      try {
        var translated = await translateText(original);
        el.innerHTML = String(translated)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br>\n');
        showingTranslated = true;
        btn.textContent = labelOriginal;
      } catch (err) {
        btn.textContent = labelTranslate;
        alert(labelError);
      } finally {
        btn.disabled = false;
      }
    });
  }

  function init() {
    document.querySelectorAll('[data-np-translate]').forEach(bind);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
