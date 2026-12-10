/**
 * Community PRO — listado público (lectura) + filtros por categoría.
 * Usa Supabase anon (misma config que el resto del sitio).
 */
(function () {
  'use strict';

  var PAGE = 20;

  var state = {
    posts: [],
    categories: [],
    categoryId: null,
    oldest: null,
    hasMore: false,
    loading: false
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function excerpt(body, n) {
    var t = String(body || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (t.length <= n) return t;
    return t.slice(0, n - 1).trim() + '…';
  }

  function formatDate(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      var loc =
        window.CpPublicI18n && window.CpPublicI18n.getLanguage() === 'en' ? 'en-US' : 'es-MX';
      return d.toLocaleDateString(loc, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (e) {
      return '';
    }
  }

  function getClient() {
    if (typeof window.getSupabaseClient === 'function') {
      return window.getSupabaseClient();
    }
    return null;
  }

  function postUrl(id) {
    return '/community/p/' + encodeURIComponent(id);
  }

  function tx(key, fallback) {
    if (window.CpPublicI18n && typeof window.CpPublicI18n.t === 'function') {
      return window.CpPublicI18n.t(key);
    }
    return fallback != null ? fallback : key;
  }

  function categoryLabel(slug) {
    if (window.CpPublicI18n && typeof window.CpPublicI18n.categoryLabel === 'function') {
      return window.CpPublicI18n.categoryLabel(slug);
    }
    return slug || '';
  }

  function catById(id) {
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i];
    }
    return null;
  }

  function renderFilters() {
    var el = document.getElementById('cpFilters');
    if (!el) return;
    var html =
      '<button type="button" class="cp-chip' +
      (!state.categoryId ? ' is-active' : '') +
      '" data-cat="">' +
      esc(tx('filter_all', 'Todas')) +
      '</button>';
    state.categories.forEach(function (c) {
      html +=
        '<button type="button" class="cp-chip' +
        (state.categoryId === c.id ? ' is-active' : '') +
        '" data-cat="' +
        esc(c.id) +
        '">' +
        esc(categoryLabel(c.slug)) +
        '</button>';
    });
    el.innerHTML = html;
  }

  function render() {
    var list = document.getElementById('cpList');
    var status = document.getElementById('cpStatus');
    var more = document.getElementById('cpLoadMore');
    if (!list) return;

    if (!state.posts.length && !state.loading) {
      list.innerHTML = '';
      if (status) {
        status.hidden = false;
        status.textContent = state.categoryId
          ? tx('empty_cat', 'No hay publicaciones en esta categoría.')
          : tx('empty', 'Aún no hay publicaciones públicas.');
      }
      if (more) more.hidden = true;
      return;
    }

    if (status) status.hidden = true;
    list.innerHTML = state.posts
      .map(function (p) {
        var who = esc(p.author_display_name || tx('user', 'Usuario'));
        var when = esc(formatDate(p.created_at));
        var official = p.is_official
          ? '<span class="cp-official notranslate" translate="no">NutriPlant PRO</span> · '
          : '';
        var cat = catById(p.category_id);
        var catHtml = cat
          ? '<span class="cp-list-cat">' + esc(categoryLabel(cat.slug)) + '</span>'
          : '';
        var cropHtml = p.crop_tag
          ? '<span class="cp-list-cat cp-list-cat--crop">' + esc(p.crop_tag) + '</span>'
          : '';
        return (
          '<li class="cp-list-item">' +
          '<a href="' +
          esc(postUrl(p.id)) +
          '">' +
          '<div class="cp-list-meta">' +
          official +
          who +
          (when ? ' · ' + when : '') +
          '</div>' +
          (catHtml || cropHtml
            ? '<div class="cp-list-tags">' + catHtml + cropHtml + '</div>'
            : '') +
          '<h2>' +
          esc(p.title || tx('untitled', 'Sin título')) +
          '</h2>' +
          '<p class="cp-list-excerpt">' +
          esc(excerpt(p.body, 200)) +
          '</p>' +
          '<span class="cp-list-go">' +
          esc(tx('read', 'Leer →')) +
          '</span>' +
          '</a></li>'
        );
      })
      .join('');

    if (more) {
      more.hidden = !state.hasMore;
      more.disabled = !!state.loading;
    }
  }

  async function loadCategories() {
    var client = getClient();
    if (!client) return;
    var res = await client
      .from('community_categories')
      .select('id, slug, sort_order')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res.error) {
      console.error(res.error);
      return;
    }
    state.categories = res.data || [];
    renderFilters();
  }

  async function loadMore(reset) {
    var client = getClient();
    var status = document.getElementById('cpStatus');
    if (!client) {
      if (status) {
        status.hidden = false;
        status.textContent = tx('no_cloud', 'No hay conexión con la nube.');
      }
      return;
    }
    if (state.loading) return;
    state.loading = true;
    if (reset) {
      state.posts = [];
      state.oldest = null;
      state.hasMore = false;
    }
    render();

    try {
      var q = client
        .from('community_posts')
        .select(
          'id, title, body, author_display_name, category_id, crop_tag, is_official, created_at'
        )
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(PAGE);
      if (state.categoryId) q = q.eq('category_id', state.categoryId);
      if (!reset && state.oldest) {
        q = q.lt('created_at', state.oldest);
      }
      var res = await q;
      if (res.error) throw res.error;
      var rows = res.data || [];
      state.hasMore = rows.length === PAGE;
      if (reset) state.posts = rows;
      else state.posts = state.posts.concat(rows);
      if (state.posts.length) {
        state.oldest = state.posts[state.posts.length - 1].created_at;
      }
    } catch (e) {
      console.error(e);
      if (status) {
        status.hidden = false;
        status.textContent = tx('load_error', 'No se pudieron cargar las publicaciones.');
      }
    } finally {
      state.loading = false;
      render();
    }
  }

  function init() {
    var more = document.getElementById('cpLoadMore');
    if (more) {
      more.addEventListener('click', function () {
        loadMore(false);
      });
    }
    var filters = document.getElementById('cpFilters');
    if (filters) {
      filters.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-cat]');
        if (!chip) return;
        var next = chip.getAttribute('data-cat') || null;
        if (next === '') next = null;
        if (state.categoryId === next) return;
        state.categoryId = next;
        renderFilters();
        loadMore(true);
      });
    }
    loadCategories().then(function () {
      loadMore(true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
