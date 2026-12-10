/**
 * Community PRO — listado público (lectura).
 * Usa Supabase anon (misma config que el resto del sitio).
 */
(function () {
  'use strict';

  var PAGE = 20;
  var state = { posts: [], oldest: null, hasMore: false, loading: false };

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
      return d.toLocaleDateString(undefined, {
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

  function render() {
    var list = document.getElementById('cpList');
    var status = document.getElementById('cpStatus');
    var more = document.getElementById('cpLoadMore');
    if (!list) return;

    if (!state.posts.length && !state.loading) {
      list.innerHTML = '';
      if (status) {
        status.hidden = false;
        status.textContent = 'Aún no hay publicaciones públicas.';
      }
      if (more) more.hidden = true;
      return;
    }

    if (status) status.hidden = true;
    list.innerHTML = state.posts
      .map(function (p) {
        var who = esc(p.author_display_name || 'Usuario');
        var when = esc(formatDate(p.created_at));
        var official = p.is_official
          ? '<span class="cp-official notranslate" translate="no">NutriPlant PRO</span> · '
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
          '<h2>' +
          esc(p.title || 'Sin título') +
          '</h2>' +
          '<p class="cp-list-excerpt">' +
          esc(excerpt(p.body, 200)) +
          '</p>' +
          '<span class="cp-list-go">Leer →</span>' +
          '</a></li>'
        );
      })
      .join('');

    if (more) {
      more.hidden = !state.hasMore;
      more.disabled = !!state.loading;
    }
  }

  async function loadMore(reset) {
    var client = getClient();
    var status = document.getElementById('cpStatus');
    if (!client) {
      if (status) {
        status.hidden = false;
        status.textContent = 'No hay conexión con la nube.';
      }
      return;
    }
    if (state.loading) return;
    state.loading = true;
    render();

    try {
      var q = client
        .from('community_posts')
        .select('id, title, body, author_display_name, is_official, created_at')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(PAGE);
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
        status.textContent = 'No se pudieron cargar las publicaciones.';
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
    loadMore(true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
