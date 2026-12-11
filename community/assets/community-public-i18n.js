/**
 * UI chrome ES/EN para páginas públicas Community PRO.
 * Lee preferencia de NutriPlant (np_prefs / NpI18n / lang del HTML).
 * No traduce el cuerpo del post (eso es el botón Traducir).
 */
(function () {
  'use strict';

  var STRINGS = {
    es: {
      nav_all: 'Todas las publicaciones',
      nav_all_back: '← Ir a todas las publicaciones',
      nav_manual: 'Manual técnico',
      nav_join: 'Participar',
      footer_home: '← Ir a NutriPlant PRO',
      hero_title: 'Conocimiento de campo, en abierto',
      hero_body:
        'Notas técnicas y experiencias de la comunidad. Léelas aquí. Para publicar, comentar o reaccionar, entra con tu cuenta NutriPlant PRO.',
      feed_label: 'Publicaciones',
      filter_all: 'Todas',
      load_more: 'Cargar más',
      loading: 'Cargando…',
      empty: 'Aún no hay publicaciones públicas.',
      empty_cat: 'No hay publicaciones en esta categoría.',
      no_cloud: 'No hay conexión con la nube.',
      load_error: 'No se pudieron cargar las publicaciones.',
      read: 'Leer →',
      untitled: 'Sin título',
      comments_0: 'Comentarios de esta publicación',
      comments_1: '1 comentario en esta publicación',
      comments_n: '{n} comentarios en esta publicación',
      comments_empty:
        'Aún no hay comentarios en esta publicación. Sé el primero en participar desde Community PRO.',
      comments_cta: 'Para responder a esta publicación, entra con tu cuenta NutriPlant PRO.',
      comments_btn: 'Comentar en Community PRO',
      comments_as: 'Comentando como',
      comments_ph: 'Escribe un comentario…',
      comments_send: 'Publicar comentario',
      comments_sending: 'Publicando…',
      comments_empty: 'Escribe un comentario antes de publicar.',
      comments_error: 'No se pudo publicar el comentario.',
      edit: 'Editar',
      delete: 'Eliminar',
      cancel: 'Cancelar',
      save_edit: 'Guardar cambios',
      edit_hint: 'Enter = salto de renglón. Guarda con el botón.',
      edit_error: 'No se pudo guardar.',
      edit_post: 'Editar publicación',
      delete_post: 'Eliminar publicación',
      edit_title: 'Título',
      edit_body: 'Contenido',
      edit_required: 'Título y contenido son obligatorios.',
      confirm_delete_comment: '¿Eliminar este comentario?',
      confirm_delete_post: '¿Eliminar esta publicación?',
      cta_body:
        '¿Quieres comentar o publicar? Entra a Community PRO con tu cuenta NutriPlant PRO.',
      cta_btn: 'Abrir NutriPlant / Community PRO',
      translate: 'Traducir',
      translate_original: 'Ver original',
      translate_loading: 'Traduciendo…',
      translate_error: 'No se pudo traducir.',
      user: 'Usuario'
    },
    en: {
      nav_all: 'All posts',
      nav_all_back: '← Back to all posts',
      nav_manual: 'Technical manual',
      nav_join: 'Join',
      footer_home: '← Go to NutriPlant PRO',
      hero_title: 'Field knowledge, in the open',
      hero_body:
        'Technical notes and community field experiences. Read them here. To post, comment, or react, sign in with your NutriPlant PRO account.',
      feed_label: 'Posts',
      filter_all: 'All',
      load_more: 'Load more',
      loading: 'Loading…',
      empty: 'No public posts yet.',
      empty_cat: 'No posts in this category.',
      no_cloud: 'No cloud connection.',
      load_error: 'Could not load posts.',
      read: 'Read →',
      untitled: 'Untitled',
      comments_0: 'Comments on this post',
      comments_1: '1 comment on this post',
      comments_n: '{n} comments on this post',
      comments_empty:
        'No comments on this post yet. Be the first to join from Community PRO.',
      comments_cta: 'To reply to this post, sign in with your NutriPlant PRO account.',
      comments_btn: 'Comment in Community PRO',
      comments_as: 'Commenting as',
      comments_ph: 'Write a comment…',
      comments_send: 'Post comment',
      comments_sending: 'Posting…',
      comments_empty: 'Write a comment before posting.',
      comments_error: 'Could not post the comment.',
      edit: 'Edit',
      delete: 'Delete',
      cancel: 'Cancel',
      save_edit: 'Save changes',
      edit_hint: 'Enter = new line. Save with the button.',
      edit_error: 'Could not save.',
      edit_post: 'Edit post',
      delete_post: 'Delete post',
      edit_title: 'Title',
      edit_body: 'Content',
      edit_required: 'Title and content are required.',
      confirm_delete_comment: 'Delete this comment?',
      confirm_delete_post: 'Delete this post?',
      cta_body:
        'Want to comment or post? Open Community PRO with your NutriPlant PRO account.',
      cta_btn: 'Open NutriPlant / Community PRO',
      translate: 'Translate',
      translate_original: 'Show original',
      translate_loading: 'Translating…',
      translate_error: 'Could not translate.',
      user: 'User'
    }
  };

  var CAT = {
    es: {
      'aportes-tecnicos': 'Aportes técnicos',
      'preguntas-tecnicas': 'Preguntas técnicas',
      'nutricion-vegetal': 'Nutrición vegetal',
      fertirriego: 'Fertirriego',
      'fisiologia-vegetal': 'Fisiología vegetal',
      'suelos-calidad-agua': 'Suelos y calidad de agua',
      'experiencias-campo': 'Experiencias de campo',
      investigacion: 'Investigación',
      otros: 'Otros temas'
    },
    en: {
      'aportes-tecnicos': 'Technical notes',
      'preguntas-tecnicas': 'Technical questions',
      'nutricion-vegetal': 'Plant nutrition',
      fertirriego: 'Fertigation',
      'fisiologia-vegetal': 'Plant physiology',
      'suelos-calidad-agua': 'Soils and water quality',
      'experiencias-campo': 'Field experiences',
      investigacion: 'Research',
      otros: 'Other topics'
    }
  };

  function detectLang() {
    try {
      if (window.NpI18n && typeof window.NpI18n.getLanguage === 'function') {
        var l = window.NpI18n.getLanguage();
        if (l === 'en' || l === 'es') return l;
      }
    } catch (e) {}
    try {
      var raw = localStorage.getItem('np_prefs');
      if (raw) {
        var p = JSON.parse(raw);
        if (p && (p.language === 'en' || p.language === 'es')) return p.language;
      }
    } catch (e2) {}
    var htmlLang = String((document.documentElement && document.documentElement.lang) || 'es')
      .toLowerCase()
      .slice(0, 2);
    return htmlLang === 'en' ? 'en' : 'es';
  }

  function t(key, params) {
    var lang = detectLang();
    var dict = STRINGS[lang] || STRINGS.es;
    var s = dict[key] != null ? dict[key] : (STRINGS.es[key] || key);
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(params[k]));
      });
    }
    return s;
  }

  function categoryLabel(slug) {
    var lang = detectLang();
    var map = CAT[lang] || CAT.es;
    return map[slug] || (CAT.es[slug] || slug || '');
  }

  function apply() {
    var lang = detectLang();
    if (document.documentElement) {
      document.documentElement.lang = lang;
      document.documentElement.setAttribute('data-np-language', lang);
    }
    document.querySelectorAll('[data-cp-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-cp-i18n');
      if (!key) return;
      var n = el.getAttribute('data-cp-i18n-n');
      var params = n != null && n !== '' ? { n: n } : undefined;
      el.textContent = t(key, params);
    });
    document.querySelectorAll('[data-cp-i18n-aria]').forEach(function (el) {
      var key = el.getAttribute('data-cp-i18n-aria');
      if (key) el.setAttribute('aria-label', t(key));
    });
    document.querySelectorAll('[data-np-translate]').forEach(function (btn) {
      btn.setAttribute('data-label-translate', t('translate'));
      btn.setAttribute('data-label-original', t('translate_original'));
      btn.setAttribute('data-label-loading', t('translate_loading'));
      btn.setAttribute('data-label-error', t('translate_error'));
      if (!btn.disabled) {
        var cur = (btn.textContent || '').trim();
        if (
          cur === 'Traducir' ||
          cur === 'Translate' ||
          cur === 'Ver original' ||
          cur === 'Show original'
        ) {
          btn.textContent =
            cur === 'Ver original' || cur === 'Show original'
              ? t('translate_original')
              : t('translate');
        }
      }
    });
  }

  window.CpPublicI18n = {
    t: t,
    categoryLabel: categoryLabel,
    getLanguage: detectLang,
    apply: apply
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
