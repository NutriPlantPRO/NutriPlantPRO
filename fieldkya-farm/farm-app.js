/**
 * FieldKYA Farm — gate (sesión NutriPlant) + UI núcleo.
 */
(function () {
  'use strict';

  var TITLES = {
    inicio: 'Inicio',
    actividades: 'Actividades',
    unidades: 'Lotes de producción',
    insumos: 'Mis insumos',
    produccion: 'Producción',
    inteligencia: 'Inteligencia',
    config: 'Configuración'
  };

  var STATUS_LABEL = {
    draft: 'Borrador',
    scheduled: 'Programada',
    in_progress: 'En proceso',
    completed: 'Completada',
    suspended: 'Suspendida',
    cancelled: 'Cancelada'
  };

  var state = {
    client: null,
    user: null,
    panel: 'inicio',
    units: [],
    categories: [],
    activities: [],
    supplies: [],
    harvests: [],
    sales: [],
    prefs: { preferred_currency: 'MXN' },
    filterUnit: '',
    filterMonth: '',
    agendaScope: 'today',
    actStatusFilter: '',
    actView: 'cards',
    calMonth: '',
    calSelectedDate: '',
    drawerActivityId: null,
    drawerLotId: null,
    tablesOk: true,
    draftCostLines: [],
    costsTableOk: true,
    prodTablesOk: true
  };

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

  function fillMonthFilterSelect() {
    var el = $('fkfFilterMonth');
    if (!el) return;
    var cur = el.value || state.filterMonth || monthValue();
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
    el.innerHTML = opts.join('');
    if (cur && Array.prototype.some.call(el.options, function (o) { return o.value === cur; })) {
      el.value = cur;
    } else {
      el.value = monthValue();
    }
    state.filterMonth = el.value;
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

  function fillCurrencySelects() {
    var list = (data() && data().CURRENCIES) || ['MXN', 'USD'];
    ['fkfUnitCurrency', 'fkfSupCur', 'fkfActCostCur', 'fkfPrefCurrency', 'fkfHarCur', 'fkfSaleCur'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var cur = el.value;
      el.innerHTML = list
        .map(function (c) {
          return '<option value="' + c + '">' + c + '</option>';
        })
        .join('');
      if (cur) el.value = cur;
      else el.value = state.prefs.preferred_currency || 'MXN';
    });
  }

  function isOverdue(a) {
    if (!a || a.status === 'completed' || a.status === 'cancelled' || a.status === 'suspended') return false;
    if (a.status !== 'scheduled' && a.status !== 'in_progress' && a.status !== 'draft') return false;
    return a.activity_date < todayISO();
  }

  function filteredActivities() {
    var list = state.activities.slice();
    if (state.filterUnit) {
      list = list.filter(function (a) {
        return a.unit_id === state.filterUnit;
      });
    }
    if (state.filterMonth) {
      list = list.filter(function (a) {
        return String(a.activity_date || '').slice(0, 7) === state.filterMonth;
      });
    }
    return list;
  }

  function unitTitle(id) {
    if (!id) return 'General';
    var u = state.units.find(function (x) {
      return x.id === id;
    });
    return u ? u.title : 'Lote';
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
    if (isOverdue(a)) return 'overdue';
    if (a.status === 'completed') return 'done';
    if (a.status === 'in_progress') return 'in_progress';
    return 'todo';
  }

  function trafficLabel(a) {
    if (isOverdue(a)) return 'Vencida';
    if (a.status === 'completed') return 'Realizada';
    if (a.status === 'in_progress') return 'En proceso';
    if (a.status === 'draft') return 'Borrador';
    return 'Por hacer';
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
    } else if (f) {
      list = list.filter(function (a) {
        return a.status === f;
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
    var title = $('fkfPanelTitle');
    if (title) title.textContent = TITLES[name] || name;
    document.querySelectorAll('[data-fkf-panel-view]').forEach(function (sec) {
      sec.classList.toggle('is-on', sec.getAttribute('data-fkf-panel-view') === name);
    });
    document.querySelectorAll('#fkfNav [data-fkf-panel]').forEach(function (btn) {
      btn.classList.toggle('is-on', btn.getAttribute('data-fkf-panel') === name);
    });
    if (name === 'actividades') renderActList();
    if (name === 'unidades') renderUnits();
    if (name === 'inteligencia') renderIntel();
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

  function intelMetrics() {
    var acts = filteredActivities();
    var hars = filterByUnitMonth(state.harvests, 'harvest_date');
    var sales = filterByUnitMonth(state.sales, 'sale_date');
    var costSum = 0;
    var byCat = {};
    var byStatus = {};
    acts.forEach(function (a) {
      var n = Number(a.cost_total);
      if (!isNaN(n) && n) {
        costSum += n;
        var ck = catName(a.category_id);
        byCat[ck] = (byCat[ck] || 0) + n;
      }
      var sk = STATUS_LABEL[a.status] || a.status;
      byStatus[sk] = (byStatus[sk] || 0) + 1;
    });
    var kg = 0;
    var byCrop = {};
    hars.forEach(function (h) {
      var n = Number(h.kg);
      if (!isNaN(n)) {
        kg += n;
        var crop = h.crop || 'Sin cultivo';
        byCrop[crop] = (byCrop[crop] || 0) + n;
      }
    });
    var income = 0;
    var collected = 0;
    sales.forEach(function (s) {
      var n = Number(s.net_income != null ? s.net_income : s.gross_income);
      if (!isNaN(n)) {
        income += n;
        if (s.collection_status === 'collected') collected += n;
      }
    });
    return {
      acts: acts,
      hars: hars,
      sales: sales,
      costSum: costSum,
      income: income,
      collected: collected,
      util: income - costSum,
      kg: kg,
      byCat: byCat,
      byStatus: byStatus,
      byCrop: byCrop
    };
  }

  function renderIntel() {
    var m = intelMetrics();
    var cur = state.prefs.preferred_currency || 'MXN';
    var fmt = function (n) {
      try {
        return n.toLocaleString('es-MX', { style: 'currency', currency: cur.length === 3 ? cur : 'MXN' });
      } catch (e) {
        return String(Math.round(n * 100) / 100);
      }
    };
    var kpis = $('fkfIntelKpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="fk-chip fk-chip--units"><span class="fk-chip__n">' +
        m.acts.length +
        '</span><span class="fk-chip__l">Actividades</span></div>' +
        '<div class="fk-chip fk-chip--done"><span class="fk-chip__n">' +
        m.kg.toLocaleString('es-MX', { maximumFractionDigits: 1 }) +
        '</span><span class="fk-chip__l">kg cosecha</span></div>' +
        '<div class="fk-chip fk-chip--todo"><span class="fk-chip__n">' +
        escapeHtml(fmt(m.costSum)) +
        '</span><span class="fk-chip__l">Costos</span></div>' +
        '<div class="fk-chip fk-chip--progress"><span class="fk-chip__n">' +
        escapeHtml(fmt(m.income)) +
        '</span><span class="fk-chip__l">Ingresos</span></div>' +
        '<div class="fk-chip fk-chip--overdue"><span class="fk-chip__n">' +
        escapeHtml(fmt(m.util)) +
        '</span><span class="fk-chip__l">Utilidad est.</span></div>';
    }

    var catEntries = Object.keys(m.byCat)
      .map(function (k) {
        return { k: k, v: m.byCat[k] };
      })
      .sort(function (a, b) {
        return b.v - a.v;
      });
    var statusEntries = Object.keys(m.byStatus)
      .map(function (k) {
        return { k: k, v: m.byStatus[k] };
      })
      .sort(function (a, b) {
        return b.v - a.v;
      });
    var moneyEntries = [
      { k: 'Costos', v: m.costSum },
      { k: 'Ingresos', v: m.income },
      { k: 'Cobrado', v: m.collected }
    ];
    var cropEntries = Object.keys(m.byCrop)
      .map(function (k) {
        return { k: k, v: m.byCrop[k] };
      })
      .sort(function (a, b) {
        return b.v - a.v;
      });

    renderBarBlock($('fkfIntelCostBars'), catEntries);
    renderBarBlock($('fkfIntelStatusBars'), statusEntries);
    renderBarBlock($('fkfIntelMoneyBars'), moneyEntries);
    renderBarBlock($('fkfIntelHarvestBars'), cropEntries);

    var tbody = document.querySelector('#fkfIntelTable tbody');
    if (tbody) {
      var rows = [
        ['Periodo filtro', state.filterMonth || 'Todos'],
        ['Unidad filtro', state.filterUnit ? unitTitle(state.filterUnit) : 'Todas'],
        ['Actividades', m.acts.length],
        ['Cosechas', m.hars.length],
        ['Ventas', m.sales.length],
        ['kg cosechados', m.kg],
        ['Costos actividades', fmt(m.costSum)],
        ['Ingresos netos', fmt(m.income)],
        ['Cobrado', fmt(m.collected)],
        ['Utilidad estimada', fmt(m.util)],
        [
          'Costo / kg (si hay cosecha)',
          m.kg > 0 ? fmt(m.costSum / m.kg) : '—'
        ],
        [
          'Relación beneficio/costo',
          m.costSum > 0 ? (m.income / m.costSum).toFixed(2) : '—'
        ]
      ];
      tbody.innerHTML = rows
        .map(function (r) {
          return '<tr><td>' + escapeHtml(String(r[0])) + '</td><td>' + escapeHtml(String(r[1])) + '</td></tr>';
        })
        .join('');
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
    var m = intelMetrics();
    var rows = [['seccion', 'campo', 'valor']];
    rows.push(['resumen', 'periodo', state.filterMonth || 'todos']);
    rows.push(['resumen', 'unidad', state.filterUnit ? unitTitle(state.filterUnit) : 'todas']);
    rows.push(['resumen', 'actividades', m.acts.length]);
    rows.push(['resumen', 'kg_cosecha', m.kg]);
    rows.push(['resumen', 'costos', m.costSum]);
    rows.push(['resumen', 'ingresos', m.income]);
    rows.push(['resumen', 'cobrado', m.collected]);
    rows.push(['resumen', 'utilidad_est', m.util]);
    m.acts.forEach(function (a) {
      rows.push([
        'actividad',
        a.activity_date,
        [a.title, STATUS_LABEL[a.status] || a.status, catName(a.category_id), a.cost_total, a.cost_currency].join(' | ')
      ]);
    });
    m.hars.forEach(function (h) {
      rows.push(['cosecha', h.harvest_date, [h.crop, h.kg, 'kg', unitTitle(h.unit_id)].join(' | ')]);
    });
    m.sales.forEach(function (s) {
      rows.push([
        'venta',
        s.sale_date,
        [s.buyer, s.quantity_kg, s.net_income != null ? s.net_income : s.gross_income, s.currency, s.collection_status].join(' | ')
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
      supply_id: ''
    };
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
    var curOpts = ((data() && data().CURRENCIES) || ['MXN', 'USD'])
      .map(function (c) {
        return '<option value="' + c + '">' + c + '</option>';
      })
      .join('');
    var supOpts =
      '<option value="">— Insumo —</option>' +
      state.supplies
        .map(function (s) {
          return '<option value="' + s.id + '">' + escapeHtml(s.name) + '</option>';
        })
        .join('');
    wrap.innerHTML = state.draftCostLines
      .map(function (l, i) {
        return (
          '<div class="fkf-cost-line" data-idx="' +
          i +
          '">' +
          '<div><label>Concepto</label><input data-fkf-cost="concept" value="' +
          escapeHtml(l.concept) +
          '" placeholder="Fungicida, jornal…"></div>' +
          '<div><label>Monto</label><input data-fkf-cost="amount" type="number" min="0" step="0.01" value="' +
          escapeHtml(l.amount) +
          '"></div>' +
          '<div><label>Moneda</label><select data-fkf-cost="currency">' +
          curOpts +
          '</select></div>' +
          '<div><label>Insumo</label><select data-fkf-cost="supply_id">' +
          supOpts +
          '</select></div>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-cost-del="' +
          i +
          '">Quitar</button>' +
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
      if (curSel) curSel.value = line.currency || 'MXN';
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
    body.innerHTML =
      '<p class="fk-drawer__cat">' +
      escapeHtml(catName(a.category_id)) +
      '</p>' +
      '<p><span class="fk-badge fk-badge--' +
      tClass +
      '">' +
      escapeHtml(trafficLabel(a)) +
      '</span></p>' +
      '<p><strong>Lote:</strong> ' +
      escapeHtml(unitTitle(a.unit_id)) +
      '</p>' +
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
      '<p class="fk-drawer__notes">' +
      escapeHtml(a.description || 'Sin descripción') +
      '</p>';
    if (actions) {
      actions.innerHTML =
        '<div class="fk-drawer__actions-grid">' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-edit-act="' +
        escapeHtml(a.id) +
        '">Editar</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-del-act="' +
        escapeHtml(a.id) +
        '">Eliminar</button>' +
        (done
          ? '<span class="fk-drawer__btn-spacer" aria-hidden="true"></span>'
          : '<button type="button" class="fk-btn fk-btn--cta fk-drawer__btn fk-drawer__btn--primary" data-fkf-done-act="' +
            escapeHtml(a.id) +
            '">Completar</button>') +
        '</div>';
    }
    drawer.hidden = false;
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
    if (title) title.textContent = u.title || 'Lote';
    var acts = sortByDateAsc(
      (state.activities || []).filter(function (a) {
        return a.unit_id === id && a.status !== 'cancelled';
      })
    );
    var upcoming = acts.filter(function (a) {
      return a.status !== 'completed';
    }).slice(0, 6);
    body.innerHTML =
      '<p class="fk-drawer__cat">Lote de producción</p>' +
      '<p><strong>Cultivo:</strong> ' +
      escapeHtml(u.crop || '—') +
      '</p>' +
      '<p><strong>Superficie:</strong> ' +
      (u.area_ha != null ? escapeHtml(String(u.area_ha)) + ' ha' : '—') +
      '</p>' +
      '<p><strong>Moneda:</strong> ' +
      escapeHtml(u.base_currency || '—') +
      '</p>' +
      (u.notes
        ? '<p class="fk-drawer__notes">' + escapeHtml(u.notes) + '</p>'
        : '') +
      '<p style="margin-top:14px;font-weight:800;color:#0a205f;">Actividades programadas</p>' +
      (upcoming.length
        ? '<div class="fk-home-list">' +
          upcoming
            .map(function (a) {
              return actRowHtml(a, { showLot: false });
            })
            .join('') +
          '</div>'
        : '<p class="fk-muted">Sin actividades pendientes en este lote.</p>');
    if (actions) {
      actions.innerHTML =
        '<div class="fk-drawer__actions-grid">' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-new-act-lot="' +
        escapeHtml(u.id) +
        '">+ Actividad</button>' +
        '<button type="button" class="fk-btn fk-btn--ghost fk-drawer__btn" data-fkf-del-unit="' +
        escapeHtml(u.id) +
        '">Eliminar lote</button>' +
        '</div>';
    }
    drawer.hidden = false;
  }

  function actRowHtml(a, opts) {
    opts = opts || {};
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    var when = formatActDate(a.activity_date) + (time ? ' · ' + time : '');
    var tClass = trafficClass(a);
    return (
      '<article class="fk-home-row">' +
      '<button type="button" class="fk-home-row__hit" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '">' +
      '<span class="fk-home-row__time">' +
      escapeHtml(when) +
      '</span>' +
      '<span class="fk-home-row__main">' +
      '<strong>' +
      escapeHtml(opts.showLot === false ? a.title || 'Actividad' : unitTitle(a.unit_id)) +
      '</strong>' +
      '<span>' +
      escapeHtml(
        opts.showLot === false
          ? catName(a.category_id) + ' · ' + trafficLabel(a)
          : (a.title || catName(a.category_id)) + ' · ' + trafficLabel(a)
      ) +
      '</span>' +
      '</span>' +
      '<span class="fk-badge fk-badge--' +
      tClass +
      '">' +
      escapeHtml(trafficLabel(a)) +
      '</span>' +
      '</button></article>'
    );
  }

  function actCardHtml(a) {
    var cat = catMeta(a.category_id);
    var color = (cat && cat.color_hex) || '#64748b';
    var tClass = trafficClass(a);
    var time = a.activity_time ? String(a.activity_time).slice(0, 5) : '';
    return (
      '<article class="fk-smart-card fk-smart-card--' +
      tClass +
      '" style="--fk-cat:' +
      escapeHtml(color) +
      '">' +
      '<button type="button" class="fk-smart-card__main" data-fkf-drawer="' +
      escapeHtml(a.id) +
      '">' +
      '<div class="fk-smart-card__top">' +
      '<span class="fk-smart-card__cat">' +
      escapeHtml(cat ? cat.name : 'Actividad') +
      '</span>' +
      '<span class="fk-badge fk-badge--traffic fk-badge--' +
      tClass +
      '">' +
      escapeHtml(trafficLabel(a)) +
      '</span>' +
      '</div>' +
      '<div class="fk-smart-card__client">' +
      escapeHtml(unitTitle(a.unit_id)) +
      '</div>' +
      '<div class="fk-smart-card__title">' +
      escapeHtml(a.title || 'Actividad') +
      '</div>' +
      '<div class="fk-smart-card__meta">' +
      '<span class="fk-smart-card__meta-item">' +
      escapeHtml(formatActDate(a.activity_date)) +
      '</span>' +
      (time ? '<span class="fk-smart-card__meta-item">' + escapeHtml(time) + '</span>' : '') +
      (a.cost_total != null
        ? '<span class="fk-smart-card__meta-item">' +
          escapeHtml(String(a.cost_total)) +
          ' ' +
          escapeHtml(a.cost_currency || '') +
          '</span>'
        : '') +
      '</div>' +
      '</button>' +
      '<div class="fk-smart-card__foot">' +
      '<div class="fk-smart-card__actions">' +
      (a.status !== 'completed'
        ? '<button type="button" class="fk-card-action fk-card-action--done" data-fkf-done-act="' +
          escapeHtml(a.id) +
          '">Hecha</button>'
        : '') +
      '<button type="button" class="fk-card-action" data-fkf-edit-act="' +
      escapeHtml(a.id) +
      '">Editar</button>' +
      '</div></div></article>'
    );
  }

  async function openActModal(act) {
    var modal = $('fkfActModal');
    if (!modal) return;
    $('fkfActId').value = act && act.id ? act.id : '';
    $('fkfActModalTitle').textContent = act && act.id ? 'Editar actividad' : 'Nueva actividad';
    $('fkfActTitle').value = (act && act.title) || '';
    $('fkfActDate').value = (act && act.activity_date) || todayISO();
    $('fkfActTime').value = act && act.activity_time ? String(act.activity_time).slice(0, 5) : '';
    $('fkfActDesc').value = (act && act.description) || '';
    $('fkfActStatus').value = (act && act.status) || 'scheduled';
    $('fkfActCost').value = act && act.cost_total != null ? act.cost_total : '';
    fillUnitSelects();
    fillCatSelect();
    fillCurrencySelects();
    $('fkfActUnit').value = (act && act.unit_id) || '';
    $('fkfActCat').value = (act && act.category_id) || ($('fkfActCat').options[0] && $('fkfActCat').options[0].value) || '';
    $('fkfActCostCur').value = (act && act.cost_currency) || state.prefs.preferred_currency || 'MXN';
    state.draftCostLines = [];
    if (act && act.id && data().listActivityCosts) {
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
            supply_id: c.supply_id || ''
          };
        });
      }
    }
    renderCostLines();
    if (typeof modal.showModal === 'function') modal.showModal();
  }

  function closeActModal() {
    var modal = $('fkfActModal');
    if (modal && modal.open) modal.close();
  }

  function fillUnitSelects() {
    var opts =
      '<option value="">Sin lote / general</option>' +
      state.units
        .map(function (u) {
          return '<option value="' + u.id + '">' + escapeHtml(u.title) + '</option>';
        })
        .join('');
    var act = $('fkfActUnit');
    if (act) act.innerHTML = opts;
    var har = $('fkfHarUnit');
    if (har) har.innerHTML = opts;
    var sale = $('fkfSaleUnit');
    if (sale) sale.innerHTML = opts;
    var filter = $('fkfFilterUnit');
    if (filter) {
      var cur = filter.value;
      filter.innerHTML =
        '<option value="">Todos los lotes</option>' +
        state.units
          .map(function (u) {
            return '<option value="' + u.id + '">' + escapeHtml(u.title) + '</option>';
          })
          .join('');
      filter.value = cur || state.filterUnit || '';
    }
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

  function renderHome() {
    var name = (state.user && (state.user.user_metadata && state.user.user_metadata.full_name)) || '';
    var greetEl = $('fkfHomeGreet');
    if (greetEl) {
      greetEl.textContent = greet() + (name ? ', ' + name : '');
    }
    var dateEl = $('fkfHomeDate');
    if (dateEl) dateEl.textContent = formatDateLong();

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

    renderAgenda(list);
    renderCosts(list);
    renderCats(list);
    renderProdSummary(list);
  }

  function setText(id, v) {
    var el = $(id);
    if (el) el.textContent = v;
  }

  function renderAgenda(list) {
    var el = $('fkfHomeAgenda');
    if (!el) return;
    var scope = state.agendaScope;
    var today = todayISO();
    var weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    var weekEndIso = weekEnd.toISOString().slice(0, 10);
    var items = list.filter(function (a) {
      if (a.status === 'completed' || a.status === 'cancelled') return false;
      if (scope === 'today') return a.activity_date === today;
      if (scope === 'week') return a.activity_date >= today && a.activity_date <= weekEndIso;
      if (scope === 'month') return String(a.activity_date).slice(0, 7) === (state.filterMonth || monthValue());
      return true;
    });
    items = sortByDateAsc(items);
    if (!items.length) {
      el.innerHTML = '<p class="fk-muted">Nada pendiente en este periodo.</p>';
      return;
    }
    el.innerHTML = items
      .slice(0, 12)
      .map(function (a) {
        return actRowHtml(a);
      })
      .join('');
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
    var counts = {};
    list.forEach(function (a) {
      var id = a.category_id || '_none';
      counts[id] = (counts[id] || 0) + 1;
    });
    var tiles = state.categories.map(function (c) {
      var n = counts[c.id] || 0;
      return (
        '<div class="fkf-cat-tile" style="border-left:4px solid ' +
        escapeHtml(c.color_hex || '#64748b') +
        '"><span class="fkf-cat-tile__n">' +
        n +
        '</span><span class="fkf-cat-tile__l">' +
        escapeHtml(c.name) +
        '</span></div>'
      );
    });
    el.innerHTML = tiles.join('') || '<p class="fk-muted">Sin categorías (corre el SQL Paso 1).</p>';
  }

  function filterByUnitMonth(rows, dateField) {
    var list = rows.slice();
    if (state.filterUnit) {
      list = list.filter(function (r) {
        return r.unit_id === state.filterUnit;
      });
    }
    if (state.filterMonth) {
      list = list.filter(function (r) {
        return String(r[dateField] || '').slice(0, 7) === state.filterMonth;
      });
    }
    return list;
  }

  function renderProdSummary(list) {
    var el = $('fkfProdSummary');
    if (!el) return;
    if (!state.prodTablesOk) {
      el.textContent = 'Corre el SQL Paso 3 para cosechas y ventas.';
      return;
    }
    var costSum = 0;
    (list || []).forEach(function (a) {
      var n = Number(a.cost_total);
      if (!isNaN(n)) costSum += n;
    });
    var har = filterByUnitMonth(state.harvests, 'harvest_date');
    var sales = filterByUnitMonth(state.sales, 'sale_date');
    var kg = 0;
    har.forEach(function (h) {
      var n = Number(h.kg);
      if (!isNaN(n)) kg += n;
    });
    var income = 0;
    var collected = 0;
    sales.forEach(function (s) {
      var n = Number(s.net_income != null ? s.net_income : s.gross_income);
      if (!isNaN(n)) {
        income += n;
        if (s.collection_status === 'collected') collected += n;
      }
    });
    var util = income - costSum;
    var cur = state.prefs.preferred_currency || 'MXN';
    var fmt = function (n) {
      try {
        return n.toLocaleString('es-MX', { style: 'currency', currency: cur.length === 3 ? cur : 'MXN' });
      } catch (e) {
        return String(n);
      }
    };
    el.innerHTML =
      'Cosechado: <strong>' +
      kg.toLocaleString('es-MX', { maximumFractionDigits: 2 }) +
      ' kg</strong> · ' +
      'Costos actividades: <strong>' +
      fmt(costSum) +
      '</strong> · ' +
      'Ingresos ventas: <strong>' +
      fmt(income) +
      '</strong> · ' +
      'Cobrado: <strong>' +
      fmt(collected) +
      '</strong> · ' +
      'Utilidad est. (ingresos − costos act.): <strong>' +
      fmt(util) +
      '</strong>' +
      (har.length || sales.length ? '' : ' · Aún sin cosechas/ventas en el filtro.');
  }

  function renderHarvests() {
    var el = $('fkfHarList');
    if (!el) return;
    if (!state.prodTablesOk) {
      el.innerHTML = '<p class="fkf-placeholder">Corre <code>supabase-fieldkya-farm-paso3-cosechas-ventas.sql</code>.</p>';
      return;
    }
    var list = filterByUnitMonth(state.harvests, 'harvest_date');
    if (!list.length) {
      el.innerHTML = '<p class="fk-muted">Sin cosechas en el filtro.</p>';
      return;
    }
    el.innerHTML = list
      .map(function (h) {
        var yieldStr = '';
        if (h.kg != null && h.area_ha && Number(h.area_ha) > 0) {
          yieldStr = ' · ' + (Number(h.kg) / Number(h.area_ha)).toFixed(1) + ' kg/ha';
        }
        return (
          '<div class="fkf-item">' +
          '<p class="fkf-item__title">' +
          escapeHtml(h.harvest_date) +
          (h.crop ? ' · ' + escapeHtml(h.crop) : '') +
          '</p>' +
          '<p class="fkf-item__meta">' +
          escapeHtml(unitTitle(h.unit_id)) +
          (h.kg != null ? ' · ' + h.kg + ' kg' : '') +
          yieldStr +
          (h.cut_number != null ? ' · corte ' + h.cut_number : '') +
          (h.quality ? ' · ' + escapeHtml(h.quality) : '') +
          '</p>' +
          '<div class="fkf-item__actions">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-har="' +
          h.id +
          '">Eliminar</button></div></div>'
        );
      })
      .join('');
  }

  var SALE_STATUS = {
    pending: 'Pendiente',
    partial: 'Parcial',
    collected: 'Cobrada',
    cancelled: 'Cancelada'
  };

  function renderSales() {
    var el = $('fkfSaleList');
    if (!el) return;
    if (!state.prodTablesOk) {
      el.innerHTML = '<p class="fkf-placeholder">Corre el SQL Paso 3.</p>';
      return;
    }
    var list = filterByUnitMonth(state.sales, 'sale_date');
    if (!list.length) {
      el.innerHTML = '<p class="fk-muted">Sin ventas en el filtro.</p>';
      return;
    }
    el.innerHTML = list
      .map(function (s) {
        var net = s.net_income != null ? s.net_income : s.gross_income;
        return (
          '<div class="fkf-item">' +
          '<p class="fkf-item__title">' +
          escapeHtml(s.sale_date) +
          (s.buyer ? ' · ' + escapeHtml(s.buyer) : '') +
          '</p>' +
          '<p class="fkf-item__meta">' +
          escapeHtml(unitTitle(s.unit_id)) +
          (s.quantity_kg != null ? ' · ' + s.quantity_kg + ' kg' : '') +
          (net != null ? ' · ' + net + ' ' + escapeHtml(s.currency || '') : '') +
          ' · ' +
          escapeHtml(SALE_STATUS[s.collection_status] || s.collection_status) +
          '</p>' +
          '<div class="fkf-item__actions">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-sale="' +
          s.id +
          '">Eliminar</button></div></div>'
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
    var list = panelActivities();
    if (state.actView === 'cal') {
      renderActCalendar(list);
      return;
    }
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

  function renderActCalendar(list) {
    ensureCalState();
    var label = $('fkfCalMonthLabel');
    if (label) label.textContent = monthLabel(state.calMonth);
    var grid = $('fkfCalGrid');
    if (grid) {
      var parts = String(state.calMonth).split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]) - 1;
      var first = new Date(y, m, 1);
      var startPad = (first.getDay() + 6) % 7;
      var daysInMonth = new Date(y, m + 1, 0).getDate();
      var byDay = {};
      list.forEach(function (a) {
        var key = String(a.activity_date || '').slice(0, 10);
        if (!key || key.slice(0, 7) !== state.calMonth) return;
        if (!byDay[key]) byDay[key] = { todo: 0, in_progress: 0, done: 0, overdue: 0 };
        byDay[key][trafficClass(a)] += 1;
      });
      var html = '';
      var i;
      for (i = 0; i < startPad; i += 1) html += '<div class="fk-cal__cell is-empty"></div>';
      for (i = 1; i <= daysInMonth; i += 1) {
        var iso =
          y +
          '-' +
          String(m + 1).padStart(2, '0') +
          '-' +
          String(i).padStart(2, '0');
        var counts = byDay[iso];
        var isToday = iso === todayISO();
        var isSel = iso === state.calSelectedDate;
        html +=
          '<button type="button" class="fk-cal__cell' +
          (isToday ? ' is-today' : '') +
          (isSel ? ' is-selected' : '') +
          '" data-fkf-cal-day="' +
          iso +
          '"><span class="fk-cal__num">' +
          i +
          '</span>';
        if (counts) {
          html += '<span class="fk-cal__dots">';
          ['todo', 'in_progress', 'done', 'overdue'].forEach(function (k) {
            if (counts[k]) html += '<span class="fk-cal__dot fk-cal__dot--' + k + '"></span>';
          });
          html += '</span>';
        }
        html += '</button>';
      }
      grid.innerHTML = html;
    }

    var dayTitle = $('fkfCalDayTitle');
    if (dayTitle) dayTitle.textContent = 'Actividades · ' + formatActDate(state.calSelectedDate);
    var dayList = $('fkfCalDayList');
    var dayActs = sortByDateAsc(
      list.filter(function (a) {
        return String(a.activity_date || '').slice(0, 10) === state.calSelectedDate;
      })
    );
    if (dayList) {
      dayList.innerHTML = dayActs.length
        ? dayActs.map(function (a) {
            return actRowHtml(a);
          }).join('')
        : '<p class="fk-muted">Sin actividades este día.</p>';
    }

    var fromDay = state.calSelectedDate || todayISO();
    var period = sortByDateAsc(
      list.filter(function (a) {
        var key = String(a.activity_date || '').slice(0, 10);
        return key && key.slice(0, 7) === state.calMonth && key >= fromDay;
      })
    );
    var periodTitle = $('fkfCalPeriodTitle');
    if (periodTitle) {
      periodTitle.textContent =
        period.length
          ? 'Programadas · ' + period.length + (period.length === 1 ? ' actividad' : ' actividades')
          : 'Programadas del mes';
    }
    var periodList = $('fkfCalPeriodList');
    if (periodList) {
      periodList.innerHTML = period.length
        ? period.map(function (a) {
            return actRowHtml(a);
          }).join('')
        : '<p class="fk-muted">No hay actividades programadas desde el día seleccionado.</p>';
    }
  }

  function renderUnits() {
    var el = $('fkfUnitList');
    if (!el) return;
    if (!state.units.length) {
      el.innerHTML = '<p class="fk-muted">Aún no hay lotes. Toca «+ Nuevo lote» para crear el primero.</p>';
      return;
    }
    el.innerHTML = state.units
      .map(function (u) {
        var n = (state.activities || []).filter(function (a) {
          return a.unit_id === u.id && a.status !== 'completed' && a.status !== 'cancelled';
        }).length;
        return (
          '<article class="fkf-lot-card">' +
          '<button type="button" class="fkf-lot-card__main" data-fkf-lot="' +
          escapeHtml(u.id) +
          '">' +
          '<p class="fkf-lot-card__title">' +
          escapeHtml(u.title) +
          '</p>' +
          '<p class="fkf-lot-card__crop">' +
          escapeHtml(u.crop || 'Sin cultivo') +
          '</p>' +
          '<div class="fkf-lot-card__meta">' +
          (u.area_ha != null ? '<span>' + escapeHtml(String(u.area_ha)) + ' ha</span>' : '') +
          '<span>' +
          escapeHtml(u.base_currency || '—') +
          '</span>' +
          '</div>' +
          '</button>' +
          '<div class="fkf-lot-card__foot">' +
          '<span class="fkf-lot-card__count">' +
          n +
          (n === 1 ? ' pendiente' : ' pendientes') +
          '</span>' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-unit="' +
          escapeHtml(u.id) +
          '">Eliminar</button>' +
          '</div></article>'
        );
      })
      .join('');
  }

  function renderSupplies() {
    var el = $('fkfSupList');
    if (!el) return;
    if (!state.supplies.length) {
      el.innerHTML = '<p class="fk-muted">Catálogo vacío. Agrega fertilizantes, agroquímicos, etc.</p>';
      return;
    }
    el.innerHTML = state.supplies
      .map(function (s) {
        return (
          '<div class="fkf-item">' +
          '<p class="fkf-item__title">' +
          escapeHtml(s.name) +
          '</p>' +
          '<p class="fkf-item__meta">' +
          (s.brand ? escapeHtml(s.brand) + ' · ' : '') +
          (s.presentation ? escapeHtml(s.presentation) + ' · ' : '') +
          (s.price != null ? s.price + ' ' + escapeHtml(s.price_currency || '') : '') +
          '</p>' +
          '<div class="fkf-item__actions">' +
          '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-del-sup="' +
          s.id +
          '">Eliminar</button>' +
          '</div></div>'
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
    var acts = await d.listActivities(uid);
    var sups = await d.listSupplies(uid);
    var prefs = await d.getPrefs(uid);
    var hars = d.listHarvests ? await d.listHarvests(uid) : { ok: true, data: [] };
    var sales = d.listSales ? await d.listSales(uid) : { ok: true, data: [] };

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
    state.activities = acts.data || [];
    state.supplies = sups.data || [];
    state.harvests = hars.data || [];
    state.sales = sales.data || [];
    if (prefs.data && prefs.data.preferred_currency) {
      state.prefs.preferred_currency = prefs.data.preferred_currency;
    }

    fillCurrencySelects();
    fillUnitSelects();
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
    if (state.panel === 'inteligencia') renderIntel();
  }

  async function enterApp(sessionUser) {
    state.user = sessionUser;
    state.client = data() && data().client();
    showGate(false);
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
        setMsg('fkfLoginMsg', 'Sesión cerrada. También cierra sesión en NutriPlant si compartes el navegador.');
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
        document.querySelectorAll('[data-fkf-agenda]').forEach(function (b) {
          b.classList.toggle('is-on', b === btn);
        });
        renderAgenda(filteredActivities());
      });
    });

    $('fkfFilterUnit') &&
      $('fkfFilterUnit').addEventListener('change', function () {
        state.filterUnit = $('fkfFilterUnit').value;
        renderHome();
        renderActList();
        renderHarvests();
        renderSales();
        if (state.panel === 'inteligencia') renderIntel();
      });

    $('fkfFilterMonth') &&
      $('fkfFilterMonth').addEventListener('change', function () {
        state.filterMonth = $('fkfFilterMonth').value;
        renderHome();
        renderActList();
        renderHarvests();
        renderSales();
        if (state.panel === 'inteligencia') renderIntel();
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

    function showUnitForm(on) {
      var card = $('fkfUnitFormCard');
      if (card) card.hidden = !on;
      if (on) {
        fillCurrencySelects();
        var title = $('fkfUnitTitle');
        if (title) title.focus();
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
      openActModal(null);
    }
    $('fkfNewAct') && $('fkfNewAct').addEventListener('click', openNew);
    $('fkfActCancel') &&
      $('fkfActCancel').addEventListener('click', function () {
        closeActModal();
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

    var costWrap = $('fkfCostLines');
    if (costWrap) {
      costWrap.addEventListener('input', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var field = t.getAttribute('data-fkf-cost');
        if (!field) return;
        var row = t.closest('.fkf-cost-line');
        if (!row) return;
        var i = Number(row.getAttribute('data-idx'));
        if (!state.draftCostLines[i]) return;
        state.draftCostLines[i][field] = t.value;
        if (field === 'amount' || field === 'concept' || field === 'currency') syncCostTotalFromLines();
      });
      costWrap.addEventListener('change', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var field = t.getAttribute('data-fkf-cost');
        if (!field) return;
        var row = t.closest('.fkf-cost-line');
        if (!row) return;
        var i = Number(row.getAttribute('data-idx'));
        if (!state.draftCostLines[i]) return;
        state.draftCostLines[i][field] = t.value;
        if (field === 'currency') syncCostTotalFromLines();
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
        var costRaw = $('fkfActCost').value;
        var row = {
          user_id: state.user.id,
          title: $('fkfActTitle').value.trim(),
          activity_date: $('fkfActDate').value,
          activity_time: $('fkfActTime').value || null,
          unit_id: $('fkfActUnit').value || null,
          category_id: $('fkfActCat').value || null,
          status: $('fkfActStatus').value || 'scheduled',
          description: $('fkfActDesc').value || '',
          cost_total: costRaw === '' ? null : Number(costRaw),
          cost_currency: $('fkfActCostCur').value || state.prefs.preferred_currency || 'MXN'
        };
        if (id) {
          delete row.user_id;
        }
        var res = await data().upsertActivity(row, id);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó', true);
          return;
        }
        var actId = (res.data && res.data.id) || id;
        if (actId && state.costsTableOk && data().replaceActivityCosts) {
          var lines = (state.draftCostLines || []).map(function (l) {
            return {
              concept: l.concept,
              amount: l.amount,
              currency: l.currency || row.cost_currency,
              supply_id: l.supply_id || null
            };
          });
          var crep = await data().replaceActivityCosts(actId, state.user.id, lines);
          if (!crep.ok && crep.error && /relation|does not exist|schema cache/i.test(crep.error)) {
            state.costsTableOk = false;
          } else if (!crep.ok) {
            setMsg('fkfAppMsg', 'Actividad ok; costos: ' + (crep.error || 'error'), true);
            await reloadAll();
            return;
          }
        }
        closeActModal();
        await reloadAll();
        setMsg('fkfAppMsg', 'Actividad guardada.');
      });

    $('fkfUnitForm') &&
      $('fkfUnitForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var area = $('fkfUnitArea').value;
        var res = await data().createUnit({
          user_id: state.user.id,
          title: $('fkfUnitTitle').value.trim(),
          crop: $('fkfUnitCrop').value.trim(),
          area_ha: area === '' ? null : Number(area),
          base_currency: $('fkfUnitCurrency').value || 'MXN',
          notes: $('fkfUnitNotes').value || ''
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó el lote', true);
          return;
        }
        $('fkfUnitForm').reset();
        fillCurrencySelects();
        var unitCard = $('fkfUnitFormCard');
        if (unitCard) unitCard.hidden = true;
        await reloadAll();
        setMsg('fkfAppMsg', 'Lote guardado.');
      });

    $('fkfSupplyForm') &&
      $('fkfSupplyForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var price = $('fkfSupPrice').value;
        var res = await data().createSupply({
          user_id: state.user.id,
          name: $('fkfSupName').value.trim(),
          brand: $('fkfSupBrand').value.trim(),
          presentation: $('fkfSupPres').value.trim(),
          price: price === '' ? null : Number(price),
          price_currency: $('fkfSupCur').value || 'MXN'
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó el insumo', true);
          return;
        }
        $('fkfSupplyForm').reset();
        fillCurrencySelects();
        await reloadAll();
        setMsg('fkfAppMsg', 'Insumo guardado.');
      });

    $('fkfPrefsForm') &&
      $('fkfPrefsForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!state.user) return;
        var cur = $('fkfPrefCurrency').value || 'MXN';
        var res = await data().upsertPrefs(state.user.id, cur);
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó', true);
          return;
        }
        state.prefs.preferred_currency = cur;
        setMsg('fkfAppMsg', 'Preferencias guardadas.');
        renderHome();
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
        var area = $('fkfHarArea').value;
        var cut = $('fkfHarCut').value;
        var cost = $('fkfHarCost').value;
        var res = await data().createHarvest({
          user_id: state.user.id,
          harvest_date: $('fkfHarDate').value,
          unit_id: $('fkfHarUnit').value || null,
          crop: $('fkfHarCrop').value.trim(),
          kg: kg === '' ? null : Number(kg),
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
        await reloadAll();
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
        var kg = Number($('fkfSaleKg').value || 0);
        var price = Number($('fkfSalePrice').value || 0);
        var disc = Number($('fkfSaleDisc').value || 0);
        var gross = kg && price ? kg * price : null;
        var net = gross != null ? Math.max(0, gross - (isNaN(disc) ? 0 : disc)) : null;
        var res = await data().createSale({
          user_id: state.user.id,
          sale_date: $('fkfSaleDate').value,
          unit_id: $('fkfSaleUnit').value || null,
          crop: $('fkfSaleCrop').value.trim(),
          buyer: $('fkfSaleBuyer').value.trim(),
          quantity_kg: $('fkfSaleKg').value === '' ? null : kg,
          unit_price: $('fkfSalePrice').value === '' ? null : price,
          currency: $('fkfSaleCur').value || 'MXN',
          discounts: isNaN(disc) ? 0 : disc,
          gross_income: gross,
          net_income: net,
          collection_status: $('fkfSaleStatus').value || 'pending',
          notes: $('fkfSaleNotes').value || ''
        });
        if (!res.ok) {
          setMsg('fkfAppMsg', res.error || 'No se guardó la venta', true);
          return;
        }
        $('fkfSaleForm').reset();
        $('fkfSaleDate').value = todayISO();
        $('fkfSaleDisc').value = '0';
        fillCurrencySelects();
        fillUnitSelects();
        await reloadAll();
        setMsg('fkfAppMsg', 'Venta guardada.');
      });

    document.addEventListener('click', async function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      if (t.closest('[data-fkf-drawer-close]')) {
        closeActDrawer();
        return;
      }

      var calDay = t.closest('[data-fkf-cal-day]');
      if (calDay) {
        state.calSelectedDate = calDay.getAttribute('data-fkf-cal-day');
        renderActList();
        return;
      }

      var lotHit = t.closest('[data-fkf-lot]');
      if (lotHit && !t.closest('[data-fkf-del-unit]')) {
        openLotDrawer(lotHit.getAttribute('data-fkf-lot'));
        return;
      }

      var newActLot = t.closest('[data-fkf-new-act-lot]');
      if (newActLot) {
        var lotId = newActLot.getAttribute('data-fkf-new-act-lot');
        closeActDrawer();
        openActModal({ unit_id: lotId, activity_date: todayISO() });
        return;
      }

      var drawerHit = t.closest('[data-fkf-drawer]');
      if (drawerHit && !t.closest('[data-fkf-edit-act],[data-fkf-done-act],[data-fkf-del-act]')) {
        openActDrawer(drawerHit.getAttribute('data-fkf-drawer'));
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
      var doneBtn = t.closest('[data-fkf-done-act]');
      if (doneBtn) {
        var doneId = doneBtn.getAttribute('data-fkf-done-act');
        closeActDrawer();
        await data().upsertActivity({ status: 'completed' }, doneId);
        await reloadAll();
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
        if (delUnit && confirm('¿Eliminar este lote?')) {
          await data().softDeleteUnit(delUnit);
          await reloadAll();
        }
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
        if (delSale && confirm('¿Eliminar esta venta?')) {
          await data().softDeleteSale(delSale);
          await reloadAll();
        }
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeActDrawer();
    });

    function narrowSide() {
      return window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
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
      var scrim = $('fkfSideScrim');
      if (!side) return;
      function toggleSide(e) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (!narrowSide()) return;
        setSideOpen(!side.classList.contains('is-open'));
      }
      /* Riel cerrado → toque en el lateral despliega (sin flechita) */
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
      document.querySelectorAll('#fkfNav [data-fkf-panel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (narrowSide() && side.classList.contains('is-open')) setSideOpen(false);
        });
      });
      var outBtn = $('fkfLogoutBtn');
      if (outBtn) {
        outBtn.addEventListener('click', function () {
          if (narrowSide()) setSideOpen(false);
        });
      }
    })();
  }

  document.addEventListener('DOMContentLoaded', function () {
    bind();
    fillCurrencySelects();
    boot();
  });
})();
