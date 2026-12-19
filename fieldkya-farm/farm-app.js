/**
 * FieldKYA Farm — gate (sesión NutriPlant) + UI núcleo.
 */
(function () {
  'use strict';

  var TITLES = {
    inicio: 'Inicio',
    actividades: 'Actividades',
    unidades: 'Unidades de producción',
    inteligencia: 'Inteligencia',
    fertilizacion: 'Riego y fertilización',
    fumigacion: 'Fumigación / foliares',
    culturales: 'Labores culturales',
    monitoreo: 'Monitoreo',
    cosecha: 'Cosecha',
    manoobra: 'Mano de obra',
    otros: 'Otras actividades',
    insumos: 'Mis insumos',
    config: 'Configuración'
  };

  /** Rubros = carpetas del casillero (unidad). Codes = categorías del sistema. */
  var RUBROS = {
    fertilizacion: {
      codes: ['fertilization', 'irrigation'],
      listId: 'fkfRubroListFertilizacion',
      sumId: 'fkfRubroSumFertilizacion',
      chipsId: 'fkfRubroChipsFertilizacion',
      dashId: 'fkfRubroDashFertilizacion',
      label: 'Riego y fertilización',
      seedTitles: [
        'Fertilización semanal',
        'Riego',
        'Fertirriego',
        'Aplicación granular',
        'Corrección foliar'
      ]
    },
    fumigacion: {
      codes: ['phytosanitary'],
      listId: 'fkfRubroListFumigacion',
      sumId: 'fkfRubroSumFumigacion',
      chipsId: 'fkfRubroChipsFumigacion',
      dashId: 'fkfRubroDashFumigacion',
      label: 'Fumigación / foliares',
      seedTitles: [
        'Fumigación preventiva',
        'Foliar insecticida',
        'Foliar fungicida',
        'Tratamiento puntual'
      ]
    },
    culturales: {
      codes: ['cultural'],
      listId: 'fkfRubroListCulturales',
      sumId: 'fkfRubroSumCulturales',
      chipsId: 'fkfRubroChipsCulturales',
      dashId: 'fkfRubroDashCulturales',
      label: 'Labores culturales',
      seedTitles: ['Poda', 'Deshierbe', 'Cintilla', 'Riego cultural', 'Aclareo']
    },
    monitoreo: {
      codes: ['monitoring'],
      listId: 'fkfRubroListMonitoreo',
      sumId: 'fkfRubroSumMonitoreo',
      chipsId: 'fkfRubroChipsMonitoreo',
      dashId: 'fkfRubroDashMonitoreo',
      label: 'Monitoreo',
      seedTitles: [
        'Recorrido de plagas',
        'Muestreo de incidencia',
        'Trampas / capturas',
        'Umbral de acción',
        'Evaluación foliar',
        'Monitoreo hídrico'
      ]
    },
    cosecha: {
      codes: ['harvest'],
      listId: 'fkfRubroListCosecha',
      sumId: 'fkfRubroSumCosecha',
      chipsId: 'fkfRubroChipsCosecha',
      dashId: 'fkfRubroDashCosecha',
      label: 'Cosecha',
      seedTitles: ['Corte', 'Recolección', 'Selección', 'Entrega']
    },
    manoobra: {
      codes: ['labor'],
      listId: 'fkfRubroListManoObra',
      sumId: 'fkfRubroSumManoObra',
      chipsId: 'fkfRubroChipsManoObra',
      dashId: 'fkfRubroDashManoObra',
      label: 'Mano de obra',
      seedTitles: [
        'Chaponeo',
        'Poda',
        'Riego',
        'Cosecha auxiliar',
        'Aplicación',
        'Recorrido de campo',
        'Jornal cuadrilla',
        'Horas extra'
      ]
    },
    otros: {
      codes: ['other'],
      listId: 'fkfRubroListOtros',
      sumId: 'fkfRubroSumOtros',
      chipsId: 'fkfRubroChipsOtros',
      dashId: 'fkfRubroDashOtros',
      label: 'Otras actividades',
      seedTitles: ['Visita técnica', 'Capacitación', 'Mantenimiento', 'Otro']
    }
  };

  var STATUS_LABEL = {
    draft: 'Borrador',
    scheduled: 'Programada',
    in_progress: 'En proceso',
    completed: 'Completada',
    suspended: 'Suspendida',
    cancelled: 'Cancelada'
  };

  /** Naturalezas semilla por código de categoría (el usuario puede agregar otras). */
  var NATURE_DEFAULTS = {
    fertilization: ['Fertirriego', 'Granular', 'Foliar'],
    irrigation: ['Riego', 'Fertirriego'],
    phytosanitary: ['Fumigación', 'Foliar', 'Tratamiento'],
    cultural: ['Poda', 'Deshierbe', 'Cintilla', 'Laboreo'],
    monitoring: ['Plagas', 'Enfermedad', 'Nutrición', 'Hídrico', 'Trampas', 'Umbral'],
    harvest: ['Corte', 'Recolección', 'Selección'],
    labor: ['Jornal', 'Hora extra', 'Destajo', 'Cuadrilla', 'Supervisor'],
    other: ['General']
  };

  var state = {
    client: null,
    user: null,
    panel: 'inicio',
    units: [],
    cycles: [],
    categories: [],
    activities: [],
    activityTitles: [],
    supplies: [],
    harvests: [],
    sales: [],
    prefs: { preferred_currency: 'MXN', favorite_currencies: ['MXN', 'USD'] },
    paso8Ok: true,
    paso12Ok: true,
    filterUnit: '',
    filterCycle: '',
    filterMonth: '',
    agendaScope: 'today',
    homeView: 'agenda',
    homeCalMonth: '',
    homeCalSelectedDate: '',
    actStatusFilter: '',
    actView: 'cards',
    calMonth: '',
    calSelectedDate: '',
    drawerActivityId: null,
    drawerLotId: null,
    selectedLotId: '',
    tablesOk: true,
    draftCostLines: [],
    costsTableOk: true,
    prodTablesOk: true,
    paso5Ok: true,
    paso7Ok: true,
    titlesOk: true,
    syncingPlan: false,
    rubroView: 'lista',
    rubroAgendaScope: 'week',
    rubroCalMonth: '',
    rubroCalSelectedDate: '',
    harView: 'dash',
    harCalMonth: '',
    harCalSelectedDate: '',
    monitorIndicators: [],
    monitorThresholds: [],
    monitorFindings: [],
    monitorDecisions: [],
    draftFindings: [],
    paso10Ok: true,
    paso11Ok: true,
    monAnalisis: {
      problem: '',
      indicatorId: '',
      unitId: ''
    }
  };

  function mon() {
    return window.FieldKYAFarmMonitor || null;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function data() {
    return window.FieldKYAFarmData || null;
  }

  function setMsg(elId, text, isErr) {
    var el = $(elId);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'fk-msg' + (text ? (isErr ? ' is-on err' : ' is-on ok') : '');
  }

  function todayISO() {
    var d = new Date();
    return d.toISOString().slice(0, 10);
  }

  function monthValue() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  var MONTH_NAMES_ES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre'
  ];

  function monthFilterOptionsHtml() {
    var opts = ['<option value="">Todos los periodos</option>'];
    var d = new Date();
    d.setDate(1);
    for (var i = 0; i < 36; i++) {
      var y = d.getFullYear();
      var m = d.getMonth();
      var val = y + '-' + String(m + 1).padStart(2, '0');
      var label = MONTH_NAMES_ES[m] + ' ' + y;
      opts.push('<option value="' + val + '">' + label + '</option>');
      d.setMonth(d.getMonth() - 1);
    }
    return opts.join('');
  }

  function syncMonthFilterSelect(el) {
    if (!el) return;
    var cur = el.value || state.filterMonth || monthValue();
    el.innerHTML = monthFilterOptionsHtml();
    if (cur && Array.prototype.some.call(el.options, function (o) { return o.value === cur; })) {
      el.value = cur;
    } else {
      el.value = monthValue();
    }
  }

  function fillMonthFilterSelect() {
    syncMonthFilterSelect($('fkfFilterMonth'));
    syncMonthFilterSelect($('fkfIntelFilterMonth'));
    var el = $('fkfFilterMonth');
    if (el) state.filterMonth = el.value;
    var intel = $('fkfIntelFilterMonth');
    if (intel) intel.value = state.filterMonth || '';
  }

  function greet() {
    var h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  function formatDateLong() {
    try {
      return new Intl.DateTimeFormat('es-MX', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(new Date());
    } catch (e) {
      return todayISO();
    }
  }

  function currencyList() {
    return (data() && data().CURRENCIES) || [
      'USD',
      'EUR',
      'MXN',
      'COP',
      'PEN'
    ];
  }

  function currencyLabel(code) {
    var map = (data() && data().CURRENCY_LABELS) || {};
    if (map[code]) return map[code];
    return code;
  }

  function normalizeCurrencyCode(raw) {
    var code = String(raw || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 3);
    return code.length === 3 ? code : '';
  }

  function parseFavoriteCurrencies(raw) {
    var out = [];
    String(raw || '')
      .split(/[,;\s]+/)
      .forEach(function (part) {
        var code = normalizeCurrencyCode(part);
        if (code && out.indexOf(code) < 0) out.push(code);
      });
    return out.slice(0, 3);
  }

  function favoriteCurrencies() {
    var raw = state.prefs.favorite_currencies;
    var favs = Array.isArray(raw)
      ? parseFavoriteCurrencies(raw.join(','))
      : parseFavoriteCurrencies(raw);
    var preferred = normalizeCurrencyCode(state.prefs.preferred_currency) || 'MXN';
    if (!favs.length) {
      favs = [preferred];
      if (preferred !== 'USD') favs.push('USD');
    }
    if (favs.indexOf(preferred) < 0) favs = [preferred].concat(favs);
    else {
      favs = [preferred].concat(
        favs.filter(function (c) {
          return c !== preferred;
        })
      );
    }
    return favs.slice(0, 3);
  }

  function currencyOptionTag(c, sel) {
    return (
      '<option value="' +
      c +
      '"' +
      (c === sel ? ' selected' : '') +
      '>' +
      escapeHtml(currencyLabel(c)) +
      '</option>'
    );
  }

  function currencyOptionsHtml(selected) {
    var all = currencyList().slice();
    var sel = normalizeCurrencyCode(selected) || '';
    var favs = favoriteCurrencies();
    if (sel && favs.indexOf(sel) < 0 && all.indexOf(sel) < 0) {
      favs = [sel].concat(favs).slice(0, 3);
    }
    var favSet = {};
    favs.forEach(function (c) {
      favSet[c] = true;
    });
    var rest = all.filter(function (c) {
      return !favSet[c];
    });
    if (sel && !favSet[sel] && rest.indexOf(sel) < 0) rest = [sel].concat(rest);
    return (
      '<optgroup label="Mis monedas">' +
      favs.map(function (c) {
        return currencyOptionTag(c, sel);
      }).join('') +
      '</optgroup>' +
      '<optgroup label="Otras">' +
      rest
        .map(function (c) {
          return currencyOptionTag(c, sel);
        })
        .join('') +
      '</optgroup>' +
      '<option value="__other__">Otra… (código ISO)</option>'
    );
  }

  function draftFavoriteCurrencies() {
    if (Array.isArray(state._prefFavDraft) && state._prefFavDraft.length) {
      return state._prefFavDraft.slice(0, 3);
    }
    return favoriteCurrencies();
  }

  function setDraftFavoriteCurrencies(codes) {
    var preferred = normalizeCurrencyCode(
      readCurrencyFromPair($('fkfPrefCurrency'), $('fkfPrefCurOther'), 'MXN')
    ) || 'MXN';
    var out = [];
    (codes || []).forEach(function (c) {
      var code = normalizeCurrencyCode(c);
      if (code && out.indexOf(code) < 0) out.push(code);
    });
    if (preferred && out.indexOf(preferred) < 0) out.unshift(preferred);
    else if (preferred) {
      out = [preferred].concat(
        out.filter(function (c) {
          return c !== preferred;
        })
      );
    }
    state._prefFavDraft = out.slice(0, 3);
    return state._prefFavDraft;
  }

  function renderFavCurrencyPickers() {
    var box = $('fkfPrefFavCurrencies');
    var add = $('fkfPrefFavAdd');
    if (!box) return;
    var preferred = normalizeCurrencyCode(
      readCurrencyFromPair($('fkfPrefCurrency'), $('fkfPrefCurOther'), 'MXN')
    ) || 'MXN';
    var favs = setDraftFavoriteCurrencies(draftFavoriteCurrencies());
    box.innerHTML = favs
      .map(function (c) {
        var locked = c === preferred;
        return (
          '<span class="fkf-fav-chip' +
          (locked ? ' is-locked' : '') +
          '" role="listitem" data-code="' +
          escapeHtml(c) +
          '">' +
          '<span class="fkf-fav-chip__code">' +
          escapeHtml(c) +
          '</span>' +
          '<button type="button" class="fkf-fav-chip__x" data-fkf-fav-remove="' +
          escapeHtml(c) +
          '" aria-label="Quitar ' +
          escapeHtml(c) +
          '"' +
          (locked ? ' tabindex="-1"' : '') +
          '>×</button>' +
          '</span>'
        );
      })
      .join('');
    if (add) {
      var used = {};
      favs.forEach(function (c) {
        used[c] = true;
      });
      var opts = currencyList()
        .filter(function (c) {
          return !used[c];
        })
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c) +
            '">' +
            escapeHtml(currencyLabel(c)) +
            '</option>'
          );
        })
        .join('');
      add.innerHTML =
        '<option value="">' +
        (favs.length >= 3 ? 'Máximo 3' : 'Añadir…') +
        '</option>' +
        opts;
      add.disabled = favs.length >= 3;
      add.value = '';
    }
  }

  function readFavoriteCurrenciesFromForm() {
    var codes = draftFavoriteCurrencies();
    var preferred = normalizeCurrencyCode(
      readCurrencyFromPair($('fkfPrefCurrency'), $('fkfPrefCurOther'), 'MXN')
    );
    if (preferred && codes.indexOf(preferred) < 0) codes = [preferred].concat(codes);
    return codes.slice(0, 3);
  }

  function syncCurrencyOtherUi(selectEl, otherEl) {
    if (!selectEl || !otherEl) return;
    var isOther = selectEl.value === '__other__';
    otherEl.hidden = !isOther;
    if (isOther) {
      otherEl.focus();
    } else {
      otherEl.value = '';
    }
  }

  function readCurrencyFromPair(selectEl, otherEl, fallback) {
    if (!selectEl) return fallback || 'MXN';
    if (selectEl.value === '__other__') {
      var custom = normalizeCurrencyCode(otherEl && otherEl.value);
      return custom || fallback || 'MXN';
    }
    return selectEl.value || fallback || 'MXN';
  }

  function setCurrencyPair(selectEl, otherEl, code) {
    if (!selectEl) return;
    var cur = normalizeCurrencyCode(code) || 'MXN';
    var hasOpt = Array.prototype.some.call(selectEl.options || [], function (o) {
      return o.value === cur;
    });
    if (hasOpt) {
      selectEl.value = cur;
      if (otherEl) {
        otherEl.hidden = true;
        otherEl.value = '';
      }
      return;
    }
    selectEl.value = '__other__';
    if (otherEl) {
      otherEl.hidden = false;
      otherEl.value = cur;
    }
  }

  function fillCurrencySelects() {
    var preferred = state.prefs.preferred_currency || 'MXN';
    [
      ['fkfUnitCurrency', null],
      ['fkfSupCur', 'fkfSupCurOther'],
      ['fkfActCostCur', 'fkfActCostCurOther'],
      ['fkfPrefCurrency', 'fkfPrefCurOther'],
      ['fkfHarCur', null],
      ['fkfSaleCur', null],
      ['fkfQuickSupCur', 'fkfQuickSupCurOther']
    ].forEach(function (pair) {
      var el = $(pair[0]);
      if (!el) return;
      var other = pair[1] ? $(pair[1]) : null;
      var cur = el.value === '__other__' ? '' : el.value;
      if (!cur || cur === '__other__') cur = preferred;
      el.innerHTML = currencyOptionsHtml(cur);
      el.value = cur;
      if (other) {
        other.hidden = true;
        other.value = '';
      }
    });
  }

  function quickSupKind() {
    var el = document.querySelector('input[name="fkfQuickSupKind"]:checked');
    return (el && el.value) || 'product';
  }

  function isPersonalSupply(s) {
    var cat = String((s && s.category) || '').toLowerCase();
    return cat === 'personal' || cat === 'labor' || cat === 'mano_obra';
  }

  function syncQuickSupKindUi() {
    var kind = quickSupKind();
    var personal = kind === 'personal';
    var title = $('fkfQuickSupTitle');
    var nameLbl = $('fkfQuickSupNameLbl');
    var brandLbl = $('fkfQuickSupBrandLbl');
    var unitLbl = $('fkfQuickSupUnitLbl');
    var priceLbl = $('fkfQuickSupPriceLbl');
    var hint = $('fkfQuickSupHint');
    var box = $('fkfQuickSupBox');
    if (title) {
      title.textContent = personal
        ? 'Personal / mano de obra al catálogo'
        : 'Producto al catálogo';
    }
    if (nameLbl) nameLbl.textContent = personal ? 'Nombre / rol *' : 'Nombre del producto *';
    if (brandLbl) brandLbl.textContent = personal ? 'Cuadrilla / contratista' : 'Marca';
    if (unitLbl) unitLbl.textContent = personal ? 'Unidad de medida *' : 'Unidad de medida *';
    if (priceLbl) {
      priceLbl.textContent = personal ? 'Precio por unidad *' : 'Precio por unidad *';
    }
    if ($('fkfQuickSupName')) {
      $('fkfQuickSupName').placeholder = personal
        ? 'Ej. Jornalero, Operario, Horas extra'
        : 'Ej. Fungicida X';
    }
    if ($('fkfQuickSupBrand')) {
      $('fkfQuickSupBrand').placeholder = personal
        ? 'Ej. Cuadrilla norte / Contratista'
        : 'Ej. Syngenta';
    }
    if ($('fkfQuickSupUnit')) {
      $('fkfQuickSupUnit').placeholder = personal ? 'hora, jornal, día…' : 'kg, L, pza…';
      if (personal && !$('fkfQuickSupUnit').value) $('fkfQuickSupUnit').value = 'hora';
    }
    if (hint) {
      hint.textContent = personal
        ? 'Formal: mide en hora, jornal o día. En la actividad pones cuántas horas/jornales aplicaste × precio.'
        : 'Ej. producto: precio por kg o L. En la actividad pones la cantidad usada.';
    }
    if (box) box.classList.toggle('fkf-quick-sup--personal', personal);
  }

  function showQuickSupForm(on) {
    var box = $('fkfQuickSupBox');
    if (!box) return;
    box.hidden = !on;
    if (on) {
      fillCurrencySelects();
      document.querySelectorAll('input[name="fkfQuickSupKind"]').forEach(function (el) {
        el.checked = el.value === 'product';
      });
      syncQuickSupKindUi();
      if ($('fkfQuickSupName')) $('fkfQuickSupName').focus();
    } else {
      if ($('fkfQuickSupName')) $('fkfQuickSupName').value = '';
      if ($('fkfQuickSupBrand')) $('fkfQuickSupBrand').value = '';
      if ($('fkfQuickSupUnit')) $('fkfQuickSupUnit').value = '';
      if ($('fkfQuickSupPrice')) $('fkfQuickSupPrice').value = '';
      box.classList.remove('fkf-quick-sup--personal');
    }
  }

  async function saveQuickSupply() {
    if (!state.user || !data().createSupply) return null;
    var kind = quickSupKind();
    var personal = kind === 'personal';
    var name = ($('fkfQuickSupName') && $('fkfQuickSupName').value.trim()) || '';
    var brand = ($('fkfQuickSupBrand') && $('fkfQuickSupBrand').value.trim()) || '';
    var unit = ($('fkfQuickSupUnit') && $('fkfQuickSupUnit').value.trim()) || '';
    var priceRaw = $('fkfQuickSupPrice') && $('fkfQuickSupPrice').value;
    var cur = readCurrencyFromPair(
      $('fkfQuickSupCur'),
      $('fkfQuickSupCurOther'),
      state.prefs.preferred_currency || 'MXN'
    );
    if ($('fkfQuickSupCur') && $('fkfQuickSupCur').value === '__other__' && !normalizeCurrencyCode($('fkfQuickSupCurOther') && $('fkfQuickSupCurOther').value)) {
      setMsg('fkfAppMsg', 'Escribe el código de moneda (3 letras, ej. PYG).', true);
      return null;
    }
    if (!name) {
      setMsg(
        'fkfAppMsg',
        personal ? 'Pon el nombre o rol del personal.' : 'Pon el nombre del producto.',
        true
      );
      return null;
    }
    if (!unit) {
      setMsg(
        'fkfAppMsg',
        personal
          ? 'Pon la unidad (hora, jornal, día…).'
          : 'Pon la unidad de medida (kg, L, pza…).',
        true
      );
      return null;
    }
    if (priceRaw === '' || priceRaw == null) {
      setMsg('fkfAppMsg', 'Pon el precio por unidad.', true);
      return null;
    }
    var payload = {
      user_id: state.user.id,
      name: name,
      brand: brand,
      category: personal ? 'personal' : 'product',
      presentation: personal ? 'Mano de obra' : '',
      quote_unit: unit,
      price_package_qty: 1,
      price: Number(priceRaw),
      price_currency: cur
    };
    var res = await data().createSupply(payload);
    if (!res.ok && /price_package_qty|quote_unit|schema cache|column/i.test(res.error || '')) {
      delete payload.price_package_qty;
      delete payload.quote_unit;
      res = await data().createSupply(payload);
    }
    if (!res.ok) {
      setMsg('fkfAppMsg', res.error || 'No se guardó en el catálogo', true);
      return null;
    }
    var newId = res.data && res.data.id;
    var created = {
      id: newId,
      name: name,
      brand: brand,
      category: payload.category,
      presentation: payload.presentation,
      quote_unit: unit,
      price_package_qty: 1,
      price: Number(priceRaw),
      price_currency: cur
    };
    state.supplies = (state.supplies || []).concat([created]);
    var line = emptyCostLine();
    line.supply_id = newId || '';
    line.concept = personal ? 'Personal: ' + name : name;
    line.currency = cur;
    line.quantity = '1';
    recalcCostLineFromSupply(line);
    state.draftCostLines.push(line);
    state.costsTableOk = true;
    showQuickSupForm(false);
    renderCostLines();
    setMsg(
      'fkfAppMsg',
      personal
        ? 'Personal agregado al catálogo y a esta actividad.'
        : 'Producto agregado al catálogo y a esta actividad.'
    );
    return created;
  }

  function isOverdue(a) {
    if (!a || a.status === 'completed' || a.status === 'cancelled' || a.status === 'suspended') return false;
    if (a.status !== 'scheduled' && a.status !== 'in_progress' && a.status !== 'draft') return false;
    return a.activity_date < todayISO();
  }

  function matchesCycleFilter(row) {
    if (!state.filterCycle) return true;
    return (row && row.cycle_id) === state.filterCycle;
  }

  function cycleById(id) {
    if (!id) return null;
    return (
      (state.cycles || []).find(function (c) {
        return c.id === id;
      }) || null
    );
  }

  function cycleLabel(c) {
    if (!c) return 'Ciclo';
    var name = String(c.name || '').trim();
    if (name) return name;
    var crop = String(c.crop || '').trim();
    var start = c.started_on ? formatActDate(c.started_on) : '';
    if (crop && start) return crop + ' · ' + start;
    if (crop) return crop;
    if (start) return 'Ciclo · ' + start;
    return c.status === 'closed' ? 'Ciclo cerrado' : 'Ciclo abierto';
  }

  function cyclesForUnit(unitId) {
    var list = state.cycles || [];
    if (!unitId) return list.slice();
    return list.filter(function (c) {
      return c.unit_id === unitId;
    });
  }

  function openCycleForUnit(unitId) {
    if (!unitId) return null;
    return (
      cyclesForUnit(unitId).find(function (c) {
        return c.status === 'open';
      }) || null
    );
  }

  /** Ciclo a asignar al crear: filtro activo si aplica, si no el abierto de la unidad. */
  function resolveCycleIdForUnit(unitId) {
    if (!state.paso12Ok) return null;
    if (state.filterCycle) {
      var sel = cycleById(state.filterCycle);
      if (sel && sel.status === 'open' && (!unitId || sel.unit_id === unitId)) return sel.id;
    }
    var open = openCycleForUnit(unitId);
    return open ? open.id : null;
  }

  function buildCycleSummary(cycleId) {
    var prevUnit = state.filterUnit;
    var prevCycle = state.filterCycle;
    var cyc = cycleById(cycleId);
    state.filterUnit = (cyc && cyc.unit_id) || prevUnit;
    state.filterCycle = cycleId;
    var m = computeProductionMetrics();
    state.filterUnit = prevUnit;
    state.filterCycle = prevCycle;
    return {
      kg: m.kg || 0,
      costs: m.costSum || 0,
      sold: m.sold || 0,
      collected: m.collected || 0,
      pending: m.pendingMoney != null ? m.pendingMoney : m.pending || 0,
      margin: m.util || 0,
      currency: state.prefs.preferred_currency || 'MXN',
      closed_at: new Date().toISOString(),
      activities: (m.actDone || 0) + (m.actPending || 0),
      harvests: m.harvestCount || 0
    };
  }

  function formatCycleSummaryText(summary) {
    if (!summary || typeof summary !== 'object') return 'Sin resumen.';
    var cur = summary.currency || state.prefs.preferred_currency || 'MXN';
    return (
      'Producción: ' +
      Number(summary.kg || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 }) +
      ' kg\n' +
      'Costos: ' +
      moneyFmtCur(summary.costs, cur) +
      '\n' +
      'Ventas: ' +
      moneyFmtCur(summary.sold, cur) +
      '\n' +
      'Cobrado: ' +
      moneyFmtCur(summary.collected, cur) +
      '\n' +
      'Por cobrar: ' +
      moneyFmtCur(summary.pending, cur) +
      '\n' +
      'Margen: ' +
      moneyFmtCur(summary.margin, cur) +
      '\n\n' +
      'Los abonos posteriores siguen ligados a las ventas de este ciclo.'
    );
  }

  function closeCycleOpenModal() {
    var modal = $('fkfCycleOpenModal');
    if (modal && typeof modal.close === 'function') {
      try {
        modal.close();
      } catch (e) {
        modal.removeAttribute('open');
      }
    }
  }

  function openCycleOpenModal(unitId) {
    var modal = $('fkfCycleOpenModal');
    if (!modal) {
      setMsg('fkfAppMsg', 'No está el formulario de ciclo. Recarga Farm.', true);
      return;
    }
    var u = (state.units || []).find(function (x) {
      return x.id === unitId;
    });
    if ($('fkfCycleOpenUnitId')) $('fkfCycleOpenUnitId').value = unitId || '';
    if ($('fkfCycleOpenHint')) {
      $('fkfCycleOpenHint').textContent =
        'Unidad: ' +
        ((u && u.title) || '—') +
        '. Agrupa actividades, cosecha y ventas de este lote.';
    }
    if ($('fkfCycleOpenName')) {
      $('fkfCycleOpenName').value =
        ((u && u.crop ? u.crop + ' · ' : '') || '') + todayISO().slice(0, 7);
    }
    if ($('fkfCycleOpenStart')) $('fkfCycleOpenStart').value = todayISO();
    if (typeof modal.showModal === 'function') modal.showModal();
    else modal.setAttribute('open', 'open');
    setTimeout(function () {
      if ($('fkfCycleOpenName')) $('fkfCycleOpenName').focus();
    }, 30);
  }

  async function openCycleForUnitAction(unitId) {
    if (!state.user || !unitId) return;
    if (!state.paso12Ok) {
      setMsg(
        'fkfAppMsg',
        'Para ciclos: corre en Supabase supabase-fieldkya-farm-paso12-ciclos.sql y recarga Farm.',
        true
      );
      return;
    }
    if (openCycleForUnit(unitId)) {
      setMsg('fkfAppMsg', 'Ya hay un ciclo abierto en esta unidad.', true);
      return;
    }
    openCycleOpenModal(unitId);
  }

  async function submitCycleOpenForm() {
    if (!state.user) return;
    var unitId = ($('fkfCycleOpenUnitId') && $('fkfCycleOpenUnitId').value) || '';
    if (!unitId) {
      setMsg('fkfAppMsg', 'Falta la unidad del ciclo.', true);
      return;
    }
    if (openCycleForUnit(unitId)) {
      closeCycleOpenModal();
      setMsg('fkfAppMsg', 'Ya hay un ciclo abierto en esta unidad.', true);
      return;
    }
    var u = (state.units || []).find(function (x) {
      return x.id === unitId;
    });
    var name = (($('fkfCycleOpenName') && $('fkfCycleOpenName').value) || '').trim();
    var started = ($('fkfCycleOpenStart') && $('fkfCycleOpenStart').value) || todayISO();
    var res = await data().createCycle({
      user_id: state.user.id,
      unit_id: unitId,
      name: name,
      crop: (u && u.crop) || '',
      started_on: started,
      status: 'open'
    });
    if (!res.ok) {
      if (res.needPaso12) state.paso12Ok = false;
      setMsg('fkfAppMsg', res.error || 'No se abrió el ciclo', true);
      return;
    }
    closeCycleOpenModal();
    await reloadAll();
    if (state.selectedLotId !== unitId) state.selectedLotId = unitId;
    setFilterUnit(unitId, { skipRender: true });
    setFilterCycle(res.data && res.data.id);
    setMsg('fkfAppMsg', 'Ciclo abierto. Actividades, monitoreo, cosecha y ventas quedan en este ciclo.');
  }

  async function closeCycleAction(cycleId) {
    if (!state.user || !cycleId) return;
    var cyc = cycleById(cycleId);
    if (!cyc || cyc.status !== 'open') {
      setMsg('fkfAppMsg', 'Ese ciclo ya está cerrado o no existe.', true);
      return;
    }
    if (
      !window.confirm(
        '¿Cerrar el ciclo «' +
          cycleLabel(cyc) +
          '»?\nQuedará el resumen de producción, costos, ventas, saldo y margen. Los cobros posteriores siguen en las ventas del ciclo.'
      )
    ) {
      return;
    }
    var summary = buildCycleSummary(cycleId);
    var res = await data().updateCycle(cycleId, {
      status: 'closed',
      ended_on: todayISO(),
      summary: summary
    });
    if (!res.ok) {
      setMsg('fkfAppMsg', res.error || 'No se cerró el ciclo', true);
      return;
    }
    await reloadAll();
    setFilterCycle(cycleId);
    setMsg('fkfAppMsg', 'Ciclo cerrado.\n' + formatCycleSummaryText(summary));
  }

  function showCycleSummary(cycleId) {
    var cyc = cycleById(cycleId);
    if (!cyc) return;
    var summary = cyc.summary;
    if (typeof summary === 'string') {
      try {
        summary = JSON.parse(summary);
      } catch (e) {
        summary = null;
      }
    }
    window.alert(
      'Resumen · ' + cycleLabel(cyc) + '\n\n' + formatCycleSummaryText(summary || buildCycleSummary(cycleId))
    );
  }

  function filteredActivities(opts) {
    opts = opts || {};
    var list = state.activities.slice();
    if (state.filterUnit) {
      list = list.filter(function (a) {
        return a.unit_id === state.filterUnit;
      });
    }
    if (state.filterCycle) {
      list = list.filter(matchesCycleFilter);
    }
    if (state.filterMonth && !opts.ignoreMonth) {
      list = list.filter(function (a) {
        return String(a.activity_date || '').slice(0, 7) === state.filterMonth;
      });
    }
    return list;
  }

  /**
   * Actividades para un mes de calendario (Inicio / Actividades).
   * Respeta unidad y ciclo; IGNORA el filtro general de periodo.
   * El mes que se está viendo es la fuente de verdad de fechas.
   */
  function activitiesForCalendarMonth(calMonth, opts) {
    opts = opts || {};
    var list = filteredActivities({ ignoreMonth: true });
    if (!opts.includeCancelled) {
      list = list.filter(function (a) {
        return a.status !== 'cancelled';
      });
    }
    var month = String(calMonth || '').slice(0, 7);
    if (month) {
      list = list.filter(function (a) {
        return String(a.activity_date || '').slice(0, 7) === month;
      });
    }
    return list;
  }

  function unitTitle(id) {
    if (!id) return 'General';
    var u = state.units.find(function (x) {
      return x.id === id;
    });
    return u ? u.title : 'Unidad';
  }

  function catName(id) {
    if (!id) return 'Sin categoría';
    var c = state.categories.find(function (x) {
      return x.id === id;
    });
    return c ? c.name : 'Categoría';
  }

  function catMeta(id) {
    return (
      state.categories.find(function (x) {
        return x.id === id;
      }) || null
    );
  }

  function formatActDate(iso) {
    if (!iso) return 'Sin fecha';
    try {
      var p = String(iso).slice(0, 10).split('-');
      var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      return new Intl.DateTimeFormat('es-MX', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(d);
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function trafficClass(a) {
    if (a.status === 'cancelled') return 'cancelled';
    if (isOverdue(a)) return 'overdue';
    if (a.status === 'completed') return 'done';
    if (a.status === 'in_progress') return 'in_progress';
    return 'todo';
  }

  function trafficLabel(a) {
    if (a.status === 'cancelled') return 'Cancelada';
    if (isOverdue(a)) return 'Vencida';
    if (a.status === 'completed') return 'Realizada';
    if (a.status === 'in_progress') return 'En proceso';
    if (a.status === 'draft') return 'Borrador';
    return 'Por hacer';
  }

  /** Etiqueta corta en listas: Programada · Vencida · Hecha · Cancelada. */
  function listStatusLabel(a) {
    if (a.status === 'cancelled') return 'Cancelada';
    if (a.status === 'completed') return 'Hecha';
    if (a.status === 'suspended') return 'Suspendida';
    if (isOverdue(a)) return 'Vencida';
    return 'Programada';
  }

  function listStatusClass(a) {
    if (a.status === 'cancelled') return 'cancelled';
    if (a.status === 'completed') return 'done';
    if (a.status === 'suspended') return 'suspended';
    if (isOverdue(a)) return 'overdue';
    return 'scheduled';
  }

  function sortByDateAsc(list) {
    return (list || []).slice().sort(function (a, b) {
      var da = String(a.activity_date || '');
      var db = String(b.activity_date || '');
      if (!da && db) return 1;
      if (da && !db) return -1;
      if (da !== db) return da.localeCompare(db);
      return String(a.activity_time || '').localeCompare(String(b.activity_time || ''));
    });
  }

  function panelActivities() {
    var list = filteredActivities();
    var f = state.actStatusFilter;
    if (f === 'overdue') {
      list = list.filter(isOverdue);
    } else if (f === 'today') {
      var today = todayISO();
      list = list.filter(function (a) {
        return (
          a.activity_date === today &&
          a.status !== 'completed' &&
          a.status !== 'cancelled'
        );
      });
    } else if (f === 'cancelled') {
      list = list.filter(function (a) {
        return a.status === 'cancelled';
      });
    } else if (f) {
      list = list.filter(function (a) {
        return a.status === f;
      });
    } else {
      /* "Todos": no mezclar canceladas como pendientes; se ven con filtro Canceladas. */
      list = list.filter(function (a) {
        return a.status !== 'cancelled';
      });
    }
    return sortByDateAsc(list);
  }

  function monthLabel(ym) {
    if (!ym) return '—';
    var p = String(ym).split('-');
    try {
      return new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' }).format(
        new Date(Number(p[0]), Number(p[1]) - 1, 1)
      );
    } catch (e) {
      return ym;
    }
  }

  function weekOfMonthFromDate(iso) {
    var day = Number(String(iso || '').slice(8, 10));
    if (!day) return '';
    return String(Math.min(5, Math.max(1, Math.ceil(day / 7))));
  }

  function dateFromMonthWeek(ym, week) {
    if (!ym || !week) return '';
    var p = String(ym).split('-');
    var y = Number(p[0]);
    var m = Number(p[1]);
    if (!y || !m) return '';
    var w = Number(week);
    var last = new Date(y, m, 0).getDate();
    var day = Math.min(last, (w - 1) * 7 + 1);
    return y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function catCode(id) {
    var c = catMeta(id);
    return (c && c.code) || '';
  }

  function naturesForCategory(catId) {
    var code = catCode(catId);
    var base = (NATURE_DEFAULTS[code] || NATURE_DEFAULTS.other || []).slice();
    var seen = {};
    base.forEach(function (n) {
      seen[n.toLowerCase()] = true;
    });
    (state.activities || []).forEach(function (a) {
      if (!a.nature_tag) return;
      if (catId && a.category_id && a.category_id !== catId) return;
      var t = String(a.nature_tag).trim();
      if (!t || seen[t.toLowerCase()]) return;
      seen[t.toLowerCase()] = true;
      base.push(t);
    });
    return base;
  }

  function rubroKeyForCategory(catId) {
    var code = catCode(catId);
    if (!code) return '';
    var keys = Object.keys(RUBROS);
    for (var i = 0; i < keys.length; i++) {
      var def = RUBROS[keys[i]];
      if (def.codes && def.codes.indexOf(code) >= 0) return keys[i];
    }
    return '';
  }

  function seedTitlesForRubro(rubroKey) {
    var def = RUBROS[rubroKey];
    return (def && def.seedTitles ? def.seedTitles : []).slice();
  }

  function titlesForRubro(rubroKey) {
    var def = RUBROS[rubroKey];
    if (!def) return [];
    var seen = {};
    var out = [];
    function pushTitle(t) {
      var title = String(t || '').trim();
      var key = title.toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(title);
    }
    seedTitlesForRubro(rubroKey).forEach(pushTitle);
    var catIds = categoryIdsForRubro(rubroKey);
    (state.activityTitles || []).forEach(function (t) {
      if (t.category_id && catIds.indexOf(t.category_id) < 0) return;
      pushTitle(t.title);
    });
    (state.activities || []).forEach(function (a) {
      if (!a.title) return;
      if (a.category_id && catIds.indexOf(a.category_id) < 0) return;
      pushTitle(a.title);
    });
    return out;
  }

  function titlesForCategory(catId) {
    var rubroKey = rubroKeyForCategory(catId);
    if (rubroKey) return titlesForRubro(rubroKey);
    var list = (state.activityTitles || []).filter(function (t) {
      return !catId || !t.category_id || t.category_id === catId;
    });
    var seen = {};
    var out = [];
    list.forEach(function (t) {
      var key = String(t.title || '').trim().toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(t.title);
    });
    (state.activities || []).forEach(function (a) {
      if (!a.title) return;
      if (catId && a.category_id && a.category_id !== catId) return;
      var key = String(a.title).trim().toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(a.title);
    });
    out.sort(function (a, b) {
      return a.localeCompare(b, 'es');
    });
    return out;
  }

  function ensureCalState() {
    if (!state.calMonth) state.calMonth = monthValue();
    if (!state.calSelectedDate) state.calSelectedDate = todayISO();
  }

  function showGate(on) {
    var gate = $('fkfGate');
    var top = $('fkfTopGate');
    var app = $('fkfApp');
    if (gate) gate.hidden = !on;
    if (top) top.hidden = !on;
    if (app) {
      app.hidden = !!on;
      if (on) app.classList.remove('is-on');
      else app.classList.add('is-on');
    }
  }

  function showPanel(name) {
    state.panel = name;
    /* Análisis solo existe en Monitoreo: si te cambias de rubro, no dejar la vista vacía. */
    if (state.rubroView === 'analisis' && name !== 'monitoreo') {
      state.rubroView = 'lista';
    }
    /* No arrastrar avisos de un panel a otro (p. ej. cancelar decisión). */
    setMsg('fkfAppMsg', '');
    var title = $('fkfPanelTitle');
    if (title) title.textContent = TITLES[name] || name;
    document.querySelectorAll('[data-fkf-panel-view]').forEach(function (sec) {
      sec.classList.toggle('is-on', sec.getAttribute('data-fkf-panel-view') === name);
    });
    document.querySelectorAll('#fkfNav [data-fkf-panel]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fkf-panel') === name);
    });
    /* En Inicio el CTA vive junto al filtro UDP; en el resto, arriba a la derecha. */
    var barCta = $('fkfNewAct');
    if (barCta) barCta.hidden = name === 'inicio';
    if (name === 'config') fillAccountCard();
    if (name === 'actividades') renderActList();
    if (name === 'unidades') renderUnits();
    if (name === 'inteligencia') renderIntel();
    if (name === 'cosecha') {
      fillUnitSelects();
      syncProdUnitSelects();
      renderRubro('cosecha');
      renderHarvests();
      renderSales();
      renderProdSummary();
    }
    if (RUBROS[name] && name !== 'cosecha') renderRubro(name);
  }

  function categoryIdsForRubro(rubroKey) {
    var def = RUBROS[rubroKey];
    if (!def) return [];
    var codes = def.codes || [];
    return (state.categories || [])
      .filter(function (c) {
        return codes.indexOf(c.code) >= 0;
      })
      .map(function (c) {
        return c.id;
      });
  }

  function primaryCategoryIdForRubro(rubroKey) {
    var ids = categoryIdsForRubro(rubroKey);
    if (!ids.length) return '';
    var def = RUBROS[rubroKey];
    var preferred = (def && def.codes && def.codes[0]) || '';
    var hit = (state.categories || []).find(function (c) {
      return c.code === preferred;
    });
    return (hit && hit.id) || ids[0];
  }

  function activityHasFindings(actId) {
    if (!actId) return false;
    return (state.monitorFindings || []).some(function (f) {
      return f.activity_id === actId;
    });
  }

  /** Solo la categoría Monitoreo cuenta como monitoreo (el rubro elegido manda). */
  function activityLooksLikeMonitoring(a) {
    return isMonitoringCategory(a && a.category_id);
  }

  function rubroKeyForActivity(a) {
    var rk = rubroKeyForCategoryId(a && a.category_id) || rubroKeyForCategory(a && a.category_id) || '';
    if (rk) return rk;
    return activityLooksLikeMonitoring(a) ? 'monitoreo' : '';
  }

  function activityBelongsToRubro(a, rubroKey) {
    if (!a || a.status === 'cancelled') return false;
    var rk = rubroKeyForActivity(a);
    if (rubroKey === 'monitoreo') return rk === 'monitoreo';
    if (rk === 'monitoreo') return false;
    var ids = categoryIdsForRubro(rubroKey);
    if (!ids.length) return false;
    return ids.indexOf(a.category_id) >= 0;
  }

  function activitiesForRubro(rubroKey) {
    return sortByDateAsc(
      filteredActivities().filter(function (a) {
        return activityBelongsToRubro(a, rubroKey);
      })
    );
  }

  function renderRubroChips(rubroKey) {
    var def = RUBROS[rubroKey];
    if (!def || !def.chipsId) return;
    var el = $(def.chipsId);
    if (!el) return;
    var titles = titlesForRubro(rubroKey);
    var seeds = seedTitlesForRubro(rubroKey);
    var seedSet = {};
    seeds.forEach(function (t) {
      seedSet[String(t).toLowerCase()] = true;
    });
    var html = titles
      .map(function (t) {
        var isSeed = !!seedSet[String(t).toLowerCase()];
        return (
          '<button type="button" class="fkf-rubro-chip' +
          (isSeed ? ' fkf-rubro-chip--seed' : '') +
          '" data-fkf-rubro-title="' +
          escapeHtml(rubroKey) +
          '" data-title="' +
          escapeHtml(t) +
          '">' +
          escapeHtml(t) +
          '</button>'
        );
      })
      .join('');
    html +=
      '<button type="button" class="fkf-rubro-chip fkf-rubro-chip--new" data-fkf-rubro-new="' +
      escapeHtml(rubroKey) +
      '">＋ Nueva actividad</button>';
    el.innerHTML = html;
  }

  function rubroStats(list) {
    var pending = 0;
    var done = 0;
    var overdue = 0;
    var positive = 0;
    var negative = 0;
    var today = todayISO();
    var upcoming = 0;
    var weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    var weekEndIso = weekEnd.toISOString().slice(0, 10);
    list.forEach(function (a) {
      if (a.status === 'completed') {
        done += 1;
        if (a.outcome_positive === true) positive += 1;
        if (a.outcome_positive === false) negative += 1;
      } else {
        pending += 1;
        if (isOverdue(a)) overdue += 1;
        if (a.activity_date >= today && a.activity_date <= weekEndIso) upcoming += 1;
      }
    });
    var total = list.length;
    var pct = total ? Math.round((done / total) * 100) : 0;
    return {
      total: total,
      pending: pending,
      done: done,
      overdue: overdue,
      upcoming: upcoming,
      positive: positive,
      negative: negative,
      pct: pct
    };
  }

  function filterAgendaScope(list, scope) {
    var today = todayISO();
    var weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    var weekEndIso = weekEnd.toISOString().slice(0, 10);
    var month = state.filterMonth || monthValue();
    return sortByDateAsc(
      list.filter(function (a) {
        if (a.status === 'cancelled') return false;
        if (scope === 'done') return a.status === 'completed';
        if (a.status === 'completed') return false;
        if (scope === 'today') return a.activity_date === today;
        if (scope === 'week') return a.activity_date >= today && a.activity_date <= weekEndIso;
        if (scope === 'month') return String(a.activity_date || '').slice(0, 7) === month;
        if (scope === 'overdue') return isOverdue(a);
        return true;
      })
    );
  }

  function filterRubroAgenda(list, scope) {
    return filterAgendaScope(list, scope);
  }

  function ensureHomeCalState() {
    if (!state.homeCalMonth) state.homeCalMonth = monthValue();
    if (!state.homeCalSelectedDate) state.homeCalSelectedDate = todayISO();
  }

  function setHomeView(view) {
    state.homeView = view || 'agenda';
    document.querySelectorAll('[data-fkf-home-view]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fkf-home-view') === state.homeView);
    });
    var agenda = $('fkfHomeAgendaPane');
    var cal = $('fkfHomeCalPane');
    var resumen = $('fkfHomeResumenPane');
    if (agenda) {
      agenda.hidden = state.homeView !== 'agenda';
      agenda.classList.toggle('is-on', state.homeView === 'agenda');
    }
    if (cal) {
      cal.hidden = state.homeView !== 'cal';
      cal.classList.toggle('is-on', state.homeView === 'cal');
    }
    if (resumen) {
      resumen.hidden = state.homeView !== 'resumen';
      resumen.classList.toggle('is-on', state.homeView === 'resumen');
    }
  }

  function ensureRubroCalState() {
    if (!state.rubroCalMonth) state.rubroCalMonth = monthValue();
    if (!state.rubroCalSelectedDate) state.rubroCalSelectedDate = todayISO();
  }

  function renderRubroDash(rubroKey, list, st, costTxt) {
    var def = RUBROS[rubroKey];
    if (!def || !def.dashId) return;
    var dash = $(def.dashId);
    if (!dash) return;
    var view = state.rubroView || 'lista';
    dash.innerHTML =
      '<div class="fkf-rubro-stats" aria-label="Resumen del rubro">' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--pending"><strong>' +
      st.pending +
      '</strong><span>Pendientes</span></div>' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--done"><strong>' +
      st.done +
      '</strong><span>Cumplidas</span></div>' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--overdue"><strong>' +
      st.overdue +
      '</strong><span>Vencidas</span></div>' +
      '<div class="fkf-home-unit-stat"><strong>' +
      st.upcoming +
      '</strong><span>Próx. 7 días</span></div>' +
      '<div class="fkf-home-unit-stat"><strong>' +
      st.pct +
      '%</strong><span>Avance</span></div>' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--done"><strong>' +
      st.positive +
      '</strong><span>Logradas</span></div>' +
      '</div>' +
      '<p class="fkf-rubro-dash-cost">' +
      escapeHtml(costTxt) +
      (st.negative
        ? ' · <span class="fkf-warn">' + st.negative + ' no logradas</span>'
        : '') +
      '</p>' +
      '<div class="fk-ops-views fkf-rubro-views" role="tablist" aria-label="Vista del rubro">' +
      '<button type="button" class="fk-ops-view' +
      (view === 'lista' ? ' is-on' : '') +
      '" data-fkf-rubro-view="lista">Lista</button>' +
      '<button type="button" class="fk-ops-view' +
      (view === 'agenda' ? ' is-on' : '') +
      '" data-fkf-rubro-view="agenda">Agenda</button>' +
      '<button type="button" class="fk-ops-view' +
      (view === 'cal' ? ' is-on' : '') +
      '" data-fkf-rubro-view="cal">Calendario</button>' +
      (rubroKey === 'monitoreo'
        ? '<button type="button" class="fk-ops-view' +
          (view === 'analisis' ? ' is-on' : '') +
          '" data-fkf-rubro-view="analisis">Análisis</button>'
        : '') +
      '</div>' +
      '<div class="fkf-rubro-view-pane" data-fkf-rubro-pane="lista"' +
      (view === 'lista' ? '' : ' hidden') +
      '></div>' +
      '<div class="fkf-rubro-view-pane" data-fkf-rubro-pane="agenda"' +
      (view === 'agenda' ? '' : ' hidden') +
      '>' +
      '<div class="fk-home-agenda-scopes" role="tablist">' +
      ['today', 'week', 'month', 'overdue', 'done']
        .map(function (sc) {
          var labels = {
            today: 'Hoy',
            week: 'Semana',
            month: 'Mes',
            overdue: 'Vencidas',
            done: 'Cumplidas'
          };
          return (
            '<button type="button" class="fk-home-agenda-scope' +
            (state.rubroAgendaScope === sc ? ' is-on' : '') +
            '" data-fkf-rubro-agenda="' +
            sc +
            '" role="tab">' +
            labels[sc] +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="fk-home-list" data-fkf-rubro-agenda-list></div>' +
      '</div>' +
      '<div class="fkf-rubro-view-pane" data-fkf-rubro-pane="cal"' +
      (view === 'cal' ? '' : ' hidden') +
      '>' +
      '<div class="fk-cal-layout fkf-cal-layout fkf-rubro-cal">' +
      '<div class="fk-cal">' +
      '<div class="fk-cal__toolbar"><div class="fk-cal__nav">' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-rubro-cal="prev" aria-label="Mes anterior">‹</button>' +
      '<h3 class="fk-cal__month" data-fkf-rubro-cal-label>—</h3>' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-rubro-cal="next" aria-label="Mes siguiente">›</button>' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-rubro-cal="today">Hoy</button>' +
      '</div></div>' +
      '<div class="fk-cal__weekdays" aria-hidden="true">' +
      '<span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span>' +
      '</div>' +
      '<div class="fk-cal__grid fk-cal__grid--rich" data-fkf-rubro-cal-grid></div>' +
      '</div>' +
      '<div class="fk-cal-day">' +
      '<div class="fk-cal-day__head">' +
      '<h3 data-fkf-rubro-cal-day-title>Actividades del día</h3>' +
      '<button type="button" class="fk-cal-day__add" data-fkf-rubro-cal-add="' +
      escapeHtml(rubroKey) +
      '">Agregar</button>' +
      '</div>' +
      '<div class="fk-cal-day__list" data-fkf-rubro-cal-day></div>' +
      '</div></div></div>' +
      (rubroKey === 'monitoreo'
        ? '<div class="fkf-rubro-view-pane" data-fkf-rubro-pane="analisis"' +
          (view === 'analisis' ? '' : ' hidden') +
          '><div data-fkf-mon-analisis></div></div>'
        : '');
  }

  function fillRubroLista(listEl, rubroKey, list) {
    if (!listEl) return;
    if (!list.length) {
      listEl.innerHTML =
        '<div class="fkf-rubro-empty">' +
        '<p class="fk-muted">Aún no hay actividades en este rubro para el filtro.</p>' +
        '<button type="button" class="fk-btn fk-btn--inline" data-fkf-rubro-new="' +
        escapeHtml(rubroKey) +
        '">Agregar la primera</button></div>';
      return;
    }
    listEl.innerHTML = list
      .slice()
      .reverse()
      .map(function (a) {
        return actRowHtml(a);
      })
      .join('');
  }

  function fillRubroAgenda(dash, list) {
    if (!dash) return;
    var box = dash.querySelector('[data-fkf-rubro-agenda-list]');
    if (!box) return;
    var scoped = filterRubroAgenda(list, state.rubroAgendaScope || 'week');
    if (!scoped.length) {
      box.innerHTML = '<p class="fk-muted">Sin actividades en este alcance. Toca una del calendario o crea una.</p>';
      return;
    }
    box.innerHTML = scoped
      .map(function (a) {
        return actRowHtml(a);
      })
      .join('');
  }

  function fillRubroCalendar(dash, rubroKey, list) {
    if (!dash) return;
    ensureRubroCalState();
    var label = dash.querySelector('[data-fkf-rubro-cal-label]');
    var grid = dash.querySelector('[data-fkf-rubro-cal-grid]');
    var dayTitle = dash.querySelector('[data-fkf-rubro-cal-day-title]');
    var dayList = dash.querySelector('[data-fkf-rubro-cal-day]');
    if (label) label.textContent = monthLabel(state.rubroCalMonth);
    var byDay = {};
    list.forEach(function (a) {
      if (a.status === 'cancelled') return;
      var key = String(a.activity_date || '').slice(0, 10);
      if (!key) return;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(a);
    });
    Object.keys(byDay).forEach(function (k) {
      byDay[k] = sortByDateAsc(byDay[k]);
    });
    if (grid) {
      grid.className = 'fk-cal__grid fk-cal__grid--rich';
      var parts = String(state.rubroCalMonth).split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]) - 1;
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      var html = '';
      var i;
      for (i = 0; i < startPad; i += 1) {
        html += '<div class="fk-cal__cell fk-cal__cell--rich is-empty"></div>';
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso =
          y +
          '-' +
          String(m + 1).padStart(2, '0') +
          '-' +
          String(i).padStart(2, '0');
        html += calDayCellHtml(iso, byDay[iso] || [], {
          selected: iso === state.rubroCalSelectedDate,
          rubro: true
        });
      }
      grid.innerHTML = html;
    }
    var dayActs = byDay[state.rubroCalSelectedDate] || [];
    if (dayTitle) {
      dayTitle.textContent =
        'Día ' + formatActDate(state.rubroCalSelectedDate) + ' · ' + dayActs.length;
    }
    if (dayList) {
      dayList.innerHTML = dayActs.length
        ? dayActs.map(calDayCardHtml).join('')
        : '<p class="fk-muted">Sin actividades este día. Usa Agregar.</p>';
    }
  }

  function renderRubro(rubroKey) {
    var def = RUBROS[rubroKey];
    if (!def) return;
    renderRubroChips(rubroKey);
    var list = activitiesForRubro(rubroKey);
    var cost = 0;
    list.forEach(function (a) {
      var n = Number(a.cost_total);
      if (!isNaN(n) && n) cost += n;
    });
    var cur = state.prefs.preferred_currency || 'MXN';
    var costTxt = cost
      ? cost.toLocaleString('es-MX', { style: 'currency', currency: cur.length === 3 ? cur : 'MXN' })
      : 'Sin costos';
    var lotLabel = state.filterUnit ? unitTitle(state.filterUnit) : 'Todas las unidades';
    var st = rubroStats(list);
    var sumEl = $(def.sumId);
    if (sumEl) {
      sumEl.textContent =
        lotLabel +
        ' · ' +
        st.total +
        (st.total === 1 ? ' actividad' : ' actividades') +
        ' · ' +
        st.pending +
        ' pend. · ' +
        st.done +
        ' cumplidas · ' +
        costTxt +
        (state.filterMonth ? ' · ' + monthLabel(state.filterMonth) : '');
    }
    var view = state.rubroView || 'lista';
    if (view === 'analisis' && rubroKey !== 'monitoreo') {
      view = 'lista';
      state.rubroView = 'lista';
    }
    renderRubroDash(rubroKey, list, st, lotLabel + ' · ' + costTxt);
    var dash = def.dashId ? $(def.dashId) : null;
    var listEl = $(def.listId);
    var listHead = listEl && listEl.previousElementSibling;
    if (listHead && listHead.tagName === 'H3') listHead.hidden = view !== 'lista';
    if (view === 'lista') {
      fillRubroLista(listEl, rubroKey, list);
      if (listEl) listEl.hidden = false;
    } else {
      if (listEl) {
        listEl.hidden = true;
        listEl.innerHTML = '';
      }
    }
    if (dash) {
      if (view === 'agenda') fillRubroAgenda(dash, list);
      if (view === 'cal') fillRubroCalendar(dash, rubroKey, list);
      if (view === 'analisis' && rubroKey === 'monitoreo') fillMonAnalisis(dash);
    }
  }

  function openRubroActivity(rubroKey, presetTitle, opts) {
    opts = opts || {};
    var catId = primaryCategoryIdForRubro(rubroKey);
    var day = opts.activity_date || todayISO();
    closeActDrawer();
    openActModal({
      title: presetTitle || '',
      unit_id: opts.unit_id || state.filterUnit || state.selectedLotId || '',
      category_id: catId,
      activity_date: day,
      plan_month: String(day).slice(0, 7),
      plan_week: weekOfMonthFromDate(day),
      status: 'scheduled'
    });
  }

  function lotEventKind(a) {
    var rk = rubroKeyForActivity(a);
    if (rk === 'monitoreo') return 'monitoreo';
    if (rk === 'cosecha' || isHarvestCategory(a.category_id)) return 'cosecha';
    if (rk === 'fertilizacion' || rk === 'fumigacion' || rk === 'culturales') return 'aplicacion';
    return 'otra';
  }

  function lotEventKindMeta(kind) {
    if (kind === 'monitoreo') return { label: 'Monitoreo', color: '#0d9488' };
    if (kind === 'aplicacion') return { label: 'Aplicación', color: '#2563eb' };
    if (kind === 'cosecha') return { label: 'Cosecha', color: '#ca8a04' };
    return { label: 'Actividad', color: '#64748b' };
  }

  /** Línea de tiempo del lote: monitoreos + aplicaciones + cosechas (actividades y cortes). */
  function lotTimelineHtml(unitId) {
    var cycleId = '';
    if (state.filterCycle) {
      var fc = cycleById(state.filterCycle);
      if (fc && fc.unit_id === unitId) cycleId = fc.id;
    }
    var events = [];
    (state.activities || []).forEach(function (a) {
      if (a.unit_id !== unitId || a.status === 'cancelled') return;
      if (cycleId && a.cycle_id !== cycleId) return;
      var kind = lotEventKind(a);
      if (kind === 'otra') return;
      var cat = catMeta(a.category_id);
      events.push({
        sort: String(a.activity_date || '') + 'T' + String(a.activity_time || '99:99'),
        date: a.activity_date,
        kind: kind,
        title: a.title || (cat && cat.name) || 'Actividad',
        detail: actDetailSnippet(a, 90),
        statusLabel: trafficLabel(a),
        tClass: trafficClass(a),
        color: (cat && cat.color_hex) || lotEventKindMeta(kind).color,
        open: { type: 'activity', id: a.id }
      });
    });
    (state.harvests || []).forEach(function (h) {
      if ((h.unit_id || '') !== (unitId || '')) return;
      if (cycleId && h.cycle_id !== cycleId) return;
      var kg = h.kg != null ? Number(h.kg) : null;
      events.push({
        sort: String(h.harvest_date || '') + 'T99:99',
        date: h.harvest_date,
        kind: 'cosecha',
        title: (h.crop || 'Cosecha') + (h.cut_number != null ? ' · corte ' + h.cut_number : ''),
        detail:
          (kg != null && !isNaN(kg) ? kg.toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' kg' : '') +
          (h.quality ? ' · ' + h.quality : ''),
        statusLabel: 'Registro',
        tClass: 'done',
        color: lotEventKindMeta('cosecha').color,
        open: { type: 'harvest', id: h.id }
      });
    });
    events.sort(function (a, b) {
      return String(b.sort).localeCompare(String(a.sort));
    });
    if (!events.length) {
      return '<p class="fk-muted">Sin monitoreos, aplicaciones ni cosechas en este lote.</p>';
    }
    var html = '<div class="fk-timeline fkf-lot-timeline">';
    var lastMonth = '';
    events.slice(0, 60).forEach(function (ev, idx) {
      var mk = String(ev.date || '').slice(0, 7);
      if (mk && mk !== lastMonth) {
        lastMonth = mk;
        html +=
          '<div class="fk-timeline__month">' + escapeHtml(monthLabel(mk)) + '</div>';
      }
      var km = lotEventKindMeta(ev.kind);
      var day = String(ev.date || '').slice(8, 10) || '—';
      var attr =
        ev.open.type === 'activity'
          ? ' data-fkf-drawer="' + escapeHtml(ev.open.id) + '"'
          : ' data-fkf-jump-panel="cosecha"';
      html +=
        '<article class="fk-timeline__item' +
        (idx === 0 ? ' is-latest' : '') +
        '"' +
        attr +
        ' tabindex="0" role="button">' +
        '<div class="fk-timeline__when" aria-hidden="true">' +
        '<span class="fk-timeline__day">' +
        escapeHtml(day) +
        '</span></div>' +
        '<div class="fk-timeline__spine" style="--fk-cat:' +
        escapeHtml(ev.color) +
        '" aria-hidden="true"><span class="fk-timeline__dot"></span><span class="fk-timeline__line"></span></div>' +
        '<div class="fk-timeline__card">' +
        '<div class="fk-timeline__top">' +
        '<span class="fk-timeline__cat" style="--fk-cat:' +
        escapeHtml(km.color) +
        '">' +
        escapeHtml(km.label) +
        '</span>' +
        '<span class="fk-badge fk-badge--' +
        escapeHtml(ev.tClass) +
        '">' +
        escapeHtml(ev.statusLabel) +
        '</span></div>' +
        '<div class="fk-timeline__title">' +
        escapeHtml(ev.title) +
        '</div>' +
        (ev.detail
          ? '<p class="fk-timeline__note">' + escapeHtml(ev.detail) + '</p>'
          : '') +
        '</div></article>';
    });
    html += '</div>';
    return html;
  }

  /** Mapa interactivo del lote: carriles por rubro + chips en línea de tiempo. */
  function lotBoardHtml(unitId) {
    var u = (state.units || []).find(function (x) {
      return x.id === unitId;
    });
    if (!u) {
      return '<p class="fk-muted fkf-lot-board__empty">Selecciona un lote para ver su mapa de actividades.</p>';
    }
    var unitCycles = cyclesForUnit(unitId);
    var activeCycle = null;
    if (state.filterCycle) {
      var fc = cycleById(state.filterCycle);
      if (fc && fc.unit_id === unitId) activeCycle = fc;
    }
    var acts = sortByDateAsc(
      (state.activities || []).filter(function (a) {
        if (a.unit_id !== unitId || a.status === 'cancelled') return false;
        if (activeCycle) return a.cycle_id === activeCycle.id;
        return true;
      })
    );
    var pending = 0;
    var done = 0;
    acts.forEach(function (a) {
      if (a.status === 'completed') done += 1;
      else pending += 1;
    });
    var rubroKeys = Object.keys(RUBROS);
    var cycleBar =
      '<div class="fkf-lot-cycle" data-fkf-lot-cycle-unit="' +
      escapeHtml(u.id) +
      '">' +
      '<div class="fkf-lot-cycle__row">' +
      '<label class="fk-muted" for="fkfLotCycleSelect">Ciclo de esta unidad</label>' +
      '<select id="fkfLotCycleSelect" class="fkf-select" data-fkf-lot-cycle-select="' +
      escapeHtml(u.id) +
      '"' +
      (state.paso12Ok ? '' : ' disabled') +
      '>' +
      '<option value="">' +
      (state.paso12Ok ? 'Todos / sin filtrar' : 'Sin ciclos (falta SQL Paso 12)') +
      '</option>' +
      (state.paso12Ok
        ? unitCycles
            .map(function (c) {
              var sel = state.filterCycle === c.id ? ' selected' : '';
              return (
                '<option value="' +
                c.id +
                '"' +
                sel +
                '>' +
                escapeHtml(cycleLabel(c) + (c.status === 'closed' ? ' · cerrado' : ' · abierto')) +
                '</option>'
              );
            })
            .join('')
        : '') +
      '</select></div>' +
      (!state.paso12Ok
        ? '<p class="fk-muted fkf-lot-cycle__meta">Corre en Supabase <code>supabase-fieldkya-farm-paso12-ciclos.sql</code> y recarga.</p>'
        : activeCycle
          ? '<p class="fkf-lot-cycle__meta">' +
            escapeHtml(
              (activeCycle.status === 'closed' ? 'Cerrado' : 'Abierto') +
                (activeCycle.started_on ? ' · desde ' + formatActDate(activeCycle.started_on) : '') +
                (activeCycle.ended_on ? ' · hasta ' + formatActDate(activeCycle.ended_on) : '')
            ) +
            '</p>'
          : '<p class="fk-muted fkf-lot-cycle__meta">La unidad no cambia: abre un ciclo para agrupar actividades, cosecha y ventas.</p>') +
      '<div class="fkf-lot-cycle__actions">' +
      (state.paso12Ok && !openCycleForUnit(unitId)
        ? '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fkf-cycle-open="' +
          escapeHtml(u.id) +
          '">Abrir ciclo</button>'
        : '') +
      (state.paso12Ok && openCycleForUnit(unitId)
        ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-cycle-close="' +
          escapeHtml(openCycleForUnit(unitId).id) +
          '">Cerrar ciclo abierto</button>'
        : '') +
      (activeCycle && activeCycle.status === 'closed' && activeCycle.summary
        ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-cycle-summary="' +
          escapeHtml(activeCycle.id) +
          '">Ver resumen</button>'
        : '') +
      '</div></div>';
    var html =
      '<header class="fkf-lot-board__head">' +
      '<div class="fkf-lot-board__intro">' +
      '<p class="fkf-lot-board__kicker">Mapa del lote</p>' +
      '<h3 class="fkf-lot-board__title">' +
      escapeHtml(u.title || 'Unidad') +
      '</h3>' +
      '<p class="fk-muted fkf-lot-board__meta">' +
      escapeHtml([u.crop || 'Sin cultivo', u.area_ha != null ? u.area_ha + ' ha' : null, u.manager_name]
        .filter(Boolean)
        .join(' · ') || 'Sin datos generales') +
      '</p>' +
      '<p class="fkf-lot-board__stats"><strong>' +
      pending +
      '</strong> pend. · <strong>' +
      done +
      '</strong> hechas · <strong>' +
      acts.length +
      '</strong> total' +
      (activeCycle ? ' · ciclo' : '') +
      '</p>' +
      '</div>' +
      '<div class="fkf-lot-board__actions">' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-edit-lot="' +
      escapeHtml(u.id) +
      '">Editar lote</button>' +
      '<button type="button" class="fk-btn fk-btn--cta fk-btn--inline fk-btn--tiny" data-fkf-new-act-lot="' +
      escapeHtml(u.id) +
      '">+ Actividad</button>' +
      '</div></header>' +
      cycleBar +
      '<p class="fk-muted fkf-lot-board__hint">Arriba: línea de tiempo (monitoreo · aplicación · cosecha). Abajo: carriles por rubro. Los insumos se cargan al ciclo desde la actividad (sin duplicar inventario).</p>' +
      '<div class="fkf-lot-board__timeline">' +
      '<p class="fkf-lot-timeline-label">Línea de tiempo del lote</p>' +
      lotTimelineHtml(unitId) +
      '</div>' +
      '<div class="fkf-lot-map" role="list">';
    rubroKeys.forEach(function (key) {
      var def = RUBROS[key];
      var laneActs = acts.filter(function (a) {
        return activityBelongsToRubro(a, key);
      });
      html +=
        '<section class="fkf-lot-lane" role="listitem" data-fkf-lot-lane="' +
        escapeHtml(key) +
        '">' +
        '<div class="fkf-lot-lane__head">' +
        '<div>' +
        '<p class="fkf-lot-lane__label">' +
        escapeHtml(def.label) +
        '</p>' +
        '<p class="fk-muted fkf-lot-lane__n">' +
        laneActs.length +
        (laneActs.length === 1 ? ' actividad' : ' actividades') +
        '</p>' +
        '</div>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-lot-rubro-new="' +
        escapeHtml(key) +
        '" data-fkf-lot-unit="' +
        escapeHtml(u.id) +
        '" title="Agregar en ' +
        escapeHtml(def.label) +
        '">+</button>' +
        '</div>' +
        '<div class="fkf-lot-lane__rail">';
      if (!laneActs.length) {
        html += '<p class="fkf-lot-lane__empty">Sin actividades en este rubro</p>';
      } else {
        laneActs.forEach(function (a) {
          var tClass = trafficClass(a);
          var title = a.title || catName(a.category_id) || 'Actividad';
          html +=
            '<button type="button" class="fkf-lot-chip fk-badge--' +
            tClass +
            '" data-fkf-drawer="' +
            escapeHtml(a.id) +
            '" title="' +
            escapeHtml(formatActDate(a.activity_date) + ' · ' + title) +
            '">' +
            '<span class="fkf-lot-chip__when">' +
            escapeHtml(formatActDate(a.activity_date)) +
            '</span>' +
            '<span class="fkf-lot-chip__title">' +
            escapeHtml(title) +
            '</span>' +
            '<span class="fkf-lot-chip__st">' +
            escapeHtml(trafficLabel(a)) +
            '</span>' +
            '</button>';
        });
      }
      html += '</div></section>';
    });
    html += '</div>';
    return html;
  }

  function selectLotBoard(unitId) {
    state.selectedLotId = unitId || '';
    if (unitId) setFilterUnit(unitId, { skipRender: true });
    renderSideUnitContext();
    renderLotBoard();
    document.querySelectorAll('.fkf-lot-card').forEach(function (card) {
      var btn = card.querySelector('[data-fkf-lot]');
      var id = btn && btn.getAttribute('data-fkf-lot');
      card.classList.toggle('is-active', !!(id && id === state.selectedLotId));
    });
  }

  function renderLotBoard() {
    var board = $('fkfLotBoard');
    if (!board) return;
    if (!state.selectedLotId) {
      board.innerHTML =
        '<p class="fk-muted fkf-lot-board__empty">Selecciona un lote para ver su mapa de actividades.</p>';
      return;
    }
    board.innerHTML = lotBoardHtml(state.selectedLotId);
  }

  function renderBarBlock(el, entries, valueKey) {
    if (!el) return;
    valueKey = valueKey || 'v';
    if (!entries || !entries.length) {
      el.innerHTML = '<p class="fk-muted">Sin datos en el filtro.</p>';
      return;
    }
    var max = 0;
    entries.forEach(function (e) {
      if (e[valueKey] > max) max = e[valueKey];
    });
    el.innerHTML = entries
      .map(function (e) {
        var pct = max ? Math.round((e[valueKey] / max) * 100) : 0;
        return (
          '<div class="fkf-cost-row"><span>' +
          escapeHtml(e.k) +
          '</span><div class="fkf-cost-row__bar"><div class="fkf-cost-row__fill" style="width:' +
          pct +
          '%"></div></div><span>' +
          (typeof e[valueKey] === 'number'
            ? e[valueKey].toLocaleString('es-MX', { maximumFractionDigits: 2 })
            : e[valueKey]) +
          '</span></div>'
        );
      })
      .join('');
  }

  function isHarvestCategory(categoryId) {
    var c = catMeta(categoryId);
    if (!c) return false;
    var code = String(c.code || '').toLowerCase();
    var name = String(c.name || '').toLowerCase();
    return code === 'harvest' || code === 'cosecha' || name.indexOf('cosecha') !== -1;
  }

  /** Costo declarado: null/vacío = pendiente; 0 = Sin costo a propósito. */
  function costIsDeclared(v) {
    return v != null && v !== '' && !isNaN(Number(v));
  }

  function costIsPositive(v) {
    return costIsDeclared(v) && Number(v) > 0;
  }

  /** Costos de cosecha que no están ya en una actividad de cosecha el mismo día/lote. */
  function harvestCostExtra(hars, acts) {
    var extra = 0;
    (hars || []).forEach(function (h) {
      var cost = Number(h.cost_harvest);
      if (!costIsPositive(h.cost_harvest)) return;
      var covered = (acts || []).some(function (a) {
        if (!isHarvestCategory(a.category_id)) return false;
        if (String(a.activity_date || '') !== String(h.harvest_date || '')) return false;
        var au = a.unit_id || '';
        var hu = h.unit_id || '';
        if (au !== hu) return false;
        var n = Number(a.cost_total);
        return !isNaN(n) && n > 0;
      });
      if (!covered) extra += cost;
    });
    return extra;
  }

  function rubroKeyForCategoryId(catId) {
    var keys = Object.keys(RUBROS);
    var i;
    for (i = 0; i < keys.length; i += 1) {
      var ids = categoryIdsForRubro(keys[i]);
      if (ids.indexOf(catId) >= 0) return keys[i];
    }
    return '';
  }

  function computeProductionMetrics() {
    var acts = filteredActivities();
    var hars = filterByUnitMonth(state.harvests, 'harvest_date');
    var sales = filterByUnitMonth(state.sales, 'sale_date');
    var activityCost = 0;
    var byCat = {};
    var byRubroCount = {};
    var byRubroCost = {};
    var byStatus = {};
    var incomplete = false;
    var done = 0;
    var actPendingN = 0;
    var overdueN = 0;
    var positive = 0;
    var negative = 0;
    var monitorN = 0;
    var monitorWithPest = 0;
    acts.forEach(function (a) {
      if (a.status === 'cancelled') return;
      var rk = rubroKeyForActivity(a);
      var rLabel = (rk && RUBROS[rk] && RUBROS[rk].label) || catName(a.category_id) || 'Sin rubro';
      var catLabel = catName(a.category_id) || 'Sin categoría';
      byRubroCount[rLabel] = (byRubroCount[rLabel] || 0) + 1;
      if (costIsPositive(a.cost_total)) {
        var n = Number(a.cost_total);
        activityCost += n;
        /* Totales por categoría (Riego vs Fertilización por separado). */
        byCat[catLabel] = (byCat[catLabel] || 0) + n;
        byRubroCost[rLabel] = (byRubroCost[rLabel] || 0) + n;
      } else if (a.status === 'completed' && !costIsDeclared(a.cost_total)) {
        incomplete = true;
      }
      var sk = STATUS_LABEL[a.status] || a.status;
      byStatus[sk] = (byStatus[sk] || 0) + 1;
      if (a.status === 'completed') {
        done += 1;
        if (a.outcome_positive === true) positive += 1;
        if (a.outcome_positive === false) negative += 1;
      } else {
        actPendingN += 1;
        if (isOverdue(a)) overdueN += 1;
      }
      if (rk === 'monitoreo') {
        monitorN += 1;
        if (a.monitor_pest || a.monitor_population || a.monitor_threshold) monitorWithPest += 1;
      }
    });
    var harvestExtra = harvestCostExtra(hars, acts);
    var costSum = activityCost + harvestExtra;
    var kg = 0;
    var byCrop = {};
    var byCropVariety = {};
    hars.forEach(function (h) {
      var n = Number(h.kg);
      if (!isNaN(n)) {
        kg += n;
        var crop = String(h.crop || '').trim() || 'Sin cultivo';
        var vari = varietyLabel(h.variety);
        byCrop[crop] = (byCrop[crop] || 0) + n;
        if (!byCropVariety[crop]) byCropVariety[crop] = {};
        byCropVariety[crop][vari] = (byCropVariety[crop][vari] || 0) + n;
      }
      if (n > 0) {
        var coveredByAct = (acts || []).some(function (a) {
          return (
            isHarvestCategory(a.category_id) &&
            String(a.activity_date || '') === String(h.harvest_date || '') &&
            (a.unit_id || '') === (h.unit_id || '') &&
            costIsDeclared(a.cost_total)
          );
        });
        if (!costIsDeclared(h.cost_harvest) && !coveredByAct) incomplete = true;
      }
    });
    var sold = 0;
    var collected = 0;
    var soldKg = 0;
    var moneyByCur = {};
    var soldKgByCur = {};
    var costByCur = {};
    function bumpCur(map, cur, n) {
      cur = normalizeCurrencyCode(cur) || 'MXN';
      map[cur] = (map[cur] || 0) + (n || 0);
    }
    acts.forEach(function (a) {
      if (a.status === 'cancelled') return;
      if (!costIsPositive(a.cost_total)) return;
      bumpCur(costByCur, a.cost_currency || state.prefs.preferred_currency || 'MXN', Number(a.cost_total) || 0);
    });
    /* Costo extra de cosecha: misma moneda del corte. */
    hars.forEach(function (h) {
      var extra = harvestCostExtra([h], acts);
      if (extra) bumpCur(costByCur, h.cost_currency || state.prefs.preferred_currency || 'MXN', extra);
    });
    sales.forEach(function (s) {
      if (effectiveSaleStatus(s) === 'cancelled') return;
      var cur = normalizeCurrencyCode(s.currency) || 'MXN';
      var net = saleNetAmount(s);
      var cob = saleCollectedAmount(s);
      var pend = Math.max(0, net - cob);
      sold += net;
      collected += cob;
      if (!moneyByCur[cur]) moneyByCur[cur] = { sold: 0, collected: 0, pending: 0 };
      moneyByCur[cur].sold += net;
      moneyByCur[cur].collected += cob;
      moneyByCur[cur].pending += pend;
      var q = Number(s.quantity_kg);
      if (!isNaN(q) && q > 0) {
        soldKg += q;
        soldKgByCur[cur] = (soldKgByCur[cur] || 0) + q;
      }
    });
    var availableKg = Math.max(0, kg - soldKg);
    var pendingMoney = Math.max(0, sold - collected);
    var util = sold - costSum;
    var costPerKg = kg > 0 ? costSum / kg : null;
    var utilByCur = {};
    var pricePerKgByCur = {};
    Object.keys(moneyByCur).forEach(function (cur) {
      utilByCur[cur] = (moneyByCur[cur].sold || 0) - (costByCur[cur] || 0);
      var sk = soldKgByCur[cur] || 0;
      if (sk > 0) pricePerKgByCur[cur] = moneyByCur[cur].sold / sk;
    });
    Object.keys(costByCur).forEach(function (cur) {
      if (!utilByCur[cur] && utilByCur[cur] !== 0) {
        utilByCur[cur] = 0 - (costByCur[cur] || 0);
      }
    });
    var byLot = {};
    function lotKey(id) {
      return id || '__general__';
    }
    function ensureLot(id) {
      var k = lotKey(id);
      if (!byLot[k]) {
        byLot[k] = {
          unitId: id || null,
          title: id ? unitTitle(id) : 'General',
          kg: 0,
          income: 0,
          cost: 0
        };
      }
      return byLot[k];
    }
    acts.forEach(function (a) {
      var row = ensureLot(a.unit_id);
      var n = Number(a.cost_total);
      if (!isNaN(n) && n) row.cost += n;
    });
    hars.forEach(function (h) {
      var row = ensureLot(h.unit_id);
      var n = Number(h.kg);
      if (!isNaN(n)) row.kg += n;
      var extra = harvestCostExtra([h], acts);
      if (extra) row.cost += extra;
    });
    sales.forEach(function (s) {
      if (s.collection_status === 'cancelled') return;
      var row = ensureLot(s.unit_id);
      var n = Number(s.net_income != null ? s.net_income : s.gross_income);
      if (!isNaN(n)) row.income += n;
    });
    var lotRows = Object.keys(byLot)
      .map(function (k) {
        var r = byLot[k];
        return {
          unitId: r.unitId,
          title: r.title,
          kg: r.kg,
          income: r.income,
          cost: r.cost,
          margin: r.income - r.cost,
          costPerKg: r.kg > 0 ? r.cost / r.kg : null
        };
      })
      .sort(function (a, b) {
        return a.title.localeCompare(b.title, 'es');
      });
    return {
      acts: acts,
      hars: hars,
      sales: sales,
      activityCost: activityCost,
      harvestExtra: harvestExtra,
      costSum: costSum,
      sold: sold,
      income: sold,
      collected: collected,
      pending: pendingMoney,
      pendingMoney: pendingMoney,
      util: util,
      kg: kg,
      soldKg: soldKg,
      availableKg: availableKg,
      costPerKg: costPerKg,
      incomplete: incomplete,
      byCat: byCat,
      byRubroCount: byRubroCount,
      byRubroCost: byRubroCost,
      byStatus: byStatus,
      byCrop: byCrop,
      byCropVariety: byCropVariety,
      moneyByCur: moneyByCur,
      costByCur: costByCur,
      utilByCur: utilByCur,
      pricePerKgByCur: pricePerKgByCur,
      soldKgByCur: soldKgByCur,
      lotRows: lotRows,
      actDone: done,
      actPending: actPendingN,
      actOverdue: overdueN,
      outcomePositive: positive,
      outcomeNegative: negative,
      harvestCount: hars.length,
      monitorN: monitorN,
      monitorWithDetail: monitorWithPest
    };
  }

  function intelMetrics() {
    return computeProductionMetrics();
  }

  function listIncompleteCostItems() {
    var acts = filteredActivities();
    var hars = filterByUnitMonth(state.harvests, 'harvest_date');
    var items = [];
    acts.forEach(function (a) {
      if (a.status !== 'completed') return;
      if (costIsDeclared(a.cost_total)) return;
      items.push({
        type: 'activity',
        id: a.id,
        date: a.activity_date,
        title: a.title || catName(a.category_id) || 'Actividad',
        unit: unitTitle(a.unit_id),
        kind: 'Actividad'
      });
    });
    hars.forEach(function (h) {
      var kg = Number(h.kg);
      if (isNaN(kg) || kg <= 0) return;
      if (costIsDeclared(h.cost_harvest)) return;
      var coveredByAct = (acts || []).some(function (a) {
        return (
          isHarvestCategory(a.category_id) &&
          String(a.activity_date || '') === String(h.harvest_date || '') &&
          (a.unit_id || '') === (h.unit_id || '') &&
          costIsDeclared(a.cost_total)
        );
      });
      if (coveredByAct) return;
      items.push({
        type: 'harvest',
        id: h.id,
        date: h.harvest_date,
        title: (h.crop || 'Cosecha') + (kg ? ' · ' + kg + ' kg' : ''),
        unit: unitTitle(h.unit_id),
        kind: 'Cosecha'
      });
    });
    items.sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    return items;
  }

  function renderIncompleteCostList(open) {
    var wrap = $('fkfIntelIncompleteWrap');
    var banner = $('fkfIntelIncomplete');
    var listEl = $('fkfIntelIncompleteList');
    if (!wrap || !listEl) return;
    var items = listIncompleteCostItems();
    wrap.hidden = !items.length;
    if (!items.length) {
      listEl.hidden = true;
      if (banner) banner.setAttribute('aria-expanded', 'false');
      return;
    }
    if (banner) {
      banner.textContent =
        'Costos incompletos · ' + items.length + (items.length === 1 ? ' registro' : ' registros') + ' · ver lista';
      banner.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    listEl.hidden = !open;
    if (!open) return;
    listEl.innerHTML = items
      .map(function (it) {
        return (
          '<div class="fkf-intel-incomplete__row" data-fkf-incomplete-type="' +
          escapeHtml(it.type) +
          '" data-fkf-incomplete-id="' +
          escapeHtml(it.id) +
          '">' +
          '<div class="fkf-intel-incomplete__meta">' +
          '<strong>' +
          escapeHtml(it.title) +
          '</strong>' +
          '<span class="fk-muted">' +
          escapeHtml(formatActDate(it.date)) +
          (it.unit ? ' · ' + escapeHtml(it.unit) : '') +
          ' · ' +
          escapeHtml(it.kind) +
          '</span></div>' +
          '<div class="fkf-intel-incomplete__actions">' +
          '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fkf-incomplete-capture>Capturar costo</button>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-incomplete-zero>Sin costo</button>' +
          '</div>' +
          '<div class="fkf-intel-incomplete__capture" hidden>' +
          '<label class="fk-muted">Monto</label>' +
          '<input type="number" min="0" step="0.01" class="fkf-intel-incomplete__input" placeholder="0.00">' +
          '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fkf-incomplete-save>Guardar</button>' +
          '</div></div>'
        );
      })
      .join('');
  }

  function renderIntel() {
    var m = computeProductionMetrics();
    var cur = state.prefs.preferred_currency || 'MXN';
    var fmt = function (n) {
      try {
        return n.toLocaleString('es-MX', { style: 'currency', currency: cur.length === 3 ? cur : 'MXN' });
      } catch (e) {
        return String(Math.round(n * 100) / 100);
      }
    };
    var incompleteOpen =
      $('fkfIntelIncomplete') &&
      $('fkfIntelIncomplete').getAttribute('aria-expanded') === 'true';
    renderIncompleteCostList(!!incompleteOpen);
    var intelUnit = $('fkfIntelFilterUnit');
    var intelMonth = $('fkfIntelFilterMonth');
    var intelCycle = $('fkfIntelFilterCycle');
    if (intelUnit) intelUnit.value = state.filterUnit || '';
    if (intelMonth) intelMonth.value = state.filterMonth || '';
    if (intelCycle) intelCycle.value = state.filterCycle || '';

    var moneyTriad = $('fkfIntelMoneyTriad');
    if (moneyTriad) {
      moneyTriad.innerHTML = collectionMoneyTriadHtml(m, cur);
    }
    var kpis = $('fkfIntelKpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="fk-chip fk-chip--units"><span class="fk-chip__n">' +
        m.acts.length +
        '</span><span class="fk-chip__l">Actividades</span></div>' +
        '<div class="fk-chip fk-chip--todo"><span class="fk-chip__n">' +
        m.actPending +
        '</span><span class="fk-chip__l">Pendientes</span></div>' +
        '<div class="fk-chip fk-chip--done"><span class="fk-chip__n">' +
        m.harvestCount +
        '</span><span class="fk-chip__l">Cosechas</span></div>' +
        '<div class="fk-chip fk-chip--done"><span class="fk-chip__n">' +
        m.kg.toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
        '</span><span class="fk-chip__l">kg cosecha</span></div>' +
        '<div class="fk-chip fk-chip--progress"><span class="fk-chip__n">' +
        m.monitorN +
        '</span><span class="fk-chip__l">Monitoreos</span></div>' +
        '<div class="fk-chip fk-chip--todo"><span class="fk-chip__n">' +
        escapeHtml(fmt(m.costSum)) +
        '</span><span class="fk-chip__l">Costos</span></div>' +
        '<div class="fk-chip fk-chip--overdue"><span class="fk-chip__n">' +
        escapeHtml(fmt(m.util)) +
        '</span><span class="fk-chip__l">Utilidad est.</span></div>';
    }

    function sortEntries(obj) {
      return Object.keys(obj || {})
        .map(function (k) {
          return { k: k, v: obj[k] };
        })
        .sort(function (a, b) {
          return b.v - a.v;
        });
    }
    var rubroEntries = sortEntries(m.byRubroCount);
    /* Costos: categorías sueltas (Riego / Fertilización) cuando existen ambas. */
    var catEntries = sortEntries(m.byCat);
    var statusEntries = sortEntries(m.byStatus);
    var moneyEntries = [];
    Object.keys(m.moneyByCur || {}).forEach(function (c) {
      var row = m.moneyByCur[c];
      moneyEntries.push({ k: 'Vendido ' + c, v: row.sold });
      moneyEntries.push({ k: 'Cobrado ' + c, v: row.collected });
      moneyEntries.push({ k: 'Por cobrar ' + c, v: row.pending });
    });
    Object.keys(m.costByCur || {}).forEach(function (c) {
      moneyEntries.push({ k: 'Costos ' + c, v: m.costByCur[c] });
    });
    if (!moneyEntries.length) {
      moneyEntries = [
        { k: 'Costos', v: m.costSum },
        { k: 'Vendido', v: m.sold },
        { k: 'Cobrado', v: m.collected },
        { k: 'Por cobrar', v: m.pendingMoney }
      ];
    }
    var cropEntries = sortEntries(m.byCrop);
    var monitorEntries = [
      { k: 'Monitoreos', v: m.monitorN },
      { k: 'Con plaga/umbral', v: m.monitorWithDetail },
      { k: 'Logradas (cierre)', v: m.outcomePositive },
      { k: 'No logradas', v: m.outcomeNegative },
      { k: 'Vencidas', v: m.actOverdue }
    ].filter(function (e) {
      return e.v > 0;
    });

    renderBarBlock($('fkfIntelRubroBars'), rubroEntries);
    renderBarBlock($('fkfIntelCostBars'), catEntries);
    renderBarBlock($('fkfIntelStatusBars'), statusEntries);
    renderBarBlock($('fkfIntelMoneyBars'), moneyEntries);
    renderBarBlock($('fkfIntelHarvestBars'), cropEntries);
    renderBarBlock($('fkfIntelMonitorBars'), monitorEntries);

    var tbody = document.querySelector('#fkfIntelTable tbody');
    if (tbody) {
      var rows = [
        ['Periodo filtro', state.filterMonth || 'Todos'],
        ['Lote filtro', state.filterUnit ? unitTitle(state.filterUnit) : 'Todos'],
        [
          'Ciclo filtro',
          state.filterCycle ? cycleLabel(cycleById(state.filterCycle)) : 'Todos'
        ],
        ['Actividades', m.acts.length],
        ['Pendientes / cumplidas', m.actPending + ' / ' + m.actDone],
        ['Vencidas', m.actOverdue],
        ['Logradas / no logradas', m.outcomePositive + ' / ' + m.outcomeNegative],
        ['Monitoreos', m.monitorN + (m.monitorWithDetail ? ' (' + m.monitorWithDetail + ' con detalle)' : '')],
        ['Cosechas (cortes)', m.harvestCount],
        ['Ventas', m.sales.length],
        ['kg cosechados', m.kg],
        ['Costos actividades', fmt(m.activityCost)],
        ['Costos cosecha (extra)', fmt(m.harvestExtra)],
        ['Costos totales', moneyFmtByCurMap(m.costByCur, null) || fmt(m.costSum)],
        ['Vendido', moneyFmtByCurMap(m.moneyByCur, 'sold') || fmt(m.sold)],
        ['Cobrado', moneyFmtByCurMap(m.moneyByCur, 'collected') || fmt(m.collected)],
        ['Por cobrar', moneyFmtByCurMap(m.moneyByCur, 'pending') || fmt(m.pendingMoney)],
        ['Utilidad estimada', moneyFmtByCurMap(m.utilByCur, null) || fmt(m.util)],
        [
          'Precio / kg venta',
          m.pricePerKgByCur && Object.keys(m.pricePerKgByCur).length
            ? moneyFmtByCurMap(m.pricePerKgByCur, null) + '/kg'
            : '—'
        ],
        ['Costos incompletos', m.incomplete ? 'Sí' : 'No']
      ];
      tbody.innerHTML = rows
        .map(function (r) {
          return '<tr><td>' + escapeHtml(String(r[0])) + '</td><td>' + escapeHtml(String(r[1])) + '</td></tr>';
        })
        .join('');
    }

    var lotBody = document.querySelector('#fkfIntelLotTable tbody');
    if (lotBody) {
      if (!m.lotRows.length) {
        lotBody.innerHTML = '<tr><td colspan="6">Sin datos en el filtro.</td></tr>';
      } else {
        lotBody.innerHTML = m.lotRows
          .map(function (r) {
            return (
              '<tr><td>' +
              escapeHtml(r.title) +
              '</td><td>' +
              r.kg.toLocaleString('es-MX', { maximumFractionDigits: 2 }) +
              '</td><td>' +
              escapeHtml(fmt(r.income)) +
              '</td><td>' +
              escapeHtml(fmt(r.cost)) +
              '</td><td>' +
              escapeHtml(fmt(r.margin)) +
              '</td><td>' +
              (r.costPerKg != null ? escapeHtml(fmt(r.costPerKg)) : '—') +
              '</td></tr>'
            );
          })
          .join('');
      }
    }
  }

  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadCsv(filename, rows) {
    var bom = '\uFEFF';
    var text = bom + rows.map(function (r) {
      return r.map(csvEscape).join(',');
    }).join('\n');
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
  }

  function exportIntelCsv() {
    var m = computeProductionMetrics();
    var rows = [['seccion', 'campo', 'valor']];
    rows.push(['resumen', 'periodo', state.filterMonth || 'todos']);
    rows.push(['resumen', 'lote', state.filterUnit ? unitTitle(state.filterUnit) : 'todos']);
    rows.push([
      'resumen',
      'ciclo',
      state.filterCycle ? cycleLabel(cycleById(state.filterCycle)) : 'todos'
    ]);
    rows.push(['resumen', 'actividades', m.acts.length]);
    rows.push(['resumen', 'pendientes', m.actPending]);
    rows.push(['resumen', 'cumplidas', m.actDone]);
    rows.push(['resumen', 'monitoreos', m.monitorN]);
    rows.push(['resumen', 'cosechas_cortes', m.harvestCount]);
    rows.push(['resumen', 'kg_cosecha', m.kg]);
    rows.push(['resumen', 'logradas', m.outcomePositive]);
    rows.push(['resumen', 'no_logradas', m.outcomeNegative]);
    rows.push(['resumen', 'costos_totales', moneyFmtByCurMap(m.costByCur, null) || m.costSum]);
    Object.keys(m.moneyByCur || {}).forEach(function (c) {
      var row = m.moneyByCur[c];
      rows.push(['resumen', 'vendido_' + c, row.sold]);
      rows.push(['resumen', 'cobrado_' + c, row.collected]);
      rows.push(['resumen', 'pendiente_' + c, row.pending]);
    });
    Object.keys(m.utilByCur || {}).forEach(function (c) {
      rows.push(['resumen', 'utilidad_' + c, m.utilByCur[c]]);
    });
    Object.keys(m.pricePerKgByCur || {}).forEach(function (c) {
      rows.push(['resumen', 'precio_por_kg_' + c, m.pricePerKgByCur[c]]);
    });
    rows.push(['resumen', 'costos_incompletos', m.incomplete ? 'si' : 'no']);
    Object.keys(m.byCropVariety || {}).forEach(function (crop) {
      var vars = m.byCropVariety[crop] || {};
      rows.push(['cosecha_cultivo', crop, m.byCrop[crop] || 0]);
      Object.keys(vars).forEach(function (v) {
        rows.push(['cosecha_variedad', crop + ' · ' + v, vars[v]]);
      });
    });
    Object.keys(m.byRubroCount || {}).forEach(function (k) {
      rows.push(['rubro_actividades', k, m.byRubroCount[k]]);
    });
    Object.keys(m.byRubroCost || {}).forEach(function (k) {
      rows.push(['rubro_costos', k, m.byRubroCost[k]]);
    });
    m.lotRows.forEach(function (r) {
      rows.push([
        'margen_lote',
        r.title,
        [r.kg, r.income, r.cost, r.margin, r.costPerKg != null ? r.costPerKg : ''].join(' | ')
      ]);
    });
    m.acts.forEach(function (a) {
      rows.push([
        'actividad',
        a.activity_date,
        [a.title, STATUS_LABEL[a.status] || a.status, catName(a.category_id), a.cost_total, a.cost_currency].join(' | ')
      ]);
    });
    m.hars.forEach(function (h) {
      rows.push([
        'cosecha',
        h.harvest_date,
        [h.crop, h.variety || 'Sin especificar', h.kg, 'kg', unitTitle(h.unit_id)].join(' | ')
      ]);
    });
    m.sales.forEach(function (s) {
      rows.push([
        'venta',
        s.sale_date,
        [
          s.buyer,
          s.crop,
          s.variety || 'Sin especificar',
          s.quantity_kg,
          s.net_income != null ? s.net_income : s.gross_income,
          s.currency,
          effectiveSaleStatus(s)
        ].join(' | ')
      ]);
    });
    var stamp = todayISO();
    downloadCsv('fieldkya-farm-reporte-' + stamp + '.csv', rows);
    setMsg('fkfAppMsg', 'CSV descargado (ábrelo en Excel).');
  }

  function emptyCostLine() {
    return {
      concept: '',
      amount: '',
      currency: state.prefs.preferred_currency || 'MXN',
      supply_id: '',
      quantity: ''
    };
  }

  function findSupply(id) {
    if (!id) return null;
    return (
      state.supplies.find(function (s) {
        return s.id === id;
      }) || null
    );
  }

  /** Precio unitario = precio empaque / cantidad del empaque. */
  function supplyUnitPrice(supply) {
    if (!supply || supply.price == null) return null;
    var pkg = Number(supply.price_package_qty);
    var price = Number(supply.price);
    if (isNaN(price)) return null;
    if (!pkg || pkg <= 0) return price;
    return price / pkg;
  }

  function recalcCostLineFromSupply(line) {
    if (!line || !line.supply_id) return;
    var supply = findSupply(line.supply_id);
    if (!supply) return;
    var unit = supplyUnitPrice(supply);
    var qty = Number(line.quantity);
    if (unit == null || isNaN(qty) || qty < 0) return;
    line.amount = String(Math.round(unit * qty * 100) / 100);
    if (supply.price_currency) line.currency = supply.price_currency;
    if (!String(line.concept || '').trim()) line.concept = supply.name || '';
  }

  function syncCostTotalFromLines() {
    var lines = state.draftCostLines || [];
    var sum = 0;
    var has = false;
    lines.forEach(function (l) {
      var n = Number(l.amount);
      if (!isNaN(n) && String(l.concept || '').trim()) {
        sum += n;
        has = true;
      }
    });
    var sumEl = $('fkfCostLinesSum');
    var cur = ($('fkfActCostCur') && $('fkfActCostCur').value) || state.prefs.preferred_currency || 'MXN';
    if (sumEl) {
      sumEl.textContent = has
        ? 'Suma desglose: ' + sum.toLocaleString('es-MX', { maximumFractionDigits: 2 }) + ' (se copia al total)'
        : 'Sin líneas — puedes poner solo el costo total.';
    }
    if (has && $('fkfActCost')) {
      $('fkfActCost').value = String(Math.round(sum * 100) / 100);
      if (lines[0] && lines[0].currency && $('fkfActCostCur')) {
        $('fkfActCostCur').value = lines[0].currency;
      }
    }
  }

  function renderCostLines() {
    var wrap = $('fkfCostLines');
    if (!wrap) return;
    if (!state.costsTableOk) {
      wrap.innerHTML =
        '<p class="fk-muted" style="font-size:0.82rem;">Corre el SQL Paso 2 para habilitar desglose.</p>';
      return;
    }
    if (!state.draftCostLines.length) {
      wrap.innerHTML = '<p class="fk-muted" style="font-size:0.82rem;">Ninguna línea. Usa + Agregar costo.</p>';
      syncCostTotalFromLines();
      return;
    }
    var products = (state.supplies || []).filter(function (s) {
      return !isPersonalSupply(s);
    });
    var personal = (state.supplies || []).filter(isPersonalSupply);
    function supplyOptionHtml(s, prefix) {
      var hint = '';
      var unit = supplyUnitPrice(s);
      if (unit != null) {
        hint =
          ' (' +
          unit.toLocaleString('es-MX', { maximumFractionDigits: 4 }) +
          '/' +
          (s.quote_unit || 'u') +
          ')';
      }
      return (
        '<option value="' +
        s.id +
        '">' +
        escapeHtml((prefix || '') + s.name) +
        escapeHtml(hint) +
        '</option>'
      );
    }
    var supOpts = '<option value="">— Insumo —</option>';
    if (products.length) {
      supOpts +=
        '<optgroup label="Productos">' +
        products.map(function (s) {
          return supplyOptionHtml(s, '');
        }).join('') +
        '</optgroup>';
    }
    if (personal.length) {
      supOpts +=
        '<optgroup label="Personal / mano de obra">' +
        personal.map(function (s) {
          return supplyOptionHtml(s, '');
        }).join('') +
        '</optgroup>';
    }
    wrap.innerHTML = state.draftCostLines
      .map(function (l, i) {
        return (
          '<div class="fkf-cost-line fkf-cost-line--card" data-idx="' +
          i +
          '">' +
          '<div class="fkf-cost-line__row fkf-cost-line__row--main">' +
          '<div class="fkf-cost-line__field fkf-cost-line__field--grow"><label>Concepto</label><input data-fkf-cost="concept" value="' +
          escapeHtml(l.concept) +
          '" placeholder="Fungicida, jornal…"></div>' +
          '<div class="fkf-cost-line__field fkf-cost-line__field--grow"><label>Insumo</label><select data-fkf-cost="supply_id">' +
          supOpts +
          '</select></div>' +
          '</div>' +
          '<div class="fkf-cost-line__row fkf-cost-line__row--meta">' +
          '<div class="fkf-cost-line__field"><label>Cantidad usada</label><input data-fkf-cost="quantity" type="number" min="0" step="0.0001" value="' +
          escapeHtml(l.quantity || '') +
          '" placeholder="5"></div>' +
          '<div class="fkf-cost-line__field"><label>Monto</label><input data-fkf-cost="amount" type="number" min="0" step="0.01" value="' +
          escapeHtml(l.amount) +
          '"></div>' +
          '<div class="fkf-cost-line__field"><label>Moneda</label><select data-fkf-cost="currency">' +
          currencyOptionsHtml(l.currency || state.prefs.preferred_currency || 'MXN') +
          '</select></div>' +
          '<div class="fkf-cost-line__actions">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-cost-del="' +
          i +
          '">Quitar</button>' +
          '</div>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
    wrap.querySelectorAll('.fkf-cost-line').forEach(function (row) {
      var i = Number(row.getAttribute('data-idx'));
      var line = state.draftCostLines[i];
      if (!line) return;
      var curSel = row.querySelector('[data-fkf-cost="currency"]');
      var supSel = row.querySelector('[data-fkf-cost="supply_id"]');
      if (curSel) {
        var code = normalizeCurrencyCode(line.currency) || 'MXN';
        if (currencyList().indexOf(code) < 0 && !curSel.querySelector('option[value="' + code + '"]')) {
          curSel.insertAdjacentHTML('afterbegin', '<option value="' + code + '">' + code + '</option>');
        }
        curSel.value = code;
      }
      if (supSel) supSel.value = line.supply_id || '';
    });
    syncCostTotalFromLines();
  }

  function closeActDrawer() {
    var drawer = $('fkfDrawer');
    if (drawer) drawer.hidden = true;
    state.drawerActivityId = null;
    state.drawerLotId = null;
  }

  function openActDrawer(id) {
    var a = (state.activities || []).find(function (x) {
      return x.id === id;
    });
    var drawer = $('fkfDrawer');
    var body = $('fkfDrawerBody');
    var actions = $('fkfDrawerActions');
    var title = $('fkfDrawerTitle');
    if (!a || !drawer || !body) return;
    state.drawerActivityId = id;
    state.drawerLotId = null;
    if (title) title.textContent = a.title || 'Actividad';
    var done = a.status === 'completed';
    var tClass = trafficClass(a);
    var planBits = [];
    if (a.plan_month) planBits.push(monthLabel(a.plan_month));
    if (a.plan_week) planBits.push('Semana ' + a.plan_week);
    body.innerHTML =
      '<p class="fk-drawer__cat">' +
      escapeHtml(catName(a.category_id)) +
      (a.nature_tag ? ' · ' + escapeHtml(a.nature_tag) : '') +
      '</p>' +
      '<p><span class="fk-badge fk-badge--' +
      tClass +
      '">' +
      escapeHtml(trafficLabel(a)) +
      '</span> · ' +
      escapeHtml(STATUS_LABEL[a.status] || a.status) +
      '</p>' +
      '<p><strong>Unidad:</strong> ' +
      escapeHtml(unitTitle(a.unit_id)) +
      '</p>' +
      (planBits.length
        ? '<p><strong>Plan:</strong> ' + escapeHtml(planBits.join(' · ')) + '</p>'
        : '') +
      '<p><strong>Fecha:</strong> ' +
      escapeHtml(formatActDate(a.activity_date)) +
      (a.activity_time ? ' · ' + escapeHtml(String(a.activity_time).slice(0, 5)) : '') +
      '</p>' +
      (a.cost_total != null
        ? '<p><strong>Costo:</strong> ' +
          escapeHtml(String(a.cost_total)) +
          ' ' +
          escapeHtml(a.cost_currency || '') +
          '</p>'
        : '') +
      (done && a.outcome_positive != null
        ? '<p><strong>Resultado:</strong> ' +
          (a.outcome_positive ? 'Se logró' : 'No se logró') +
          '</p>'
        : '') +
      (a.outcome_notes
        ? '<p><strong>Al culminar:</strong> ' + escapeHtml(a.outcome_notes) + '</p>'
        : '') +
      monitorDrawerHtml(a) +
      '<div class="fk-drawer__notes"><strong>Comentarios</strong><br>' +
      escapeHtml(a.description || 'Sin comentarios') +
      '</div>' +
      '<p class="fk-muted" style="margin-top:12px;font-size:0.78rem;">Toca Editar para ampliar costos, insumos y plan. Culminar abre el cierre (logro / próxima).</p>';
    if (actions) {
      actions.innerHTML =
        '<div class="fk-drawer__actions-grid fkf-drawer-actions">' +
        (done
          ? ''
          : '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-done-act="' +
            escapeHtml(a.id) +
            '">Culminar</button>') +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-edit-act="' +
        escapeHtml(a.id) +
        '">Editar</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-dup-act="' +
        escapeHtml(a.id) +
        '">Duplicar</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn fkf-drawer-actions__danger" data-fkf-del-act="' +
        escapeHtml(a.id) +
        '">Eliminar</button>' +
        '</div>';
    }
    drawer.hidden = false;
  }

  function addDaysISO(iso, days) {
    var d = new Date(String(iso || todayISO()) + 'T12:00:00');
    if (isNaN(d.getTime())) d = new Date();
    d.setDate(d.getDate() + (days || 0));
    return d.toISOString().slice(0, 10);
  }

  function addMonthsISO(iso, months) {
    var p = String(iso || todayISO()).split('-');
    var y = Number(p[0]);
    var m = Number(p[1]) - 1;
    var day = Number(p[2]);
    var d = new Date(y, m + (months || 0), day);
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    if (mm.length < 2) mm = '0' + mm;
    if (dd.length < 2) dd = '0' + dd;
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function daysBetweenISO(fromISO, toISO) {
    var a = new Date(String(fromISO) + 'T12:00:00');
    var b = new Date(String(toISO) + 'T12:00:00');
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function newUuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function isSeriesActivity(a) {
    return !!(a && a.series_id && a.recur_freq && a.recur_freq !== 'none');
  }

  function isPendingStatus(st) {
    return st === 'draft' || st === 'scheduled' || st === 'in_progress';
  }

  /** Futuras pendientes de la misma serie (fecha estrictamente después de `a`). */
  function seriesFuturePendingIds(a) {
    if (!a || !a.series_id) return [];
    var fromDate = String(a.activity_date || '').slice(0, 10);
    return (state.activities || [])
      .filter(function (x) {
        return (
          x.series_id === a.series_id &&
          x.id !== a.id &&
          String(x.activity_date || '').slice(0, 10) > fromDate &&
          isPendingStatus(x.status)
        );
      })
      .map(function (x) {
        return x.id;
      });
  }

  /** Mostrar bloque serie / Detener si sigue habiendo futuras, aunque ya se haya puesto recur_freq=none. */
  function canManageSeries(a) {
    if (!a || !a.series_id || !state.paso11Ok) return false;
    return isSeriesActivity(a) || seriesFuturePendingIds(a).length > 0;
  }

  function buildRecurDates(startISO, freq, untilISO) {
    var dates = [];
    var max = freq === 'monthly' ? 12 : freq === 'biweekly' ? 13 : 26;
    var i = 0;
    while (dates.length < max) {
      var next =
        freq === 'monthly'
          ? addMonthsISO(startISO, i)
          : freq === 'biweekly'
            ? addDaysISO(startISO, i * 14)
            : addDaysISO(startISO, i * 7);
      if (untilISO && next > untilISO) break;
      dates.push(next);
      i += 1;
    }
    return dates;
  }

  function syncRecurUi(act) {
    var createBox = $('fkfActRecurCreate');
    var editBox = $('fkfActRecurEdit');
    var on = $('fkfActRecurOn');
    var opts = $('fkfActRecurOpts');
    var isEdit = !!(act && act.id);
    var inSeries = isEdit && canManageSeries(act);
    if (createBox) createBox.hidden = inSeries || !state.paso11Ok;
    if (editBox) editBox.hidden = !inSeries || !state.paso11Ok;
    if (!inSeries) {
      if (on) on.checked = false;
      if (opts) opts.hidden = true;
      if ($('fkfActRecurFreq')) $('fkfActRecurFreq').value = 'weekly';
      if ($('fkfActRecurUntil')) $('fkfActRecurUntil').value = '';
      var one = document.querySelector('input[name="fkfActRecurScope"][value="one"]');
      if (one) one.checked = true;
    }
  }

  function syncHowNextWrap() {
    var nextEl = document.querySelector('input[name="fkfHowNext"]:checked');
    var wrap = $('fkfHowNextWrap');
    var input = $('fkfHowNextAction');
    var on = !!(nextEl && nextEl.value === 'yes');
    if (wrap) wrap.hidden = !on;
    if (input) {
      input.required = on;
      if (!on) input.value = '';
    }
  }

  function openHowModal(actId) {
    var modal = $('fkfHowModal');
    if (!modal) return;
    var src = (state.activities || []).find(function (a) {
      return a.id === actId;
    });
    if ($('fkfHowActivityId')) $('fkfHowActivityId').value = actId || '';
    if ($('fkfHowResult')) $('fkfHowResult').value = '';
    if ($('fkfHowNextAction')) $('fkfHowNextAction').value = '';
    var lead = $('fkfHowLead');
    if (lead) {
      if (src) {
        lead.textContent =
          (src.title || 'Actividad') +
          ' · ' +
          catName(src.category_id) +
          ' · ' +
          unitTitle(src.unit_id) +
          '. ¿Se logró? ¿Qué sigue?';
      } else {
        lead.textContent = 'Cierras la actividad, dices si se logró y qué sigue.';
      }
    }
    var titleEl = $('fkfHowTitle');
    if (titleEl) titleEl.textContent = 'Culminar actividad';
    document.querySelectorAll('input[name="fkfHowOutcome"]').forEach(function (el) {
      el.checked = false;
    });
    document.querySelectorAll('input[name="fkfHowNext"]').forEach(function (el) {
      el.checked = el.value === 'no';
    });
    syncHowNextWrap();
    if (typeof modal.showModal === 'function') modal.showModal();
  }

  function closeHowModal() {
    var modal = $('fkfHowModal');
    if (modal && modal.open) modal.close();
  }

  async function duplicateActivity(id) {
    var src = (state.activities || []).find(function (x) {
      return x.id === id;
    });
    if (!src) return;
    closeActDrawer();
    var draft = {
      title: src.title || '',
      description: src.description || '',
      activity_date: todayISO(),
      activity_time: src.activity_time ? String(src.activity_time).slice(0, 5) : '',
      unit_id: src.unit_id || '',
      category_id: src.category_id || '',
      status: 'scheduled',
      cost_total: src.cost_total,
      cost_currency: src.cost_currency || state.prefs.preferred_currency || 'MXN',
      nature_tag: src.nature_tag || '',
      monitor_by: src.monitor_by || '',
      monitor_pest: src.monitor_pest || '',
      monitor_population: src.monitor_population || '',
      monitor_threshold: src.monitor_threshold || '',
      _dupCosts: []
    };
    if (data().listActivityCosts) {
      var costs = await data().listActivityCosts(id);
      if (costs.ok) {
        draft._dupCosts = (costs.data || []).map(function (c) {
          return {
            concept: c.concept || '',
            amount: c.amount != null ? String(c.amount) : '',
            currency: c.currency || 'MXN',
            supply_id: c.supply_id || '',
            quantity: c.quantity != null ? String(c.quantity) : ''
          };
        });
      }
    }
    await openActModal(draft);
  }

  function openLotDrawer(id) {
    var u = (state.units || []).find(function (x) {
      return x.id === id;
    });
    var drawer = $('fkfDrawer');
    var body = $('fkfDrawerBody');
    var actions = $('fkfDrawerActions');
    var title = $('fkfDrawerTitle');
    if (!u || !drawer || !body) return;
    state.drawerLotId = id;
    state.drawerActivityId = null;
    if (title) title.textContent = u.title || 'Unidad de producción';
    body.innerHTML =
      '<p class="fk-drawer__cat">Unidad de producción</p>' +
      '<p><strong>Cultivo:</strong> ' +
      escapeHtml(u.crop || '—') +
      '</p>' +
      '<p><strong>Superficie:</strong> ' +
      (u.area_ha != null ? escapeHtml(String(u.area_ha)) + ' ha' : '—') +
      '</p>' +
      (u.manager_name
        ? '<p><strong>Encargado:</strong> ' + escapeHtml(u.manager_name) + '</p>'
        : '') +
      '<p><strong>Moneda:</strong> ' +
      escapeHtml(u.base_currency || '—') +
      '</p>' +
      (u.notes
        ? '<p class="fk-drawer__notes">' + escapeHtml(u.notes) + '</p>'
        : '') +
      '<p class="fkf-lot-timeline-label">Historial de la unidad</p>' +
      lotTimelineHtml(id);
    if (actions) {
      actions.innerHTML =
        '<div class="fk-drawer__actions-grid fkf-drawer-actions">' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-edit-lot="' +
        escapeHtml(u.id) +
        '">Editar</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-new-act-lot="' +
        escapeHtml(u.id) +
        '">+ Actividad</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn fkf-drawer-actions__danger" data-fkf-del-unit="' +
        escapeHtml(u.id) +
        '">Eliminar</button>' +
        '</div>';
    }
    drawer.hidden = false;
  }

  function openUnitEditor(unit) {
    closeActDrawer();
    showPanel('unidades');
    var card = $('fkfUnitFormCard');
    var title = $('fkfUnitFormTitle');
    var idEl = $('fkfUnitId');
    if (card) card.hidden = false;
    fillCurrencySelects();
    if (unit && unit.id) {
      if (title) title.textContent = 'Editar unidad de producción';
      if (idEl) idEl.value = unit.id;
      if ($('fkfUnitTitle')) $('fkfUnitTitle').value = unit.title || '';
      if ($('fkfUnitCrop')) $('fkfUnitCrop').value = unit.crop || '';
      if ($('fkfUnitVariety')) $('fkfUnitVariety').value = unit.variety || '';
      if ($('fkfUnitArea')) $('fkfUnitArea').value = unit.area_ha != null ? String(unit.area_ha) : '';
      if ($('fkfUnitManager')) $('fkfUnitManager').value = unit.manager_name || '';
      if ($('fkfUnitCurrency')) $('fkfUnitCurrency').value = unit.base_currency || state.prefs.preferred_currency || 'MXN';
      if ($('fkfUnitNotes')) $('fkfUnitNotes').value = unit.notes || '';
    } else {
      if (title) title.textContent = 'Nueva unidad de producción';
      if (idEl) idEl.value = '';
      if ($('fkfUnitForm')) $('fkfUnitForm').reset();
      fillCurrencySelects();
    }
    if ($('fkfUnitTitle')) $('fkfUnitTitle').focus();
    try {
      card && card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {}
  }

  function actDetailSnippet(a, maxLen) {
    var note = String((a && (a.description || a.notes || a.comments)) || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!note) return '';
    maxLen = maxLen || 110;
    if (note.length > maxLen) note = note.slice(0, maxLen).trim() + '…';
    return note;
  }

  function actRowHtml(a, opts) {
    opts = opts || {};
    var sClass = listStatusClass(a);
    var title = a.title || catName(a.category_id) || 'Actividad';
    var sub = unitTitle(a.unit_id) + ' · ' + formatActDate(a.activity_date);
    return (
      '<article class="fkf-agenda-item fkf-agenda-item--lean">' +
      '<button type="button" class="fkf-agenda-item__hit" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '">' +
      '<span class="fkf-agenda-item__body">' +
      '<span class="fkf-agenda-item__title">' +
      escapeHtml(title) +
      '</span>' +
      '<span class="fkf-agenda-item__meta">' +
      escapeHtml(sub) +
      '</span>' +
      '</span>' +
      '</button>' +
      '<span class="fkf-agenda-item__side">' +
      '<span class="fkf-agenda-item__badge fk-badge fk-badge--' +
      sClass +
      '">' +
      escapeHtml(listStatusLabel(a)) +
      '</span>' +
      (opts.showDone !== false && a.status !== 'completed' && a.status !== 'cancelled'
        ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-done-act="' +
          escapeHtml(a.id) +
          '">Culminar</button>'
        : '') +
      '</span>' +
      '</article>'
    );
  }

  function calChipHtml(a) {
    var cat = catMeta(a.category_id);
    var color = (cat && cat.color_hex) || '#64748b';
    var tClass = trafficClass(a);
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    var lot = unitTitle(a.unit_id);
    var shortLot = lot.length > 16 ? lot.slice(0, 14) + '…' : lot;
    var cName = cat ? cat.name : 'Actividad';
    var shortCat = cName.length > 14 ? cName.slice(0, 12) + '…' : cName;
    return (
      '<button type="button" class="fk-cal-chip fk-cal-chip--' +
      tClass +
      '" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '" style="--fk-cat:' +
      escapeHtml(color) +
      '" title="' +
      escapeHtml((time ? time + ' · ' : '') + lot + ' · ' + (a.title || cName)) +
      '">' +
      '<span class="fk-cal-chip__dot" aria-hidden="true"></span>' +
      '<span class="fk-cal-chip__txt">' +
      (time ? '<strong>' + escapeHtml(time) + '</strong> ' : '') +
      escapeHtml(shortLot) +
      '<em>' +
      escapeHtml(shortCat) +
      '</em>' +
      '</span></button>'
    );
  }

  function calDayCardHtml(a) {
    var cat = catMeta(a.category_id);
    var color = (cat && cat.color_hex) || '#64748b';
    var tClass = trafficClass(a);
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    var note = actDetailSnippet(a, 140);
    return (
      '<article class="fk-day-card fkf-day-card fk-day-card--' +
      tClass +
      '" style="--fk-day-traffic:' +
      escapeHtml(color) +
      '">' +
      '<div class="fkf-day-card__top">' +
      '<button type="button" class="fk-day-card__main" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '">' +
      '<span class="fk-day-card__cat" style="color:' +
      escapeHtml(color) +
      '">' +
      escapeHtml(cat ? cat.name : 'Actividad') +
      '</span>' +
      '<span class="fk-day-card__title">' +
      escapeHtml(a.title || 'Actividad') +
      '</span>' +
      '<span class="fk-day-card__meta">' +
      escapeHtml(formatActDate(a.activity_date)) +
      (time ? ' · ' + escapeHtml(time) : '') +
      ' · ' +
      escapeHtml(unitTitle(a.unit_id)) +
      '</span>' +
      '<span class="fk-day-card__note' +
      (note ? '' : ' fkf-day-card__note--empty') +
      '">' +
      escapeHtml(note || 'Sin detalle / comentarios aún') +
      '</span>' +
      '</button>' +
      '<span class="fkf-day-card__badge fk-badge fk-badge--' +
      tClass +
      '">' +
      escapeHtml(trafficLabel(a)) +
      '</span>' +
      '</div>' +
      '<div class="fk-day-card__foot">' +
      (a.status !== 'completed'
        ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-done-act="' +
          escapeHtml(a.id) +
          '">Culminar</button>'
        : '') +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-edit-act="' +
      escapeHtml(a.id) +
      '">Editar</button>' +
      '</div></article>'
    );
  }

  function calDayCellHtml(iso, acts, opts) {
    opts = opts || {};
    var dayNum = Number(String(iso).split('-')[2]);
    var selectedIso = opts.rubro
      ? state.rubroCalSelectedDate
      : opts.home
        ? state.homeCalSelectedDate
        : state.calSelectedDate;
    var selected = iso === selectedIso ? ' is-selected' : '';
    if (opts.selected) selected = ' is-selected';
    var today = iso === todayISO() ? ' is-today' : '';
    var overdueCls = (acts || []).some(isOverdue) ? ' is-overdue-day' : '';
    var shown = (acts || []).slice(0, 2);
    var more = Math.max(0, (acts || []).length - shown.length);
    var dayAttr = opts.rubro
      ? 'data-fkf-rubro-cal-day'
      : opts.home
        ? 'data-fkf-home-cal-day'
        : 'data-fkf-cal-day';
    var addAttr = opts.rubro
      ? 'data-fkf-rubro-cal-add-day'
      : opts.home
        ? 'data-fkf-home-cal-add-day'
        : 'data-fkf-cal-add';
    var chips =
      shown.map(calChipHtml).join('') +
      (more
        ? '<button type="button" class="fk-cal-more" ' +
          dayAttr +
          '="' +
          escapeHtml(iso) +
          '">+' +
          more +
          ' más</button>'
        : '');
    return (
      '<div class="fk-cal__cell fk-cal__cell--rich' +
      selected +
      today +
      overdueCls +
      '" ' +
      dayAttr +
      '="' +
      escapeHtml(iso) +
      '">' +
      '<div class="fk-cal__cell-top">' +
      '<span class="fk-cal__num">' +
      dayNum +
      '</span>' +
      '<button type="button" class="fk-cal__add" ' +
      addAttr +
      '="' +
      escapeHtml(iso) +
      '" aria-label="Nueva actividad" title="Nueva actividad">+</button>' +
      '</div>' +
      '<div class="fk-cal__chips">' +
      chips +
      '</div></div>'
    );
  }

  function actCardHtml(a) {
    var cat = catMeta(a.category_id);
    var color = (cat && cat.color_hex) || '#64748b';
    var sClass = listStatusClass(a);
    var tClass = trafficClass(a);
    return (
      '<article class="fk-smart-card fkf-smart-card fkf-act-card fk-smart-card--' +
      tClass +
      '" style="--fk-cat:' +
      escapeHtml(color) +
      '">' +
      '<button type="button" class="fk-smart-card__main fkf-act-card__main" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '">' +
      '<div class="fkf-act-card__row">' +
      '<div class="fkf-act-card__text">' +
      '<div class="fkf-act-card__title">' +
      escapeHtml(a.title || (cat && cat.name) || 'Actividad') +
      '</div>' +
      '<div class="fkf-act-card__sub">' +
      escapeHtml(unitTitle(a.unit_id) + ' · ' + formatActDate(a.activity_date)) +
      '</div>' +
      '</div>' +
      '<span class="fk-badge fk-badge--traffic fk-badge--' +
      sClass +
      '">' +
      escapeHtml(listStatusLabel(a)) +
      '</span>' +
      '</div>' +
      '</button>' +
      '<div class="fk-smart-card__foot">' +
      '<div class="fk-smart-card__actions">' +
      (a.status !== 'completed' && a.status !== 'cancelled'
        ? '<button type="button" class="fk-card-action fk-card-action--done" data-fkf-done-act="' +
          escapeHtml(a.id) +
          '">Culminar</button>'
        : '') +
      '<button type="button" class="fk-card-action" data-fkf-edit-act="' +
      escapeHtml(a.id) +
      '">Editar</button>' +
      '</div></div></article>'
    );
  }

  function fillTitlePick(catId, selectedTitle) {
    var pick = $('fkfActTitlePick');
    if (!pick) return;
    var titles = titlesForCategory(catId);
    pick.innerHTML =
      '<option value="">— Elegir del catálogo —</option>' +
      titles
        .map(function (t) {
          return '<option value="' + escapeHtml(t) + '">' + escapeHtml(t) + '</option>';
        })
        .join('') +
      '<option value="__new__">＋ Nuevo título…</option>';
    if (selectedTitle && titles.indexOf(selectedTitle) >= 0) {
      pick.value = selectedTitle;
    } else {
      pick.value = '';
    }
  }

  function fillNatureSelect(catId, selected) {
    var el = $('fkfActNature');
    if (!el) return;
    var list = naturesForCategory(catId);
    el.innerHTML =
      '<option value="">—</option>' +
      list
        .map(function (n) {
          return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
        })
        .join('');
    if (selected && list.indexOf(selected) >= 0) {
      el.value = selected;
      if ($('fkfActNatureCustom')) $('fkfActNatureCustom').value = '';
    } else if (selected) {
      el.value = '';
      if ($('fkfActNatureCustom')) $('fkfActNatureCustom').value = selected;
    } else {
      el.value = '';
      if ($('fkfActNatureCustom')) $('fkfActNatureCustom').value = '';
    }
  }

  function syncPlanFromDate() {
    if (state.syncingPlan) return;
    state.syncingPlan = true;
    var d = $('fkfActDate') && $('fkfActDate').value;
    if (d) {
      if ($('fkfActPlanMonth')) $('fkfActPlanMonth').value = d.slice(0, 7);
      if ($('fkfActPlanWeek')) $('fkfActPlanWeek').value = weekOfMonthFromDate(d);
    }
    state.syncingPlan = false;
  }

  function syncDateFromPlan() {
    if (state.syncingPlan) return;
    state.syncingPlan = true;
    var ym = $('fkfActPlanMonth') && $('fkfActPlanMonth').value;
    var w = $('fkfActPlanWeek') && $('fkfActPlanWeek').value;
    if (ym && w) {
      var iso = dateFromMonthWeek(ym, w);
      if (iso && $('fkfActDate')) $('fkfActDate').value = iso;
    } else if (ym && $('fkfActDate') && !$('fkfActDate').value) {
      $('fkfActDate').value = ym + '-01';
    }
    state.syncingPlan = false;
  }

  function isMonitoringCategory(catId) {
    var cat = catMeta(catId);
    return !!(cat && cat.code === 'monitoring');
  }

  function syncMonitorBlockVisibility() {
    var block = $('fkfActMonitorBlock');
    if (!block) return;
    /* Solo por categoría elegida: no reabrir monitoreo por hallazgos viejos. */
    block.hidden = !isMonitoringCategory($('fkfActCat') && $('fkfActCat').value);
  }

  function unitCrop(unitId) {
    var u = (state.units || []).find(function (x) {
      return x.id === unitId;
    });
    return (u && (u.crop || u.crop_name || u.title)) || '';
  }

  function parseVarietyList(raw) {
    return String(raw || '')
      .split(/[,;|/]+/)
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
  }

  function varietyLabel(v) {
    var s = String(v || '').trim();
    return s || 'Sin especificar';
  }

  /** Catálogo cultivo → variedades desde unidades + historial de cosechas/ventas. */
  function cropVarietyCatalog(unitId) {
    var map = {};
    function add(crop, variety) {
      var c = String(crop || '').trim();
      if (!c) return;
      if (!map[c]) map[c] = {};
      var vs = parseVarietyList(variety);
      if (!vs.length) {
        map[c][''] = true;
        return;
      }
      vs.forEach(function (v) {
        map[c][v] = true;
      });
    }
    (state.units || []).forEach(function (u) {
      if (unitId && u.id !== unitId) return;
      add(u.crop, u.variety);
    });
    (state.harvests || []).forEach(function (h) {
      if (unitId && h.unit_id !== unitId) return;
      add(h.crop, h.variety);
    });
    (state.sales || []).forEach(function (s) {
      if (unitId && s.unit_id !== unitId) return;
      add(s.crop, s.variety);
    });
    return map;
  }

  function fillCropVarietyDatalists(unitId) {
    var cropDl = $('fkfCropDatalist');
    var varDl = $('fkfVarietyDatalist');
    var cat = cropVarietyCatalog(unitId || ($('fkfSaleUnit') && $('fkfSaleUnit').value) || ($('fkfHarUnit') && $('fkfHarUnit').value) || '');
    var crops = Object.keys(cat).sort(function (a, b) {
      return a.localeCompare(b, 'es');
    });
    if (cropDl) {
      cropDl.innerHTML = crops
        .map(function (c) {
          return '<option value="' + escapeHtml(c) + '">';
        })
        .join('');
    }
    var vars = {};
    crops.forEach(function (c) {
      Object.keys(cat[c] || {}).forEach(function (v) {
        if (v) vars[v] = true;
      });
    });
    if (varDl) {
      varDl.innerHTML = Object.keys(vars)
        .sort(function (a, b) {
          return a.localeCompare(b, 'es');
        })
        .map(function (v) {
          return '<option value="' + escapeHtml(v) + '">';
        })
        .join('');
    }
  }

  function prefillCropVarietyFromUnit(unitId, cropEl, varietyEl) {
    if (!unitId) return;
    var u = (state.units || []).find(function (x) {
      return x.id === unitId;
    });
    if (!u) return;
    if (cropEl && !cropEl.value && u.crop) cropEl.value = u.crop;
    if (varietyEl && !varietyEl.value) {
      var vs = parseVarietyList(u.variety);
      if (vs.length === 1) varietyEl.value = vs[0];
    }
    fillCropVarietyDatalists(unitId);
  }

  /** Fila de hallazgo sin datos útiles: no mandar a Supabase (evita uuid ""). */
  function isBlankMonitorFinding(f) {
    if (!f) return true;
    if (f.indicator_id) return false;
    if (f.problem && String(f.problem).trim()) return false;
    if (f.sector && String(f.sector).trim()) return false;
    if (f.notes && String(f.notes).trim()) return false;
    if (f.result_value != null && f.result_value !== '') return false;
    var nums = [
      'affected_n',
      'reviewed_n',
      'individuals_n',
      'trap_captures',
      'trap_count',
      'exposure_days',
      'severity_value',
      'sensor_value'
    ];
    for (var i = 0; i < nums.length; i += 1) {
      if (f[nums[i]] != null && f[nums[i]] !== '') return false;
    }
    return true;
  }

  function enrichFindingWithThreshold(row) {
    var M = mon();
    if (!M) return row;
    var unitId = ($('fkfActUnit') && $('fkfActUnit').value) || state.filterUnit || null;
    var thr = M.matchThreshold(row, state.monitorThresholds, {
      unitId: unitId,
      crop: unitCrop(unitId)
    });
    return M.applyThresholdSnapshot(row, thr);
  }

  function renderFindingsEditor() {
    var M = mon();
    var box = $('fkfFindingsList');
    if (!box || !M) return;
    if (!state.draftFindings.length) {
      state.draftFindings = [
        { problem: '', sector: '', indicator_kind: 'incidence', unit_type: 'plantas' }
      ];
    }
    box.innerHTML = state.draftFindings
      .map(function (row, idx) {
        var enriched = enrichFindingWithThreshold(Object.assign({}, row));
        var hint = M.statusLabel(enriched.threshold_status);
        if (enriched.threshold_value != null) {
          hint +=
            ' · ' +
            enriched.threshold_value +
            (enriched.threshold_unit ? ' ' + enriched.threshold_unit : '');
        }
        return M.findingRowHtml(enriched, idx, state.monitorIndicators, hint);
      })
      .join('');
  }

  function syncDraftFindingsFromDom() {
    var M = mon();
    if (!M) return;
    state.draftFindings = M.readFindingsFromDom($('fkfFindingsList')).map(function (r) {
      var ind = (state.monitorIndicators || []).find(function (i) {
        return i.id === r.indicator_id;
      });
      if (ind) {
        r.indicator_kind = ind.kind;
        if (!r.result_unit && ind.unit_label) r.result_unit = ind.unit_label;
        if (ind.kind === 'sensor' && !r.sensor_unit) r.sensor_unit = ind.unit_label || '';
        if (ind.kind === 'sensor' && !r.sensor_method) r.sensor_method = ind.method_label || '';
      }
      return enrichFindingWithThreshold(r);
    });
  }

  async function loadFindingsForActivity(actId) {
    state.draftFindings = [];
    if (!actId || !data().listMonitorFindings) {
      renderFindingsEditor();
      return;
    }
    var res = await data().listMonitorFindings({ activityId: actId, userId: state.user && state.user.id });
    if (res.error === 'paso10') state.paso10Ok = false;
    state.draftFindings = (res.data || []).slice();
    if (!state.draftFindings.length && arguments[1]) {
      var act = arguments[1];
      if (act.monitor_pest || act.monitor_population) {
        state.draftFindings = [
          {
            problem: act.monitor_pest || '',
            sector: '',
            indicator_kind: 'custom',
            sensor_value: null,
            notes: act.monitor_population || '',
            result_unit: ''
          }
        ];
      }
    }
    renderFindingsEditor();
  }

  function fillMonitorFields(act) {
    if ($('fkfActMonitorBy')) $('fkfActMonitorBy').value = (act && act.monitor_by) || '';
    if ($('fkfActMonitorPest')) $('fkfActMonitorPest').value = (act && act.monitor_pest) || '';
    if ($('fkfActMonitorPop')) $('fkfActMonitorPop').value = (act && act.monitor_population) || '';
    if ($('fkfActMonitorThreshold')) {
      $('fkfActMonitorThreshold').value = (act && act.monitor_threshold) || '';
    }
    syncMonitorBlockVisibility();
    var isMon = isMonitoringCategory(act && act.category_id);
    if (act && act.id && isMon) {
      loadFindingsForActivity(act.id, act);
    } else {
      state.draftFindings = [];
      var box = $('fkfFindingsList');
      if (box) box.innerHTML = '';
      if (isMon) renderFindingsEditor();
    }
  }

  function readMonitorFields() {
    syncDraftFindingsFromDom();
    var findings = state.draftFindings || [];
    var problems = findings
      .map(function (f) {
        return f.problem;
      })
      .filter(Boolean);
    var pops = findings
      .map(function (f) {
        return f.sample_size_note || (mon() && mon().fmtResult(f));
      })
      .filter(Boolean);
    var thrs = findings
      .map(function (f) {
        if (f.threshold_status === 'none' || f.threshold_value == null) return '';
        return f.threshold_value + (f.threshold_unit ? ' ' + f.threshold_unit : '');
      })
      .filter(Boolean);
    return {
      monitor_by: ($('fkfActMonitorBy') && $('fkfActMonitorBy').value.trim()) || '',
      monitor_pest:
        ($('fkfActMonitorPest') && $('fkfActMonitorPest').value.trim()) ||
        problems.slice(0, 3).join(' · '),
      monitor_population:
        ($('fkfActMonitorPop') && $('fkfActMonitorPop').value.trim()) ||
        pops.slice(0, 2).join(' · '),
      monitor_threshold:
        ($('fkfActMonitorThreshold') && $('fkfActMonitorThreshold').value.trim()) ||
        thrs.slice(0, 2).join(' · ')
    };
  }

  function findingsForActivity(actId) {
    return (state.monitorFindings || []).filter(function (f) {
      return f.activity_id === actId;
    });
  }

  function monitorDrawerHtml(a) {
    if (!a) return '';
    var M = mon();
    var bits = [];
    if (a.monitor_by) bits.push('<p><strong>Monitoreó:</strong> ' + escapeHtml(a.monitor_by) + '</p>');
    var finds = findingsForActivity(a.id);
    if (finds.length && M) {
      bits.push('<p><strong>Hallazgos</strong></p><ul class="fkf-drawer-finds">');
      finds.forEach(function (f) {
        bits.push(
          '<li><strong>' +
            escapeHtml(f.problem || 'Hallazgo') +
            '</strong>' +
            (f.sector ? ' · ' + escapeHtml(f.sector) : '') +
            ' · ' +
            escapeHtml(M.fmtResult(f)) +
            ' · <em>' +
            escapeHtml(M.statusLabel(f.threshold_status)) +
            '</em>' +
            ' <button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-mon-decide="' +
            escapeHtml(f.id) +
            '">Decisión</button></li>'
        );
      });
      bits.push('</ul>');
    } else {
      if (a.monitor_pest) bits.push('<p><strong>Plaga / factor:</strong> ' + escapeHtml(a.monitor_pest) + '</p>');
      if (a.monitor_population) {
        bits.push('<p><strong>Población:</strong> ' + escapeHtml(a.monitor_population) + '</p>');
      }
      if (a.monitor_threshold) {
        bits.push('<p><strong>Umbral:</strong> ' + escapeHtml(a.monitor_threshold) + '</p>');
      }
    }
    if (!bits.length) return '';
    return '<div class="fkf-drawer-monitor">' + bits.join('') + '</div>';
  }

  function fillMonAnalisis(dash) {
    var M = mon();
    var box = dash && dash.querySelector('[data-fkf-mon-analisis]');
    if (!box) return;
    if (!M) {
      box.innerHTML = '<p class="fk-muted">Carga farm-monitor.js.</p>';
      return;
    }
    if (!state.paso10Ok) {
      box.innerHTML =
        '<p class="fk-muted">Corre el SQL Paso 10 para análisis de hallazgos y umbrales.</p>';
      return;
    }
    var actsById = {};
    (state.activities || []).forEach(function (a) {
      actsById[a.id] = a;
    });
    var indById = {};
    (state.monitorIndicators || []).forEach(function (i) {
      indById[i.id] = i;
    });
    var rows = (state.monitorFindings || [])
      .map(function (f) {
        var a = actsById[f.activity_id];
        if (!a) return null;
        if (state.filterUnit && a.unit_id !== state.filterUnit) return null;
        if (state.filterCycle && a.cycle_id !== state.filterCycle) return null;
        if (state.filterMonth && String(a.activity_date || '').slice(0, 7) !== state.filterMonth) {
          return null;
        }
        if (state.monAnalisis.problem && f.problem !== state.monAnalisis.problem) return null;
        if (state.monAnalisis.indicatorId && f.indicator_id !== state.monAnalisis.indicatorId) {
          return null;
        }
        if (state.monAnalisis.unitId && a.unit_id !== state.monAnalisis.unitId) return null;
        var ind = indById[f.indicator_id];
        return Object.assign({}, f, {
          activity_date: a.activity_date,
          unit_id: a.unit_id,
          unit_title: unitTitle(a.unit_id),
          indicator_name: ind ? ind.name : f.indicator_kind
        });
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return String(a.activity_date || '').localeCompare(String(b.activity_date || ''));
      });

    var problems = {};
    var inds = {};
    (state.monitorFindings || []).forEach(function (f) {
      if (f.problem) problems[f.problem] = true;
      if (f.indicator_id) inds[f.indicator_id] = true;
    });

    var comparable = rows;
    if (rows.length) {
      var k0 = rows[0].indicator_kind;
      var u0 = rows[0].result_unit || '';
      var m0 = rows[0].sensor_method || '';
      comparable = rows.filter(function (r) {
        return (
          r.indicator_kind === k0 &&
          (r.result_unit || '') === u0 &&
          (r.sensor_method || '') === m0
        );
      });
    }

    var curr = comparable.length ? comparable[comparable.length - 1] : null;
    var prev = comparable.length > 1 ? comparable[comparable.length - 2] : null;
    var thr =
      curr && curr.threshold_value != null
        ? {
            value: curr.threshold_value,
            condition: curr.threshold_condition || 'gt'
          }
        : curr
          ? M.matchThreshold(curr, state.monitorThresholds, {
              unitId: curr.unit_id,
              crop: unitCrop(curr.unit_id)
            })
          : null;

    var points = comparable
      .filter(function (r) {
        return r.result_value != null;
      })
      .map(function (r) {
        return {
          id: r.id,
          y: Number(r.result_value),
          label: r.activity_date || ''
        };
      });

    /** Misma lógica que gráfica/titular: recalcular, no solo el status guardado. */
    function analysisStatus(r) {
      if (!r || r.result_value == null) return r && r.threshold_status ? r.threshold_status : 'none';
      var snap =
        r.threshold_value != null
          ? {
              value: r.threshold_value,
              value_max: r.threshold_value_max,
              condition: r.threshold_condition || 'gt'
            }
          : M.matchThreshold(r, state.monitorThresholds, {
              unitId: r.unit_id,
              crop: unitCrop(r.unit_id)
            });
      if (snap && snap.value != null) {
        return M.evaluateThresholdStatus(r.result_value, snap);
      }
      return r.threshold_status || 'none';
    }

    var over = comparable.filter(function (r) {
      var st = analysisStatus(r);
      return st === 'above' || st === 'outside';
    });
    var pendingDec = (state.monitorDecisions || []).filter(function (d) {
      return d.action === 'observe' || d.action === 'resample';
    });

    var selectedPt = state.monAnalisis.selectedId
      ? comparable.find(function (r) {
          return r.id === state.monAnalisis.selectedId;
        })
      : curr;

    box.innerHTML =
      '<div class="fkf-mon-analisis">' +
      '<div class="fkf-filters fkf-mon-analisis__filters">' +
      '<div class="fkf-filter"><label class="fk-muted">Problema</label><select id="fkfMonAnProblem">' +
      '<option value="">Todos</option>' +
      Object.keys(problems)
        .sort()
        .map(function (p) {
          return (
            '<option value="' +
            escapeHtml(p) +
            '"' +
            (state.monAnalisis.problem === p ? ' selected' : '') +
            '>' +
            escapeHtml(p) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>' +
      '<div class="fkf-filter"><label class="fk-muted">Indicador</label><select id="fkfMonAnInd">' +
      '<option value="">Todos</option>' +
      (state.monitorIndicators || [])
        .filter(function (i) {
          return inds[i.id];
        })
        .map(function (i) {
          return (
            '<option value="' +
            escapeHtml(i.id) +
            '"' +
            (state.monAnalisis.indicatorId === i.id ? ' selected' : '') +
            '>' +
            escapeHtml(i.name) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" id="fkfMonAnExport">Exportar CSV</button>' +
      '</div>' +
      '<p class="fkf-mon-analisis__headline">' +
      escapeHtml(M.analysisHeadline(curr, prev, thr)) +
      '</p>' +
      '<div class="fkf-mon-analisis__chart">' +
      M.svgChart(points, thr && thr.value != null ? thr.value : null) +
      '</div>' +
      '<div class="fkf-mon-analisis__detail">' +
      (selectedPt
        ? '<p><strong>' +
          escapeHtml(selectedPt.activity_date || '') +
          '</strong> · ' +
          escapeHtml(selectedPt.unit_title || '') +
          (selectedPt.sector ? ' · ' + escapeHtml(selectedPt.sector) : '') +
          '</p><p>' +
          escapeHtml(selectedPt.sample_size_note || M.fmtResult(selectedPt)) +
          '</p><p class="fk-muted">' +
          escapeHtml(selectedPt.notes || '') +
          '</p>' +
          '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fkf-mon-decide="' +
          escapeHtml(selectedPt.id) +
          '">Registrar decisión</button>'
        : points.length
          ? '<p class="fk-muted">Toca un punto de la gráfica.</p>'
          : '<p class="fk-muted">Todavía no hay lecturas para este lote y periodo.</p>') +
      '</div>' +
      '<div class="fkf-mon-analisis__summary">' +
      '<p><strong>Sobre umbral:</strong> ' +
      over.length +
      ' lectura(s)' +
      (over.length
        ? ' · ' +
          escapeHtml(
            over
              .slice(0, 4)
              .map(function (o) {
                return (o.problem || '') + ' @ ' + (o.unit_title || '');
              })
              .join(' · ')
          )
        : '') +
      '</p>' +
      '<p><strong>Seguimientos:</strong> ' +
      pendingDec.length +
      ' decisión(es) observe/remuestreo</p>' +
      '</div></div>';

    state._monAnalisisRows = comparable;
  }

  function refreshActCatalogUi(selectedTitle, selectedNature) {
    var catId = $('fkfActCat') && $('fkfActCat').value;
    fillTitlePick(catId, selectedTitle || ($('fkfActTitle') && $('fkfActTitle').value) || '');
    fillNatureSelect(catId, selectedNature);
    syncMonitorBlockVisibility();
  }

  async function openActModal(act) {
    var modal = $('fkfActModal');
    if (!modal) return;
    var isEdit = !!(act && act.id);
    var isDup = !!(act && act._dupCosts);
    $('fkfActId').value = isEdit ? act.id : '';
    $('fkfActModalTitle').textContent = isEdit
      ? 'Editar actividad'
      : isDup
        ? 'Duplicar actividad'
        : 'Nueva actividad';
    $('fkfActTitle').value = (act && act.title) || '';
    $('fkfActDate').value = (act && act.activity_date) || todayISO();
    $('fkfActTime').value = act && act.activity_time ? String(act.activity_time).slice(0, 5) : '';
    $('fkfActDesc').value = (act && act.description) || '';
    $('fkfActStatus').value = isDup ? 'scheduled' : (act && act.status) || 'scheduled';
    $('fkfActCost').value = act && act.cost_total != null ? act.cost_total : '';
    var preferredUnit = (act && act.unit_id) || state.filterUnit || '';
    fillUnitSelects();
    fillCatSelect();
    fillCurrencySelects();
    if ($('fkfActUnit')) {
      $('fkfActUnit').value = preferredUnit;
      if (preferredUnit && !$('fkfActUnit').value) $('fkfActUnit').value = '';
    }
    var unitHint = $('fkfActUnitHint');
    if (unitHint) {
      unitHint.hidden = !!(preferredUnit && state.filterUnit);
      unitHint.textContent = state.filterUnit
        ? 'Queda ligada a la unidad en uso. Puedes cambiarla si hace falta.'
        : 'En Inicio estás en “Todas”: elige aquí a qué unidad pertenece esta actividad.';
    }
    var wantCat =
      (act && act.category_id) ||
      ($('fkfActCat').options[0] && $('fkfActCat').options[0].value) ||
      '';
    $('fkfActCat').value = wantCat;
    /* Si el option no pegó (id viejo), no caer en el primero a ciegas. */
    if (wantCat && $('fkfActCat').value !== wantCat) {
      var opt = document.createElement('option');
      opt.value = wantCat;
      opt.textContent = catName(wantCat) || 'Categoría';
      $('fkfActCat').appendChild(opt);
      $('fkfActCat').value = wantCat;
    }
    $('fkfActCostCur').value = (act && act.cost_currency) || state.prefs.preferred_currency || 'MXN';
    var planMonth =
      (act && act.plan_month) ||
      (act && act.activity_date && String(act.activity_date).slice(0, 7)) ||
      monthValue();
    var planWeek =
      (act && act.plan_week != null && act.plan_week !== ''
        ? String(act.plan_week)
        : '') ||
      weekOfMonthFromDate((act && act.activity_date) || todayISO());
    if ($('fkfActPlanMonth')) $('fkfActPlanMonth').value = planMonth;
    if ($('fkfActPlanWeek')) $('fkfActPlanWeek').value = planWeek || '';
    refreshActCatalogUi((act && act.title) || '', (act && act.nature_tag) || '');
    fillMonitorFields(act || null);
    syncRecurUi(isEdit ? act : null);
    state.draftCostLines = [];
    if (isDup && act._dupCosts) {
      state.costsTableOk = true;
      state.draftCostLines = act._dupCosts.slice();
    } else if (isEdit && data().listActivityCosts) {
      var costs = await data().listActivityCosts(act.id);
      if (costs.error && /relation|does not exist|schema cache/i.test(costs.error || '')) {
        state.costsTableOk = false;
      } else if (costs.ok) {
        state.costsTableOk = true;
        state.draftCostLines = (costs.data || []).map(function (c) {
          return {
            concept: c.concept || '',
            amount: c.amount != null ? String(c.amount) : '',
            currency: c.currency || 'MXN',
            supply_id: c.supply_id || '',
            quantity: c.quantity != null ? String(c.quantity) : ''
          };
        });
      }
    }
    renderCostLines();
    if (typeof modal.showModal === 'function') modal.showModal();
    if ($('fkfActUnit') && preferredUnit) $('fkfActUnit').value = preferredUnit;
  }

  function closeActModal() {
    var modal = $('fkfActModal');
    if (!modal) return;
    try {
      if (typeof modal.close === 'function') modal.close();
    } catch (e) {
      /* ignore */
    }
    modal.removeAttribute('open');
  }

  async function finishActSave(msg) {
    closeActModal();
    await reloadAll();
    setMsg('fkfAppMsg', msg || 'Cambios guardados.');
  }

  function preferredUnitId() {
    return state.filterUnit || state.selectedLotId || '';
  }

  function unitOptionsHtml(preferred, emptyLabel) {
    var html =
      '<option value="">' + escapeHtml(emptyLabel || 'General') + '</option>';
    (state.units || []).forEach(function (u) {
      var sel = preferred && u.id === preferred ? ' selected' : '';
      html +=
        '<option value="' +
        escapeHtml(u.id) +
        '"' +
        sel +
        '>' +
        escapeHtml(u.title) +
        '</option>';
    });
    return html;
  }

  function syncProdUnitSelects(opts) {
    opts = opts || {};
    var preferred = preferredUnitId();
    if (!preferred && state.units && state.units.length === 1) {
      preferred = state.units[0].id;
    }
    ['fkfHarUnit', 'fkfSaleUnit', 'fkfActUnit'].forEach(function (id) {
      var el = $(id);
      if (!el || !preferred) return;
      /* No pisar una captura en curso: solo rellenar si está vacío o force. */
      if (!opts.force && el.value) return;
      var ok = Array.prototype.some.call(el.options, function (o) {
        return o.value === preferred;
      });
      if (ok) el.value = preferred;
    });
  }

  function syncSaleCycleHint() {
    var hint = $('fkfSaleCycleHint');
    if (!hint) return;
    if (!state.paso12Ok) {
      hint.textContent = 'Ciclo: sin Paso 12 · la venta no lleva ciclo.';
      return;
    }
    var unitId = ($('fkfSaleUnit') && $('fkfSaleUnit').value) || '';
    var cid = resolveCycleIdForUnit(unitId || null);
    if (!cid) {
      hint.textContent =
        'Ciclo destino: ninguno (no hay ciclo abierto en esta unidad). «Todos los ciclos» solo filtra la consulta.';
      return;
    }
    var c = cycleById(cid);
    hint.textContent =
      'Se guardará en el ciclo: ' +
      cycleLabel(c) +
      (c && c.status === 'open' ? ' (abierto)' : '') +
      '. «Todos los ciclos» es solo filtro de consulta.';
  }

  function fillCycleSelects() {
    var unitScope = state.filterUnit || '';
    var list = cyclesForUnit(unitScope);
    if (!unitScope) list = state.cycles || [];
    var opts =
      '<option value="">Todos los ciclos</option>' +
      list
        .map(function (c) {
          var st = c.status === 'closed' ? ' (cerrado)' : ' (abierto)';
          var unitHint = !unitScope ? ' · ' + unitTitle(c.unit_id) : '';
          return (
            '<option value="' +
            c.id +
            '">' +
            escapeHtml(cycleLabel(c) + st + unitHint) +
            '</option>'
          );
        })
        .join('');
    ['fkfFilterCycle', 'fkfIntelFilterCycle', 'fkfHarFilterCycle'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.innerHTML = state.paso12Ok
        ? opts
        : '<option value="">Corre el SQL Paso 12 (ciclos)</option>';
      el.disabled = !state.paso12Ok;
      if (state.paso12Ok) {
        if (state.filterCycle && list.some(function (c) { return c.id === state.filterCycle; })) {
          el.value = state.filterCycle;
        } else {
          el.value = '';
        }
      }
    });
    if (state.filterCycle && !list.some(function (c) { return c.id === state.filterCycle; })) {
      state.filterCycle = '';
    }
  }

  function fillUnitSelects() {
    var preferred = preferredUnitId();
    if (!preferred && state.units && state.units.length === 1) {
      preferred = state.units[0].id;
    }
    function refillKeep(id, emptyLabel) {
      var el = $(id);
      if (!el) return;
      var cur = el.value || '';
      el.innerHTML = unitOptionsHtml('', emptyLabel);
      var okCur = cur && Array.prototype.some.call(el.options, function (o) {
        return o.value === cur;
      });
      if (okCur) el.value = cur;
      else if (preferred) {
        var okPref = Array.prototype.some.call(el.options, function (o) {
          return o.value === preferred;
        });
        if (okPref && !cur) el.value = preferred;
      }
    }
    refillKeep('fkfActUnit', '— Elegir unidad —');
    refillKeep('fkfHarUnit', 'General');
    refillKeep('fkfSaleUnit', 'General');
    syncProdUnitSelects();
    syncSaleCycleHint();
    fillCropVarietyDatalists();
    var filterHtml =
      '<option value="">Todas las unidades</option>' +
      state.units
        .map(function (u) {
          return '<option value="' + u.id + '">' + escapeHtml(u.title) + '</option>';
        })
        .join('');
    ['fkfFilterUnit', 'fkfIntelFilterUnit'].forEach(function (id) {
      var filter = $(id);
      if (!filter) return;
      var cur = filter.value || state.filterUnit || '';
      filter.innerHTML = filterHtml;
      filter.value = cur || '';
    });
    fillCycleSelects();
    syncLotFabMenu();
  }

  function refreshFilteredViews() {
    renderHome();
    renderActList();
    renderHarvests();
    renderSales();
    renderProdSummary();
    if (state.panel === 'inteligencia') renderIntel();
    if (state.panel === 'unidades') renderUnits();
    if (RUBROS[state.panel]) renderRubro(state.panel);
  }

  function setFilterCycle(cycleId, opts) {
    opts = opts || {};
    state.filterCycle = cycleId || '';
    if (state.filterCycle) {
      var c = cycleById(state.filterCycle);
      if (c && c.unit_id && state.filterUnit !== c.unit_id) {
        state.filterUnit = c.unit_id;
        ['fkfFilterUnit', 'fkfIntelFilterUnit'].forEach(function (id) {
          var el = $(id);
          if (el) el.value = state.filterUnit;
        });
      }
    }
    fillCycleSelects();
    syncProdUnitSelects();
    syncSaleCycleHint();
    renderSideUnitContext();
    if (!opts.skipRender) refreshFilteredViews();
  }

  function setFilterUnit(unitId, opts) {
    opts = opts || {};
    state.filterUnit = unitId || '';
    ['fkfFilterUnit', 'fkfIntelFilterUnit'].forEach(function (id) {
      var el = $(id);
      if (el) el.value = state.filterUnit || '';
    });
    if (state.filterCycle) {
      var c = cycleById(state.filterCycle);
      if (!c || (state.filterUnit && c.unit_id !== state.filterUnit)) {
        state.filterCycle = '';
      }
    }
    if (state.filterUnit && !state.filterCycle) {
      var open = openCycleForUnit(state.filterUnit);
      if (open) state.filterCycle = open.id;
    }
    fillCycleSelects();
    syncProdUnitSelects();
    syncSaleCycleHint();
    renderSideUnitContext();
    if (!opts.skipRender) refreshFilteredViews();
  }

  function fillCatSelect() {
    var el = $('fkfActCat');
    if (!el) return;
    el.innerHTML = state.categories
      .map(function (c) {
        return '<option value="' + c.id + '">' + escapeHtml(c.name) + '</option>';
      })
      .join('');
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function currentFilterUnit() {
    if (!state.filterUnit) return null;
    return (
      (state.units || []).find(function (x) {
        return x.id === state.filterUnit;
      }) || null
    );
  }

  function closeLotFabMenu() {
    var fab = $('fkfLotFab');
    var menu = $('fkfLotFabMenu');
    var btn = $('fkfLotFabBtn');
    if (fab) fab.classList.remove('is-open');
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function syncLotFabMenu() {
    var sel = $('fkfFilterUnit');
    var menu = $('fkfLotFabMenu');
    var nameEl = $('fkfLotFabName');
    var btn = $('fkfLotFabBtn');
    if (!sel || !menu) return;
    var cur = sel.value || '';
    var label = 'Todas las unidades';
    var html = '';
    Array.prototype.forEach.call(sel.options || [], function (opt) {
      var val = opt.value || '';
      var text = String(opt.textContent || '').trim() || (val ? val : 'Todas las unidades');
      if (val === cur) label = text;
      html +=
        '<button type="button" class="fkf-lot-fab__opt' +
        (val === cur ? ' is-on' : '') +
        '" role="option" aria-selected="' +
        (val === cur ? 'true' : 'false') +
        '" data-fkf-lot-fab-opt="' +
        escapeHtml(val) +
        '">' +
        escapeHtml(text) +
        '</button>';
    });
    menu.innerHTML = html;
    if (nameEl) nameEl.textContent = label;
    if (btn) btn.setAttribute('aria-label', 'Unidad: ' + label);
  }

  function openLotFabMenu() {
    var fab = $('fkfLotFab');
    var menu = $('fkfLotFabMenu');
    var btn = $('fkfLotFabBtn');
    if (!fab || !menu || fab.hidden) return;
    syncLotFabMenu();
    fab.classList.add('is-open');
    menu.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    var on = menu.querySelector('.fkf-lot-fab__opt.is-on');
    if (on && typeof on.focus === 'function') on.focus();
  }

  function pickLotFabUnit(unitId) {
    var sel = $('fkfFilterUnit');
    if (!sel) return;
    var next = unitId || '';
    if (sel.value === next) {
      closeLotFabMenu();
      return;
    }
    sel.value = next;
    closeLotFabMenu();
    if (typeof sel.dispatchEvent === 'function') {
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  /** Botón flotante inferior derecho: unidad en vista (menú propio). */
  function renderSideUnitContext() {
    var fab = $('fkfLotFab');
    var sel = $('fkfFilterUnit');
    var btn = $('fkfLotFabBtn');
    if (!fab && !sel) return;
    var u = currentFilterUnit();
    var name = u ? String(u.title || 'Unidad').trim() : 'Todas las unidades';
    var tip = name;
    if (u) {
      var tipBits = [name];
      if (u.crop) tipBits.push(u.crop);
      if (u.area_ha != null) tipBits.push(u.area_ha + ' ha');
      if (state.filterCycle) {
        var sc = cycleById(state.filterCycle);
        if (sc) tipBits.push('Ciclo: ' + cycleLabel(sc));
      }
      tip = tipBits.join(' · ');
    }
    if (fab) {
      fab.hidden = false;
      fab.classList.toggle('has-unit', !!u);
      fab.title = tip + ' · toca para cambiar';
    }
    if (btn) {
      btn.title = tip + ' · toca para cambiar';
      btn.setAttribute('aria-label', 'Unidad: ' + name);
    }
    syncLotFabMenu();
  }

  function renderHome() {
    var name = (state.user && (state.user.user_metadata && state.user.user_metadata.full_name)) || '';
    var greetEl = $('fkfHomeGreet');
    if (greetEl) {
      greetEl.textContent = greet() + (name ? ', ' + name : '');
    }
    var dateEl = $('fkfHomeDate');
    if (dateEl) dateEl.textContent = formatDateLong();
    renderSideUnitContext();

    var list = filteredActivities();
    var unitsN = state.units.length;
    var todo = 0;
    var progress = 0;
    var done = 0;
    var overdue = 0;
    list.forEach(function (a) {
      if (isOverdue(a)) overdue += 1;
      if (a.status === 'scheduled' || a.status === 'draft') todo += 1;
      else if (a.status === 'in_progress') progress += 1;
      else if (a.status === 'completed') done += 1;
    });
    setText('fkfStatUnits', unitsN);
    setText('fkfStatTodo', todo);
    setText('fkfStatProgress', progress);
    setText('fkfStatDone', done);
    setText('fkfStatOverdue', overdue);

    renderHomeUnits();
    renderHomePriority(list);
    renderHomeRubros(list);
    setHomeView(state.homeView || 'agenda');
    if (state.homeView === 'cal') renderHomeCalendar();
    else renderAgenda(list);
    renderCosts(list);
    renderCats(list);
    renderProdSummary(list);
  }

  function homeRubroOrder() {
    return ['fertilizacion', 'fumigacion', 'culturales', 'monitoreo', 'manoobra', 'cosecha', 'otros'];
  }

  function renderHomeRubros(list) {
    var grid = $('fkfHomeRubrosGrid');
    if (!grid) return;
    var html = homeRubroOrder()
      .map(function (key) {
        var def = RUBROS[key];
        if (!def) return '';
        var rubroList = (list || []).filter(function (a) {
          return activityBelongsToRubro(a, key);
        });
        var st = rubroStats(rubroList);
        return (
          '<button type="button" class="fkf-home-rubro-tile' +
          (st.overdue ? ' has-overdue' : '') +
          '" data-fkf-jump="' +
          escapeHtml(key) +
          '">' +
          '<span class="fkf-home-rubro-tile__label">' +
          escapeHtml(def.label) +
          '</span>' +
          '<span class="fkf-home-rubro-tile__n">' +
          st.total +
          '</span>' +
          '<span class="fkf-home-rubro-tile__meta">' +
          st.pending +
          ' pend. · ' +
          st.done +
          ' cumpl.' +
          (st.overdue ? ' · ' + st.overdue + ' venc.' : '') +
          '</span>' +
          '<span class="fkf-home-rubro-tile__bar" aria-hidden="true"><span style="width:' +
          st.pct +
          '%"></span></span>' +
          '<span class="fkf-home-rubro-tile__pct">' +
          (st.total ? st.pct + '% avance' : 'Sin actividades') +
          '</span></button>'
        );
      })
      .join('');
    grid.innerHTML = html || '<p class="fk-muted">Sin rubros.</p>';
  }

  function unitActivityStats(unitId) {
    var acts = (state.activities || []).filter(function (a) {
      if (a.unit_id !== unitId || a.status === 'cancelled') return false;
      if (state.filterCycle && a.cycle_id !== state.filterCycle) return false;
      if (state.filterMonth && String(a.activity_date || '').slice(0, 7) !== state.filterMonth) {
        return false;
      }
      return true;
    });
    var pending = 0;
    var done = 0;
    var overdue = 0;
    var inProgress = 0;
    acts.forEach(function (a) {
      if (a.status === 'completed') done += 1;
      else {
        pending += 1;
        if (a.status === 'in_progress') inProgress += 1;
        if (isOverdue(a)) overdue += 1;
      }
    });
    var next = sortByDateAsc(
      acts.filter(function (a) {
        return a.status !== 'completed';
      })
    )[0];
    return {
      total: acts.length,
      pending: pending,
      done: done,
      overdue: overdue,
      inProgress: inProgress,
      next: next || null
    };
  }

  function renderHomeUnits() {
    var grid = $('fkfHomeUnitsGrid');
    var nEl = $('fkfHomeUnitsN');
    if (nEl) nEl.textContent = String((state.units || []).length);
    if (!grid) return;
    if (!(state.units || []).length) {
      grid.innerHTML =
        '<div class="fkf-home-units-empty">' +
        '<p class="fk-muted">Aún no tienes unidades de producción.</p>' +
        '<button type="button" class="fk-btn fk-btn--inline" id="fkfHomeUnitsEmptyAdd">Agregar unidad de producción</button>' +
        '</div>';
      var emptyBtn = $('fkfHomeUnitsEmptyAdd');
      if (emptyBtn) {
        emptyBtn.onclick = function () {
          openUnitEditor(null);
        };
      }
      return;
    }
    grid.innerHTML = state.units
      .map(function (u) {
        var st = unitActivityStats(u.id);
        var active = state.filterUnit === u.id;
        var pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
        var cropLine = [u.crop || 'Sin cultivo', u.variety].filter(Boolean).join(' · ');
        var manager = String(u.manager_name || '').trim();
        var nextTxt = st.next
          ? 'Próxima: ' +
            (st.next.title || 'Actividad') +
            ' · ' +
            formatActDate(st.next.activity_date)
          : 'Sin pendientes en el periodo';
        return (
          '<article class="fkf-home-unit-card' +
          (active ? ' is-active' : '') +
          (st.overdue ? ' has-overdue' : '') +
          '">' +
          '<button type="button" class="fkf-home-unit-card__main" data-fkf-home-unit="' +
          escapeHtml(u.id) +
          '">' +
          '<div class="fkf-home-unit-card__top">' +
          '<div>' +
          '<p class="fkf-home-unit-card__kicker">Unidad de producción</p>' +
          '<h4 class="fkf-home-unit-card__title">' +
          escapeHtml(u.title || 'Sin nombre') +
          '</h4>' +
          '<p class="fkf-home-unit-card__crop">' +
          escapeHtml(cropLine) +
          '</p>' +
          '</div>' +
          (active
            ? '<span class="fkf-home-unit-card__badge">En uso</span>'
            : '<span class="fkf-home-unit-card__badge fkf-home-unit-card__badge--ghost">Usar</span>') +
          '</div>' +
          '<div class="fkf-home-unit-card__meta">' +
          (u.area_ha != null
            ? '<span>' + escapeHtml(String(u.area_ha)) + ' ha</span>'
            : '<span class="is-muted">Sin superficie</span>') +
          (manager ? '<span>Encargado: ' + escapeHtml(manager) + '</span>' : '') +
          '<span>' +
          st.total +
          (st.total === 1 ? ' actividad' : ' actividades') +
          (state.filterMonth ? ' · ' + escapeHtml(monthLabel(state.filterMonth)) : '') +
          '</span>' +
          '</div>' +
          '<div class="fkf-home-unit-card__stats" aria-label="Resumen de actividades">' +
          '<div class="fkf-home-unit-stat fkf-home-unit-stat--pending">' +
          '<strong>' +
          st.pending +
          '</strong><span>Pendientes</span></div>' +
          '<div class="fkf-home-unit-stat fkf-home-unit-stat--done">' +
          '<strong>' +
          st.done +
          '</strong><span>Cumplidas</span></div>' +
          '<div class="fkf-home-unit-stat fkf-home-unit-stat--overdue">' +
          '<strong>' +
          st.overdue +
          '</strong><span>Vencidas</span></div>' +
          '</div>' +
          '<div class="fkf-home-unit-card__bar" aria-hidden="true">' +
          '<span style="width:' +
          pct +
          '%"></span>' +
          '</div>' +
          '<p class="fkf-home-unit-card__pct">' +
          (st.total
            ? pct + '% cumplidas · ' + st.done + ' de ' + st.total
            : 'Sin actividades en el periodo') +
          '</p>' +
          '<p class="fkf-home-unit-card__next">' +
          escapeHtml(nextTxt) +
          '</p>' +
          '</button>' +
          '<div class="fkf-home-unit-card__foot">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-home-unit-act="' +
          escapeHtml(u.id) +
          '">+ Actividad</button>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-edit-lot="' +
          escapeHtml(u.id) +
          '">Editar</button>' +
          '</div></article>'
        );
      })
      .join('');
  }

  function renderHomePriority(list) {
    var today = todayISO();
    var todayItems = sortByDateAsc(
      list.filter(function (a) {
        return a.status !== 'completed' && a.status !== 'cancelled' && a.activity_date === today;
      })
    );
    var overdueItems = sortByDateAsc(list.filter(isOverdue));
    setText('fkfHomeTodayN', todayItems.length);
    setText('fkfHomeOverdueN', overdueItems.length);
    var todayEl = $('fkfHomeTodayList');
    if (todayEl) {
      todayEl.innerHTML = todayItems.length
        ? todayItems
            .slice(0, 14)
            .map(function (a) {
              return actRowHtml(a, { showDone: true });
            })
            .join('')
        : '<p class="fk-muted">Nada para hoy. Buen día en campo.</p>';
    }
    var overdueEl = $('fkfHomeOverdueList');
    if (overdueEl) {
      overdueEl.innerHTML = overdueItems.length
        ? overdueItems
            .slice(0, 14)
            .map(function (a) {
              return actRowHtml(a, { showDone: true });
            })
            .join('')
        : '<p class="fk-muted">Sin vencidas.</p>';
    }
  }

  function setText(id, v) {
    var el = $(id);
    if (el) el.textContent = v;
  }

  function renderAgenda(list) {
    var el = $('fkfHomeAgenda');
    if (!el) return;
    document.querySelectorAll('[data-fkf-agenda]').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-fkf-agenda') === state.agendaScope);
    });
    var items = filterAgendaScope(list, state.agendaScope || 'today');
    if (!items.length) {
      el.innerHTML =
        '<p class="fk-muted">Nada en este alcance. Cambia Hoy / Semana / Mes o crea una actividad.</p>';
      return;
    }
    el.innerHTML = items
      .map(function (a) {
        return actRowHtml(a);
      })
      .join('');
  }

  function renderHomeCalendar() {
    ensureHomeCalState();
    var label = $('fkfHomeCalMonthLabel');
    if (label) label.textContent = monthLabel(state.homeCalMonth);
    var grid = $('fkfHomeCalGrid');
    var byDay = {};
    /* Mes del calendario ≠ filtro Periodo general (unidad/ciclo sí aplican). */
    var calList = activitiesForCalendarMonth(state.homeCalMonth);
    calList.forEach(function (a) {
      var key = String(a.activity_date || '').slice(0, 10);
      if (!key) return;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(a);
    });
    Object.keys(byDay).forEach(function (k) {
      byDay[k] = sortByDateAsc(byDay[k]);
    });
    if (grid) {
      grid.className = 'fk-cal__grid fk-cal__grid--rich';
      var parts = String(state.homeCalMonth).split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]) - 1;
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      var html = '';
      var i;
      for (i = 0; i < startPad; i += 1) {
        html += '<div class="fk-cal__cell fk-cal__cell--rich is-empty"></div>';
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso =
          y +
          '-' +
          String(m + 1).padStart(2, '0') +
          '-' +
          String(i).padStart(2, '0');
        html += calDayCellHtml(iso, byDay[iso] || [], {
          selected: iso === state.homeCalSelectedDate,
          home: true
        });
      }
      grid.innerHTML = html;
    }
    var dayActs = byDay[state.homeCalSelectedDate] || [];
    var dayTitle = $('fkfHomeCalDayTitle');
    if (dayTitle) {
      dayTitle.textContent =
        'Día ' +
        formatActDate(state.homeCalSelectedDate) +
        ' · ' +
        dayActs.length +
        (dayActs.length === 1 ? ' actividad' : ' actividades');
    }
    var dayList = $('fkfHomeCalDayList');
    if (dayList) {
      dayList.innerHTML = dayActs.length
        ? dayActs.map(calDayCardHtml).join('')
        : '<p class="fk-muted">Sin actividades este día. Usa Agregar.</p>';
    }
    var fromDay = state.homeCalSelectedDate || todayISO();
    var period = sortByDateAsc(
      calList.filter(function (a) {
        if (a.status === 'completed') return false;
        var key = String(a.activity_date || '').slice(0, 10);
        return key && key >= fromDay;
      })
    );
    var periodTitle = $('fkfHomeCalPeriodTitle');
    if (periodTitle) {
      periodTitle.textContent = period.length
        ? 'Programadas · ' + period.length + (period.length === 1 ? ' actividad' : ' actividades')
        : 'Programadas del mes';
    }
    var periodList = $('fkfHomeCalPeriodList');
    if (periodList) {
      periodList.innerHTML = period.length
        ? period.map(calDayCardHtml).join('')
        : '<p class="fk-muted">No hay actividades programadas desde el día seleccionado.</p>';
    }
  }

  function renderCosts(list) {
    var total = 0;
    var byCat = {};
    list.forEach(function (a) {
      var n = Number(a.cost_total);
      if (!n || isNaN(n)) return;
      total += n;
      var key = catName(a.category_id);
      byCat[key] = (byCat[key] || 0) + n;
    });
    var cur = state.prefs.preferred_currency || 'MXN';
    setText(
      'fkfCostTotal',
      total
        ? total.toLocaleString('es-MX', { style: 'currency', currency: cur.length === 3 ? cur : 'MXN' })
        : 'Sin costos en el periodo'
    );
    var bars = $('fkfCostBars');
    if (!bars) return;
    var entries = Object.keys(byCat).map(function (k) {
      return { k: k, v: byCat[k] };
    });
    entries.sort(function (a, b) {
      return b.v - a.v;
    });
    if (!entries.length) {
      bars.innerHTML = '<p class="fk-muted">Registra un costo opcional al guardar una actividad.</p>';
      return;
    }
    bars.innerHTML = entries
      .slice(0, 6)
      .map(function (e) {
        var pct = total ? Math.round((e.v / total) * 100) : 0;
        return (
          '<div class="fkf-cost-row"><span>' +
          escapeHtml(e.k) +
          '</span><div class="fkf-cost-row__bar"><div class="fkf-cost-row__fill" style="width:' +
          pct +
          '%"></div></div><span>' +
          pct +
          '%</span></div>'
        );
      })
      .join('');
  }

  function renderCats(list) {
    var el = $('fkfDashCats');
    if (!el) return;
    var tiles = homeRubroOrder().map(function (key) {
      var def = RUBROS[key];
      if (!def) return '';
      var ids = categoryIdsForRubro(key);
      var rubroList = (list || []).filter(function (a) {
        return activityBelongsToRubro(a, key);
      });
      var st = rubroStats(rubroList);
      var cat = (state.categories || []).find(function (c) {
        return ids.indexOf(c.id) >= 0;
      });
      var color = (cat && cat.color_hex) || '#64748b';
      return (
        '<button type="button" class="fkf-cat-tile fkf-cat-tile--btn" style="border-left:4px solid ' +
        escapeHtml(color) +
        '" data-fkf-jump="' +
        escapeHtml(key) +
        '"><span class="fkf-cat-tile__n">' +
        st.total +
        '</span><span class="fkf-cat-tile__l">' +
        escapeHtml(def.label) +
        '</span><span class="fkf-cat-tile__sub">' +
        st.pending +
        ' pend. · ' +
        st.done +
        ' cumpl.' +
        (st.overdue ? ' · ' + st.overdue + ' venc.' : '') +
        '</span></button>'
      );
    });
    el.innerHTML = tiles.join('') || '<p class="fk-muted">Sin rubros (corre el SQL Paso 1).</p>';
  }

  function filterByUnitMonth(rows, dateField) {
    var list = rows.slice();
    if (state.filterUnit) {
      list = list.filter(function (r) {
        return r.unit_id === state.filterUnit;
      });
    }
    if (state.filterCycle) {
      list = list.filter(matchesCycleFilter);
    }
    if (state.filterMonth) {
      list = list.filter(function (r) {
        return String(r[dateField] || '').slice(0, 7) === state.filterMonth;
      });
    }
    return list;
  }

  function moneyFmtCur(n, cur) {
    cur = cur || state.prefs.preferred_currency || 'MXN';
    try {
      return Number(n || 0).toLocaleString('es-MX', {
        style: 'currency',
        currency: cur.length === 3 ? cur : 'MXN'
      });
    } catch (e) {
      return String(n);
    }
  }

  /** No mezcla monedas: "MXN $2,700 · USD $10". */
  function moneyFmtByCurMap(map, field, fallbackCur) {
    map = map || {};
    var keys = Object.keys(map).filter(function (c) {
      var row = map[c];
      var n = field ? Number(row && row[field]) : Number(row);
      return !isNaN(n) && Math.abs(n) > 1e-9;
    });
    if (!keys.length) {
      return moneyFmtCur(0, fallbackCur || state.prefs.preferred_currency || 'MXN');
    }
    keys.sort(function (a, b) {
      return a.localeCompare(b);
    });
    return keys
      .map(function (c) {
        var row = map[c];
        var n = field ? Number(row && row[field]) : Number(row);
        return moneyFmtCur(n, c);
      })
      .join(' · ');
  }

  function collectionMoneyTriadHtml(m, cur) {
    var soldTxt =
      m.moneyByCur && Object.keys(m.moneyByCur).length
        ? moneyFmtByCurMap(m.moneyByCur, 'sold', cur)
        : moneyFmtCur(m.sold, cur);
    var colTxt =
      m.moneyByCur && Object.keys(m.moneyByCur).length
        ? moneyFmtByCurMap(m.moneyByCur, 'collected', cur)
        : moneyFmtCur(m.collected, cur);
    var pendTxt =
      m.moneyByCur && Object.keys(m.moneyByCur).length
        ? moneyFmtByCurMap(m.moneyByCur, 'pending', cur)
        : moneyFmtCur(m.pendingMoney != null ? m.pendingMoney : m.pending, cur);
    return (
      '<div class="fkf-money-triad" role="group" aria-label="Vendido, cobrado y por cobrar">' +
      '<div class="fkf-money-block fkf-money-block--sold">' +
      '<span class="fkf-money-block__n">' +
      escapeHtml(soldTxt) +
      '</span>' +
      '<span class="fkf-money-block__l">Vendido</span>' +
      '</div>' +
      '<div class="fkf-money-block fkf-money-block--collected">' +
      '<span class="fkf-money-block__n">' +
      escapeHtml(colTxt) +
      '</span>' +
      '<span class="fkf-money-block__l">Cobrado</span>' +
      '</div>' +
      '<div class="fkf-money-block fkf-money-block--pending">' +
      '<span class="fkf-money-block__n">' +
      escapeHtml(pendTxt) +
      '</span>' +
      '<span class="fkf-money-block__l">Por cobrar</span>' +
      '</div>' +
      '</div>'
    );
  }

  function renderProdSummary(list) {
    var el = $('fkfProdSummary');
    if (!el) return;
    if (!state.prodTablesOk) {
      el.textContent = 'Corre el SQL Paso 3 para cosechas y ventas.';
      return;
    }
    var m = computeProductionMetrics();
    var cur = state.prefs.preferred_currency || 'MXN';
    var fmt = function (n) {
      return moneyFmtCur(n, cur);
    };
    var fmtKg = function (n) {
      return (n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 });
    };
    var utilTxt =
      m.utilByCur && Object.keys(m.utilByCur).length
        ? moneyFmtByCurMap(m.utilByCur, null, cur)
        : fmt(m.util);
    var costTxt =
      m.costByCur && Object.keys(m.costByCur).length
        ? moneyFmtByCurMap(m.costByCur, null, cur)
        : fmt(m.costSum);
    var priceTxt =
      m.pricePerKgByCur && Object.keys(m.pricePerKgByCur).length
        ? moneyFmtByCurMap(m.pricePerKgByCur, null, cur) + '/kg'
        : m.costPerKg != null
          ? fmt(m.costPerKg) + '/kg'
          : '';
    var cropBreak = '';
    if (m.byCropVariety && Object.keys(m.byCropVariety).length) {
      cropBreak =
        '<div class="fkf-prod-crop-break" style="margin-top:10px;">' +
        Object.keys(m.byCropVariety)
          .sort(function (a, b) {
            return a.localeCompare(b, 'es');
          })
          .map(function (crop) {
            var vars = m.byCropVariety[crop] || {};
            var total = m.byCrop[crop] || 0;
            var parts = Object.keys(vars)
              .sort(function (a, b) {
                return a.localeCompare(b, 'es');
              })
              .map(function (v) {
                return escapeHtml(v) + ' ' + fmtKg(vars[v]) + ' kg';
              })
              .join(' · ');
            return (
              '<p style="margin:0 0 4px;font-size:0.82rem;"><strong>' +
              escapeHtml(crop) +
              '</strong> ' +
              fmtKg(total) +
              ' kg' +
              (parts ? ' → ' + parts : '') +
              '</p>'
            );
          })
          .join('') +
        '</div>';
    }
    el.innerHTML =
      '<div class="fkf-prod-stock" aria-label="Inventario de kilos">' +
      '<div class="fkf-prod-stock__cell">' +
      '<strong>' +
      escapeHtml(fmtKg(m.kg)) +
      '</strong><span>kg cosechados</span></div>' +
      '<div class="fkf-prod-stock__cell">' +
      '<strong>' +
      escapeHtml(fmtKg(m.soldKg)) +
      '</strong><span>kg vendidos</span></div>' +
      '<div class="fkf-prod-stock__cell fkf-prod-stock__cell--avail">' +
      '<strong>' +
      escapeHtml(fmtKg(m.availableKg)) +
      '</strong><span>kg disponibles</span></div>' +
      '</div>' +
      cropBreak +
      collectionMoneyTriadHtml(m, cur) +
      '<p class="fkf-prod-summary__meta">' +
      'Costos: <strong>' +
      escapeHtml(costTxt) +
      '</strong>' +
      ' · Utilidad est.: <strong>' +
      escapeHtml(utilTxt) +
      '</strong>' +
      (priceTxt ? ' · Precio/kg: <strong>' + escapeHtml(priceTxt) + '</strong>' : '') +
      (m.incomplete ? ' · <span class="fkf-warn">Costos incompletos</span>' : '') +
      (m.hars.length || m.sales.length ? '' : ' · Aún sin cosechas/ventas en el filtro.') +
      '</p>';
  }

  function ensureHarCalState() {
    if (!state.harCalMonth) state.harCalMonth = monthValue();
    if (!state.harCalSelectedDate) state.harCalSelectedDate = todayISO();
  }

  function fmtMoneyHar(n, cur) {
    cur = cur || state.prefs.preferred_currency || 'MXN';
    try {
      return Number(n).toLocaleString('es-MX', {
        style: 'currency',
        currency: cur.length === 3 ? cur : 'MXN'
      });
    } catch (e) {
      return String(n) + ' ' + cur;
    }
  }

  function harvestListFiltered() {
    return filterByUnitMonth(state.harvests, 'harvest_date')
      .slice()
      .sort(function (a, b) {
        var da = String(a.harvest_date || '');
        var db = String(b.harvest_date || '');
        if (da !== db) return db.localeCompare(da);
        return String(b.id || '').localeCompare(String(a.id || ''));
      });
  }

  function setHarView(view) {
    state.harView = view || 'dash';
    document.querySelectorAll('[data-fkf-har-view]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fkf-har-view') === state.harView);
    });
    var dash = $('fkfHarDashPane');
    var cal = $('fkfHarCalPane');
    var lista = $('fkfHarListaPane');
    if (dash) {
      dash.hidden = state.harView !== 'dash';
      dash.classList.toggle('is-on', state.harView === 'dash');
    }
    if (cal) {
      cal.hidden = state.harView !== 'cal';
      cal.classList.toggle('is-on', state.harView === 'cal');
    }
    if (lista) {
      lista.hidden = state.harView !== 'lista';
      lista.classList.toggle('is-on', state.harView === 'lista');
    }
  }

  function harCardHtml(h) {
    var yieldHa = '';
    if (h.kg != null && h.area_ha && Number(h.area_ha) > 0) {
      yieldHa = (Number(h.kg) / Number(h.area_ha)).toFixed(1) + ' kg/ha';
    }
    var note = String(h.notes || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (note.length > 100) note = note.slice(0, 100).trim() + '…';
    var cropLine = [h.crop, h.variety].filter(Boolean).join(' · ') || 'Sin cultivo';
    var costKg =
      h.kg != null && Number(h.kg) > 0 && h.cost_harvest != null
        ? Number(h.cost_harvest) / Number(h.kg)
        : null;
    return (
      '<article class="fkf-har-card">' +
      '<div class="fkf-har-card__body">' +
      '<div class="fkf-har-card__head">' +
      '<p class="fkf-har-card__date">' +
      escapeHtml(formatActDate(h.harvest_date)) +
      '</p>' +
      (h.cut_number != null
        ? '<span class="fkf-har-card__cut">Corte ' + escapeHtml(String(h.cut_number)) + '</span>'
        : '') +
      '</div>' +
      '<p class="fkf-har-card__crop">' +
      escapeHtml(cropLine) +
      '</p>' +
      '<p class="fkf-har-card__lot">' +
      escapeHtml(unitTitle(h.unit_id)) +
      '</p>' +
      '<div class="fkf-har-card__chips">' +
      (h.kg != null
        ? '<span class="fkf-har-card__chip fkf-har-card__chip--kg">' +
          escapeHtml(String(h.kg)) +
          ' kg</span>'
        : '') +
      (h.boxes != null
        ? '<span class="fkf-har-card__chip">' + escapeHtml(String(h.boxes)) + ' cajas</span>'
        : '') +
      (h.area_ha != null
        ? '<span class="fkf-har-card__chip">' + escapeHtml(String(h.area_ha)) + ' ha</span>'
        : '') +
      (yieldHa ? '<span class="fkf-har-card__chip">' + escapeHtml(yieldHa) + '</span>' : '') +
      (h.quality
        ? '<span class="fkf-har-card__chip">' + escapeHtml(h.quality) + '</span>'
        : '') +
      (h.cost_harvest != null
        ? '<span class="fkf-har-card__chip fkf-har-card__chip--cost">' +
          escapeHtml(String(h.cost_harvest)) +
          ' ' +
          escapeHtml(h.cost_currency || '') +
          '</span>'
        : '') +
      (costKg != null
        ? '<span class="fkf-har-card__chip">' + costKg.toFixed(2) + ' /kg costo</span>'
        : '') +
      '</div>' +
      '<p class="fkf-har-card__notes' +
      (note ? '' : ' fkf-har-card__notes--empty') +
      '">' +
      escapeHtml(note || 'Sin notas') +
      '</p>' +
      '</div>' +
      '<div class="fkf-har-card__foot">' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-har="' +
      escapeHtml(h.id) +
      '">Eliminar</button></div></article>'
    );
  }

  function renderHarvestStats(list) {
    var stats = $('fkfHarStats');
    var countEl = $('fkfHarCount');
    var n = (list || []).length;
    if (countEl) countEl.textContent = String(n);
    if (!stats) return;
    var kg = 0;
    var cost = 0;
    var boxes = 0;
    var cuts = {};
    (list || []).forEach(function (h) {
      if (h.kg != null && !isNaN(Number(h.kg))) kg += Number(h.kg);
      if (h.cost_harvest != null && !isNaN(Number(h.cost_harvest))) cost += Number(h.cost_harvest);
      if (h.boxes != null && !isNaN(Number(h.boxes))) boxes += Number(h.boxes);
      var crop = String(h.crop || '').trim() || 'Sin cultivo';
      if (!cuts[crop]) cuts[crop] = 0;
      cuts[crop] += 1;
    });
    var sales = filterByUnitMonth(state.sales, 'sale_date');
    var saleKg = 0;
    var saleGross = 0;
    sales.forEach(function (s) {
      if (s.quantity_kg != null && !isNaN(Number(s.quantity_kg))) saleKg += Number(s.quantity_kg);
      var inc = Number(s.net_income != null ? s.net_income : s.gross_income);
      if (!isNaN(inc) && inc) saleGross += inc;
    });
    var avgSale = saleKg > 0 ? saleGross / saleKg : null;
    var costPerKg = kg > 0 && cost ? cost / kg : null;
    var cropN = Object.keys(cuts).length;
    stats.innerHTML =
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--done"><strong>' +
      n +
      '</strong><span>Cosechas</span></div>' +
      '<div class="fkf-home-unit-stat"><strong>' +
      cropN +
      '</strong><span>Cultivos</span></div>' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--done"><strong>' +
      kg.toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
      '</strong><span>kg totales</span></div>' +
      (boxes
        ? '<div class="fkf-home-unit-stat"><strong>' +
          boxes.toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
          '</strong><span>cajas</span></div>'
        : '') +
      '<div class="fkf-home-unit-stat"><strong>' +
      (cost ? escapeHtml(fmtMoneyHar(cost)) : '—') +
      '</strong><span>Costo cortes</span></div>' +
      '<div class="fkf-home-unit-stat"><strong>' +
      (costPerKg != null ? escapeHtml(fmtMoneyHar(costPerKg)) + '/kg' : '—') +
      '</strong><span>Costo / kg</span></div>' +
      '<div class="fkf-home-unit-stat fkf-home-unit-stat--pending"><strong>' +
      (avgSale != null ? escapeHtml(fmtMoneyHar(avgSale)) + '/kg' : '—') +
      '</strong><span>Precio venta</span></div>';
  }

  function renderHarvestDash(list) {
    var bars = $('fkfHarCropBars');
    var timeline = $('fkfHarTimeline');
    if (!bars || !timeline) return;
    if (!(list || []).length) {
      bars.innerHTML =
        '<p class="fk-muted">Registra el primer corte para ver el avance por cultivo.</p>';
      timeline.innerHTML = '';
      return;
    }
    var byCrop = {};
    var totalKg = 0;
    list.forEach(function (h) {
      var crop = String(h.crop || '').trim() || 'Sin cultivo';
      var vari = varietyLabel(h.variety);
      if (!byCrop[crop]) byCrop[crop] = { kg: 0, n: 0, cost: 0, vars: {} };
      byCrop[crop].n += 1;
      if (h.kg != null) {
        var hk = Number(h.kg) || 0;
        byCrop[crop].kg += hk;
        byCrop[crop].vars[vari] = (byCrop[crop].vars[vari] || 0) + hk;
        totalKg += hk;
      }
      if (h.cost_harvest != null) byCrop[crop].cost += Number(h.cost_harvest) || 0;
    });
    var entries = Object.keys(byCrop).map(function (k) {
      return {
        crop: k,
        kg: byCrop[k].kg,
        n: byCrop[k].n,
        cost: byCrop[k].cost,
        vars: byCrop[k].vars
      };
    });
    entries.sort(function (a, b) {
      return b.kg - a.kg || b.n - a.n;
    });
    bars.innerHTML =
      '<p class="fkf-har-section-label">Avance por cultivo</p>' +
      entries
        .map(function (e) {
          var pct = totalKg > 0 ? Math.round((e.kg / totalKg) * 100) : e.n ? Math.round(100 / entries.length) : 0;
          var varLine = Object.keys(e.vars || {})
            .sort(function (a, b) {
              return a.localeCompare(b, 'es');
            })
            .map(function (v) {
              return (
                escapeHtml(v) +
                ' ' +
                Number(e.vars[v] || 0).toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
                ' kg'
              );
            })
            .join(' · ');
          return (
            '<div class="fkf-har-crop-row">' +
            '<div class="fkf-har-crop-row__top">' +
            '<strong>' +
            escapeHtml(e.crop) +
            '</strong>' +
            '<span>' +
            e.n +
            (e.n === 1 ? ' cosecha' : ' cosechas') +
            ' · ' +
            e.kg.toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
            ' kg' +
            (e.cost ? ' · ' + escapeHtml(fmtMoneyHar(e.cost)) : '') +
            '</span></div>' +
            (varLine
              ? '<p class="fk-muted" style="margin:4px 0 0;font-size:0.78rem;">' + varLine + '</p>'
              : '') +
            '<div class="fkf-har-crop-row__bar" aria-hidden="true"><span style="width:' +
            pct +
            '%"></span></div>' +
            '<p class="fkf-har-crop-row__pct">' +
            pct +
            '% del volumen</p></div>'
          );
        })
        .join('');
    var chron = list.slice().sort(function (a, b) {
      return String(a.harvest_date || '').localeCompare(String(b.harvest_date || ''));
    });
    timeline.innerHTML =
      '<p class="fkf-har-section-label">Línea de cortes</p>' +
      '<ol class="fkf-har-timeline__list">' +
      chron
        .map(function (h, i) {
          var crop = [h.crop, h.variety].filter(Boolean).join(' · ') || 'Sin cultivo';
          return (
            '<li class="fkf-har-timeline__item">' +
            '<span class="fkf-har-timeline__n">' +
            (i + 1) +
            '</span>' +
            '<div>' +
            '<strong>' +
            escapeHtml(formatActDate(h.harvest_date)) +
            '</strong>' +
            (h.cut_number != null ? ' · Corte ' + escapeHtml(String(h.cut_number)) : '') +
            '<p>' +
            escapeHtml(crop) +
            (h.kg != null ? ' · ' + escapeHtml(String(h.kg)) + ' kg' : '') +
            (h.cost_harvest != null
              ? ' · ' + escapeHtml(String(h.cost_harvest)) + ' ' + escapeHtml(h.cost_currency || '')
              : '') +
            '</p></div></li>'
          );
        })
        .join('') +
      '</ol>';
  }

  function renderHarvestCalendar(list) {
    ensureHarCalState();
    var label = $('fkfHarCalMonthLabel');
    if (label) label.textContent = monthLabel(state.harCalMonth);
    var grid = $('fkfHarCalGrid');
    var byDay = {};
    (list || []).forEach(function (h) {
      var key = String(h.harvest_date || '').slice(0, 10);
      if (!key) return;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(h);
    });
    if (grid) {
      grid.className = 'fk-cal__grid fk-cal__grid--rich';
      var parts = String(state.harCalMonth).split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]) - 1;
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      var html = '';
      var i;
      for (i = 0; i < startPad; i += 1) {
        html += '<div class="fk-cal__cell fk-cal__cell--rich is-empty"></div>';
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso =
          y +
          '-' +
          String(m + 1).padStart(2, '0') +
          '-' +
          String(i).padStart(2, '0');
        var dayHars = byDay[iso] || [];
        var selected = iso === state.harCalSelectedDate ? ' is-selected' : '';
        var today = iso === todayISO() ? ' is-today' : '';
        var kgDay = 0;
        dayHars.forEach(function (h) {
          if (h.kg != null) kgDay += Number(h.kg) || 0;
        });
        html +=
          '<div class="fk-cal__cell fk-cal__cell--rich' +
          selected +
          today +
          (dayHars.length ? ' has-har' : '') +
          '" data-fkf-har-cal-day="' +
          escapeHtml(iso) +
          '">' +
          '<div class="fk-cal__cell-top">' +
          '<span class="fk-cal__num">' +
          i +
          '</span></div>' +
          '<div class="fk-cal__chips">' +
          (dayHars.length
            ? '<button type="button" class="fk-cal-chip fk-cal-chip--done" data-fkf-har-cal-day="' +
              escapeHtml(iso) +
              '"><span class="fk-cal-chip__txt"><strong>' +
              dayHars.length +
              '</strong> corte' +
              (dayHars.length === 1 ? '' : 's') +
              (kgDay ? ' · ' + kgDay.toLocaleString('es-MX', { maximumFractionDigits: 0 }) + ' kg' : '') +
              '</span></button>'
            : '') +
          '</div></div>';
      }
      grid.innerHTML = html;
    }
    var dayList = byDay[state.harCalSelectedDate] || [];
    var dayTitle = $('fkfHarCalDayTitle');
    if (dayTitle) {
      dayTitle.textContent =
        'Día ' +
        formatActDate(state.harCalSelectedDate) +
        ' · ' +
        dayList.length +
        (dayList.length === 1 ? ' corte' : ' cortes');
    }
    var dayEl = $('fkfHarCalDayList');
    if (dayEl) {
      dayEl.innerHTML = dayList.length
        ? dayList.map(harCardHtml).join('')
        : '<p class="fk-muted">Sin cortes este día. Usa Registrar.</p>';
    }
  }

  function renderHarvestLista(list) {
    var el = $('fkfHarList');
    if (!el) return;
    if (!list.length) {
      el.innerHTML = '<p class="fk-muted">Aún no registras cosechas hechas en este filtro.</p>';
      return;
    }
    el.innerHTML = list.map(harCardHtml).join('');
  }

  function renderHarvests() {
    setHarView(state.harView || 'dash');
    if (!state.prodTablesOk) {
      renderHarvestStats([]);
      var el = $('fkfHarList');
      if (el) {
        el.innerHTML =
          '<p class="fkf-placeholder">Corre <code>supabase-fieldkya-farm-paso3-cosechas-ventas.sql</code>.</p>';
      }
      var bars = $('fkfHarCropBars');
      if (bars) {
        bars.innerHTML =
          '<p class="fkf-placeholder">Corre el SQL Paso 3 para el dashboard de cosechas.</p>';
      }
      return;
    }
    var list = harvestListFiltered();
    renderHarvestStats(list);
    if (state.harView === 'cal') renderHarvestCalendar(list);
    else if (state.harView === 'lista') renderHarvestLista(list);
    else renderHarvestDash(list);
  }

  var SALE_STATUS = {
    pending: 'Pendiente',
    partial: 'Parcial',
    collected: 'Cobrada',
    cancelled: 'Cancelada'
  };

  function saleNetAmount(s) {
    var n = Number(s && (s.net_income != null ? s.net_income : s.gross_income));
    return isNaN(n) ? 0 : n;
  }

  function normalizeCropKey(crop) {
    return String(crop || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function fmtStockKg(n) {
    var x = Number(n);
    if (isNaN(x) || x < 0) x = 0;
    var r = Math.round(x * 1000) / 1000;
    if (Math.abs(r - Math.round(r)) < 1e-9) return String(Math.round(r));
    return String(r);
  }

  /** Inventario físico del lote (+ cultivo/variedad si vienen): cosechado − vendido (no canceladas). */
  function availableSaleKg(unitId, crop, variety) {
    var cropKey = normalizeCropKey(crop);
    var varKey = normalizeCropKey(variety);
    var harvested = 0;
    (state.harvests || []).forEach(function (h) {
      if (unitId) {
        if (h.unit_id !== unitId) return;
      } else if (h.unit_id) {
        return;
      }
      if (cropKey && normalizeCropKey(h.crop) !== cropKey) return;
      if (varKey && normalizeCropKey(h.variety) !== varKey) return;
      var n = Number(h.kg);
      if (!isNaN(n) && n > 0) harvested += n;
    });
    var sold = 0;
    (state.sales || []).forEach(function (s) {
      if (effectiveSaleStatus(s) === 'cancelled') return;
      if (unitId) {
        if (s.unit_id !== unitId) return;
      } else if (s.unit_id) {
        return;
      }
      if (cropKey && normalizeCropKey(s.crop) !== cropKey) return;
      if (varKey && normalizeCropKey(s.variety) !== varKey) return;
      var q = Number(s.quantity_kg);
      if (!isNaN(q) && q > 0) sold += q;
    });
    return {
      harvested: harvested,
      sold: sold,
      available: Math.max(0, harvested - sold)
    };
  }

  function saleCollectedAmount(s) {
    if (!s || s.collection_status === 'cancelled') return 0;
    var net = saleNetAmount(s);
    var ac = Number(s.amount_collected);
    if (isNaN(ac) || ac < 0) ac = 0;
    /* Legacy: marcada cobrada sin monto → se asume el total. */
    if (s.collection_status === 'collected' && ac === 0) return net;
    return net > 0 ? Math.min(ac, net) : ac;
  }

  function salePendingAmount(s) {
    if (!s || s.collection_status === 'cancelled' || effectiveSaleStatus(s) === 'cancelled') {
      return 0;
    }
    return Math.max(0, saleNetAmount(s) - saleCollectedAmount(s));
  }

  /** Estado visible: solo por abonos (salvo cancelada). */
  function effectiveSaleStatus(s) {
    if (!s) return 'pending';
    if (s.collection_status === 'cancelled') return 'cancelled';
    var net = saleNetAmount(s);
    var ac = Number(s.amount_collected);
    if (isNaN(ac) || ac < 0) ac = 0;
    if (s.collection_status === 'collected' && ac === 0) return 'collected';
    if (net > 0 && ac >= net) return 'collected';
    if (ac > 0) return 'partial';
    if (s.collection_status === 'collected' && net === 0) return 'collected';
    return 'pending';
  }

  function resolveSaleCollection(net, collectedSoFar, preferredStatus) {
    var n = Number(net);
    if (isNaN(n) || n < 0) n = 0;
    var c = Number(collectedSoFar);
    if (isNaN(c) || c < 0) c = 0;
    var st = preferredStatus || 'pending';
    if (st === 'cancelled') {
      return { amount_collected: c, collection_status: 'cancelled' };
    }
    /* «Cobrada» sin abono = liquidación completa al crear. */
    if (st === 'collected' && c === 0) c = n;
    if (n > 0 && c > n) c = n;
    if (n > 0 && c >= n) {
      return { amount_collected: n, collection_status: 'collected' };
    }
    if (c > 0) {
      return { amount_collected: c, collection_status: 'partial' };
    }
    if (st === 'collected' && n === 0) {
      return { amount_collected: 0, collection_status: 'collected' };
    }
    return { amount_collected: 0, collection_status: 'pending' };
  }

  function fmtSaleMoney(n, cur) {
    var num = Number(n);
    if (isNaN(num)) return '—';
    var c = (cur || 'MXN').length === 3 ? cur || 'MXN' : 'MXN';
    try {
      return num.toLocaleString('es-MX', { style: 'currency', currency: c });
    } catch (e) {
      return String(num) + (cur ? ' ' + cur : '');
    }
  }

  function syncSaleAbonoField() {
    var statusEl = $('fkfSaleStatus');
    var wrap = $('fkfSaleAbonoWrap');
    var input = $('fkfSaleAbono');
    if (!statusEl || !wrap) return;
    var st = statusEl.value || 'pending';
    var show = st !== 'collected' && st !== 'cancelled';
    wrap.hidden = !show;
    if (input && !show) input.value = '';
  }

  function openAbonoModal(saleId) {
    var saleRow = (state.sales || []).find(function (x) {
      return x.id === saleId;
    });
    if (!saleRow) {
      setMsg('fkfAppMsg', 'No se encontró la venta.', true);
      return;
    }
    if (!data() || !data().updateSale) {
      setMsg('fkfAppMsg', 'Actualiza farm-data.js para abonos.', true);
      return;
    }
    var modal = $('fkfAbonoModal');
    if (!modal) {
      setMsg('fkfAppMsg', 'Falta el modal de abono. Recarga con Ctrl+Shift+R.', true);
      return;
    }
    var netAmt = saleNetAmount(saleRow);
    var already = saleCollectedAmount(saleRow);
    var pend = salePendingAmount(saleRow);
    var curLbl = saleRow.currency || 'MXN';
    if ($('fkfAbonoSaleId')) $('fkfAbonoSaleId').value = saleId || '';
    if ($('fkfAbonoSummary')) {
      $('fkfAbonoSummary').textContent =
        (saleRow.buyer ? saleRow.buyer + ' · ' : '') +
        'Vendido ' +
        fmtSaleMoney(netAmt, curLbl) +
        ' · Cobrado ' +
        fmtSaleMoney(already, curLbl);
    }
    if ($('fkfAbonoPendiente')) {
      $('fkfAbonoPendiente').textContent =
        'Saldo pendiente: ' + fmtSaleMoney(pend, curLbl);
    }
    if ($('fkfAbonoAmount')) {
      $('fkfAbonoAmount').value = '';
      $('fkfAbonoAmount').placeholder =
        pend > 0 ? 'Máx. ' + (Math.round(pend * 100) / 100) : 'Escribe el monto';
    }
    try {
      if (typeof modal.showModal === 'function') modal.showModal();
      else {
        modal.setAttribute('open', 'open');
        modal.style.display = 'block';
      }
    } catch (err) {
      modal.setAttribute('open', 'open');
      modal.style.display = 'block';
    }
    setTimeout(function () {
      if ($('fkfAbonoAmount')) $('fkfAbonoAmount').focus();
    }, 40);
  }

  function closeAbonoModal() {
    var modal = $('fkfAbonoModal');
    if (!modal) return;
    try {
      if (typeof modal.close === 'function') modal.close();
    } catch (e) {
      /* ignore */
    }
    modal.removeAttribute('open');
    modal.style.display = '';
  }

  async function submitAbonoModal(ev) {
    if (ev) ev.preventDefault();
    if (!state.user || !data().updateSale) return;
    var abonoId = $('fkfAbonoSaleId') && $('fkfAbonoSaleId').value;
    var saleRow = (state.sales || []).find(function (x) {
      return x.id === abonoId;
    });
    if (!saleRow) {
      setMsg('fkfAppMsg', 'No se encontró la venta.', true);
      return;
    }
    var raw = $('fkfAbonoAmount') && $('fkfAbonoAmount').value;
    var add = Number(String(raw || '').replace(',', '.').trim());
    if (isNaN(add) || add <= 0) {
      setMsg('fkfAppMsg', 'Indica un abono válido mayor a 0.', true);
      return;
    }
    var netAmt = saleNetAmount(saleRow);
    var already = saleCollectedAmount(saleRow);
    var pend = salePendingAmount(saleRow);
    var curLbl = saleRow.currency || 'MXN';
    if (add > pend + 1e-9) {
      setMsg(
        'fkfAppMsg',
        'El saldo pendiente es ' + fmtSaleMoney(pend, curLbl),
        true
      );
      return;
    }
    var nextCollected = already + add;
    var coll = resolveSaleCollection(netAmt, nextCollected, 'partial');
    var patch = {
      amount_collected: coll.amount_collected,
      collection_status: coll.collection_status
    };
    if (coll.collection_status === 'collected') {
      patch.payment_date = todayISO();
    }
    var up = await data().updateSale(abonoId, patch);
    if (!up.ok) {
      setMsg(
        'fkfAppMsg',
        up.error || 'No se registró el abono. ¿Corriste el SQL Paso 9?',
        true
      );
      return;
    }
    closeAbonoModal();
    await reloadAll();
    setMsg(
      'fkfAppMsg',
      'Abono registrado · cobrado ' +
        fmtSaleMoney(coll.amount_collected, curLbl) +
        (coll.collection_status === 'collected' ? ' (liquidada)' : '')
    );
  }

  function renderSales() {
    var el = $('fkfSaleList');
    if (!el) return;
    if (!state.prodTablesOk) {
      el.innerHTML = '<p class="fkf-placeholder">Corre el SQL Paso 3 (y Paso 9 para abonos).</p>';
      return;
    }
    var list = filterByUnitMonth(state.sales, 'sale_date');
    if (!list.length) {
      el.innerHTML = '<p class="fk-muted">Sin ventas en el filtro.</p>';
      return;
    }
    el.innerHTML = list
      .map(function (s) {
        var net = saleNetAmount(s);
        var cobrado = saleCollectedAmount(s);
        var pendiente = salePendingAmount(s);
        var st = effectiveSaleStatus(s);
        var cur = s.currency || '';
        var canAbono = st !== 'cancelled' && st !== 'collected' && (net <= 0 || pendiente > 0);
        var canDelete = st !== 'collected' && cobrado <= 1e-9;
        var moneyLine =
          st === 'cancelled'
            ? 'Cancelada · Sin saldo por cobrar · Importe ' + fmtSaleMoney(net, cur)
            : 'Vendido ' +
              fmtSaleMoney(net, cur) +
              ' · Cobrado ' +
              fmtSaleMoney(cobrado, cur) +
              ' · Pendiente ' +
              fmtSaleMoney(pendiente, cur);
        return (
          '<div class="fkf-item">' +
          '<p class="fkf-item__title">' +
          escapeHtml(s.sale_date) +
          (s.buyer ? ' · ' + escapeHtml(s.buyer) : '') +
          (s.crop ? ' · ' + escapeHtml(s.crop) : '') +
          (s.variety ? ' ' + escapeHtml(s.variety) : '') +
          '</p>' +
          '<p class="fkf-item__meta">' +
          escapeHtml(unitTitle(s.unit_id)) +
          (s.quantity_kg != null ? ' · ' + s.quantity_kg + ' kg' : '') +
          ' · ' +
          escapeHtml(SALE_STATUS[st] || st) +
          '</p>' +
          '<p class="fkf-item__meta">' +
          escapeHtml(moneyLine) +
          '</p>' +
          '<div class="fkf-item__actions">' +
          (canAbono
            ? '<button type="button" class="fk-btn fk-btn--inline fk-btn--tiny" data-fkf-abono-sale="' +
              s.id +
              '">Registrar abono</button>'
            : '') +
          (canDelete
            ? '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-sale="' +
              s.id +
              '">Eliminar</button>'
            : '<span class="fk-muted" style="font-size:0.75rem;">No se puede eliminar: ya tiene cobro</span>') +
          '</div></div>'
        );
      })
      .join('');
  }

  function setActView(view) {
    state.actView = view || 'cards';
    document.querySelectorAll('[data-fkf-act-view]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fkf-act-view') === state.actView);
    });
    var cards = $('fkfActCardsPane');
    var cal = $('fkfActCalPane');
    var agenda = $('fkfActAgendaPane');
    if (cards) {
      cards.hidden = state.actView !== 'cards';
      cards.classList.toggle('is-on', state.actView === 'cards');
    }
    if (cal) {
      cal.hidden = state.actView !== 'cal';
      cal.classList.toggle('is-on', state.actView === 'cal');
    }
    if (agenda) {
      agenda.hidden = state.actView !== 'agenda';
      agenda.classList.toggle('is-on', state.actView === 'agenda');
    }
    renderActList();
  }

  function renderActList() {
    if (!state.tablesOk) {
      var el = $('fkfActList');
      if (el) {
        el.innerHTML =
          '<p class="fkf-placeholder">Faltan tablas FieldKYA Farm. Corre en Supabase <code>supabase-fieldkya-farm-paso1-fundamentos.sql</code> (ver docs/PASOS-SUPABASE-FIELDKYA-FARM.md).</p>';
      }
      return;
    }
    if (state.actView === 'cal') {
      renderActCalendar();
      return;
    }
    var list = panelActivities();
    if (state.actView === 'agenda') {
      renderActAgenda(list);
      return;
    }
    var box = $('fkfActList');
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<p class="fk-muted">No hay actividades. Usa + Nueva actividad.</p>';
      return;
    }
    box.innerHTML = list.map(actCardHtml).join('');
  }

  function renderActAgenda(list) {
    var el = $('fkfActAgendaList');
    if (!el) return;
    if (!list.length) {
      el.innerHTML = '<p class="fk-muted">No hay actividades en este filtro.</p>';
      return;
    }
    el.innerHTML = list.map(function (a) {
      return actRowHtml(a);
    }).join('');
  }

  function renderActCalendar() {
    ensureCalState();
    var label = $('fkfCalMonthLabel');
    if (label) label.textContent = monthLabel(state.calMonth);
    var grid = $('fkfCalGrid');
    var byDay = {};
    /* Mes navegado manda; el Periodo general (dic.) no oculta enero. */
    var calList = activitiesForCalendarMonth(state.calMonth);
    calList.forEach(function (a) {
      var key = String(a.activity_date || '').slice(0, 10);
      if (!key) return;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(a);
    });
    Object.keys(byDay).forEach(function (k) {
      byDay[k] = sortByDateAsc(byDay[k]);
    });

    if (grid) {
      grid.className = 'fk-cal__grid fk-cal__grid--rich';
      var parts = String(state.calMonth).split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]) - 1;
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      var html = '';
      var i;
      for (i = 0; i < startPad; i += 1) {
        html += '<div class="fk-cal__cell fk-cal__cell--rich is-empty"></div>';
      }
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso =
          y +
          '-' +
          String(m + 1).padStart(2, '0') +
          '-' +
          String(i).padStart(2, '0');
        html += calDayCellHtml(iso, byDay[iso] || []);
      }
      grid.innerHTML = html;
    }

    var dayActs = byDay[state.calSelectedDate] || [];
    var dayTitle = $('fkfCalDayTitle');
    if (dayTitle) {
      dayTitle.textContent = dayActs.length
        ? formatActDate(state.calSelectedDate) +
          ' · ' +
          dayActs.length +
          (dayActs.length === 1 ? ' actividad' : ' actividades')
        : formatActDate(state.calSelectedDate);
    }
    var dayList = $('fkfCalDayList');
    if (dayList) {
      dayList.innerHTML = dayActs.length
        ? dayActs.map(calDayCardHtml).join('')
        : '<p class="fk-muted">Sin actividades este día. Usa Agregar para registrar una.</p>';
    }

    var fromDay = state.calSelectedDate || todayISO();
    var period = sortByDateAsc(
      calList.filter(function (a) {
        if (a.status === 'completed') return false;
        var key = String(a.activity_date || '').slice(0, 10);
        return key && key >= fromDay;
      })
    );
    var periodTitle = $('fkfCalPeriodTitle');
    if (periodTitle) {
      periodTitle.textContent = period.length
        ? 'Programadas · ' + period.length + (period.length === 1 ? ' actividad' : ' actividades')
        : 'Programadas del mes';
    }
    var periodList = $('fkfCalPeriodList');
    if (periodList) {
      periodList.innerHTML = period.length
        ? period.map(calDayCardHtml).join('')
        : '<p class="fk-muted">No hay actividades programadas desde el día seleccionado.</p>';
    }
  }

  function renderUnits() {
    var el = $('fkfUnitList');
    if (!el) return;
    if (!state.units.length) {
      state.selectedLotId = '';
      el.innerHTML =
        '<p class="fk-muted">Aún no hay unidades. Toca «Agregar unidad de producción» para crear la primera tarjeta.</p>';
      renderLotBoard();
      return;
    }
    if (
      state.selectedLotId &&
      !(state.units || []).some(function (u) {
        return u.id === state.selectedLotId;
      })
    ) {
      state.selectedLotId = '';
    }
    if (!state.selectedLotId && state.units.length === 1) {
      state.selectedLotId = state.units[0].id;
      setFilterUnit(state.selectedLotId, { skipRender: true });
    }
    el.innerHTML = state.units
      .map(function (u) {
        var unitActs = (state.activities || []).filter(function (a) {
          return a.unit_id === u.id && a.status !== 'cancelled';
        });
        var pending = 0;
        var done = 0;
        var overdue = 0;
        unitActs.forEach(function (a) {
          if (a.status === 'completed') done += 1;
          else {
            pending += 1;
            if (isOverdue(a)) overdue += 1;
          }
        });
        var next = sortByDateAsc(
          unitActs.filter(function (a) {
            return a.status !== 'completed';
          })
        )[0];
        var note = String(u.notes || '')
          .trim()
          .replace(/\s+/g, ' ');
        if (note.length > 110) note = note.slice(0, 110).trim() + '…';
        var cropLine = [u.crop || 'Sin cultivo', u.variety].filter(Boolean).join(' · ');
        var manager = String(u.manager_name || '').trim();
        var active = state.selectedLotId === u.id;
        return (
          '<article class="fkf-lot-card' +
          (active ? ' is-active' : '') +
          '">' +
          '<button type="button" class="fkf-lot-card__main" data-fkf-lot="' +
          escapeHtml(u.id) +
          '">' +
          '<div class="fkf-lot-card__head">' +
          '<p class="fkf-lot-card__title">' +
          escapeHtml(u.title) +
          '</p>' +
          '<span class="fkf-lot-card__cur">' +
          escapeHtml(u.base_currency || '—') +
          '</span>' +
          '</div>' +
          '<p class="fkf-lot-card__crop">' +
          escapeHtml(cropLine) +
          '</p>' +
          (manager
            ? '<p class="fkf-lot-card__manager">Encargado: ' + escapeHtml(manager) + '</p>'
            : '') +
          '<div class="fkf-lot-card__meta">' +
          (u.area_ha != null
            ? '<span class="fkf-lot-card__chip">' + escapeHtml(String(u.area_ha)) + ' ha</span>'
            : '<span class="fkf-lot-card__chip fkf-lot-card__chip--muted">Sin superficie</span>') +
          '<span class="fkf-lot-card__chip">' +
          unitActs.length +
          (unitActs.length === 1 ? ' actividad' : ' actividades') +
          '</span>' +
          (overdue
            ? '<span class="fkf-lot-card__chip fkf-lot-card__chip--warn">' +
              overdue +
              ' vencida' +
              (overdue === 1 ? '' : 's') +
              '</span>'
            : '') +
          '</div>' +
          '<p class="fkf-lot-card__detail' +
          (note ? '' : ' fkf-lot-card__detail--empty') +
          '">' +
          escapeHtml(note || 'Sin información general') +
          '</p>' +
          '<p class="fkf-lot-card__next">' +
          (next
            ? 'Próxima: ' +
              escapeHtml(next.title || 'Actividad') +
              ' · ' +
              escapeHtml(formatActDate(next.activity_date)) +
              (next.activity_time ? ' ' + escapeHtml(String(next.activity_time).slice(0, 5)) : '')
            : 'Sin actividades pendientes') +
          '</p>' +
          '</button>' +
          '<div class="fkf-lot-card__foot">' +
          '<div class="fkf-lot-card__stats">' +
          '<span><strong>' +
          pending +
          '</strong> pend.</span>' +
          '<span><strong>' +
          done +
          '</strong> hechas</span>' +
          '</div>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-unit="' +
          escapeHtml(u.id) +
          '">Eliminar</button>' +
          '</div></article>'
        );
      })
      .join('');
    renderLotBoard();
  }

  function openSupplyEditor(supply) {
    showPanel('insumos');
    fillCurrencySelects();
    var title = $('fkfSupplyFormTitle');
    var idEl = $('fkfSupId');
    var cancel = $('fkfSupplyFormCancel');
    var submit = $('fkfSupplyFormSubmit');
    if (!supply || !supply.id) {
      if (title) title.textContent = 'Nuevo insumo';
      if (idEl) idEl.value = '';
      if ($('fkfSupplyForm')) $('fkfSupplyForm').reset();
      fillCurrencySelects();
      if (cancel) cancel.hidden = true;
      if (submit) submit.textContent = 'Guardar insumo';
      return;
    }
    var labor = isPersonalSupply(supply);
    if (title) title.textContent = 'Editar insumo';
    if (idEl) idEl.value = supply.id;
    if ($('fkfSupKind')) $('fkfSupKind').value = labor ? 'personal' : 'product';
    if ($('fkfSupKind')) $('fkfSupKind').dispatchEvent(new Event('change'));
    if ($('fkfSupName')) $('fkfSupName').value = supply.name || '';
    if ($('fkfSupBrand')) $('fkfSupBrand').value = supply.brand || '';
    if ($('fkfSupPres')) $('fkfSupPres').value = labor ? '' : supply.presentation || '';
    if ($('fkfSupPkgQty'))
      $('fkfSupPkgQty').value =
        supply.price_package_qty != null ? String(supply.price_package_qty) : '';
    if ($('fkfSupUnit')) $('fkfSupUnit').value = supply.quote_unit || '';
    if ($('fkfSupPrice'))
      $('fkfSupPrice').value = supply.price != null ? String(supply.price) : '';
    if ($('fkfSupCur')) {
      var cur = supply.price_currency || state.prefs.preferred_currency || 'MXN';
      setCurrencyPair($('fkfSupCur'), $('fkfSupCurOther'), cur);
    }
    if (cancel) cancel.hidden = false;
    if (submit) submit.textContent = 'Guardar cambios';
    try {
      var formCard = $('fkfSupplyForm') && $('fkfSupplyForm').closest('.fk-card');
      formCard && formCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {}
  }

  function renderSupplies() {
    var el = $('fkfSupList');
    if (!el) return;
    if (!state.supplies.length) {
      el.innerHTML =
        '<p class="fk-muted">Catálogo vacío. Agrega productos o personal (hora / jornal) desde aquí o al crear una actividad.</p>';
      return;
    }
    el.innerHTML = state.supplies
      .map(function (s) {
        var pkg = Number(s.price_package_qty);
        var unit = String(s.quote_unit || '').trim();
        var labor = isPersonalSupply(s);
        var cur = s.price_currency || '';
        var priceTxt =
          s.price != null
            ? Number(s.price).toLocaleString('es-MX', { maximumFractionDigits: 4 }) +
              (cur ? ' ' + cur : '')
            : '';
        var unitPrice = supplyUnitPrice(s);
        var chips = [];
        chips.push(
          '<span class="fkf-sup-card__chip' +
            (labor ? ' fkf-sup-card__chip--personal' : '') +
            '">' +
            escapeHtml(labor ? 'Personal' : s.presentation || 'Producto') +
            '</span>'
        );
        chips.push(
          '<span class="fkf-sup-card__chip fkf-sup-card__chip--unit">' +
            escapeHtml(
              unit
                ? 'Unidad de medida: ' + unit
                : 'Unidad de medida: sin definir'
            ) +
            '</span>'
        );
        if (!labor && pkg > 0) {
          chips.push(
            '<span class="fkf-sup-card__chip">' +
              escapeHtml('Contiene: ' + pkg + (unit ? ' ' + unit : '')) +
              '</span>'
          );
        }
        if (priceTxt) {
          chips.push(
            '<span class="fkf-sup-card__chip fkf-sup-card__chip--price">' +
              escapeHtml(
                (labor || !(pkg > 0) ? 'Precio: ' : 'Precio del contenido: ') + priceTxt
              ) +
              '</span>'
          );
        }
        if (unitPrice != null && unit) {
          chips.push(
            '<span class="fkf-sup-card__chip fkf-sup-card__chip--unitprice">' +
              escapeHtml(
                'Precio por ' +
                  unit +
                  ': ' +
                  unitPrice.toLocaleString('es-MX', { maximumFractionDigits: 4 }) +
                  (cur ? ' ' + cur : '')
              ) +
              '</span>'
          );
        }
        return (
          '<article class="fkf-sup-card' +
          (labor ? ' fkf-sup-card--personal' : '') +
          '">' +
          '<div class="fkf-sup-card__body">' +
          '<p class="fkf-sup-card__name">' +
          escapeHtml(s.name) +
          '</p>' +
          '<p class="fkf-sup-card__brand">' +
          escapeHtml(
            labor
              ? s.brand
                ? 'Cuadrilla: ' + s.brand
                : 'Personal / mano de obra'
              : s.brand || 'Sin marca'
          ) +
          '</p>' +
          '<div class="fkf-sup-card__chips">' +
          chips.join('') +
          '</div>' +
          '</div>' +
          '<div class="fkf-sup-card__foot">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-edit-sup="' +
          escapeHtml(s.id) +
          '">Editar</button>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-sup="' +
          escapeHtml(s.id) +
          '">Eliminar</button>' +
          '</div></article>'
        );
      })
      .join('');
  }

  async function reloadAll() {
    var d = data();
    if (!d || !state.user) return;
    var uid = state.user.id;
    await d.seedCategories();
    var cats = await d.listCategories();
    var units = await d.listUnits(uid);
    var cycles = d.listCycles ? await d.listCycles(uid) : { ok: true, data: [], paso12Ok: false };
    var acts = await d.listActivities(uid);
    var titles = d.listActivityTitles ? await d.listActivityTitles(uid) : { ok: true, data: [] };
    var sups = await d.listSupplies(uid);
    var prefs = await d.getPrefs(uid);
    var hars = d.listHarvests ? await d.listHarvests(uid) : { ok: true, data: [] };
    var sales = d.listSales ? await d.listSales(uid) : { ok: true, data: [] };
    var monInd = d.listMonitorIndicators ? await d.listMonitorIndicators(uid) : { ok: true, data: [] };
    var monThr = d.listMonitorThresholds ? await d.listMonitorThresholds(uid) : { ok: true, data: [] };
    var monFind = d.listMonitorFindings ? await d.listMonitorFindings({ userId: uid }) : { ok: true, data: [] };
    var monDec = d.listMonitorDecisions ? await d.listMonitorDecisions({ userId: uid }) : { ok: true, data: [] };

    if (
      (cats.error && /relation|does not exist|schema cache/i.test(cats.error)) ||
      (units.error && /relation|does not exist|schema cache/i.test(units.error))
    ) {
      state.tablesOk = false;
      setMsg('fkfAppMsg', 'Corre el SQL Paso 1 de FieldKYA Farm en Supabase.', true);
    } else {
      state.tablesOk = true;
      setMsg('fkfAppMsg', '');
    }

    if (
      (hars.error && /relation|does not exist|schema cache/i.test(hars.error || '')) ||
      (sales.error && /relation|does not exist|schema cache/i.test(sales.error || ''))
    ) {
      state.prodTablesOk = false;
    } else {
      state.prodTablesOk = true;
    }

    state.categories = cats.data || [];
    state.units = units.data || [];
    state.cycles = cycles.data || [];
    state.activities = acts.data || [];
    state.activityTitles = titles.data || [];
    state.supplies = sups.data || [];
    state.harvests = hars.data || [];
    state.sales = sales.data || [];
    state.monitorIndicators = monInd.data || [];
    state.monitorThresholds = monThr.data || [];
    state.monitorFindings = monFind.data || [];
    state.monitorDecisions = monDec.data || [];
    if (
      monInd.error === 'paso10' ||
      monThr.error === 'paso10' ||
      monFind.error === 'paso10' ||
      monDec.error === 'paso10'
    ) {
      state.paso10Ok = false;
    } else if (monFind.ok !== false) {
      state.paso10Ok = true;
    }
    /* Fuente de verdad: tabla cycles. No tumbar por fallbacks de otras listas. */
    if (cycles.error === 'paso12' || cycles.paso12Ok === false) {
      state.paso12Ok = false;
    } else if (cycles.ok && cycles.paso12Ok !== false) {
      state.paso12Ok = true;
    }
    if (state.filterCycle && !cycleById(state.filterCycle)) state.filterCycle = '';
    if (acts.paso5Ok === false) state.paso5Ok = false;
    else if (acts.paso5Ok === true) state.paso5Ok = true;
    if (acts.paso7Ok === false) state.paso7Ok = false;
    else if (acts.paso7Ok === true) state.paso7Ok = true;
    if (acts.paso11Ok === false) state.paso11Ok = false;
    else if (acts.paso11Ok === true) state.paso11Ok = true;
    if (titles.titlesOk === false) state.titlesOk = false;
    else if (titles.titlesOk === true) state.titlesOk = true;
    if (prefs.paso8Ok === false) state.paso8Ok = false;
    else if (prefs.paso8Ok === true) state.paso8Ok = true;
    if (prefs.data && prefs.data.preferred_currency) {
      state.prefs.preferred_currency = prefs.data.preferred_currency;
    }
    if (prefs.data && prefs.data.favorite_currencies != null) {
      state.prefs.favorite_currencies = parseFavoriteCurrencies(prefs.data.favorite_currencies);
    } else if (!state.prefs.favorite_currencies || !state.prefs.favorite_currencies.length) {
      state.prefs.favorite_currencies = favoriteCurrencies();
    }
    state._prefFavDraft = (state.prefs.favorite_currencies || []).slice(0, 3);

    fillCurrencySelects();
    renderFavCurrencyPickers();
    fillUnitSelects();
    syncProdUnitSelects();
    fillCatSelect();
    var prefEl = $('fkfPrefCurrency');
    if (prefEl) prefEl.value = state.prefs.preferred_currency;
    if ($('fkfHarDate') && !$('fkfHarDate').value) $('fkfHarDate').value = todayISO();
    if ($('fkfSaleDate') && !$('fkfSaleDate').value) $('fkfSaleDate').value = todayISO();
    renderHome();
    renderActList();
    renderUnits();
    renderSupplies();
    renderHarvests();
    renderSales();
    renderProdSummary();
    syncProdUnitSelects();
    if (state.panel === 'inteligencia') renderIntel();
    if (RUBROS[state.panel]) renderRubro(state.panel);
  }

  function fillAccountCard() {
    var nameEl = $('fkfAccountName');
    var emailEl = $('fkfAccountEmail');
    var u = state.user;
    var meta = (u && u.user_metadata) || {};
    var name =
      meta.full_name ||
      meta.name ||
      (u && u.email && String(u.email).split('@')[0]) ||
      'Usuario NutriPlant';
    var email = (u && u.email) || '—';
    if (nameEl) nameEl.textContent = name;
    if (emailEl) emailEl.textContent = email;
  }

  async function enterApp(sessionUser) {
    state.user = sessionUser;
    state.client = data() && data().client();
    showGate(false);
    fillAccountCard();
    showPanel('inicio');
    fillMonthFilterSelect();
    await reloadAll();
  }

  async function boot() {
    var d = data();
    var sb = d && d.client();
    if (!sb) {
      showGate(true);
      setMsg('fkfLoginMsg', 'Supabase no está configurado.', true);
      return;
    }
    var sess = await sb.auth.getSession();
    if (sess.data && sess.data.session && sess.data.session.user) {
      await enterApp(sess.data.session.user);
      return;
    }
    showGate(true);
  }

  function bind() {
    var loginForm = $('fkfLoginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var sb = data() && data().client();
        if (!sb) return;
        setMsg('fkfLoginMsg', 'Entrando…');
        var email = $('fkfLoginEmail').value.trim();
        var pass = $('fkfLoginPass').value;
        var res = await sb.auth.signInWithPassword({ email: email, password: pass });
        if (res.error) {
          setMsg('fkfLoginMsg', res.error.message || 'No se pudo entrar', true);
          return;
        }
        await enterApp(res.data.user);
      });
    }

    $('fkfLogoutBtn') &&
      $('fkfLogoutBtn').addEventListener('click', async function () {
        var sb = data() && data().client();
        if (sb) await sb.auth.signOut();
        state.user = null;
        showGate(true);
        setMsg('fkfLoginMsg', 'Sesión cerrada.');
      });

    document.querySelectorAll('#fkfNav [data-fkf-panel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showPanel(btn.getAttribute('data-fkf-panel'));
      });
    });

    $('fkfExportCsv') &&
      $('fkfExportCsv').addEventListener('click', function () {
        exportIntelCsv();
      });
    $('fkfPrintReport') &&
      $('fkfPrintReport').addEventListener('click', function () {
        showPanel('inteligencia');
        setTimeout(function () {
          window.print();
        }, 120);
      });

    document.querySelectorAll('[data-fkf-panel-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = btn.getAttribute('data-fkf-panel-jump');
        showPanel(panel);
        if (panel === 'actividades') setActView('agenda');
      });
    });

    document.querySelectorAll('[data-fkf-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showPanel(btn.getAttribute('data-fkf-jump'));
      });
    });

    document.querySelectorAll('[data-fkf-traffic]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.actStatusFilter = btn.getAttribute('data-fkf-traffic') || '';
        var sel = $('fkfActStatusFilter');
        if (sel) sel.value = state.actStatusFilter;
        showPanel('actividades');
        renderActList();
      });
    });

    document.querySelectorAll('[data-fkf-agenda]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.agendaScope = btn.getAttribute('data-fkf-agenda') || 'today';
        state.homeView = 'agenda';
        setHomeView('agenda');
        renderAgenda(filteredActivities());
      });
    });

    document.querySelectorAll('[data-fkf-home-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHomeView(btn.getAttribute('data-fkf-home-view') || 'agenda');
        var list = filteredActivities();
        if (state.homeView === 'cal') renderHomeCalendar();
        else if (state.homeView === 'agenda') renderAgenda(list);
        else {
          renderCosts(list);
          renderCats(list);
        }
      });
    });

    function applySharedFilters(fromIntel) {
      var homeUnit = $('fkfFilterUnit');
      var homeMonth = $('fkfFilterMonth');
      var homeCycle = $('fkfFilterCycle');
      var intelUnit = $('fkfIntelFilterUnit');
      var intelMonth = $('fkfIntelFilterMonth');
      var intelCycle = $('fkfIntelFilterCycle');
      if (fromIntel) {
        if (intelUnit) state.filterUnit = intelUnit.value;
        if (intelCycle) state.filterCycle = intelCycle.value;
        if (intelMonth) state.filterMonth = intelMonth.value;
      } else {
        if (homeUnit) state.filterUnit = homeUnit.value;
        if (homeCycle) state.filterCycle = homeCycle.value;
        if (homeMonth) state.filterMonth = homeMonth.value;
      }
      if (state.filterCycle) {
        var cyc = cycleById(state.filterCycle);
        if (cyc && cyc.unit_id) state.filterUnit = cyc.unit_id;
        if (!cyc) state.filterCycle = '';
      } else if (state.filterUnit) {
        /* unidad cambió: si el ciclo ya no aplica, limpia (fillCycleSelects lo valida) */
        var still = cycleById(state.filterCycle);
        if (still && still.unit_id !== state.filterUnit) state.filterCycle = '';
      }
      if (homeUnit) homeUnit.value = state.filterUnit || '';
      if (homeMonth) homeMonth.value = state.filterMonth || '';
      if (intelUnit) intelUnit.value = state.filterUnit || '';
      if (intelMonth) intelMonth.value = state.filterMonth || '';
      fillCycleSelects();
      syncProdUnitSelects();
      syncSaleCycleHint();
      renderSideUnitContext();
      refreshFilteredViews();
      if (fromIntel && state.panel !== 'inteligencia') renderIntel();
    }

    $('fkfFilterUnit') &&
      $('fkfFilterUnit').addEventListener('change', function () {
        state.filterCycle = '';
        applySharedFilters(false);
        if (state.filterUnit) {
          var open = openCycleForUnit(state.filterUnit);
          if (open) setFilterCycle(open.id);
        }
        syncLotFabMenu();
      });

    $('fkfLotFabBtn') &&
      $('fkfLotFabBtn').addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var fab = $('fkfLotFab');
        if (fab && fab.classList.contains('is-open')) closeLotFabMenu();
        else openLotFabMenu();
      });

    $('fkfLotFabMenu') &&
      $('fkfLotFabMenu').addEventListener('click', function (ev) {
        var opt = ev.target && ev.target.closest && ev.target.closest('[data-fkf-lot-fab-opt]');
        if (!opt) return;
        ev.preventDefault();
        pickLotFabUnit(opt.getAttribute('data-fkf-lot-fab-opt') || '');
      });

    document.addEventListener('click', function (ev) {
      var fab = $('fkfLotFab');
      if (!fab || fab.hidden || !fab.classList.contains('is-open')) return;
      if (fab.contains(ev.target)) return;
      closeLotFabMenu();
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var fab = $('fkfLotFab');
      if (!fab || !fab.classList.contains('is-open')) return;
      closeLotFabMenu();
      if ($('fkfLotFabBtn')) $('fkfLotFabBtn').focus();
    });

    $('fkfFilterCycle') &&
      $('fkfFilterCycle').addEventListener('change', function () {
        applySharedFilters(false);
      });

    $('fkfHarFilterCycle') &&
      $('fkfHarFilterCycle').addEventListener('change', function () {
        setFilterCycle($('fkfHarFilterCycle').value || '');
      });

    $('fkfFilterMonth') &&
      $('fkfFilterMonth').addEventListener('change', function () {
        applySharedFilters(false);
      });

    $('fkfIntelFilterUnit') &&
      $('fkfIntelFilterUnit').addEventListener('change', function () {
        state.filterCycle = '';
        applySharedFilters(true);
        if (state.filterUnit) {
          var openI = openCycleForUnit(state.filterUnit);
          if (openI) setFilterCycle(openI.id);
        }
      });

    $('fkfIntelFilterCycle') &&
      $('fkfIntelFilterCycle').addEventListener('change', function () {
        applySharedFilters(true);
      });

    $('fkfIntelFilterMonth') &&
      $('fkfIntelFilterMonth').addEventListener('change', function () {
        applySharedFilters(true);
      });

    $('fkfIntelIncomplete') &&
      $('fkfIntelIncomplete').addEventListener('click', function () {
        var open = $('fkfIntelIncomplete').getAttribute('aria-expanded') !== 'true';
        renderIncompleteCostList(open);
      });

    document.addEventListener('click', async function (ev) {
      var jump = ev.target.closest('[data-fkf-jump-panel]');
      if (jump) {
        showPanel(jump.getAttribute('data-fkf-jump-panel') || 'cosecha');
        return;
      }
      var row = ev.target.closest('[data-fkf-incomplete-type]');
      if (!row || !state.user) return;
      var type = row.getAttribute('data-fkf-incomplete-type');
      var id = row.getAttribute('data-fkf-incomplete-id');
      if (ev.target.closest('[data-fkf-incomplete-capture]')) {
        var cap = row.querySelector('.fkf-intel-incomplete__capture');
        if (cap) cap.hidden = !cap.hidden;
        return;
      }
      if (ev.target.closest('[data-fkf-incomplete-zero]')) {
        var zeroRes;
        if (type === 'activity') {
          zeroRes = await data().upsertActivity({ cost_total: 0 }, id);
        } else {
          zeroRes = await data().updateHarvest(id, { cost_harvest: 0 });
        }
        if (!zeroRes.ok) {
          setMsg('fkfAppMsg', zeroRes.error || 'No se pudo marcar sin costo', true);
          return;
        }
        await reloadAll();
        renderIncompleteCostList(true);
        setMsg('fkfAppMsg', 'Marcado sin costo.');
        return;
      }
      if (ev.target.closest('[data-fkf-incomplete-save]')) {
        var input = row.querySelector('.fkf-intel-incomplete__input');
        var raw = input && input.value;
        if (raw === '' || raw == null || isNaN(Number(raw))) {
          setMsg('fkfAppMsg', 'Escribe un monto (o usa Sin costo).', true);
          return;
        }
        var amount = Number(raw);
        var saveRes;
        if (type === 'activity') {
          saveRes = await data().upsertActivity({ cost_total: amount }, id);
        } else {
          saveRes = await data().updateHarvest(id, { cost_harvest: amount });
        }
        if (!saveRes.ok) {
          setMsg('fkfAppMsg', saveRes.error || 'No se guardó el costo', true);
          return;
        }
        await reloadAll();
        renderIncompleteCostList(true);
        setMsg('fkfAppMsg', 'Costo guardado.');
      }
    });

    $('fkfHomeNewUnit') &&
      $('fkfHomeNewUnit').addEventListener('click', function () {
        closeActDrawer();
        openUnitEditor(null);
      });

    document.addEventListener('click', function (ev) {
      var titleChip = ev.target.closest('[data-fkf-rubro-title]');
      if (titleChip) {
        openRubroActivity(
          titleChip.getAttribute('data-fkf-rubro-title'),
          titleChip.getAttribute('data-title') || ''
        );
        return;
      }
      var newBtn = ev.target.closest('[data-fkf-rubro-new]');
      if (newBtn) {
        openRubroActivity(newBtn.getAttribute('data-fkf-rubro-new'), '');
      }
    });

    document.querySelectorAll('[data-fkf-home-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jump = btn.getAttribute('data-fkf-home-jump') || 'today';
        state.agendaScope = jump === 'overdue' ? 'overdue' : 'today';
        state.homeView = 'agenda';
        setHomeView('agenda');
        renderAgenda(filteredActivities());
        var pane = $('fkfHomeAgendaPane');
        if (pane && pane.scrollIntoView) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    $('fkfActStatusFilter') &&
      $('fkfActStatusFilter').addEventListener('change', function () {
        state.actStatusFilter = $('fkfActStatusFilter').value;
        renderActList();
      });

    document.querySelectorAll('[data-fkf-act-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActView(btn.getAttribute('data-fkf-act-view') || 'cards');
      });
    });

    function shiftCalMonth(delta) {
      ensureCalState();
      var p = String(state.calMonth).split('-');
      var d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
      state.calMonth =
        d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (String(state.calSelectedDate).slice(0, 7) !== state.calMonth) {
        state.calSelectedDate = state.calMonth + '-01';
      }
      renderActList();
    }

    $('fkfCalPrev') &&
      $('fkfCalPrev').addEventListener('click', function () {
        shiftCalMonth(-1);
      });
    $('fkfCalNext') &&
      $('fkfCalNext').addEventListener('click', function () {
        shiftCalMonth(1);
      });
    $('fkfCalToday') &&
      $('fkfCalToday').addEventListener('click', function () {
        state.calMonth = monthValue();
        state.calSelectedDate = todayISO();
        renderActList();
      });
    $('fkfCalDayAdd') &&
      $('fkfCalDayAdd').addEventListener('click', function () {
        ensureCalState();
        closeActDrawer();
        openActModal({ activity_date: state.calSelectedDate || todayISO() });
      });

    $('fkfHomeCalDayAdd') &&
      $('fkfHomeCalDayAdd').addEventListener('click', function () {
        ensureHomeCalState();
        closeActDrawer();
        openActModal({
          unit_id: state.filterUnit || '',
          activity_date: state.homeCalSelectedDate || todayISO(),
          status: 'scheduled'
        });
      });

    function showUnitForm(on) {
      if (on) openUnitEditor(null);
      else {
        var card = $('fkfUnitFormCard');
        if (card) card.hidden = true;
        if ($('fkfUnitId')) $('fkfUnitId').value = '';
        if ($('fkfUnitFormTitle')) $('fkfUnitFormTitle').textContent = 'Nueva unidad de producción';
        if ($('fkfUnitForm')) $('fkfUnitForm').reset();
      }
    }
    $('fkfUnitFormToggle') &&
      $('fkfUnitFormToggle').addEventListener('click', function () {
        showUnitForm(true);
      });
    $('fkfUnitFormCancel') &&
      $('fkfUnitFormCancel').addEventListener('click', function () {
        showUnitForm(false);
      });

    function openNew() {
      closeActDrawer();
      openActModal({
        unit_id: state.filterUnit || '',
        activity_date: todayISO(),
        status: 'scheduled'
      });
    }
    $('fkfNewAct') && $('fkfNewAct').addEventListener('click', openNew);
    $('fkfHomeNewAct') && $('fkfHomeNewAct').addEventListener('click', openNew);
    $('fkfActCancel') &&
      $('fkfActCancel').addEventListener('click', function () {
        closeActModal();
      });

    $('fkfActCat') &&
      $('fkfActCat').addEventListener('change', function () {
        refreshActCatalogUi($('fkfActTitle') && $('fkfActTitle').value, '');
        if (isMonitoringCategory($('fkfActCat').value)) {
          if (!(state.draftFindings || []).length) renderFindingsEditor();
        } else {
          state.draftFindings = [];
          var fl = $('fkfFindingsList');
          if (fl) fl.innerHTML = '';
          if ($('fkfActMonitorBy')) $('fkfActMonitorBy').value = '';
          if ($('fkfActMonitorPest')) $('fkfActMonitorPest').value = '';
          if ($('fkfActMonitorPop')) $('fkfActMonitorPop').value = '';
          if ($('fkfActMonitorThreshold')) $('fkfActMonitorThreshold').value = '';
        }
      });
    $('fkfActTitlePick') &&
      $('fkfActTitlePick').addEventListener('change', function () {
        var v = $('fkfActTitlePick').value;
        if (v === '__new__') {
          if ($('fkfActTitle')) {
            $('fkfActTitle').value = '';
            $('fkfActTitle').focus();
          }
          return;
        }
        if (v && $('fkfActTitle')) $('fkfActTitle').value = v;
      });

    $('fkfFindingAdd') &&
      $('fkfFindingAdd').addEventListener('click', function () {
        syncDraftFindingsFromDom();
        state.draftFindings.push({
          problem: '',
          sector: '',
          indicator_kind: 'incidence',
          unit_type: 'plantas'
        });
        renderFindingsEditor();
      });

    var findingsList = $('fkfFindingsList');
    if (findingsList) {
      findingsList.addEventListener('input', function () {
        var M = mon();
        if (!M) return;
        syncDraftFindingsFromDom();
        findingsList.querySelectorAll('[data-fkf-find-row]').forEach(function (el, idx) {
          var row = state.draftFindings[idx];
          if (!row) return;
          var enriched = enrichFindingWithThreshold(Object.assign({}, row));
          var resEl = el.querySelector('.fkf-find-result');
          var thrEl = el.querySelector('.fkf-find-thr');
          if (resEl) {
            resEl.textContent =
              enriched.sample_size_note ||
              (enriched.result_value != null ? M.fmtResult(enriched) : 'Completa mediciones');
          }
          if (thrEl) {
            var hint = M.statusLabel(enriched.threshold_status);
            if (enriched.threshold_value != null) {
              hint +=
                ' · ' +
                enriched.threshold_value +
                (enriched.threshold_unit ? ' ' + enriched.threshold_unit : '');
            }
            thrEl.textContent = hint;
          }
        });
      });
      findingsList.addEventListener('change', async function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        if (t.getAttribute('data-k') === 'indicator_id') {
          var idx = Number(t.getAttribute('data-fkf-find'));
          syncDraftFindingsFromDom();
          if (t.value === '__custom__') {
            var name = window.prompt('Nombre del indicador personalizado:');
            if (!name || !name.trim()) {
              renderFindingsEditor();
              return;
            }
            var kind =
              window.prompt(
                'Tipo: incidence | population | trap | severity | sensor | custom',
                'custom'
              ) || 'custom';
            var cre = await data().createMonitorIndicator({
              user_id: state.user.id,
              code: 'custom_' + Date.now(),
              name: name.trim(),
              kind: kind.trim() || 'custom',
              unit_label: '',
              method_label: '',
              sort_order: 500
            });
            if (cre.ok && cre.data) {
              state.monitorIndicators.push(cre.data);
              if (state.draftFindings[idx]) {
                state.draftFindings[idx].indicator_id = cre.data.id;
                state.draftFindings[idx].indicator_kind = cre.data.kind;
              }
            } else {
              setMsg('fkfAppMsg', (cre && cre.error) || 'No se creó el indicador', true);
            }
            renderFindingsEditor();
            return;
          }
          var ind = (state.monitorIndicators || []).find(function (i) {
            return i.id === t.value;
          });
          if (state.draftFindings[idx] && ind) {
            state.draftFindings[idx].indicator_id = ind.id;
            state.draftFindings[idx].indicator_kind = ind.kind;
            if (ind.unit_label) state.draftFindings[idx].result_unit = ind.unit_label;
          }
          renderFindingsEditor();
        }
      });
      findingsList.addEventListener('click', function (ev) {
        var del = ev.target && ev.target.closest && ev.target.closest('[data-fkf-find-del]');
        if (!del) return;
        var idx = Number(del.getAttribute('data-fkf-find-del'));
        syncDraftFindingsFromDom();
        state.draftFindings.splice(idx, 1);
        renderFindingsEditor();
      });
    }

    function fillThrIndSelect() {
      var el = $('fkfMonThrInd');
      if (!el || !mon()) return;
      el.innerHTML = mon().indicatorOptionsHtml(state.monitorIndicators, '');
    }

    function syncThrFormFields() {
      var cond = ($('fkfMonThrCond') && $('fkfMonThrCond').value) || 'gt';
      var isRange = cond === 'outside_range';
      var label = $('fkfMonThrValLabel');
      var maxWrap = $('fkfMonThrValMaxWrap');
      var maxInput = $('fkfMonThrValMax');
      if (label) label.textContent = isRange ? 'Mínimo' : 'Umbral';
      if (maxWrap) maxWrap.hidden = !isRange;
      if (maxInput) {
        maxInput.required = isRange;
        if (!isRange) maxInput.value = '';
      }
    }

    function renderThrList() {
      var el = $('fkfMonThrList');
      if (!el) return;
      var list = state.monitorThresholds || [];
      if (!list.length) {
        el.innerHTML = '<p class="fk-muted">Sin umbrales. Agrega el primero arriba.</p>';
        return;
      }
      var indBy = {};
      (state.monitorIndicators || []).forEach(function (i) {
        indBy[i.id] = i.name;
      });
      el.innerHTML = list
        .map(function (t) {
          return (
            '<div class="fkf-item"><p class="fkf-item__title">' +
            escapeHtml(t.problem || 'Problema') +
            (t.crop ? ' · ' + escapeHtml(t.crop) : '') +
            '</p><p class="fkf-item__meta">' +
            escapeHtml(indBy[t.indicator_id] || t.indicator_kind || '') +
            ' · ' +
            escapeHtml(t.condition || 'gt') +
            ' ' +
            (t.value != null ? t.value : '') +
            (t.unit_label ? ' ' + escapeHtml(t.unit_label) : '') +
            (t.source ? ' · ' + escapeHtml(t.source) : '') +
            '</p><div class="fkf-item__actions">' +
            '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-thr-del="' +
            escapeHtml(t.id) +
            '">Eliminar</button></div></div>'
          );
        })
        .join('');
    }

    $('fkfMonThrOpen') &&
      $('fkfMonThrOpen').addEventListener('click', function () {
        var card = $('fkfMonThrCard');
        if (!card) return;
        card.hidden = false;
        fillThrIndSelect();
        syncThrFormFields();
        renderThrList();
      });
    $('fkfMonThrClose') &&
      $('fkfMonThrClose').addEventListener('click', function () {
        if ($('fkfMonThrCard')) $('fkfMonThrCard').hidden = true;
      });
    $('fkfMonThrCond') &&
      $('fkfMonThrCond').addEventListener('change', function () {
        syncThrFormFields();
      });
    $('fkfMonThrForm') &&
      $('fkfMonThrForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var indId = $('fkfMonThrInd').value;
        if (indId === '__custom__') indId = '';
        var ind = (state.monitorIndicators || []).find(function (i) {
          return i.id === indId;
        });
        var row = {
          id: $('fkfMonThrId').value || undefined,
          user_id: state.user.id,
          crop: $('fkfMonThrCrop').value.trim(),
          problem: $('fkfMonThrProblem').value.trim(),
          indicator_id: indId || null,
          indicator_kind: (ind && ind.kind) || '',
          condition: $('fkfMonThrCond').value || 'gt',
          value: $('fkfMonThrVal').value === '' ? null : Number($('fkfMonThrVal').value),
          value_max: $('fkfMonThrValMax').value === '' ? null : Number($('fkfMonThrValMax').value),
          unit_label: $('fkfMonThrUnit').value.trim(),
          alert_value: $('fkfMonThrAlert').value === '' ? null : Number($('fkfMonThrAlert').value),
          action_value:
            $('fkfMonThrAction').value === '' ? null : Number($('fkfMonThrAction').value),
          source: $('fkfMonThrSource').value.trim()
        };
        if (!row.id) delete row.id;
        var res = await data().upsertMonitorThreshold(row);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó el umbral', true);
          return;
        }
        $('fkfMonThrForm').reset();
        $('fkfMonThrId').value = '';
        syncThrFormFields();
        await reloadAll();
        fillThrIndSelect();
        renderThrList();
        setMsg('fkfAppMsg', 'Umbral guardado.');
      });
    $('fkfActRecurOn') &&
      $('fkfActRecurOn').addEventListener('change', function () {
        if ($('fkfActRecurOpts')) $('fkfActRecurOpts').hidden = !$('fkfActRecurOn').checked;
      });
    $('fkfActRecurStop') &&
      $('fkfActRecurStop').addEventListener('click', async function () {
        if (!state.user || !state.paso11Ok) return;
        var id = ($('fkfActId') && $('fkfActId').value) || '';
        var src = (state.activities || []).find(function (a) {
          return a.id === id;
        });
        if (!src || !canManageSeries(src)) {
          setMsg('fkfAppMsg', 'Esta actividad no es parte de una serie.', true);
          return;
        }
        if (
          !window.confirm(
            '¿Detener repetición? Se cancelan las actividades futuras pendientes de esta serie. Lo ya hecho se conserva.'
          )
        ) {
          return;
        }
        var fromDate = String(src.activity_date || '').slice(0, 10);
        var futureIds = seriesFuturePendingIds(src);
        var stop = await data().cancelSeriesFuture(state.user.id, src.series_id, fromDate, {
          ids: futureIds
        });
        if (!stop.ok) {
          if (stop.needPaso11) state.paso11Ok = false;
          setMsg('fkfAppMsg', stop.error || 'No se pudo detener', true);
          return;
        }
        /* Si el bulk no alcanzó alguna futura conocida, forzar por id. */
        var cancelledSet = {};
        (stop.data || []).forEach(function (r) {
          if (r && r.id) cancelledSet[r.id] = true;
        });
        for (var fi = 0; fi < futureIds.length; fi += 1) {
          if (cancelledSet[futureIds[fi]]) continue;
          var force = await data().upsertActivity(
            { status: 'cancelled', recur_freq: 'none', recur_until: fromDate },
            futureIds[fi]
          );
          if (force.ok) cancelledSet[futureIds[fi]] = true;
        }
        await data().upsertActivity(
          { recur_freq: 'none', recur_until: fromDate },
          src.id
        );
        (state.activities || []).forEach(function (a) {
          if (a.series_id !== src.series_id) return;
          a.recur_freq = 'none';
          a.recur_until = fromDate;
          if (cancelledSet[a.id] || futureIds.indexOf(a.id) >= 0) {
            a.status = 'cancelled';
          }
        });
        closeActModal();
        await reloadAll();
        var nCancel = Object.keys(cancelledSet).length || stop.count || 0;
        setMsg(
          'fkfAppMsg',
          'Repetición detenida · ' +
            nCancel +
            ' futura(s) cancelada(s). Lo hecho no se borró.'
        );
      });
    $('fkfActDate') &&
      $('fkfActDate').addEventListener('change', function () {
        syncPlanFromDate();
      });
    $('fkfActPlanMonth') &&
      $('fkfActPlanMonth').addEventListener('change', function () {
        syncDateFromPlan();
      });
    $('fkfActPlanWeek') &&
      $('fkfActPlanWeek').addEventListener('change', function () {
        syncDateFromPlan();
      });
    $('fkfActTitleSave') &&
      $('fkfActTitleSave').addEventListener('click', async function () {
        if (!state.user) return;
        var title = ($('fkfActTitle') && $('fkfActTitle').value.trim()) || '';
        if (!title) {
          setMsg('fkfAppMsg', 'Escribe un título para guardarlo en el catálogo.', true);
          return;
        }
        if (!data().createActivityTitle) return;
        var res = await data().createActivityTitle({
          user_id: state.user.id,
          category_id: ($('fkfActCat') && $('fkfActCat').value) || null,
          title: title
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó el título (¿Paso 5?)', true);
          return;
        }
        state.activityTitles = (state.activityTitles || []).concat([
          { id: res.data && res.data.id, title: title, category_id: ($('fkfActCat') && $('fkfActCat').value) || null }
        ]);
        refreshActCatalogUi(title, ($('fkfActNatureCustom') && $('fkfActNatureCustom').value) || ($('fkfActNature') && $('fkfActNature').value) || '');
        setMsg('fkfAppMsg', 'Título guardado en catálogo (nube).');
      });

    $('fkfHowCancel') &&
      $('fkfHowCancel').addEventListener('click', function () {
        closeHowModal();
      });
    document.querySelectorAll('input[name="fkfHowNext"]').forEach(function (el) {
      el.addEventListener('change', syncHowNextWrap);
    });
    $('fkfHowForm') &&
      $('fkfHowForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var id = $('fkfHowActivityId') && $('fkfHowActivityId').value;
        var result = $('fkfHowResult') && $('fkfHowResult').value.trim();
        var outcomeEl = document.querySelector('input[name="fkfHowOutcome"]:checked');
        var nextEl = document.querySelector('input[name="fkfHowNext"]:checked');
        var nextAction = ($('fkfHowNextAction') && $('fkfHowNextAction').value.trim()) || '';
        var wantNext = !!(nextEl && nextEl.value === 'yes');
        if (!id || !result || !outcomeEl) {
          setMsg('fkfAppMsg', 'Indica qué se realizó y si se logró el objetivo.', true);
          return;
        }
        if (wantNext && !nextAction) {
          setMsg('fkfAppMsg', 'Escribe qué sigue para la próxima actividad relacionada.', true);
          return;
        }
        var src = (state.activities || []).find(function (a) {
          return a.id === id;
        });
        var positive = outcomeEl.value === 'yes';
        var note = result;
        var base = src && src.description ? String(src.description).trim() : '';
        var outcomeTxt = positive ? 'Se logró' : 'No se logró';
        var description = base
          ? base + '\n\nResultado: ' + result + ' (' + outcomeTxt + ')'
          : 'Resultado: ' + result + ' (' + outcomeTxt + ')';
        if (wantNext && nextAction) {
          description += '\nPróxima: ' + nextAction;
        }
        var patch = {
          status: 'completed',
          description: description,
          outcome_positive: positive,
          outcome_notes: note
        };
        var res = await data().upsertActivity(patch, id);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se pudo culminar', true);
          return;
        }
        closeHowModal();
        await reloadAll();
        setMsg(
          'fkfAppMsg',
          positive ? 'Actividad culminada · se logró.' : 'Actividad culminada · no se logró.'
        );
        if (wantNext) {
          var nextDate = addDaysISO(todayISO(), 7);
          openActModal({
            title: nextAction || ('Seguimiento: ' + ((src && src.title) || 'actividad')),
            description: 'Relacionada a: ' + ((src && src.title) || 'actividad anterior'),
            unit_id: (src && src.unit_id) || state.filterUnit || '',
            category_id: (src && src.category_id) || '',
            nature_tag: (src && src.nature_tag) || '',
            activity_date: nextDate,
            plan_month: nextDate.slice(0, 7),
            plan_week: weekOfMonthFromDate(nextDate),
            status: 'scheduled'
          });
        }
      });

    $('fkfAddCostLine') &&
      $('fkfAddCostLine').addEventListener('click', function () {
        if (!state.costsTableOk) {
          setMsg('fkfAppMsg', 'Corre el SQL Paso 2 (costos desglosados) en Supabase.', true);
          return;
        }
        state.draftCostLines.push(emptyCostLine());
        renderCostLines();
      });

    $('fkfQuickSupToggle') &&
      $('fkfQuickSupToggle').addEventListener('click', function () {
        var box = $('fkfQuickSupBox');
        showQuickSupForm(!(box && !box.hidden));
      });
    $('fkfQuickSupCancel') &&
      $('fkfQuickSupCancel').addEventListener('click', function () {
        showQuickSupForm(false);
      });
    $('fkfQuickSupSave') &&
      $('fkfQuickSupSave').addEventListener('click', async function () {
        await saveQuickSupply();
      });
    document.querySelectorAll('input[name="fkfQuickSupKind"]').forEach(function (el) {
      el.addEventListener('change', syncQuickSupKindUi);
    });
    $('fkfSupKind') &&
      $('fkfSupKind').addEventListener('change', function () {
        var personal = $('fkfSupKind').value === 'personal';
        var brandLbl = $('fkfSupBrandLbl');
        if (brandLbl) {
          brandLbl.textContent = personal ? 'Cuadrilla / contratista' : 'Marca';
        }
        if ($('fkfSupUnit') && personal && !$('fkfSupUnit').value) {
          $('fkfSupUnit').value = 'hora';
        }
        if ($('fkfSupPres') && personal) {
          $('fkfSupPres').value = 'Mano de obra';
        }
      });

    [
      ['fkfQuickSupCur', 'fkfQuickSupCurOther'],
      ['fkfSupCur', 'fkfSupCurOther'],
      ['fkfActCostCur', 'fkfActCostCurOther'],
      ['fkfPrefCurrency', 'fkfPrefCurOther']
    ].forEach(function (pair) {
      var sel = $(pair[0]);
      var other = $(pair[1]);
      if (!sel || !other) return;
      sel.addEventListener('change', function () {
        syncCurrencyOtherUi(sel, other);
        if (pair[0] === 'fkfPrefCurrency') {
          setDraftFavoriteCurrencies(draftFavoriteCurrencies());
          renderFavCurrencyPickers();
        }
      });
    });

    var costWrap = $('fkfCostLines');
    if (costWrap) {
      function applyCostField(t, refreshAmountUi) {
        var field = t.getAttribute('data-fkf-cost');
        if (!field) return;
        var row = t.closest('.fkf-cost-line');
        if (!row) return;
        var i = Number(row.getAttribute('data-idx'));
        if (!state.draftCostLines[i]) return;
        if (field === 'currency' && t.value === '__other__') {
          var typed = normalizeCurrencyCode(
            window.prompt('Código de moneda (3 letras ISO). Ej. PYG, BOB, UYU:', '') || ''
          );
          if (!typed) {
            t.value = state.draftCostLines[i].currency || state.prefs.preferred_currency || 'MXN';
            return;
          }
          if (!t.querySelector('option[value="' + typed + '"]')) {
            t.insertAdjacentHTML('afterbegin', '<option value="' + typed + '">' + typed + '</option>');
          }
          t.value = typed;
          state.draftCostLines[i].currency = typed;
          syncCostTotalFromLines();
          return;
        }
        state.draftCostLines[i][field] = t.value;
        if (field === 'supply_id' || field === 'quantity') {
          recalcCostLineFromSupply(state.draftCostLines[i]);
          if (refreshAmountUi) {
            var amt = row.querySelector('[data-fkf-cost="amount"]');
            var cur = row.querySelector('[data-fkf-cost="currency"]');
            var concept = row.querySelector('[data-fkf-cost="concept"]');
            if (amt) amt.value = state.draftCostLines[i].amount || '';
            if (cur) cur.value = state.draftCostLines[i].currency || 'MXN';
            if (concept && state.draftCostLines[i].concept) {
              concept.value = state.draftCostLines[i].concept;
            }
          }
          syncCostTotalFromLines();
          return;
        }
        if (field === 'amount' || field === 'concept' || field === 'currency') {
          syncCostTotalFromLines();
        }
      }
      costWrap.addEventListener('input', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        applyCostField(t, true);
      });
      costWrap.addEventListener('change', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        applyCostField(t, true);
      });
      costWrap.addEventListener('click', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var del = t.getAttribute('data-fkf-cost-del');
        if (del == null) return;
        state.draftCostLines.splice(Number(del), 1);
        renderCostLines();
      });
    }

    $('fkfActForm') &&
      $('fkfActForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        syncCostTotalFromLines();
        var id = $('fkfActId').value || null;
        var unitId = ($('fkfActUnit') && $('fkfActUnit').value) || '';
        if ((state.units || []).length && !unitId) {
          setMsg('fkfAppMsg', 'Elige a qué unidad de producción pertenece esta actividad.', true);
          if ($('fkfActUnit')) $('fkfActUnit').focus();
          return;
        }
        var costRaw = $('fkfActCost').value;
        var isDupSave =
          !id &&
          $('fkfActModalTitle') &&
          /Duplicar/i.test($('fkfActModalTitle').textContent || '');
        var nature =
          (($('fkfActNatureCustom') && $('fkfActNatureCustom').value.trim()) ||
            ($('fkfActNature') && $('fkfActNature').value) ||
            '').trim();
        var planMonth =
          ($('fkfActPlanMonth') && $('fkfActPlanMonth').value) ||
          String($('fkfActDate').value || '').slice(0, 7) ||
          '';
        var planWeekRaw = $('fkfActPlanWeek') && $('fkfActPlanWeek').value;
        var row = {
          user_id: state.user.id,
          title: $('fkfActTitle').value.trim(),
          activity_date: $('fkfActDate').value,
          activity_time: $('fkfActTime').value || null,
          unit_id: unitId || null,
          category_id: $('fkfActCat').value || null,
          status: isDupSave ? 'scheduled' : $('fkfActStatus').value || 'scheduled',
          description: $('fkfActDesc').value || '',
          cost_total: costRaw === '' ? null : Number(costRaw),
          cost_currency: readCurrencyFromPair(
            $('fkfActCostCur'),
            $('fkfActCostCurOther'),
            state.prefs.preferred_currency || 'MXN'
          ),
          plan_month: planMonth,
          plan_week: planWeekRaw ? Number(planWeekRaw) : null,
          nature_tag: nature
        };
        if (id) {
          var existingAct = (state.activities || []).find(function (a) {
            return a.id === id;
          });
          if (existingAct && existingAct.cycle_id) row.cycle_id = existingAct.cycle_id;
        } else {
          var newCycleId = resolveCycleIdForUnit(unitId || null);
          if (newCycleId) row.cycle_id = newCycleId;
        }
        /* Rubro del select es la única fuente de verdad: nunca forzar Monitoreo. */
        var userPickedMon = isMonitoringCategory(row.category_id);
        if (userPickedMon) {
          var mon = readMonitorFields();
          row.monitor_by = mon.monitor_by;
          row.monitor_pest = mon.monitor_pest;
          row.monitor_population = mon.monitor_population;
          row.monitor_threshold = mon.monitor_threshold;
        } else {
          row.monitor_by = '';
          row.monitor_pest = '';
          row.monitor_population = '';
          row.monitor_threshold = '';
          state.draftFindings = [];
        }
        if (id) {
          delete row.user_id;
        }

        var srcAct = id
          ? (state.activities || []).find(function (a) {
              return a.id === id;
            })
          : null;
        var wantCreateSeries =
          !id &&
          !isDupSave &&
          state.paso11Ok &&
          $('fkfActRecurOn') &&
          $('fkfActRecurOn').checked;
        var editScope =
          (document.querySelector('input[name="fkfActRecurScope"]:checked') &&
            document.querySelector('input[name="fkfActRecurScope"]:checked').value) ||
          'one';
        var msgOk = id ? 'Cambios guardados.' : 'Actividad guardada.';
        var warnExtra = '';

        if (wantCreateSeries) {
          var freq = ($('fkfActRecurFreq') && $('fkfActRecurFreq').value) || 'weekly';
          var until = ($('fkfActRecurUntil') && $('fkfActRecurUntil').value) || null;
          if (until && until < row.activity_date) {
            setMsg('fkfAppMsg', 'La fecha de fin no puede ser anterior al inicio.', true);
            return;
          }
          var seriesId = newUuid();
          var dates = buildRecurDates(row.activity_date, freq, until);
          var bulk = dates.map(function (dt, idx) {
            return Object.assign({}, row, {
              series_id: seriesId,
              recur_freq: freq,
              recur_until: until,
              recur_index: idx,
              activity_date: dt,
              plan_month: String(dt).slice(0, 7),
              plan_week: Number(weekOfMonthFromDate(dt)) || null,
              status: idx === 0 ? row.status : 'scheduled',
              cost_total: idx === 0 ? row.cost_total : null
            });
          });
          var bres = await data().insertActivitiesBulk(bulk);
          if (!bres.ok) {
            if (bres.needPaso11) state.paso11Ok = false;
            setMsg('fkfAppMsg', bres.error || 'No se creó la serie', true);
            return;
          }
          await finishActSave(
            'Serie creada · ' +
              dates.length +
              (dates.length === 1 ? ' actividad' : ' actividades') +
              (until ? ' hasta ' + until : ' (abierta ~6 meses)')
          );
          return;
        }

        if (id && srcAct && isSeriesActivity(srcAct) && state.paso11Ok) {
          row.series_id = srcAct.series_id;
          row.recur_freq = srcAct.recur_freq;
          row.recur_until = srcAct.recur_until;
          row.recur_index = srcAct.recur_index;
        }

        var res = await data().upsertActivity(row, id);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó', true);
          return;
        }
        var actId = (res.data && res.data.id) || id;

        if (
          id &&
          srcAct &&
          isSeriesActivity(srcAct) &&
          editScope === 'following' &&
          state.paso11Ok &&
          data().updateSeriesFollowing
        ) {
          var delta = daysBetweenISO(srcAct.activity_date, row.activity_date);
          var followPatch = {
            title: row.title,
            activity_time: row.activity_time,
            unit_id: row.unit_id,
            category_id: row.category_id,
            description: row.description,
            nature_tag: row.nature_tag,
            cost_currency: row.cost_currency,
            status: row.status,
            monitor_by: row.monitor_by,
            monitor_pest: row.monitor_pest,
            monitor_population: row.monitor_population,
            monitor_threshold: row.monitor_threshold
          };
          var others = (state.activities || []).filter(function (a) {
            return (
              a.series_id === srcAct.series_id &&
              a.id !== id &&
              String(a.activity_date || '').slice(0, 10) > String(srcAct.activity_date || '').slice(0, 10) &&
              isPendingStatus(a.status)
            );
          });
          var followOk = 0;
          for (var oi = 0; oi < others.length; oi += 1) {
            var o = others[oi];
            var patchO = Object.assign({}, followPatch);
            if (delta) {
              var nd = addDaysISO(o.activity_date, delta);
              patchO.activity_date = nd;
              patchO.plan_month = String(nd).slice(0, 7);
              patchO.plan_week = Number(weekOfMonthFromDate(nd)) || null;
            }
            var uo = await data().upsertActivity(patchO, o.id);
            if (!uo.ok) {
              warnExtra = ' · siguientes: ' + (uo.error || 'error');
              break;
            }
            followOk += 1;
            o.status = row.status;
          }
          if (!warnExtra) {
            msgOk =
              'Cambios guardados en esta y ' +
              followOk +
              (followOk === 1 ? ' siguiente' : ' siguientes') +
              '.';
          }
        }

        if (actId && state.costsTableOk && data().replaceActivityCosts) {
          var lines = (state.draftCostLines || []).map(function (l) {
            return {
              concept: l.concept,
              amount: l.amount,
              currency: l.currency || row.cost_currency,
              supply_id: l.supply_id || null,
              quantity: l.quantity
            };
          });
          var crep = await data().replaceActivityCosts(actId, state.user.id, lines);
          if (!crep.ok && crep.error && /relation|does not exist|schema cache/i.test(crep.error)) {
            state.costsTableOk = false;
          } else if (!crep.ok) {
            warnExtra += ' · costos: ' + (crep.error || 'error');
          }
        }
        if (actId && data().replaceMonitorFindings) {
          var isMonSave = isMonitoringCategory(row.category_id);
          var hadFindings = !!(id && activityHasFindings(id));
          if (isMonSave || hadFindings) {
            var findRows = [];
            if (isMonSave) {
              syncDraftFindingsFromDom();
              findRows = (state.draftFindings || [])
                .map(function (f) {
                  return enrichFindingWithThreshold(Object.assign({}, f));
                })
                .filter(function (f) {
                  return !isBlankMonitorFinding(f);
                });
            }
            var frep = await data().replaceMonitorFindings(actId, state.user.id, findRows);
            if (!frep.ok && isMonSave) {
              setMsg(
                'fkfAppMsg',
                'No se guardaron los hallazgos: ' + (frep.error || 'error') + '. Corrige e intenta de nuevo.',
                true
              );
              return;
            }
            if (frep.ok && isMonSave && findRows.length) {
              var saved = frep.data || [];
              var mismatch = findRows.some(function (want, wi) {
                var got = saved[wi];
                if (!got || want.result_value == null) return false;
                return Math.abs(Number(got.result_value) - Number(want.result_value)) > 0.001;
              });
              if (mismatch) {
                setMsg(
                  'fkfAppMsg',
                  'Los hallazgos no coinciden con lo capturado. No se marcó como guardado.',
                  true
                );
                return;
              }
            }
          }
        }
        await finishActSave(msgOk + warnExtra);
      });

    $('fkfUnitForm') &&
      $('fkfUnitForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var area = $('fkfUnitArea').value;
        var editId = ($('fkfUnitId') && $('fkfUnitId').value) || '';
        var payload = {
          title: $('fkfUnitTitle').value.trim(),
          crop: $('fkfUnitCrop').value.trim(),
          variety: ($('fkfUnitVariety') && $('fkfUnitVariety').value.trim()) || '',
          area_ha: area === '' ? null : Number(area),
          base_currency: $('fkfUnitCurrency').value || 'MXN',
          notes: $('fkfUnitNotes').value || '',
          manager_name: ($('fkfUnitManager') && $('fkfUnitManager').value.trim()) || ''
        };
        var res = editId
          ? await data().updateUnit(editId, payload)
          : await data().createUnit(
              Object.assign({ user_id: state.user.id }, payload)
            );
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó la unidad', true);
          return;
        }
        var newId = editId || (res.data && res.data.id) || '';
        $('fkfUnitForm').reset();
        if ($('fkfUnitId')) $('fkfUnitId').value = '';
        if ($('fkfUnitFormTitle')) $('fkfUnitFormTitle').textContent = 'Nueva unidad de producción';
        fillCurrencySelects();
        var unitCard = $('fkfUnitFormCard');
        if (unitCard) unitCard.hidden = true;
        await reloadAll();
        if (newId) setFilterUnit(newId);
        setMsg(
          'fkfAppMsg',
          editId ? 'Unidad de producción actualizada.' : 'Unidad de producción creada.'
        );
        showPanel('inicio');
      });

    $('fkfSupplyFormCancel') &&
      $('fkfSupplyFormCancel').addEventListener('click', function () {
        openSupplyEditor(null);
      });

    $('fkfSupplyForm') &&
      $('fkfSupplyForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var editId = ($('fkfSupId') && $('fkfSupId').value) || '';
        var price = $('fkfSupPrice').value;
        var pkgQty = $('fkfSupPkgQty') && $('fkfSupPkgQty').value;
        var kind = ($('fkfSupKind') && $('fkfSupKind').value) || 'product';
        var personal = kind === 'personal';
        var quoteUnit = ($('fkfSupUnit') && $('fkfSupUnit').value.trim()) || '';
        if (!quoteUnit) {
          setMsg('fkfAppMsg', 'Indica la unidad de medida (kg, L, pza, hora…).', true);
          if ($('fkfSupUnit')) $('fkfSupUnit').focus();
          return;
        }
        var payload = {
          name: $('fkfSupName').value.trim(),
          brand: $('fkfSupBrand').value.trim(),
          category: personal ? 'personal' : 'product',
          presentation: personal
            ? 'Mano de obra'
            : $('fkfSupPres').value.trim(),
          quote_unit: quoteUnit,
          price_package_qty: personal
            ? 1
            : pkgQty === '' || pkgQty == null
              ? null
              : Number(pkgQty),
          price: price === '' ? null : Number(price),
          price_currency: readCurrencyFromPair($('fkfSupCur'), $('fkfSupCurOther'), 'MXN')
        };
        if ($('fkfSupCur') && $('fkfSupCur').value === '__other__' && !normalizeCurrencyCode($('fkfSupCurOther') && $('fkfSupCurOther').value)) {
          setMsg('fkfAppMsg', 'Escribe el código de moneda (3 letras, ej. PYG).', true);
          return;
        }
        var res;
        if (editId) {
          res = await data().updateSupply(editId, payload);
          if (!res.ok && /price_package_qty|quote_unit|schema cache|column/i.test(res.error || '')) {
            delete payload.price_package_qty;
            delete payload.quote_unit;
            res = await data().updateSupply(editId, payload);
          }
        } else {
          payload.user_id = state.user.id;
          res = await data().createSupply(payload);
          if (!res.ok && /price_package_qty|quote_unit|schema cache|column/i.test(res.error || '')) {
            delete payload.price_package_qty;
            delete payload.quote_unit;
            res = await data().createSupply(payload);
          }
        }
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó el insumo', true);
          return;
        }
        openSupplyEditor(null);
        await reloadAll();
        setMsg('fkfAppMsg', editId ? 'Insumo actualizado.' : 'Insumo guardado.');
      });

    $('fkfPrefFavCurrencies') &&
      $('fkfPrefFavCurrencies').addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-fkf-fav-remove]') : null;
        if (!btn) return;
        var code = normalizeCurrencyCode(btn.getAttribute('data-fkf-fav-remove'));
        var preferred = normalizeCurrencyCode(
          readCurrencyFromPair($('fkfPrefCurrency'), $('fkfPrefCurOther'), 'MXN')
        );
        if (!code || code === preferred) return;
        setDraftFavoriteCurrencies(
          draftFavoriteCurrencies().filter(function (c) {
            return c !== code;
          })
        );
        renderFavCurrencyPickers();
      });

    $('fkfPrefFavAdd') &&
      $('fkfPrefFavAdd').addEventListener('change', function () {
        var code = normalizeCurrencyCode($('fkfPrefFavAdd').value);
        if (!code) return;
        var cur = draftFavoriteCurrencies().slice();
        if (cur.indexOf(code) >= 0) {
          renderFavCurrencyPickers();
          return;
        }
        if (cur.length >= 3) {
          setMsg('fkfAppMsg', 'Máximo 3 monedas favoritas.', true);
          renderFavCurrencyPickers();
          return;
        }
        cur.push(code);
        setDraftFavoriteCurrencies(cur);
        renderFavCurrencyPickers();
      });

    $('fkfPrefsForm') &&
      $('fkfPrefsForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var cur = readCurrencyFromPair($('fkfPrefCurrency'), $('fkfPrefCurOther'), 'MXN');
        if ($('fkfPrefCurrency') && $('fkfPrefCurrency').value === '__other__' && !normalizeCurrencyCode($('fkfPrefCurOther') && $('fkfPrefCurOther').value)) {
          setMsg('fkfAppMsg', 'Escribe el código de moneda (3 letras, ej. PYG).', true);
          return;
        }
        var favs = readFavoriteCurrenciesFromForm();
        if (!favs.length) favs = [cur];
        var favStr = favs.join(',');
        var res = await data().upsertPrefs(state.user.id, cur, favStr);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó', true);
          return;
        }
        state.prefs.preferred_currency = cur;
        state.prefs.favorite_currencies = favs;
        state._prefFavDraft = favs.slice();
        fillCurrencySelects();
        renderFavCurrencyPickers();
        setMsg(
          'fkfAppMsg',
          state.paso8Ok === false
            ? 'Moneda por defecto guardada. Corre Paso 8 para guardar las favoritas.'
            : 'Preferencias guardadas · ' + favs.join(', ')
        );
        renderHome();
      });

    $('fkfHarFormFocus') &&
      $('fkfHarFormFocus').addEventListener('click', function () {
        syncProdUnitSelects();
        var card = $('fkfHarRegisterCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if ($('fkfHarDate')) {
          $('fkfHarDate').value = $('fkfHarDate').value || todayISO();
          $('fkfHarDate').focus();
        }
      });

    document.querySelectorAll('[data-fkf-har-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHarView(btn.getAttribute('data-fkf-har-view') || 'dash');
        renderHarvests();
      });
    });

    $('fkfHarCalDayAdd') &&
      $('fkfHarCalDayAdd').addEventListener('click', function () {
        ensureHarCalState();
        if ($('fkfHarDate')) $('fkfHarDate').value = state.harCalSelectedDate || todayISO();
        var card = $('fkfHarRegisterCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if ($('fkfHarDate')) $('fkfHarDate').focus();
      });

    $('fkfHarvestForm') &&
      $('fkfHarvestForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        if (!state.prodTablesOk) {
          setMsg('fkfAppMsg', 'Corre el SQL Paso 3 en Supabase.', true);
          return;
        }
        var kg = $('fkfHarKg').value;
        var boxes = $('fkfHarBoxes') && $('fkfHarBoxes').value;
        var area = $('fkfHarArea').value;
        var cut = $('fkfHarCut').value;
        var cost = $('fkfHarCost').value;
        var harUnitId = $('fkfHarUnit').value || null;
        var harCycleId = resolveCycleIdForUnit(harUnitId);
        var res = await data().createHarvest({
          user_id: state.user.id,
          harvest_date: $('fkfHarDate').value,
          unit_id: harUnitId,
          cycle_id: harCycleId || null,
          crop: $('fkfHarCrop').value.trim(),
          variety: ($('fkfHarVariety') && $('fkfHarVariety').value.trim()) || '',
          kg: kg === '' ? null : Number(kg),
          boxes: boxes === '' || boxes == null ? null : Number(boxes),
          area_ha: area === '' ? null : Number(area),
          cut_number: cut === '' ? null : Number(cut),
          quality: $('fkfHarQuality').value.trim(),
          cost_harvest: cost === '' ? null : Number(cost),
          cost_currency: $('fkfHarCur').value || 'MXN',
          notes: $('fkfHarNotes').value || ''
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó la cosecha', true);
          return;
        }
        $('fkfHarvestForm').reset();
        $('fkfHarDate').value = todayISO();
        fillCurrencySelects();
        fillUnitSelects();
        syncProdUnitSelects();
        await reloadAll();
        syncProdUnitSelects();
        setMsg('fkfAppMsg', 'Cosecha guardada.');
      });

    $('fkfSaleForm') &&
      $('fkfSaleForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        if (!state.prodTablesOk) {
          setMsg('fkfAppMsg', 'Corre el SQL Paso 3 en Supabase.', true);
          return;
        }
        var kgRaw = $('fkfSaleKg').value;
        var kg = kgRaw === '' ? 0 : Number(kgRaw);
        if (kgRaw !== '' && (isNaN(kg) || kg < 0)) {
          setMsg('fkfAppMsg', 'Indica una cantidad en kg válida.', true);
          return;
        }
        var saleUnitId = $('fkfSaleUnit').value || null;
        var saleCrop = ($('fkfSaleCrop') && $('fkfSaleCrop').value.trim()) || '';
        var saleVariety = ($('fkfSaleVariety') && $('fkfSaleVariety').value.trim()) || '';
        if (kg > 0) {
          var stock = availableSaleKg(saleUnitId, saleCrop, saleVariety);
          var avail = stock.available;
          if (kg > avail + 1e-9) {
            setMsg(
              'fkfAppMsg',
              'Solo hay ' + fmtStockKg(avail) + ' kg disponibles',
              true
            );
            return;
          }
        }
        var price = Number($('fkfSalePrice').value || 0);
        var disc = Number($('fkfSaleDisc').value || 0);
        var gross = kg && price ? kg * price : null;
        var net = gross != null ? Math.max(0, gross - (isNaN(disc) ? 0 : disc)) : null;
        var statusPref = $('fkfSaleStatus').value || 'pending';
        var abonoRaw = $('fkfSaleAbono') ? $('fkfSaleAbono').value : '';
        var abonoIn = abonoRaw === '' ? null : Number(abonoRaw);
        var collectedSeed = 0;
        if (statusPref === 'collected') {
          collectedSeed = net != null ? net : 0;
        } else if (abonoIn != null && !isNaN(abonoIn) && abonoIn > 0) {
          collectedSeed = abonoIn;
        }
        /* Estado = abonos: 0 → Pendiente; parcial → Parcial; total → Cobrada. */
        var coll = resolveSaleCollection(net != null ? net : 0, collectedSeed, statusPref);
        var saleCycleId = resolveCycleIdForUnit(saleUnitId);
        var res = await data().createSale({
          user_id: state.user.id,
          sale_date: $('fkfSaleDate').value,
          unit_id: saleUnitId,
          cycle_id: saleCycleId || null,
          crop: saleCrop,
          variety: saleVariety,
          buyer: $('fkfSaleBuyer').value.trim(),
          quantity_kg: kgRaw === '' ? null : kg,
          unit_price: $('fkfSalePrice').value === '' ? null : price,
          currency: $('fkfSaleCur').value || 'MXN',
          discounts: isNaN(disc) ? 0 : disc,
          gross_income: gross,
          net_income: net,
          amount_collected: coll.amount_collected,
          collection_status: coll.collection_status,
          notes: $('fkfSaleNotes').value || ''
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó la venta', true);
          return;
        }
        $('fkfSaleForm').reset();
        $('fkfSaleDate').value = todayISO();
        $('fkfSaleDisc').value = '0';
        if ($('fkfSaleAbono')) $('fkfSaleAbono').value = '';
        fillCurrencySelects();
        fillUnitSelects();
        syncProdUnitSelects();
        syncSaleAbonoField();
        await reloadAll();
        syncProdUnitSelects();
        setMsg('fkfAppMsg', 'Venta guardada.');
      });

    $('fkfCycleOpenCancel') &&
      $('fkfCycleOpenCancel').addEventListener('click', function () {
        closeCycleOpenModal();
      });
    $('fkfCycleOpenForm') &&
      $('fkfCycleOpenForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        await submitCycleOpenForm();
      });

    $('fkfAbonoCancel') &&
      $('fkfAbonoCancel').addEventListener('click', function () {
        closeAbonoModal();
      });
    $('fkfAbonoForm') &&
      $('fkfAbonoForm').addEventListener('submit', function (ev) {
        submitAbonoModal(ev);
      });

    /* Captura: el click no se pierde si otro handler hace return antes */
    document.addEventListener(
      'click',
      function (ev) {
        var el = ev.target;
        if (!el) return;
        if (el.nodeType === 3) el = el.parentElement;
        if (!el || !el.closest) return;
        var btn = el.closest('[data-fkf-abono-sale]');
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        openAbonoModal(btn.getAttribute('data-fkf-abono-sale'));
      },
      true
    );

    var harCard = $('fkfHarRegisterCard');
    if (harCard) {
      harCard.addEventListener('focusin', function () {
        syncSaleCycleHint();
        fillCropVarietyDatalists(($('fkfHarUnit') && $('fkfHarUnit').value) || '');
      });
    }
    var saleForm = $('fkfSaleForm');
    if (saleForm) {
      saleForm.addEventListener('focusin', function () {
        syncSaleCycleHint();
        fillCropVarietyDatalists(($('fkfSaleUnit') && $('fkfSaleUnit').value) || '');
      });
    }
    $('fkfSaleUnit') &&
      $('fkfSaleUnit').addEventListener('change', function () {
        syncSaleCycleHint();
        prefillCropVarietyFromUnit(
          $('fkfSaleUnit').value,
          $('fkfSaleCrop'),
          $('fkfSaleVariety')
        );
      });
    $('fkfHarUnit') &&
      $('fkfHarUnit').addEventListener('change', function () {
        prefillCropVarietyFromUnit(
          $('fkfHarUnit').value,
          $('fkfHarCrop'),
          $('fkfHarVariety')
        );
      });

    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.getAttribute && t.getAttribute('data-fkf-lot-cycle-select')) {
        var lotUnit = t.getAttribute('data-fkf-lot-cycle-select');
        if (lotUnit && state.filterUnit !== lotUnit) {
          state.filterUnit = lotUnit;
          ['fkfFilterUnit', 'fkfIntelFilterUnit'].forEach(function (id) {
            var el = $(id);
            if (el) el.value = lotUnit;
          });
        }
        setFilterCycle(t.value || '');
        return;
      }
      if (!t.id) return;
      if (t.id === 'fkfMonAnProblem') {
        state.monAnalisis.problem = t.value || '';
        if (state.panel === 'monitoreo') renderRubro('monitoreo');
      }
      if (t.id === 'fkfMonAnInd') {
        state.monAnalisis.indicatorId = t.value || '';
        if (state.panel === 'monitoreo') renderRubro('monitoreo');
      }
    });

    document.addEventListener('click', async function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      if (t.closest('[data-fkf-drawer-close]')) {
        closeActDrawer();
        return;
      }

      var drawerHit = t.closest('[data-fkf-drawer]');
      if (
        drawerHit &&
        !t.closest('[data-fkf-edit-act],[data-fkf-done-act],[data-fkf-del-act],[data-fkf-dup-act]')
      ) {
        openActDrawer(drawerHit.getAttribute('data-fkf-drawer'));
        return;
      }

      var calAdd = t.closest('[data-fkf-cal-add]');
      if (calAdd) {
        var addDay = calAdd.getAttribute('data-fkf-cal-add');
        state.calSelectedDate = addDay;
        closeActDrawer();
        openActModal({ activity_date: addDay || todayISO() });
        return;
      }

      var calDay = t.closest('[data-fkf-cal-day]');
      if (calDay) {
        state.calSelectedDate = calDay.getAttribute('data-fkf-cal-day');
        renderActList();
        return;
      }

      var harCalNav = t.closest('[data-fkf-har-cal]');
      if (harCalNav) {
        ensureHarCalState();
        var harNav = harCalNav.getAttribute('data-fkf-har-cal');
        if (harNav === 'today') {
          state.harCalMonth = monthValue();
          state.harCalSelectedDate = todayISO();
        } else {
          var harP = String(state.harCalMonth).split('-');
          var harD = new Date(Number(harP[0]), Number(harP[1]) - 1 + (harNav === 'next' ? 1 : -1), 1);
          state.harCalMonth =
            harD.getFullYear() + '-' + String(harD.getMonth() + 1).padStart(2, '0');
          if (String(state.harCalSelectedDate).slice(0, 7) !== state.harCalMonth) {
            state.harCalSelectedDate = state.harCalMonth + '-01';
          }
        }
        state.harView = 'cal';
        setHarView('cal');
        renderHarvests();
        return;
      }
      var harCalDay = t.closest('[data-fkf-har-cal-day]');
      if (harCalDay && !t.closest('[data-fkf-del-har]')) {
        state.harCalSelectedDate = harCalDay.getAttribute('data-fkf-har-cal-day');
        state.harView = 'cal';
        setHarView('cal');
        renderHarvests();
        return;
      }

      var homeCalNav = t.closest('[data-fkf-home-cal]');
      if (homeCalNav) {
        ensureHomeCalState();
        var homeNav = homeCalNav.getAttribute('data-fkf-home-cal');
        if (homeNav === 'today') {
          state.homeCalMonth = monthValue();
          state.homeCalSelectedDate = todayISO();
        } else {
          var hp = String(state.homeCalMonth).split('-');
          var hd = new Date(Number(hp[0]), Number(hp[1]) - 1 + (homeNav === 'next' ? 1 : -1), 1);
          state.homeCalMonth =
            hd.getFullYear() + '-' + String(hd.getMonth() + 1).padStart(2, '0');
          if (String(state.homeCalSelectedDate).slice(0, 7) !== state.homeCalMonth) {
            state.homeCalSelectedDate = state.homeCalMonth + '-01';
          }
        }
        state.homeView = 'cal';
        setHomeView('cal');
        renderHomeCalendar();
        return;
      }
      var homeCalDay = t.closest('[data-fkf-home-cal-day]');
      if (homeCalDay && !t.closest('[data-fkf-drawer],[data-fkf-done-act],[data-fkf-edit-act]')) {
        state.homeCalSelectedDate = homeCalDay.getAttribute('data-fkf-home-cal-day');
        state.homeView = 'cal';
        setHomeView('cal');
        renderHomeCalendar();
        return;
      }
      var homeCalAddDay = t.closest('[data-fkf-home-cal-add-day]');
      if (homeCalAddDay) {
        var homeAddIso = homeCalAddDay.getAttribute('data-fkf-home-cal-add-day');
        state.homeCalSelectedDate = homeAddIso;
        closeActDrawer();
        openActModal({
          unit_id: state.filterUnit || '',
          activity_date: homeAddIso || todayISO(),
          status: 'scheduled'
        });
        return;
      }

      var thrDel = t.closest('[data-fkf-thr-del]');
      if (thrDel) {
        var tid = thrDel.getAttribute('data-fkf-thr-del');
        if (tid && confirm('¿Eliminar este umbral?')) {
          await data().softDeleteMonitorThreshold(tid);
          await reloadAll();
          if ($('fkfMonThrCard') && !$('fkfMonThrCard').hidden) {
            fillThrIndSelect();
            renderThrList();
          }
        }
        return;
      }

      var monDecide = t.closest('[data-fkf-mon-decide]');
      if (monDecide) {
        var fid = monDecide.getAttribute('data-fkf-mon-decide');
        var finding = (state.monitorFindings || []).find(function (f) {
          return f.id === fid;
        });
        if (!finding) return;
        var actionRaw = window.prompt(
          'Decisión: observar | remuestrear | intervenir\n(escribe una de esas palabras)',
          'observar'
        );
        /* Cancelar el diálogo: salir en silencio, sin aviso pegado en otras secciones. */
        if (actionRaw === null) return;
        var actionMap = {
          observar: 'observe',
          observe: 'observe',
          remuestrear: 'resample',
          resample: 'resample',
          intervenir: 'intervene',
          intervene: 'intervene'
        };
        var action = actionMap[String(actionRaw).trim().toLowerCase()] || '';
        if (!action) {
          setMsg(
            'fkfAppMsg',
            'Usa: observar, remuestrear o intervenir.',
            true
          );
          return;
        }
        var reasonRaw = window.prompt('Motivo:', '');
        if (reasonRaw === null) return;
        var responsibleRaw = window.prompt('Responsable:', '');
        if (responsibleRaw === null) return;
        var linkRaw = window.prompt(
          'ID de actividad de aplicación a vincular (opcional; deja vacío si ninguna):',
          ''
        );
        if (linkRaw === null) return;
        var linkTrim = String(linkRaw).trim();
        var dec = await data().createMonitorDecision({
          user_id: state.user.id,
          finding_id: fid,
          action: action,
          reason: String(reasonRaw).trim(),
          responsible: String(responsibleRaw).trim(),
          decision_date: todayISO(),
          linked_activity_id: linkTrim || null
        });
        if (!dec.ok) {
          setMsg('fkfAppMsg', dec.error || 'No se guardó la decisión', true);
          return;
        }
        await reloadAll();
        if (state.panel === 'monitoreo' && state.rubroView === 'analisis') {
          renderRubro('monitoreo');
        }
        setMsg('fkfAppMsg', 'Decisión registrada.');
        return;
      }

      var monPt = t.closest('[data-fkf-mon-pt]');
      if (monPt) {
        state.monAnalisis.selectedId = monPt.getAttribute('data-fkf-mon-pt');
        if (state.panel === 'monitoreo') renderRubro('monitoreo');
        return;
      }

      if (t.id === 'fkfMonAnExport' || (t.closest && t.closest('#fkfMonAnExport'))) {
        var Mexp = mon();
        var rows = state._monAnalisisRows || [];
        if (!Mexp || !rows.length) {
          setMsg('fkfAppMsg', 'Nada que exportar en el filtro.', true);
          return;
        }
        var csv = Mexp.exportFindingsCsv(rows);
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'fieldkya-monitoreo.csv';
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      var rubroViewBtn = t.closest('[data-fkf-rubro-view]');
      if (rubroViewBtn) {
        state.rubroView = rubroViewBtn.getAttribute('data-fkf-rubro-view') || 'lista';
        if (RUBROS[state.panel]) renderRubro(state.panel);
        return;
      }
      var rubroAgendaBtn = t.closest('[data-fkf-rubro-agenda]');
      if (rubroAgendaBtn) {
        state.rubroAgendaScope = rubroAgendaBtn.getAttribute('data-fkf-rubro-agenda') || 'week';
        state.rubroView = 'agenda';
        if (RUBROS[state.panel]) renderRubro(state.panel);
        return;
      }
      var rubroCalNav = t.closest('[data-fkf-rubro-cal]');
      if (rubroCalNav) {
        ensureRubroCalState();
        var nav = rubroCalNav.getAttribute('data-fkf-rubro-cal');
        if (nav === 'today') {
          state.rubroCalMonth = monthValue();
          state.rubroCalSelectedDate = todayISO();
        } else {
          var rp = String(state.rubroCalMonth).split('-');
          var rd = new Date(Number(rp[0]), Number(rp[1]) - 1 + (nav === 'next' ? 1 : -1), 1);
          state.rubroCalMonth =
            rd.getFullYear() + '-' + String(rd.getMonth() + 1).padStart(2, '0');
          if (String(state.rubroCalSelectedDate).slice(0, 7) !== state.rubroCalMonth) {
            state.rubroCalSelectedDate = state.rubroCalMonth + '-01';
          }
        }
        state.rubroView = 'cal';
        if (RUBROS[state.panel]) renderRubro(state.panel);
        return;
      }
      var rubroCalDay = t.closest('[data-fkf-rubro-cal-day]');
      if (rubroCalDay && !t.closest('[data-fkf-drawer],[data-fkf-done-act],[data-fkf-edit-act]')) {
        state.rubroCalSelectedDate = rubroCalDay.getAttribute('data-fkf-rubro-cal-day');
        state.rubroView = 'cal';
        if (RUBROS[state.panel]) renderRubro(state.panel);
        return;
      }
      var rubroCalAdd = t.closest('[data-fkf-rubro-cal-add]');
      if (rubroCalAdd) {
        var rk = rubroCalAdd.getAttribute('data-fkf-rubro-cal-add');
        ensureRubroCalState();
        openRubroActivity(rk, '', {
          activity_date: state.rubroCalSelectedDate || todayISO()
        });
        return;
      }
      var rubroCalAddDay = t.closest('[data-fkf-rubro-cal-add-day]');
      if (rubroCalAddDay) {
        var addIso = rubroCalAddDay.getAttribute('data-fkf-rubro-cal-add-day');
        state.rubroCalSelectedDate = addIso;
        openRubroActivity(state.panel, '', { activity_date: addIso || todayISO() });
        return;
      }

      var homeUnitHit = t.closest('[data-fkf-home-unit]');
      if (homeUnitHit) {
        var homeUnitId = homeUnitHit.getAttribute('data-fkf-home-unit');
        if (state.filterUnit === homeUnitId) setFilterUnit('');
        else setFilterUnit(homeUnitId);
        return;
      }
      var homeUnitAct = t.closest('[data-fkf-home-unit-act]');
      if (homeUnitAct) {
        var actUnitId = homeUnitAct.getAttribute('data-fkf-home-unit-act');
        closeActDrawer();
        openActModal({
          unit_id: actUnitId || '',
          activity_date: todayISO(),
          status: 'scheduled'
        });
        return;
      }

      var lotHit = t.closest('[data-fkf-lot]');
      if (lotHit && !t.closest('[data-fkf-del-unit]')) {
        selectLotBoard(lotHit.getAttribute('data-fkf-lot'));
        return;
      }

      var lotRubroNew = t.closest('[data-fkf-lot-rubro-new]');
      if (lotRubroNew) {
        var rubroNew = lotRubroNew.getAttribute('data-fkf-lot-rubro-new');
        var rubroUnit = lotRubroNew.getAttribute('data-fkf-lot-unit') || state.selectedLotId || '';
        if (rubroUnit) setFilterUnit(rubroUnit, { skipRender: true });
        openRubroActivity(rubroNew, '', { activity_date: todayISO(), unit_id: rubroUnit });
        return;
      }

      var cycleOpenBtn = t.closest('[data-fkf-cycle-open]');
      if (cycleOpenBtn) {
        await openCycleForUnitAction(cycleOpenBtn.getAttribute('data-fkf-cycle-open'));
        return;
      }
      var cycleCloseBtn = t.closest('[data-fkf-cycle-close]');
      if (cycleCloseBtn) {
        await closeCycleAction(cycleCloseBtn.getAttribute('data-fkf-cycle-close'));
        return;
      }
      var cycleSumBtn = t.closest('[data-fkf-cycle-summary]');
      if (cycleSumBtn) {
        showCycleSummary(cycleSumBtn.getAttribute('data-fkf-cycle-summary'));
        return;
      }

      var editLotBtn = t.closest('[data-fkf-edit-lot]');
      if (editLotBtn) {
        var editLotId = editLotBtn.getAttribute('data-fkf-edit-lot');
        var lotToEdit = (state.units || []).find(function (x) {
          return x.id === editLotId;
        });
        openUnitEditor(lotToEdit || null);
        return;
      }

      var newActLot = t.closest('[data-fkf-new-act-lot]');
      if (newActLot) {
        var lotId = newActLot.getAttribute('data-fkf-new-act-lot');
        closeActDrawer();
        openActModal({ unit_id: lotId, activity_date: todayISO() });
        return;
      }

      var editBtn = t.closest('[data-fkf-edit-act]');
      if (editBtn) {
        var editId = editBtn.getAttribute('data-fkf-edit-act');
        var act = state.activities.find(function (a) {
          return a.id === editId;
        });
        closeActDrawer();
        openActModal(act || null);
        return;
      }
      var dupBtn = t.closest('[data-fkf-dup-act]');
      if (dupBtn) {
        var dupId = dupBtn.getAttribute('data-fkf-dup-act');
        await duplicateActivity(dupId);
        return;
      }
      var doneBtn = t.closest('[data-fkf-done-act]');
      if (doneBtn) {
        var doneId = doneBtn.getAttribute('data-fkf-done-act');
        closeActDrawer();
        openHowModal(doneId);
        return;
      }
      var delActBtn = t.closest('[data-fkf-del-act]');
      if (delActBtn) {
        var delAct = delActBtn.getAttribute('data-fkf-del-act');
        if (delAct && confirm('¿Eliminar esta actividad?')) {
          closeActDrawer();
          await data().softDeleteActivity(delAct);
          await reloadAll();
        }
        return;
      }
      var delUnitBtn = t.closest('[data-fkf-del-unit]');
      if (delUnitBtn) {
        var delUnit = delUnitBtn.getAttribute('data-fkf-del-unit');
        if (delUnit && confirm('¿Eliminar esta unidad de producción?')) {
          await data().softDeleteUnit(delUnit);
          await reloadAll();
        }
        return;
      }
      var editSupBtn = t.closest('[data-fkf-edit-sup]');
      if (editSupBtn) {
        var editSupId = editSupBtn.getAttribute('data-fkf-edit-sup');
        var supplyToEdit = (state.supplies || []).find(function (x) {
          return x.id === editSupId;
        });
        openSupplyEditor(supplyToEdit || null);
        return;
      }
      var delSupBtn = t.closest('[data-fkf-del-sup]');
      if (delSupBtn) {
        var delSup = delSupBtn.getAttribute('data-fkf-del-sup');
        if (delSup && confirm('¿Eliminar este insumo?')) {
          await data().softDeleteSupply(delSup);
          await reloadAll();
        }
        return;
      }
      var delHarBtn = t.closest('[data-fkf-del-har]');
      if (delHarBtn) {
        var delHar = delHarBtn.getAttribute('data-fkf-del-har');
        if (delHar && confirm('¿Eliminar esta cosecha?')) {
          await data().softDeleteHarvest(delHar);
          await reloadAll();
        }
        return;
      }
      var delSaleBtn = t.closest('[data-fkf-del-sale]');
      if (delSaleBtn) {
        var delSale = delSaleBtn.getAttribute('data-fkf-del-sale');
        var saleDel = (state.sales || []).find(function (x) {
          return x.id === delSale;
        });
        if (saleDel && (effectiveSaleStatus(saleDel) === 'collected' || saleCollectedAmount(saleDel) > 0)) {
          setMsg(
            'fkfAppMsg',
            'No se puede eliminar una venta con cobro. Conserva el cobro y la venta.',
            true
          );
          return;
        }
        if (delSale && confirm('¿Eliminar esta venta?')) {
          var delRes = await data().softDeleteSale(delSale);
          if (!delRes.ok) {
            setMsg('fkfAppMsg', delRes.error || 'No se eliminó la venta', true);
            return;
          }
          await reloadAll();
          setMsg('fkfAppMsg', 'Venta eliminada.');
        }
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeActDrawer();
    });

    $('fkfSaleStatus') &&
      $('fkfSaleStatus').addEventListener('change', syncSaleAbonoField);
    syncSaleAbonoField();

    /** Móvil en vertical u horizontal (en landscape el ancho suele pasar de 720px). */
    function narrowSide() {
      if (!window.matchMedia) return window.innerWidth <= 960;
      return (
        window.matchMedia('(max-width: 720px)').matches ||
        window.matchMedia('(max-width: 960px) and (hover: none)').matches ||
        window.matchMedia('(max-height: 520px) and (pointer: coarse)').matches
      );
    }

    /** Ventana angosta: el menú abierto tapa formularios → plegar. */
    function sideShouldAutoFold() {
      if (narrowSide()) return true;
      return window.innerWidth <= 1100;
    }

    function setSideOpen(open) {
      var side = $('fkfSide');
      var scrim = $('fkfSideScrim');
      var menuBtn = $('fkfMenuBtn');
      var sideTab = $('fkfSideTab');
      if (!side) return;
      side.classList.toggle('is-open', !!open);
      if (scrim) {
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

    (function bindSideDrawer() {
      var side = $('fkfSide');
      var menuBtn = $('fkfMenuBtn');
      var sideTab = $('fkfSideTab');
      var scrim = $('fkfSideScrim');
      if (!side) return;
      function toggleSide(e) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        setSideOpen(!side.classList.contains('is-open'));
      }
      /* Cel: riel cerrado → toque despliega; abierto → logo (o scrim) cierra.
       * Antes, con menú abierto el handler hacía return y el logo no minimizaba en vertical. */
      side.addEventListener(
        'click',
        function (e) {
          if (e.target.closest('#fkfMenuBtn, #fkfSideTab')) return;
          if (narrowSide()) {
            if (side.classList.contains('is-open')) {
              if (e.target.closest('#fkfSideBrand')) {
                e.preventDefault();
                e.stopPropagation();
                setSideOpen(false);
              }
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            setSideOpen(true);
            return;
          }
          if (e.target.closest('#fkfSideBrand')) {
            e.preventDefault();
            e.stopPropagation();
            setSideOpen(!side.classList.contains('is-open'));
          }
        },
        true
      );
      if (menuBtn) menuBtn.addEventListener('click', toggleSide);
      if (sideTab) sideTab.addEventListener('click', toggleSide);
      if (scrim) {
        scrim.addEventListener('click', function () {
          setSideOpen(false);
        });
      }
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && side.classList.contains('is-open')) setSideOpen(false);
      });
      window.addEventListener('orientationchange', function () {
        if (sideShouldAutoFold()) setSideOpen(false);
      });
      window.addEventListener('resize', function () {
        if (sideShouldAutoFold() && side.classList.contains('is-open')) {
          setSideOpen(false);
        }
      });
      var content = document.querySelector('.fk-app .fk-content');
      if (content) {
        content.addEventListener(
          'focusin',
          function (e) {
            if (!side.classList.contains('is-open')) return;
            if (!sideShouldAutoFold()) return;
            var hit = e.target;
            if (!hit || !hit.closest) return;
            if (!hit.closest('input, select, textarea, button[type="submit"]')) return;
            setSideOpen(false);
          },
          true
        );
      }
      document.querySelectorAll('#fkfNav [data-fkf-panel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (sideShouldAutoFold() && side.classList.contains('is-open')) setSideOpen(false);
        });
      });
      var outBtn = $('fkfLogoutBtn');
      if (outBtn) {
        outBtn.addEventListener('click', function () {
          if (sideShouldAutoFold()) setSideOpen(false);
        });
      }
      if (sideShouldAutoFold()) setSideOpen(false);
    })();
  }

  document.addEventListener('DOMContentLoaded', function () {
    bind();
    fillCurrencySelects();
    boot();
  });
})();
