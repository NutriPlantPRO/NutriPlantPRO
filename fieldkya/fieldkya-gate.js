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
    calPeriodPage: 1,
    calPageSize: 10,
    agendaPage: 1,
    pageSize: 10,
    map: null,
    mapMarkers: null,
    mapLayers: null,
    mapBase: 'streets',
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
    custTab: 'timeline',
    custHistoryShown: 10,
    homeAgendaScope: 'today',
    drawerActivityId: null,
    calMode: 'month',
    intelPeriod: 'month',
    showEmptyCats: false,
    cfgDaysWithoutVisit: 30,
    cfgQuoteFollowDays: 7,
    paso1Ok: false,
    paso2Ok: false,
    paso3Ok: false,
    paso4Ok: false,
    opportunities: [],
    agendaUnscheduled: false,
    agendaShowAll: false,
    editingOpportunityId: null,
    oppPages: {},
    oppPageSize: 10,
    oppFilterCustomerId: null
  };

  var TITLES = {
    inicio: 'Inicio',
    empresas: 'Empresa',
    equipo: 'Equipo',
    clientes: 'Clientes',
    actividades: 'Actividades',
    oportunidades: 'Oportunidades',
    inteligencia: 'Inteligencia',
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
    if (currentPanelName() === 'inteligencia') renderInteligencia();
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
    document.querySelectorAll('[data-fk-panel="oportunidades"], [data-fk-panel="inteligencia"]').forEach(function (btn) {
      btn.hidden = false;
    });
    document.querySelectorAll('[data-fk-panel="live"]').forEach(function (btn) {
      btn.hidden = true;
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
    document.querySelectorAll('.fk-ctrl--admin, .fk-field--admin').forEach(function (el) {
      el.hidden = isSeller;
    });
    var ownerSel = $('fkActFilterOwner');
    if (ownerSel) {
      ownerSel.hidden = isSeller;
      if (isSeller) {
        ownerSel.value = '';
        state.ownerFilterId = null;
      }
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
    var filterMore = $('fkActFilterMore');
    if (filtersToggle) {
      filtersToggle.hidden = isSeller;
      if (isSeller) {
        filtersToggle.classList.remove('is-on');
        filtersToggle.setAttribute('aria-expanded', 'false');
      }
    }
    if (filterMore && isSeller) {
      filterMore.hidden = true;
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
    renderOrgSelect();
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
    if (tab === 'list') renderActivities();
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
        var lead = new Date(y, m, 1 - startPad + i);
        var leadIso = isoFromParts(lead.getFullYear(), lead.getMonth() + 1, lead.getDate());
        html += calDayCellHtml(leadIso, byDay[leadIso] || [], { maxChips: 2, outside: true });
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso = isoFromParts(y, m + 1, i);
        html += calDayCellHtml(iso, byDay[iso] || [], { maxChips: 2 });
      }
      var filled = startPad + daysInMonth;
      var endPad = (7 - (filled % 7)) % 7;
      for (i = 1; i <= endPad; i += 1) {
        var trail = new Date(y, m, daysInMonth + i);
        var trailIso = isoFromParts(trail.getFullYear(), trail.getMonth() + 1, trail.getDate());
        html += calDayCellHtml(trailIso, byDay[trailIso] || [], { maxChips: 2, outside: true });
      }
    }
    if (mode !== 'week' && mode !== 'month') {
      grid.className = 'fk-cal__grid fk-cal__grid--rich fk-cal__grid--day';
    }
    grid.innerHTML = html;
    var dayPanel = $('fkCalDayPanel');
    if (dayPanel) {
      /* En modo día el listado ya va en la grilla; en semana/mes va al panel lateral. */
      dayPanel.hidden = mode === 'day';
    }
    renderOpsDateLabel();
    renderCalendarDayList();
    renderCalendarPeriodList();
    renderClientActResume();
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

  function pagerHtml(kind, pageInfo, opts) {
    opts = opts || {};
    if (!pageInfo || !pageInfo.total) return '';
    /* Barra compacta aunque quepa en una sola página (cuenta total clara). */
    if (!opts.always && pageInfo.total <= pageInfo.pageSize) {
      return (
        '<div class="fk-pager fk-pager--simple" data-fk-pager="' +
        esc(kind) +
        '">' +
          '<span class="fk-pager__info">' +
          pageInfo.total +
          (pageInfo.total === 1 ? ' actividad' : ' actividades') +
          '</span>' +
        '</div>'
      );
    }
    if (pageInfo.total <= pageInfo.pageSize) return '';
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

  function calListPageSize() {
    var n = parseInt(state.calPageSize, 10);
    if (n === 20 || n === 50) return n;
    return 10;
  }

  function setCalPageSize(size) {
    var n = parseInt(size, 10);
    if (n !== 10 && n !== 20 && n !== 50) n = 10;
    state.calPageSize = n;
    state.calDayPage = 1;
    state.calPeriodPage = 1;
    try {
      localStorage.setItem('np-fieldkya-cal-page-size', String(n));
    } catch (e) { /* ignore */ }
    document.querySelectorAll('[data-fk-cal-page-size]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-cal-page-size') === String(n));
    });
    renderCalendarDayList();
    renderCalendarPeriodList();
  }

  function restoreCalPageSize() {
    try {
      var v = localStorage.getItem('np-fieldkya-cal-page-size');
      var n = parseInt(v, 10);
      if (n === 10 || n === 20 || n === 50) state.calPageSize = n;
    } catch (e) { /* ignore */ }
    document.querySelectorAll('[data-fk-cal-page-size]').forEach(function (btn) {
      btn.classList.toggle(
        'is-on',
        btn.getAttribute('data-fk-cal-page-size') === String(calListPageSize())
      );
    });
  }

  function setListPage(kind, page) {
    var n = parseInt(page, 10);
    if (!isFinite(n) || n < 1) n = 1;
    if (kind === 'cal') {
      state.calDayPage = n;
      renderCalendarDayList();
      return;
    }
    if (kind === 'cal-period') {
      state.calPeriodPage = n;
      renderCalendarPeriodList();
      return;
    }
    if (kind === 'agenda') {
      state.agendaPage = n;
      renderActivities();
      return;
    }
    if (kind && String(kind).indexOf('opp-') === 0) {
      var stage = String(kind).slice(4);
      if (!state.oppPages) state.oppPages = {};
      state.oppPages[stage] = n;
      renderOportunidades();
    }
  }

  function oppPageFor(stage) {
    var pages = state.oppPages || {};
    var n = parseInt(pages[stage], 10);
    return isFinite(n) && n > 0 ? n : 1;
  }

  async function moveOpportunityStage(oppId, nextStage) {
    var d = data();
    if (!d || !state.client || !oppId || !nextStage) return false;
    var opp = (state.opportunities || []).find(function (o) {
      return o.id === oppId;
    });
    if (!opp) return false;
    var prevStage = normalizeOppStage(opp.stage);
    nextStage = normalizeOppStage(nextStage);
    if (prevStage === nextStage) return true;
    opp.stage = nextStage;
    if (!state.oppPages) state.oppPages = {};
    state.oppPages[nextStage] = 1;
    renderOportunidades();
    showMsg($('fkOppMsg'), 'ok', 'Etapa → ' + oppStageLabel(nextStage));
    try {
      await d.updateOpportunityStage(state.client, oppId, nextStage);
      return true;
    } catch (err) {
      opp.stage = prevStage;
      renderOportunidades();
      showMsg($('fkOppMsg'), 'err', err.message || 'No se pudo cambiar la etapa');
      return false;
    }
  }

  function oppCardHtml(o) {
    var amt =
      o.estimated_amount != null
        ? Number(o.estimated_amount).toLocaleString('es-MX') + ' ' + (o.currency || 'USD')
        : '';
    return (
      '<article class="fk-opp-card" data-opportunity-id="' +
      esc(o.id) +
      '" draggable="true" title="Arrastra a otra columna o cambia la etapa">' +
        '<div class="fk-opp-card__row">' +
          '<span class="fk-opp-card__grip" aria-hidden="true" title="Arrastrar">⠿</span>' +
          '<button type="button" class="fk-opp-card__main" data-fk-edit-opp="' +
          esc(o.id) +
          '">' +
            '<strong>' +
            esc(o.name) +
            '</strong>' +
            '<span>' +
            esc(customerName(o.customer_id)) +
            '</span>' +
            (amt ? '<span>' + esc(amt) + '</span>' : '') +
            (o.next_action
              ? '<span class="fk-opp-card__next">→ ' + esc(o.next_action) + '</span>'
              : '') +
          '</button>' +
        '</div>' +
        '<label class="fk-opp-card__stage-wrap">' +
          '<span class="fk-opp-card__stage-label">Etapa</span>' +
          '<select class="fk-opp-card__stage" data-fk-opp-stage="' +
          esc(o.id) +
          '" aria-label="Cambiar etapa">' +
          oppStages()
            .map(function (s) {
              return (
                '<option value="' +
                esc(s) +
                '"' +
                (s === normalizeOppStage(o.stage) ? ' selected' : '') +
                '>' +
                esc(oppStageLabel(s)) +
                '</option>'
              );
            })
            .join('') +
          '</select>' +
        '</label>' +
      '</article>'
    );
  }

  function calActivityCardHtml(a) {
    var cat = categoryMeta(a.category_id);
    var trafficClass = activityTrafficKey(a);
    var color = (cat && cat.color_hex) || '#64748b';
    var comment = String(a.comments || '').trim();
    var commentShort = comment
      ? comment.length > 110
        ? comment.slice(0, 110).trim() + '…'
        : comment
      : '';
    var dayKey = activityDateKey(a.activity_date);
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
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
          esc(formatActDate(dayKey)) +
          (time ? ' · ' + esc(time) : '') +
          ' · ' +
          esc(customerName(a.customer_id)) +
          ' · ' +
          esc(mediumLabel(a.interaction_medium)) +
          '</span>' +
          (commentShort
            ? '<span class="fk-day-card__note">' + esc(commentShort) + '</span>'
            : '') +
        '</button>' +
        '<div class="fk-day-card__foot">' +
          quickSemaforoHtml(a, { compact: true }) +
          resultActionHtml(a) +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-activity="' +
          esc(a.id) +
          '">Abrir/Editar</button>' +
        '</div>' +
      '</article>'
    );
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
    var pageInfo = paginateList(list, state.calDayPage, calListPageSize());
    state.calDayPage = pageInfo.page;
    box.innerHTML =
      pagerHtml('cal', pageInfo, { always: true }) +
      pageInfo.items.map(calActivityCardHtml).join('') +
      (pageInfo.pages > 1 ? pagerHtml('cal', pageInfo) : '');
  }

  /** Lista bajo el calendario: Todos = todas; si no, desde el día seleccionado en el periodo. */
  function calendarForwardPeriodList() {
    ensureCalendarState();
    var traffic = activeTrafficFilter();
    var period = periodScopedList(activityBaseList()).filter(function (a) {
      return activityMatchesTraffic(a, traffic);
    });
    if (!state.agendaShowAll && !state.agendaUnscheduled) {
      var fromDay = activityDateKey(state.calendarSelectedDate || state.opsDate || todayIso());
      period = period.filter(function (a) {
        var key = activityDateKey(a.activity_date);
        return key && key >= fromDay;
      });
    }
    period.sort(function (a, b) {
      var da = activityDateKey(a.activity_date) || '';
      var db = activityDateKey(b.activity_date) || '';
      if (!da && db) return 1;
      if (da && !db) return -1;
      if (da !== db) return da.localeCompare(db);
      return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
    });
    return period;
  }

  function renderCalendarPeriodList() {
    var panel = $('fkCalPeriodPanel');
    var title = $('fkCalPeriodTitle');
    var hint = $('fkCalPeriodHint');
    var box = $('fkCalPeriodList');
    ensureCalendarState();
    if (!box) return;
    var mode = state.calMode || 'month';
    if (panel) panel.hidden = mode === 'day';
    if (mode === 'day') {
      box.innerHTML = '';
      return;
    }
    var list = calendarForwardPeriodList();
    var scopeLabel = mode === 'week' ? 'semana' : 'mes';
    var size = calListPageSize();
    if (state.agendaUnscheduled) {
      if (title) {
        title.textContent = list.length
          ? 'Sin agendar · ' + list.length + (list.length === 1 ? ' actividad' : ' actividades')
          : 'Sin agendar';
      }
      if (hint) hint.textContent = 'Sin fecha en el calendario · ' + size + ' por página';
    } else if (state.agendaShowAll) {
      if (title) {
        title.textContent = list.length
          ? 'Todas · ' + list.length + (list.length === 1 ? ' actividad' : ' actividades')
          : 'Todas las actividades';
      }
      if (hint) {
        hint.textContent =
          'Incluye otros meses y sin fecha · la cuadrícula solo pinta el mes visible · ' +
          size +
          ' por página';
      }
    } else {
      if (title) {
        title.textContent = list.length
          ? 'Desde este día · ' + list.length + (list.length === 1 ? ' actividad' : ' actividades')
          : 'Desde este día · ' + scopeLabel;
      }
      if (hint) {
        hint.textContent =
          'Del día en adelante · este ' + scopeLabel + ' · ' + size + ' por página';
      }
    }
    if (!list.length) {
      state.calPeriodPage = 1;
      box.innerHTML = state.agendaUnscheduled
        ? '<p class="fk-muted">No hay actividades sin agendar.</p>'
        : state.agendaShowAll
          ? '<p class="fk-muted">No hay actividades todavía.</p>'
          : '<p class="fk-muted">No hay actividades desde este día en el ' +
            scopeLabel +
            ' visible.</p>';
      return;
    }
    var pageInfo = paginateList(list, state.calPeriodPage, size);
    state.calPeriodPage = pageInfo.page;
    var offMonthHint = '';
    if (state.agendaShowAll && mode === 'month' && state.calendarMonth) {
      var cy = state.calendarMonth.getFullYear();
      var cm = state.calendarMonth.getMonth() + 1;
      var outside = list.filter(function (a) {
        var key = activityDateKey(a.activity_date);
        if (!key) return true;
        var p = key.split('-');
        return !(p.length === 3 && Number(p[0]) === cy && Number(p[1]) === cm);
      }).length;
      if (outside) {
        offMonthHint =
          '<p class="fk-muted fk-cal-period__off">Hay ' +
          outside +
          (outside === 1 ? ' actividad' : ' actividades') +
          ' fuera de este mes o sin fecha — salen abajo; usa las flechas del mes para verlas en la cuadrícula.</p>';
      }
    }
    box.innerHTML =
      offMonthHint +
      pagerHtml('cal-period', pageInfo, { always: true }) +
      pageInfo.items.map(calActivityCardHtml).join('') +
      (pageInfo.pages > 1 ? pagerHtml('cal-period', pageInfo) : '');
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
    if ($('fkSaleStatus')) $('fkSaleStatus').value = '';
    if ($('fkSaleCurrency')) $('fkSaleCurrency').value = 'USD';
    setSemaforo('todo');
    if ($('fkActMedium')) $('fkActMedium').value = 'in_person';
    syncTrafficSelectStyle();
    fillActivitySelects();
    if ($('fkActUnscheduled')) $('fkActUnscheduled').checked = !!opts.unscheduled;
    if ($('fkActDate')) {
      if (opts.unscheduled) {
        $('fkActDate').value = '';
        $('fkActDate').disabled = true;
      } else {
        $('fkActDate').disabled = false;
        $('fkActDate').value = opts.date || state.opsDate || todayIso();
      }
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
      if ((state.actView || 'cards') !== 'cal') openActivityTab('list');
    }
    refreshActiveOpsView();
  }

  function pickOpsDateForTraffic(filter) {
    var f = filter || 'all';
    var today = todayIso();
    if (!f || f === 'all') {
      state.opsDate = today;
      syncOpsAndCalendarDates({ from: 'ops' });
      return;
    }
    var matches = visibleActivities().filter(function (a) {
      return activityMatchesTraffic(a, f);
    });
    if (!matches.length) {
      state.opsDate = today;
      syncOpsAndCalendarDates({ from: 'ops' });
      return;
    }
    var onToday = matches.some(function (a) {
      return activityDateKey(a.activity_date) === today;
    });
    if (onToday) {
      state.opsDate = today;
    } else {
      var days = matches
        .map(function (a) {
          return activityDateKey(a.activity_date);
        })
        .filter(Boolean)
        .sort();
      var next = null;
      for (var i = 0; i < days.length; i += 1) {
        if (days[i] >= today) {
          next = days[i];
          break;
        }
      }
      state.opsDate = next || days[days.length - 1];
    }
    syncOpsAndCalendarDates({ from: 'ops' });
  }

  function jumpToTraffic(filter) {
    state.activityFilterCustomerId = null;
    state.categoryFilterId = null;
    state.ownerFilterId = null;
    state.activitySearch = '';
    if ($('fkActSearch')) $('fkActSearch').value = '';
    pickOpsDateForTraffic(filter || 'all');
    renderActivityFilterBanner();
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
    if (name === 'mapa' || name === 'live') name = 'inicio';
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-panel') === name);
    });
    document.querySelectorAll('#fkBottomNav [data-fk-panel]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-panel') === name);
    });
    document.querySelectorAll('[data-fk-panel-view]').forEach(function (el) {
      el.classList.toggle('is-on', el.getAttribute('data-fk-panel-view') === name);
    });
    var title = $('fkPanelTitle');
    if (title) title.textContent = TITLES[name] || name;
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
      if (state.actView === 'live' || state.actView === 'map') state.actView = 'cards';
      renderActivityFilterBanner();
      setActView(state.actView || 'cards');
    }
    if (name === 'clientes') {
      setTimeout(function () {
        ensureCustMap();
      }, 60);
    }
    if (name === 'inteligencia') renderInteligencia();
    if (name === 'oportunidades') renderOportunidades();
  }

  function fillOppCustomerSelect() {
    var sel = $('fkOppCustomer');
    if (!sel) return;
    var customers = visibleCustomers();
    var cur = sel.value;
    sel.innerHTML =
      '<option value="">— Cliente —</option>' +
      customers
        .map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
        })
        .join('');
    if (cur) sel.value = cur;
  }

  function resetOppForm() {
    state.editingOpportunityId = null;
    if ($('fkOppEditId')) $('fkOppEditId').value = '';
    if ($('fkOppName')) $('fkOppName').value = '';
    if ($('fkOppStage')) $('fkOppStage').value = 'identified';
    if ($('fkOppAmount')) $('fkOppAmount').value = '';
    if ($('fkOppCurrency')) $('fkOppCurrency').value = 'USD';
    if ($('fkOppNext')) $('fkOppNext').value = '';
    if ($('fkOppComments')) $('fkOppComments').value = '';
    fillOppCustomerSelect();
  }

  function openOppForm(opp) {
    var card = $('fkOppFormCard');
    fillOppCustomerSelect();
    if (opp) {
      state.editingOpportunityId = opp.id;
      if ($('fkOppEditId')) $('fkOppEditId').value = opp.id;
      if ($('fkOppCustomer')) $('fkOppCustomer').value = opp.customer_id || '';
      if ($('fkOppName')) $('fkOppName').value = opp.name || '';
      if ($('fkOppStage')) $('fkOppStage').value = normalizeOppStage(opp.stage);
      if ($('fkOppAmount')) {
        $('fkOppAmount').value =
          opp.estimated_amount != null ? String(opp.estimated_amount) : '';
      }
      if ($('fkOppCurrency')) $('fkOppCurrency').value = opp.currency || 'USD';
      if ($('fkOppNext')) $('fkOppNext').value = opp.next_action || '';
      if ($('fkOppComments')) $('fkOppComments').value = opp.comments || '';
    } else {
      resetOppForm();
    }
    if (card) card.hidden = false;
  }

  function closeOppForm() {
    var card = $('fkOppFormCard');
    if (card) card.hidden = true;
    resetOppForm();
  }

  function renderOportunidades() {
    var board = $('fkOppBoard');
    var msg = $('fkOppMsg');
    if (!board) return;
    if (!state.paso4Ok) {
      board.innerHTML =
        '<p class="fk-muted">Corre en Supabase el SQL <code>supabase-fieldkya-paso4-oportunidades.sql</code> para activar oportunidades y el resultado del objetivo.</p>';
      return;
    }
    if (!state.orgId) {
      board.innerHTML = '<p class="fk-muted">Selecciona una empresa.</p>';
      return;
    }
    hideMsg(msg);
    fillOppCustomerSelect();
    var list = state.opportunities || [];
    var filterCust = state.oppFilterCustomerId;
    if (filterCust) {
      list = list.filter(function (o) {
        return o.customer_id === filterCust;
      });
    }
    var totalEl = $('fkOppTotalCount');
    if (totalEl) {
      totalEl.textContent = list.length ? '(' + list.length + ')' : '';
    }
    var pageSize = state.oppPageSize || 10;
    if (!state.oppPages) state.oppPages = {};
    var filterBar = '';
    if (filterCust) {
      var fc = (state.customers || []).find(function (x) {
        return x.id === filterCust;
      });
      filterBar =
        '<div class="fk-opp-filter-bar">' +
          '<span>Filtrado: <strong>' +
          esc((fc && fc.name) || 'cliente') +
          '</strong></span>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" id="fkOppFilterClear">Quitar filtro</button>' +
        '</div>';
    }
    if (!list.length) {
      board.innerHTML =
        filterBar +
        (filterCust
          ? '<p class="fk-muted">Este cliente no tiene oportunidades aún.</p>'
          : '<p class="fk-muted">Sin oportunidades aún. Las actividades y próximas acciones de Agenda no aparecen aquí: crea con <strong>+ Nueva oportunidad</strong> o, al marcar una actividad como hecha, elige <strong>Sí, crear una</strong>.</p>');
      return;
    }
    var track =
      document.getElementById('fkOppBoardTrack') ||
      board.querySelector('.fk-opp-board__track');
    var scrollLeft = track ? track.scrollLeft || 0 : 0;
    var colsHtml = oppStages()
      .map(function (stage) {
        var items = list.filter(function (o) {
          return normalizeOppStage(o.stage) === stage;
        });
        var pageInfo = paginateList(items, oppPageFor(stage), pageSize);
        state.oppPages[stage] = pageInfo.page;
        var pager =
          items.length > pageSize
            ? '<div class="fk-opp-col__pager">' +
              pagerHtml('opp-' + stage, pageInfo, { always: true }) +
              '</div>'
            : items.length
              ? '<div class="fk-opp-col__pager fk-opp-col__pager--simple"><span class="fk-pager__info">' +
                items.length +
                (items.length === 1 ? ' opp.' : ' opp.') +
                '</span></div>'
              : '';
        return (
          '<div class="fk-opp-col fk-opp-col--' +
          esc(stage) +
          '" data-opp-stage="' +
          esc(stage) +
          '" data-opp-drop-stage="' +
          esc(stage) +
          '">' +
            '<h3>' +
            '<span class="fk-opp-col__dot" aria-hidden="true"></span>' +
            esc(oppStageLabel(stage)) +
            ' <span>' +
            items.length +
            '</span></h3>' +
            '<div class="fk-opp-col__body" data-opp-drop-stage="' +
            esc(stage) +
            '">' +
            (pageInfo.items.length
              ? pageInfo.items.map(oppCardHtml).join('')
              : '<p class="fk-muted fk-opp-col__empty">Vacío · suelta aquí</p>') +
            '</div>' +
            pager +
          '</div>'
        );
      })
      .join('');
    board.innerHTML =
      filterBar +
      '<div class="fk-opp-scroll" id="fkOppScroll">' +
        '<button type="button" class="fk-opp-scroll__btn fk-opp-scroll__btn--prev" id="fkOppScrollPrev" aria-label="Ver etapas anteriores">‹</button>' +
        '<div class="fk-opp-board__track" id="fkOppBoardTrack">' +
        colsHtml +
        '</div>' +
        '<button type="button" class="fk-opp-scroll__btn fk-opp-scroll__btn--next" id="fkOppScrollNext" aria-label="Ver más etapas">›</button>' +
      '</div>' +
      '<p class="fk-opp-scroll-hint">Desliza o usa ‹ › · hay más etapas a los lados</p>';
    var trackEl = document.getElementById('fkOppBoardTrack');
    if (trackEl) {
      trackEl.scrollLeft = scrollLeft;
      bindOppBoardScroll(trackEl);
      syncOppBoardScroll(trackEl);
    }
  }

  function syncOppBoardScroll(track) {
    var shell = $('fkOppScroll');
    var prev = $('fkOppScrollPrev');
    var next = $('fkOppScrollNext');
    if (!track || !shell) return;
    var max = Math.max(0, track.scrollWidth - track.clientWidth);
    var left = track.scrollLeft || 0;
    var eps = 4;
    var canLeft = left > eps;
    var canRight = left < max - eps;
    shell.classList.toggle('has-left', canLeft);
    shell.classList.toggle('has-right', canRight);
    shell.classList.toggle('is-scrollable', max > eps);
    if (prev) prev.disabled = !canLeft;
    if (next) next.disabled = !canRight;
  }

  function bindOppBoardScroll(track) {
    if (!track || track._fkOppScrollBound) return;
    track._fkOppScrollBound = true;
    track.addEventListener('scroll', function () {
      syncOppBoardScroll(track);
    }, { passive: true });
    window.addEventListener('resize', function () {
      syncOppBoardScroll(track);
    });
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
    syncCustRouteButton();
  }

  function clearCustomerPoint() {
    writeDecimalInputs(NaN, NaN);
    writeDmsInputs(NaN, NaN);
    setCoordStatus(NaN, NaN);
    if (state.custMarker && state.custMap) {
      try { state.custMap.removeLayer(state.custMarker); } catch (e) { /* ignore */ }
      state.custMarker = null;
    }
    syncCustRouteButton();
  }

  function syncFromDecimalInputs() {
    if (state.coordSyncing) return;
    var lat = parseNum($('fkCustLat') && $('fkCustLat').value);
    var lng = parseNum($('fkCustLng') && $('fkCustLng').value);
    if (!isFinite(lat) || !isFinite(lng)) {
      setCoordStatus(NaN, NaN);
      syncCustRouteButton();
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
    var addr = $('fkCustAddress');
    if (addr && !addr._fkRouteBound) {
      addr._fkRouteBound = true;
      addr.addEventListener('change', syncCustRouteButton);
      addr.addEventListener('blur', syncCustRouteButton);
    }
    syncCustRouteButton();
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

  function ensureMap() {
    var el = $('fkMap');
    if (!el || !window.L) return null;
    if (state.map) {
      bindMapLocateBtn();
      bindMapPopupActions();
      bindMapPopupLayering(state.map);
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
    bindMapPopupActions();
    bindMapPopupLayering(state.map);

    setTimeout(function () {
      try { state.map.invalidateSize(); } catch (e) { /* ignore */ }
    }, 80);
    return state.map;
  }

  /** Evita que Calles/Satélite/Relieve y «Mi ubicación» tapen la tarjetita del popup. */
  function bindMapPopupLayering(map) {
    if (!map || map._fkPopupLayerBound) return;
    map._fkPopupLayerBound = true;
    function wrapEl() {
      var mapEl = map.getContainer && map.getContainer();
      return mapEl && mapEl.closest ? mapEl.closest('.fk-map-wrap') : null;
    }
    map.on('popupopen', function () {
      var wrap = wrapEl();
      if (wrap) wrap.classList.add('is-popup-open');
    });
    map.on('popupclose', function () {
      var wrap = wrapEl();
      if (wrap) wrap.classList.remove('is-popup-open');
    });
  }

  /** Clicks del popup de Leaflet no siempre llegan a document; se escuchan en el mapa. */
  function bindMapPopupActions() {
    var el = $('fkMap');
    if (!el || el._fkPopupActionsBound) return;
    el._fkPopupActionsBound = true;
    el.addEventListener(
      'click',
      function (e) {
        var ficha = e.target.closest('[data-fk-edit-customer]');
        if (ficha) {
          e.preventDefault();
          e.stopPropagation();
          var cid = ficha.getAttribute('data-fk-edit-customer');
          if (state.map) {
            try {
              state.map.closePopup();
            } catch (err) { /* ignore */ }
          }
          openCustomerEditor(cid);
          return;
        }
        var hist = e.target.closest('[data-fk-open-customer-history]');
        if (hist) {
          e.preventDefault();
          e.stopPropagation();
          var hid = hist.getAttribute('data-fk-open-customer-history');
          if (state.map) {
            try {
              state.map.closePopup();
            } catch (err2) { /* ignore */ }
          }
          openCustomerHistory(hid);
          return;
        }
        var drawer = e.target.closest('[data-fk-drawer]');
        if (drawer) {
          e.preventDefault();
          e.stopPropagation();
          var aid = drawer.getAttribute('data-fk-drawer');
          if (state.map) {
            try {
              state.map.closePopup();
            } catch (err3) { /* ignore */ }
          }
          openActivityDrawer(aid);
        }
      },
      true
    );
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

  /** Fecha de agenda: próxima primero · sin fecha al final · luego hora. */
  function compareByAgendaDate(a, b) {
    var da = activityDateKey(a && a.activity_date) || '';
    var db = activityDateKey(b && b.activity_date) || '';
    if (!da && !db) {
      return String((a && a.created_at) || '').localeCompare(String((b && b.created_at) || ''));
    }
    if (!da) return 1;
    if (!db) return -1;
    if (da !== db) return da.localeCompare(db);
    var ta = String((a && a.activity_time) || '');
    var tb = String((b && b.activity_time) || '');
    if (ta !== tb) return ta.localeCompare(tb);
    return String((a && a.created_at) || '').localeCompare(String((b && b.created_at) || ''));
  }

  function sortByAgendaDate(list) {
    return (list || []).slice().sort(compareByAgendaDate);
  }

  /**
   * Historial / resumen: inverso de agenda.
   * Arriba = sin fecha + fechas más nuevas / futuras · Abajo = más antiguas.
   */
  function sortByHistoryDate(list) {
    return sortByAgendaDate(list).reverse();
  }

  function activitiesForCustomer(customerId) {
    if (!customerId) return [];
    return sortByHistoryDate(
      (visibleActivities() || []).filter(function (a) {
        return a.customer_id === customerId;
      })
    );
  }

  function summarizeCustomerActivities(list) {
    var counts = trafficBucketCounts(list || []);
    var byCat = {};
    sortByHistoryDate(list || []).forEach(function (a) {
      var cat = categoryMeta(a.category_id);
      var key = (cat && cat.id) || a.category_id || '_none';
      if (!byCat[key]) {
        byCat[key] = {
          key: key,
          name: cat ? cat.name : 'Sin categoría',
          color: (cat && cat.color_hex) || '#64748b',
          sortOrder: cat && cat.sort_order != null ? Number(cat.sort_order) : 999,
          count: 0,
          items: []
        };
      }
      byCat[key].count += 1;
      byCat[key].items.push(a);
    });
    var categories = Object.keys(byCat)
      .map(function (k) {
        return byCat[k];
      })
      .sort(function (a, b) {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return String(a.name || '').localeCompare(String(b.name || ''), 'es');
      });
    return {
      counts: counts,
      categories: categories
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
              .slice(0, 5)
              .map(function (a) {
                var overdue = isOverdue(a);
                var trafficClass = overdue ? 'overdue' : a.traffic_status || 'todo';
                var raw = a.title || (a.comments ? String(a.comments).slice(0, 36) : 'Actividad');
                var title = raw.length > 34 ? raw.slice(0, 32).trim() + '…' : raw;
                var statusTxt = overdue ? 'Vencida' : trafficLabel(a.traffic_status);
                return (
                  '<button type="button" class="fk-act-resume__row fk-act-resume__row--' +
                  esc(trafficClass) +
                  '" data-fk-open-activity="' +
                  esc(a.id) +
                  '" title="Abrir actividad">' +
                    '<span class="fk-act-resume__act-date">' +
                    formatActDate(a.activity_date) +
                    '</span>' +
                    '<span class="fk-act-resume__act-title">' +
                    esc(title) +
                    '</span>' +
                    '<span class="fk-act-resume__pill fk-act-resume__pill--' +
                    esc(trafficClass) +
                    '">' +
                    esc(statusTxt) +
                    '</span>' +
                  '</button>'
                );
              })
              .join('');
            if (cat.count > 5) {
              items +=
                '<p class="fk-act-resume__more">+' +
                (cat.count - 5) +
                ' más en agenda</p>';
            }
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
            '<p class="fk-muted fk-act-resume__hint">Vista compacta · toca una fila para abrir</p>' +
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
    /* Resumen: sin fecha / más nuevas arriba (igual que historial del cliente). */
    var list = sortByHistoryDate(
      dayScopedList(activityBaseList()).filter(function (a) {
        return activityMatchesTraffic(a, activeTrafficFilter());
      })
    );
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

  function timelineNotePreview(a, title) {
    var bits = [];
    var result = activityResultNote(a);
    if (result) bits.push(result);
    var comments = String((a && a.comments) || '')
      .replace(/(?:\n\n)?Resultado:\s*[\s\S]*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (comments && comments !== String(title || '').trim()) bits.push(comments);
    var text = bits.join(' · ').trim();
    if (!text) return '';
    var max = 180;
    return text.length > max ? text.slice(0, max - 1).trim() + '…' : text;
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
    state.custTab = tab || (state.editingCustomerId ? 'timeline' : 'info');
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
    if (editing && state.custTab === 'opp') {
      renderCustomerOpportunities(state.editingCustomerId);
    }
    if (editing && state.custTab === 'acts') {
      renderCustomerActivitiesSummary(state.editingCustomerId);
    }
    if ((!editing || state.custTab === 'map') && !document.hidden) {
      setTimeout(function () {
        ensureCustMap();
        try {
          if (state.custMap) state.custMap.invalidateSize();
        } catch (e) { /* ignore */ }
        syncCustRouteButton();
      }, 80);
    }
  }

  function renderCustomerHistory(customerId, opts) {
    opts = opts || {};
    var wrap = $('fkCustHistory');
    var box = $('fkCustHistoryList');
    var journey = $('fkCustHistoryJourney');
    var resume = $('fkCustHistorySummary');
    var agendaBtn = $('fkCustHistoryAgenda');
    if (!wrap || !box) return;
    if (!customerId) {
      state.custHistoryShown = 10;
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
    if (!opts.keepPage) state.custHistoryShown = 10;
    var rawList = (visibleActivities() || []).filter(function (a) {
      return a.customer_id === customerId;
    });
    /* Timeline: más nuevo/futuro/sin fecha arriba; viejo abajo. */
    var list = sortByHistoryDate(rawList);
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

    /* Recorrido: primera aparición en el tiempo (antiguo → reciente). */
    var seenCats = {};
    var journeyBits = [];
    sortByAgendaDate(rawList).forEach(function (a) {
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

    var pageSize = 10;
    var shown = Math.min(Math.max(Number(state.custHistoryShown) || pageSize, pageSize), list.length);
    state.custHistoryShown = shown;
    var page = list.slice(0, shown);
    var html = '';
    var lastMonth = null;
    page.forEach(function (a, idx) {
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
      var title =
        a.title ||
        (categoryMeta(a.category_id) && categoryMeta(a.category_id).name) ||
        'Actividad';
      var note = timelineNotePreview(a, title);
      var parts = timelineDayParts(a.activity_date);
      var isFirst = idx === 0;
      var isPageLast = idx === page.length - 1;
      html +=
        '<article class="fk-timeline__item' +
        (isFirst ? ' is-latest' : '') +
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
            (isPageLast && shown >= list.length ? '' : '<span class="fk-timeline__line"></span>') +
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
            (note
              ? '<p class="fk-timeline__note" title="' + esc(note) + '">' + esc(note) + '</p>'
              : '') +
            '<div class="fk-timeline__meta">' +
            esc(mediumLabel(a.interaction_medium)) +
            (time ? ' · ' + esc(time) : '') +
            (isFirst ? ' · <strong>Más reciente</strong>' : '') +
            '</div>' +
          '</div>' +
        '</article>';
    });
    if (shown < list.length) {
      html +=
        '<div class="fk-timeline__more">' +
          '<button type="button" class="fk-btn fk-btn--ghost" id="fkCustHistoryMore" data-customer-id="' +
          esc(customerId) +
          '">Ver más antiguas · ' +
          (list.length - shown) +
          ' restantes</button>' +
        '</div>';
    }
    box.innerHTML = html;
  }

  function syncActivityFilters(opts) {
    opts = opts || {};
    state.agendaPage = 1;
    state.calDayPage = 1;
    state.calPeriodPage = 1;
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
        parts.length
          ? 'Viendo solo: ' + parts.join(' · ')
          : 'Viendo todos los clientes (sin filtro).'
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

  function openCustomerOpportunities(customerId) {
    state.oppFilterCustomerId = customerId || null;
    openPanel('oportunidades');
    renderOportunidades();
    var c = (state.customers || []).find(function (x) {
      return x.id === customerId;
    });
    showMsg(
      $('fkOppMsg') || $('fkAppMsg'),
      'ok',
      c ? 'Oportunidades de ' + (c.name || 'cliente') : 'Oportunidades del cliente'
    );
  }

  function clearOppCustomerFilter() {
    state.oppFilterCustomerId = null;
    renderOportunidades();
    hideMsg($('fkOppMsg'));
  }

  function opportunitiesForCustomer(customerId) {
    if (!customerId) return [];
    return (state.opportunities || []).filter(function (o) {
      return o.customer_id === customerId;
    });
  }

  function sortOpportunitiesRecent(list) {
    return (list || []).slice().sort(function (a, b) {
      var sa = normalizeOppStage(a.stage);
      var sb = normalizeOppStage(b.stage);
      var aClosed = sa === 'won' || sa === 'lost';
      var bClosed = sb === 'won' || sb === 'lost';
      if (aClosed !== bClosed) return aClosed ? 1 : -1;
      var ta = String(a.updated_at || a.created_at || '');
      var tb = String(b.updated_at || b.created_at || '');
      if (ta !== tb) return tb.localeCompare(ta);
      return String(b.name || '').localeCompare(String(a.name || ''), 'es');
    });
  }

  function renderCustomerActivitiesSummary(customerId) {
    var box = $('fkCustActsList');
    var btn = $('fkCustPaneActsBtn');
    if (!box) return;
    if (!customerId) {
      box.innerHTML = '<p class="fk-muted">Selecciona un cliente.</p>';
      if (btn) btn.hidden = true;
      return;
    }
    if (btn) btn.hidden = false;
    var list = sortByHistoryDate(
      (visibleActivities() || []).filter(function (a) {
        return a.customer_id === customerId;
      })
    );
    if (!list.length) {
      box.innerHTML =
        '<p class="fk-muted">Sin actividades aún. Créalas en Agenda y vincúlalas a esta ficha.</p>';
      return;
    }
    var max = 5;
    var page = list.slice(0, max);
    box.innerHTML =
      '<ul class="fk-cust-sum-list__ul">' +
      page
        .map(function (a) {
          var overdue = isOverdue(a);
          var trafficClass = overdue ? 'overdue' : a.traffic_status || 'todo';
          var title =
            a.title ||
            (categoryMeta(a.category_id) && categoryMeta(a.category_id).name) ||
            'Actividad';
          var when = activityDateKey(a.activity_date)
            ? formatActDate(a.activity_date)
            : 'Sin fecha';
          var note = timelineNotePreview(a, title);
          var sub =
            when +
            ' · ' +
            (overdue ? 'Vencida' : trafficLabel(a.traffic_status)) +
            (note ? ' · ' + (note.length > 70 ? note.slice(0, 68).trim() + '…' : note) : '');
          return (
            '<li class="fk-cust-sum-list__item">' +
              '<button type="button" class="fk-cust-sum-list__btn" data-fk-open-activity="' +
              esc(a.id) +
              '" title="' +
              esc(title) +
              '">' +
                '<strong>' +
                esc(title.length > 56 ? title.slice(0, 54).trim() + '…' : title) +
                '</strong>' +
                '<span class="fk-cust-sum-list__meta">' +
                esc(sub) +
                '</span>' +
                '<span class="fk-badge fk-badge--traffic fk-badge--' +
                esc(trafficClass) +
                '">' +
                esc(overdue ? 'Vencida' : trafficLabel(a.traffic_status)) +
                '</span>' +
              '</button>' +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      (list.length > max
        ? '<p class="fk-muted fk-cust-sum-list__more">+' +
          (list.length - max) +
          ' más · ver en agenda o historial</p>'
        : '');
  }

  function renderCustomerOpportunities(customerId) {
    var box = $('fkCustOppList');
    var btn = $('fkCustPaneOppBtn');
    if (!box) return;
    if (!customerId) {
      box.innerHTML = '<p class="fk-muted">Selecciona un cliente.</p>';
      if (btn) btn.hidden = true;
      return;
    }
    if (btn) btn.hidden = false;
    if (!state.paso4Ok) {
      box.innerHTML =
        '<p class="fk-muted">Corre el SQL Paso 4 para activar oportunidades.</p>';
      return;
    }
    var list = sortOpportunitiesRecent(opportunitiesForCustomer(customerId));
    if (!list.length) {
      box.innerHTML =
        '<p class="fk-muted">Sin oportunidades aún. Crea una en el pipeline o al cerrar una actividad.</p>';
      return;
    }
    var max = 5;
    box.innerHTML =
      '<ul class="fk-cust-sum-list__ul">' +
      list
        .slice(0, max)
        .map(function (o) {
          var next = o.next_action ? String(o.next_action) : '';
          if (next.length > 64) next = next.slice(0, 62).trim() + '…';
          return (
            '<li class="fk-cust-sum-list__item">' +
              '<button type="button" class="fk-cust-sum-list__btn" data-fk-jump-opp="' +
              esc(o.id) +
              '">' +
                '<strong>' +
                esc(o.name) +
                '</strong>' +
                '<span class="fk-cust-sum-list__meta">' +
                esc(oppStageLabel(o.stage)) +
                (next ? ' · ' + esc(next) : '') +
                '</span>' +
              '</button>' +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      (list.length > max
        ? '<p class="fk-muted fk-cust-sum-list__more">+' +
          (list.length - max) +
          ' más en el pipeline</p>'
        : '');
  }

  function openCategoryActivities(categoryId) {
    state.trafficFilter = 'all';
    state.calendarTrafficFilter = 'all';
    var inCat = visibleActivities().filter(function (a) {
      return a.category_id === categoryId;
    });
    if (inCat.length) {
      pickOpsDateForTraffic('all');
      var today = todayIso();
      var days = inCat
        .map(function (a) {
          return activityDateKey(a.activity_date);
        })
        .filter(Boolean)
        .sort();
      var onToday = days.indexOf(today) !== -1;
      if (!onToday && days.length) {
        var next = null;
        for (var i = 0; i < days.length; i += 1) {
          if (days[i] >= today) {
            next = days[i];
            break;
          }
        }
        state.opsDate = next || days[days.length - 1];
        syncOpsAndCalendarDates({ from: 'ops' });
      }
    }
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
    var opts = '<option value="">Todos los clientes</option>';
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
    var opts = '<option value="">Todas las categorías</option>';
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
      var pendingAll = sortByAgendaDate(
        (visibleActivities() || []).filter(function (a) {
          return a.customer_id === c.id && (a.traffic_status || '') !== 'done';
        })
      );
      var showMax = 2;
      var custActs = pendingAll.slice(0, showMax);
      var actsHtml = custActs.length
        ? '<p class="fk-map-popup__kicker">Próximas por hacer' +
          (pendingAll.length > showMax ? ' · ' + pendingAll.length : '') +
          '</p>' +
          '<ul class="fk-map-popup__acts">' +
          custActs
            .map(function (a) {
              var full =
                a.title ||
                (a.comments ? String(a.comments).replace(/\s+/g, ' ').trim().slice(0, 80) : '') ||
                (categoryMeta(a.category_id) && categoryMeta(a.category_id).name) ||
                'Actividad';
              var short = String(full).length > 40 ? String(full).slice(0, 38).trim() + '…' : full;
              var when = activityDateKey(a.activity_date)
                ? formatActDate(a.activity_date)
                : 'Sin fecha';
              var overdue = isOverdue(a);
              return (
                '<li><button type="button" data-fk-drawer="' +
                esc(a.id) +
                '" title="' +
                esc(full) +
                '">' +
                  '<span class="fk-map-popup__act-when' +
                  (overdue ? ' is-overdue' : '') +
                  '">' +
                  esc(when) +
                  '</span>' +
                  '<span class="fk-map-popup__act-txt">' +
                  esc(short) +
                  '</span>' +
                '</button></li>'
              );
            })
            .join('') +
          '</ul>' +
          (pendingAll.length > showMax
            ? '<p class="fk-map-popup__more">+' + (pendingAll.length - showMax) + ' más en historial</p>'
            : '')
        : '<p class="fk-muted fk-map-popup__empty">Sin pendientes por hacer</p>';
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
          '<strong class="fk-map-popup__name" title="' +
          esc(c.name) +
          '">' +
          esc(c.name) +
          '</strong>' +
          actsHtml +
          '<div class="fk-map-popup__actions">' +
            '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-edit-customer="' +
            esc(c.id) +
            '">Ficha</button>' +
            '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-open-customer-history="' +
            esc(c.id) +
            '">Historial</button>' +
          '</div>' +
        '</div>',
        { maxWidth: 280, minWidth: 220, className: 'fk-leaflet-popup', autoPanPadding: [48, 48] }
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

  function activityResultNote(a) {
    var comments = String((a && a.comments) || '');
    var m = comments.match(/(?:^|\n)Resultado:\s*([\s\S]+)$/i);
    return m ? String(m[1] || '').trim() : String((a && a.result_text) || '').trim();
  }

  /** Chips de semáforo para cambiar estado sin abrir el editor. */
  function quickSemaforoHtml(a, opts) {
    opts = opts || {};
    var cur = (a && a.traffic_status) || 'todo';
    if (cur !== 'done' && cur !== 'in_progress') cur = 'todo';
    var compact = opts.compact;
    var statuses = [
      { key: 'todo', label: compact ? 'Por hacer' : 'Por hacer', short: 'Hacer' },
      { key: 'in_progress', label: 'En proceso', short: 'Proceso' },
      { key: 'done', label: 'Realizada', short: 'Hecha' }
    ];
    return (
      '<div class="fk-quick-semaforo' +
      (compact ? ' fk-quick-semaforo--compact' : ' fk-quick-semaforo--chips') +
      '" role="group" aria-label="Cambiar semáforo" data-activity-id="' +
      esc(a.id) +
      '">' +
      statuses
        .map(function (s) {
          var on = cur === s.key;
          return (
            '<button type="button" class="fk-semaforo-chip fk-semaforo-chip--' +
            s.key +
            (on ? ' is-on' : '') +
            '" data-set-traffic="' +
            s.key +
            '" title="' +
            esc(s.label) +
            '" aria-pressed="' +
            (on ? 'true' : 'false') +
            '">' +
            esc(compact ? s.short : s.label) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function resultActionHtml(a) {
    if (!a || (a.traffic_status || 'todo') !== 'done') return '';
    return (
      '<button type="button" class="fk-card-action fk-card-action--how" data-fk-how="' +
      esc(a.id) +
      '" title="' +
      (activityResultNote(a) ? 'Ver / editar qué pasó' : 'Registrar qué pasó') +
      '">Qué pasó</button>'
    );
  }

  /** Destino para Google Maps (ruta + tiempo desde tu ubicación). */
  function mapsRouteDestination(c) {
    if (!c) return '';
    var lat = c.lat != null ? Number(c.lat) : NaN;
    var lng = c.lng != null ? Number(c.lng) : NaN;
    if (isFinite(lat) && isFinite(lng)) return lat + ',' + lng;
    var addr = String(c.address || '').trim();
    return addr || '';
  }

  function mapsRouteUrl(c) {
    var dest = mapsRouteDestination(c);
    if (!dest) return '';
    return (
      'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(dest) +
      '&travelmode=driving'
    );
  }

  function routeActionHtml(c, opts) {
    opts = opts || {};
    var url = mapsRouteUrl(c);
    if (!url) return '';
    var cls = opts.className || 'fk-card-action';
    return (
      '<a class="' +
      esc(cls) +
      '" href="' +
      esc(url) +
      '" target="_blank" rel="noopener" title="Abrir ruta en Google Maps (tiempo y trayectoria)">' +
      (opts.icon !== false
        ? '<span class="fk-mini-ico fk-mini-ico--pin" aria-hidden="true"></span>'
        : '') +
      (opts.label || 'Ruta') +
      '</a>'
    );
  }

  /** Botones Ruta en la ficha (Info + Ubicación): mismo Maps que en tarjetas. */
  function syncCustRouteButton() {
    var saved = null;
    if (state.editingCustomerId) {
      saved = (state.customers || []).find(function (x) {
        return x.id === state.editingCustomerId;
      });
    }
    var latEl = $('fkCustLat');
    var lngEl = $('fkCustLng');
    var addrEl = $('fkCustAddress');
    var lat = parseNum(latEl && latEl.value);
    var lng = parseNum(lngEl && lngEl.value);
    var c = {
      lat: isFinite(lat) ? lat : saved && saved.lat,
      lng: isFinite(lng) ? lng : saved && saved.lng,
      address:
        (addrEl && String(addrEl.value || '').trim()) ||
        (saved && saved.address) ||
        ''
    };
    var url = mapsRouteUrl(c);
    ['fkCustRouteMaps', 'fkCustRouteMapsInfo'].forEach(function (id) {
      var btn = $(id);
      if (!btn) return;
      if (!url) {
        btn.hidden = true;
        btn.removeAttribute('href');
        return;
      }
      btn.hidden = false;
      btn.href = url;
    });
  }

  async function refreshAfterTrafficChange() {
    var d = data();
    if (!d || !state.client || !state.orgId || !state.paso3Ok) {
      renderActivities();
      renderStats();
      return;
    }
    try {
      state.activities = await d.listActivities(state.client, state.orgId);
    } catch (e) {
      /* keep optimistic local state */
    }
    if (state.editingCustomerId) {
      renderCustomerHistory(state.editingCustomerId);
      renderCustomerActivitiesSummary(state.editingCustomerId);
      renderCustomerOpportunities(state.editingCustomerId);
    }
    renderClientActResume();
    renderActivities();
    renderStats();
    var calPane = $('fkActPaneCal');
    if (calPane && !calPane.hidden) renderCalendar();
  }

  async function applyActivityTraffic(activityId, status) {
    var d = data();
    var appMsg = $('fkAppMsg');
    if (!d || !state.client || !activityId || !status) return false;
    var act = (state.activities || []).find(function (x) {
      return x.id === activityId;
    });
    var prev = act ? act.traffic_status : null;
    if (act) act.traffic_status = status;
    if (status === 'done') openHowModal(activityId);
    renderActivities();
    renderStats();
    try {
      await d.updateActivityTraffic(state.client, activityId, status);
      showMsg(appMsg, 'ok', 'Semáforo actualizado.');
      await refreshAfterTrafficChange();
      return true;
    } catch (err) {
      if (act) act.traffic_status = prev || 'todo';
      if (status === 'done') closeHowModal();
      renderActivities();
      renderStats();
      showMsg(appMsg, 'err', err.message || 'No se pudo actualizar');
      return false;
    }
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
      if (v && /^(cards|cal|kanban|table)$/.test(v)) state.actView = v;
      if (v === 'map' || v === 'live') state.actView = 'cards';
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
    if (iso == null || iso === '') return 'Sin fecha';
    var key = activityDateKey(iso);
    if (!key) return 'Sin fecha';
    var p = key.split('-');
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return esc(String(iso));
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  /** Pipeline corto: 5 etapas. negotiation→proposal, paused→developing. */
  function normalizeOppStage(stage) {
    var s = stage || 'identified';
    if (s === 'negotiation') return 'proposal';
    if (s === 'paused') return 'developing';
    return s;
  }

  function oppStageLabel(stage) {
    var map = {
      identified: 'Identificada',
      developing: 'En desarrollo',
      proposal: 'Propuesta',
      won: 'Ganada',
      lost: 'Perdida'
    };
    return map[normalizeOppStage(stage)] || 'Identificada';
  }

  function oppStages() {
    return ['identified', 'developing', 'proposal', 'won', 'lost'];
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
    sel.innerHTML = state.orgs
      .map(function (o) {
        return (
          '<option value="' +
          esc(o.id) +
          '"' +
          (o.id === state.orgId ? ' selected' : '') +
          '>' +
          esc(o.name) +
          '</option>'
        );
      })
      .join('');
    /*
      Empresa activa = con qué organización trabajas (clientes, agenda, opps).
      No es presupuesto. El representante no cambia de empresa → se oculta.
      Con una sola empresa tampoco hace falta el menú (salvo Admin NutriPlant).
    */
    var role = roleInActiveOrg();
    var needSwitch =
      role !== 'seller' && (state.isPlatformAdmin || state.orgs.length > 1);
    wrap.hidden = !needSwitch;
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
    if (title) title.textContent = editing ? 'Ficha del cliente' : 'Alta de cliente / prospecto';
    if (hint) {
      hint.textContent = editing
        ? 'Cliente seleccionado.'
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
    setCustTab(state.editingCustomerId ? state.custTab || 'timeline' : 'info');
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
    renderCustomers();
  }

  function fillCustomerForm(c) {
    if (!c) return;
    state.editingCustomerId = c.id;
    state.custTab = state.custTab || 'timeline';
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
    renderCustomerOpportunities(c.id);
    renderCustomerActivitiesSummary(c.id);
    setCustTab(state.custTab || 'timeline');
  }

  function openCustomerEditor(customerId, opts) {
    opts = opts || {};
    var c = (state.customers || []).find(function (x) {
      return x.id === customerId;
    });
    if (!c) {
      showMsg($('fkAppMsg'), 'warn', 'No encontré esa ficha.');
      return;
    }
    openPanel('clientes');
    state.custTab = opts.tab || 'timeline';
    fillCustomerForm(c);
    openCustomerFormPanel({ focusName: false });
    if (state.custTab === 'timeline') {
      setCustTab('timeline');
      var hist = $('fkCustHistory');
      if (hist && hist.scrollIntoView) {
        setTimeout(function () {
          hist.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  }

  function openCustomerHistory(customerId) {
    openCustomerEditor(customerId, { tab: 'timeline' });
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
    var selectedId = state.editingCustomerId || '';
    box.innerHTML =
      '<div class="fk-act-table-wrap fk-cust-table-wrap">' +
        '<table class="fk-act-table fk-cust-table">' +
          '<thead><tr>' +
            '<th class="fk-cust-th--select">Sel.</th>' +
            '<th>Nombre</th><th>Clase</th><th>Contacto</th><th>Representante</th>' +
            '<th class="fk-cust-th--agenda">Ir a</th>' +
          '</tr></thead>' +
          '<tbody>' +
            customers
              .map(function (c) {
                var badge = c.commercial_class === 'client' ? 'client' : 'prospect';
                var label = c.commercial_class === 'client' ? 'Cliente' : 'Prospecto';
                var isOn = selectedId && selectedId === c.id;
                return (
                  '<tr class="fk-cust-row' +
                  (isOn ? ' is-selected' : '') +
                  '" data-customer-id="' +
                  esc(c.id) +
                  '" data-fk-select-customer="' +
                  esc(c.id) +
                  '" tabindex="0" role="button" aria-pressed="' +
                  (isOn ? 'true' : 'false') +
                  '" title="Seleccionar cliente">' +
                    '<td class="fk-act-td fk-cust-td--select">' +
                      '<button type="button" class="fk-cust-select' +
                      (isOn ? ' is-on' : '') +
                      '" data-fk-select-customer="' +
                      esc(c.id) +
                      '" aria-label="' +
                      (isOn ? 'Cliente seleccionado' : 'Seleccionar cliente') +
                      '" aria-pressed="' +
                      (isOn ? 'true' : 'false') +
                      '">' +
                      (isOn ? '✓' : '') +
                      '</button>' +
                    '</td>' +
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
                      '<div class="fk-cust-jump">' +
                        '<button type="button" class="fk-cust-agenda-link" data-fk-open-customer-acts="' +
                        esc(c.id) +
                        '" title="Abrir agenda de este cliente">Agenda →</button>' +
                        '<button type="button" class="fk-cust-agenda-link" data-fk-open-customer-opps="' +
                        esc(c.id) +
                        '" title="Abrir oportunidades de este cliente">Oportunidades →</button>' +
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
      ' fichas · toca una fila o Sel. para ver la ficha abajo</p>';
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

  function catCodeFromSelect(selId) {
    var cat = $(selId);
    if (!cat || cat.selectedIndex < 0) return '';
    var opt = cat.options[cat.selectedIndex];
    return opt ? opt.getAttribute('data-code') || '' : '';
  }

  function activityCatCode() {
    return catCodeFromSelect('fkActCategory');
  }

  function syncMoneyBox(opts) {
    opts = opts || {};
    var box = $(opts.boxId);
    if (!box) return;
    var code = catCodeFromSelect(opts.catId);
    var isSale = code === 'sale';
    var isCollect = code === 'collection' || code === 'cobranza';
    box.hidden = !(isSale || isCollect);
    box.classList.toggle('fk-sale-box--collect', isCollect);
    var title = $(opts.titleId);
    var amountLabel = $(opts.amountLabelId);
    var statusWrap = $(opts.statusWrapId);
    var hint = $(opts.hintId);
    if (title) title.textContent = isCollect ? 'Cobranza · saldo' : 'Estimado de venta';
    if (amountLabel) {
      amountLabel.textContent = isCollect ? 'Saldo' : 'Monto estimado';
    }
    if (statusWrap) statusWrap.hidden = !isSale;
    if (hint) hint.hidden = !isSale;
  }

  function toggleSaleFields() {
    syncMoneyBox({
      boxId: 'fkSaleFields',
      catId: 'fkActCategory',
      titleId: 'fkSaleBoxTitle',
      amountLabelId: 'fkSaleAmountLabel',
      statusWrapId: 'fkSaleStatusWrap',
      hintId: 'fkSaleHint'
    });
  }

  function toggleEditSaleFields() {
    syncMoneyBox({
      boxId: 'fkEditSaleFields',
      catId: 'fkEditCategory',
      titleId: 'fkEditSaleBoxTitle',
      amountLabelId: 'fkEditSaleAmountLabel',
      statusWrapId: 'fkEditSaleStatusWrap',
      hintId: 'fkEditSaleHint'
    });
  }

  function closeCardMenus() {
    document.querySelectorAll('.fk-card-more__menu').forEach(function (m) {
      m.hidden = true;
    });
    document.querySelectorAll('.fk-smart-card.is-menu-open').forEach(function (c) {
      c.classList.remove('is-menu-open');
    });
    document.querySelectorAll('[data-fk-card-menu]').forEach(function (btn) {
      btn.setAttribute('aria-expanded', 'false');
    });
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
      : sortByAgendaDate(
          dayScopedList(base).filter(function (a) {
            return activityMatchesTraffic(a, activeTrafficFilter());
          })
        );
    if (!emptyMsg && !list.length) {
      state.agendaPage = 1;
      if (state.agendaUnscheduled) {
        emptyMsg =
          'No hay actividades sin agendar. Al cerrar una actividad puedes dejar la próxima acción sin fecha.';
      } else if (state.agendaShowAll && activeTrafficFilter() !== 'all') {
        emptyMsg = 'Sin actividades en este semáforo. Toca Totales o cambia el filtro.';
      } else if (state.agendaShowAll) {
        emptyMsg = 'No hay actividades todavía.';
      } else if (opsDateFilterApplies() && activeTrafficFilter() !== 'all') {
        emptyMsg =
          'Sin actividades en este semáforo el ' +
          formatOpsDateLong(state.opsDate || todayIso()) +
          '. Toca Totales o cambia de día.';
      } else if (opsDateFilterApplies()) {
        emptyMsg =
          'Sin actividades el ' +
          formatOpsDateLong(state.opsDate || todayIso()) +
          '. Usa las flechas, Hoy, Todos o Sin agendar.';
      } else {
        emptyMsg = 'No hay actividades en este semáforo. Toca Totales para ver todas.';
      }
    }
    if (emptyMsg) setAgendaListCount(0);
    else setAgendaListCount(list.length);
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
    if (state.agendaUnscheduled) {
      return src.filter(function (a) {
        return !activityDateKey(a.activity_date);
      });
    }
    if (state.agendaShowAll) return src.slice();
    if (!state.opsDate) state.opsDate = todayIso();
    var day = activityDateKey(state.opsDate);
    if (!day) return src;
    return src.filter(function (a) {
      return activityDateKey(a.activity_date) === day;
    });
  }

  function periodScopedList(list) {
    var src = list || activityBaseList();
    /* Todos / Sin agendar mandan en cualquier vista (también calendario). */
    if (state.agendaUnscheduled) {
      return src.filter(function (a) {
        return !activityDateKey(a.activity_date);
      });
    }
    if (state.agendaShowAll) return src.slice();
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
        var key = activityDateKey(a.activity_date);
        if (!key) return false;
        var p = key.split('-');
        return p.length === 3 && Number(p[0]) === y && Number(p[1]) === m;
      });
    }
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
    openActivityTab('list');
  }

  function refreshOpsAgenda() {
    if (!state.opsDate) state.opsDate = todayIso();
    state.agendaPage = 1;
    state.calDayPage = 1;
    state.calPeriodPage = 1;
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
    } else {
      if (state.actView === 'map' || state.actView === 'live') state.actView = 'cards';
      openActivityTab('list');
      renderActivities();
    }
  }

  function syncActWorkspace(fullList, emptyMsg) {
    var list = fullList || filteredAgendaList();
    var cards = $('fkActCards');
    var kanban = $('fkActKanban');
    var table = $('fkActivityList');
    var view = state.actView || 'cards';
    if (view === 'map') view = 'cards';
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

  function setAgendaListCount(n) {
    var el = $('fkOpsDayCount');
    if (!el) return;
    var total = Number(n) || 0;
    if (!total) {
      el.textContent = '';
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.textContent = total + (total === 1 ? ' actividad' : ' actividades');
  }

  function renderSmartCards(list) {
    var box = $('fkActCards');
    if (!box) return;
    var pageInfo = paginateList(list || [], state.agendaPage, state.pageSize);
    state.agendaPage = pageInfo.page;
    setAgendaListCount(pageInfo.total);
    if (!pageInfo.total) {
      box.innerHTML =
        '<p class="fk-muted">' +
        (state.agendaShowAll
          ? 'Sin actividades con estos filtros.'
          : 'Sin actividades el ' + esc(formatOpsDateLong(state.opsDate || todayIso())) + '.') +
        '</p>';
      return;
    }
    var cardsHtml = pageInfo.items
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
                quickSemaforoHtml(a, { compact: true }) +
                '<div class="fk-smart-card__actions">' +
                resultActionHtml(a) +
                (a.traffic_status !== 'done'
                  ? '<button type="button" class="fk-card-action fk-card-action--done" data-fk-mark-done="' +
                    esc(a.id) +
                    '">Hecha</button>'
                  : '') +
                routeActionHtml(c) +
                (c && c.phone
                  ? '<a class="fk-card-action" href="tel:' +
                    esc(c.phone) +
                    '"><span class="fk-mini-ico fk-mini-ico--phone" aria-hidden="true"></span>Llamar</a>'
                  : '') +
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
              '</div>' +
            '</article>'
          );
        })
        .join('');
    /* El conteo va en la daybar; paginador solo si hay más de una página. */
    box.innerHTML =
      (pageInfo.pages > 1
        ? '<div class="fk-smart-cards__pager">' +
          pagerHtml('agenda', pageInfo) +
          '</div>'
        : '') +
      '<div class="fk-smart-cards__grid">' +
      cardsHtml +
      '</div>';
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
          '<div class="fk-kanban__col fk-kanban__col--' +
          esc(col.key) +
          '">' +
            '<h3 class="fk-kanban__title">' +
            '<span class="fk-kanban__dot" aria-hidden="true"></span>' +
            esc(col.label) +
            ' <span class="fk-kanban__count">' +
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
      var done = (a.traffic_status || '') === 'done';
      var cust =
        a.customer_id &&
        (state.customers || []).find(function (x) {
          return x.id === a.customer_id;
        });
      var routeLink = routeActionHtml(cust, {
        className: 'fk-btn fk-btn--ghost fk-drawer__btn',
        label: 'Ruta en Maps',
        icon: false
      });
      actions.innerHTML =
        '<div class="fk-drawer__actions-grid">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fk-open-activity="' +
          esc(a.id) +
          '">Editar completa</button>' +
          (a.customer_id
            ? '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fk-edit-customer="' +
              esc(a.customer_id) +
              '">Ficha cliente</button>'
            : '<span class="fk-drawer__btn-spacer" aria-hidden="true"></span>') +
          (routeLink || '<span class="fk-drawer__btn-spacer" aria-hidden="true"></span>') +
          (done
            ? '<button type="button" class="fk-btn fk-btn--cta fk-drawer__btn fk-drawer__btn--primary" data-fk-how="' +
              esc(a.id) +
              '">Qué pasó</button>'
            : '<button type="button" class="fk-btn fk-btn--cta fk-drawer__btn fk-drawer__btn--primary" data-fk-mark-done="' +
              esc(a.id) +
              '">Marcar realizada</button>') +
        '</div>';
    }
    drawer.hidden = false;
  }

  function closeActivityDrawer() {
    var drawer = $('fkDrawer');
    if (drawer) drawer.hidden = true;
    state.drawerActivityId = null;
  }

  function syncHowFollowUi() {
    var form = $('fkHowForm');
    var wrap = $('fkHowDateWrap');
    var dateEl = $('fkHowDate');
    if (!form || !wrap) return;
    var followEl = form.querySelector('input[name="fkHowFollow"]:checked');
    var mode = followEl ? followEl.value : 'no';
    wrap.hidden = mode !== 'date';
    if (mode === 'date' && dateEl && !dateEl.value) dateEl.value = todayIso();
  }

  function openHowModal(activityId) {
    var modal = $('fkHowModal');
    var form = $('fkHowForm');
    var a = (state.activities || []).find(function (x) {
      return x.id === activityId;
    });
    if ($('fkHowActivityId')) $('fkHowActivityId').value = activityId || '';
    if ($('fkHowResult')) {
      $('fkHowResult').value = activityResultNote(a) || String((a && a.result_text) || '');
    }
    if ($('fkHowNext')) $('fkHowNext').value = '';
    if ($('fkHowDate')) $('fkHowDate').value = todayIso();
    if (form) {
      var objRadios = form.querySelectorAll('input[name="fkHowObjective"]');
      objRadios.forEach(function (r) {
        r.checked = a && a.objective_result ? r.value === a.objective_result : false;
      });
      var oppNo = form.querySelector('input[name="fkHowOpp"][value="no"]');
      if (oppNo) oppNo.checked = true;
      var followNo = form.querySelector('input[name="fkHowFollow"][value="no"]');
      if (followNo) followNo.checked = true;
    }
    syncHowFollowUi();
    var title = $('fkHowTitle');
    if (title) title.textContent = activityResultNote(a) ? 'Qué se realizó' : 'Actividad realizada';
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
    var unschedBtn = $('fkOpsUnscheduled');
    var allBtn = $('fkOpsShowAll');
    if (!state.opsDate) state.opsDate = todayIso();
    if (unschedBtn) unschedBtn.classList.toggle('is-on', !!state.agendaUnscheduled);
    if (allBtn) allBtn.classList.toggle('is-on', !!state.agendaShowAll && !state.agendaUnscheduled);
    if (el) {
      el.textContent = state.agendaUnscheduled
        ? 'Sin agendar'
        : state.agendaShowAll
          ? 'Todos los días'
          : formatOpsDateLong(state.opsDate);
    }
    var impact = document.querySelector('.fk-ops-impact-line');
    var barVisible = opsDayBarVisible();
    if (bar) {
      bar.hidden = !barVisible;
      bar.classList.toggle(
        'is-today',
        !state.agendaUnscheduled &&
          !state.agendaShowAll &&
          activityDateKey(state.opsDate) === todayIso()
      );
      bar.classList.toggle('is-all', !!state.agendaShowAll && !state.agendaUnscheduled);
      bar.classList.toggle('is-unscheduled', !!state.agendaUnscheduled);
    }
    if (impact) impact.hidden = !barVisible;
    var dayLabel = $('fkOpsDayLabel');
    if (dayLabel) {
      var isSeller = roleInActiveOrg() === 'seller';
      var traffic = activeTrafficFilter();
      var trafficHint =
        traffic === 'todo'
          ? ' · solo por hacer'
          : traffic === 'overdue'
            ? ' · solo vencidas'
            : traffic === 'done'
              ? ' · solo realizadas'
              : traffic === 'in_progress'
                ? ' · solo en proceso'
                : '';
      dayLabel.textContent = state.agendaUnscheduled
        ? 'Cola sin fecha' + trafficHint
        : state.agendaShowAll
          ? 'Todas las actividades' + trafficHint
          : (isSeller
              ? 'Mi agenda'
              : state.agendaScope === 'team'
                ? 'Agenda del equipo'
                : 'Mi agenda') + trafficHint;
    }
  }

  function clearAgendaScopeModes() {
    state.agendaUnscheduled = false;
    state.agendaShowAll = false;
  }

  function shiftOpsDate(delta) {
    clearAgendaScopeModes();
    if (!state.opsDate) state.opsDate = todayIso();
    var p = activityDateKey(state.opsDate).split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + delta);
    state.opsDate = isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
    syncOpsAndCalendarDates({ from: 'ops' });
    refreshOpsAgenda();
  }

  function goOpsDateToday() {
    clearAgendaScopeModes();
    state.opsDate = todayIso();
    syncOpsAndCalendarDates({ from: 'ops' });
    refreshOpsAgenda();
  }

  function setAgendaShowAll() {
    state.agendaShowAll = true;
    state.agendaUnscheduled = false;
    state.agendaPage = 1;
    state.calPeriodPage = 1;
    /* “Todos” = todos los días y todos los semáforos (si no, falta la realizada). */
    state.trafficFilter = 'all';
    state.calendarTrafficFilter = 'all';
    document.querySelectorAll('[data-fk-traffic-filter]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-traffic-filter') === 'all');
    });
    document.querySelectorAll('[data-fk-cal-traffic]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-cal-traffic') === 'all');
    });
    refreshActiveOpsView();
  }

  function toggleUnscheduledAgenda() {
    state.agendaUnscheduled = !state.agendaUnscheduled;
    if (state.agendaUnscheduled) state.agendaShowAll = false;
    state.agendaPage = 1;
    refreshActiveOpsView();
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
  }

  function homeActRowHtml(a, opts) {
    opts = opts || {};
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '—';
    var undated = !activityDateKey(a.activity_date);
    var when = undated
      ? 'Sin fecha'
      : opts.showDate
        ? formatActDate(a.activity_date) + (time !== '—' ? ' · ' + time : '')
        : time;
    return (
      '<article class="fk-home-row" data-activity-id="' +
      esc(a.id) +
      '">' +
        '<button type="button" class="fk-home-row__hit" data-fk-drawer="' +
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
        '</button>' +
        '<button type="button" class="fk-btn fk-btn--cta fk-home-row__done" data-fk-mark-done="' +
        esc(a.id) +
        '" title="Marcar realizada">Hecha</button>' +
      '</article>'
    );
  }

  function homeAgendaRangeEnd(scope, today) {
    var p = String(today || todayIso()).split('-');
    var y = Number(p[0]);
    var m = Number(p[1]);
    var d = Number(p[2]);
    if (scope === 'today') return today;
    if (scope === 'week') {
      var start = weekStartMonday(today);
      var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      return isoFromParts(end.getFullYear(), end.getMonth() + 1, end.getDate());
    }
    if (scope === 'month') {
      var last = new Date(y, m, 0).getDate();
      return isoFromParts(y, m, last);
    }
    return null;
  }

  function homeAgendaTitle(scope) {
    if (scope === 'week') return 'Mi agenda · semana';
    if (scope === 'month') return 'Mi agenda · mes';
    if (scope === 'all') return 'Mi agenda · pendiente';
    return 'Mi agenda · hoy';
  }

  function homeAgendaHint(scope) {
    if (scope === 'week') return 'Lo que resta de esta semana (sin realizadas ni días pasados).';
    if (scope === 'month') return 'Lo que resta de este mes (sin realizadas ni días pasados).';
    if (scope === 'all') return 'Todo lo pendiente por hacer (incluye sin agendar).';
    return 'Pendientes de hoy (sin las ya realizadas).';
  }

  function setHomeAgendaScope(scope) {
    if (scope !== 'today' && scope !== 'week' && scope !== 'month' && scope !== 'all') scope = 'today';
    state.homeAgendaScope = scope;
    document.querySelectorAll('[data-fk-home-agenda]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-home-agenda') === scope;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var title = $('fkHomeAgendaTitle');
    if (title) title.textContent = homeAgendaTitle(scope);
    var hint = $('fkHomeAgendaHint');
    if (hint) hint.textContent = homeAgendaHint(scope);
    renderHomeToday();
  }

  function homeOpenActivitiesList() {
    var today = todayIso();
    var scope = state.homeAgendaScope || 'today';
    var end = homeAgendaRangeEnd(scope, today);
    return visibleActivities()
      .filter(function (a) {
        if ((a.traffic_status || '') === 'done') return false;
        var key = activityDateKey(a.activity_date);
        if (scope === 'all') {
          if (!key) return true;
          return key >= today;
        }
        if (!key) return false;
        if (key < today) return false;
        if (scope === 'today') return key === today;
        return key <= end;
      })
      .sort(function (a, b) {
        var ka = activityDateKey(a.activity_date) || '9999-99-99';
        var kb = activityDateKey(b.activity_date) || '9999-99-99';
        if (ka !== kb) return ka.localeCompare(kb);
        return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
      });
  }

  function renderHomeToday() {
    var box = $('fkHomeTodayList');
    if (!box) return;
    var scope = state.homeAgendaScope || 'today';
    var title = $('fkHomeAgendaTitle');
    if (title) title.textContent = homeAgendaTitle(scope);
    var hint = $('fkHomeAgendaHint');
    if (hint) hint.textContent = homeAgendaHint(scope);
    document.querySelectorAll('[data-fk-home-agenda]').forEach(function (btn) {
      var on = btn.getAttribute('data-fk-home-agenda') === scope;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var list = homeOpenActivitiesList();
    var showDate = scope !== 'today';
    var limit = scope === 'today' ? 8 : 10;
    if (!list.length) {
      var emptyMsg =
        scope === 'today'
          ? 'Nada pendiente para hoy.'
          : scope === 'week'
            ? 'Nada pendiente en lo que resta de la semana.'
            : scope === 'month'
              ? 'Nada pendiente en lo que resta del mes.'
              : 'Nada pendiente por hacer.';
      box.innerHTML =
        '<p class="fk-muted">' +
        emptyMsg +
        '</p>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-panel-jump="actividades">Programar actividad</button>';
      return;
    }
    box.innerHTML = list.slice(0, limit).map(function (a) {
      return homeActRowHtml(a, { showDate: showDate });
    }).join('') +
      (list.length > limit
        ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" id="fkHomeAgendaMore" data-fk-panel-jump="actividades">Ver ' +
          (list.length - limit) +
          ' más en agenda</button>'
        : '');
  }

  function renderSmartPending() {
    var box = $('fkHomeSmart');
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
  }

  function monthBounds(which) {
    var now = new Date();
    var y = now.getFullYear();
    if (which === 'year') {
      return {
        start: isoFromParts(y, 1, 1),
        end: isoFromParts(y, 12, 31),
        label: String(y),
        titleLabel: String(y)
      };
    }
    var m = now.getMonth();
    if (which === 'prev') {
      m -= 1;
      if (m < 0) {
        m = 11;
        y -= 1;
      }
    }
    var start = isoFromParts(y, m + 1, 1);
    var lastDay = new Date(y, m + 1, 0).getDate();
    var end = isoFromParts(y, m + 1, lastDay);
    var names = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    return {
      start: start,
      end: end,
      label: names[m] + ' ' + y,
      titleLabel: names[m].charAt(0).toUpperCase() + names[m].slice(1) + ' ' + y
    };
  }

  function formatMoneyIntel(amount, currency) {
    var n = Number(amount);
    if (!isFinite(n)) n = 0;
    var cur = currency || 'USD';
    try {
      return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: cur === 'MXN' ? 'MXN' : 'USD',
        maximumFractionDigits: 0
      }).format(n);
    } catch (e) {
      return (cur === 'MXN' ? 'MXN ' : 'USD ') + String(Math.round(n));
    }
  }

  /** Métricas: montos largos en forma corta (1M, 250K) para que quepan. */
  function formatMoneyIntelCompact(amount, currency) {
    var n = Number(amount);
    if (!isFinite(n)) n = 0;
    var cur = currency === 'MXN' ? 'MXN' : 'USD';
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 1000000) {
      var m = abs / 1000000;
      return sign + cur + ' ' + (m >= 10 || m === Math.floor(m) ? String(Math.round(m)) : m.toFixed(1)) + 'M';
    }
    if (abs >= 10000) {
      var k = abs / 1000;
      return sign + cur + ' ' + (k === Math.floor(k) ? String(Math.round(k)) : k.toFixed(1)) + 'K';
    }
    return formatMoneyIntel(n, cur);
  }

  function daysBetweenIso(fromIso, toIso) {
    var a = activityDateKey(fromIso).split('-');
    var b = activityDateKey(toIso || todayIso()).split('-');
    if (a.length !== 3 || b.length !== 3) return 0;
    var d0 = new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
    var d1 = new Date(Number(b[0]), Number(b[1]) - 1, Number(b[2]));
    return Math.floor((d1.getTime() - d0.getTime()) / 86400000);
  }

  function intelScopeLabel() {
    var role = roleInActiveOrg();
    if (role === 'seller') {
      var who = personDisplayName(previewSellerUserId() || (state.user && state.user.id));
      return who && who !== '—' ? 'Tu resumen · ' + who : 'Tu resumen personal';
    }
    if (role === 'admin' || role === 'coordinator') return 'Resumen de tu equipo / empresa activa';
    if (role === 'platform') return 'Resumen de la empresa activa (puedes cambiar de empresa arriba)';
    return 'Resumen automático de lo registrado';
  }

  function buildIntelReport(periodKey) {
    var key = periodKey === 'prev' ? 'prev' : periodKey === 'year' ? 'year' : 'month';
    var bounds = monthBounds(key);
    var when = key === 'prev' ? 'El mes pasado' : key === 'year' ? 'Este año' : 'Este mes';
    var actsAll = visibleActivities();
    var monthActs = actsAll.filter(function (a) {
      var d = activityDateKey(a.activity_date);
      return d && d >= bounds.start && d <= bounds.end;
    });
    var clients = {};
    monthActs.forEach(function (a) {
      if (a.customer_id) clients[a.customer_id] = true;
    });
    var quotes = monthActs.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && cat.code === 'quote';
    });
    var sales = monthActs.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && cat.code === 'sale';
    });
    var collections = monthActs.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && (cat.code === 'collection' || cat.code === 'cobranza');
    });
    var pendingClose = sales.filter(function (a) {
      return a.sale_commercial_status === 'pending_close' || a.sale_commercial_status === 'planning';
    });
    /* Logradas = solo concretadas. No mezclar cobranza ni “hecha” sin estado. */
    var closed = sales.filter(function (a) {
      return a.sale_commercial_status === 'closed';
    });
    var estimatedSales = sales.filter(function (a) {
      var st = a.sale_commercial_status;
      if (st === 'closed' || st === 'lost') return false;
      return Number(a.sale_amount) > 0;
    });
    var doneMonth = monthActs.filter(function (a) {
      return a.traffic_status === 'done';
    });
    var achieved = doneMonth.filter(function (a) {
      return a.objective_result === 'achieved';
    });
    var missed = doneMonth.filter(function (a) {
      return a.objective_result === 'missed';
    });
    function sumSale(list) {
      var byCur = { USD: 0, MXN: 0 };
      list.forEach(function (a) {
        var cur = a.sale_currency === 'MXN' ? 'MXN' : 'USD';
        byCur[cur] += Number(a.sale_amount) || 0;
      });
      return byCur;
    }
    function sumOppEst(list) {
      var byCur = { USD: 0, MXN: 0 };
      (list || []).forEach(function (o) {
        var n = Number(o.estimated_amount);
        if (!n) return;
        var cur = o.currency === 'MXN' ? 'MXN' : 'USD';
        byCur[cur] += n;
      });
      return byCur;
    }
    function addMoney(a, b) {
      return { USD: (a.USD || 0) + (b.USD || 0), MXN: (a.MXN || 0) + (b.MXN || 0) };
    }
    function moneyPhrase(sum) {
      var parts = [];
      if (sum.USD) parts.push(formatMoneyIntel(sum.USD, 'USD'));
      if (sum.MXN) parts.push(formatMoneyIntel(sum.MXN, 'MXN'));
      return parts.join(' + ');
    }
    function moneyPhraseCompact(sum) {
      var parts = [];
      if (sum.USD) parts.push(formatMoneyIntelCompact(sum.USD, 'USD'));
      if (sum.MXN) parts.push(formatMoneyIntelCompact(sum.MXN, 'MXN'));
      return parts.join(' + ');
    }
    var pendingSum = sumSale(pendingClose);
    var closedSum = sumSale(closed);
    var collectSum = sumSale(collections);
    var pendingMoney = moneyPhrase(pendingSum);
    var closedMoney = moneyPhrase(closedSum);
    var collectMoney = moneyPhrase(collectSum);
    var quoteDays = state.cfgQuoteFollowDays || 7;
    var staleQuoteDays = Math.max(quoteDays, 7);
    var today = todayIso();
    var openQuotesStale = actsAll.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      if (!cat || cat.code !== 'quote' || a.traffic_status === 'done') return false;
      var d = activityDateKey(a.activity_date);
      if (!d) return false;
      return daysBetweenIso(d, today) >= staleQuoteDays;
    });
    var openDemos = actsAll.filter(function (a) {
      var cat = categoryMeta(a.category_id);
      return cat && cat.code === 'demo' && a.traffic_status !== 'done';
    });
    var visitDays = state.cfgDaysWithoutVisit || 30;
    var staleClients = [];
    visibleCustomers().forEach(function (c) {
      var last = null;
      actsAll.forEach(function (a) {
        if (a.customer_id !== c.id || !a.activity_date) return;
        var d = activityDateKey(a.activity_date);
        if (!last || d > last) last = d;
      });
      if (!last || daysBetweenIso(last, today) >= visitDays) staleClients.push(c);
    });
    var overdue = actsAll.filter(isOverdue);
    var unscheduled = actsAll.filter(function (a) {
      return !activityDateKey(a.activity_date) && a.traffic_status !== 'done';
    });

    var openOpps = [];
    var wonOpps = [];
    var lostOpps = [];
    if (state.paso4Ok) {
      (state.opportunities || []).forEach(function (o) {
        var st = normalizeOppStage(o.stage);
        if (st === 'won') wonOpps.push(o);
        else if (st === 'lost') lostOpps.push(o);
        else openOpps.push(o);
      });
    }
    var oppEstSum = sumOppEst(openOpps);
    var estimatedSum = addMoney(sumSale(estimatedSales), oppEstSum);
    var estimatedMoney = moneyPhrase(estimatedSum);

    /* Solo métricas con valor > 0 (nada de ceros de adorno). */
    var metrics = [];
    function pushMetric(n, label, opts) {
      if (!n) return;
      metrics.push({
        n: String(n),
        label: label,
        money: !!(opts && opts.money)
      });
    }
    pushMetric(monthActs.length, 'Actividades');
    pushMetric(Object.keys(clients).length, 'Clientes atendidos');
    pushMetric(quotes.length, 'Cotizaciones');
    if (estimatedMoney) {
      pushMetric(moneyPhraseCompact(estimatedSum) || estimatedMoney, 'Ventas estimadas', {
        money: true
      });
    }
    if (closedMoney) {
      pushMetric(moneyPhraseCompact(closedSum) || closedMoney, 'Ventas logradas', { money: true });
    } else pushMetric(closed.length, 'Ventas logradas');
    if (collectMoney) {
      pushMetric(moneyPhraseCompact(collectSum) || collectMoney, 'Cobranza / recuperación', {
        money: true
      });
    } else pushMetric(collections.length, 'Cobranza');
    pushMetric(pendingClose.length, 'Ventas por cerrar');
    pushMetric(achieved.length, 'Objetivos logrados');
    pushMetric(missed.length, 'Objetivos no logrados');
    pushMetric(openOpps.length, 'Oportunidades abiertas');
    pushMetric(wonOpps.length, 'Oportunidades ganadas');
    pushMetric(lostOpps.length, 'Oportunidades perdidas');
    pushMetric(unscheduled.length, 'Sin agendar');

    var facts = [];
    if (monthActs.length) {
      facts.push(
        'registraste ' +
          monthActs.length +
          (monthActs.length === 1 ? ' actividad' : ' actividades')
      );
    }
    if (Object.keys(clients).length) {
      facts.push(
        'atendiste a ' +
          Object.keys(clients).length +
          (Object.keys(clients).length === 1 ? ' cliente' : ' clientes')
      );
    }
    if (quotes.length) {
      facts.push(
        'generaste ' + quotes.length + (quotes.length === 1 ? ' cotización' : ' cotizaciones')
      );
    }
    if (estimatedMoney) {
      facts.push('hay ventas estimadas por ' + estimatedMoney);
    }
    if (pendingClose.length) {
      facts.push(
        'tienes ' +
          pendingClose.length +
          (pendingClose.length === 1 ? ' venta pendiente' : ' ventas pendientes') +
          (pendingMoney ? ' por ' + pendingMoney : '')
      );
    }
    if (closed.length || closedMoney) {
      facts.push(
        closedMoney
          ? 'lograste ventas por ' + closedMoney
          : 'lograste ' + closed.length + (closed.length === 1 ? ' venta' : ' ventas')
      );
    }
    if (collectMoney) {
      facts.push('recuperaste en cobranza ' + collectMoney);
    } else if (collections.length) {
      facts.push(
        'registraste ' +
          collections.length +
          (collections.length === 1 ? ' cobranza' : ' cobranzas')
      );
    }
    if (achieved.length || missed.length) {
      var objBits = [];
      if (achieved.length) {
        objBits.push(
          achieved.length +
            (achieved.length === 1 ? ' objetivo logrado' : ' objetivos logrados')
        );
      }
      if (missed.length) {
        objBits.push(
          missed.length +
            (missed.length === 1 ? ' no logrado' : ' no logrados')
        );
      }
      facts.push('en cierres: ' + objBits.join(' y '));
    }
    if (openOpps.length) {
      facts.push(
        'hay ' +
          openOpps.length +
          (openOpps.length === 1 ? ' oportunidad abierta' : ' oportunidades abiertas') +
          ' en pipeline'
      );
    }
    if (wonOpps.length) {
      facts.push(
        'hay ' +
          wonOpps.length +
          (wonOpps.length === 1 ? ' oportunidad ganada' : ' oportunidades ganadas')
      );
    }

    var narrative = '';
    if (!facts.length) {
      narrative =
        when +
        ' aún no hay movimientos con dato útil para resumir. Registra actividades (y cierra con se logró / no se logró) para armar la lectura.';
    } else if (facts.length === 1) {
      narrative = when + ' ' + facts[0] + '.';
    } else {
      narrative =
        when +
        ' ' +
        facts.slice(0, -1).join(', ') +
        ' y ' +
        facts[facts.length - 1] +
        '.';
    }

    var recs = [];
    if (openQuotesStale.length) {
      recs.push({
        text:
          'Tienes ' +
          openQuotesStale.length +
          (openQuotesStale.length === 1 ? ' cotización' : ' cotizaciones') +
          ' sin seguimiento desde hace ' +
          staleQuoteDays +
          ' días o más.',
        action: 'quote'
      });
    }
    if (openDemos.length) {
      recs.push({
        text:
          'Hay ' +
          openDemos.length +
          (openDemos.length === 1 ? ' demostrativa pendiente' : ' demostrativas pendientes') +
          ' de cerrar o evaluar.',
        action: 'demo'
      });
    }
    if (staleClients.length) {
      recs.push({
        text:
          'Tienes ' +
          staleClients.length +
          (staleClients.length === 1 ? ' cliente' : ' clientes') +
          ' sin actividad en los últimos ' +
          visitDays +
          ' días.',
        action: 'stale'
      });
    }
    if (overdue.length) {
      recs.push({
        text:
          'Hay ' +
          overdue.length +
          (overdue.length === 1 ? ' actividad vencida' : ' actividades vencidas') +
          ' por reprogramar.',
        action: 'overdue'
      });
    }
    if (unscheduled.length) {
      recs.push({
        text:
          'Hay ' +
          unscheduled.length +
          (unscheduled.length === 1
            ? ' actividad sin agendar'
            : ' actividades sin agendar') +
          ': ponles fecha o ciérralas.',
        action: 'unscheduled'
      });
    }
    if (openOpps.length && state.paso4Ok) {
      recs.push({
        text:
          'Revisa el pipeline: ' +
          openOpps.length +
          (openOpps.length === 1 ? ' oportunidad abierta' : ' oportunidades abiertas') +
          '.',
        action: 'opps'
      });
    }

    return {
      bounds: bounds,
      empty: !facts.length,
      narrative: narrative,
      metrics: metrics,
      recs: recs
    };
  }

  function renderInteligencia() {
    var scope = $('fkIntelScope');
    var title = $('fkIntelSummaryTitle');
    var narrative = $('fkIntelNarrative');
    var metrics = $('fkIntelMetrics');
    var recs = $('fkIntelRecs');
    if (!narrative || !metrics || !recs) return;
    document.querySelectorAll('[data-fk-intel-period]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-intel-period') === (state.intelPeriod || 'month'));
    });
    if (scope) scope.textContent = intelScopeLabel();
    if (!state.orgId || !state.paso3Ok) {
      if (title) title.textContent = 'Resumen comercial';
      narrative.textContent = !state.orgId
        ? 'Selecciona una empresa para ver el resumen.'
        : 'Falta habilitar actividades (Paso 3) para calcular Inteligencia.';
      metrics.innerHTML = '';
      recs.innerHTML = '';
      return;
    }
    var report = buildIntelReport(state.intelPeriod || 'month');
    if (title) title.textContent = 'Resumen comercial de ' + report.bounds.titleLabel;
    narrative.textContent = report.narrative;
    metrics.innerHTML = report.metrics.length
      ? report.metrics
          .map(function (m) {
            return (
              '<div class="fk-intel-metric' +
              (m.money ? ' fk-intel-metric--money' : '') +
              '" title="' +
              esc(m.n) +
              '"><span class="fk-intel-metric__n">' +
              esc(m.n) +
              '</span><span class="fk-intel-metric__l">' +
              esc(m.label) +
              '</span></div>'
            );
          })
          .join('')
      : '';
    if (!report.recs.length) {
      recs.innerHTML = report.empty
        ? ''
        : '<div class="fk-intel-rec fk-intel-rec--ok"><span>Sin alertas por ahora con lo registrado.</span></div>';
    } else {
      recs.innerHTML = report.recs
        .map(function (r) {
          var btnLabel =
            r.action === 'opps'
              ? 'Ver oportunidades'
              : r.action === 'unscheduled'
                ? 'Ver sin agendar'
                : 'Ver en agenda';
          return (
            '<div class="fk-intel-rec">' +
              '<span>' +
              esc(r.text) +
              '</span>' +
              '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fk-intel-action="' +
              esc(r.action) +
              '">' +
              esc(btnLabel) +
              '</button>' +
            '</div>'
          );
        })
        .join('');
    }
  }

  function renderLiveFeed() {
    /* Live retirado del producto por ahora. */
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
    if ($('fkEditSaleAmount')) {
      $('fkEditSaleAmount').value =
        a.sale_amount != null && a.sale_amount !== '' ? String(a.sale_amount) : '';
    }
    if ($('fkEditSaleCurrency')) $('fkEditSaleCurrency').value = a.sale_currency || 'USD';
    if ($('fkEditSaleStatus')) {
      $('fkEditSaleStatus').value = a.sale_commercial_status || '';
    }
    setEditSemaforo(a.traffic_status || 'todo');
    toggleEditSaleFields();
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
    if (currentPanelName() === 'inteligencia') renderInteligencia();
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

    try {
      state.paso4Ok = await d.opportunitiesTableReady(state.client);
    } catch (e) {
      state.paso4Ok = false;
    }

    state.orgs = await d.listOrganizations(state.client);
    pickOrgId();
    renderOrgSelect();
    renderOrgList();

    state.members = [];
    state.customers = [];
    state.categories = [];
    state.activities = [];
    state.opportunities = [];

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
      if (state.paso4Ok) {
        try {
          state.opportunities = await d.listOpportunities(state.client, state.orgId);
        } catch (e) {
          showMsg(appMsg, 'warn', e.message || 'No se pudieron cargar oportunidades');
        }
      }
    }

    renderMembers();
    renderCustomers();
    if (state.editingCustomerId) {
      renderCustomerHistory(state.editingCustomerId);
      renderCustomerActivitiesSummary(state.editingCustomerId);
      renderCustomerOpportunities(state.editingCustomerId);
    }
    fillActivitySelects();
    applyRoleUi();
    renderActivityFilterBanner();
    renderClientActResume();
    renderActivities();
    renderOportunidades();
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
    return window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
  }

  function setSideOpen(open) {
    var side = $('fkSide');
    var scrim = $('fkSideScrim');
    var menuBtn = $('fkMenuBtn');
    var sideTab = $('fkSideTab');
    if (!side) return;
    side.classList.toggle('is-open', !!open);
    if (scrim) {
      /* Scrim solo en móvil cuando el menú está desplegado */
      var showScrim = !!open && narrowSide();
      scrim.hidden = !showScrim;
      scrim.setAttribute('aria-hidden', showScrim ? 'false' : 'true');
    }
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    }
    if (sideTab) {
      sideTab.setAttribute('aria-expanded', open ? 'true' : 'false');
      sideTab.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    }
  }

  function bindSideDrawer() {
    var side = $('fkSide');
    var menuBtn = $('fkMenuBtn');
    var scrim = $('fkSideScrim');
    if (!side) return;
    function toggleSide(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (!narrowSide()) return;
      setSideOpen(!side.classList.contains('is-open'));
    }
    /* Móvil: riel cerrado → un toque en el lateral lo despliega (sin flechita) */
    side.addEventListener(
      'click',
      function (e) {
        if (!narrowSide()) return;
        if (side.classList.contains('is-open')) return;
        e.preventDefault();
        e.stopPropagation();
        setSideOpen(true);
      },
      true
    );
    if (menuBtn) menuBtn.addEventListener('click', toggleSide);
    if (scrim) {
      scrim.addEventListener('click', function () {
        setSideOpen(false);
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && side.classList.contains('is-open')) setSideOpen(false);
    });
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (narrowSide() && side.classList.contains('is-open')) setSideOpen(false);
      });
    });
    var outBtn = $('fkLogoutBtn');
    if (outBtn) {
      outBtn.addEventListener('click', function () {
        if (narrowSide()) setSideOpen(false);
      });
    }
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
    document.querySelectorAll('[data-fk-home-agenda]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHomeAgendaScope(btn.getAttribute('data-fk-home-agenda') || 'today');
      });
    });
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
    restoreCalPageSize();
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
      state.calDayPage = 1;
      state.calPeriodPage = 1;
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
          state.calDayPage = 1;
          state.calPeriodPage = 1;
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
          state.calDayPage = 1;
          state.calPeriodPage = 1;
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
        state.calDayPage = 1;
        state.calPeriodPage = 1;
        syncOpsAndCalendarDates({ from: 'cal' });
        renderCalendar();
        renderOpsDateLabel();
      });
    }
    document.querySelectorAll('[data-fk-cal-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.calMode = btn.getAttribute('data-fk-cal-mode') || 'month';
        state.calDayPage = 1;
        state.calPeriodPage = 1;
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
        state.calPeriodPage = 1;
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
    async function onCalListClick(e) {
      var pageBtn = e.target.closest('[data-fk-page]');
      if (pageBtn && !pageBtn.disabled) {
        e.preventDefault();
        setListPage(pageBtn.getAttribute('data-fk-page'), pageBtn.getAttribute('data-fk-page-to'));
        return;
      }
      var trafficBtn = e.target.closest('[data-set-traffic]');
      if (trafficBtn) {
        e.preventDefault();
        e.stopPropagation();
        var wrap = trafficBtn.closest('[data-activity-id]');
        if (!wrap) return;
        await applyActivityTraffic(
          wrap.getAttribute('data-activity-id'),
          trafficBtn.getAttribute('data-set-traffic')
        );
        openActivityTab('cal');
        return;
      }
      var howCal = e.target.closest('[data-fk-how]');
      if (howCal) {
        e.preventDefault();
        e.stopPropagation();
        openHowModal(howCal.getAttribute('data-fk-how'));
        return;
      }
      var open = e.target.closest('[data-fk-open-activity]');
      if (open) {
        openActivityEditor(open.getAttribute('data-fk-open-activity'));
      }
    }
    var calDayList = $('fkCalDayList');
    if (calDayList) calDayList.addEventListener('click', onCalListClick);
    var calPeriodList = $('fkCalPeriodList');
    if (calPeriodList) calPeriodList.addEventListener('click', onCalListClick);
    document.querySelectorAll('[data-fk-cal-page-size]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCalPageSize(btn.getAttribute('data-fk-cal-page-size'));
      });
    });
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
    var opsShowAll = $('fkOpsShowAll');
    if (opsShowAll) {
      opsShowAll.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setAgendaShowAll();
      });
    }
    var opsUnsched = $('fkOpsUnscheduled');
    if (opsUnsched) {
      opsUnsched.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleUnscheduledAgenda();
      });
    }
    var actUnsched = $('fkActUnscheduled');
    if (actUnsched) {
      actUnsched.addEventListener('change', function () {
        var dateEl = $('fkActDate');
        if (!dateEl) return;
        if (actUnsched.checked) {
          dateEl.value = '';
          dateEl.disabled = true;
        } else {
          dateEl.disabled = false;
          if (!dateEl.value) dateEl.value = state.opsDate || todayIso();
        }
      });
    }
    var oppNewBtn = $('fkOppNewBtn');
    if (oppNewBtn) {
      oppNewBtn.addEventListener('click', function () {
        if (!state.paso4Ok) {
          showMsg($('fkOppMsg'), 'warn', 'Corre supabase-fieldkya-paso4-oportunidades.sql');
          return;
        }
        openOppForm(null);
      });
    }
    var oppCancel = $('fkOppFormCancel');
    if (oppCancel) oppCancel.addEventListener('click', closeOppForm);
    var oppForm = $('fkOppForm');
    if (oppForm) {
      oppForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var d = data();
        var msg = $('fkOppMsg');
        if (!d || !state.client || !state.user || !state.orgId) return;
        if (!state.paso4Ok) {
          showMsg(msg, 'warn', 'Falta el SQL Paso 4.');
          return;
        }
        try {
          var payload = {
            organization_id: state.orgId,
            customer_id: $('fkOppCustomer').value,
            name: $('fkOppName').value,
            stage: $('fkOppStage').value || 'identified',
            estimated_amount: $('fkOppAmount').value,
            currency: $('fkOppCurrency').value || 'USD',
            next_action: $('fkOppNext').value,
            comments: $('fkOppComments').value,
            responsible_user_id: state.user.id,
            created_by: state.user.id
          };
          if (state.editingOpportunityId) {
            await d.updateOpportunity(state.client, state.editingOpportunityId, payload);
            showMsg(msg, 'ok', 'Oportunidad actualizada.');
          } else {
            await d.createOpportunity(state.client, payload);
            showMsg(msg, 'ok', 'Oportunidad creada.');
          }
          closeOppForm();
          await refreshAll();
          openPanel('oportunidades');
        } catch (err) {
          showMsg(msg, 'err', err.message || 'No se pudo guardar');
        }
      });
    }
    var oppBoard = $('fkOppBoard');
    if (oppBoard) {
      oppBoard.addEventListener('click', function (e) {
        var scrollBtn = e.target.closest('#fkOppScrollPrev, #fkOppScrollNext');
        if (scrollBtn) {
          e.preventDefault();
          var track = $('fkOppBoardTrack');
          if (!track) return;
          var delta = scrollBtn.id === 'fkOppScrollNext' ? 240 : -240;
          track.scrollBy({ left: delta, behavior: 'smooth' });
          setTimeout(function () {
            syncOppBoardScroll(track);
          }, 220);
          return;
        }
        var edit = e.target.closest('[data-fk-edit-opp]');
        if (!edit) return;
        e.preventDefault();
        var id = edit.getAttribute('data-fk-edit-opp');
        var opp = (state.opportunities || []).find(function (o) {
          return o.id === id;
        });
        if (opp) openOppForm(opp);
      });
      oppBoard.addEventListener('change', function (e) {
        var sel = e.target.closest('[data-fk-opp-stage]');
        if (!sel) return;
        moveOpportunityStage(sel.getAttribute('data-fk-opp-stage'), sel.value);
      });
      oppBoard.addEventListener('dragstart', function (e) {
        var card = e.target.closest('.fk-opp-card[data-opportunity-id]');
        if (!card || !e.dataTransfer) return;
        if (e.target.closest('select, .fk-opp-card__stage-wrap, button, a, input')) {
          e.preventDefault();
          return;
        }
        var id = card.getAttribute('data-opportunity-id') || '';
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.setData('application/x-fk-opp', id);
        e.dataTransfer.effectAllowed = 'move';
        card.classList.add('is-dragging');
        oppBoard.classList.add('is-dnd');
      });
      oppBoard.addEventListener('dragend', function (e) {
        var card = e.target.closest('.fk-opp-card');
        if (card) card.classList.remove('is-dragging');
        oppBoard.classList.remove('is-dnd');
        oppBoard.querySelectorAll('.is-dragover').forEach(function (el) {
          el.classList.remove('is-dragover');
        });
      });
      oppBoard.addEventListener('dragover', function (e) {
        var col = e.target.closest('[data-opp-drop-stage]');
        if (!col) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        oppBoard.querySelectorAll('.fk-opp-col.is-dragover').forEach(function (el) {
          if (el !== col.closest('.fk-opp-col')) el.classList.remove('is-dragover');
        });
        var wrap = col.closest('.fk-opp-col') || col;
        wrap.classList.add('is-dragover');
      });
      oppBoard.addEventListener('dragleave', function (e) {
        var col = e.target.closest('.fk-opp-col');
        if (!col) return;
        if (col.contains(e.relatedTarget)) return;
        col.classList.remove('is-dragover');
      });
      oppBoard.addEventListener('drop', function (e) {
        var col = e.target.closest('[data-opp-drop-stage]');
        if (!col || !e.dataTransfer) return;
        e.preventDefault();
        var wrap = col.closest('.fk-opp-col') || col;
        wrap.classList.remove('is-dragover');
        oppBoard.classList.remove('is-dnd');
        var stage = col.getAttribute('data-opp-drop-stage') || wrap.getAttribute('data-opp-drop-stage');
        var id =
          e.dataTransfer.getData('application/x-fk-opp') ||
          e.dataTransfer.getData('text/plain');
        if (!id || !stage) return;
        moveOpportunityStage(id, stage);
      });
    }
    document.addEventListener('click', function (e) {
      var menuBtn = e.target.closest('[data-fk-card-menu]');
      if (menuBtn) {
        e.preventDefault();
        e.stopPropagation();
        var wrap = menuBtn.closest('.fk-card-more');
        var card = menuBtn.closest('.fk-smart-card');
        var menu = wrap && wrap.querySelector('.fk-card-more__menu');
        document.querySelectorAll('.fk-smart-card.is-menu-open').forEach(function (c) {
          if (c !== card) c.classList.remove('is-menu-open');
        });
        document.querySelectorAll('.fk-card-more__menu').forEach(function (m) {
          if (m !== menu) m.hidden = true;
        });
        if (menu) {
          menu.hidden = !menu.hidden;
          menuBtn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
          if (card) card.classList.toggle('is-menu-open', !menu.hidden);
        }
        return;
      }
      if (!e.target.closest('.fk-card-more')) {
        document.querySelectorAll('.fk-card-more__menu').forEach(function (m) {
          m.hidden = true;
        });
        document.querySelectorAll('.fk-smart-card.is-menu-open').forEach(function (c) {
          c.classList.remove('is-menu-open');
        });
      }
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
      if (jump) {
        var panelJump = jump.getAttribute('data-fk-panel-jump');
        var viewJump = jump.getAttribute('data-fk-act-view-jump');
        if (panelJump) {
          openPanel(panelJump);
          if (panelJump === 'actividades' && viewJump) setActView(viewJump);
          else if (panelJump === 'actividades') setActView('cards');
        }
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
      var howBtn = e.target.closest('[data-fk-how]');
      if (howBtn) {
        e.preventDefault();
        e.stopPropagation();
        openHowModal(howBtn.getAttribute('data-fk-how'));
        return;
      }
      var markDone = e.target.closest('[data-fk-mark-done]');
      if (markDone) {
        e.preventDefault();
        e.stopPropagation();
        (async function () {
          var id = markDone.getAttribute('data-fk-mark-done');
          await applyActivityTraffic(id, 'done');
          closeActivityDrawer();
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
      var intelAct = e.target.closest('[data-fk-intel-action]');
      if (intelAct) {
        var ia = intelAct.getAttribute('data-fk-intel-action');
        if (ia === 'opps') {
          openPanel('oportunidades');
          return;
        }
        openPanel('actividades');
        if (ia === 'unscheduled') {
          state.agendaUnscheduled = true;
          state.agendaShowAll = false;
          setTrafficFilter('all');
          setActView('cards');
          return;
        }
        clearAgendaScopeModes();
        if (ia === 'overdue') setTrafficFilter('overdue', { openAgenda: true });
        else if (ia === 'quote' || ia === 'demo') {
          var code = ia === 'demo' ? 'demo' : 'quote';
          var catHit = (state.categories || []).find(function (c) {
            return c.code === code;
          });
          if (catHit) setCategoryFilter(catHit.id, { message: true });
          setActView('cards');
        } else {
          setTrafficFilter('all');
          setActView('cards');
        }
      }
      var custBtn = e.target.closest('[data-fk-edit-customer]');
      if (custBtn) {
        e.preventDefault();
        e.stopPropagation();
        closeCardMenus();
        closeActivityDrawer();
        openCustomerEditor(custBtn.getAttribute('data-fk-edit-customer'));
        return;
      }
      var editBtn = e.target.closest('[data-fk-open-activity]');
      if (editBtn) {
        e.preventDefault();
        e.stopPropagation();
        closeCardMenus();
        closeActivityDrawer();
        openActivityEditor(editBtn.getAttribute('data-fk-open-activity'));
      }
    });
    var howForm = $('fkHowForm');
    if (howForm) {
      howForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var id = $('fkHowActivityId') && $('fkHowActivityId').value;
        var result = $('fkHowResult') && String($('fkHowResult').value || '').trim();
        var nextAction = $('fkHowNext') && String($('fkHowNext').value || '').trim();
        var objectiveEl = howForm.querySelector('input[name="fkHowObjective"]:checked');
        var objective = objectiveEl ? objectiveEl.value : '';
        var createOpp =
          howForm.querySelector('input[name="fkHowOpp"]:checked') &&
          howForm.querySelector('input[name="fkHowOpp"]:checked').value === 'yes';
        var followEl = howForm.querySelector('input[name="fkHowFollow"]:checked');
        var followMode = followEl ? followEl.value : 'no';
        var followDate = $('fkHowDate') && String($('fkHowDate').value || '').trim();
        var d = data();
        if (!d || !state.client || !id || !result) {
          showMsg($('fkAppMsg'), 'warn', 'Escribe qué se realizó.');
          return;
        }
        if (objective !== 'achieved' && objective !== 'missed') {
          showMsg($('fkAppMsg'), 'warn', 'Indica si se logró o no el objetivo.');
          return;
        }
        if (followMode === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(followDate || '')) {
          showMsg($('fkAppMsg'), 'warn', 'Elige la fecha del seguimiento.');
          return;
        }
        if ((followMode === 'date' || followMode === 'unscheduled') && !nextAction) {
          showMsg($('fkAppMsg'), 'warn', 'Escribe qué sigue para crear la actividad.');
          return;
        }
        try {
          var a = (state.activities || []).find(function (x) {
            return x.id === id;
          });
          if (!a) throw new Error('No encontré la actividad.');
          var baseComments = String(a.comments || '').replace(/(?:\n\n)?Resultado:\s*[\s\S]*$/i, '');
          var note = (baseComments ? baseComments + '\n\n' : '') + 'Resultado: ' + result;
          if (followMode === 'no' && nextAction) {
            note += '\nPróxima acción (sin seguimiento): ' + nextAction;
          }
          var oppId = a.opportunity_id || null;
          if (createOpp && state.paso4Ok && a.customer_id) {
            var createdOpp = await d.createOpportunity(state.client, {
              organization_id: state.orgId,
              customer_id: a.customer_id,
              name: a.title || 'Oportunidad · ' + customerName(a.customer_id),
              stage: objective === 'achieved' ? 'developing' : 'identified',
              next_action: nextAction || '',
              comments: result,
              responsible_user_id: a.responsible_user_id || state.user.id,
              created_by: state.user.id
            });
            oppId = createdOpp && createdOpp.id;
          }
          await d.updateActivity(state.client, id, {
            customer_id: a.customer_id,
            category_id: a.category_id,
            traffic_status: 'done',
            interaction_medium: a.interaction_medium,
            title: a.title,
            comments: note,
            result_text: result,
            objective_result: objective,
            opportunity_id: oppId,
            activity_date: a.activity_date,
            activity_time: a.activity_time,
            responsible_user_id: a.responsible_user_id,
            sale_amount: a.sale_amount,
            sale_currency: a.sale_currency,
            sale_volume: a.sale_volume,
            sale_volume_unit: a.sale_volume_unit,
            sale_commercial_status: a.sale_commercial_status
          });
          if (followMode === 'date' || followMode === 'unscheduled') {
            var followTitle = nextAction || 'Seguimiento: ' + (a.title || 'actividad');
            await d.createActivity(state.client, {
              organization_id: state.orgId,
              customer_id: a.customer_id || null,
              category_id: a.category_id,
              traffic_status: 'todo',
              interaction_medium: a.interaction_medium || 'other',
              title: followTitle,
              comments: nextAction ? 'Próxima acción: ' + nextAction : 'Seguimiento de: ' + result,
              unscheduled: followMode === 'unscheduled',
              activity_date: followMode === 'date' ? followDate : null,
              responsible_user_id: a.responsible_user_id || state.user.id,
              created_by: state.user.id,
              opportunity_id: oppId
            });
          }
          var okBits = [
            objective === 'achieved' ? 'Objetivo logrado' : 'Objetivo no logrado'
          ];
          if (createOpp && oppId) okBits.push('oportunidad en pipeline');
          if (followMode === 'date' || followMode === 'unscheduled') {
            okBits.push(
              followMode === 'unscheduled'
                ? 'queda en Sin agendar'
                : 'agendada con fecha'
            );
          }
          showMsg($('fkAppMsg'), 'ok', okBits.join(' · ') + '.');
          closeHowModal();
          await refreshAll();
          if (followMode === 'unscheduled') {
            state.agendaUnscheduled = true;
            state.agendaShowAll = false;
            setTrafficFilter('all');
            openPanel('actividades');
            setActView('cards');
          } else if (createOpp) {
            openPanel('oportunidades');
          } else if (followMode === 'date') {
            setAgendaShowAll();
            openPanel('actividades');
            setActView('cards');
          }
        } catch (err) {
          showMsg($('fkAppMsg'), 'err', err.message || 'No se pudo guardar');
        }
      });
    }
    document.querySelectorAll('[data-fk-how-close]').forEach(function (el) {
      el.addEventListener('click', closeHowModal);
    });
    if (howForm) {
      howForm.querySelectorAll('input[name="fkHowFollow"]').forEach(function (r) {
        r.addEventListener('change', syncHowFollowUi);
      });
    }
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
        if (currentPanelName() === 'inteligencia') renderInteligencia();
      });
    }
    document.querySelectorAll('[data-fk-intel-period]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.intelPeriod = btn.getAttribute('data-fk-intel-period') || 'month';
        renderInteligencia();
      });
    });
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
    var editCat = $('fkEditCategory');
    if (editCat) editCat.addEventListener('change', toggleEditSaleFields);

    var dateInput = $('fkActDate');
    if (dateInput && !dateInput.value) dateInput.value = todayIso();

    var customerList = $('fkCustomerList');
    if (customerList) {
      customerList.addEventListener('click', function (e) {
        var actsBtn = e.target.closest('[data-fk-open-customer-acts]');
        if (actsBtn) {
          e.preventDefault();
          e.stopPropagation();
          openCustomerActivities(actsBtn.getAttribute('data-fk-open-customer-acts'));
          return;
        }
        var oppsBtn = e.target.closest('[data-fk-open-customer-opps]');
        if (oppsBtn) {
          e.preventDefault();
          e.stopPropagation();
          openCustomerOpportunities(oppsBtn.getAttribute('data-fk-open-customer-opps'));
          return;
        }
        var selectEl = e.target.closest('[data-fk-select-customer]');
        if (selectEl) {
          e.preventDefault();
          openCustomerEditor(selectEl.getAttribute('data-fk-select-customer'));
          renderCustomers();
        }
      });
      customerList.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target.closest('tr[data-fk-select-customer]');
        if (!row || e.target.closest('[data-fk-open-customer-acts]')) return;
        e.preventDefault();
        openCustomerEditor(row.getAttribute('data-fk-select-customer'));
        renderCustomers();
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
    bindOpenActivityClicks($('fkCustActsList'));
    var custHistoryAgenda = $('fkCustHistoryAgenda');
    if (custHistoryAgenda) {
      custHistoryAgenda.addEventListener('click', function () {
        var id = custHistoryAgenda.getAttribute('data-customer-id') || state.editingCustomerId;
        if (id) openCustomerActivities(id);
      });
    }
    var custHistoryList = $('fkCustHistoryList');
    if (custHistoryList) {
      custHistoryList.addEventListener('click', function (e) {
        var more = e.target.closest('#fkCustHistoryMore');
        if (!more) return;
        e.preventDefault();
        e.stopPropagation();
        var id = more.getAttribute('data-customer-id') || state.editingCustomerId;
        if (!id) return;
        state.custHistoryShown = (Number(state.custHistoryShown) || 10) + 10;
        renderCustomerHistory(id, { keepPage: true });
      });
    }
    var custPaneActsBtn = $('fkCustPaneActsBtn');
    if (custPaneActsBtn) {
      custPaneActsBtn.addEventListener('click', function () {
        if (state.editingCustomerId) openCustomerActivities(state.editingCustomerId);
      });
    }
    var custPaneOppBtn = $('fkCustPaneOppBtn');
    if (custPaneOppBtn) {
      custPaneOppBtn.addEventListener('click', function () {
        if (state.editingCustomerId) openCustomerOpportunities(state.editingCustomerId);
      });
    }
    var custOppList = $('fkCustOppList');
    if (custOppList) {
      custOppList.addEventListener('click', function (e) {
        var jump = e.target.closest('[data-fk-jump-opp]');
        if (!jump) return;
        e.preventDefault();
        if (state.editingCustomerId) openCustomerOpportunities(state.editingCustomerId);
      });
    }
    document.querySelectorAll('[data-fk-cust-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCustTab(btn.getAttribute('data-fk-cust-tab') || 'info');
      });
    });
    document.addEventListener('click', function (e) {
      var clearOpp = e.target.closest('#fkOppFilterClear');
      if (!clearOpp) return;
      e.preventDefault();
      clearOppCustomerFilter();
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
          await applyActivityTraffic(
            item.getAttribute('data-activity-id'),
            trafficBtn.getAttribute('data-set-traffic')
          );
          return;
        }
        var howCard = e.target.closest('[data-fk-how]');
        if (howCard) {
          e.preventDefault();
          e.stopPropagation();
          openHowModal(howCard.getAttribute('data-fk-how'));
          return;
        }
        var drawerBtn = e.target.closest('[data-fk-drawer]');
        if (drawerBtn) {
          e.preventDefault();
          openActivityDrawer(drawerBtn.getAttribute('data-fk-drawer'));
        }
      });
    }
    var clientResume = $('fkClientActResume');
    if (clientResume) {
      clientResume.addEventListener('click', async function (e) {
        var trafficBtn = e.target.closest('[data-set-traffic]');
        if (trafficBtn) {
          e.preventDefault();
          e.stopPropagation();
          var wrap = trafficBtn.closest('[data-activity-id]');
          if (!wrap) return;
          await applyActivityTraffic(
            wrap.getAttribute('data-activity-id'),
            trafficBtn.getAttribute('data-set-traffic')
          );
          return;
        }
        var howResume = e.target.closest('[data-fk-how]');
        if (howResume) {
          e.preventDefault();
          e.stopPropagation();
          openHowModal(howResume.getAttribute('data-fk-how'));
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
          await applyActivityTraffic(
            item.getAttribute('data-activity-id'),
            trafficBtn.getAttribute('data-set-traffic')
          );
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
          var editCode = catCodeFromSelect('fkEditCategory');
          var isSale = editCode === 'sale';
          var isCollect = editCode === 'collection' || editCode === 'cobranza';
          var withMoney = isSale || isCollect;
          await d.updateActivity(state.client, state.editingActivityId, {
            customer_id: $('fkEditCustomer').value || null,
            category_id: $('fkEditCategory').value,
            traffic_status: ($('fkEditTraffic') && $('fkEditTraffic').value) || 'todo',
            interaction_medium: $('fkEditMedium').value,
            title: $('fkEditTitle').value,
            comments: $('fkEditComments').value,
            activity_date: $('fkEditDate').value,
            activity_time: $('fkEditTime').value || null,
            responsible_user_id: assignee,
            sale_amount: withMoney
              ? ($('fkEditSaleAmount') && $('fkEditSaleAmount').value) || null
              : null,
            sale_currency: withMoney
              ? ($('fkEditSaleCurrency') && $('fkEditSaleCurrency').value) || 'USD'
              : 'USD',
            sale_volume: null,
            sale_volume_unit: '',
            sale_commercial_status: isSale
              ? (($('fkEditSaleStatus') && $('fkEditSaleStatus').value) || null)
              : null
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
          var catCode = activityCatCode();
          var isSale = catCode === 'sale';
          var isCollect = catCode === 'collection' || catCode === 'cobranza';
          var withMoney = isSale || isCollect;
          var unscheduled = !!($('fkActUnscheduled') && $('fkActUnscheduled').checked);
          var savedDate = unscheduled ? null : $('fkActDate').value || todayIso();
          await d.createActivity(state.client, {
            organization_id: state.orgId,
            customer_id: $('fkActCustomer').value || null,
            category_id: $('fkActCategory').value,
            traffic_status: $('fkActTraffic').value,
            interaction_medium: $('fkActMedium').value,
            title: $('fkActTitle').value,
            comments: $('fkActComments').value,
            unscheduled: unscheduled,
            activity_date: savedDate,
            activity_time: $('fkActTime').value || null,
            responsible_user_id: assignee,
            assigned_by: assignedBy,
            created_by: state.user.id,
            sale_amount: withMoney ? $('fkSaleAmount').value : null,
            sale_currency: withMoney ? $('fkSaleCurrency').value : 'USD',
            sale_volume: null,
            sale_volume_unit: '',
            sale_commercial_status: isSale ? ($('fkSaleStatus').value || null) : null
          });
          activityForm.reset();
          if ($('fkActUnscheduled')) $('fkActUnscheduled').checked = false;
          if ($('fkActDate')) {
            $('fkActDate').disabled = false;
            $('fkActDate').value = todayIso();
          }
          setSemaforo('todo');
          $('fkActMedium').value = 'in_person';
          syncTrafficSelectStyle();
          fillActivitySelects();
          closeActSheet();
          showMsg(appMsg, 'ok', unscheduled ? 'Guardada sin agendar.' : 'Actividad guardada.');
          await refreshAll();
          if (unscheduled) {
            state.agendaUnscheduled = true;
            state.agendaShowAll = false;
          } else if (savedDate) {
            clearAgendaScopeModes();
            state.calendarSelectedDate = savedDate;
            var parts = String(savedDate).split('-');
            if (parts.length === 3) {
              state.calendarMonth = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
            }
          }
          if (currentPanelName() !== 'actividades' && currentPanelName() !== 'inicio') {
            openPanel('actividades');
          }
          if (state.actView === 'cal' && !unscheduled) {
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
