/**
 * Community PRO — overlay + FAB (Fase 2).
 * Spec: docs/COMUNIDAD-PRO-PLAN.md
 * Depende de: getSupabaseClient, np_user / auth, NpI18n (opcional).
 */
(function () {
  'use strict';

  var PAGE_SIZE = 10;
  var COMMENT_PAGE = 3;
  var REACTIONS = [
    { type: 'like', emoji: '👍' },
    { type: 'sprout', emoji: '🌱' },
    { type: 'idea', emoji: '💡' },
    { type: 'clap', emoji: '👏' },
    { type: 'think', emoji: '🤔' }
  ];
  var AVATAR_COLORS = ['#dbeafe', '#e0e7ff', '#cffafe', '#ecfccb', '#fce7f3', '#ffedd5'];
  var AVATAR_TEXT = ['#1e40af', '#3730a3', '#0e7490', '#3f6212', '#9d174d', '#c2410c'];

  var state = {
    open: false,
    loading: false,
    posts: [],
    categories: [],
    categoryId: null,
    search: '',
    hasMore: false,
    oldestCreatedAt: null,
    comments: {},
    commentCounts: {},
    reactions: {},
    myReactions: {},
    expandedPosts: {},
    expandedComments: {},
    commentsOpen: {},
    commentHasMore: {},
    notifications: [],
    showNotifications: false,
    lastPostAt: 0,
    lastCommentAt: 0
  };

  var els = {};

  function t(key, fallback, params) {
    try {
      if (window.NpI18n && typeof window.NpI18n.t === 'function') {
        var out = window.NpI18n.t(key, params);
        if (out && out !== key) return out;
      }
    } catch (e) {}
    var s = fallback != null ? String(fallback) : key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(params[k]));
      });
    }
    return s;
  }

  function getClient() {
    return (typeof window.getSupabaseClient === 'function' && window.getSupabaseClient()) || null;
  }

  function getUser() {
    try {
      var raw = localStorage.getItem('np_user');
      if (!raw) return null;
      var u = JSON.parse(raw);
      if (!u || (!u.id && !u.userId)) return null;
      if (!u.id && u.userId) u.id = u.userId;
      return u;
    } catch (e) {
      return null;
    }
  }

  function isAdmin(user) {
    return !!(user && (user.isAdmin === true || user.is_admin === true));
  }

  function hasCommunityAccess(user) {
    if (!user) return false;
    if (isAdmin(user)) return true;
    var status = String(user.subscription_status || '').toLowerCase();
    if (status === 'active') return true;
    if (status === 'cancelled' && user.cancelled_by_admin !== true) {
      var next = user.next_payment_date;
      if (next) {
        var end = new Date(String(next).length <= 10 ? next + 'T23:59:59' : next);
        if (!isNaN(end.getTime()) && new Date() <= end) return true;
      }
    }
    return false;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    var parts = String(name || 'U')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function avatarStyle(name) {
    var n = String(name || 'U');
    var h = 0;
    for (var i = 0; i < n.length; i++) h = (h + n.charCodeAt(i) * (i + 1)) % 997;
    var idx = h % AVATAR_COLORS.length;
    return 'background:' + AVATAR_COLORS[idx] + ';color:' + AVATAR_TEXT[idx];
  }

  function relativeTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var sec = Math.round((Date.now() - d.getTime()) / 1000);
    if (sec < 60) return t('community.time_just_now', 'Justo ahora');
    var min = Math.floor(sec / 60);
    if (min < 60) return t('community.time_minutes', 'Hace {n} min', { n: min });
    var hr = Math.floor(min / 60);
    if (hr < 24) return t('community.time_hours', 'Hace {n} h', { n: hr });
    var days = Math.floor(hr / 24);
    if (days < 30) return t('community.time_days', 'Hace {n} d', { n: days });
    try {
      return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function categoryLabel(slug) {
    var map = {
      'aportes-tecnicos': t('community.cat_aportes', 'Aportes técnicos'),
      'preguntas-tecnicas': t('community.cat_preguntas', 'Preguntas técnicas'),
      'nutricion-vegetal': t('community.cat_nutricion', 'Nutrición vegetal'),
      fertirriego: t('community.cat_fertirriego', 'Fertirriego'),
      'fisiologia-vegetal': t('community.cat_fisiologia', 'Fisiología vegetal'),
      'suelos-calidad-agua': t('community.cat_suelos', 'Suelos y calidad de agua'),
      'experiencias-campo': t('community.cat_campo', 'Experiencias de campo'),
      investigacion: t('community.cat_invest', 'Investigación'),
      otros: t('community.cat_otros', 'Otros temas')
    };
    return map[slug] || slug || '';
  }

  function peopleSvg(size) {
    size = size || 22;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
    );
  }

  function ensureDom() {
    var dock = document.getElementById('npFabDock');
    var bubble = document.getElementById('chatBubble');
    if (bubble && !dock) {
      dock = document.createElement('div');
      dock.className = 'np-fab-dock';
      dock.id = 'npFabDock';
      bubble.parentNode.insertBefore(dock, bubble);
      dock.appendChild(bubble);
      bubble.classList.add('np-fab-ai');
      bubble.removeAttribute('onclick');
    }

    var fab = document.getElementById('npCommunityFab');
    if (!fab && dock) {
      fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'npCommunityFab';
      fab.className = 'np-fab-community';
      fab.setAttribute('aria-label', 'Community PRO');
      fab.title = 'Community PRO';
      fab.innerHTML =
        '<span class="np-fab-community-dot" id="npCommunityFabDot" hidden></span>' + peopleSvg(22);
      dock.appendChild(fab);
    }

    var panel = document.getElementById('npCommunityPanel');
    if (panel && panel.getAttribute('data-np-community-ui') !== '3') {
      panel.parentNode.removeChild(panel);
      panel = null;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'npCommunityPanel';
      panel.className = 'np-community-panel';
      panel.setAttribute('data-np-community-ui', '3');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-hidden', 'true');
      panel.innerHTML =
        '<div class="np-community-header">' +
        '<div class="np-community-header-left">' +
        '<div class="np-community-header-icon">' +
        peopleSvg(20) +
        '</div>' +
        '<div>' +
        '<div class="np-community-brand notranslate" translate="no">Community PRO</div>' +
        '<p class="np-community-subtitle" id="npCommunitySubtitle"></p>' +
        '</div></div>' +
        '<div class="np-community-header-actions">' +
        '<button type="button" class="np-community-bell" id="npCommunityBell" title="Avisos" aria-label="Avisos">🔔</button>' +
        '<button type="button" class="np-community-close" id="npCommunityClose" aria-label="Close">×</button>' +
        '</div></div>' +
        '<div class="np-community-notifications" id="npCommunityNotifications" hidden></div>' +
        '<div class="np-community-toolbar" id="npCommunityToolbar">' +
        '<input type="search" class="np-community-search" id="npCommunitySearch" />' +
        '<div class="np-community-filters" id="npCommunityFilters"></div>' +
        '</div>' +
        '<div class="np-community-composer" id="npCommunityComposer">' +
        '<input type="text" class="np-community-composer-title" id="npCommunityTitle" maxlength="200" />' +
        '<textarea class="np-community-composer-body" id="npCommunityBody" maxlength="12000"></textarea>' +
        '<div class="np-community-composer-row">' +
        '<select id="npCommunityCategorySelect"></select>' +
        '<input type="text" id="npCommunityCrop" maxlength="80" style="flex:1 1 100px;border:1px solid var(--np-community-border);border-radius:8px;padding:6px 8px;font-size:12px" />' +
        '<button type="button" class="np-community-publish" id="npCommunityPublish"></button>' +
        '</div></div>' +
        '<div class="np-community-feed" id="npCommunityFeed"></div>' +
        '<p class="np-community-disclaimer" id="npCommunityDisclaimer"></p>';
      document.body.appendChild(panel);
    }

    els.dock = document.getElementById('npFabDock');
    els.fab = document.getElementById('npCommunityFab');
    els.dot = document.getElementById('npCommunityFabDot');
    els.panel = document.getElementById('npCommunityPanel');
    els.close = document.getElementById('npCommunityClose');
    els.bell = document.getElementById('npCommunityBell');
    els.notifications = document.getElementById('npCommunityNotifications');
    els.subtitle = document.getElementById('npCommunitySubtitle');
    els.search = document.getElementById('npCommunitySearch');
    els.filters = document.getElementById('npCommunityFilters');
    els.composer = document.getElementById('npCommunityComposer');
    els.title = document.getElementById('npCommunityTitle');
    els.body = document.getElementById('npCommunityBody');
    els.catSelect = document.getElementById('npCommunityCategorySelect');
    els.crop = document.getElementById('npCommunityCrop');
    els.publish = document.getElementById('npCommunityPublish');
    els.feed = document.getElementById('npCommunityFeed');
    els.toolbar = document.getElementById('npCommunityToolbar');
    els.disclaimer = document.getElementById('npCommunityDisclaimer');
  }

  function applyLabels() {
    if (els.subtitle) {
      els.subtitle.textContent = t(
        'community.subtitle',
        'Espacio exclusivo para suscriptores'
      );
    }
    if (els.search) {
      els.search.placeholder = t('community.search', 'Buscar publicaciones…');
    }
    if (els.title) {
      els.title.placeholder = t('community.title_ph', 'Título de la publicación');
    }
    if (els.body) {
      els.body.placeholder = t(
        'community.body_ph',
        'Comparte una experiencia, pregunta o aporte técnico…'
      );
    }
    if (els.crop) {
      els.crop.placeholder = t('community.crop_ph', 'Cultivo (opcional)');
    }
    if (els.publish) {
      els.publish.textContent = t('community.publish', 'Publicar');
    }
    if (els.fab) {
      els.fab.title = 'Community PRO';
      els.fab.setAttribute('aria-label', 'Community PRO');
    }
    if (els.disclaimer) {
      els.disclaimer.textContent = t(
        'community.disclaimer',
        'Las publicaciones son experiencias de suscriptores (no doctrina NutriPlant). Otros suscriptores pueden consultarlas también desde el complemento ChatGPT (solo lectura).'
      );
    }
    if (els.bell) {
      els.bell.title = t('community.notifications', 'Avisos');
    }
  }

  function closeChatIfOpen() {
    try {
      if (window.nutriPlantChat && window.nutriPlantChat.isOpen && typeof window.nutriPlantChat.minimizeChat === 'function') {
        window.nutriPlantChat.minimizeChat();
      } else {
        var chatPanel = document.getElementById('chatPanel');
        if (chatPanel) chatPanel.classList.remove('open');
      }
    } catch (e) {}
  }

  function setOpen(open) {
    state.open = !!open;
    if (!els.panel) return;
    if (state.open) {
      els.panel.classList.add('open');
      els.panel.setAttribute('aria-hidden', 'false');
      closeChatIfOpen();
    } else {
      els.panel.classList.remove('open');
      els.panel.setAttribute('aria-hidden', 'true');
    }
  }

  async function refreshUnreadDot() {
    if (!els.dot) return;
    var user = getUser();
    var client = getClient();
    if (!user || !client || !hasCommunityAccess(user)) {
      els.dot.hidden = true;
      return;
    }
    try {
      var res = await client
        .from('community_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .is('read_at', null);
      var n = res.count || 0;
      els.dot.hidden = n < 1;
    } catch (e) {
      els.dot.hidden = true;
    }
  }

  async function markNotificationsRead() {
    var user = getUser();
    var client = getClient();
    if (!user || !client) return;
    try {
      await client
        .from('community_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .is('read_at', null);
    } catch (e) {}
    if (els.dot) els.dot.hidden = true;
  }

  async function loadCategories() {
    var client = getClient();
    if (!client) return;
    var res = await client
      .from('community_categories')
      .select('id, slug, sort_order')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res.error) throw res.error;
    state.categories = res.data || [];
    renderFilters();
    renderCategorySelect();
  }

  function renderFilters() {
    if (!els.filters) return;
    var html =
      '<button type="button" class="np-community-chip' +
      (!state.categoryId ? ' active' : '') +
      '" data-cat="">' +
      esc(t('community.filter_all', 'Todas')) +
      '</button>';
    state.categories.forEach(function (c) {
      html +=
        '<button type="button" class="np-community-chip' +
        (state.categoryId === c.id ? ' active' : '') +
        '" data-cat="' +
        esc(c.id) +
        '">' +
        esc(categoryLabel(c.slug)) +
        '</button>';
    });
    els.filters.innerHTML = html;
  }

  function renderCategorySelect() {
    if (!els.catSelect) return;
    var html =
      '<option value="">' + esc(t('community.select_category', 'Seleccionar categoría')) + '</option>';
    state.categories.forEach(function (c) {
      html += '<option value="' + esc(c.id) + '">' + esc(categoryLabel(c.slug)) + '</option>';
    });
    els.catSelect.innerHTML = html;
  }

  async function loadPosts(append) {
    var client = getClient();
    if (!client) {
      renderGateOrError(t('community.no_client', 'No hay conexión con la nube.'));
      return;
    }
    state.loading = true;
    if (!append) {
      els.feed.innerHTML =
        '<div class="np-community-status">' + esc(t('community.loading', 'Cargando…')) + '</div>';
    }

    var q = client
      .from('community_posts')
      .select(
        'id, author_id, author_display_name, author_location, title, body, category_id, crop_tag, is_official, pinned, created_at, updated_at'
      )
      .is('deleted_at', null)
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE);

    if (state.categoryId) q = q.eq('category_id', state.categoryId);
    if (state.search) {
      var term = '%' + state.search.replace(/%/g, '') + '%';
      q = q.or('title.ilike.' + term + ',body.ilike.' + term);
    }
    if (append && state.oldestCreatedAt) {
      q = q.lt('created_at', state.oldestCreatedAt);
    }

    var res = await q;
    state.loading = false;
    if (res.error) {
      console.error('[Community PRO]', res.error);
      renderGateOrError(
        t('community.load_error', 'No se pudieron cargar las publicaciones.') +
          ' ' +
          (res.error.message || '')
      );
      return;
    }

    var rows = res.data || [];
    state.hasMore = rows.length === PAGE_SIZE;
    if (!append) {
      state.posts = rows;
      state.reactions = {};
      state.myReactions = {};
      state.commentCounts = {};
    } else {
      state.posts = state.posts.concat(rows);
    }
    if (rows.length) {
      state.oldestCreatedAt = rows[rows.length - 1].created_at;
    }

    var ids = rows.map(function (r) {
      return r.id;
    });
    if (ids.length) await loadReactionsFor(ids);
    if (ids.length) await loadCommentCounts(ids);
    renderFeed();
  }

  async function loadReactionsFor(postIds) {
    var client = getClient();
    var user = getUser();
    if (!client || !postIds.length) return;
    var res = await client
      .from('community_reactions')
      .select('post_id, user_id, reaction_type')
      .in('post_id', postIds);
    if (res.error) return;
    (res.data || []).forEach(function (r) {
      if (!state.reactions[r.post_id]) state.reactions[r.post_id] = {};
      state.reactions[r.post_id][r.reaction_type] =
        (state.reactions[r.post_id][r.reaction_type] || 0) + 1;
      if (user && r.user_id === user.id) state.myReactions[r.post_id] = r.reaction_type;
    });
  }

  async function loadCommentCounts(postIds) {
    var client = getClient();
    if (!client || !postIds.length) return;
    var res = await client
      .from('community_comments')
      .select('post_id')
      .in('post_id', postIds)
      .is('deleted_at', null);
    if (res.error) return;
    (res.data || []).forEach(function (c) {
      state.commentCounts[c.post_id] = (state.commentCounts[c.post_id] || 0) + 1;
    });
  }

  function catSlugById(id) {
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i].slug;
    }
    return '';
  }

  function renderGateOrError(msg) {
    if (!els.feed) return;
    els.feed.innerHTML = '<div class="np-community-status">' + esc(msg) + '</div>';
  }

  function renderFeed() {
    if (!els.feed) return;
    var user = getUser();
    if (!state.posts.length) {
      els.feed.innerHTML =
        '<div class="np-community-empty">' +
        esc(t('community.empty', 'Aún no hay publicaciones. Sé el primero en compartir un aporte.')) +
        '</div>';
      return;
    }

    var html = '';
    state.posts.forEach(function (p) {
      html += renderPostCard(p, user);
    });
    if (state.hasMore) {
      html +=
        '<button type="button" class="np-community-load-more" id="npCommunityLoadMore">' +
        esc(t('community.load_more', 'Cargar más')) +
        '</button>';
    }
    els.feed.innerHTML = html;
  }

  function renderPostCard(p, user) {
    var name = p.author_display_name || 'Usuario';
    var collapsed = !state.expandedPosts[p.id] && String(p.body || '').length > 280;
    var bodyClass = 'np-community-post-body' + (collapsed ? ' is-collapsed' : '');
    var counts = state.reactions[p.id] || {};
    var mine = state.myReactions[p.id];
    var ccount = state.commentCounts[p.id] || 0;
    var canEdit = user && (user.id === p.author_id || isAdmin(user));
    var slug = catSlugById(p.category_id);

    var reactHtml = REACTIONS.map(function (r) {
      var n = counts[r.type] || 0;
      return (
        '<button type="button" class="np-community-react' +
        (mine === r.type ? ' active' : '') +
        '" data-react="' +
        r.type +
        '" data-post="' +
        esc(p.id) +
        '" title="' +
        esc(r.type) +
        '">' +
        r.emoji +
        (n ? ' ' + n : '') +
        '</button>'
      );
    }).join('');

    var commentsBlock = '';
    if (state.commentsOpen[p.id]) {
      commentsBlock = '<div class="np-community-comments" data-comments-for="' + esc(p.id) + '">';
      var list = state.comments[p.id] || [];
      list.forEach(function (c) {
        commentsBlock += renderComment(c);
      });
      if (state.commentHasMore[p.id]) {
        commentsBlock +=
          '<button type="button" class="np-community-more" data-more-comments="' +
          esc(p.id) +
          '">' +
          esc(t('community.more_comments', 'Ver más comentarios')) +
          '</button>';
      }
      commentsBlock +=
        '<div class="np-community-comment-form">' +
        '<input type="text" maxlength="5000" placeholder="' +
        esc(t('community.comment_ph', 'Escribe un comentario…')) +
        '" data-comment-input="' +
        esc(p.id) +
        '" />' +
        '<button type="button" data-comment-send="' +
        esc(p.id) +
        '" title="' +
        esc(t('community.send', 'Enviar')) +
        '">➤</button>' +
        '</div></div>';
    }

    return (
      '<article class="np-community-post" data-post-id="' +
      esc(p.id) +
      '">' +
      '<div class="np-community-post-head">' +
      '<div class="np-community-avatar" style="' +
      avatarStyle(name) +
      '">' +
      esc(initials(name)) +
      '</div>' +
      '<div class="np-community-meta">' +
      '<div class="np-community-author">' +
      esc(name) +
      (p.is_official
        ? '<span class="np-community-official notranslate" translate="no">Community PRO</span>'
        : '') +
      '</div>' +
      '<div class="np-community-when">' +
      esc(relativeTime(p.created_at)) +
      (p.author_location ? ' · ' + esc(p.author_location) : '') +
      (p.pinned ? ' · 📌' : '') +
      '</div>' +
      '<div class="np-community-tags">' +
      (slug ? '<span class="np-community-tag">' + esc(categoryLabel(slug)) + '</span>' : '') +
      (p.crop_tag ? '<span class="np-community-tag">' + esc(p.crop_tag) + '</span>' : '') +
      '</div></div>' +
      (canEdit
        ? '<button type="button" class="np-community-post-menu" data-post-menu="' +
          esc(p.id) +
          '" title="' +
          esc(t('community.menu', 'Opciones')) +
          '">⋯</button>'
        : '') +
      '</div>' +
      '<h3 class="np-community-post-title">' +
      esc(p.title) +
      '</h3>' +
      '<div class="' +
      bodyClass +
      '" data-body="' +
      esc(p.id) +
      '">' +
      esc(p.body) +
      '</div>' +
      (collapsed
        ? '<button type="button" class="np-community-more" data-expand-post="' +
          esc(p.id) +
          '">' +
          esc(t('community.read_more', 'Leer más')) +
          '</button>'
        : state.expandedPosts[p.id] && String(p.body || '').length > 280
          ? '<button type="button" class="np-community-more" data-collapse-post="' +
            esc(p.id) +
            '">' +
            esc(t('community.read_less', 'Ver menos')) +
            '</button>'
          : '') +
      '<div class="np-community-actions">' +
      '<div class="np-community-reactions">' +
      reactHtml +
      '</div>' +
      '<button type="button" class="np-community-comments-toggle" data-toggle-comments="' +
      esc(p.id) +
      '">' +
      esc(
        t('community.comments_n', '{n} comentarios', {
          n: ccount
        })
      ) +
      '</button>' +
      '</div>' +
      commentsBlock +
      '</article>'
    );
  }

  function renderComment(c) {
    var name = c.author_display_name || 'Usuario';
    var long = String(c.body || '').length > 180;
    var collapsed = long && !state.expandedComments[c.id];
    return (
      '<div class="np-community-comment" data-comment-id="' +
      esc(c.id) +
      '">' +
      '<div class="np-community-avatar" style="' +
      avatarStyle(name) +
      ';width:28px;height:28px;font-size:10px">' +
      esc(initials(name)) +
      '</div>' +
      '<div class="np-community-comment-body">' +
      '<div class="np-community-author">' +
      esc(name) +
      ' · <span style="font-weight:400;color:#64748b">' +
      esc(relativeTime(c.created_at)) +
      '</span></div>' +
      '<div class="np-community-comment-text' +
      (collapsed ? ' is-collapsed' : '') +
      '">' +
      esc(c.body) +
      '</div>' +
      (collapsed
        ? '<button type="button" class="np-community-more" data-expand-comment="' +
          esc(c.id) +
          '">' +
          esc(t('community.read_more', 'Leer más')) +
          '</button>'
        : '') +
      '</div></div>'
    );
  }

  async function loadComments(postId, append) {
    var client = getClient();
    if (!client) return;
    var existing = state.comments[postId] || [];
    var q = client
      .from('community_comments')
      .select('id, post_id, author_id, author_display_name, parent_id, body, created_at')
      .eq('post_id', postId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true })
      .limit(COMMENT_PAGE);

    if (append && existing.length) {
      q = q.gt('created_at', existing[existing.length - 1].created_at);
    }

    var res = await q;
    if (res.error) {
      console.error(res.error);
      return;
    }
    var rows = res.data || [];
    state.commentHasMore[postId] = rows.length === COMMENT_PAGE;
    state.comments[postId] = append ? existing.concat(rows) : rows;
    renderFeed();
  }

  async function toggleReaction(postId, type) {
    var client = getClient();
    var user = getUser();
    if (!client || !user) return;
    var current = state.myReactions[postId];
    if (current === type) {
      await client
        .from('community_reactions')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id);
      delete state.myReactions[postId];
    } else if (current) {
      await client
        .from('community_reactions')
        .update({ reaction_type: type })
        .eq('post_id', postId)
        .eq('user_id', user.id);
      state.myReactions[postId] = type;
    } else {
      await client.from('community_reactions').insert({
        post_id: postId,
        user_id: user.id,
        reaction_type: type
      });
      state.myReactions[postId] = type;
    }
    state.reactions[postId] = {};
    var res = await client
      .from('community_reactions')
      .select('reaction_type, user_id')
      .eq('post_id', postId);
    (res.data || []).forEach(function (r) {
      state.reactions[postId][r.reaction_type] =
        (state.reactions[postId][r.reaction_type] || 0) + 1;
    });
    renderFeed();
  }

  async function publishPost() {
    var client = getClient();
    var user = getUser();
    if (!client || !user) return;
    if (Date.now() - state.lastPostAt < 20000) {
      alert(t('community.rate_post', 'Espera unos segundos antes de publicar otra vez.'));
      return;
    }
    var title = (els.title.value || '').trim();
    var body = (els.body.value || '').trim();
    var categoryId = els.catSelect.value || null;
    var crop = (els.crop.value || '').trim() || null;
    if (!title) {
      alert(t('community.title_required', 'El título es obligatorio.'));
      return;
    }
    if (!body) {
      alert(t('community.body_required', 'Escribe el contenido de la publicación.'));
      return;
    }
    if (!categoryId) {
      alert(t('community.category_required', 'Selecciona una categoría.'));
      return;
    }
    els.publish.disabled = true;
    var payload = {
      author_id: user.id,
      author_display_name: user.name || user.email || 'Usuario',
      author_location: user.location || null,
      title: title,
      body: body,
      category_id: categoryId,
      crop_tag: crop,
      is_official: isAdmin(user)
    };
    var res = await client.from('community_posts').insert(payload).select('id').single();
    els.publish.disabled = false;
    if (res.error) {
      alert(res.error.message || t('community.publish_error', 'No se pudo publicar.'));
      return;
    }
    els.title.value = '';
    els.body.value = '';
    els.crop.value = '';
    els.catSelect.value = '';
    state.lastPostAt = Date.now();
    await loadPosts(false);
  }

  async function sendComment(postId) {
    var client = getClient();
    var user = getUser();
    if (!client || !user) return;
    if (Date.now() - state.lastCommentAt < 5000) {
      alert(t('community.rate_comment', 'Espera un momento antes de comentar otra vez.'));
      return;
    }
    var input = els.feed.querySelector('[data-comment-input="' + postId + '"]');
    if (!input) return;
    var body = (input.value || '').trim();
    if (!body) return;
    var res = await client.from('community_comments').insert({
      post_id: postId,
      author_id: user.id,
      author_display_name: user.name || user.email || 'Usuario',
      body: body
    });
    if (res.error) {
      alert(res.error.message || t('community.comment_error', 'No se pudo comentar.'));
      return;
    }
    input.value = '';
    state.lastCommentAt = Date.now();
    state.commentCounts[postId] = (state.commentCounts[postId] || 0) + 1;
    await loadComments(postId, false);
  }

  async function deletePost(postId) {
    var client = getClient();
    var user = getUser();
    if (!client || !user) return;
    if (!confirm(t('community.confirm_delete', '¿Eliminar esta publicación?'))) return;
    var res = await client
      .from('community_posts')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', postId);
    if (res.error) {
      alert(res.error.message);
      return;
    }
    state.posts = state.posts.filter(function (p) {
      return p.id !== postId;
    });
    renderFeed();
  }

  async function togglePin(postId, pinned) {
    var client = getClient();
    var user = getUser();
    if (!client || !user || !isAdmin(user)) return;
    var res = await client
      .from('community_posts')
      .update({
        pinned: !!pinned,
        pinned_at: pinned ? new Date().toISOString() : null
      })
      .eq('id', postId);
    if (res.error) {
      alert(res.error.message);
      return;
    }
    await loadPosts(false);
  }

  async function toggleOfficial(postId, official) {
    var client = getClient();
    var user = getUser();
    if (!client || !user || !isAdmin(user)) return;
    var res = await client
      .from('community_posts')
      .update({ is_official: !!official })
      .eq('id', postId);
    if (res.error) {
      alert(res.error.message);
      return;
    }
    await loadPosts(false);
  }

  async function loadNotifications() {
    var client = getClient();
    var user = getUser();
    if (!client || !user || !els.notifications) return;
    var res = await client
      .from('community_notifications')
      .select('id, type, post_id, comment_id, payload, read_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);
    state.notifications = res.data || [];
    renderNotifications();
  }

  function notifLabel(n) {
    if (n.type === 'comment_on_post') return t('community.notif_comment', 'Nuevo comentario en tu publicación');
    if (n.type === 'reply_on_comment') return t('community.notif_reply', 'Respuesta a tu comentario');
    if (n.type === 'reaction_on_post') return t('community.notif_reaction', 'Nueva reacción en tu publicación');
    if (n.type === 'admin_announcement') return t('community.notif_admin', 'Aviso de Community PRO');
    return n.type;
  }

  function renderNotifications() {
    if (!els.notifications) return;
    if (!state.notifications.length) {
      els.notifications.innerHTML =
        '<div class="np-community-status">' +
        esc(t('community.notif_empty', 'Sin avisos por ahora.')) +
        '</div>';
      return;
    }
    els.notifications.innerHTML = state.notifications
      .map(function (n) {
        return (
          '<div class="np-community-notif-item' +
          (n.read_at ? '' : ' is-unread') +
          '">' +
          '<div>' +
          esc(notifLabel(n)) +
          '</div>' +
          '<div class="np-community-when">' +
          esc(relativeTime(n.created_at)) +
          '</div></div>'
        );
      })
      .join('');
  }

  function openPostMenu(postId) {
    var user = getUser();
    var post = null;
    for (var i = 0; i < state.posts.length; i++) {
      if (state.posts[i].id === postId) {
        post = state.posts[i];
        break;
      }
    }
    if (!post || !user) return;
    var admin = isAdmin(user);
    var owner = user.id === post.author_id;
    var options = [];
    if (admin) {
      options.push(post.pinned ? '1) Desfijar' : '1) Fijar arriba');
      options.push(post.is_official ? '2) Quitar oficial' : '2) Marcar oficial');
    }
    if (owner || admin) options.push((admin ? '3) ' : '1) ') + 'Eliminar');
    options.push(t('community.menu_cancel', 'Cancelar'));
    var msg =
      t('community.menu_title', 'Opciones de la publicación') +
      '\n' +
      options.join('\n') +
      '\n\n' +
      t('community.menu_choose', 'Escribe el número de la opción:');
    var choice = prompt(msg, '');
    if (!choice) return;
    var n = String(choice).trim();
    if (admin && (n === '1' || n.toLowerCase().indexOf('fij') === 0 || n.toLowerCase().indexOf('pin') === 0 || n.toLowerCase().indexOf('desfij') === 0)) {
      togglePin(postId, !post.pinned);
      return;
    }
    if (admin && (n === '2' || n.toLowerCase().indexOf('oficial') === 0 || n.toLowerCase().indexOf('official') === 0)) {
      toggleOfficial(postId, !post.is_official);
      return;
    }
    if (
      n === '3' ||
      (!admin && n === '1') ||
      n.toLowerCase().indexOf('elimin') === 0 ||
      n.toLowerCase().indexOf('delete') === 0 ||
      n.toLowerCase() === 'borrar'
    ) {
      deletePost(postId);
    }
  }

  function showGate() {
    if (els.toolbar) els.toolbar.style.display = 'none';
    if (els.composer) els.composer.style.display = 'none';
    els.feed.innerHTML =
      '<div class="np-community-gate"><strong>' +
      esc(t('community.gate_title', 'Community PRO es exclusivo para suscriptores')) +
      '</strong>' +
      esc(
        t(
          'community.gate_body',
          'Activa tu suscripción para ver y participar en el muro de conocimiento agronómico.'
        )
      ) +
      '</div>';
  }

  function showAccessUi() {
    if (els.toolbar) els.toolbar.style.display = '';
    if (els.composer) els.composer.style.display = '';
  }

  async function openCommunity() {
    ensureDom();
    applyLabels();
    setOpen(true);
    var user = getUser();
    if (!user) {
      showGate();
      return;
    }
    if (!hasCommunityAccess(user)) {
      showGate();
      return;
    }
    showAccessUi();
    markNotificationsRead();
    try {
      await loadCategories();
      await loadPosts(false);
    } catch (e) {
      console.error(e);
      renderGateOrError(
        t('community.load_error', 'No se pudieron cargar las publicaciones.') +
          (e && e.message ? ' ' + e.message : '')
      );
    }
  }

  function closeCommunity() {
    setOpen(false);
  }

  function toggleCommunity() {
    if (state.open) closeCommunity();
    else openCommunity();
  }

  function onFeedClick(e) {
    var tEl = e.target.closest('[data-react]');
    if (tEl) {
      toggleReaction(tEl.getAttribute('data-post'), tEl.getAttribute('data-react'));
      return;
    }
    tEl = e.target.closest('[data-expand-post]');
    if (tEl) {
      state.expandedPosts[tEl.getAttribute('data-expand-post')] = true;
      renderFeed();
      return;
    }
    tEl = e.target.closest('[data-collapse-post]');
    if (tEl) {
      delete state.expandedPosts[tEl.getAttribute('data-collapse-post')];
      renderFeed();
      return;
    }
    tEl = e.target.closest('[data-expand-comment]');
    if (tEl) {
      state.expandedComments[tEl.getAttribute('data-expand-comment')] = true;
      renderFeed();
      return;
    }
    tEl = e.target.closest('[data-toggle-comments]');
    if (tEl) {
      var pid = tEl.getAttribute('data-toggle-comments');
      state.commentsOpen[pid] = !state.commentsOpen[pid];
      if (state.commentsOpen[pid]) loadComments(pid, false);
      else renderFeed();
      return;
    }
    tEl = e.target.closest('[data-more-comments]');
    if (tEl) {
      loadComments(tEl.getAttribute('data-more-comments'), true);
      return;
    }
    tEl = e.target.closest('[data-comment-send]');
    if (tEl) {
      sendComment(tEl.getAttribute('data-comment-send'));
      return;
    }
    tEl = e.target.closest('[data-post-menu]');
    if (tEl) {
      openPostMenu(tEl.getAttribute('data-post-menu'));
      return;
    }
    if (e.target.id === 'npCommunityLoadMore' || e.target.closest('#npCommunityLoadMore')) {
      loadPosts(true);
    }
  }

  function bind() {
    ensureDom();
    applyLabels();
    if (els.fab) {
      els.fab.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleCommunity();
      });
    }
    if (els.close) els.close.addEventListener('click', closeCommunity);
    if (els.bell) {
      els.bell.addEventListener('click', function () {
        state.showNotifications = !state.showNotifications;
        if (els.notifications) {
          els.notifications.hidden = !state.showNotifications;
        }
        if (state.showNotifications) loadNotifications();
      });
    }
    if (els.publish) els.publish.addEventListener('click', publishPost);
    if (els.feed) els.feed.addEventListener('click', onFeedClick);
    if (els.filters) {
      els.filters.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-cat]');
        if (!chip) return;
        state.categoryId = chip.getAttribute('data-cat') || null;
        renderFilters();
        loadPosts(false);
      });
    }
    if (els.search) {
      var timer = null;
      els.search.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.search = (els.search.value || '').trim();
          loadPosts(false);
        }, 350);
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.open) closeCommunity();
    });

    // Si abren el chat, cerrar community
    var bubble = document.getElementById('chatBubble');
    if (bubble) {
      bubble.addEventListener(
        'click',
        function () {
          if (state.open) closeCommunity();
        },
        true
      );
    }

    refreshUnreadDot();
    setInterval(refreshUnreadDot, 60000);
  }

  function init() {
    bind();
    window.NpCommunityPro = {
      open: openCommunity,
      close: closeCommunity,
      toggle: toggleCommunity,
      refreshDot: refreshUnreadDot
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
