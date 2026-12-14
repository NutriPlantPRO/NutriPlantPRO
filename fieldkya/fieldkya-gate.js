(function () {
  'use strict';

  var ADMIN_EMAIL = 'admin@nutriplantpro.com';
  /** Representante de ejemplo para “Probar vista” (cartera demo). */
  var DEMO_SELLER_EMAIL = 'j.jesus.avila@outlook.com';
  var PREVIEW_KEY = 'np-fieldkya-preview-role';
  var PREVIEW_SELLER_KEY = 'np-fieldkya-preview-seller';
  var STORAGE_KEY = 'np-fieldkya-auth';
  var ORG_KEY = 'np-fieldkya-org';

  var state = {
    client: null,
    user: null,
    isAdmin: false,
    isPlatformAdmin: false,
    memberships: [],
    orgs: [],
    orgId: null,
    members: [],
    customers: [],
    categories: [],
    activities: [],
    activityFilterCustomerId: null,
    categoryFilterId: null,
    trafficFilter: 'all',
    editingActivityId: null,
    calendarMonth: null,
    calendarSelectedDate: null,
    calendarTrafficFilter: 'all',
    calDayPage: 1,
    agendaPage: 1,
    pageSize: 10,
    map: null,
    mapMarkers: null,
    mapLayers: null,
    mapBase: 'streets',
    actMap: null,
    actMapMarkers: null,
    custMap: null,
    custMarker: null,
    coordSyncing: false,
    previewRole: '',
    previewSellerId: '',
    editingCustomerId: null,
    customerSearch: '',
    customerClassFilter: 'all',
    actView: 'cards',
    agendaScope: 'mine',
    opsDate: null,
    activitySearch: '',
    ownerFilterId: null,
    custTab: 'info',
    drawerActivityId: null,
    calMode: 'month',
    showEmptyCats: false,
    cfgDaysWithoutVisit: 30,
    cfgQuoteFollowDays: 7,
    paso1Ok: false,
    paso2Ok: false,
    paso3Ok: false
  };

  var TITLES = {
    inicio: 'Inicio',
    empresas: 'Empresa',
    equipo: 'Equipo',
    clientes: 'Clientes',
    actividades: 'Actividades',
    mapa: 'Mapa',
    oportunidades: 'Oportunidades',
    inteligencia: 'Inteligencia',
    live: 'Live',
    config: 'Configuración'
  };

  function $(id) {
    return document.getElementById(id);
  }

  function t(key, fallback) {
    if (window.NpI18n && typeof window.NpI18n.t === 'function') {
      var v = window.NpI18n.t(key);
      if (v && v !== key) return v;
    }
    return fallback;
  }

  function applyI18n(root) {
    if (window.NpI18n && typeof window.NpI18n.apply === 'function') {
      window.NpI18n.apply(root || document);
    }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showMsg(el, kind, text) {
    if (!el) return;
    el.className = 'fk-msg is-on ' + (kind || 'warn');
    el.textContent = text || '';
  }

  function hideMsg(el) {
    if (!el) return;
    el.className = 'fk-msg';
    el.textContent = '';
  }

  function data() {
    return window.FieldKYAData || null;
  }

  function fieldkyaClient() {
    var cfg = window.NUTRIPLANT_SUPABASE;
    if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return null;
    if (!window.supabase || !window.supabase.createClient) return null;
    if (!window._fieldkyaSb) {
      window._fieldkyaSb = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          storageKey: STORAGE_KEY
        }
      });
    }
    return window._fieldkyaSb;
  }

  function isAdminProfile(profile, email) {
    if (profile && profile.is_admin === true) return true;
    return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
  }

  async function loadPlatformAdmin(client, user) {
    if (!client || !user) return false;
    var email = user.email || '';
    try {
      var res = await client.from('profiles').select('is_admin, email').eq('id', user.id).maybeSingle();
      if (res.data && isAdminProfile(res.data, res.data.email || email)) return true;
    } catch (e) { /* ignore */ }
    return isAdminProfile(null, email);
  }

  async function loadMyMemberships(client, user) {
    if (!client || !user) return [];
    var res = await client
      .from('fieldkya_memberships')
      .select('id, organization_id, user_id, role, status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .is('deleted_at', null);
    if (res.error) return [];
    return res.data || [];
  }

  async function loadAccess(client, user) {
    var platform = await loadPlatformAdmin(client, user);
    var memberships = await loadMyMemberships(client, user);
    return {
      ok: !!(platform || (memberships && memberships.length)),
      platform: platform,
      memberships: memberships || []
    };
  }

  function roleInActiveOrg() {
    if (state.isPlatformAdmin && !state.previewRole) return 'platform';
    if (state.isPlatformAdmin && state.previewRole === 'org_admin') return 'admin';
    if (state.isPlatformAdmin && state.previewRole === 'seller') return 'seller';
    if (!state.orgId) return null;
    var m = state.memberships.find(function (x) {
      return x.organization_id === state.orgId;
    });
    return m ? m.role : null;
  }

  function canManageTeam() {
    var r = roleInActiveOrg();
    return r === 'platform' || r === 'admin' || r === 'coordinator';
  }

  function memberEmail(m) {
    return String((m && (m.invited_email || m.email)) || '')
      .trim()
      .toLowerCase();
  }

  function findMemberByEmail(email) {
    var want = String(email || '')
      .trim()
      .toLowerCase();
    if (!want) return null;
    var members = state.members || [];
    for (var i = 0; i < members.length; i += 1) {
      if (memberEmail(members[i]) === want) return members[i];
    }
    return null;
  }

  function ensurePreviewSeller() {
    if (!(state.isPlatformAdmin && state.previewRole === 'seller')) return;
    var members = state.members || [];
    if (state.previewSellerId) {
      var still = members.some(function (m) {
        return m.user_id === state.previewSellerId;
      });
      if (still) return;
      state.previewSellerId = '';
    }
    var demo = findMemberByEmail(DEMO_SELLER_EMAIL);
    if (demo) {
      state.previewSellerId = demo.user_id;
      return;
    }
    var seller = null;
    for (var i = 0; i < members.length; i += 1) {
      if (members[i].role === 'seller') {
        seller = members[i];
        break;
      }
    }
    if (seller) {
      state.previewSellerId = seller.user_id;
      return;
    }
    if (members.length) state.previewSellerId = members[0].user_id;
    else if (state.user) state.previewSellerId = state.user.id;
  }

  function persistPreview() {
    try {
      sessionStorage.setItem(PREVIEW_KEY, state.previewRole || '');
      sessionStorage.setItem(PREVIEW_SELLER_KEY, state.previewSellerId || '');
    } catch (e) { /* ignore */ }
  }

  function restorePreview() {
    if (!state.isPlatformAdmin) {
      state.previewRole = '';
      state.previewSellerId = '';
      return;
    }
    try {
      var role = sessionStorage.getItem(PREVIEW_KEY) || '';
      var sid = sessionStorage.getItem(PREVIEW_SELLER_KEY) || '';
      if (role === 'org_admin' || role === 'seller' || role === '') {
        state.previewRole = role;
      }
      if (state.previewRole === 'seller' && sid) state.previewSellerId = sid;
    } catch (e) { /* ignore */ }
  }

  function applyPreviewChange(opts) {
    opts = opts || {};
    persistPreview();
    if (state.previewRole === 'seller') {
      ensurePreviewSeller();
      state.agendaScope = 'mine';
      state.ownerFilterId = null;
    }
    applyRoleUi();
    renderHome();
    renderCustomers();
    fillActivitySelects();
    renderActivities();
    renderStats();
    renderCustomerMap();
    renderDashCategories();
    var calPane = $('fkActPaneCal');
    if (calPane && !calPane.hidden) renderCalendar();
    document.body.classList.toggle('fk-role-platform', roleInActiveOrg() === 'platform');
    document.body.classList.toggle('fk-role-org-admin', roleInActiveOrg() === 'admin');
    document.body.classList.toggle('fk-role-seller', roleInActiveOrg() === 'seller');
    var appMsg = $('fkAppMsg');
    if (opts.silent) return;
    if (state.previewRole === 'seller') {
      var who = personDisplayName(previewSellerUserId());
      var emailHint = '';
      var m = (state.members || []).find(function (x) {
        return x.user_id === previewSellerUserId();
      });
      if (m && memberEmail(m)) emailHint = ' (' + memberEmail(m) + ')';
      if (!findMemberByEmail(DEMO_SELLER_EMAIL)) {
        showMsg(
          appMsg,
          'warn',
          'Vista representante: menú y cartera filtrados. No encontré ' +
            DEMO_SELLER_EMAIL +
            ' en esta empresa — elige la cartera en el segundo menú o cambia de empresa.'
        );
      } else {
        showMsg(
          appMsg,
          'ok',
          'Vista representante' +
            (who ? ': ' + who : '') +
            emailHint +
            '. Solo ves su cartera y su agenda.'
        );
      }
    } else if (state.previewRole === 'org_admin') {
      showMsg(
        appMsg,
        'ok',
        'Vista admin de empresa: Equipo + todos los clientes/actividades de la empresa activa. Sin panel de todas las empresas NutriPlant.'
      );
    } else {
      showMsg(
        appMsg,
        'ok',
        'Vista Admin NutriPlant: puedes ver y cambiar entre todas las empresas contratadas.'
      );
    }
  }

  function previewSellerUserId() {
    if (!(state.isPlatformAdmin && state.previewRole === 'seller')) return null;
    ensurePreviewSeller();
    return state.previewSellerId || (state.user && state.user.id) || null;
  }

  function visibleCustomers() {
    var sid = previewSellerUserId();
    if (!sid) return state.customers || [];
    return (state.customers || []).filter(function (c) {
      return c.owner_user_id === sid;
    });
  }

  function scopeUserId() {
    if (state.agendaScope === 'team' && roleInActiveOrg() !== 'seller') return null;
    var sid = previewSellerUserId();
    if (sid) return sid;
    return state.user && state.user.id;
  }

  function visibleActivities() {
    var sid = previewSellerUserId();
    var list = state.activities || [];
    if (sid) {
      var ownedIds = {};
      visibleCustomers().forEach(function (c) {
        ownedIds[c.id] = true;
      });
      list = list.filter(function (a) {
        return a.responsible_user_id === sid || (a.customer_id && ownedIds[a.customer_id]);
      });
    }
    var scopeId = scopeUserId();
    if (state.agendaScope === 'mine' && scopeId) {
      list = list.filter(function (a) {
        return a.responsible_user_id === scopeId;
      });
    }
    return list;
  }

  function currentPanelName() {
    var on = document.querySelector('[data-fk-panel-view].is-on');
    return on ? on.getAttribute('data-fk-panel-view') : 'inicio';
  }

  function applyRoleUi() {
    var orgCreate = $('fkOrgCreateCard');
    var memberCreate = $('fkMemberCreateCard');
    var ownerWrap = $('fkCustOwnerWrap');
    var previewWrap = $('fkPreviewWrap');
    var role = roleInActiveOrg();
    var realPlatform = role === 'platform';
    var isSeller = role === 'seller';
    var showEmpresas = realPlatform;
    var showEquipo = !isSeller;
    if (orgCreate) orgCreate.hidden = !realPlatform;
    if (memberCreate) memberCreate.hidden = !canManageTeam();
    if (ownerWrap) ownerWrap.hidden = !canManageTeam();
    if (previewWrap) previewWrap.hidden = !state.isPlatformAdmin;
    document.querySelectorAll('[data-fk-panel="empresas"]').forEach(function (btn) {
      btn.hidden = !showEmpresas;
      btn.setAttribute('aria-hidden', showEmpresas ? 'false' : 'true');
    });
    document.querySelectorAll('[data-fk-panel="equipo"]').forEach(function (btn) {
      btn.hidden = !showEquipo;
      btn.setAttribute('aria-hidden', showEquipo ? 'false' : 'true');
    });
    document.querySelectorAll('[data-fk-panel="oportunidades"], [data-fk-panel="inteligencia"], [data-fk-panel="live"]').forEach(function (btn) {
      btn.hidden = false;
    });
    document.querySelectorAll('[data-fk-panel="config"]').forEach(function (btn) {
      btn.hidden = isSeller;
    });
    document.querySelectorAll('[data-fk-nav-group="admin"]').forEach(function (el) {
      el.hidden = isSeller && !showEmpresas;
    });
    document.querySelectorAll('[data-fk-panel="actividades"]').forEach(function (btn) {
      btn.hidden = false;
    });
    document.querySelectorAll('[data-fk-scope="team"]').forEach(function (btn) {
      btn.hidden = isSeller;
    });
    document.querySelectorAll('.fk-ops-scope--admin, .fk-ctrl--admin, .fk-field--admin').forEach(function (el) {
      el.hidden = isSeller;
    });
    var ownerSel = $('fkActFilterOwner');
    if (ownerSel) {
      ownerSel.hidden = isSeller;
      if (isSeller) ownerSel.value = '';
    }
    var assigneeWrap = $('fkActAssigneeWrap');
    if (assigneeWrap) assigneeWrap.hidden = isSeller;
    var editAssignee = $('fkEditAssignee');
    if (editAssignee) {
      var editWrap = editAssignee.closest('.fk-field');
      if (editWrap) editWrap.hidden = isSeller;
      editAssignee.hidden = isSeller;
    }
    var filtersToggle = $('fkActFiltersToggle');
    if (filtersToggle) filtersToggle.hidden = isSeller;
    var filterMore = $('fkActFilterMore');
    if (filterMore && isSeller) {
      filterMore.hidden = true;
      if (filtersToggle) {
        filtersToggle.classList.remove('is-on');
        filtersToggle.setAttribute('aria-expanded', 'false');
      }
    }
    var dayLabel = $('fkOpsDayLabel');
    if (dayLabel) {
      dayLabel.textContent = isSeller ? 'Mi agenda' : state.agendaScope === 'team' ? 'Agenda del equipo' : 'Mi agenda';
    }
    if (isSeller && state.agendaScope === 'team') {
      state.agendaScope = 'mine';
      document.querySelectorAll('[data-fk-scope]').forEach(function (b) {
        b.classList.toggle('is-on', b.getAttribute('data-fk-scope') === 'mine');
      });
    }
    if (isSeller) state.ownerFilterId = null;
    var statsWrap = $('fkStats');
    document.querySelectorAll('[data-fk-admin-stat]').forEach(function (el) {
      el.hidden = isSeller;
      el.classList.toggle('is-seller-hide', isSeller);
    });
    if (statsWrap) statsWrap.classList.toggle('fk-stats--seller', isSeller);
    var panel = currentPanelName();
    if (isSeller && (panel === 'empresas' || panel === 'equipo' || panel === 'config')) {
      openPanel('inicio');
    } else if (!showEmpresas && panel === 'empresas') {
      openPanel('inicio');
    }
    fillPreviewSellerSelect();
    fillCustomerOwnerSelect();
    syncViewChip();
  }

  function syncViewChip() {
    var chip = $('fkViewChip');
    if (!chip) return;
    var role = roleInActiveOrg();
    var txt = '';
    chip.classList.remove('fk-view-chip--platform', 'fk-view-chip--admin', 'fk-view-chip--seller');
    if (role === 'platform') {
      txt = 'Modo: Admin NutriPlant (todas las empresas)';
      chip.classList.add('fk-view-chip--platform');
    } else if (role === 'admin') {
      txt = 'Modo: Admin de empresa (solo esta empresa)';
      chip.classList.add('fk-view-chip--admin');
    } else if (role === 'coordinator') {
      txt = 'Modo: Coordinador';
      chip.classList.add('fk-view-chip--admin');
    } else if (role === 'seller') {
      var who = personDisplayName(previewSellerUserId() || (state.user && state.user.id));
      var m = (state.members || []).find(function (x) {
        return x.user_id === previewSellerUserId();
      });
      var em = m ? memberEmail(m) : '';
      txt =
        'Modo: Representante' +
        (who && who !== '—' ? ' · ' + who : '') +
        (em ? ' · ' + em : '');
      chip.classList.add('fk-view-chip--seller');
    } else {
      txt = 'FieldKYA SALES';
    }
    chip.hidden = !txt;
    chip.textContent = txt;
  }

  function fillPreviewSellerSelect() {
    var sel = $('fkPreviewSeller');
    var roleSel = $('fkPreviewRole');
    var sellerLabel = $('fkPreviewSellerLabel');
    if (!sel) return;
    var show = state.isPlatformAdmin && state.previewRole === 'seller';
    sel.hidden = !show;
    if (sellerLabel) sellerLabel.hidden = !show;
    if (roleSel) roleSel.value = state.previewRole || '';
    if (!show) return;
    ensurePreviewSeller();
    var me = state.user && state.user.id;
    var demo = findMemberByEmail(DEMO_SELLER_EMAIL);
    var opts = '';
    var added = {};
    function addOpt(m, label) {
      if (!m || !m.user_id || added[m.user_id]) return;
      added[m.user_id] = true;
      opts +=
        '<option value="' +
        esc(m.user_id) +
        '"' +
        (m.user_id === state.previewSellerId ? ' selected' : '') +
        '>' +
        esc(label) +
        '</option>';
    }
    if (demo) {
      addOpt(
        demo,
        'Ejemplo · ' +
          (personDisplayName(demo.user_id) || 'Jesús') +
          ' · ' +
          DEMO_SELLER_EMAIL
      );
    }
    (state.members || []).forEach(function (m) {
      if (me && m.user_id === me) return;
      var label =
        (personDisplayName(m.user_id) || 'Integrante') +
        (memberEmail(m) ? ' · ' + memberEmail(m) : '') +
        ' (' +
        roleLabel(m.role) +
        ')';
      addOpt(m, label);
    });
    if (me && !added[me]) {
      opts +=
        '<option value="' +
        esc(me) +
        '"' +
        (state.previewSellerId === me ? ' selected' : '') +
        '>Mi cuenta NutriPlant (no es cartera real de vendedor)</option>';
    }
    if (!opts) {
      opts = '<option value="">Sin miembros en esta empresa</option>';
    }
    sel.innerHTML = opts;
    if (state.previewSellerId) sel.value = state.previewSellerId;
  }

  function fillCustomerOwnerSelect() {
    var sel = $('fkCustOwner');
    if (!sel) return;
    var meLabel =
      (state.user && (state.user.email || (state.user.user_metadata && (state.user.user_metadata.full_name || state.user.user_metadata.name)))) ||
      'Mi usuario';
    var opts = '<option value="">' + esc(meLabel) + ' (yo)</option>';
    state.members.forEach(function (m) {
      if (state.user && m.user_id === state.user.id) return;
      opts +=
        '<option value="' +
        esc(m.user_id) +
        '">' +
        esc(m.invited_email || m.user_id) +
        ' (' +
        esc(roleLabel(m.role)) +
        ')</option>';
    });
    sel.innerHTML = opts;
  }

  function showGate() {
    var gate = $('fkGate');
    var app = $('fkApp');
    var top = $('fkTopGate');
    if (gate) gate.style.display = '';
    if (top) top.style.display = '';
    if (app) app.classList.remove('is-on');
  }

  function showApp() {
    var gate = $('fkGate');
    var app = $('fkApp');
    var top = $('fkTopGate');
    if (gate) gate.style.display = 'none';
    if (top) top.style.display = 'none';
    if (app) app.classList.add('is-on');
  }

  function openActivityTab(which) {
    var tab = which === 'list' || which === 'cal' ? which : 'new';
    document.querySelectorAll('[data-fk-act-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-act-tab') === tab;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-fk-act-pane]').forEach(function (pane) {
      var on = pane.getAttribute('data-fk-act-pane') === tab;
      pane.classList.toggle('is-on', on);
      pane.hidden = !on;
    });
    if (tab === 'list' && (state.actView || 'cards') !== 'map') renderActivities();
    if (tab === 'cal') renderCalendar();
  }

  function ensureCalendarState() {
    if (!state.calendarMonth) {
      var now = new Date();
      state.calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    if (!state.calendarSelectedDate) {
      state.calendarSelectedDate = todayIso();
    }
  }

  function isoFromParts(y, m, d) {
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function monthLabelEs(dateObj) {
    var names = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return names[dateObj.getMonth()] + ' ' + dateObj.getFullYear();
  }

  function dayTitleEs(iso) {
    if (!iso) return 'Actividades del día';
    var p = String(iso).split('-');
    if (p.length !== 3) return 'Actividades del día';
    var months = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    var mi = Number(p[1]) - 1;
    return 'Actividades del ' + Number(p[2]) + ' de ' + (months[mi] || '');
  }

  function activitiesForDate(iso) {
    var day = activityDateKey(iso);
    return activityBaseList().filter(function (a) {
      return activityDateKey(a.activity_date) === day && activityMatchesTraffic(a, activeTrafficFilter());
    });
  }

  function activeTrafficFilter() {
    return state.trafficFilter || state.calendarTrafficFilter || 'all';
  }

  function activityTrafficKey(a) {
    if (isOverdue(a)) return 'overdue';
    return a.traffic_status || 'todo';
  }

  function calChipHtml(a) {
    var cat = categoryMeta(a.category_id);
    var color = (cat && cat.color_hex) || '#64748b';
    var tkey = activityTrafficKey(a);
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    var client = customerName(a.customer_id) || 'Sin cliente';
    var shortClient = client.length > 18 ? client.slice(0, 16) + '…' : client;
    var catName = cat ? cat.name : 'Actividad';
    var shortCat = catName.length > 16 ? catName.slice(0, 14) + '…' : catName;
    return (
      '<button type="button" class="fk-cal-chip fk-cal-chip--' +
      tkey +
      '" draggable="true" data-fk-cal-chip="' +
      esc(a.id) +
      '" data-activity-id="' +
      esc(a.id) +
      '" style="--fk-cat:' +
      esc(color) +
      '" title="' +
      esc((time ? time + ' · ' : '') + client + ' · ' + catName) +
      '">' +
        '<span class="fk-cal-chip__dot" aria-hidden="true"></span>' +
        '<span class="fk-cal-chip__txt">' +
          (time ? '<strong>' + esc(time) + '</strong> ' : '') +
          esc(shortClient) +
          '<em>' +
          esc(shortCat) +
          '</em>' +
        '</span>' +
      '</button>'
    );
  }

  function calDayCellHtml(iso, acts, opts) {
    opts = opts || {};
    var dayNum = Number(String(iso).split('-')[2]);
    var selected = iso === state.calendarSelectedDate ? ' is-selected' : '';
    var today = iso === todayIso() ? ' is-today' : '';
    var hasOverdue = (acts || []).some(isOverdue);
    var overdueCls = hasOverdue ? ' is-overdue-day' : '';
    var maxChips = opts.maxChips != null ? opts.maxChips : 2;
    var shown = (acts || []).slice(0, maxChips);
    var more = Math.max(0, (acts || []).length - shown.length);
    var chips =
      shown.map(calChipHtml).join('') +
      (more
        ? '<button type="button" class="fk-cal-more" data-fk-cal-day-open="' +
          esc(iso) +
          '">+' +
          more +
          ' más</button>'
        : '');
    return (
      '<div class="fk-cal__cell fk-cal__cell--rich' +
      selected +
      today +
      overdueCls +
      (opts.outside ? ' is-outside' : '') +
      '" data-fk-cal-day="' +
      esc(iso) +
      '" data-drop-date="' +
      esc(iso) +
      '">' +
        '<div class="fk-cal__cell-top">' +
          '<span class="fk-cal__num">' +
          dayNum +
          '</span>' +
          '<button type="button" class="fk-cal__add" data-fk-cal-add="' +
          esc(iso) +
          '" aria-label="Nueva actividad" title="Nueva actividad">+</button>' +
        '</div>' +
        '<div class="fk-cal__chips">' +
        chips +
        '</div>' +
      '</div>'
    );
  }

  function weekStartMonday(iso) {
    var p = String(iso).split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return d;
  }

  function renderCalendar() {
    ensureCalendarState();
    syncOpsAndCalendarDates({ from: 'cal' });
    var label = $('fkCalMonthLabel');
    var grid = $('fkCalGrid');
    var weekdays = $('fkCalWeekdays');
    var mode = state.calMode || 'month';
    document.querySelectorAll('[data-fk-cal-mode]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-cal-mode') === mode);
    });
    if (weekdays) weekdays.hidden = mode === 'day';

    var traffic = activeTrafficFilter();
    var allActs = activityBaseList().filter(function (a) {
      return activityDateKey(a.activity_date) && activityMatchesTraffic(a, traffic);
    });
    var byDay = {};
    allActs.forEach(function (a) {
      var key = activityDateKey(a.activity_date);
      if (!key) return;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(a);
    });
    Object.keys(byDay).forEach(function (k) {
      byDay[k].sort(function (a, b) {
        return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
      });
    });

    var periodActs = periodScopedList(activityBaseList()).filter(function (a) {
      return activityMatchesTraffic(a, traffic);
    });
    var counts = trafficBucketCounts(periodActs);
    renderTrafficBoard(counts);
    var setN = function (id, n) {
      var el = $(id);
      if (el) el.textContent = String(n);
    };
    setN('fkCalTotal', counts.total);
    setN('fkCalTodo', counts.todo);
    setN('fkCalProgress', counts.progress);
    setN('fkCalDone', counts.done);

    if (!grid) return;
    var html = '';
    var i;

    if (mode === 'day') {
      var dayIso = state.calendarSelectedDate || todayIso();
      if (label) label.textContent = dayTitleEs(dayIso);
      var dayActs = byDay[dayIso] || [];
      html =
        '<div class="fk-cal-dayview">' +
          '<div class="fk-cal-dayview__head">' +
            '<strong>' +
            esc(formatActDate(dayIso)) +
            '</strong>' +
            '<button type="button" class="fk-btn fk-btn--cta fk-btn--tiny" data-fk-cal-add="' +
            esc(dayIso) +
            '">Nueva</button>' +
          '</div>' +
          (dayActs.length
            ? dayActs.map(calChipHtml).join('')
            : '<p class="fk-muted">Sin actividades este día.</p>') +
        '</div>';
    } else if (mode === 'week') {
      var start = weekStartMonday(state.calendarSelectedDate || todayIso());
      var end = new Date(start);
      end.setDate(end.getDate() + 6);
      if (label) {
        label.textContent =
          start.getDate() +
          '–' +
          end.getDate() +
          ' ' +
          monthLabelEs(start).split(' ')[0];
      }
      for (i = 0; i < 7; i += 1) {
        var wd = new Date(start);
        wd.setDate(start.getDate() + i);
        var wIso = isoFromParts(wd.getFullYear(), wd.getMonth() + 1, wd.getDate());
        html += calDayCellHtml(wIso, byDay[wIso] || [], { maxChips: 4 });
      }
      grid.className = 'fk-cal__grid fk-cal__grid--rich fk-cal__grid--week';
    } else {
      if (label) label.textContent = monthLabelEs(state.calendarMonth);
      grid.className = 'fk-cal__grid fk-cal__grid--rich';
      var y = state.calendarMonth.getFullYear();
      var m = state.calendarMonth.getMonth();
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      for (i = 0; i < startPad; i += 1) {
        html += '<div class="fk-cal__cell is-empty" aria-hidden="true"></div>';
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso = isoFromParts(y, m + 1, i);
        html += calDayCellHtml(iso, byDay[iso] || [], { maxChips: 2 });
      }
    }
    if (mode !== 'week' && mode !== 'month') {
      grid.className = 'fk-cal__grid fk-cal__grid--rich fk-cal__grid--day';
    }
    grid.innerHTML = html;
  }

  function paginateList(list, page, size) {
    var items = list || [];
    var pageSize = size || state.pageSize || 10;
    var total = items.length;
    var pages = Math.max(1, Math.ceil(total / pageSize) || 1);
    var current = Math.min(Math.max(1, page || 1), pages);
    var start = (current - 1) * pageSize;
    var end = Math.min(start + pageSize, total);
    return {
      items: items.slice(start, end),
      page: current,
      pages: pages,
      total: total,
      from: total ? start + 1 : 0,
      to: end,
      pageSize: pageSize
    };
  }

  function pagerHtml(kind, pageInfo) {
    /* Solo paginador cuando hay más de una página; si no, no ocupamos caja vacía. */
    if (!pageInfo || pageInfo.total <= pageInfo.pageSize) return '';
    return (
      '<div class="fk-pager" data-fk-pager="' +
      esc(kind) +
      '">' +
        '<span class="fk-pager__info">' +
        pageInfo.from +
        '–' +
        pageInfo.to +
        ' de ' +
        pageInfo.total +
        '</span>' +
        '<div class="fk-pager__btns">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-page="' +
          esc(kind) +
          '" data-fk-page-to="' +
          (pageInfo.page - 1) +
          '"' +
          (pageInfo.page <= 1 ? ' disabled' : '') +
          '>← Ant.</button>' +
          '<span class="fk-pager__page">Pág. ' +
          pageInfo.page +
          ' / ' +
          pageInfo.pages +
          '</span>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-page="' +
          esc(kind) +
          '" data-fk-page-to="' +
          (pageInfo.page + 1) +
          '"' +
          (pageInfo.page >= pageInfo.pages ? ' disabled' : '') +
          '>Sig. →</button>' +
        '</div>' +
      '</div>'
    );
  }

  function setListPage(kind, page) {
    var n = parseInt(page, 10);
    if (!isFinite(n) || n < 1) n = 1;
    if (kind === 'cal') {
      state.calDayPage = n;
      renderCalendarDayList();
      return;
    }
    if (kind === 'agenda') {
      state.agendaPage = n;
      renderActivities();
    }
  }

  function renderCalendarDayList() {
    var title = $('fkCalDayTitle');
    var box = $('fkCalDayList');
    ensureCalendarState();
    if (!box) return;
    var list = activitiesForDate(state.calendarSelectedDate);
    if (title) {
      var baseTitle = dayTitleEs(state.calendarSelectedDate);
      title.textContent = list.length
        ? baseTitle + ' · ' + list.length + (list.length === 1 ? ' actividad' : ' actividades')
        : baseTitle;
    }
    if (!list.length) {
      state.calDayPage = 1;
      box.innerHTML = '<p class="fk-muted">Sin actividades este día. Usa + Agregar para registrar una.</p>';
      return;
    }
    var pageInfo = paginateList(list, state.calDayPage, state.pageSize);
    state.calDayPage = pageInfo.page;
    box.innerHTML =
      pagerHtml('cal', pageInfo) +
      pageInfo.items
        .map(function (a) {
          var cat = categoryMeta(a.category_id);
          var trafficClass = activityTrafficKey(a);
          var color = (cat && cat.color_hex) || '#64748b';
          var comment = String(a.comments || '').trim();
          var commentShort = comment
            ? comment.length > 110
              ? comment.slice(0, 110).trim() + '…'
              : comment
            : '';
          return (
            '<article class="fk-day-card fk-day-card--' +
            trafficClass +
            '" data-activity-id="' +
            esc(a.id) +
            '">' +
              '<button type="button" class="fk-day-card__main" data-fk-open-activity="' +
              esc(a.id) +
              '">' +
                '<span class="fk-day-card__cat" style="color:' +
                esc(color) +
                '">' +
                esc(cat ? cat.name : 'Actividad') +
                '</span>' +
                '<span class="fk-day-card__title">' +
                esc(a.title || 'Actividad') +
                '</span>' +
                '<span class="fk-day-card__meta">' +
                esc(customerName(a.customer_id)) +
                ' · ' +
                esc(mediumLabel(a.interaction_medium)) +
                '</span>' +
                (commentShort
                  ? '<span class="fk-day-card__note">' + esc(commentShort) + '</span>'
                  : '') +
              '</button>' +
              '<div class="fk-day-card__foot">' +
                '<label class="fk-day-card__status">' +
                  '<span class="fk-sr-only">Semáforo</span>' +
                  '<select data-fk-day-traffic="' +
                  esc(a.id) +
                  '">' +
                    '<option value="todo"' +
                    (a.traffic_status === 'todo' ? ' selected' : '') +
                    '>Por hacer</option>' +
                    '<option value="in_progress"' +
                    (a.traffic_status === 'in_progress' ? ' selected' : '') +
                    '>En proceso</option>' +
                    '<option value="done"' +
                    (a.traffic_status === 'done' ? ' selected' : '') +
                    '>Realizada</option>' +
                  '</select>' +
                '</label>' +
                '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-activity="' +
                esc(a.id) +
                '">Abrir/Editar</button>' +
              '</div>' +
            '</article>'
          );
        })
        .join('') +
      (pageInfo.pages > 1 ? pagerHtml('cal', pageInfo) : '');
  }

  function resetActForm(opts) {
    opts = opts || {};
    var form = $('fkActivityForm');
    if (form) form.reset();
    if ($('fkActTitle')) $('fkActTitle').value = '';
    if ($('fkActComments')) $('fkActComments').value = '';
    if ($('fkActTime')) $('fkActTime').value = '';
    if ($('fkActAssignee')) $('fkActAssignee').value = '';
    if ($('fkSaleAmount')) $('fkSaleAmount').value = '';
    if ($('fkSaleVolume')) $('fkSaleVolume').value = '';
    if ($('fkSaleUnit')) $('fkSaleUnit').value = '';
    if ($('fkSaleStatus')) $('fkSaleStatus').value = '';
    if ($('fkSaleCurrency')) $('fkSaleCurrency').value = 'USD';
    setSemaforo('todo');
    if ($('fkActMedium')) $('fkActMedium').value = 'in_person';
    syncTrafficSelectStyle();
    fillActivitySelects();
    if ($('fkActDate')) {
      $('fkActDate').value = opts.date || state.opsDate || todayIso();
    }
    if ($('fkActCustomer')) {
      if (opts.customerId) $('fkActCustomer').value = opts.customerId;
      else if (state.activityFilterCustomerId && !opts.skipCustomer) {
        $('fkActCustomer').value = state.activityFilterCustomerId;
      } else {
        $('fkActCustomer').value = '';
      }
    }
    toggleSaleFields();
  }

  function openActSheet(opts) {
    opts = opts || {};
    var sheet = $('fkActSheet');
    if (!sheet) return;
    resetActForm(opts);
    sheet.hidden = false;
    document.body.classList.add('fk-sheet-open');
    setTimeout(function () {
      var title = $('fkActTitle');
      if (title) title.focus();
    }, 80);
  }

  function closeActSheet() {
    var sheet = $('fkActSheet');
    if (sheet) sheet.hidden = true;
    document.body.classList.remove('fk-sheet-open');
    resetActForm({ date: state.opsDate || todayIso(), skipCustomer: true });
  }

  function goToNewActivityOnDate(iso) {
    openActSheet({ date: iso || todayIso() });
  }

  function activityBaseList() {
    var list = visibleActivities();
    if (state.activityFilterCustomerId) {
      list = list.filter(function (a) {
        return a.customer_id === state.activityFilterCustomerId;
      });
    }
    if (state.categoryFilterId) {
      list = list.filter(function (a) {
        return a.category_id === state.categoryFilterId;
      });
    }
    if (state.ownerFilterId) {
      list = list.filter(function (a) {
        return a.responsible_user_id === state.ownerFilterId;
      });
    }
    var q = String(state.activitySearch || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function (a) {
        var blob = [
          a.title,
          a.comments,
          customerName(a.customer_id),
          (categoryMeta(a.category_id) || {}).name
        ]
          .join(' ')
          .toLowerCase();
        return blob.indexOf(q) !== -1;
      });
    }
    return list;
  }

  function activitiesForCategory(categoryId) {
    if (!categoryId) return visibleActivities() || [];
    return (visibleActivities() || []).filter(function (a) {
      return a.category_id === categoryId;
    });
  }

  function activityMatchesTraffic(a, filter) {
    if (!filter || filter === 'all') return true;
    if (filter === 'overdue') return isOverdue(a);
    if (filter === 'done') return a.traffic_status === 'done';
    if (filter === 'in_progress') return a.traffic_status === 'in_progress' && !isOverdue(a);
    if (filter === 'todo') return a.traffic_status !== 'done' && a.traffic_status !== 'in_progress' && !isOverdue(a);
    return true;
  }

  function activityListCount() {
    return activityBaseList().filter(function (a) {
      return activityMatchesTraffic(a, state.trafficFilter);
    }).length;
  }

  function trafficBucketCounts(list) {
    var todo = 0;
    var progress = 0;
    var done = 0;
    var overdue = 0;
    (list || []).forEach(function (a) {
      if (a.traffic_status === 'done') done += 1;
      else if (isOverdue(a)) overdue += 1;
      else if (a.traffic_status === 'in_progress') progress += 1;
      else todo += 1;
    });
    return { total: list.length, todo: todo, progress: progress, done: done, overdue: overdue };
  }

  function setTrafficFilter(filter, opts) {
    opts = opts || {};
    state.trafficFilter = filter || 'all';
    state.calendarTrafficFilter = state.trafficFilter;
    state.agendaPage = 1;
    document.querySelectorAll('[data-fk-traffic-filter]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-traffic-filter') === state.trafficFilter);
    });
    document.querySelectorAll('[data-fk-cal-traffic]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-cal-traffic') === state.trafficFilter);
    });
    if (opts.openAgenda) {
      openPanel('actividades');
      if ((state.actView || 'cards') === 'cal') {
        /* keep calendar */
      } else if ((state.actView || 'cards') === 'map') {
        /* keep map */
      } else {
        openActivityTab('list');
      }
    }
    refreshActiveOpsView();
  }

  function jumpToTraffic(filter) {
    setTrafficFilter(filter || 'all', { openAgenda: true });
    var appMsg = $('fkAppMsg');
    var labels = {
      all: 'todas',
      todo: 'por hacer',
      in_progress: 'en proceso',
      done: 'hechas',
      overdue: 'vencidas'
    };
    showMsg(appMsg, 'ok', 'Semáforo: ' + (labels[filter] || filter));
  }

  function setSemaforo(value) {
    var v = value || 'todo';
    if (v !== 'todo' && v !== 'in_progress' && v !== 'done') v = 'todo';
    var sel = $('fkActTraffic');
    if (sel) sel.value = v;
    document.querySelectorAll('[data-fk-semaforo]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-semaforo') === v;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function syncTrafficSelectStyle() {
    var sel = $('fkActTraffic');
    setSemaforo(sel ? sel.value : 'todo');
  }

  function openPanel(name) {
    var mapRedirect = name === 'mapa';
    if (mapRedirect) name = 'actividades';
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      var panel = btn.getAttribute('data-fk-panel');
      btn.classList.toggle('is-on', panel === name || (mapRedirect && panel === 'mapa'));
    });
    document.querySelectorAll('#fkBottomNav [data-fk-panel]').forEach(function (btn) {
      var panel = btn.getAttribute('data-fk-panel');
      btn.classList.toggle('is-on', panel === name || (mapRedirect && panel === 'mapa'));
    });
    document.querySelectorAll('[data-fk-panel-view]').forEach(function (el) {
      el.classList.toggle('is-on', el.getAttribute('data-fk-panel-view') === name);
    });
    var title = $('fkPanelTitle');
    if (title) title.textContent = mapRedirect ? (TITLES.mapa || 'Mapa') : TITLES[name] || name;
    var barCta = $('fkOpsNewAct');
    if (barCta) barCta.hidden = name !== 'actividades' && name !== 'inicio';
    if (name === 'inicio') {
      renderHome();
      setTimeout(function () {
        ensureMap();
        renderCustomerMap();
      }, 40);
    }
    if (name === 'actividades') {
      if (mapRedirect) {
        renderActivityFilterBanner();
        setActView('map');
      } else {
        if (state.actView === 'live') state.actView = 'cards';
        renderActivityFilterBanner();
        setActView(state.actView || 'cards');
      }
    }
    if (name === 'clientes') {
      setTimeout(function () {
        ensureCustMap();
      }, 60);
    }
    if (name === 'live') renderLiveFeed();
    if (name === 'inteligencia') renderSmartPending();
  }

  function parseNum(v) {
    if (v == null || v === '') return NaN;
    var n = Number(String(v).trim().replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  function decimalToDmsParts(decimal, isLat) {
    var abs = Math.abs(decimal);
    var deg = Math.floor(abs);
    var minFloat = (abs - deg) * 60;
    var min = Math.floor(minFloat);
    var sec = Math.round((minFloat - min) * 60 * 1000) / 1000;
    if (sec >= 60) {
      sec = 0;
      min += 1;
    }
    if (min >= 60) {
      min = 0;
      deg += 1;
    }
    var hem = isLat ? (decimal >= 0 ? 'N' : 'S') : decimal >= 0 ? 'E' : 'O';
    return { deg: deg, min: min, sec: sec, hem: hem };
  }

  function dmsToDecimal(deg, min, sec, hem) {
    var d = parseNum(deg);
    var m = parseNum(min);
    var s = parseNum(sec);
    if (!isFinite(d)) return NaN;
    if (!isFinite(m)) m = 0;
    if (!isFinite(s)) s = 0;
    var val = Math.abs(d) + Math.abs(m) / 60 + Math.abs(s) / 3600;
    var h = String(hem || '').toUpperCase();
    if (h === 'S' || h === 'W' || h === 'O') val = -val;
    return val;
  }

  function formatCoordStatus(lat, lng) {
    if (!isFinite(lat) || !isFinite(lng)) return 'Sin punto aún.';
    var la = decimalToDmsParts(lat, true);
    var lo = decimalToDmsParts(lng, false);
    return (
      lat.toFixed(6) +
      ', ' +
      lng.toFixed(6) +
      ' · ' +
      la.deg +
      '°' +
      la.min +
      '′' +
      la.sec +
      '″' +
      la.hem +
      ' ' +
      lo.deg +
      '°' +
      lo.min +
      '′' +
      lo.sec +
      '″' +
      lo.hem
    );
  }

  function writeDecimalInputs(lat, lng) {
    state.coordSyncing = true;
    if ($('fkCustLat')) $('fkCustLat').value = isFinite(lat) ? String(Math.round(lat * 1e6) / 1e6) : '';
    if ($('fkCustLng')) $('fkCustLng').value = isFinite(lng) ? String(Math.round(lng * 1e6) / 1e6) : '';
    state.coordSyncing = false;
  }

  function writeDmsInputs(lat, lng) {
    state.coordSyncing = true;
    if (isFinite(lat)) {
      var la = decimalToDmsParts(lat, true);
      if ($('fkLatDeg')) $('fkLatDeg').value = String(la.deg);
      if ($('fkLatMin')) $('fkLatMin').value = String(la.min);
      if ($('fkLatSec')) $('fkLatSec').value = String(la.sec);
      if ($('fkLatHem')) $('fkLatHem').value = la.hem;
    } else {
      ['fkLatDeg', 'fkLatMin', 'fkLatSec'].forEach(function (id) {
        if ($(id)) $(id).value = '';
      });
    }
    if (isFinite(lng)) {
      var lo = decimalToDmsParts(lng, false);
      if ($('fkLngDeg')) $('fkLngDeg').value = String(lo.deg);
      if ($('fkLngMin')) $('fkLngMin').value = String(lo.min);
      if ($('fkLngSec')) $('fkLngSec').value = String(lo.sec);
      if ($('fkLngHem')) $('fkLngHem').value = lo.hem === 'E' ? 'E' : 'O';
    } else {
      ['fkLngDeg', 'fkLngMin', 'fkLngSec'].forEach(function (id) {
        if ($(id)) $(id).value = '';
      });
      if ($('fkLngHem')) $('fkLngHem').value = 'O';
    }
    state.coordSyncing = false;
  }

  function setCoordStatus(lat, lng) {
    var el = $('fkCoordsStatus');
    if (el) el.textContent = formatCoordStatus(lat, lng);
  }

  function setCustomerPoint(lat, lng, opts) {
    opts = opts || {};
    if (!isFinite(lat) || !isFinite(lng)) return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
    writeDecimalInputs(lat, lng);
    writeDmsInputs(lat, lng);
    setCoordStatus(lat, lng);
    ensureCustMap();
    if (!state.custMap || !window.L) return;
    if (!state.custMarker) {
      state.custMarker = window.L.marker([lat, lng], { draggable: true }).addTo(state.custMap);
      state.custMarker.on('dragend', function () {
        var p = state.custMarker.getLatLng();
        setCustomerPoint(p.lat, p.lng, { fromMap: true });
      });
    } else {
      state.custMarker.setLatLng([lat, lng]);
    }
    if (!opts.fromMap) {
      state.custMap.setView([lat, lng], Math.max(state.custMap.getZoom(), 14));
    }
  }

  function clearCustomerPoint() {
    writeDecimalInputs(NaN, NaN);
    writeDmsInputs(NaN, NaN);
    setCoordStatus(NaN, NaN);
    if (state.custMarker && state.custMap) {
      try { state.custMap.removeLayer(state.custMarker); } catch (e) { /* ignore */ }
      state.custMarker = null;
    }
  }

  function syncFromDecimalInputs() {
    if (state.coordSyncing) return;
    var lat = parseNum($('fkCustLat') && $('fkCustLat').value);
    var lng = parseNum($('fkCustLng') && $('fkCustLng').value);
    if (!isFinite(lat) || !isFinite(lng)) {
      setCoordStatus(NaN, NaN);
      return;
    }
    setCustomerPoint(lat, lng);
  }

  function syncFromDmsInputs() {
    if (state.coordSyncing) return;
    var lat = dmsToDecimal(
      $('fkLatDeg') && $('fkLatDeg').value,
      $('fkLatMin') && $('fkLatMin').value,
      $('fkLatSec') && $('fkLatSec').value,
      $('fkLatHem') && $('fkLatHem').value
    );
    var lng = dmsToDecimal(
      $('fkLngDeg') && $('fkLngDeg').value,
      $('fkLngMin') && $('fkLngMin').value,
      $('fkLngSec') && $('fkLngSec').value,
      $('fkLngHem') && $('fkLngHem').value
    );
    if (!isFinite(lat) || !isFinite(lng)) {
      setCoordStatus(NaN, NaN);
      return;
    }
    setCustomerPoint(lat, lng);
  }

  function setCoordMode(mode) {
    var next = mode === 'dms' ? 'dms' : 'decimal';
    document.querySelectorAll('[data-fk-coord-mode]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-coord-mode') === next);
    });
    document.querySelectorAll('[data-fk-coord-pane]').forEach(function (pane) {
      var on = pane.getAttribute('data-fk-coord-pane') === next;
      pane.classList.toggle('is-on', on);
      pane.hidden = !on;
    });
  }

  function ensureCustMap() {
    var el = $('fkCustMap');
    if (!el || !window.L) return null;
    if (state.custMap) {
      setTimeout(function () {
        try { state.custMap.invalidateSize(); } catch (e) { /* ignore */ }
      }, 40);
      return state.custMap;
    }
    state.custMap = window.L.map(el, {
      zoomControl: false,
      attributionControl: true
    }).setView([23.6, -102.5], 5);
    window.L.control.zoom({ position: 'bottomleft' }).addTo(state.custMap);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(state.custMap);
    state.custMap.on('click', function (ev) {
      setCustomerPoint(ev.latlng.lat, ev.latlng.lng, { fromMap: true });
      state.custMap.setView(ev.latlng, Math.max(state.custMap.getZoom(), 14));
    });
    setTimeout(function () {
      try { state.custMap.invalidateSize(); } catch (e) { /* ignore */ }
    }, 80);
    return state.custMap;
  }

  function bindCoordsUi() {
    document.querySelectorAll('[data-fk-coord-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCoordMode(btn.getAttribute('data-fk-coord-mode'));
        setTimeout(function () {
          ensureCustMap();
        }, 30);
      });
    });
    ['fkCustLat', 'fkCustLng'].forEach(function (id) {
      var el = $(id);
      if (!el || el._fkCoordBound) return;
      el._fkCoordBound = true;
      el.addEventListener('change', syncFromDecimalInputs);
      el.addEventListener('blur', syncFromDecimalInputs);
    });
    ['fkLatDeg', 'fkLatMin', 'fkLatSec', 'fkLatHem', 'fkLngDeg', 'fkLngMin', 'fkLngSec', 'fkLngHem'].forEach(function (id) {
      var el = $(id);
      if (!el || el._fkCoordBound) return;
      el._fkCoordBound = true;
      el.addEventListener('change', syncFromDmsInputs);
      el.addEventListener('blur', syncFromDmsInputs);
    });
    var locate = $('fkCoordsLocate');
    if (locate && !locate._fkBound) {
      locate._fkBound = true;
      locate.addEventListener('click', function () {
        if (!navigator.geolocation) {
          setCoordStatus(NaN, NaN);
          var st = $('fkCoordsStatus');
          if (st) st.textContent = 'Tu navegador no permite ubicación.';
          return;
        }
        var st2 = $('fkCoordsStatus');
        if (st2) st2.textContent = 'Buscando tu ubicación…';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            setCustomerPoint(pos.coords.latitude, pos.coords.longitude);
          },
          function () {
            if (st2) st2.textContent = 'No se pudo obtener tu ubicación.';
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
        );
      });
    }
    var clearBtn = $('fkCoordsClear');
    if (clearBtn && !clearBtn._fkBound) {
      clearBtn._fkBound = true;
      clearBtn.addEventListener('click', clearCustomerPoint);
    }
  }

  function setMapBasemap(key) {
    if (!state.map || !state.mapLayers) return;
    var next = key || 'streets';
    if (!state.mapLayers[next]) next = 'streets';
    Object.keys(state.mapLayers).forEach(function (k) {
      if (state.map.hasLayer(state.mapLayers[k])) state.map.removeLayer(state.mapLayers[k]);
    });
    state.mapLayers[next].addTo(state.map);
    state.mapBase = next;
    var bar = $('fkMapBasemap');
    if (bar) {
      bar.querySelectorAll('[data-fk-basemap]').forEach(function (btn) {
        btn.classList.toggle('is-on', btn.getAttribute('data-fk-basemap') === next);
      });
    }
  }

  function addFieldkyaMapLogo(map) {
    if (!map || !window.L) return;
    try {
      if (map._fkBrandLogoControl) {
        map.removeControl(map._fkBrandLogoControl);
        map._fkBrandLogoControl = null;
      }
    } catch (e) { /* ignore */ }
    var BrandCtrl = window.L.Control.extend({
      options: { position: 'topleft' },
      onAdd: function () {
        var wrap = window.L.DomUtil.create('div', 'fk-map-brand-logo');
        wrap.innerHTML =
          '<img src="../assets/Logo%20FieldKYA.png" alt="FieldKYA" draggable="false" />';
        window.L.DomEvent.disableClickPropagation(wrap);
        window.L.DomEvent.disableScrollPropagation(wrap);
        return wrap;
      }
    });
    var ctrl = new BrandCtrl();
    ctrl.addTo(map);
    map._fkBrandLogoControl = ctrl;
  }

  function bindMapLocateBtn() {
    var locateBtn = $('fkMapLocate');
    if (!locateBtn || locateBtn._fkBound) return;
    locateBtn._fkBound = true;
    locateBtn.addEventListener('click', function () {
      goToMyLocation();
    });
  }

  function ensureActMap() {
    var el = $('fkActMap');
    if (!el || !window.L) return null;
    if (state.actMap) {
      setTimeout(function () {
        try { state.actMap.invalidateSize(); } catch (e) { /* ignore */ }
      }, 50);
      return state.actMap;
    }
    state.actMap = window.L.map(el, {
      zoomControl: false,
      attributionControl: true
    }).setView([23.6, -102.5], 5);
    window.L.control.zoom({ position: 'bottomleft' }).addTo(state.actMap);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(state.actMap);
    state.actMapMarkers = window.L.layerGroup().addTo(state.actMap);
    setTimeout(function () {
      try { state.actMap.invalidateSize(); } catch (e) { /* ignore */ }
    }, 80);
    return state.actMap;
  }

  function renderActOpsMap() {
    ensureActMap();
    if (!state.actMap || !state.actMapMarkers || !window.L) return;
    state.actMapMarkers.clearLayers();
    var traffic = activeTrafficFilter();
    var matchingCust = {};
    activityBaseList().forEach(function (a) {
      if (!a.customer_id || !activityMatchesTraffic(a, traffic)) return;
      if (traffic !== 'done' && a.traffic_status === 'done' && traffic !== 'all') return;
      matchingCust[a.customer_id] = true;
    });
    var withCoords = visibleCustomers().filter(function (c) {
      if (c.lat == null || c.lng == null || isNaN(Number(c.lat)) || isNaN(Number(c.lng))) return false;
      if (traffic === 'all') return true;
      return !!matchingCust[c.id];
    });
    if (!withCoords.length) {
      state.actMap.setView([23.6, -102.5], 5);
      return;
    }
    var bounds = [];
    withCoords.forEach(function (c) {
      var lat = Number(c.lat);
      var lng = Number(c.lng);
      bounds.push([lat, lng]);
      var marker = window.L.marker([lat, lng]);
      var custActs = activitiesForCustomer(c.id)
        .filter(function (a) {
          return activityMatchesTraffic(a, traffic);
        })
        .slice(0, 5);
      var actsHtml = custActs.length
        ? '<ul class="fk-map-popup__acts">' +
          custActs
            .map(function (a) {
              return (
                '<li><button type="button" data-fk-drawer="' +
                esc(a.id) +
                '">' +
                esc(a.title || ((categoryMeta(a.category_id) && categoryMeta(a.category_id).name) || 'Actividad')) +
                '</button></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="fk-muted">Sin actividades en este filtro</p>';
      marker.bindPopup(
        '<div class="fk-map-popup"><strong>' + esc(c.name) + '</strong>' + actsHtml + '</div>'
      );
      state.actMapMarkers.addLayer(marker);
    });
    try {
      state.actMap.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
    } catch (e) { /* ignore */ }
    setTimeout(function () {
      try { state.actMap.invalidateSize(); } catch (e2) { /* ignore */ }
    }, 100);
  }

  function ensureMap() {
    var el = $('fkMap');
    if (!el || !window.L) return null;
    if (state.map) {
      bindMapLocateBtn();
      setTimeout(function () {
        try { state.map.invalidateSize(); } catch (e) { /* ignore */ }
      }, 50);
      return state.map;
    }
    state.map = window.L.map(el, {
      zoomControl: false,
      attributionControl: true
    }).setView([23.6, -102.5], 5);
    window.L.control.zoom({ position: 'bottomleft' }).addTo(state.map);

    state.mapLayers = {
      streets: window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }),
      satellite: window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; Esri'
      }),
      topo: window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; Esri · Topografía'
      })
    };
    state.mapLayers.streets.addTo(state.map);
    state.mapBase = 'streets';
    state.mapMarkers = window.L.layerGroup().addTo(state.map);
    addFieldkyaMapLogo(state.map);

    var bar = $('fkMapBasemap');
    if (bar && !bar._fkBound) {
      bar._fkBound = true;
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fk-basemap]');
        if (!btn) return;
        setMapBasemap(btn.getAttribute('data-fk-basemap'));
      });
    }
    setMapBasemap('streets');

    bindMapLocateBtn();

    setTimeout(function () {
      try { state.map.invalidateSize(); } catch (e) { /* ignore */ }
    }, 80);
    return state.map;
  }

  function goToMyLocation() {
    var btn = $('fkMapLocate');
    var hint = $('fkMapHint');
    ensureMap();
    if (!state.map) return;
    if (!navigator.geolocation) {
      if (hint) hint.textContent = 'Tu navegador no permite ubicación.';
      return;
    }
    if (btn) btn.classList.add('is-busy');
    if (hint) hint.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (btn) btn.classList.remove('is-busy');
        var lat = pos.coords.latitude;
        var lng = pos.coords.longitude;
        state.map.setView([lat, lng], 15);
        if (state._meMarker) {
          try { state.map.removeLayer(state._meMarker); } catch (e) { /* ignore */ }
        }
        if (window.L) {
          state._meMarker = window.L.circleMarker([lat, lng], {
            radius: 9,
            color: '#0B3EA8',
            weight: 2,
            fillColor: '#38bdf8',
            fillOpacity: 0.9
          })
            .bindTooltip('Estás aquí', { permanent: false, direction: 'top' })
            .addTo(state.map);
        }
        if (hint) hint.textContent = 'Centrado en tu ubicación.';
      },
      function (err) {
        if (btn) btn.classList.remove('is-busy');
        var msg = 'No se pudo obtener tu ubicación.';
        if (err && err.code === 1) msg = 'Permite el acceso a la ubicación en el navegador.';
        if (hint) hint.textContent = msg;
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  function activitiesForCustomer(customerId) {
    if (!customerId) return [];
    return (visibleActivities() || [])
      .filter(function (a) {
        return a.customer_id === customerId;
      })
      .slice()
      .sort(function (a, b) {
        var da = String(a.activity_date || '');
        var db = String(b.activity_date || '');
        if (da !== db) return da.localeCompare(db);
        var ta = String(a.activity_time || '');
        var tb = String(b.activity_time || '');
        return ta.localeCompare(tb);
      });
  }

  function summarizeCustomerActivities(list) {
    var counts = trafficBucketCounts(list || []);
    var byCat = {};
    var order = [];
    (list || []).forEach(function (a) {
      var cat = categoryMeta(a.category_id);
      var key = (cat && cat.id) || a.category_id || '_none';
      if (!byCat[key]) {
        byCat[key] = {
          key: key,
          name: cat ? cat.name : 'Sin categoría',
          color: (cat && cat.color_hex) || '#64748b',
          count: 0,
          items: []
        };
        order.push(key);
      }
      byCat[key].count += 1;
      byCat[key].items.push(a);
    });
    return {
      counts: counts,
      categories: order.map(function (k) {
        return byCat[k];
      })
    };
  }

  function renderActResumeHtml(list, titleName, kicker) {
    var summary = summarizeCustomerActivities(list);
    var c = summary.counts;
    var name = titleName || 'Actividades';
    var catsHtml = summary.categories.length
      ? summary.categories
          .map(function (cat) {
            var items = cat.items
              .slice()
              .reverse()
              .slice(0, 6)
              .map(function (a) {
                var overdue = isOverdue(a);
                var trafficClass = overdue ? 'overdue' : a.traffic_status;
                var title = a.title || (a.comments ? String(a.comments).slice(0, 48) : 'Actividad');
                return (
                  '<button type="button" class="fk-act-resume__act" data-fk-open-activity="' +
                  esc(a.id) +
                  '" title="Abrir">' +
                    '<span class="fk-act-resume__act-date">' +
                    formatActDate(a.activity_date) +
                    '</span>' +
                    '<span class="fk-act-resume__act-title">' +
                    esc(title) +
                    (a.customer_id ? ' · ' + esc(customerName(a.customer_id)) : '') +
                    '</span>' +
                    '<span class="fk-badge fk-badge--traffic fk-badge--' +
                    trafficClass +
                    '">' +
                    (overdue ? 'Vencida' : trafficLabel(a.traffic_status)) +
                    '</span>' +
                  '</button>'
                );
              })
              .join('');
            return (
              '<div class="fk-act-resume__cat" style="--fk-cat:' +
              esc(cat.color) +
              '">' +
                '<div class="fk-act-resume__cat-head">' +
                  '<span class="fk-act-resume__cat-name">' +
                  esc(cat.name) +
                  '</span>' +
                  '<span class="fk-act-resume__cat-n">' +
                  cat.count +
                  '</span>' +
                '</div>' +
                '<div class="fk-act-resume__cat-list">' +
                items +
                '</div>' +
              '</div>'
            );
          })
          .join('')
      : '<p class="fk-muted">Sin actividades compiladas aún.</p>';

    return (
      '<div class="fk-act-resume__inner">' +
        '<div class="fk-act-resume__head">' +
          '<div>' +
            '<p class="fk-act-resume__kicker">' +
            esc(kicker || 'Resumen') +
            '</p>' +
            '<h3 class="fk-act-resume__title">' +
            esc(name) +
            '</h3>' +
            '<p class="fk-muted">Toca una actividad para abrirla.</p>' +
          '</div>' +
          '<div class="fk-act-resume__stats" aria-label="Totales">' +
            '<div class="fk-act-resume__stat"><strong>' +
            c.total +
            '</strong><span>Total</span></div>' +
            '<div class="fk-act-resume__stat fk-act-resume__stat--todo"><strong>' +
            c.todo +
            '</strong><span>Por hacer</span></div>' +
            '<div class="fk-act-resume__stat fk-act-resume__stat--progress"><strong>' +
            c.progress +
            '</strong><span>En proceso</span></div>' +
            '<div class="fk-act-resume__stat fk-act-resume__stat--done"><strong>' +
            c.done +
            '</strong><span>Realizadas</span></div>' +
            '<div class="fk-act-resume__stat fk-act-resume__stat--overdue"><strong>' +
            c.overdue +
            '</strong><span>Vencidas</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="fk-act-resume__cats">' +
        catsHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderClientActResume() {
    var panel = $('fkClientActResume');
    if (!panel) return;
    if (!state.activityFilterCustomerId && !state.categoryFilterId) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    var list = activityBaseList();
    var titleParts = [];
    var kicker = 'Resumen';
    if (state.activityFilterCustomerId) {
      var cust = (state.customers || []).find(function (x) {
        return x.id === state.activityFilterCustomerId;
      });
      titleParts.push((cust && cust.name) || 'Cliente');
      kicker = 'Resumen del cliente';
    }
    if (state.categoryFilterId) {
      var cat = categoryMeta(state.categoryFilterId);
      titleParts.push((cat && cat.name) || 'Categoría');
      kicker = state.activityFilterCustomerId ? 'Resumen filtrado' : 'Resumen por categoría';
    }
    panel.hidden = false;
    panel.innerHTML = renderActResumeHtml(list, titleParts.join(' · ') || 'Actividades', kicker);
  }

  function timelineMonthKey(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 2) return 'sin-fecha';
    return p[0] + '-' + p[1];
  }

  function timelineMonthLabel(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 2) return 'Sin fecha';
    var d = new Date(Number(p[0]), Number(p[1]) - 1, 1);
    if (isNaN(d.getTime())) return iso;
    var label = d.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function timelineDayParts(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return { day: '—', week: '', mon: '' };
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return { day: p[2], week: '', mon: p[1] };
    return {
      day: String(d.getDate()),
      week: d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''),
      mon: d.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')
    };
  }

  function setCustTab(tab) {
    state.custTab = tab || 'info';
    var editing = !!state.editingCustomerId;
    var tabs = $('fkCustTabs');
    if (tabs) tabs.hidden = !editing;
    document.querySelectorAll('[data-fk-cust-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-cust-tab') === state.custTab;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-fk-cust-pane]').forEach(function (el) {
      var name = el.getAttribute('data-fk-cust-pane');
      if (!editing) {
        el.hidden = !(name === 'info' || name === 'map');
      } else {
        el.hidden = name !== state.custTab;
      }
    });
    if ((!editing || state.custTab === 'map') && !document.hidden) {
      setTimeout(function () {
        ensureCustMap();
        try {
          if (state.custMap) state.custMap.invalidateSize();
        } catch (e) { /* ignore */ }
      }, 80);
    }
  }

  function renderCustomerHistory(customerId) {
    var wrap = $('fkCustHistory');
    var box = $('fkCustHistoryList');
    var journey = $('fkCustHistoryJourney');
    var resume = $('fkCustHistorySummary');
    var agendaBtn = $('fkCustHistoryAgenda');
    if (!wrap || !box) return;
    if (!customerId) {
      box.textContent = 'Sin actividades aún.';
      if (journey) {
        journey.hidden = true;
        journey.innerHTML = '';
      }
      if (resume) {
        resume.hidden = true;
        resume.innerHTML = '';
      }
      if (agendaBtn) agendaBtn.hidden = true;
      setCustTab('info');
      return;
    }
    if (agendaBtn) {
      agendaBtn.hidden = false;
      agendaBtn.setAttribute('data-customer-id', customerId);
    }
    var list = activitiesForCustomer(customerId);
    var cust = (state.customers || []).find(function (x) {
      return x.id === customerId;
    });
    if (!list.length) {
      if (journey) {
        journey.hidden = true;
        journey.innerHTML = '';
      }
      if (resume) {
        resume.hidden = true;
        resume.innerHTML = '';
      }
      box.innerHTML =
        '<p class="fk-muted">Aún no hay actividades con este cliente. Regístralas en Actividades y vincúlalas a esta ficha.</p>';
      return;
    }

    if (resume) {
      resume.hidden = false;
      resume.innerHTML = renderActResumeHtml(list, (cust && cust.name) || 'Cliente');
    }

    var seenCats = {};
    var journeyBits = [];
    list.forEach(function (a) {
      var cat = categoryMeta(a.category_id);
      var key = (cat && cat.id) || a.category_id || 'x';
      if (seenCats[key]) return;
      seenCats[key] = true;
      journeyBits.push({
        name: cat ? cat.name : 'Actividad',
        color: (cat && cat.color_hex) || '#64748b'
      });
    });
    if (journey) {
      journey.hidden = false;
      journey.innerHTML =
        '<div class="fk-timeline-journey__label">Recorrido</div>' +
        '<div class="fk-timeline-journey__track" aria-label="Categorías en el tiempo">' +
        journeyBits
          .map(function (j, i) {
            return (
              (i
                ? '<span class="fk-timeline-journey__arrow" aria-hidden="true">→</span>'
                : '') +
              '<span class="fk-timeline-journey__chip" style="--fk-cat:' +
              esc(j.color) +
              '">' +
              esc(j.name) +
              '</span>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="fk-timeline-journey__axis" aria-hidden="true">' +
          '<span>Inicio</span><span>Hoy / más reciente</span>' +
        '</div>';
    }

    var html = '';
    var lastMonth = null;
    list.forEach(function (a, idx) {
      var monthKey = timelineMonthKey(a.activity_date);
      if (monthKey !== lastMonth) {
        lastMonth = monthKey;
        html +=
          '<div class="fk-timeline__month">' +
          esc(timelineMonthLabel(a.activity_date)) +
          '</div>';
      }
      var cat = categoryMeta(a.category_id);
      var overdue = isOverdue(a);
      var trafficClass = overdue ? 'overdue' : a.traffic_status;
      var trafficTxt = overdue ? 'Vencida' : trafficLabel(a.traffic_status);
      var color = (cat && cat.color_hex) || '#64748b';
      var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
      var title = a.title || (a.comments ? String(a.comments).slice(0, 90) : 'Actividad');
      var parts = timelineDayParts(a.activity_date);
      var isLast = idx === list.length - 1;
      html +=
        '<article class="fk-timeline__item' +
        (isLast ? ' is-latest' : '') +
        '" data-fk-open-activity="' +
        esc(a.id) +
        '" tabindex="0" role="button" title="Abrir actividad">' +
          '<div class="fk-timeline__when" aria-hidden="true">' +
            '<span class="fk-timeline__day">' +
            esc(parts.day) +
            '</span>' +
            '<span class="fk-timeline__week">' +
            esc(parts.week) +
            '</span>' +
            '<span class="fk-timeline__mon">' +
            esc(parts.mon) +
            '</span>' +
          '</div>' +
          '<div class="fk-timeline__spine" style="--fk-cat:' +
          esc(color) +
          '" aria-hidden="true">' +
            '<span class="fk-timeline__dot"></span>' +
            (isLast ? '' : '<span class="fk-timeline__line"></span>') +
          '</div>' +
          '<div class="fk-timeline__card">' +
            '<div class="fk-timeline__top">' +
              '<span class="fk-timeline__cat" style="--fk-cat:' +
              esc(color) +
              '">' +
              esc(cat ? cat.name : 'Sin categoría') +
              '</span>' +
              '<span class="fk-badge fk-badge--traffic fk-badge--' +
              trafficClass +
              '">' +
              trafficTxt +
              '</span>' +
            '</div>' +
            '<div class="fk-timeline__title">' +
            esc(title) +
            '</div>' +
            '<div class="fk-timeline__meta">' +
            esc(mediumLabel(a.interaction_medium)) +
            (time ? ' · ' + esc(time) : '') +
            (isLast ? ' · <strong>Más reciente</strong>' : '') +
            '</div>' +
          '</div>' +
        '</article>';
    });
    box.innerHTML = html;
  }

  function syncActivityFilters(opts) {
    opts = opts || {};
    state.agendaPage = 1;
    state.calDayPage = 1;
    var formSel = $('fkActCustomer');
    if (formSel && state.activityFilterCustomerId) {
      formSel.value = state.activityFilterCustomerId;
    }
    renderActivityFilterBanner();
    renderClientActResume();
    refreshActiveOpsView();
    renderDashCategories();
    if (opts.message) {
      var parts = [];
      if (state.activityFilterCustomerId) {
        var c = (state.customers || []).find(function (x) {
          return x.id === state.activityFilterCustomerId;
        });
        parts.push((c && c.name) || 'cliente');
      }
      if (state.categoryFilterId) {
        var cat = categoryMeta(state.categoryFilterId);
        parts.push((cat && cat.name) || 'categoría');
      }
      showMsg(
        $('fkAppMsg'),
        'ok',
        parts.length ? 'Filtro: ' + parts.join(' · ') : 'Sin filtro (todo).'
      );
    }
  }

  function setActivityCustomerFilter(customerId, opts) {
    state.activityFilterCustomerId = customerId || null;
    syncActivityFilters(opts || {});
  }

  function setCategoryFilter(categoryId, opts) {
    state.categoryFilterId = categoryId || null;
    syncActivityFilters(opts || {});
  }

  function openCustomerActivities(customerId) {
    state.trafficFilter = 'all';
    openPanel('actividades');
    openActivityTab('list');
    setActivityCustomerFilter(customerId, { message: true });
  }

  function openCategoryActivities(categoryId) {
    state.trafficFilter = 'all';
    openPanel('actividades');
    openActivityTab('list');
    setCategoryFilter(categoryId, { message: true });
  }

  function clearActivityFilter() {
    state.activityFilterCustomerId = null;
    state.categoryFilterId = null;
    state.ownerFilterId = null;
    state.activitySearch = '';
    syncActivityFilters({ message: false });
  }

  function fillActivityFilterCustomerSelect() {
    var sel = $('fkActFilterCustomer');
    if (!sel) return;
    var current = state.activityFilterCustomerId || '';
    var opts = '<option value="">Todos</option>';
    visibleCustomers()
      .slice()
      .sort(function (a, b) {
        return String(a.name || '').localeCompare(String(b.name || ''), 'es');
      })
      .forEach(function (c) {
        opts +=
          '<option value="' +
          esc(c.id) +
          '"' +
          (c.id === current ? ' selected' : '') +
          '>' +
          esc(c.name) +
          '</option>';
      });
    sel.innerHTML = opts;
    sel.value = current;
  }

  function fillActivityFilterCategorySelect() {
    var sel = $('fkActFilterCategory');
    if (!sel) return;
    var current = state.categoryFilterId || '';
    var opts = '<option value="">Categoría</option>';
    (state.categories || []).forEach(function (cat) {
      opts +=
        '<option value="' +
        esc(cat.id) +
        '"' +
        (cat.id === current ? ' selected' : '') +
        '>' +
        esc(cat.name) +
        '</option>';
    });
    sel.innerHTML = opts;
    sel.value = current;
  }

  function fillActivityFilterOwnerSelect() {
    var sel = $('fkActFilterOwner');
    if (!sel) return;
    var current = state.ownerFilterId || '';
    var opts = '<option value="">Responsable</option>';
    (state.members || []).forEach(function (m) {
      opts +=
        '<option value="' +
        esc(m.user_id) +
        '"' +
        (m.user_id === current ? ' selected' : '') +
        '>' +
        esc(personDisplayName(m.user_id) || m.invited_email || m.user_id) +
        '</option>';
    });
    sel.innerHTML = opts;
    sel.value = current;
  }

  function renderActivityFilterBanner() {
    var banner = $('fkActivityFilterBanner');
    var clearBtn = $('fkActivityFilterClear');
    var search = $('fkActSearch');
    if (!banner) return;
    banner.hidden = false;
    fillActivityFilterCustomerSelect();
    fillActivityFilterCategorySelect();
    fillActivityFilterOwnerSelect();
    if (search && search.value !== state.activitySearch) search.value = state.activitySearch || '';
    var on = !!(
      state.activityFilterCustomerId ||
      state.categoryFilterId ||
      state.ownerFilterId ||
      state.activitySearch
    );
    banner.classList.toggle('is-filtered', on);
    if (clearBtn) clearBtn.hidden = !on;
    renderClientActResume();
  }

  function renderDashCategories() {
    var box = $('fkDashCats');
    var toggle = $('fkDashCatsToggle');
    if (!box) return;
    if (toggle) toggle.textContent = state.showEmptyCats ? 'Ocultar vacías' : 'Mostrar vacías';
    if (!state.paso3Ok || !state.orgId) {
      box.innerHTML = '<p class="fk-muted">Activa una empresa y el Paso 3 para ver categorías.</p>';
      return;
    }
    var cats = (state.categories || []).slice().sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });
    if (!cats.length) {
      box.innerHTML = '<p class="fk-muted">Sin categorías todavía.</p>';
      return;
    }
    var acts = visibleActivities();
    var counts = {};
    acts.forEach(function (a) {
      if (!a.category_id) return;
      counts[a.category_id] = (counts[a.category_id] || 0) + 1;
    });
    var visibleCats = cats.filter(function (cat) {
      return state.showEmptyCats || (counts[cat.id] || 0) > 0;
    });
    if (!visibleCats.length) {
      box.innerHTML =
        '<p class="fk-muted">Sin actividades categorizadas. <button type="button" class="fk-linkish" id="fkDashCatsShowEmpty">Mostrar vacías</button></p>';
      return;
    }
    box.innerHTML = visibleCats
      .map(function (cat) {
        var n = counts[cat.id] || 0;
        var color = cat.color_hex || '#64748b';
        var on = state.categoryFilterId === cat.id ? ' is-on' : '';
        return (
          '<button type="button" class="fk-dash-cat' +
          on +
          (n ? '' : ' is-empty') +
          '" data-fk-dash-cat="' +
          esc(cat.id) +
          '" style="--fk-cat:' +
          esc(color) +
          '" title="' +
          esc(cat.name) +
          '">' +
            '<span class="fk-cat-ico ' +
            categoryIcon(cat.code) +
            '" aria-hidden="true"></span>' +
            '<span class="fk-dash-cat__n">' +
            n +
            '</span>' +
            '<span class="fk-dash-cat__l">' +
            esc(cat.name) +
            '</span>' +
          '</button>'
        );
      })
      .join('');
  }

  function renderCustomerMap() {
    var hint = $('fkMapHint');
    ensureMap();
    if (!state.map || !state.mapMarkers || !window.L) {
      if (hint) hint.textContent = 'Mapa no disponible en este momento.';
      return;
    }
    state.mapMarkers.clearLayers();
    var withCoords = visibleCustomers().filter(function (c) {
      return c.lat != null && c.lng != null && !isNaN(Number(c.lat)) && !isNaN(Number(c.lng));
    });
    if (hint) {
      hint.textContent = withCoords.length
        ? withCoords.length + (withCoords.length === 1 ? ' cliente en el mapa' : ' clientes en el mapa')
        : 'Aún no hay clientes con ubicación';
    }
    if (!withCoords.length) {
      state.map.setView([23.6, -102.5], 5);
      return;
    }
    var bounds = [];
    withCoords.forEach(function (c) {
      var lat = Number(c.lat);
      var lng = Number(c.lng);
      bounds.push([lat, lng]);
      var marker = window.L.marker([lat, lng]);
      var custActs = activitiesForCustomer(c.id)
        .filter(function (a) {
          return a.traffic_status !== 'done';
        })
        .slice(0, 3);
      var actsHtml = custActs.length
        ? '<ul class="fk-map-popup__acts">' +
          custActs
            .map(function (a) {
              return (
                '<li><button type="button" data-fk-drawer="' +
                esc(a.id) +
                '">' +
                esc(a.title || (categoryMeta(a.category_id) && categoryMeta(a.category_id).name) || 'Actividad') +
                '</button></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="fk-muted">Sin pendientes</p>';
      var tip =
        '<div class="fk-map-tooltip">' + esc(c.name) + '</div>' +
        '<div>' + esc(c.commercial_class === 'client' ? 'Cliente' : 'Prospecto') +
        (c.key_person_name ? ' · ' + esc(c.key_person_name) : '') + '</div>';
      marker.bindTooltip(tip, {
        direction: 'top',
        offset: [0, -8],
        opacity: 0.95,
        className: 'fk-leaflet-tip'
      });
      marker.bindPopup(
        '<div class="fk-map-popup">' +
          '<strong>' +
          esc(c.name) +
          '</strong>' +
          actsHtml +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-edit-customer="' +
          esc(c.id) +
          '">Ficha</button> ' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-customer-acts="' +
          esc(c.id) +
          '">Agenda</button>' +
        '</div>',
        { maxWidth: 260 }
      );
      state.mapMarkers.addLayer(marker);
    });
    try {
      state.map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
    } catch (e) {
      state.map.setView(bounds[0], 10);
    }
    setTimeout(function () {
      try { state.map.invalidateSize(); } catch (e2) { /* ignore */ }
    }, 60);
  }

  function roleLabel(role) {
    if (role === 'admin') return 'Administrador';
    if (role === 'coordinator') return 'Coordinador';
    return 'Representante';
  }

  function trafficLabel(status) {
    if (status === 'done') return 'Realizada';
    if (status === 'in_progress') return 'En proceso';
    return 'Por hacer';
  }

  function isMobileUi() {
    return window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
  }

  function persistActView(view) {
    try {
      localStorage.setItem('np-fieldkya-act-view', view || 'cards');
    } catch (e) { /* ignore */ }
  }

  function restoreActView() {
    try {
      var v = localStorage.getItem('np-fieldkya-act-view');
      if (v && /^(cards|cal|kanban|table|map|live)$/.test(v)) state.actView = v;
    } catch (e) { /* ignore */ }
    if (isMobileUi() && (state.actView === 'table' || state.actView === 'kanban')) {
      state.actView = 'cards';
    }
  }

  function categoryIcon(code) {
    var c = String(code || '');
    if (c === 'prospecting' || c === 'prospect') return 'fk-cat-ico--prospect';
    if (c === 'demo' || c === 'demonstration') return 'fk-cat-ico--demo';
    if (c === 'quote' || c === 'cotizacion') return 'fk-cat-ico--quote';
    if (c === 'sale' || c === 'venta') return 'fk-cat-ico--sale';
    if (c === 'collection' || c === 'cobranza') return 'fk-cat-ico--collect';
    if (c === 'follow' || c === 'followup') return 'fk-cat-ico--follow';
    return 'fk-cat-ico--default';
  }

  function mediumLabel(medium) {
    var map = {
      in_person: 'Presencial',
      whatsapp: 'WhatsApp',
      phone: 'Llamada',
      email: 'Correo',
      video: 'Video',
      other: 'Otro'
    };
    return map[medium] || '—';
  }

  function formatActDate(iso) {
    if (!iso) return '—';
    var key = activityDateKey(iso);
    var p = key.split('-');
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return esc(String(iso));
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function isOverdue(a) {
    if (!a || a.traffic_status === 'done') return false;
    var day = activityDateKey(a.activity_date);
    if (!day) return false;
    return day < todayIso();
  }

  function customerName(id) {
    var c = state.customers.find(function (x) { return x.id === id; });
    return c ? c.name : 'Sin cliente';
  }

  function categoryMeta(id) {
    return state.categories.find(function (x) { return x.id === id; }) || null;
  }

  function renderOrgSelect() {
    var wrap = $('fkOrgSwitchWrap');
    var sel = $('fkOrgSelect');
    if (!wrap || !sel) return;
    if (!state.orgs.length) {
      wrap.hidden = true;
      sel.innerHTML = '';
      state.orgId = null;
      return;
    }
    wrap.hidden = false;
    sel.innerHTML = state.orgs.map(function (o) {
      return '<option value="' + esc(o.id) + '"' + (o.id === state.orgId ? ' selected' : '') + '>' + esc(o.name) + '</option>';
    }).join('');
  }

  function pickOrgId() {
    var saved = '';
    try { saved = localStorage.getItem(ORG_KEY) || ''; } catch (e) { /* ignore */ }
    if (saved && state.orgs.some(function (o) { return o.id === saved; })) {
      state.orgId = saved;
      return;
    }
    state.orgId = state.orgs[0] ? state.orgs[0].id : null;
  }

  function renderOrgList() {
    var box = $('fkOrgList');
    if (!box) return;
    if (!state.paso1Ok) {
      box.textContent = 'Falta correr el SQL Paso 1 en Supabase.';
      return;
    }
    if (!state.orgs.length) {
      box.textContent = 'Aún no hay empresas. Crea la primera arriba.';
      return;
    }
    box.innerHTML = state.orgs.map(function (o) {
      return (
        '<article class="fk-item">' +
          '<p class="fk-item__title">' + esc(o.name) + '</p>' +
          '<p class="fk-item__meta">' +
            esc(o.country || '—') + ' · ' + esc(o.tax_id_label || 'RFC') +
            ' · cupo ' + esc(String(o.seat_limit)) +
            ' · ' + esc(o.status) +
          '</p>' +
        '</article>'
      );
    }).join('');
  }

  function renderMembers() {
    var box = $('fkMemberList');
    if (!box) return;
    if (!state.orgId) {
      box.textContent = 'Selecciona o crea una empresa.';
      return;
    }
    if (!state.members.length) {
      box.textContent = 'Sin integrantes aún.';
      return;
    }
    box.innerHTML = state.members.map(function (m) {
      return (
        '<article class="fk-item">' +
          '<p class="fk-item__title">' +
            esc(m.invited_email || m.user_id) +
            '<span class="fk-badge fk-badge--role">' + esc(roleLabel(m.role)) + '</span>' +
          '</p>' +
          '<p class="fk-item__meta">' + esc(m.status) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function prettyPersonName(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (s.indexOf('@') !== -1) {
      var local = s.split('@')[0].replace(/[._]+/g, ' ');
      return local.replace(/\b\w/g, function (ch) {
        return ch.toUpperCase();
      });
    }
    return s;
  }

  function personDisplayName(userId) {
    if (!userId) return '—';
    if (state.user && userId === state.user.id) {
      var meta = state.user.user_metadata || {};
      var selfName = meta.full_name || meta.name || prettyPersonName(state.user.email);
      if (selfName) return selfName;
    }
    var m = (state.members || []).find(function (x) {
      return x.user_id === userId;
    });
    if (m) {
      if (m.full_name) return m.full_name;
      if (m.display_name) return m.display_name;
      if (m.invited_email) return prettyPersonName(m.invited_email);
    }
    return 'Integrante';
  }

  function memberLabel(userId) {
    return personDisplayName(userId);
  }

  function filteredCustomers() {
    var q = String(state.customerSearch || '').trim().toLowerCase();
    var cls = state.customerClassFilter || 'all';
    return visibleCustomers().filter(function (c) {
      if (cls !== 'all' && c.commercial_class !== cls) return false;
      if (!q) return true;
      var blob = [
        c.name,
        c.tax_id,
        c.phone,
        c.email,
        c.key_person_name,
        c.key_person_role,
        c.address
      ]
        .join(' ')
        .toLowerCase();
      return blob.indexOf(q) !== -1;
    });
  }

  function syncCustomerFormMode() {
    var title = $('fkCustFormTitle');
    var hint = $('fkCustFormHint');
    var submit = $('fkCustSubmitBtn');
    var cancel = $('fkCustCancelEdit');
    var editing = !!state.editingCustomerId;
    if (title) title.textContent = editing ? 'Editar ficha' : 'Alta de cliente / prospecto';
    if (hint) {
      hint.textContent = editing
        ? 'Cambia los datos y guarda. También puedes abrir sus actividades desde el listado.'
        : 'El representante da de alta los suyos. El admin de la empresa (o NutriPlant) también puede darlos de alta y asignarlos a quien los atiende.';
    }
    if (submit) submit.textContent = editing ? 'Guardar cambios' : 'Guardar ficha';
    if (cancel) cancel.textContent = editing ? 'Cancelar edición' : 'Cancelar';
  }

  function isCustomerFormOpen() {
    var card = $('fkCustFormCard');
    return !!(card && !card.hidden && !card.classList.contains('is-collapsed'));
  }

  function openCustomerFormPanel(opts) {
    opts = opts || {};
    var card = $('fkCustFormCard');
    var btn = $('fkCustNewBtn');
    if (!card) return;
    card.hidden = false;
    card.classList.remove('is-collapsed');
    if (btn) {
      btn.classList.add('is-on');
      btn.setAttribute('aria-expanded', 'true');
    }
    syncCustomerFormMode();
    setCustTab(state.editingCustomerId ? state.custTab || 'info' : 'info');
    if (opts.scroll !== false && card.scrollIntoView) {
      setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    }
    if (opts.focusName && $('fkCustName')) {
      setTimeout(function () {
        $('fkCustName').focus();
      }, 80);
    }
  }

  function closeCustomerFormPanel() {
    var card = $('fkCustFormCard');
    var btn = $('fkCustNewBtn');
    if (card) {
      card.hidden = true;
      card.classList.add('is-collapsed');
    }
    if (btn) {
      btn.classList.remove('is-on');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  function clearCustomerForm() {
    var form = $('fkCustomerForm');
    state.editingCustomerId = null;
    if (form) form.reset();
    if ($('fkCustClass')) $('fkCustClass').value = 'prospect';
    if ($('fkCustType')) $('fkCustType').value = 'other';
    if ($('fkCustOwner')) $('fkCustOwner').value = '';
    clearCustomerPoint();
    syncCustomerFormMode();
    renderCustomerHistory(null);
    setCustTab('info');
  }

  function fillCustomerForm(c) {
    if (!c) return;
    state.editingCustomerId = c.id;
    state.custTab = state.custTab || 'info';
    if ($('fkCustClass')) $('fkCustClass').value = c.commercial_class || 'prospect';
    if ($('fkCustType')) $('fkCustType').value = c.business_type || 'other';
    if ($('fkCustOwner')) $('fkCustOwner').value = c.owner_user_id || '';
    if ($('fkCustName')) $('fkCustName').value = c.name || '';
    if ($('fkCustTax')) $('fkCustTax').value = c.tax_id || '';
    if ($('fkCustPhone')) $('fkCustPhone').value = c.phone || '';
    if ($('fkCustEmail')) $('fkCustEmail').value = c.email || '';
    if ($('fkCustKeyName')) $('fkCustKeyName').value = c.key_person_name || '';
    if ($('fkCustKeyRole')) $('fkCustKeyRole').value = c.key_person_role || '';
    if ($('fkCustAddress')) $('fkCustAddress').value = c.address || '';
    if ($('fkCustNotes')) $('fkCustNotes').value = c.seller_notes || '';
    if (c.lat != null && c.lng != null && isFinite(Number(c.lat)) && isFinite(Number(c.lng))) {
      setCustomerPoint(Number(c.lat), Number(c.lng), {});
    } else {
      clearCustomerPoint();
    }
    syncCustomerFormMode();
    renderCustomerHistory(c.id);
    setCustTab(state.custTab || 'info');
  }

  function openCustomerEditor(customerId) {
    var c = (state.customers || []).find(function (x) {
      return x.id === customerId;
    });
    if (!c) {
      showMsg($('fkAppMsg'), 'warn', 'No encontré esa ficha.');
      return;
    }
    openPanel('clientes');
    state.custTab = 'info';
    fillCustomerForm(c);
    openCustomerFormPanel({ focusName: false });
  }

  function renderCustomers() {
    var box = $('fkCustomerList');
    var search = $('fkCustSearch');
    var classSel = $('fkCustFilterClass');
    if (search && search.value !== state.customerSearch) search.value = state.customerSearch || '';
    if (classSel && classSel.value !== state.customerClassFilter) {
      classSel.value = state.customerClassFilter || 'all';
    }
    syncCustomerFormMode();
    if (!box) return;
    if (!state.paso2Ok) {
      box.textContent = 'Falta correr el SQL Paso 2 (clientes) en Supabase.';
      return;
    }
    if (!state.orgId) {
      box.textContent = 'Selecciona o crea una empresa.';
      return;
    }
    ensurePreviewSeller();
    var all = visibleCustomers();
    if (!all.length) {
      box.textContent = state.previewRole === 'seller'
        ? 'En esta vista de vendedor no hay clientes/prospectos asignados a esa cuenta.'
        : 'Sin clientes ni prospectos todavía. Usa «+ Nuevo cliente» abajo.';
      return;
    }
    var customers = filteredCustomers();
    if (!customers.length) {
      box.textContent = 'Ningún resultado con ese filtro. Quita la búsqueda o cambia clasificación.';
      return;
    }
    box.innerHTML =
      '<div class="fk-act-table-wrap fk-cust-table-wrap">' +
        '<table class="fk-act-table fk-cust-table">' +
          '<thead><tr>' +
            '<th>Nombre</th><th>Clase</th><th>Contacto</th><th>Representante</th><th></th>' +
          '</tr></thead>' +
          '<tbody>' +
            customers
              .map(function (c) {
                var badge = c.commercial_class === 'client' ? 'client' : 'prospect';
                var label = c.commercial_class === 'client' ? 'Cliente' : 'Prospecto';
                return (
                  '<tr class="fk-cust-row" data-customer-id="' +
                  esc(c.id) +
                  '">' +
                    '<td class="fk-act-td">' +
                      '<div class="fk-act-title">' +
                      esc(c.name) +
                      '</div>' +
                      (c.tax_id
                        ? '<div class="fk-act-sub">' + esc(c.tax_id) + '</div>'
                        : '') +
                    '</td>' +
                    '<td class="fk-act-td">' +
                      '<span class="fk-badge fk-badge--' +
                      badge +
                      '">' +
                      label +
                      '</span>' +
                    '</td>' +
                    '<td class="fk-act-td">' +
                      '<div class="fk-act-sub">' +
                      esc(c.key_person_name || 'Sin persona clave') +
                      '</div>' +
                      '<div class="fk-act-sub">' +
                      esc([c.phone, c.email].filter(Boolean).join(' · ') || '—') +
                      '</div>' +
                    '</td>' +
                    '<td class="fk-act-td">' +
                      '<div class="fk-act-sub">' +
                      esc(memberLabel(c.owner_user_id)) +
                      '</div>' +
                    '</td>' +
                    '<td class="fk-act-td fk-act-td--actions">' +
                      '<div class="fk-cust-actions">' +
                        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-edit-customer="' +
                        esc(c.id) +
                        '">Editar</button>' +
                        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-customer-history="' +
                        esc(c.id) +
                        '">Historial</button>' +
                        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-customer-acts="' +
                        esc(c.id) +
                        '">Agenda</button>' +
                      '</div>' +
                    '</td>' +
                  '</tr>'
                );
              })
              .join('') +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<p class="fk-muted fk-cust-count">' +
      customers.length +
      ' de ' +
      all.length +
      ' fichas</p>';
  }

  function fillActivitySelects() {
    var cust = $('fkActCustomer');
    var cat = $('fkActCategory');
    var assignee = $('fkActAssignee');
    var customers = visibleCustomers();
    if (cust) {
      cust.innerHTML = '<option value="">— Sin ficha —</option>' + customers.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
      }).join('');
    }
    if (cat) {
      if (!state.categories.length) {
        cat.innerHTML = '<option value="">Sin categorías — recarga o pide a admin</option>';
      } else {
        cat.innerHTML = state.categories.map(function (c) {
          return '<option value="' + esc(c.id) + '" data-code="' + esc(c.code) + '">' + esc(c.name) + '</option>';
        }).join('');
      }
    }
    if (assignee) {
      assignee.innerHTML = '<option value="">Yo</option>' + state.members.map(function (m) {
        if (state.user && m.user_id === state.user.id) return '';
        return '<option value="' + esc(m.user_id) + '">' + esc(m.invited_email || m.user_id) + ' (' + esc(roleLabel(m.role)) + ')</option>';
      }).join('');
    }
    toggleSaleFields();
  }

  function toggleSaleFields() {
    var cat = $('fkActCategory');
    var box = $('fkSaleFields');
    if (!cat || !box) return;
    var opt = cat.options[cat.selectedIndex];
    var code = opt ? opt.getAttribute('data-code') : '';
    box.hidden = code !== 'sale';
  }

  function renderTrafficBoard(counts) {
    var c = counts || { total: 0, todo: 0, progress: 0, done: 0, overdue: 0 };
    var ready = state.paso3Ok && state.orgId;
    var set = function (id, n) {
      var el = $(id);
      if (el) el.textContent = ready ? String(n) : '—';
    };
    set('fkBoardTotal', c.total);
    set('fkBoardTodo', c.todo);
    set('fkBoardProgress', c.progress);
    set('fkBoardDone', c.done);
    set('fkBoardOverdue', c.overdue);
    document.querySelectorAll('[data-fk-traffic-filter]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-traffic-filter') === (state.trafficFilter || 'all'));
    });
  }

  function renderActivities() {
    var box = $('fkActivityList');
    var countEl = $('fkActTabCount');
    var base = activityBaseList();
    var boardSource = periodScopedList(base);
    var counts = trafficBucketCounts(boardSource);
    renderTrafficBoard(counts);
    renderOpsDateLabel();
    if (countEl) {
      countEl.textContent = String(
        periodScopedList(base).filter(function (a) {
          return activityMatchesTraffic(a, activeTrafficFilter());
        }).length
      );
    }
    ensurePreviewSeller();
    var emptyMsg = null;
    if (!state.paso3Ok) {
      emptyMsg = 'Falta correr el SQL Paso 3 (actividades) en Supabase.';
    } else if (!state.orgId) {
      emptyMsg = 'Selecciona o crea una empresa.';
    } else if (!visibleActivities().length) {
      emptyMsg =
        state.previewRole === 'seller'
          ? 'En esta vista de vendedor no hay actividades de esa cuenta (responsable o clientes suyos). Prueba otro vendedor en el segundo menú.'
          : 'Sin actividades todavía.';
    } else if (!base.length) {
      emptyMsg = 'No hay actividades de este cliente todavía.';
    }
    var list = emptyMsg
      ? []
      : dayScopedList(base).filter(function (a) {
          return activityMatchesTraffic(a, activeTrafficFilter());
        });
    if (!emptyMsg && !list.length) {
      state.agendaPage = 1;
      if (opsDateFilterApplies() && activeTrafficFilter() !== 'all') {
        emptyMsg =
          'Sin actividades en este semáforo el ' +
          formatOpsDateLong(state.opsDate || todayIso()) +
          '. Toca Totales o cambia de día.';
      } else if (opsDateFilterApplies()) {
        emptyMsg =
          'Sin actividades el ' +
          formatOpsDateLong(state.opsDate || todayIso()) +
          '. Usa las flechas o Hoy para ver otro día.';
      } else {
        emptyMsg = 'No hay actividades en este semáforo. Toca Totales para ver todas.';
      }
    }
    syncActWorkspace(list, emptyMsg);
    if ((state.actView || 'cards') !== 'table') return;
    if (!box) return;
    if (emptyMsg) {
      box.innerHTML = '<p class="fk-muted">' + esc(emptyMsg) + '</p>';
      return;
    }
    var pageInfo = paginateList(list, state.agendaPage, state.pageSize);
    state.agendaPage = pageInfo.page;
    var rows = pageInfo.items.map(function (a) {
      var cat = categoryMeta(a.category_id);
      var overdue = isOverdue(a);
      var trafficClass = overdue ? 'overdue' : a.traffic_status;
      var trafficTxt = overdue ? 'Vencida' : trafficLabel(a.traffic_status);
      var color = (cat && cat.color_hex) || '#64748b';
      var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
      var title = a.title || (a.comments ? String(a.comments).slice(0, 72) : 'Actividad');
      var note = a.comments && a.title ? a.comments : '';
      return (
        '<tr class="fk-act-row fk-act-row--' + trafficClass + '" data-activity-id="' + esc(a.id) + '" data-fk-open-activity="' + esc(a.id) + '" tabindex="0" role="button" title="Abrir para editar">' +
          '<td class="fk-act-td fk-act-td--date">' +
            '<span class="fk-act-date">' + formatActDate(a.activity_date) + '</span>' +
            (time ? '<span class="fk-act-time">' + esc(time) + '</span>' : '') +
          '</td>' +
          '<td class="fk-act-td fk-act-td--cat">' +
            '<span class="fk-act-cat" style="--fk-cat:' + esc(color) + '">' +
              '<span class="fk-act-cat__bar" aria-hidden="true"></span>' +
              '<span class="fk-act-cat__name">' + esc(cat ? cat.name : 'Sin categoría') + '</span>' +
            '</span>' +
          '</td>' +
          '<td class="fk-act-td fk-act-td--main">' +
            '<div class="fk-act-title">' + esc(title) + '</div>' +
            '<div class="fk-act-sub">' +
              '<span>' + esc(customerName(a.customer_id)) + '</span>' +
              '<span class="fk-act-dot">·</span>' +
              '<span>' + esc(mediumLabel(a.interaction_medium)) + '</span>' +
            '</div>' +
            (note ? '<div class="fk-act-note">' + esc(note) + '</div>' : '') +
          '</td>' +
          '<td class="fk-act-td fk-act-td--status">' +
            '<span class="fk-badge fk-badge--traffic fk-badge--' + trafficClass + '">' + trafficTxt + '</span>' +
          '</td>' +
          '<td class="fk-act-td fk-act-td--actions">' +
            '<div class="fk-quick-semaforo" role="group" aria-label="Pasar semáforo">' +
              '<button type="button" class="fk-quick-dot fk-quick-dot--todo' + (trafficClass === 'todo' ? ' is-on' : '') + '" data-set-traffic="todo" title="Por hacer" aria-label="Por hacer"></button>' +
              '<button type="button" class="fk-quick-dot fk-quick-dot--progress' + (trafficClass === 'in_progress' ? ' is-on' : '') + '" data-set-traffic="in_progress" title="En proceso" aria-label="En proceso"></button>' +
              '<button type="button" class="fk-quick-dot fk-quick-dot--done' + (trafficClass === 'done' ? ' is-on' : '') + '" data-set-traffic="done" title="Realizada" aria-label="Realizada"></button>' +
            '</div>' +
            '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny fk-act-edit-btn" data-fk-open-activity="' + esc(a.id) + '">Abrir/Editar</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
    box.innerHTML =
      pagerHtml('agenda', pageInfo) +
      '<div class="fk-act-table-wrap">' +
        '<table class="fk-act-table">' +
          '<thead>' +
            '<tr>' +
              '<th style="width:5.75rem">Fecha</th>' +
              '<th style="width:9.5rem">Categoría</th>' +
              '<th>Actividad</th>' +
              '<th style="width:6.5rem">Estado</th>' +
              '<th style="width:7.25rem">Acción</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>' +
      (pageInfo.pages > 1 ? pagerHtml('agenda', pageInfo) : '');
  }

  function activityDateKey(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date && !isNaN(v.getTime())) {
      return isoFromParts(v.getFullYear(), v.getMonth() + 1, v.getDate());
    }
    var s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime()) && /^\d/.test(s)) {
      return isoFromParts(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
    }
    return '';
  }

  function opsDateFilterApplies() {
    var view = state.actView || 'cards';
    return view === 'cards' || view === 'table' || view === 'kanban';
  }

  function opsDayBarVisible() {
    var view = state.actView || 'cards';
    return opsDateFilterApplies() || view === 'cal';
  }

  function syncOpsAndCalendarDates(opts) {
    opts = opts || {};
    if (!state.opsDate) state.opsDate = todayIso();
    ensureCalendarState();
    if (opts.from === 'ops') {
      state.calendarSelectedDate = activityDateKey(state.opsDate) || todayIso();
      var p = state.calendarSelectedDate.split('-');
      if (p.length === 3) {
        state.calendarMonth = new Date(Number(p[0]), Number(p[1]) - 1, 1);
      }
    } else if (opts.from === 'cal') {
      state.opsDate = activityDateKey(state.calendarSelectedDate) || state.opsDate || todayIso();
    } else {
      if (!state.calendarSelectedDate) state.calendarSelectedDate = state.opsDate;
      if (!state.opsDate) state.opsDate = state.calendarSelectedDate;
    }
  }

  function dayScopedList(list) {
    var src = list || activityBaseList();
    if (!state.opsDate) state.opsDate = todayIso();
    var day = activityDateKey(state.opsDate);
    if (!day) return src;
    return src.filter(function (a) {
      return activityDateKey(a.activity_date) === day;
    });
  }

  function periodScopedList(list) {
    var src = list || activityBaseList();
    var view = state.actView || 'cards';
    if (view === 'cal') {
      ensureCalendarState();
      var mode = state.calMode || 'month';
      if (mode === 'day') {
        var day = activityDateKey(state.calendarSelectedDate || state.opsDate);
        return src.filter(function (a) {
          return activityDateKey(a.activity_date) === day;
        });
      }
      if (mode === 'week') {
        var start = weekStartMonday(state.calendarSelectedDate || state.opsDate || todayIso());
        var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        var from = isoFromParts(start.getFullYear(), start.getMonth() + 1, start.getDate());
        var to = isoFromParts(end.getFullYear(), end.getMonth() + 1, end.getDate());
        return src.filter(function (a) {
          var k = activityDateKey(a.activity_date);
          return k && k >= from && k <= to;
        });
      }
      var y = state.calendarMonth.getFullYear();
      var m = state.calendarMonth.getMonth() + 1;
      return src.filter(function (a) {
        var p = activityDateKey(a.activity_date).split('-');
        return p.length === 3 && Number(p[0]) === y && Number(p[1]) === m;
      });
    }
    if (view === 'map' || view === 'live') return src;
    return dayScopedList(src);
  }

  function filteredAgendaList() {
    return dayScopedList().filter(function (a) {
      return activityMatchesTraffic(a, activeTrafficFilter());
    });
  }

  function refreshActiveOpsView() {
    var view = state.actView || 'cards';
    renderOpsDateLabel();
    if (view === 'cal') {
      openActivityTab('cal');
      return;
    }
    if (view === 'live') {
      renderLiveFeed();
      return;
    }
    if (view === 'map') {
      openActivityTab('list');
      syncActWorkspace([], null);
      renderTrafficBoard(trafficBucketCounts(periodScopedList(activityBaseList())));
      setTimeout(function () {
        ensureActMap();
        renderActOpsMap();
      }, 40);
      return;
    }
    openActivityTab('list');
  }

  function refreshOpsAgenda() {
    if (!state.opsDate) state.opsDate = todayIso();
    state.agendaPage = 1;
    syncOpsAndCalendarDates({ from: 'ops' });
    refreshActiveOpsView();
  }

  function setActView(view) {
    var next = view || 'cards';
    if (isMobileUi() && (next === 'table' || next === 'kanban')) next = 'cards';
    state.actView = next;
    persistActView(state.actView);
    document.querySelectorAll('[data-fk-act-view]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-act-view') === state.actView);
    });
    if (state.actView === 'cal') {
      syncOpsAndCalendarDates({ from: 'ops' });
      openActivityTab('cal');
      renderCalendar();
      renderOpsDateLabel();
    } else if (state.actView === 'live') {
      renderOpsDateLabel();
      renderLiveFeed();
      if (currentPanelName() !== 'live') {
        document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
          btn.classList.toggle('is-on', btn.getAttribute('data-fk-panel') === 'live');
        });
        document.querySelectorAll('[data-fk-panel-view]').forEach(function (el) {
          el.classList.toggle('is-on', el.getAttribute('data-fk-panel-view') === 'live');
        });
        var title = $('fkPanelTitle');
        if (title) title.textContent = TITLES.live;
      }
    } else if (state.actView === 'map') {
      openActivityTab('list');
      syncActWorkspace([], null);
      renderOpsDateLabel();
      var baseMap = activityBaseList();
      renderTrafficBoard(trafficBucketCounts(periodScopedList(baseMap)));
      setTimeout(function () {
        ensureActMap();
        renderActOpsMap();
      }, 40);
    } else {
      openActivityTab('list');
      renderActivities();
    }
  }

  function syncActWorkspace(fullList, emptyMsg) {
    var list = fullList || filteredAgendaList();
    var cards = $('fkActCards');
    var kanban = $('fkActKanban');
    var table = $('fkActivityList');
    var mapWrap = $('fkActMapWrap');
    var view = state.actView || 'cards';
    if (cards) {
      cards.hidden = view !== 'cards';
      cards.classList.toggle('is-active-view', view === 'cards');
      if (view !== 'cards') cards.innerHTML = '';
    }
    if (kanban) {
      kanban.hidden = view !== 'kanban';
      kanban.classList.toggle('is-active-view', view === 'kanban');
      if (view !== 'kanban') kanban.innerHTML = '';
    }
    if (table) {
      table.hidden = view !== 'table';
      table.classList.toggle('is-active-view', view === 'table');
      if (view !== 'table') table.innerHTML = '';
    }
    if (mapWrap) {
      mapWrap.hidden = view !== 'map';
      mapWrap.classList.toggle('is-active-view', view === 'map');
    }
    if (view === 'cards') {
      if (emptyMsg) {
        if (cards) cards.innerHTML = '<p class="fk-muted">' + esc(emptyMsg) + '</p>';
      } else {
        renderSmartCards(list);
      }
    }
    if (view === 'kanban') {
      if (emptyMsg) {
        if (kanban) kanban.innerHTML = '<p class="fk-muted">' + esc(emptyMsg) + '</p>';
      } else {
        renderActKanban(list);
      }
    }
    renderOpsDateLabel();
  }

  function renderSmartCards(list) {
    var box = $('fkActCards');
    if (!box) return;
    var pageInfo = paginateList(list || [], state.agendaPage, state.pageSize);
    state.agendaPage = pageInfo.page;
    if (!pageInfo.total) {
      box.innerHTML =
        '<p class="fk-muted">Sin actividades el ' +
        esc(formatOpsDateLong(state.opsDate || todayIso())) +
        '.</p>';
      return;
    }
    box.innerHTML =
      pagerHtml('agenda', pageInfo) +
      pageInfo.items
        .map(function (a) {
          var cat = categoryMeta(a.category_id);
          var overdue = isOverdue(a);
          var trafficClass = overdue ? 'overdue' : a.traffic_status;
          var color = (cat && cat.color_hex) || '#64748b';
          var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
          var title = a.title || (a.comments ? String(a.comments).slice(0, 80) : 'Actividad');
          var c = (state.customers || []).find(function (x) {
            return x.id === a.customer_id;
          });
          return (
            '<article class="fk-smart-card fk-smart-card--' +
            trafficClass +
            '" data-activity-id="' +
            esc(a.id) +
            '" style="--fk-cat:' +
            esc(color) +
            '">' +
              '<button type="button" class="fk-smart-card__main" data-fk-drawer="' +
              esc(a.id) +
              '">' +
                '<div class="fk-smart-card__top">' +
                  '<span class="fk-smart-card__cat">' +
                    '<span class="fk-cat-ico ' +
                    categoryIcon(cat && cat.code) +
                    '" aria-hidden="true"></span>' +
                    esc(cat ? cat.name : 'Actividad') +
                  '</span>' +
                  '<span class="fk-badge fk-badge--traffic fk-badge--' +
                  trafficClass +
                  '">' +
                  (overdue ? 'Vencida' : trafficLabel(a.traffic_status)) +
                  '</span>' +
                '</div>' +
                '<div class="fk-smart-card__client">' +
                esc(customerName(a.customer_id)) +
                '</div>' +
                '<div class="fk-smart-card__title">' +
                esc(title) +
                '</div>' +
                '<div class="fk-smart-card__meta">' +
                  '<span class="fk-smart-card__meta-item"><span class="fk-mini-ico fk-mini-ico--date" aria-hidden="true"></span>' +
                  formatActDate(a.activity_date) +
                  '</span>' +
                  (time
                    ? '<span class="fk-smart-card__meta-item"><span class="fk-mini-ico fk-mini-ico--time" aria-hidden="true"></span>' +
                      esc(time) +
                      '</span>'
                    : '') +
                  '<span class="fk-smart-card__meta-item">' +
                  esc(mediumLabel(a.interaction_medium)) +
                  '</span>' +
                '</div>' +
                '<div class="fk-smart-card__who">' +
                esc(personDisplayName(a.responsible_user_id)) +
                '</div>' +
                (c && c.address
                  ? '<div class="fk-smart-card__loc"><span class="fk-mini-ico fk-mini-ico--pin" aria-hidden="true"></span>' +
                    esc(c.address) +
                    '</div>'
                  : '') +
              '</button>' +
              '<div class="fk-smart-card__foot">' +
                (c && c.lat != null && c.lng != null
                  ? '<a class="fk-card-action" href="https://www.google.com/maps/dir/?api=1&destination=' +
                    encodeURIComponent(c.lat + ',' + c.lng) +
                    '" target="_blank" rel="noopener"><span class="fk-mini-ico fk-mini-ico--pin" aria-hidden="true"></span>Ruta</a>'
                  : '') +
                (c && c.phone
                  ? '<a class="fk-card-action" href="tel:' +
                    esc(c.phone) +
                    '"><span class="fk-mini-ico fk-mini-ico--phone" aria-hidden="true"></span>Llamar</a>'
                  : '') +
                '<button type="button" class="fk-card-action fk-card-action--done" data-fk-mark-done="' +
                esc(a.id) +
                '">Realizada</button>' +
                '<div class="fk-card-more">' +
                  '<button type="button" class="fk-card-more__btn" data-fk-card-menu="' +
                  esc(a.id) +
                  '" aria-label="Más acciones" aria-expanded="false">⋮</button>' +
                  '<div class="fk-card-more__menu" hidden>' +
                    '<button type="button" data-fk-open-activity="' +
                    esc(a.id) +
                    '">Editar</button>' +
                    '<button type="button" data-fk-drawer="' +
                    esc(a.id) +
                    '">Ver detalle</button>' +
                    (a.customer_id
                      ? '<button type="button" data-fk-edit-customer="' +
                        esc(a.customer_id) +
                        '">Ficha cliente</button>'
                      : '') +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</article>'
          );
        })
        .join('') +
      (pageInfo.pages > 1 ? pagerHtml('agenda', pageInfo) : '');
  }

  function renderActKanban(list) {
    var box = $('fkActKanban');
    if (!box) return;
    var cols = [
      { key: 'todo', label: 'Por hacer' },
      { key: 'in_progress', label: 'En proceso' },
      { key: 'done', label: 'Realizada' }
    ];
    box.innerHTML = cols
      .map(function (col) {
        var items = (list || []).filter(function (a) {
          if (col.key === 'todo') return activityMatchesTraffic(a, 'todo');
          if (col.key === 'in_progress') return activityMatchesTraffic(a, 'in_progress');
          return a.traffic_status === 'done';
        });
        return (
          '<div class="fk-kanban__col">' +
            '<h3>' +
            esc(col.label) +
            ' <span>' +
            items.length +
            '</span></h3>' +
            '<div class="fk-kanban__body">' +
            (items.length
              ? items
                  .slice(0, 20)
                  .map(function (a) {
                    var cat = categoryMeta(a.category_id);
                    return (
                      '<button type="button" class="fk-kanban__card" data-fk-drawer="' +
                      esc(a.id) +
                      '">' +
                        '<strong>' +
                        esc(a.title || 'Actividad') +
                        '</strong>' +
                        '<span>' +
                        esc(customerName(a.customer_id)) +
                        '</span>' +
                        '<span>' +
                        esc(cat ? cat.name : '') +
                        ' · ' +
                        formatActDate(a.activity_date) +
                        '</span>' +
                      '</button>'
                    );
                  })
                  .join('')
              : '<p class="fk-muted">Vacío</p>') +
            '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function openActivityDrawer(id) {
    var a = (state.activities || []).find(function (x) {
      return x.id === id;
    });
    var drawer = $('fkDrawer');
    var body = $('fkDrawerBody');
    var actions = $('fkDrawerActions');
    var title = $('fkDrawerTitle');
    if (!a || !drawer || !body) return;
    state.drawerActivityId = id;
    var cat = categoryMeta(a.category_id);
    if (title) title.textContent = a.title || (cat ? cat.name : 'Actividad');
    body.innerHTML =
      '<p class="fk-drawer__cat">' +
      esc(cat ? cat.name : 'Sin categoría') +
      '</p>' +
      '<p><strong>Cliente:</strong> ' +
      esc(customerName(a.customer_id)) +
      '</p>' +
      '<p><strong>Fecha:</strong> ' +
      formatActDate(a.activity_date) +
      (a.activity_time ? ' · ' + esc(String(a.activity_time).slice(0, 5)) : '') +
      '</p>' +
      '<p><strong>Medio:</strong> ' +
      esc(mediumLabel(a.interaction_medium)) +
      '</p>' +
      '<p><strong>Responsable:</strong> ' +
      esc(personDisplayName(a.responsible_user_id)) +
      '</p>' +
      '<p><strong>Estado:</strong> ' +
      esc(isOverdue(a) ? 'Vencida' : trafficLabel(a.traffic_status)) +
      '</p>' +
      '<p class="fk-drawer__notes">' +
      esc(a.comments || '') +
      '</p>';
    if (actions) {
      actions.innerHTML =
        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-activity="' +
        esc(a.id) +
        '">Editar completa</button>' +
        (a.customer_id
          ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-edit-customer="' +
            esc(a.customer_id) +
            '">Ficha cliente</button>'
          : '') +
        '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fk-mark-done="' +
        esc(a.id) +
        '">Marcar realizada</button>';
    }
    drawer.hidden = false;
  }

  function closeActivityDrawer() {
    var drawer = $('fkDrawer');
    if (drawer) drawer.hidden = true;
    state.drawerActivityId = null;
  }

  function openHowModal(activityId) {
    var modal = $('fkHowModal');
    if ($('fkHowActivityId')) $('fkHowActivityId').value = activityId || '';
    if ($('fkHowResult')) $('fkHowResult').value = '';
    if (modal) modal.hidden = false;
  }

  function closeHowModal() {
    var modal = $('fkHowModal');
    if (modal) modal.hidden = true;
  }

  function formatOpsDateLong(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return formatActDate(iso);
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return formatActDate(iso);
    return d.toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function renderOpsDateLabel() {
    var el = $('fkOpsDateLabel');
    var bar = $('fkOpsDayBar');
    if (!state.opsDate) state.opsDate = todayIso();
    if (el) el.textContent = formatOpsDateLong(state.opsDate);
    if (bar) {
      bar.hidden = !opsDayBarVisible();
      bar.classList.toggle('is-today', activityDateKey(state.opsDate) === todayIso());
    }
    var dayLabel = $('fkOpsDayLabel');
    if (dayLabel) {
      var isSeller = roleInActiveOrg() === 'seller';
      dayLabel.textContent = isSeller
        ? 'Mi agenda'
        : state.agendaScope === 'team'
          ? 'Agenda del equipo'
          : 'Mi agenda';
    }
  }

  function shiftOpsDate(delta) {
    if (!state.opsDate) state.opsDate = todayIso();
    var p = activityDateKey(state.opsDate).split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + delta);
    state.opsDate = isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
    syncOpsAndCalendarDates({ from: 'ops' });
    refreshOpsAgenda();
  }

  function goOpsDateToday() {
    state.opsDate = todayIso();
    syncOpsAndCalendarDates({ from: 'ops' });
    refreshOpsAgenda();
  }

  function renderHome() {
    var greet = $('fkHomeGreet');
    var dateEl = $('fkHomeDate');
    var hour = new Date().getHours();
    var hello = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
    var name =
      (state.user &&
        ((state.user.user_metadata && (state.user.user_metadata.full_name || state.user.user_metadata.name)) ||
          state.user.email)) ||
      '';
    if (greet) greet.textContent = name ? hello + ', ' + String(name).split('@')[0] : hello;
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
    renderHomeToday();
    renderSmartPending();
    renderLiveFeed();
  }

  function homeActRowHtml(a, opts) {
    opts = opts || {};
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '—';
    var when = opts.showDate ? formatActDate(a.activity_date) + (time !== '—' ? ' · ' + time : '') : time;
    return (
      '<button type="button" class="fk-home-row" data-fk-drawer="' +
      esc(a.id) +
      '">' +
        '<span class="fk-home-row__time">' +
        esc(when) +
        '</span>' +
        '<span class="fk-home-row__main">' +
          '<strong>' +
          esc(customerName(a.customer_id) || 'Sin cliente') +
          '</strong>' +
          '<span>' +
          esc(a.title || ((categoryMeta(a.category_id) && categoryMeta(a.category_id).name) || 'Actividad')) +
          '</span>' +
        '</span>' +
      '</button>'
    );
  }

  function renderHomeToday() {
    var box = $('fkHomeTodayList');
    if (!box) return;
    var today = todayIso();
    var list = visibleActivities()
      .filter(function (a) {
        return a.activity_date === today;
      })
      .sort(function (a, b) {
        return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
      });
    if (!list.length) {
      var upcoming = visibleActivities()
        .filter(function (a) {
          return a.activity_date && a.activity_date > today && a.traffic_status !== 'done';
        })
        .sort(function (a, b) {
          var d = String(a.activity_date).localeCompare(String(b.activity_date));
          if (d) return d;
          return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
        })
        .slice(0, 5);
      if (!upcoming.length) {
        box.innerHTML =
          '<p class="fk-muted">Sin actividades para hoy.</p>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-panel-jump="actividades">Programar actividad</button>';
        return;
      }
      box.innerHTML =
        '<p class="fk-home-next__label">Sin actividades para hoy. Próximos compromisos:</p>' +
        upcoming.map(function (a) {
          return homeActRowHtml(a, { showDate: true });
        }).join('');
      return;
    }
    box.innerHTML = list.slice(0, 6).map(function (a) {
      return homeActRowHtml(a);
    }).join('');
  }

  function renderSmartPending() {
    var box = $('fkHomeSmart');
    var intel = $('fkIntelSmart');
    var days = state.cfgDaysWithoutVisit || 30;
    var items = [];
    var today = todayIso();
    var acts = visibleActivities();
    var overdue = acts.filter(isOverdue);
    if (overdue.length) {
      items.push({
        text: overdue.length + ' actividad' + (overdue.length === 1 ? '' : 'es') + ' vencida' + (overdue.length === 1 ? '' : 's'),
        action: 'overdue',
        label: 'Reprogramar'
      });
    }
    var quotes = acts.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && cat.code === 'quote' && a.traffic_status !== 'done';
    });
    if (quotes.length) {
      items.push({
        text: quotes.length + ' cotización' + (quotes.length === 1 ? '' : 'es') + ' sin cerrar',
        action: 'quote',
        label: 'Contactar'
      });
    }
    var stale = [];
    visibleCustomers().forEach(function (c) {
      var last = null;
      acts.forEach(function (a) {
        if (a.customer_id !== c.id || !a.activity_date) return;
        if (!last || a.activity_date > last) last = a.activity_date;
      });
      if (!last) {
        stale.push(c);
        return;
      }
      var p = last.split('-');
      var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      var diff = Math.floor((Date.now() - d.getTime()) / 86400000);
      if (diff >= days) stale.push(c);
    });
    if (stale.length) {
      items.push({
        text: stale.length + ' cliente' + (stale.length === 1 ? '' : 's') + ' con más de ' + days + ' días sin visita',
        action: 'stale',
        label: 'Programar visita'
      });
    }
    var todayCollect = acts.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && cat.code === 'collection' && a.activity_date === today;
    });
    if (todayCollect.length) {
      items.push({
        text: todayCollect.length + ' compromiso' + (todayCollect.length === 1 ? '' : 's') + ' de cobranza para hoy',
        action: 'collect',
        label: 'Revisar'
      });
    }
    var html = items.length
      ? items
          .map(function (it) {
            return (
              '<div class="fk-smart-item">' +
                '<span>' +
                esc(it.text) +
                '</span>' +
                '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-smart="' +
                esc(it.action) +
                '">' +
                esc(it.label) +
                '</button>' +
              '</div>'
            );
          })
          .join('')
      : '<p class="fk-muted">Sin alertas por ahora. Buen ritmo.</p>';
    if (box) box.innerHTML = html;
    if (intel) intel.innerHTML = html;
  }

  function renderLiveFeed() {
    var home = $('fkHomeLive');
    var feed = $('fkLiveFeed');
    var done = visibleActivities()
      .filter(function (a) {
        return a.traffic_status === 'done';
      })
      .slice()
      .sort(function (a, b) {
        return String(b.activity_date || '').localeCompare(String(a.activity_date || ''));
      })
      .slice(0, 8);
    var html = done.length
      ? done
          .map(function (a) {
            return (
              '<article class="fk-live-item">' +
                '<div class="fk-live-item__who">' +
                esc(personDisplayName(a.responsible_user_id)) +
                ' · ' +
                formatActDate(a.activity_date) +
                '</div>' +
                '<div class="fk-live-item__text">' +
                esc(a.title || a.comments || 'Actividad realizada') +
                ' · ' +
                esc(customerName(a.customer_id)) +
                '</div>' +
                '<div class="fk-live-item__react">Reaccionar · Comentar</div>' +
              '</article>'
            );
          })
          .join('')
      : '<p class="fk-muted">Cuando el equipo marque actividades como hechas, verás el Live aquí.</p>';
    if (home) home.innerHTML = html;
    if (feed) feed.innerHTML = html;
  }

  function fillEditSelects() {
    var cust = $('fkEditCustomer');
    var cat = $('fkEditCategory');
    var assignee = $('fkEditAssignee');
    var customers = visibleCustomers();
    if (cust) {
      cust.innerHTML = '<option value="">— Sin ficha —</option>' + customers.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
      }).join('');
    }
    if (cat) {
      cat.innerHTML = state.categories.map(function (c) {
        return '<option value="' + esc(c.id) + '" data-code="' + esc(c.code) + '">' + esc(c.name) + '</option>';
      }).join('');
    }
    if (assignee) {
      assignee.innerHTML = '<option value="">Yo</option>' + state.members.map(function (m) {
        if (state.user && m.user_id === state.user.id) return '';
        return '<option value="' + esc(m.user_id) + '">' + esc(m.invited_email || m.user_id) + ' (' + esc(roleLabel(m.role)) + ')</option>';
      }).join('');
    }
  }

  function setEditSemaforo(value) {
    var v = value || 'todo';
    if (v !== 'todo' && v !== 'in_progress' && v !== 'done') v = 'todo';
    if ($('fkEditTraffic')) $('fkEditTraffic').value = v;
    document.querySelectorAll('[data-fk-edit-semaforo]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-edit-semaforo') === v;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function closeActivityEditor() {
    state.editingActivityId = null;
    var modal = $('fkActEditModal');
    if (modal) modal.hidden = true;
  }

  function openActivityEditor(activityId) {
    var a = (state.activities || []).find(function (x) { return x.id === activityId; });
    if (!a) {
      showMsg($('fkAppMsg'), 'warn', 'No encontré esa actividad.');
      return;
    }
    fillEditSelects();
    state.editingActivityId = a.id;
    if ($('fkEditCustomer')) $('fkEditCustomer').value = a.customer_id || '';
    if ($('fkEditCategory')) $('fkEditCategory').value = a.category_id || '';
    if ($('fkEditMedium')) $('fkEditMedium').value = a.interaction_medium || 'other';
    if ($('fkEditAssignee')) $('fkEditAssignee').value = a.responsible_user_id || '';
    if ($('fkEditDate')) $('fkEditDate').value = a.activity_date || todayIso();
    if ($('fkEditTime')) {
      $('fkEditTime').value = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    }
    if ($('fkEditTitle')) $('fkEditTitle').value = a.title || '';
    if ($('fkEditComments')) $('fkEditComments').value = a.comments || '';
    setEditSemaforo(a.traffic_status || 'todo');
    var modal = $('fkActEditModal');
    if (modal) modal.hidden = false;
    setTimeout(function () {
      var t = $('fkEditTitle');
      if (t) t.focus();
    }, 40);
  }

  function renderStats() {
    var orgs = $('fkStatOrgs');
    var members = $('fkStatMembers');
    var customers = $('fkStatCustomers');
    var custCount = visibleCustomers().length;
    var acts = visibleActivities();
    var isSeller = roleInActiveOrg() === 'seller';
    if (orgs) orgs.textContent = isSeller ? '—' : String(state.orgs.length);
    if (members) members.textContent = isSeller ? '—' : (state.orgId ? String(state.members.length) : '—');
    if (customers) customers.textContent = state.orgId && state.paso2Ok ? String(custCount) : '—';
    document.querySelectorAll('[data-fk-admin-stat]').forEach(function (el) {
      el.hidden = isSeller;
      el.classList.toggle('is-seller-hide', isSeller);
    });
    var statsWrap = $('fkStats');
    if (statsWrap) statsWrap.classList.toggle('fk-stats--seller', isSeller);

    var c = trafficBucketCounts(acts);
    var ready = state.paso3Ok && state.orgId;
    var stTodo = $('fkStatTodo');
    var stProgress = $('fkStatProgress');
    var stDone = $('fkStatDone');
    var stOverdue = $('fkStatOverdue');
    if (stTodo) stTodo.textContent = ready ? String(c.todo) : '—';
    if (stProgress) stProgress.textContent = ready ? String(c.progress) : '—';
    if (stDone) stDone.textContent = ready ? String(c.done) : '—';
    if (stOverdue) stOverdue.textContent = ready ? String(c.overdue) : '—';
    /* El semáforo de Actividades lo actualiza renderActivities (con filtro de día). */
    renderDashCategories();
    renderHome();
  }

  async function refreshAll() {
    var d = data();
    var appMsg = $('fkAppMsg');
    hideMsg(appMsg);
    if (!d || !state.client) return;

    try {
      state.paso1Ok = await d.tablesReady(state.client);
    } catch (e) {
      state.paso1Ok = false;
      showMsg(appMsg, 'err', e.message || 'Error Paso 1');
      return;
    }
    if (!state.paso1Ok) {
      showMsg(appMsg, 'warn', 'Corre en Supabase: supabase-fieldkya-paso1-fundamentos.sql');
      renderOrgList();
      renderMembers();
      renderCustomers();
      renderActivities();
      renderStats();
      return;
    }

    try {
      state.paso2Ok = await d.customersTableReady(state.client);
    } catch (e) {
      state.paso2Ok = false;
    }

    try {
      state.paso3Ok = await d.activitiesTableReady(state.client);
    } catch (e) {
      state.paso3Ok = false;
    }

    state.orgs = await d.listOrganizations(state.client);
    pickOrgId();
    renderOrgSelect();
    renderOrgList();

    state.members = [];
    state.customers = [];
    state.categories = [];
    state.activities = [];

    if (state.orgId) {
      state.members = await d.listMemberships(state.client, state.orgId);
      if (state.paso2Ok) {
        state.customers = await d.listCustomers(state.client, state.orgId);
      } else {
        showMsg(appMsg, 'warn', 'Falta Paso 2 SQL (clientes).');
      }
      if (state.paso3Ok) {
        try {
          state.categories = await d.ensureCategories(state.client, state.orgId);
          state.activities = await d.listActivities(state.client, state.orgId);
        } catch (e) {
          showMsg(appMsg, 'err', e.message || 'Error cargando actividades');
        }
      } else if (state.paso2Ok) {
        showMsg(appMsg, 'warn', 'Paso 1–2 OK. Falta correr supabase-fieldkya-paso3-actividades.sql');
      }
    }

    renderMembers();
    renderCustomers();
    if (state.editingCustomerId) renderCustomerHistory(state.editingCustomerId);
    fillActivitySelects();
    applyRoleUi();
    renderActivityFilterBanner();
    renderClientActResume();
    renderActivities();
    renderStats();
    ensureMap();
    renderCustomerMap();
    var calPane = $('fkActPaneCal');
    if (calPane && !calPane.hidden) renderCalendar();
  }

  async function enterIfAllowed(client) {
    var sessionRes = await client.auth.getSession();
    var session = sessionRes && sessionRes.data && sessionRes.data.session;
    if (!session || !session.user) {
      showGate();
      return false;
    }
    var access = await loadAccess(client, session.user);
    if (!access.ok) {
      await client.auth.signOut();
      showGate();
      return false;
    }
    state.client = client;
    state.user = session.user;
    state.isPlatformAdmin = !!access.platform;
    state.isAdmin = !!access.platform;
    state.memberships = access.memberships || [];
    restorePreview();
    showApp();
    openPanel('inicio');
    await refreshAll();
    if (state.isPlatformAdmin && state.previewRole) {
      ensurePreviewSeller();
      applyPreviewChange({ silent: true });
    }
    return true;
  }

  function todayIso() {
    var today = new Date();
    var y = today.getFullYear();
    var m = String(today.getMonth() + 1).padStart(2, '0');
    var d = String(today.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function narrowSide() {
    return window.matchMedia && window.matchMedia('(max-width: 860px)').matches;
  }

  function bindSideDrawer() {
    var side = $('fkSide');
    var brand = $('fkSideBrand');
    if (!side) return;
    if (brand) {
      brand.addEventListener('click', function (e) {
        if (!narrowSide()) return;
        e.stopPropagation();
        side.classList.toggle('is-open');
      });
    }
    side.addEventListener('click', function (e) {
      if (!narrowSide() || side.classList.contains('is-open')) return;
      if (e.target.closest && e.target.closest('[data-fk-panel], .fk-side__out, .fk-side__brand')) return;
      e.stopPropagation();
      side.classList.add('is-open');
    });
    document.addEventListener('click', function (e) {
      if (!narrowSide() || !side.classList.contains('is-open')) return;
      if (side.contains(e.target)) return;
      side.classList.remove('is-open');
    });
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (narrowSide()) side.classList.remove('is-open');
      });
    });
  }

  function goToNewActivity() {
    openActSheet({
      date: state.calendarSelectedDate || state.opsDate || todayIso()
    });
  }

  function bindUi() {
    bindSideDrawer();
    bindCoordsUi();
    document.querySelectorAll('[data-fk-act-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openActivityTab(btn.getAttribute('data-fk-act-tab'));
      });
    });
    document.querySelectorAll('[data-fk-traffic-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        jumpToTraffic(btn.getAttribute('data-fk-traffic-jump'));
      });
    });
    document.querySelectorAll('[data-fk-traffic-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTrafficFilter(btn.getAttribute('data-fk-traffic-filter'));
      });
    });
    document.querySelectorAll('[data-fk-semaforo]').forEach(function (btn) {
      if (btn._fkBound) return;
      btn._fkBound = true;
      btn.addEventListener('click', function () {
        setSemaforo(btn.getAttribute('data-fk-semaforo'));
      });
    });
    syncTrafficSelectStyle();
    var openActs = $('fkOpenActivitiesBtn');
    if (openActs) {
      openActs.addEventListener('click', function () {
        openPanel('actividades');
        setActView('cards');
      });
    }
    var homeNew = $('fkHomeNewAct');
    if (homeNew) {
      homeNew.addEventListener('click', function () {
        goToNewActivity();
      });
    }
    var opsNew = $('fkOpsNewAct');
    if (opsNew) {
      opsNew.addEventListener('click', function () {
        goToNewActivity();
      });
    }
    var filtersToggle = $('fkActFiltersToggle');
    if (filtersToggle) {
      filtersToggle.addEventListener('click', function () {
        var more = $('fkActFilterMore');
        if (!more) return;
        more.hidden = !more.hidden;
        filtersToggle.setAttribute('aria-expanded', more.hidden ? 'false' : 'true');
        filtersToggle.classList.toggle('is-on', !more.hidden);
      });
    }
    var dashToggle = $('fkDashCatsToggle');
    if (dashToggle) {
      dashToggle.addEventListener('click', function () {
        state.showEmptyCats = !state.showEmptyCats;
        renderDashCategories();
      });
    }
    document.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'fkDashCatsShowEmpty') {
        state.showEmptyCats = true;
        renderDashCategories();
      }
    });
    document.querySelectorAll('[data-fk-act-sheet-close]').forEach(function (el) {
      el.addEventListener('click', closeActSheet);
    });
    var bottomNew = $('fkBottomNew');
    if (bottomNew) {
      bottomNew.addEventListener('click', function () {
        goToNewActivity();
      });
    }
    var bottomMore = $('fkBottomMore');
    if (bottomMore) {
      bottomMore.addEventListener('click', function () {
        var sheet = $('fkMoreSheet');
        if (sheet) sheet.hidden = false;
      });
    }
    document.querySelectorAll('[data-fk-more-close]').forEach(function (el) {
      el.addEventListener('click', function () {
        var sheet = $('fkMoreSheet');
        if (sheet) sheet.hidden = true;
      });
    });
    var moreSheet = $('fkMoreSheet');
    if (moreSheet) {
      moreSheet.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fk-panel]');
        if (!btn) return;
        moreSheet.hidden = true;
        openPanel(btn.getAttribute('data-fk-panel'));
      });
    }
    restoreActView();
    document.querySelectorAll('[data-fk-act-view]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-act-view') === state.actView);
    });
    window.addEventListener('resize', function () {
      if (isMobileUi() && (state.actView === 'table' || state.actView === 'kanban')) {
        setActView('cards');
      }
    });
    var backInicio = $('fkBackInicioBtn');
    if (backInicio) {
      backInicio.addEventListener('click', function () {
        openPanel('inicio');
      });
    }
    var agendaNew = $('fkAgendaNewBtn');
    if (agendaNew) {
      agendaNew.addEventListener('click', function () {
        goToNewActivity();
      });
    }
    var calNew = $('fkCalNewBtn');
    if (calNew) {
      calNew.addEventListener('click', function () {
        ensureCalendarState();
        goToNewActivityOnDate(state.calendarSelectedDate || todayIso());
      });
    }
    var calDayAdd = $('fkCalDayAdd');
    if (calDayAdd) {
      calDayAdd.addEventListener('click', function () {
        ensureCalendarState();
        goToNewActivityOnDate(state.calendarSelectedDate || todayIso());
      });
    }
    function shiftCalSelection(days) {
      ensureCalendarState();
      var p = String(state.calendarSelectedDate || todayIso()).split('-');
      var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      d.setDate(d.getDate() + days);
      state.calendarSelectedDate = isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
      state.calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      syncOpsAndCalendarDates({ from: 'cal' });
      renderCalendar();
      renderOpsDateLabel();
    }
    var calPrev = $('fkCalPrev');
    if (calPrev) {
      calPrev.addEventListener('click', function () {
        ensureCalendarState();
        if (state.calMode === 'day') shiftCalSelection(-1);
        else if (state.calMode === 'week') shiftCalSelection(-7);
        else {
          state.calendarMonth = new Date(
            state.calendarMonth.getFullYear(),
            state.calendarMonth.getMonth() - 1,
            1
          );
          var anchor = state.calendarSelectedDate || todayIso();
          var ap = anchor.split('-');
          state.calendarSelectedDate = isoFromParts(
            state.calendarMonth.getFullYear(),
            state.calendarMonth.getMonth() + 1,
            Math.min(Number(ap[2]) || 1, 28)
          );
          syncOpsAndCalendarDates({ from: 'cal' });
          renderCalendar();
          renderOpsDateLabel();
        }
      });
    }
    var calNext = $('fkCalNext');
    if (calNext) {
      calNext.addEventListener('click', function () {
        ensureCalendarState();
        if (state.calMode === 'day') shiftCalSelection(1);
        else if (state.calMode === 'week') shiftCalSelection(7);
        else {
          state.calendarMonth = new Date(
            state.calendarMonth.getFullYear(),
            state.calendarMonth.getMonth() + 1,
            1
          );
          var anchorN = state.calendarSelectedDate || todayIso();
          var an = anchorN.split('-');
          state.calendarSelectedDate = isoFromParts(
            state.calendarMonth.getFullYear(),
            state.calendarMonth.getMonth() + 1,
            Math.min(Number(an[2]) || 1, 28)
          );
          syncOpsAndCalendarDates({ from: 'cal' });
          renderCalendar();
          renderOpsDateLabel();
        }
      });
    }
    var calToday = $('fkCalToday');
    if (calToday) {
      calToday.addEventListener('click', function () {
        var now = new Date();
        state.calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        state.calendarSelectedDate = todayIso();
        syncOpsAndCalendarDates({ from: 'cal' });
        renderCalendar();
        renderOpsDateLabel();
      });
    }
    document.querySelectorAll('[data-fk-cal-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.calMode = btn.getAttribute('data-fk-cal-mode') || 'month';
        syncOpsAndCalendarDates({ from: 'cal' });
        renderCalendar();
        renderOpsDateLabel();
      });
    });
    var calGrid = $('fkCalGrid');
    if (calGrid) {
      calGrid.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-fk-cal-chip]');
        if (chip) {
          e.preventDefault();
          e.stopPropagation();
          openActivityDrawer(chip.getAttribute('data-fk-cal-chip'));
          return;
        }
        var addBtn = e.target.closest('[data-fk-cal-add]');
        if (addBtn) {
          e.preventDefault();
          e.stopPropagation();
          goToNewActivityOnDate(addBtn.getAttribute('data-fk-cal-add'));
          return;
        }
        var more = e.target.closest('[data-fk-cal-day-open]');
        if (more) {
          e.preventDefault();
          e.stopPropagation();
          state.calendarSelectedDate = more.getAttribute('data-fk-cal-day-open');
          syncOpsAndCalendarDates({ from: 'cal' });
          state.calMode = 'day';
          renderCalendar();
          renderOpsDateLabel();
          return;
        }
        var dayBtn = e.target.closest('[data-fk-cal-day]');
        if (!dayBtn) return;
        state.calendarSelectedDate = dayBtn.getAttribute('data-fk-cal-day');
        syncOpsAndCalendarDates({ from: 'cal' });
        state.calDayPage = 1;
        renderCalendar();
        renderOpsDateLabel();
      });
      calGrid.addEventListener('dragstart', function (e) {
        var chip = e.target.closest('[data-fk-cal-chip]');
        if (!chip || !e.dataTransfer) return;
        e.dataTransfer.setData('text/plain', chip.getAttribute('data-fk-cal-chip') || '');
        e.dataTransfer.effectAllowed = 'move';
        chip.classList.add('is-dragging');
      });
      calGrid.addEventListener('dragend', function (e) {
        var chip = e.target.closest('[data-fk-cal-chip]');
        if (chip) chip.classList.remove('is-dragging');
        calGrid.querySelectorAll('.is-dragover').forEach(function (el) {
          el.classList.remove('is-dragover');
        });
      });
      calGrid.addEventListener('dragover', function (e) {
        var cell = e.target.closest('[data-drop-date]');
        if (!cell) return;
        e.preventDefault();
        cell.classList.add('is-dragover');
      });
      calGrid.addEventListener('dragleave', function (e) {
        var cell = e.target.closest('[data-drop-date]');
        if (cell) cell.classList.remove('is-dragover');
      });
      calGrid.addEventListener('drop', async function (e) {
        var cell = e.target.closest('[data-drop-date]');
        if (!cell || !e.dataTransfer) return;
        e.preventDefault();
        cell.classList.remove('is-dragover');
        var id = e.dataTransfer.getData('text/plain');
        var newDate = cell.getAttribute('data-drop-date');
        var d = data();
        if (!id || !newDate || !d || !state.client) return;
        try {
          await d.updateActivity(state.client, id, { activity_date: newDate });
          showMsg($('fkAppMsg'), 'ok', 'Actividad reprogramada.');
          await refreshAll();
          openActivityTab('cal');
        } catch (err) {
          showMsg($('fkAppMsg'), 'err', err.message || 'No se pudo reprogramar');
        }
      });
    }
    document.querySelectorAll('[data-fk-cal-traffic]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTrafficFilter(btn.getAttribute('data-fk-cal-traffic') || 'all');
      });
    });
    var calDayList = $('fkCalDayList');
    if (calDayList) {
      calDayList.addEventListener('click', function (e) {
        var pageBtn = e.target.closest('[data-fk-page]');
        if (pageBtn && !pageBtn.disabled) {
          e.preventDefault();
          setListPage(pageBtn.getAttribute('data-fk-page'), pageBtn.getAttribute('data-fk-page-to'));
          return;
        }
        var open = e.target.closest('[data-fk-open-activity]');
        if (open) {
          openActivityEditor(open.getAttribute('data-fk-open-activity'));
        }
      });
      calDayList.addEventListener('change', async function (e) {
        var sel = e.target.closest('[data-fk-day-traffic]');
        if (!sel) return;
        var id = sel.getAttribute('data-fk-day-traffic');
        var status = sel.value;
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client) return;
        try {
          await d.updateActivityTraffic(state.client, id, status);
          showMsg(appMsg, 'ok', 'Semáforo actualizado.');
          await refreshAll();
          openActivityTab('cal');
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo actualizar');
        }
      });
    }
    var clearFilter = $('fkActivityFilterClear');
    if (clearFilter) {
      clearFilter.addEventListener('click', function () {
        clearActivityFilter();
        var appMsg = $('fkAppMsg');
        hideMsg(appMsg);
      });
    }
    var actFilterCustomer = $('fkActFilterCustomer');
    if (actFilterCustomer) {
      actFilterCustomer.addEventListener('change', function () {
        setActivityCustomerFilter(actFilterCustomer.value || null, { message: true });
      });
    }
    var actFilterCategory = $('fkActFilterCategory');
    if (actFilterCategory) {
      actFilterCategory.addEventListener('change', function () {
        setCategoryFilter(actFilterCategory.value || null, { message: true });
      });
    }
    var actFilterOwner = $('fkActFilterOwner');
    if (actFilterOwner) {
      actFilterOwner.addEventListener('change', function () {
        state.ownerFilterId = actFilterOwner.value || null;
        syncActivityFilters({ message: true });
      });
    }
    var actSearch = $('fkActSearch');
    if (actSearch) {
      actSearch.addEventListener('input', function () {
        state.activitySearch = actSearch.value || '';
        state.agendaPage = 1;
        refreshActiveOpsView();
        renderActivityFilterBanner();
      });
    }
    document.querySelectorAll('[data-fk-act-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActView(btn.getAttribute('data-fk-act-view'));
      });
    });
    document.querySelectorAll('[data-fk-scope]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.agendaScope = btn.getAttribute('data-fk-scope') || 'mine';
        document.querySelectorAll('[data-fk-scope]').forEach(function (b) {
          b.classList.toggle('is-on', b === btn);
        });
        refreshActiveOpsView();
        renderStats();
      });
    });
    var opsPrev = $('fkOpsDatePrev');
    var opsNext = $('fkOpsDateNext');
    var opsToday = $('fkOpsDateToday');
    if (opsPrev) {
      opsPrev.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        shiftOpsDate(-1);
      });
    }
    if (opsNext) {
      opsNext.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        shiftOpsDate(1);
      });
    }
    if (opsToday) {
      opsToday.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        goOpsDateToday();
      });
    }
    document.addEventListener('click', function (e) {
      var menuBtn = e.target.closest('[data-fk-card-menu]');
      if (menuBtn) {
        e.preventDefault();
        e.stopPropagation();
        var wrap = menuBtn.closest('.fk-card-more');
        var menu = wrap && wrap.querySelector('.fk-card-more__menu');
        document.querySelectorAll('.fk-card-more__menu').forEach(function (m) {
          if (m !== menu) m.hidden = true;
        });
        if (menu) {
          menu.hidden = !menu.hidden;
          menuBtn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
        }
        return;
      }
      if (!e.target.closest('.fk-card-more')) {
        document.querySelectorAll('.fk-card-more__menu').forEach(function (m) {
          m.hidden = true;
        });
      }
    });
    document.querySelectorAll('[data-fk-panel-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = btn.getAttribute('data-fk-panel-jump');
        var view = btn.getAttribute('data-fk-act-view-jump');
        openPanel(panel);
        if (panel === 'actividades' && view) setActView(view);
        if (panel === 'live') renderLiveFeed();
        if (panel === 'inteligencia') renderSmartPending();
      });
    });
    var dashCats = $('fkDashCats');
    if (dashCats) {
      dashCats.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fk-dash-cat]');
        if (!btn) return;
        openCategoryActivities(btn.getAttribute('data-fk-dash-cat'));
      });
    }
    document.addEventListener('click', function (e) {
      var jump = e.target.closest('[data-fk-panel-jump]');
      if (jump && !jump._fkBound) {
        /* handled above for static nodes; dynamic ok via this */
      }
      var drawerBtn = e.target.closest('[data-fk-drawer]');
      if (drawerBtn) {
        e.preventDefault();
        openActivityDrawer(drawerBtn.getAttribute('data-fk-drawer'));
        return;
      }
      if (e.target.closest('[data-fk-drawer-close]')) {
        closeActivityDrawer();
        return;
      }
      var markDone = e.target.closest('[data-fk-mark-done]');
      if (markDone) {
        e.preventDefault();
        e.stopPropagation();
        (async function () {
          var id = markDone.getAttribute('data-fk-mark-done');
          var d = data();
          if (!d || !state.client || !id) return;
          try {
            await d.updateActivityTraffic(state.client, id, 'done');
            await refreshAll();
            openHowModal(id);
            closeActivityDrawer();
          } catch (err) {
            showMsg($('fkAppMsg'), 'err', err.message || 'No se pudo marcar');
          }
        })();
        return;
      }
      var smart = e.target.closest('[data-fk-smart]');
      if (smart) {
        var action = smart.getAttribute('data-fk-smart');
        openPanel('actividades');
        if (action === 'overdue') setTrafficFilter('overdue', { openAgenda: true });
        else if (action === 'quote') {
          var quoteCat = (state.categories || []).find(function (c) {
            return c.code === 'quote';
          });
          if (quoteCat) setCategoryFilter(quoteCat.id, { message: true });
          setActView('cards');
        } else setActView('cards');
      }
      var custBtn = e.target.closest('#fkDrawerActions [data-fk-edit-customer]');
      if (custBtn) {
        closeActivityDrawer();
        openCustomerEditor(custBtn.getAttribute('data-fk-edit-customer'));
      }
      var editBtn = e.target.closest('#fkDrawerActions [data-fk-open-activity]');
      if (editBtn) {
        closeActivityDrawer();
        openActivityEditor(editBtn.getAttribute('data-fk-open-activity'));
      }
    });
    var howForm = $('fkHowForm');
    if (howForm) {
      howForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var id = $('fkHowActivityId') && $('fkHowActivityId').value;
        var result = $('fkHowResult') && $('fkHowResult').value;
        var d = data();
        var follow =
          howForm.querySelector('input[name="fkHowFollow"]:checked') &&
          howForm.querySelector('input[name="fkHowFollow"]:checked').value === 'yes';
        if (d && state.client && id && result) {
          try {
            var a = (state.activities || []).find(function (x) {
              return x.id === id;
            });
            var note = (a && a.comments ? a.comments + '\n\n' : '') + 'Resultado: ' + result;
            if (d.updateActivity) {
              await d.updateActivity(state.client, id, { comments: note, traffic_status: 'done' });
            }
            showMsg($('fkAppMsg'), 'ok', 'Resultado guardado en la línea de tiempo.');
            closeHowModal();
            await refreshAll();
            if (follow) {
              goToNewActivity();
              if (a && a.customer_id && $('fkActCustomer')) $('fkActCustomer').value = a.customer_id;
              if ($('fkActComments')) {
                $('fkActComments').value = 'Seguimiento: ' + result;
              }
            }
          } catch (err) {
            showMsg($('fkAppMsg'), 'err', err.message || 'No se pudo guardar');
          }
        } else {
          closeHowModal();
        }
      });
    }
    document.querySelectorAll('[data-fk-how-close]').forEach(function (el) {
      el.addEventListener('click', closeHowModal);
    });
    var cfgSave = $('fkCfgSave');
    if (cfgSave) {
      cfgSave.addEventListener('click', function () {
        state.cfgDaysWithoutVisit = Number(($('fkCfgDays') && $('fkCfgDays').value) || 30);
        state.cfgQuoteFollowDays = Number(($('fkCfgQuote') && $('fkCfgQuote').value) || 7);
        try {
          localStorage.setItem(
            'np-fieldkya-cfg',
            JSON.stringify({
              days: state.cfgDaysWithoutVisit,
              quote: state.cfgQuoteFollowDays
            })
          );
        } catch (e) { /* ignore */ }
        showMsg($('fkAppMsg'), 'ok', 'Preferencias guardadas.');
        renderSmartPending();
      });
    }
    try {
      var cfg = JSON.parse(localStorage.getItem('np-fieldkya-cfg') || '{}');
      if (cfg.days) state.cfgDaysWithoutVisit = cfg.days;
      if (cfg.quote) state.cfgQuoteFollowDays = cfg.quote;
      if ($('fkCfgDays')) $('fkCfgDays').value = state.cfgDaysWithoutVisit;
      if ($('fkCfgQuote')) $('fkCfgQuote').value = state.cfgQuoteFollowDays;
    } catch (e) { /* ignore */ }
    if (!state.opsDate) state.opsDate = todayIso();
    renderOpsDateLabel();
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openPanel(btn.getAttribute('data-fk-panel'));
      });
    });

    var orgSelect = $('fkOrgSelect');
    if (orgSelect) {
      orgSelect.addEventListener('change', async function () {
        state.orgId = orgSelect.value || null;
        try { localStorage.setItem(ORG_KEY, state.orgId || ''); } catch (e) { /* ignore */ }
        await refreshAll();
        if (state.isPlatformAdmin && state.previewRole === 'seller') {
          state.previewSellerId = '';
          ensurePreviewSeller();
          applyPreviewChange({ silent: true });
        }
      });
    }

    var previewRole = $('fkPreviewRole');
    if (previewRole) {
      previewRole.addEventListener('change', function () {
        state.previewRole = previewRole.value || '';
        if (state.previewRole !== 'seller') {
          state.previewSellerId = '';
        } else {
          state.previewSellerId = '';
          ensurePreviewSeller();
        }
        applyPreviewChange();
        openPanel(currentPanelName() === 'empresas' && state.previewRole ? 'inicio' : currentPanelName());
      });
    }
    var previewSeller = $('fkPreviewSeller');
    if (previewSeller) {
      previewSeller.addEventListener('change', function () {
        state.previewSellerId = previewSeller.value || '';
        if (!state.previewSellerId) ensurePreviewSeller();
        applyPreviewChange();
      });
    }

    var actCat = $('fkActCategory');
    if (actCat) actCat.addEventListener('change', toggleSaleFields);

    var dateInput = $('fkActDate');
    if (dateInput && !dateInput.value) dateInput.value = todayIso();

    var customerList = $('fkCustomerList');
    if (customerList) {
      customerList.addEventListener('click', function (e) {
        var editBtn = e.target.closest('[data-fk-edit-customer]');
        if (editBtn) {
          e.preventDefault();
          openCustomerEditor(editBtn.getAttribute('data-fk-edit-customer'));
          return;
        }
        var histBtn = e.target.closest('[data-fk-customer-history]');
        if (histBtn) {
          e.preventDefault();
          openCustomerEditor(histBtn.getAttribute('data-fk-customer-history'));
          var hist = $('fkCustHistory');
          if (hist && hist.scrollIntoView) {
            setTimeout(function () {
              hist.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 40);
          }
          return;
        }
        var actsBtn = e.target.closest('[data-fk-open-customer-acts]');
        if (actsBtn) {
          e.preventDefault();
          openCustomerActivities(actsBtn.getAttribute('data-fk-open-customer-acts'));
        }
      });
    }

    function bindOpenActivityClicks(el) {
      if (!el) return;
      el.addEventListener('click', function (e) {
        var open = e.target.closest('[data-fk-open-activity]');
        if (!open) return;
        e.preventDefault();
        openActivityEditor(open.getAttribute('data-fk-open-activity'));
      });
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var open = e.target.closest('[data-fk-open-activity]');
        if (!open) return;
        e.preventDefault();
        openActivityEditor(open.getAttribute('data-fk-open-activity'));
      });
    }
    bindOpenActivityClicks($('fkCustHistoryList'));
    bindOpenActivityClicks($('fkCustHistorySummary'));
    bindOpenActivityClicks($('fkClientActResume'));
    var custHistoryAgenda = $('fkCustHistoryAgenda');
    if (custHistoryAgenda) {
      custHistoryAgenda.addEventListener('click', function () {
        var id = custHistoryAgenda.getAttribute('data-customer-id') || state.editingCustomerId;
        if (id) openCustomerActivities(id);
      });
    }
    var custPaneActsBtn = $('fkCustPaneActsBtn');
    if (custPaneActsBtn) {
      custPaneActsBtn.addEventListener('click', function () {
        if (state.editingCustomerId) openCustomerActivities(state.editingCustomerId);
      });
    }
    document.querySelectorAll('[data-fk-cust-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCustTab(btn.getAttribute('data-fk-cust-tab') || 'info');
      });
    });
    var mapSaveHint = $('fkCustMapSaveHint');
    if (mapSaveHint) {
      mapSaveHint.addEventListener('click', function () {
        setCustTab('info');
        if ($('fkCustSubmitBtn')) $('fkCustSubmitBtn').focus();
      });
    }

    var workspace = $('fkActWorkspace');
    if (workspace) {
      workspace.addEventListener('click', async function (e) {
        var pageBtn = e.target.closest('[data-fk-page]');
        if (pageBtn && !pageBtn.disabled) {
          e.preventDefault();
          e.stopPropagation();
          setListPage(pageBtn.getAttribute('data-fk-page'), pageBtn.getAttribute('data-fk-page-to'));
          return;
        }
        var trafficBtn = e.target.closest('[data-set-traffic]');
        if (trafficBtn) {
          e.preventDefault();
          e.stopPropagation();
          var item = trafficBtn.closest('[data-activity-id]');
          if (!item) return;
          var id = item.getAttribute('data-activity-id');
          var status = trafficBtn.getAttribute('data-set-traffic');
          var d = data();
          var appMsg = $('fkAppMsg');
          if (!d || !state.client) return;
          try {
            await d.updateActivityTraffic(state.client, id, status);
            showMsg(appMsg, 'ok', 'Semáforo actualizado.');
            await refreshAll();
            openActivityTab('list');
            if (status === 'done') openHowModal(id);
          } catch (err) {
            showMsg(appMsg, 'err', err.message || 'No se pudo actualizar');
          }
          return;
        }
        var drawerBtn = e.target.closest('[data-fk-drawer]');
        if (drawerBtn) {
          e.preventDefault();
          openActivityDrawer(drawerBtn.getAttribute('data-fk-drawer'));
        }
      });
    }
    var list = $('fkActivityList');
    if (list) {
      list.addEventListener('click', async function (e) {
        var pageBtn = e.target.closest('[data-fk-page]');
        if (pageBtn && !pageBtn.disabled) {
          e.preventDefault();
          e.stopPropagation();
          setListPage(pageBtn.getAttribute('data-fk-page'), pageBtn.getAttribute('data-fk-page-to'));
          return;
        }
        var trafficBtn = e.target.closest('[data-set-traffic]');
        if (trafficBtn) {
          e.preventDefault();
          e.stopPropagation();
          var item = trafficBtn.closest('[data-activity-id]');
          if (!item) return;
          var id = item.getAttribute('data-activity-id');
          var status = trafficBtn.getAttribute('data-set-traffic');
          var d = data();
          var appMsg = $('fkAppMsg');
          if (!d || !state.client) return;
          try {
            await d.updateActivityTraffic(state.client, id, status);
            showMsg(appMsg, 'ok', 'Semáforo actualizado.');
            await refreshAll();
            openActivityTab('list');
            if (status === 'done') openHowModal(id);
          } catch (err) {
            showMsg(appMsg, 'err', err.message || 'No se pudo actualizar');
          }
          return;
        }
        var openBtn = e.target.closest('[data-fk-open-activity]');
        if (openBtn) {
          e.preventDefault();
          openActivityEditor(openBtn.getAttribute('data-fk-open-activity'));
          return;
        }
        var row = e.target.closest('[data-fk-open-activity]');
        if (row) openActivityEditor(row.getAttribute('data-fk-open-activity'));
      });
      list.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target.closest('[data-fk-open-activity]');
        if (!row) return;
        e.preventDefault();
        openActivityEditor(row.getAttribute('data-fk-open-activity'));
      });
    }

    document.querySelectorAll('[data-fk-edit-close]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeActivityEditor();
      });
    });
    document.querySelectorAll('[data-fk-edit-semaforo]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setEditSemaforo(btn.getAttribute('data-fk-edit-semaforo'));
      });
    });
    var editForm = $('fkActEditForm');
    if (editForm) {
      editForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client || !state.user || !state.editingActivityId) return;
        try {
          var assignee = ($('fkEditAssignee') && $('fkEditAssignee').value) || state.user.id;
          await d.updateActivity(state.client, state.editingActivityId, {
            customer_id: $('fkEditCustomer').value || null,
            category_id: $('fkEditCategory').value,
            traffic_status: ($('fkEditTraffic') && $('fkEditTraffic').value) || 'todo',
            interaction_medium: $('fkEditMedium').value,
            title: $('fkEditTitle').value,
            comments: $('fkEditComments').value,
            activity_date: $('fkEditDate').value,
            activity_time: $('fkEditTime').value || null,
            responsible_user_id: assignee
          });
          closeActivityEditor();
          showMsg(appMsg, 'ok', 'Actividad actualizada.');
          await refreshAll();
          openPanel('actividades');
          openActivityTab('list');
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo guardar');
        }
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var modal = $('fkActEditModal');
      if (modal && !modal.hidden) closeActivityEditor();
    });

    var orgForm = $('fkOrgForm');
    if (orgForm) {
      orgForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client || !state.user) return;
        try {
          var created = await d.createOrganization(state.client, {
            name: $('fkOrgName').value,
            legal_name: $('fkOrgLegal').value,
            country: $('fkOrgCountry').value,
            tax_id_label: $('fkOrgTaxLabel').value,
            seat_limit: $('fkOrgSeats').value
          }, state.user.id);
          await d.createLicense(state.client, created.id, $('fkOrgSeats').value, state.user.id);
          await d.ensureAdminMembership(state.client, created.id, state.user.id);
          if (state.paso3Ok) {
            try { await d.seedDefaultCategories(state.client, created.id); } catch (seedErr) { /* ok */ }
          }
          state.orgId = created.id;
          try { localStorage.setItem(ORG_KEY, state.orgId); } catch (err) { /* ignore */ }
          orgForm.reset();
          $('fkOrgCountry').value = 'México';
          $('fkOrgTaxLabel').value = 'RFC';
          $('fkOrgSeats').value = '5';
          showMsg(appMsg, 'ok', 'Empresa creada. Quedaste como administrador.');
          await refreshAll();
          openPanel('empresas');
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo crear la empresa');
        }
      });
    }

    var memberForm = $('fkMemberForm');
    if (memberForm) {
      memberForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client || !state.orgId) {
          showMsg(appMsg, 'warn', 'Elige una empresa activa primero.');
          return;
        }
        try {
          var email = $('fkMemberEmail').value;
          var role = $('fkMemberRole').value;
          var profile = await d.findProfileByEmail(state.client, email);
          if (!profile || !profile.id) {
            showMsg(appMsg, 'warn', 'No encontré ese correo en profiles de NutriPlant.');
            return;
          }
          await d.addMembership(state.client, state.orgId, profile.id, role, profile.email || email, state.user.id);
          memberForm.reset();
          $('fkMemberRole').value = 'seller';
          showMsg(appMsg, 'ok', 'Integrante agregado.');
          await refreshAll();
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo agregar');
        }
      });
    }

    var custSearch = $('fkCustSearch');
    if (custSearch) {
      custSearch.addEventListener('input', function () {
        state.customerSearch = custSearch.value || '';
        renderCustomers();
      });
    }
    var custClassFilter = $('fkCustFilterClass');
    if (custClassFilter) {
      custClassFilter.addEventListener('change', function () {
        state.customerClassFilter = custClassFilter.value || 'all';
        renderCustomers();
      });
    }
    var custNewBtn = $('fkCustNewBtn');
    if (custNewBtn) {
      custNewBtn.setAttribute('aria-expanded', 'false');
      custNewBtn.addEventListener('click', function () {
        if (isCustomerFormOpen() && !state.editingCustomerId) {
          clearCustomerForm();
          closeCustomerFormPanel();
          return;
        }
        clearCustomerForm();
        openCustomerFormPanel({ focusName: true });
      });
    }
    var custFormClose = $('fkCustFormClose');
    if (custFormClose) {
      custFormClose.addEventListener('click', function () {
        clearCustomerForm();
        closeCustomerFormPanel();
      });
    }
    var custCancel = $('fkCustCancelEdit');
    if (custCancel) {
      custCancel.addEventListener('click', function () {
        clearCustomerForm();
        closeCustomerFormPanel();
      });
    }

    var customerForm = $('fkCustomerForm');
    if (customerForm) {
      customerForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client || !state.user) return;
        if (!state.paso2Ok) {
          showMsg(appMsg, 'warn', 'Corre primero supabase-fieldkya-paso2-clientes.sql');
          return;
        }
        if (!state.orgId) {
          showMsg(appMsg, 'warn', 'Elige una empresa activa.');
          return;
        }
        try {
          var ownerId = state.user.id;
          if (canManageTeam() && $('fkCustOwner') && $('fkCustOwner').value) {
            ownerId = $('fkCustOwner').value;
          } else if (state.editingCustomerId) {
            var existing = (state.customers || []).find(function (x) {
              return x.id === state.editingCustomerId;
            });
            if (existing && existing.owner_user_id) ownerId = existing.owner_user_id;
          }
          var payload = {
            organization_id: state.orgId,
            owner_user_id: ownerId,
            commercial_class: $('fkCustClass').value,
            business_type: $('fkCustType').value,
            name: $('fkCustName').value,
            tax_id: $('fkCustTax').value,
            phone: $('fkCustPhone').value,
            email: $('fkCustEmail').value,
            key_person_name: $('fkCustKeyName').value,
            key_person_role: $('fkCustKeyRole').value,
            address: $('fkCustAddress').value,
            lat: $('fkCustLat').value,
            lng: $('fkCustLng').value,
            seller_notes: $('fkCustNotes').value
          };
          if (state.editingCustomerId) {
            await d.updateCustomer(state.client, state.editingCustomerId, payload);
            showMsg(appMsg, 'ok', 'Ficha actualizada.');
          } else {
            await d.createCustomer(state.client, payload);
            showMsg(appMsg, 'ok', 'Ficha guardada.');
          }
          clearCustomerForm();
          closeCustomerFormPanel();
          await refreshAll();
          openPanel('clientes');
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo guardar el cliente');
        }
      });
    }

    var activityForm = $('fkActivityForm');
    if (activityForm) {
      activityForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client || !state.user) return;
        if (!state.paso3Ok) {
          showMsg(appMsg, 'warn', 'Corre primero supabase-fieldkya-paso3-actividades.sql');
          return;
        }
        if (!state.orgId) {
          showMsg(appMsg, 'warn', 'Elige una empresa activa.');
          return;
        }
        try {
          var assignee = $('fkActAssignee').value || state.user.id;
          var assignedBy = assignee !== state.user.id ? state.user.id : null;
          var catOpt = $('fkActCategory').options[$('fkActCategory').selectedIndex];
          var isSale = catOpt && catOpt.getAttribute('data-code') === 'sale';
          var savedDate = $('fkActDate').value || todayIso();
          await d.createActivity(state.client, {
            organization_id: state.orgId,
            customer_id: $('fkActCustomer').value || null,
            category_id: $('fkActCategory').value,
            traffic_status: $('fkActTraffic').value,
            interaction_medium: $('fkActMedium').value,
            title: $('fkActTitle').value,
            comments: $('fkActComments').value,
            activity_date: savedDate,
            activity_time: $('fkActTime').value || null,
            responsible_user_id: assignee,
            assigned_by: assignedBy,
            created_by: state.user.id,
            sale_amount: isSale ? $('fkSaleAmount').value : null,
            sale_currency: isSale ? $('fkSaleCurrency').value : 'USD',
            sale_volume: isSale ? $('fkSaleVolume').value : null,
            sale_volume_unit: isSale ? $('fkSaleUnit').value : '',
            sale_commercial_status: isSale ? ($('fkSaleStatus').value || null) : null
          });
          activityForm.reset();
          $('fkActDate').value = todayIso();
          setSemaforo('todo');
          $('fkActMedium').value = 'in_person';
          syncTrafficSelectStyle();
          fillActivitySelects();
          closeActSheet();
          showMsg(appMsg, 'ok', 'Actividad guardada.');
          await refreshAll();
          state.calendarSelectedDate = savedDate;
          var parts = String(savedDate).split('-');
          if (parts.length === 3) {
            state.calendarMonth = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
          }
          if (currentPanelName() !== 'actividades' && currentPanelName() !== 'inicio') {
            openPanel('actividades');
          }
          if (state.actView === 'cal') {
            openActivityTab('cal');
            renderCalendar();
          } else {
            setActView(state.actView || 'cards');
          }
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo guardar la actividad');
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    applyI18n(document);
    bindUi();

    var loginForm = $('fkLoginForm');
    var loginMsg = $('fkLoginMsg');
    var loginBtn = $('fkLoginBtn');
    var logoutBtn = $('fkLogoutBtn');
    var openReg = $('fkOpenReg');

    if (openReg) {
      openReg.addEventListener('click', function () {
        showMsg(loginMsg, 'warn', t('auth.fieldkya_reg_soon', 'Próximamente se habilitará el registro.'));
      });
    }

    var client = fieldkyaClient();
    if (!client) {
      showGate();
      showMsg(loginMsg, 'err', t('auth.fieldkya_cfg_error', 'No se pudo abrir el acceso. Intenta más tarde.'));
      return;
    }
    state.client = client;

    try {
      await enterIfAllowed(client);
    } catch (e) {
      showGate();
    }

    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideMsg(loginMsg);
        var email = String(($('fkLoginEmail') && $('fkLoginEmail').value) || '').trim();
        var password = String(($('fkLoginPass') && $('fkLoginPass').value) || '');
        if (!email || !password) {
          showMsg(loginMsg, 'err', t('auth.err_email_pass', 'Ingresa correo y contraseña.'));
          return;
        }
        if (loginBtn) loginBtn.disabled = true;
        try {
          var signed = await client.auth.signInWithPassword({ email: email, password: password });
          if (signed.error || !signed.data || !signed.data.user) {
            showMsg(loginMsg, 'warn', 'No se pudo entrar. Revisa correo y contraseña.');
            return;
          }
          var access = await loadAccess(client, signed.data.user);
          if (!access.ok) {
            await client.auth.signOut();
            showMsg(loginMsg, 'warn', 'Sin acceso FieldKYA. Te debe invitar el admin de una empresa o NutriPlant.');
            return;
          }
          state.user = signed.data.user;
          state.isPlatformAdmin = !!access.platform;
          state.isAdmin = !!access.platform;
          state.memberships = access.memberships || [];
          restorePreview();
          showApp();
          openPanel('inicio');
          await refreshAll();
          if (state.isPlatformAdmin && state.previewRole) {
            ensurePreviewSeller();
            applyPreviewChange({ silent: true });
          }
        } catch (err) {
          showMsg(loginMsg, 'warn', 'No se pudo entrar. Intenta de nuevo.');
        } finally {
          if (loginBtn) loginBtn.disabled = false;
        }
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function () {
        try { await client.auth.signOut(); } catch (e) { /* ignore */ }
        state.user = null;
        state.isAdmin = false;
        state.isPlatformAdmin = false;
        state.memberships = [];
        state.previewRole = '';
        state.previewSellerId = '';
        try {
          sessionStorage.removeItem(PREVIEW_KEY);
          sessionStorage.removeItem(PREVIEW_SELLER_KEY);
        } catch (e2) { /* ignore */ }
        document.body.classList.remove('fk-role-platform', 'fk-role-org-admin', 'fk-role-seller');
        showGate();
      });
    }
  });
})();
