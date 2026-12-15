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
  /* [from, to, text] — degradados suaves por nombre */
  var AVATAR_GRADIENTS = [
    ['#dbeafe', '#93c5fd', '#1e3a8a'],
    ['#e0e7ff', '#a5b4fc', '#312e81'],
    ['#cffafe', '#67e8f9', '#155e75'],
    ['#dcfce7', '#86efac', '#166534'],
    ['#fce7f3', '#f9a8d4', '#9d174d'],
    ['#ffedd5', '#fdba74', '#9a3412'],
    ['#e2e8f0', '#94a3b8', '#0f172a'],
    ['#ede9fe', '#c4b5fd', '#5b21b6']
  ];
  var AVATAR_OFFICIAL = ['#1e40af', '#0ea5e9', '#ffffff'];

  var state = {
    open: false,
    loading: false,
    posts: [],
    categories: [],
    categoryId: null,
    composerCollapsed: true,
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
    translateCache: {},
    translatedBodies: {},
    translatedComments: {},
    lastPostAt: 0,
    lastCommentAt: 0,
    editingPostId: null,
    editingCommentId: null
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
      if (!u || (!u.id && !u.userId && !u.user_id)) return null;
      if (!u.id && u.userId) u.id = u.userId;
      if (!u.id && u.user_id) u.id = u.user_id;
      var uid = u.id || localStorage.getItem('nutriplant_user_id');
      if (uid) {
        try {
          var profileRaw = localStorage.getItem('nutriplant_user_' + uid);
          if (profileRaw) {
            var profile = JSON.parse(profileRaw);
            if (profile && typeof profile === 'object') {
              u = Object.assign({}, profile, u, {
                id: u.id || profile.id || uid,
                subscription_status:
                  profile.subscription_status || u.subscription_status || null,
                cancelled_by_admin:
                  profile.cancelled_by_admin != null
                    ? profile.cancelled_by_admin
                    : u.cancelled_by_admin,
                next_payment_date: profile.next_payment_date || u.next_payment_date || null,
                name: u.name || profile.name || null,
                location:
                  u.location != null && u.location !== ''
                    ? u.location
                    : profile.location != null
                      ? profile.location
                      : null,
                isAdmin:
                  u.isAdmin === true ||
                  u.is_admin === true ||
                  profile.isAdmin === true ||
                  profile.is_admin === true,
                is_admin:
                  u.is_admin === true ||
                  profile.is_admin === true ||
                  u.isAdmin === true ||
                  profile.isAdmin === true
              });
            }
          }
        } catch (e2) {}
      }
      return u;
    } catch (e) {
      return null;
    }
  }

  function isAdmin(user) {
    return !!(user && (user.isAdmin === true || user.is_admin === true));
  }

  function sameUserId(a, b) {
    if (!a || !b) return false;
    return String(a).toLowerCase() === String(b).toLowerCase();
  }

  function canManageContent(user, authorId) {
    if (!user || !user.id) return false;
    return sameUserId(user.id, authorId) || isAdmin(user);
  }

  /** Suscriptor activo (legacy / notificaciones puntito). Ya no es candado del muro. */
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

  function isLoginSurface() {
    try {
      if (document.documentElement && document.documentElement.getAttribute('data-np-community-login') === '1') {
        return true;
      }
      var path = String(location.pathname || '');
      return /login\.html$/i.test(path) || path === '/' || path === '';
    } catch (e) {
      return false;
    }
  }

  /** Interactuar = tener cuenta NutriPlant (PayPal no requerido). */
  function canWriteCommunity(user) {
    return !!(user && user.id);
  }

  function communityWhatsAppUrl() {
    return (
      (window.NUTRIPLANT_APP && window.NUTRIPLANT_APP.communityWhatsAppUrl) ||
      'https://wa.me/13868044542?text=' +
        encodeURIComponent('Hola, necesito ayuda con mi cuenta NutriPlant PRO / Community PRO')
    );
  }

  var COMMUNITY_AUTH_INTENT_KEY = 'np_community_auth_intent';

  function markCommunityAuthIntent() {
    try {
      sessionStorage.setItem(COMMUNITY_AUTH_INTENT_KEY, '1');
    } catch (e) {}
  }

  function communityLoginUrl() {
    return 'login.html?from=community';
  }

  function dismissCommunityLoginForm() {
    var gate = document.getElementById('npCommunityLoginGate');
    if (gate && gate.parentNode) gate.parentNode.removeChild(gate);
  }

  function afterCommunityLoginSuccess() {
    dismissCommunityLoginForm();
    var authGate = document.getElementById('npCommunityAuthGate');
    if (authGate && authGate.parentNode) authGate.parentNode.removeChild(authGate);
    try {
      sessionStorage.removeItem(COMMUNITY_AUTH_INTENT_KEY);
    } catch (e) {}
    var user = getUser();
    // Quedar en Community tras login (aunque hayan cerrado el panel con el form abierto).
    if (!state.open) {
      openCommunity().then(function () {
        applyWriteUi(user);
        renderFeed();
      });
    } else {
      applyWriteUi(user);
      renderFeed();
    }
    try {
      if (typeof window.refreshLoginSessionActiveUI === 'function') {
        window.refreshLoginSessionActiveUI();
      }
    } catch (e2) {}
  }

  async function submitCommunityLogin(email, password, ui) {
    ui = ui || {};
    var errEl = ui.errorEl;
    var btn = ui.submitBtn;
    var setError = function (msg) {
      if (errEl) {
        errEl.hidden = !msg;
        errEl.textContent = msg || '';
      }
    };
    setError('');
    email = String(email || '').trim();
    password = String(password || '');
    if (!email || !password) {
      setError(
        t('community.login_required', 'Ingresa tu correo y contraseña.')
      );
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('community.login_signing', 'Entrando…');
    }
    try {
      var auth = window.nutriplantSupabaseAuth;
      if (auth && typeof auth.isAvailable === 'function' && auth.isAvailable() && typeof auth.signIn === 'function') {
        var result = await auth.signIn(email, password);
        if (result && result.ok) {
          afterCommunityLoginSuccess();
          return;
        }
        setError(
          (result && result.error) ||
            t('community.login_failed', 'No se pudo iniciar sesión. Revisa correo y contraseña.')
        );
      } else {
        setError(
          t(
            'community.login_no_cloud',
            'No hay conexión con la nube. Intenta de nuevo en un momento.'
          )
        );
      }
    } catch (e) {
      setError(
        (e && e.message) ||
          t('community.login_failed', 'No se pudo iniciar sesión. Revisa correo y contraseña.')
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('community.auth_login', 'Iniciar sesión');
      }
    }
  }

  /** Login dentro de Community (correo + contraseña). No manda al login del panel PRO. */
  function showCommunityLoginForm() {
    ensureDom();
    markCommunityAuthIntent();
    var existingAuth = document.getElementById('npCommunityAuthGate');
    if (existingAuth && existingAuth.parentNode) existingAuth.parentNode.removeChild(existingAuth);
    dismissCommunityLoginForm();

    var gate = document.createElement('div');
    gate.id = 'npCommunityLoginGate';
    gate.className = 'np-community-auth-gate';
    gate.innerHTML =
      '<div class="np-community-auth-gate-card np-community-login-card">' +
      '<strong class="notranslate" translate="no">Community PRO</strong>' +
      '<p class="np-community-login-lead">' +
      esc(
        t(
          'community.login_lead',
          'Entra para publicar y comentar. Misma cuenta NutriPlant PRO · Community no pide PayPal.'
        )
      ) +
      '</p>' +
      '<form class="np-community-login-form" data-np-community-login-form="1">' +
      '<label class="np-community-login-label">' +
      esc(t('community.login_email', 'Correo electrónico')) +
      '<input type="email" name="email" autocomplete="username" required class="np-community-login-input" placeholder="' +
      esc(t('community.login_email_ph', 'ej. tu@correo.com')) +
      '" />' +
      '</label>' +
      '<label class="np-community-login-label">' +
      esc(t('community.login_password', 'Contraseña')) +
      '<input type="password" name="password" autocomplete="current-password" required class="np-community-login-input" placeholder="' +
      esc(t('community.login_password_ph', 'Escribe tu contraseña')) +
      '" />' +
      '</label>' +
      '<p class="np-community-login-error" data-np-community-login-error hidden></p>' +
      '<button type="submit" class="np-community-auth-btn np-community-auth-btn--primary np-community-login-submit">' +
      esc(t('community.auth_login', 'Iniciar sesión')) +
      '</button>' +
      '</form>' +
      '<button type="button" class="np-community-auth-btn" data-np-community-login="register">' +
      esc(t('community.auth_register', 'Registrarte')) +
      '</button>' +
      '<a class="np-community-auth-wa" href="' +
      esc(communityWhatsAppUrl()) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(
        t(
          'community.auth_whatsapp',
          '¿No recuerdas tu correo o contraseña? Escríbenos por WhatsApp.'
        )
      ) +
      '</a>' +
      '<button type="button" class="np-community-auth-dismiss" data-np-community-login="dismiss">' +
      esc(t('community.auth_dismiss', 'Seguir mirando')) +
      '</button>' +
      '</div>';

    // En body (no dentro del panel): si cierran Community el form de login sigue visible.
    gate.classList.add('np-community-login-gate--page');
    document.body.appendChild(gate);

    var form = gate.querySelector('[data-np-community-login-form]');
    var errEl = gate.querySelector('[data-np-community-login-error]');
    var submitBtn = gate.querySelector('.np-community-login-submit');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var fd = new FormData(form);
        submitCommunityLogin(fd.get('email'), fd.get('password'), {
          errorEl: errEl,
          submitBtn: submitBtn
        });
      });
    }
    gate.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-np-community-login]');
      if (!btn) return;
      var action = btn.getAttribute('data-np-community-login');
      if (action === 'dismiss') {
        dismissCommunityLoginForm();
        return;
      }
      if (action === 'register') {
        dismissCommunityLoginForm();
        goToCommunityRegister();
      }
    });
    setTimeout(function () {
      var emailInput = gate.querySelector('input[name="email"]');
      if (emailInput) {
        try {
          emailInput.focus();
        } catch (e) {}
      }
    }, 40);
  }

  /** Si ya hay sesión → quedar en Community. Si no → form dentro del panel. */
  function goToCommunityLogin() {
    var user = getUser();
    if (canWriteCommunity(user)) {
      dismissCommunityLoginForm();
      var authGate = document.getElementById('npCommunityAuthGate');
      if (authGate && authGate.parentNode) authGate.parentNode.removeChild(authGate);
      applyWriteUi(user);
      if (!state.open) openCommunity();
      return;
    }
    if (!state.open) {
      openCommunity().then(function () {
        showCommunityLoginForm();
      });
      return;
    }
    showCommunityLoginForm();
  }

  /** Registro Community: cierra el muro para que el modal quede arriba (no detrás). */
  function goToCommunityRegister() {
    markCommunityAuthIntent();
    closeCommunity();
    if (typeof window.showRegistrationModal === 'function') {
      window.showRegistrationModal({ source: 'community_pro' });
      return;
    }
    location.href = communityLoginUrl();
  }

  function communityPublicPostUrl(postId) {
    try {
      var origin = location.origin || '';
      if (!origin || origin.indexOf('file:') === 0) {
        return 'https://nutriplantpro.com/community/p/' + encodeURIComponent(postId);
      }
      return origin.replace(/\/$/, '') + '/community/p/' + encodeURIComponent(postId);
    } catch (e) {
      return '/community/p/' + encodeURIComponent(postId);
    }
  }

  function communityPublicFeedUrl() {
    try {
      var origin = location.origin || '';
      if (!origin || origin.indexOf('file:') === 0) {
        return 'https://nutriplantpro.com/community/';
      }
      return origin.replace(/\/$/, '') + '/community/';
    } catch (e) {
      return '/community/';
    }
  }

  function promptCommunityAuth(reason) {
    ensureDom();
    var existing = document.getElementById('npCommunityAuthGate');
    if (existing) existing.parentNode.removeChild(existing);
    var gate = document.createElement('div');
    gate.id = 'npCommunityAuthGate';
    gate.className = 'np-community-auth-gate';
    gate.innerHTML =
      '<div class="np-community-auth-gate-card">' +
      '<strong class="notranslate" translate="no">Community PRO</strong>' +
      '<p>' +
      esc(
        reason ||
          t(
            'community.auth_needed',
            'Para publicar, comentar o reaccionar en Community PRO inicia sesión o regístrate. Misma cuenta NutriPlant; el dashboard es aparte (PayPal).'
          )
      ) +
      '</p>' +
      '<div class="np-community-auth-gate-actions">' +
      '<button type="button" class="np-community-auth-btn np-community-auth-btn--primary" data-np-community-auth="login">' +
      esc(t('community.auth_login', 'Iniciar sesión')) +
      '</button>' +
      '<button type="button" class="np-community-auth-btn" data-np-community-auth="register">' +
      esc(t('community.auth_register', 'Registrarte')) +
      '</button>' +
      '</div>' +
      '<a class="np-community-auth-wa" href="' +
      esc(communityWhatsAppUrl()) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(t('community.auth_whatsapp', '¿No recuerdas tu correo o contraseña? Escríbenos por WhatsApp.')) +
      '</a>' +
      '<button type="button" class="np-community-auth-dismiss" data-np-community-auth="dismiss">' +
      esc(t('community.auth_dismiss', 'Seguir mirando')) +
      '</button>' +
      '</div>';
    (els.panel || document.body).appendChild(gate);
    gate.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-np-community-auth]');
      if (!btn) return;
      var action = btn.getAttribute('data-np-community-auth');
      if (action === 'dismiss') {
        if (gate.parentNode) gate.parentNode.removeChild(gate);
        return;
      }
      if (action === 'register') {
        if (gate.parentNode) gate.parentNode.removeChild(gate);
        goToCommunityRegister();
        return;
      }
      if (action === 'login') {
        if (gate.parentNode) gate.parentNode.removeChild(gate);
        goToCommunityLogin();
      }
    });
  }

  function requireWriteAccess() {
    var user = getUser();
    if (canWriteCommunity(user)) return user;
    promptCommunityAuth();
    return null;
  }

  function guestBannerHtml() {
    return (
      '<div class="np-community-guest-actions">' +
      '<button type="button" class="np-community-guest-cta np-community-guest-cta--login" data-np-community-auth-login="1">' +
      esc(t('community.auth_login', 'Iniciar sesión')) +
      '</button>' +
      '<button type="button" class="np-community-guest-cta" data-np-community-auth-register="1">' +
      esc(t('community.auth_register', 'Registrarte')) +
      '</button>' +
      '</div>' +
      '<span class="np-community-guest-text">' +
      esc(
        t(
          'community.guest_banner_short',
          'Publicaciones técnicas · entra o regístrate.'
        )
      ) +
      '</span>'
    );
  }

  function applyWriteUi(user) {
    var canWrite = canWriteCommunity(user);
    if (els.composer) els.composer.style.display = canWrite ? '' : 'none';
    if (els.bell) els.bell.style.display = canWrite ? '' : 'none';
    // Subtítulo junto al CTA (no debajo del logo) para que destaque Community PRO.
    if (els.subtitle) {
      els.subtitle.hidden = true;
      els.subtitle.setAttribute('aria-hidden', 'true');
    }
    var banner = document.getElementById('npCommunityGuestBanner');
    var header = els.panel && els.panel.querySelector('.np-community-header');
    var actions = els.panel && els.panel.querySelector('.np-community-header-actions');
    if (!canWrite) {
      if (!banner && els.panel && header) {
        banner = document.createElement('div');
        banner.id = 'npCommunityGuestBanner';
        banner.className = 'np-community-guest-banner';
        banner.innerHTML = guestBannerHtml();
        if (actions) header.insertBefore(banner, actions);
        else header.appendChild(banner);
        banner.addEventListener('click', function (ev) {
          if (ev.target.closest('[data-np-community-auth-register]')) {
            goToCommunityRegister();
            return;
          }
          if (ev.target.closest('[data-np-community-auth-login]')) {
            goToCommunityLogin();
          }
        });
      } else if (banner) {
        if (header && banner.parentNode !== header) {
          if (actions) header.insertBefore(banner, actions);
          else header.appendChild(banner);
        }
        banner.innerHTML = guestBannerHtml();
        banner.hidden = false;
        banner.removeAttribute('hidden');
        banner.style.display = '';
      }
    } else if (banner) {
      banner.hidden = true;
      banner.setAttribute('hidden', '');
      banner.style.display = 'none';
    }
  }

  async function refreshUserSubscriptionFromCloud() {
    var user = getUser();
    var client = getClient();
    if (!user || !user.id || !client) return user;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(user.id))) {
      return user;
    }
    try {
      var res = await client
        .from('profiles')
        .select('subscription_status, cancelled_by_admin, next_payment_date, name, location, is_admin')
        .eq('id', user.id)
        .maybeSingle();
      if (res.error || !res.data) return user;
      var patch = {
        subscription_status: res.data.subscription_status || user.subscription_status || null,
        cancelled_by_admin:
          res.data.cancelled_by_admin != null ? res.data.cancelled_by_admin : user.cancelled_by_admin,
        next_payment_date: res.data.next_payment_date || user.next_payment_date || null,
        name: res.data.name || user.name || null,
        location:
          res.data.location != null && res.data.location !== ''
            ? res.data.location
            : user.location || null
      };
      if (res.data.is_admin != null) {
        patch.is_admin = !!res.data.is_admin;
        patch.isAdmin = !!res.data.is_admin;
      }
      var key = 'nutriplant_user_' + user.id;
      try {
        var prev = {};
        var prevRaw = localStorage.getItem(key);
        if (prevRaw) prev = JSON.parse(prevRaw) || {};
        localStorage.setItem(key, JSON.stringify(Object.assign({}, prev, patch)));
      } catch (e2) {}
      return Object.assign({}, user, patch);
    } catch (e) {
      return user;
    }
  }

  function closeMobileSidebarIfOpen() {
    try {
      var sidebar = document.getElementById('sidebar') || document.querySelector('.sidebar');
      var overlay = document.getElementById('sidebarOverlay') || document.querySelector('.sidebar-overlay');
      if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
      }
      if (overlay) overlay.classList.remove('show');
      document.body.classList.remove('sidebar-open');
    } catch (e) {}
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

  function avatarStyle(name, official) {
    if (official) {
      return (
        'background:linear-gradient(145deg,' +
        AVATAR_OFFICIAL[0] +
        ' 0%,' +
        AVATAR_OFFICIAL[1] +
        ' 100%);color:' +
        AVATAR_OFFICIAL[2]
      );
    }
    var n = String(name || 'U');
    var h = 0;
    for (var i = 0; i < n.length; i++) h = (h + n.charCodeAt(i) * (i + 1)) % 997;
    var g = AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
    return (
      'background:linear-gradient(145deg,' + g[0] + ' 0%,' + g[1] + ' 100%);color:' + g[2]
    );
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

  function communityAssetUrl(fileName) {
    try {
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        var src = scripts[i].src || '';
        if (src.indexOf('np-community-pro.js') !== -1) {
          return src.replace(/np-community-pro\.js(\?.*)?$/i, fileName);
        }
      }
    } catch (e) {}
    return 'assets/' + fileName;
  }

  function findChatBubble() {
    return (
      document.getElementById('chatBubble') ||
      document.getElementById('planProChatBubble') ||
      document.getElementById('adminChatBubble')
    );
  }

  function isChatPanelOpen() {
    var chatPanel = document.getElementById('chatPanel');
    if (chatPanel && chatPanel.classList.contains('open')) return true;
    var planPanel = document.getElementById('planProChatPanel');
    if (planPanel) {
      var pd = String(planPanel.style.display || '').toLowerCase();
      if (pd === 'flex' || planPanel.classList.contains('open')) return true;
    }
    var adminPanel = document.getElementById('adminChatPanel');
    if (adminPanel) {
      var ad = String(adminPanel.style.display || '').toLowerCase();
      if (ad === 'flex' || adminPanel.classList.contains('open')) return true;
    }
    return false;
  }

  function ensureDom() {
    var dock = document.getElementById('npFabDock');
    var bubble = findChatBubble();
    if (bubble && !dock) {
      dock = document.createElement('div');
      dock.className = 'np-fab-dock';
      dock.id = 'npFabDock';
      bubble.parentNode.insertBefore(dock, bubble);
      dock.appendChild(bubble);
      bubble.classList.add('np-fab-ai');
      if (!bubble.classList.contains('chat-bubble')) bubble.classList.add('chat-bubble');
      bubble.removeAttribute('onclick');
    } else if (bubble && dock && bubble.parentNode !== dock) {
      dock.insertBefore(bubble, dock.firstChild);
      bubble.classList.add('np-fab-ai');
      if (!bubble.classList.contains('chat-bubble')) bubble.classList.add('chat-bubble');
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

    ensureSharedBackdrop();

    var panel = document.getElementById('npCommunityPanel');
    if (panel && panel.getAttribute('data-np-community-ui') !== '6') {
      panel.parentNode.removeChild(panel);
      panel = null;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'npCommunityPanel';
      panel.className = 'np-community-panel';
      panel.setAttribute('data-np-community-ui', '6');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-hidden', 'true');
      var logoSrc = communityAssetUrl('community-pro-logo.png');
      panel.innerHTML =
        '<div class="np-community-header">' +
        '<div class="np-community-header-left">' +
        '<div class="np-community-brand notranslate" translate="no" aria-label="Community PRO">' +
        '<img class="np-community-logo" src="' +
        logoSrc +
        '" alt="Community PRO by NutriPlant PRO" width="220" height="48" decoding="async" />' +
        '</div>' +
        '<p class="np-community-subtitle" id="npCommunitySubtitle"></p>' +
        '</div>' +
        '<div class="np-community-header-actions">' +
        '<button type="button" class="np-community-bell" id="npCommunityBell" title="Avisos" aria-label="Avisos">🔔</button>' +
        '<button type="button" class="np-community-close" id="npCommunityClose" aria-label="Close">×</button>' +
        '</div></div>' +
        '<div class="np-community-notifications" id="npCommunityNotifications" hidden></div>' +
        '<div class="np-community-toolbar" id="npCommunityToolbar">' +
        '<input type="search" class="np-community-search" id="npCommunitySearch" />' +
        '<div class="np-community-filters" id="npCommunityFilters"></div>' +
        '</div>' +
        '<div class="np-community-composer is-collapsed" id="npCommunityComposer">' +
        '<button type="button" class="np-community-composer-toggle" id="npCommunityComposerToggle" aria-expanded="false">' +
        '<span class="np-community-composer-toggle-icon" aria-hidden="true">✎</span>' +
        '<span class="np-community-composer-toggle-label" id="npCommunityComposerToggleLabel"></span>' +
        '<span class="np-community-composer-toggle-chevron" aria-hidden="true">▾</span>' +
        '</button>' +
        '<div class="np-community-composer-fields" id="npCommunityComposerFields">' +
        '<input type="text" class="np-community-composer-title" id="npCommunityTitle" maxlength="200" />' +
        '<textarea class="np-community-composer-body" id="npCommunityBody" maxlength="12000"></textarea>' +
        '<div class="np-community-composer-row">' +
        '<label class="np-community-field np-community-field--select">' +
        '<span class="np-community-field-icon" aria-hidden="true">☰</span>' +
        '<select class="np-community-select" id="npCommunityCategorySelect"></select>' +
        '</label>' +
        '<label class="np-community-field np-community-field--crop">' +
        '<span class="np-community-field-icon" aria-hidden="true">🌿</span>' +
        '<input type="text" class="np-community-crop-input" id="npCommunityCrop" maxlength="80" />' +
        '</label>' +
        '<button type="button" class="np-community-publish" id="npCommunityPublish"></button>' +
        '</div></div></div>' +
        '<div class="np-community-feed" id="npCommunityFeed"></div>' +
        '<p class="np-community-disclaimer" id="npCommunityDisclaimer"></p>';
      document.body.appendChild(panel);
    }

    els.dock = document.getElementById('npFabDock');
    els.fab = document.getElementById('npCommunityFab');
    els.dot = document.getElementById('npCommunityFabDot');
    els.backdrop = document.getElementById('npCommunityBackdrop');
    els.panel = document.getElementById('npCommunityPanel');
    els.close = document.getElementById('npCommunityClose');
    els.bell = document.getElementById('npCommunityBell');
    els.notifications = document.getElementById('npCommunityNotifications');
    els.subtitle = document.getElementById('npCommunitySubtitle');
    els.search = document.getElementById('npCommunitySearch');
    els.filters = document.getElementById('npCommunityFilters');
    els.composer = document.getElementById('npCommunityComposer');
    els.composerToggle = document.getElementById('npCommunityComposerToggle');
    els.composerToggleLabel = document.getElementById('npCommunityComposerToggleLabel');
    els.composerFields = document.getElementById('npCommunityComposerFields');
    els.title = document.getElementById('npCommunityTitle');
    els.body = document.getElementById('npCommunityBody');
    els.catSelect = document.getElementById('npCommunityCategorySelect');
    els.crop = document.getElementById('npCommunityCrop');
    els.publish = document.getElementById('npCommunityPublish');
    els.feed = document.getElementById('npCommunityFeed');
    els.toolbar = document.getElementById('npCommunityToolbar');
    els.disclaimer = document.getElementById('npCommunityDisclaimer');
    try {
      var stored = localStorage.getItem('npCommunityComposerCollapsed');
      if (stored === '0') state.composerCollapsed = false;
      if (stored === '1') state.composerCollapsed = true;
    } catch (e) {}
    applyComposerCollapsed();
  }

  function applyComposerCollapsed() {
    if (!els.composer) return;
    var collapsed = !!state.composerCollapsed;
    els.composer.classList.toggle('is-collapsed', collapsed);
    els.composer.classList.toggle('is-expanded', !collapsed);
    if (els.composerToggle) {
      els.composerToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }
    if (els.composerToggleLabel) {
      els.composerToggleLabel.textContent = state.editingPostId
        ? t('community.composer_editing', 'Editando publicación')
        : t('community.composer_new', 'Nueva publicación');
    }
    if (els.composerToggle) {
      els.composerToggle.title = collapsed
        ? t('community.composer_new', 'Nueva publicación')
        : t('community.composer_hide', 'Ocultar editor');
      els.composerToggle.setAttribute(
        'aria-label',
        collapsed
          ? t('community.composer_new', 'Nueva publicación')
          : t('community.composer_hide', 'Ocultar editor')
      );
    }
  }

  function setComposerCollapsed(collapsed) {
    state.composerCollapsed = !!collapsed;
    applyComposerCollapsed();
    try {
      localStorage.setItem('npCommunityComposerCollapsed', state.composerCollapsed ? '1' : '0');
    } catch (e) {}
    if (!state.composerCollapsed && els.title) {
      setTimeout(function () {
        try {
          els.title.focus();
        } catch (err) {}
      }, 40);
    }
  }

  function toggleComposerCollapsed() {
    setComposerCollapsed(!state.composerCollapsed);
  }

  function applyLabels() {
    if (els.subtitle) {
      els.subtitle.textContent = t('community.subtitle', 'Publicaciones técnicas');
      els.subtitle.hidden = true;
      els.subtitle.setAttribute('aria-hidden', 'true');
    }
    var guestBanner = document.getElementById('npCommunityGuestBanner');
    if (guestBanner && !guestBanner.hidden) {
      guestBanner.innerHTML = guestBannerHtml();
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
      els.publish.textContent = state.editingPostId
        ? t('community.save_edit', 'Guardar cambios')
        : t('community.publish', 'Publicar');
    }
    applyComposerCollapsed();
    if (els.fab) {
      els.fab.title = 'Community PRO';
      els.fab.setAttribute('aria-label', 'Community PRO');
    }
    if (els.disclaimer) {
      var disc = t('community.disclaimer', '');
      els.disclaimer.textContent = disc || '';
      els.disclaimer.style.display = disc ? '' : 'none';
    }
    if (els.bell) {
      els.bell.title = t('community.notifications', 'Avisos');
    }
  }

  function ensureSharedBackdrop() {
    var backdrop = document.getElementById('npCommunityBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('button');
      backdrop.type = 'button';
      backdrop.id = 'npCommunityBackdrop';
      backdrop.className = 'np-community-backdrop np-fab-panel-backdrop';
      backdrop.setAttribute('aria-label', 'Cerrar panel');
      backdrop.setAttribute('aria-hidden', 'true');
      document.body.appendChild(backdrop);
    } else if (!backdrop.classList.contains('np-fab-panel-backdrop')) {
      backdrop.classList.add('np-fab-panel-backdrop');
    }
    if (!backdrop.__npSharedBound) {
      backdrop.__npSharedBound = true;
      backdrop.addEventListener('click', function () {
        var commPanel = document.getElementById('npCommunityPanel');
        if (commPanel && commPanel.classList.contains('open')) {
          closeCommunity();
          return;
        }
        closeChatIfOpen();
        syncFabDockActive();
      });
    }
    els.backdrop = backdrop;
    return backdrop;
  }

  function syncPanelBackdrop() {
    var backdrop = ensureSharedBackdrop();
    var commPanel = document.getElementById('npCommunityPanel') || els.panel;
    var commOpen = !!(commPanel && commPanel.classList.contains('open'));
    var chatOpen = isChatPanelOpen();
    var show = commOpen || chatOpen;
    backdrop.classList.toggle('open', show);
    backdrop.setAttribute('aria-hidden', show ? 'false' : 'true');
    backdrop.setAttribute(
      'aria-label',
      commOpen ? 'Cerrar Community PRO' : chatOpen ? 'Cerrar Chat IA' : 'Cerrar panel'
    );
  }

  function closeChatIfOpen() {
    try {
      if (window.nutriPlantChat && window.nutriPlantChat.isOpen && typeof window.nutriPlantChat.minimizeChat === 'function') {
        window.nutriPlantChat.minimizeChat();
      } else {
        var chatPanel = document.getElementById('chatPanel');
        if (chatPanel) {
          chatPanel.classList.remove('open');
          chatPanel.style.display = 'none';
        }
      }
      var planPanel = document.getElementById('planProChatPanel');
      if (planPanel && String(planPanel.style.display || '').toLowerCase() === 'flex') {
        planPanel.style.display = 'none';
        planPanel.setAttribute('aria-hidden', 'true');
      }
      var adminPanel = document.getElementById('adminChatPanel');
      if (adminPanel && String(adminPanel.style.display || '').toLowerCase() === 'flex') {
        adminPanel.style.display = 'none';
      }
    } catch (e) {}
  }

  function syncFabDockActive() {
    var dock = document.getElementById('npFabDock');
    var chatBtn = findChatBubble();
    var commBtn = document.getElementById('npCommunityFab');
    var commPanel = document.getElementById('npCommunityPanel') || els.panel;
    var chatOpen = isChatPanelOpen();
    var commOpen = !!(commPanel && commPanel.classList.contains('open'));
    if (chatBtn) {
      chatBtn.classList.toggle('is-active', chatOpen);
      chatBtn.setAttribute('aria-pressed', chatOpen ? 'true' : 'false');
    }
    if (commBtn) {
      commBtn.classList.toggle('is-active', commOpen);
      commBtn.setAttribute('aria-pressed', commOpen ? 'true' : 'false');
    }
    if (dock) {
      dock.classList.toggle('np-fab-dock--chat-open', chatOpen);
      dock.classList.toggle('np-fab-dock--community-open', commOpen);
    }
    syncPanelBackdrop();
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
    syncFabDockActive();
  }

  async function refreshUnreadDot() {
    if (!els.dot) return;
    var user = getUser();
    var client = getClient();
    if (!user || !client || !canWriteCommunity(user) || isLoginSurface()) {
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
    var canEdit = canManageContent(user, p.author_id);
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
        commentsBlock += renderComment(c, user);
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
        '<textarea rows="2" maxlength="5000" placeholder="' +
        esc(t('community.comment_ph', 'Escribe un comentario…')) +
        '" data-comment-input="' +
        esc(p.id) +
        '"></textarea>' +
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
      '<div class="np-community-avatar' +
      (p.is_official ? ' is-official' : '') +
      '" style="' +
      avatarStyle(name, !!p.is_official) +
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
      '<div class="np-community-public-links">' +
      '<a class="np-community-public-link" href="' +
      esc(communityPublicPostUrl(p.id)) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(t('community.view_on_web', 'Ver en la web')) +
      '</a>' +
      '<a class="np-community-public-link np-community-public-link--feed" href="' +
      esc(communityPublicFeedUrl()) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(t('community.view_all_web', 'Community PRO')) +
      '</a>' +
      '</div>' +
      '<div class="' +
      bodyClass +
      '" data-body="' +
      esc(p.id) +
      '">' +
      esc(state.translatedBodies[p.id] || p.body) +
      '</div>' +
      '<div class="np-community-body-tools">' +
      '<div class="np-community-body-tools-left">' +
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
      '</div>' +
      '<button type="button" class="np-community-translate" data-translate-post="' +
      esc(p.id) +
      '">' +
      esc(
        state.translatedBodies[p.id]
          ? t('community.translate_show_original', 'Ver original')
          : t('community.translate', 'Traducir')
      ) +
      '</button>' +
      '</div>' +
      '<div class="np-community-actions">' +
      '<div class="np-community-reactions">' +
      reactHtml +
      '</div>' +
      '<button type="button" class="np-community-comments-toggle" data-toggle-comments="' +
      esc(p.id) +
      '" aria-expanded="' +
      (state.commentsOpen[p.id] ? 'true' : 'false') +
      '">' +
      esc(
        ccount > 0
          ? t('community.comments_n', '{n} comentarios', { n: ccount })
          : t('community.comment_cta', 'Comentar')
      ) +
      '</button>' +
      '</div>' +
      (state.commentsOpen[p.id]
        ? commentsBlock
        : '<button type="button" class="np-community-comment-teaser" data-toggle-comments="' +
          esc(p.id) +
          '">' +
          esc(t('community.comment_ph', 'Escribe un comentario…')) +
          '</button>') +
      '</article>'
    );
  }

  function preferredTranslateTarget() {
    try {
      if (window.NpI18n && typeof window.NpI18n.getLanguage === 'function') {
        var lang = window.NpI18n.getLanguage();
        if (lang === 'es' || lang === 'en') return lang;
      }
    } catch (e) {}
    var htmlLang = String((document.documentElement && document.documentElement.lang) || 'es')
      .toLowerCase()
      .slice(0, 2);
    return htmlLang === 'en' ? 'en' : 'es';
  }

  function translateCacheKey(text, target) {
    return target + ':' + String(text || '').slice(0, 120) + ':' + String(text || '').length;
  }

  async function requestTranslate(text) {
    var target = preferredTranslateTarget();
    var key = translateCacheKey(text, target);
    if (state.translateCache[key]) {
      return { ok: true, translatedText: state.translateCache[key], target: target };
    }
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
    state.translateCache[key] = data.translatedText;
    return data;
  }

  async function toggleTranslatePost(postId) {
    if (state.translatedBodies[postId]) {
      delete state.translatedBodies[postId];
      renderFeed();
      return;
    }
    var post = null;
    for (var i = 0; i < state.posts.length; i++) {
      if (state.posts[i].id === postId) {
        post = state.posts[i];
        break;
      }
    }
    if (!post) return;
    var btn = els.feed && els.feed.querySelector('[data-translate-post="' + postId + '"]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('community.translate_loading', 'Traduciendo…');
    }
    try {
      var out = await requestTranslate(String(post.body || ''));
      state.translatedBodies[postId] = out.translatedText;
      renderFeed();
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('community.translate', 'Traducir');
      }
      alert(t('community.translate_error', 'No se pudo traducir. Intenta de nuevo.'));
    }
  }

  async function toggleTranslateComment(commentId, postId) {
    if (state.translatedComments[commentId]) {
      delete state.translatedComments[commentId];
      renderFeed();
      return;
    }
    var list = state.comments[postId] || [];
    var comment = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === commentId) {
        comment = list[i];
        break;
      }
    }
    if (!comment) return;
    var btn =
      els.feed && els.feed.querySelector('[data-translate-comment="' + commentId + '"]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('community.translate_loading', 'Traduciendo…');
    }
    try {
      var out = await requestTranslate(String(comment.body || ''));
      state.translatedComments[commentId] = out.translatedText;
      renderFeed();
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('community.translate', 'Traducir');
      }
      alert(t('community.translate_error', 'No se pudo traducir. Intenta de nuevo.'));
    }
  }

  function renderComment(c, user) {
    var name = c.author_display_name || 'Usuario';
    var shown = state.translatedComments[c.id] || c.body;
    var isTranslated = !!state.translatedComments[c.id];
    var long = String(shown || '').length > 180;
    var collapsed = long && !state.expandedComments[c.id];
    var canManage = canManageContent(user, c.author_id);
    var isEditing = state.editingCommentId === c.id;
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
      '<div class="np-community-comment-head">' +
      '<div class="np-community-author">' +
      esc(name) +
      ' · <span style="font-weight:400;color:#64748b">' +
      esc(relativeTime(c.created_at)) +
      '</span></div>' +
      (canManage && !isEditing
        ? '<div class="np-community-comment-actions">' +
          '<button type="button" class="np-community-comment-action" data-edit-comment="' +
          esc(c.id) +
          '" data-edit-comment-post="' +
          esc(c.post_id || '') +
          '">' +
          esc(t('community.edit', 'Editar')) +
          '</button>' +
          '<button type="button" class="np-community-comment-action" data-delete-comment="' +
          esc(c.id) +
          '" data-delete-comment-post="' +
          esc(c.post_id || '') +
          '">' +
          esc(t('community.delete', 'Eliminar')) +
          '</button>' +
          '</div>'
        : '') +
      '</div>' +
      (isEditing
        ? '<div class="np-community-comment-edit">' +
          '<textarea class="np-community-comment-edit-ta" rows="4" maxlength="5000" data-edit-comment-body="' +
          esc(c.id) +
          '">' +
          esc(c.body || '') +
          '</textarea>' +
          '<div class="np-community-comment-edit-actions">' +
          '<button type="button" class="np-community-comment-action" data-cancel-edit-comment="' +
          esc(c.id) +
          '">' +
          esc(t('community.menu_cancel', 'Cancelar')) +
          '</button>' +
          '<button type="button" class="np-community-comment-save" data-save-edit-comment="' +
          esc(c.id) +
          '" data-save-edit-comment-post="' +
          esc(c.post_id || '') +
          '">' +
          esc(t('community.save_edit', 'Guardar cambios')) +
          '</button>' +
          '</div>' +
          '<p class="np-community-comment-edit-hint">' +
          esc(
            t(
              'community.edit_comment_hint',
              'Enter = salto de renglón. Guarda con el botón.'
            )
          ) +
          '</p>' +
          '</div>'
        : '<div class="np-community-comment-text' +
          (collapsed ? ' is-collapsed' : '') +
          '">' +
          esc(shown) +
          '</div>' +
          '<div class="np-community-body-tools">' +
          '<div class="np-community-body-tools-left">' +
          (collapsed
            ? '<button type="button" class="np-community-more" data-expand-comment="' +
              esc(c.id) +
              '">' +
              esc(t('community.read_more', 'Leer más')) +
              '</button>'
            : '') +
          '</div>' +
          '<button type="button" class="np-community-translate" data-translate-comment="' +
          esc(c.id) +
          '" data-translate-comment-post="' +
          esc(c.post_id || '') +
          '">' +
          esc(
            isTranslated
              ? t('community.translate_show_original', 'Ver original')
              : t('community.translate', 'Traducir')
          ) +
          '</button>' +
          '</div>') +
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
    var user = requireWriteAccess();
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

  function clearComposerFields() {
    if (els.title) els.title.value = '';
    if (els.body) els.body.value = '';
    if (els.crop) els.crop.value = '';
    if (els.catSelect) els.catSelect.value = '';
  }

  function cancelEditPost() {
    state.editingPostId = null;
    clearComposerFields();
    applyLabels();
    setComposerCollapsed(true);
  }

  function startEditPost(post) {
    var user = requireWriteAccess();
    if (!user || !post || !canManageContent(user, post.author_id)) return;
    state.editingPostId = post.id;
    if (els.title) els.title.value = post.title || '';
    if (els.body) els.body.value = post.body || '';
    if (els.crop) els.crop.value = post.crop_tag || '';
    if (els.catSelect) els.catSelect.value = post.category_id || '';
    applyLabels();
    setComposerCollapsed(false);
    try {
      if (els.title) els.title.focus();
      if (els.composer) els.composer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {}
  }

  async function publishPost() {
    var client = getClient();
    var user = requireWriteAccess();
    if (!client || !user) return;
    var editingId = state.editingPostId;
    if (!editingId && Date.now() - state.lastPostAt < 20000) {
      alert(t('community.rate_post', 'Espera unos segundos antes de publicar otra vez.'));
      return;
    }
    if (state.composerCollapsed) setComposerCollapsed(false);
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
    var res;
    if (editingId) {
      var existing = null;
      for (var i = 0; i < state.posts.length; i++) {
        if (state.posts[i].id === editingId) {
          existing = state.posts[i];
          break;
        }
      }
      if (!existing || !canManageContent(user, existing.author_id)) {
        els.publish.disabled = false;
        alert(t('community.edit_forbidden', 'No puedes editar esta publicación.'));
        return;
      }
      res = await client
        .from('community_posts')
        .update({
          title: title,
          body: body,
          category_id: categoryId,
          crop_tag: crop,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingId);
      els.publish.disabled = false;
      if (res.error) {
        alert(res.error.message || t('community.edit_error', 'No se pudo guardar.'));
        return;
      }
      delete state.translatedBodies[editingId];
      state.editingPostId = null;
      clearComposerFields();
      applyLabels();
      setComposerCollapsed(true);
      await loadPosts(false);
      return;
    }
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
    res = await client.from('community_posts').insert(payload).select('id').single();
    els.publish.disabled = false;
    if (res.error) {
      alert(res.error.message || t('community.publish_error', 'No se pudo publicar.'));
      return;
    }
    clearComposerFields();
    state.lastPostAt = Date.now();
    setComposerCollapsed(true);
    await loadPosts(false);
  }

  async function sendComment(postId) {
    var client = getClient();
    var user = requireWriteAccess();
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
    var post = null;
    for (var i = 0; i < state.posts.length; i++) {
      if (state.posts[i].id === postId) {
        post = state.posts[i];
        break;
      }
    }
    if (!post || !canManageContent(user, post.author_id)) return;
    if (!confirm(t('community.confirm_delete', '¿Eliminar esta publicación?'))) return;
    var res = await client
      .from('community_posts')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', postId);
    if (res.error) {
      alert(res.error.message);
      return;
    }
    if (state.editingPostId === postId) cancelEditPost();
    state.posts = state.posts.filter(function (p) {
      return p.id !== postId;
    });
    renderFeed();
  }

  function startEditComment(commentId, postId) {
    var user = requireWriteAccess();
    if (!user || !commentId) return;
    var list = state.comments[postId] || [];
    var comment = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === commentId) {
        comment = list[i];
        break;
      }
    }
    if (!comment || !canManageContent(user, comment.author_id)) return;
    state.editingCommentId = commentId;
    state.commentsOpen[postId] = true;
    renderFeed();
    setTimeout(function () {
      var ta =
        els.feed &&
        els.feed.querySelector('[data-edit-comment-body="' + commentId + '"]');
      if (ta) {
        try {
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        } catch (e) {}
      }
    }, 30);
  }

  function cancelEditComment() {
    state.editingCommentId = null;
    renderFeed();
  }

  async function saveEditComment(commentId, postId) {
    var client = getClient();
    var user = requireWriteAccess();
    if (!client || !user || !commentId) return;
    var list = state.comments[postId] || [];
    var comment = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === commentId) {
        comment = list[i];
        break;
      }
    }
    if (!comment || !canManageContent(user, comment.author_id)) return;
    var ta =
      els.feed &&
      els.feed.querySelector('[data-edit-comment-body="' + commentId + '"]');
    var next = ta ? String(ta.value || '') : '';
    next = next.replace(/^\s+|\s+$/g, '');
    if (!next) {
      alert(t('community.comment_empty', 'El comentario no puede quedar vacío.'));
      return;
    }
    if (next === comment.body) {
      state.editingCommentId = null;
      renderFeed();
      return;
    }
    var res = await client
      .from('community_comments')
      .update({
        body: next,
        updated_at: new Date().toISOString()
      })
      .eq('id', commentId);
    if (res.error) {
      alert(res.error.message || t('community.edit_error', 'No se pudo guardar.'));
      return;
    }
    delete state.translatedComments[commentId];
    state.editingCommentId = null;
    await loadComments(postId, false);
  }

  async function deleteComment(commentId, postId) {
    var client = getClient();
    var user = requireWriteAccess();
    if (!client || !user || !commentId) return;
    var list = state.comments[postId] || [];
    var comment = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === commentId) {
        comment = list[i];
        break;
      }
    }
    if (!comment || !canManageContent(user, comment.author_id)) return;
    if (!confirm(t('community.confirm_delete_comment', '¿Eliminar este comentario?'))) return;
    var res = await client
      .from('community_comments')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', commentId);
    if (res.error) {
      alert(res.error.message || t('community.edit_error', 'No se pudo guardar.'));
      return;
    }
    state.commentCounts[postId] = Math.max(0, (state.commentCounts[postId] || 1) - 1);
    await loadComments(postId, false);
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
    if (!post || !user || !canManageContent(user, post.author_id)) return;
    var admin = isAdmin(user);
    var options = [];
    var map = {};
    var n = 1;
    options.push(n + ') ' + t('community.edit', 'Editar'));
    map[String(n)] = 'edit';
    n += 1;
    if (admin) {
      options.push(n + ') ' + (post.pinned ? t('community.unpin', 'Desfijar') : t('community.pin', 'Fijar arriba')));
      map[String(n)] = 'pin';
      n += 1;
      options.push(
        n +
          ') ' +
          (post.is_official
            ? t('community.unofficial', 'Quitar oficial')
            : t('community.official', 'Marcar oficial'))
      );
      map[String(n)] = 'official';
      n += 1;
    }
    options.push(n + ') ' + t('community.delete', 'Eliminar'));
    map[String(n)] = 'delete';
    n += 1;
    options.push(n + ') ' + t('community.menu_cancel', 'Cancelar'));
    map[String(n)] = 'cancel';
    var msg =
      t('community.menu_title', 'Opciones de la publicación') +
      '\n' +
      options.join('\n') +
      '\n\n' +
      t('community.menu_choose', 'Escribe el número de la opción:');
    var choice = prompt(msg, '1');
    if (!choice) return;
    var raw = String(choice).trim().toLowerCase();
    var action = map[raw];
    if (!action) {
      if (raw.indexOf('edit') === 0 || raw.indexOf('editar') === 0) action = 'edit';
      else if (raw.indexOf('fij') === 0 || raw.indexOf('pin') === 0 || raw.indexOf('desfij') === 0)
        action = 'pin';
      else if (raw.indexOf('oficial') === 0 || raw.indexOf('official') === 0) action = 'official';
      else if (
        raw.indexOf('elimin') === 0 ||
        raw.indexOf('delete') === 0 ||
        raw === 'borrar'
      )
        action = 'delete';
      else if (raw.indexOf('cancel') === 0) action = 'cancel';
    }
    if (action === 'edit') {
      startEditPost(post);
      return;
    }
    if (action === 'pin' && admin) {
      togglePin(postId, !post.pinned);
      return;
    }
    if (action === 'official' && admin) {
      toggleOfficial(postId, !post.is_official);
      return;
    }
    if (action === 'delete') {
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

  function showAccessUi(user) {
    if (els.toolbar) els.toolbar.style.display = '';
    applyWriteUi(user || getUser());
  }

  async function openCommunity() {
    ensureDom();
    applyLabels();
    closeMobileSidebarIfOpen();
    setOpen(true);
    var user = await refreshUserSubscriptionFromCloud();
    if (!user) user = getUser();
    // M2: todo el mundo puede leer; escribir requiere cuenta.
    showAccessUi(user);
    if (canWriteCommunity(user)) {
      markNotificationsRead();
    }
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
      var opening = !state.commentsOpen[pid];
      // El teaser siempre abre; el botón Comentar / N comentarios alterna.
      if (tEl.classList.contains('np-community-comment-teaser')) opening = true;
      state.commentsOpen[pid] = opening;
      if (opening) {
        loadComments(pid, false).then(function () {
          var input = els.feed && els.feed.querySelector('[data-comment-input="' + pid + '"]');
          if (input) {
            try {
              input.focus();
            } catch (err) {}
          }
        });
      } else {
        renderFeed();
      }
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
    tEl = e.target.closest('[data-translate-post]');
    if (tEl) {
      toggleTranslatePost(tEl.getAttribute('data-translate-post'));
      return;
    }
    tEl = e.target.closest('[data-translate-comment]');
    if (tEl) {
      var cPost =
        tEl.getAttribute('data-translate-comment-post') ||
        (tEl.closest('[data-post-id]') &&
          tEl.closest('[data-post-id]').getAttribute('data-post-id'));
      toggleTranslateComment(tEl.getAttribute('data-translate-comment'), cPost);
      return;
    }
    tEl = e.target.closest('[data-post-menu]');
    if (tEl) {
      openPostMenu(tEl.getAttribute('data-post-menu'));
      return;
    }
    tEl = e.target.closest('[data-edit-comment]');
    if (tEl) {
      startEditComment(
        tEl.getAttribute('data-edit-comment'),
        tEl.getAttribute('data-edit-comment-post')
      );
      return;
    }
    tEl = e.target.closest('[data-save-edit-comment]');
    if (tEl) {
      saveEditComment(
        tEl.getAttribute('data-save-edit-comment'),
        tEl.getAttribute('data-save-edit-comment-post')
      );
      return;
    }
    tEl = e.target.closest('[data-cancel-edit-comment]');
    if (tEl) {
      cancelEditComment();
      return;
    }
    tEl = e.target.closest('[data-delete-comment]');
    if (tEl) {
      deleteComment(
        tEl.getAttribute('data-delete-comment'),
        tEl.getAttribute('data-delete-comment-post')
      );
      return;
    }
    if (e.target.id === 'npCommunityLoadMore' || e.target.closest('#npCommunityLoadMore')) {
      loadPosts(true);
      return;
    }
    if (e.target.closest('[data-react]') || e.target.closest('[data-comment-send]')) {
      return;
    }
    // Teaser / abrir comentarios sin cuenta: ok leer; al enviar se pide auth.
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
    ensureSharedBackdrop();
    if (els.bell) {
      els.bell.addEventListener('click', function () {
        state.showNotifications = !state.showNotifications;
        if (els.notifications) {
          els.notifications.hidden = !state.showNotifications;
        }
        if (state.showNotifications) loadNotifications();
      });
    }
    if (els.composerToggle) {
      els.composerToggle.addEventListener('click', function (e) {
        e.preventDefault();
        toggleComposerCollapsed();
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
      // Enter = nuevo renglón; Ctrl/Cmd+Enter = enviar comentario
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        var ta = e.target && e.target.closest && e.target.closest('[data-comment-input]');
        if (ta) {
          e.preventDefault();
          sendComment(ta.getAttribute('data-comment-input'));
        }
      }
    });

    // Si abren el chat (dashboard / Plan PRO / Admin), cerrar community
    var bubble = findChatBubble();
    if (bubble) {
      bubble.addEventListener(
        'click',
        function () {
          if (state.open) closeCommunity();
          setTimeout(syncFabDockActive, 0);
        },
        true
      );
    }

    refreshUnreadDot();
    setInterval(refreshUnreadDot, 60000);
    hookI18nRefresh();
  }

  function refreshCommunityI18n() {
    try {
      applyLabels();
      applyWriteUi(getUser());
      if (typeof renderFilters === 'function' && els.filters) renderFilters();
    } catch (e) {}
  }

  function hookI18nRefresh() {
    if (!window.NpI18n || window.NpI18n.__npCommunityHooked) return;
    if (typeof window.NpI18n.setLanguage !== 'function') return;
    window.NpI18n.__npCommunityHooked = true;
    var orig = window.NpI18n.setLanguage.bind(window.NpI18n);
    window.NpI18n.setLanguage = function () {
      var result = orig.apply(window.NpI18n, arguments);
      refreshCommunityI18n();
      return result;
    };
  }

  function init() {
    bind();
    syncFabDockActive();
    window.syncNpFabDockActive = syncFabDockActive;
    window.syncNpPanelBackdrop = syncPanelBackdrop;
    window.NpCommunityPro = {
      open: openCommunity,
      close: closeCommunity,
      toggle: toggleCommunity,
      refreshDot: refreshUnreadDot,
      syncFab: syncFabDockActive,
      syncBackdrop: syncPanelBackdrop,
      refreshI18n: refreshCommunityI18n,
      markAuthIntent: markCommunityAuthIntent,
      goToLogin: goToCommunityLogin,
      goToRegister: goToCommunityRegister
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
