(function () {
  'use strict';

  var ADMIN_EMAIL = 'admin@nutriplantpro.com';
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
    map: null,
    mapMarkers: null,
    mapLayers: null,
    mapBase: 'streets',
    previewRole: '',
    previewSellerId: '',
    paso1Ok: false,
    paso2Ok: false,
    paso3Ok: false
  };

  var TITLES = {
    inicio: 'Inicio',
    empresas: 'Empresas',
    equipo: 'Equipo',
    clientes: 'Clientes',
    actividades: 'Actividades'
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

  function previewSellerUserId() {
    if (!(state.isPlatformAdmin && state.previewRole === 'seller')) return null;
    return state.previewSellerId || null;
  }

  function visibleCustomers() {
    var sid = previewSellerUserId();
    if (!sid) return state.customers || [];
    return (state.customers || []).filter(function (c) {
      return c.owner_user_id === sid;
    });
  }

  function visibleActivities() {
    var sid = previewSellerUserId();
    var list = state.activities || [];
    if (!sid) return list;
    var ownedIds = {};
    visibleCustomers().forEach(function (c) {
      ownedIds[c.id] = true;
    });
    return list.filter(function (a) {
      return a.responsible_user_id === sid || (a.customer_id && ownedIds[a.customer_id]);
    });
  }

  function applyRoleUi() {
    var orgCreate = $('fkOrgCreateCard');
    var memberCreate = $('fkMemberCreateCard');
    var ownerWrap = $('fkCustOwnerWrap');
    var previewWrap = $('fkPreviewWrap');
    var realPlatform = !!(state.isPlatformAdmin && !state.previewRole);
    if (orgCreate) orgCreate.hidden = !realPlatform;
    if (memberCreate) memberCreate.hidden = !canManageTeam();
    if (ownerWrap) ownerWrap.hidden = !canManageTeam();
    if (previewWrap) previewWrap.hidden = !state.isPlatformAdmin;
    fillPreviewSellerSelect();
    fillCustomerOwnerSelect();
  }

  function fillPreviewSellerSelect() {
    var sel = $('fkPreviewSeller');
    var roleSel = $('fkPreviewRole');
    if (!sel) return;
    var show = state.isPlatformAdmin && state.previewRole === 'seller';
    sel.hidden = !show;
    if (!show) return;
    var opts = '<option value="">Elegir vendedor…</option>';
    (state.members || []).forEach(function (m) {
      opts +=
        '<option value="' +
        esc(m.user_id) +
        '"' +
        (m.user_id === state.previewSellerId ? ' selected' : '') +
        '>' +
        esc(m.invited_email || m.user_id) +
        ' (' +
        esc(roleLabel(m.role)) +
        ')</option>';
    });
    sel.innerHTML = opts;
    if (roleSel) roleSel.value = state.previewRole || '';
  }

  function fillCustomerOwnerSelect() {
    var sel = $('fkCustOwner');
    if (!sel) return;
    var opts = '<option value="">Yo</option>';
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

  function openPanel(name) {
    document.querySelectorAll('[data-fk-panel]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fk-panel') === name);
    });
    document.querySelectorAll('[data-fk-panel-view]').forEach(function (el) {
      el.classList.toggle('is-on', el.getAttribute('data-fk-panel-view') === name);
    });
    var title = $('fkPanelTitle');
    if (title) title.textContent = TITLES[name] || name;
    if (name === 'inicio') {
      setTimeout(function () {
        ensureMap();
        renderCustomerMap();
      }, 40);
    }
    if (name === 'actividades') {
      renderActivityFilterBanner();
      renderActivities();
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
      zoomControl: true,
      attributionControl: true
    }).setView([23.6, -102.5], 5);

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

  function openCustomerActivities(customerId) {
    state.activityFilterCustomerId = customerId || null;
    var custSel = $('fkActCustomer');
    if (custSel && customerId) custSel.value = customerId;
    openPanel('actividades');
    var appMsg = $('fkAppMsg');
    var c = state.customers.find(function (x) { return x.id === customerId; });
    showMsg(appMsg, 'ok', 'Actividades de: ' + ((c && c.name) || 'cliente'));
  }

  function clearActivityFilter() {
    state.activityFilterCustomerId = null;
    renderActivityFilterBanner();
    renderActivities();
  }

  function renderActivityFilterBanner() {
    var banner = $('fkActivityFilterBanner');
    var text = $('fkActivityFilterText');
    if (!banner) return;
    if (!state.activityFilterCustomerId) {
      banner.hidden = true;
      return;
    }
    var c = state.customers.find(function (x) { return x.id === state.activityFilterCustomerId; });
    banner.hidden = false;
    if (text) {
      text.textContent = 'Filtro del mapa: ' + ((c && c.name) || 'cliente seleccionado');
    }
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
        ? withCoords.length + ' ubicación(es). Hover = nombre · clic = actividades.'
        : 'Sin coordenadas aún. Pon lat/lng al dar de alta el cliente.';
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
      marker.on('click', function () {
        openCustomerActivities(c.id);
      });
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
    return 'Vendedor';
  }

  function trafficLabel(status) {
    if (status === 'done') return 'Hecha';
    if (status === 'in_progress') return 'En proceso';
    return 'Por hacer';
  }

  function isOverdue(a) {
    if (!a || a.traffic_status === 'done') return false;
    if (!a.activity_date) return false;
    var today = new Date();
    var y = today.getFullYear();
    var m = String(today.getMonth() + 1).padStart(2, '0');
    var d = String(today.getDate()).padStart(2, '0');
    return a.activity_date < (y + '-' + m + '-' + d);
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

  function renderCustomers() {
    var box = $('fkCustomerList');
    if (!box) return;
    if (!state.paso2Ok) {
      box.textContent = 'Falta correr el SQL Paso 2 (clientes) en Supabase.';
      return;
    }
    if (!state.orgId) {
      box.textContent = 'Selecciona o crea una empresa.';
      return;
    }
    var customers = visibleCustomers();
    if (state.previewRole === 'seller' && !state.previewSellerId) {
      box.textContent = 'Elige un vendedor en «Probar vista» para ver su cartera.';
      return;
    }
    if (!customers.length) {
      box.textContent = state.previewRole === 'seller'
        ? 'Este vendedor aún no tiene clientes/prospectos asignados.'
        : 'Sin clientes ni prospectos todavía.';
      return;
    }
    box.innerHTML = customers.map(function (c) {
      var badge = c.commercial_class === 'client' ? 'client' : 'prospect';
      var label = c.commercial_class === 'client' ? 'Cliente' : 'Prospecto';
      return (
        '<article class="fk-item">' +
          '<p class="fk-item__title">' +
            esc(c.name) +
            '<span class="fk-badge fk-badge--' + badge + '">' + label + '</span>' +
          '</p>' +
          '<p class="fk-item__meta">' +
            esc(c.key_person_name || 'Sin persona clave') +
            (c.phone ? ' · ' + esc(c.phone) : '') +
            (c.tax_id ? ' · ' + esc(c.tax_id) : '') +
          '</p>' +
        '</article>'
      );
    }).join('');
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

  function renderActivities() {
    var box = $('fkActivityList');
    if (!box) return;
    if (!state.paso3Ok) {
      box.textContent = 'Falta correr el SQL Paso 3 (actividades) en Supabase.';
      return;
    }
    if (!state.orgId) {
      box.textContent = 'Selecciona o crea una empresa.';
      return;
    }
    if (state.previewRole === 'seller' && !state.previewSellerId) {
      box.textContent = 'Elige un vendedor en «Probar vista» para ver sus actividades.';
      return;
    }
    var list = visibleActivities();
    if (state.activityFilterCustomerId) {
      list = list.filter(function (a) {
        return a.customer_id === state.activityFilterCustomerId;
      });
    }
    if (!visibleActivities().length) {
      box.textContent = state.previewRole === 'seller'
        ? 'Este vendedor aún no tiene actividades.'
        : 'Sin actividades todavía.';
      return;
    }
    if (!list.length) {
      box.textContent = 'No hay actividades de este cliente todavía.';
      return;
    }
    box.innerHTML = list.map(function (a) {
      var cat = categoryMeta(a.category_id);
      var overdue = isOverdue(a);
      var trafficClass = overdue ? 'overdue' : a.traffic_status;
      var trafficTxt = overdue ? 'Vencida' : trafficLabel(a.traffic_status);
      return (
        '<article class="fk-item" data-activity-id="' + esc(a.id) + '">' +
          '<p class="fk-item__title">' +
            '<span class="fk-cat-dot" style="background:' + esc((cat && cat.color_hex) || '#64748b') + '"></span>' +
            esc(a.title || 'Actividad') +
            '<span class="fk-badge fk-badge--traffic fk-badge--' + trafficClass + '">' + trafficTxt + '</span>' +
          '</p>' +
          '<p class="fk-item__meta">' +
            esc(cat ? cat.name : 'Categoría') +
            ' · ' + esc(customerName(a.customer_id)) +
            ' · ' + esc(a.activity_date || '') +
            (a.activity_time ? ' ' + esc(String(a.activity_time).slice(0, 5)) : '') +
          '</p>' +
          (a.comments ? '<p class="fk-item__meta">' + esc(a.comments) + '</p>' : '') +
          '<div class="fk-traffic-actions">' +
            '<button type="button" data-set-traffic="todo">Por hacer</button>' +
            '<button type="button" data-set-traffic="in_progress">En proceso</button>' +
            '<button type="button" data-set-traffic="done">Hecha</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderStats() {
    var orgs = $('fkStatOrgs');
    var members = $('fkStatMembers');
    var customers = $('fkStatCustomers');
    var custCount = visibleCustomers().length;
    var acts = visibleActivities();
    if (orgs) orgs.textContent = state.previewRole === 'seller' ? '—' : String(state.orgs.length);
    if (members) members.textContent = state.orgId ? String(state.members.length) : '—';
    if (customers) customers.textContent = state.orgId && state.paso2Ok ? String(custCount) : '—';

    var todo = 0;
    var progress = 0;
    var done = 0;
    var overdue = 0;
    acts.forEach(function (a) {
      if (a.traffic_status === 'done') done += 1;
      else if (isOverdue(a)) overdue += 1;
      else if (a.traffic_status === 'in_progress') progress += 1;
      else todo += 1;
    });
    var stTodo = $('fkStatTodo');
    var stProgress = $('fkStatProgress');
    var stDone = $('fkStatDone');
    var stOverdue = $('fkStatOverdue');
    if (stTodo) stTodo.textContent = state.paso3Ok && state.orgId ? String(todo) : '—';
    if (stProgress) stProgress.textContent = state.paso3Ok && state.orgId ? String(progress) : '—';
    if (stDone) stDone.textContent = state.paso3Ok && state.orgId ? String(done) : '—';
    if (stOverdue) stOverdue.textContent = state.paso3Ok && state.orgId ? String(overdue) : '—';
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
    fillActivitySelects();
    applyRoleUi();
    renderActivityFilterBanner();
    renderActivities();
    renderStats();
    ensureMap();
    renderCustomerMap();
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
    showApp();
    openPanel('inicio');
    await refreshAll();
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

  function bindUi() {
    bindSideDrawer();
    var clearFilter = $('fkActivityFilterClear');
    if (clearFilter) {
      clearFilter.addEventListener('click', function () {
        clearActivityFilter();
        var appMsg = $('fkAppMsg');
        hideMsg(appMsg);
      });
    }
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
      });
    }

    var previewRole = $('fkPreviewRole');
    if (previewRole) {
      previewRole.addEventListener('change', function () {
        state.previewRole = previewRole.value || '';
        if (state.previewRole !== 'seller') state.previewSellerId = '';
        applyRoleUi();
        renderCustomers();
        fillActivitySelects();
        renderActivities();
        renderStats();
        renderCustomerMap();
        var appMsg = $('fkAppMsg');
        if (state.previewRole === 'seller') {
          showMsg(appMsg, 'warn', 'Vista previa vendedor (solo UI). Prueba real = otra cuenta seller.');
        } else if (state.previewRole === 'org_admin') {
          showMsg(appMsg, 'warn', 'Vista previa admin empresa (solo UI).');
        } else {
          hideMsg(appMsg);
        }
      });
    }
    var previewSeller = $('fkPreviewSeller');
    if (previewSeller) {
      previewSeller.addEventListener('change', function () {
        state.previewSellerId = previewSeller.value || '';
        renderCustomers();
        fillActivitySelects();
        renderActivities();
        renderStats();
        renderCustomerMap();
      });
    }

    var actCat = $('fkActCategory');
    if (actCat) actCat.addEventListener('change', toggleSaleFields);

    var dateInput = $('fkActDate');
    if (dateInput && !dateInput.value) dateInput.value = todayIso();

    var list = $('fkActivityList');
    if (list) {
      list.addEventListener('click', async function (e) {
        var btn = e.target.closest('[data-set-traffic]');
        if (!btn) return;
        var item = btn.closest('[data-activity-id]');
        if (!item) return;
        var id = item.getAttribute('data-activity-id');
        var status = btn.getAttribute('data-set-traffic');
        var d = data();
        var appMsg = $('fkAppMsg');
        if (!d || !state.client) return;
        try {
          await d.updateActivityTraffic(state.client, id, status);
          showMsg(appMsg, 'ok', 'Semáforo actualizado.');
          await refreshAll();
        } catch (err) {
          showMsg(appMsg, 'err', err.message || 'No se pudo actualizar');
        }
      });
    }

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
          }
          await d.createCustomer(state.client, {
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
          });
          customerForm.reset();
          $('fkCustClass').value = 'prospect';
          $('fkCustType').value = 'other';
          showMsg(appMsg, 'ok', 'Ficha guardada.');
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
          await d.createActivity(state.client, {
            organization_id: state.orgId,
            customer_id: $('fkActCustomer').value || null,
            category_id: $('fkActCategory').value,
            traffic_status: $('fkActTraffic').value,
            interaction_medium: $('fkActMedium').value,
            title: $('fkActTitle').value,
            comments: $('fkActComments').value,
            activity_date: $('fkActDate').value,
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
          $('fkActTraffic').value = 'todo';
          $('fkActMedium').value = 'other';
          fillActivitySelects();
          showMsg(appMsg, 'ok', 'Actividad guardada.');
          await refreshAll();
          openPanel('actividades');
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
          showApp();
          openPanel('inicio');
          await refreshAll();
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
        showGate();
      });
    }
  });
})();
