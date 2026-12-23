/**
 * NutriPlant PRO — Análisis: Clima → Riesgo térmico
 * Pestaña interna: temperatura de suelo, helada, calor/radiación.
 * No modifica VPD / Lluvia / ISH.
 */
(function (w) {
  'use strict';

  var SOIL_REF_LO = 18;
  var SOIL_REF_HI = 28;
  var FROST_THRESHOLD = 0;
  var DEPTHS = [
    { key: 'soil0', cm: 0, label: '0 cm', color: '#ea580c', enabled: true },
    { key: 'soil6', cm: 6, label: '6 cm', color: '#2563eb', enabled: true },
    { key: 'soil18', cm: 18, label: '18 cm', color: '#7c3aed', enabled: true },
    { key: 'soil54', cm: 54, label: '54 cm', color: '#166534', enabled: true }
  ];
  var OPEN_METEO_FORECAST_PAST_DAYS = 92;
  /** ~32 px/h ≈ 768 px/día: un día se lee casi completo; scroll interno izquierda/derecha. */
  var HOURLY_CURVE_PX_PER_HOUR = 32;
  var HOURLY_CURVE_MIN_PX_PER_DAY = 720;
  var HOURLY_CHART_HEIGHT = 280;
  var chartInstances = [];
  /** Caché de sesión + espejo de lo guardado en climateAnalysis.thermalRisk.lastResult. */
  var sessionLastResult = null;
  var sessionProjectId = null;

  function currentProjectId() {
    try {
      if (typeof w.np_getCurrentProjectId === 'function') return String(w.np_getCurrentProjectId() || '');
    } catch (e) {}
    try {
      return String(localStorage.getItem('nutriplant-current-project') || '');
    } catch (e2) {}
    return '';
  }

  function syncSessionToProject() {
    var pid = currentProjectId();
    if (sessionProjectId && pid && sessionProjectId !== pid) {
      sessionLastResult = null;
    }
    sessionProjectId = pid || sessionProjectId;
  }

  function thermalSeriesStorageKey(pid) {
    var id = pid || currentProjectId();
    if (!id) return '';
    var uid = '';
    try {
      uid = String(localStorage.getItem('nutriplant_user_id') || '');
    } catch (e) {}
    return 'np_thermal_series_v1_' + (uid || 'local') + '_' + id;
  }

  /**
   * Serie horaria aparte del JSON del proyecto: no se pierde al recargar ni al
   * sincronizar clima “ligero” a la nube (anti-cuota / anti-degradación).
   */
  function saveThermalSeriesLocal(result, pid) {
    var key = thermalSeriesStorageKey(pid);
    if (!key || !result || !result.hourlyRows || !result.hourlyRows.length) return false;
    try {
      localStorage.setItem(key, JSON.stringify(result));
      return true;
    } catch (e) {
      console.warn('saveThermalSeriesLocal', e);
      try {
        // Reintento sin periodRows (se puede recalcular).
        var slim = {
          meta: result.meta || null,
          stats: result.stats || null,
          depthEnabled: result.depthEnabled || allDepthsEnabled(),
          hourlyRows: result.hourlyRows,
          periodRows: null
        };
        localStorage.setItem(key, JSON.stringify(slim));
        return true;
      } catch (e2) {
        console.warn('saveThermalSeriesLocal retry', e2);
        return false;
      }
    }
  }

  function loadThermalSeriesLocal(pid) {
    var key = thermalSeriesStorageKey(pid);
    if (!key) return null;
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.hourlyRows && parsed.hourlyRows.length) return parsed;
    } catch (e) {
      console.warn('loadThermalSeriesLocal', e);
    }
    return null;
  }

  function slimThermalLastResultForProject(full) {
    if (!full) return null;
    return {
      meta: full.meta || null,
      stats: full.stats || null,
      periodRows: full.periodRows || null,
      depthEnabled: full.depthEnabled || allDepthsEnabled(),
      hourlyRows: null,
      seriesStoredLocally: true
    };
  }

  function countUniqueDates(rows) {
    var map = {};
    (rows || []).forEach(function (r) {
      if (r && r.date) map[r.date] = true;
    });
    return Object.keys(map).length;
  }

  function hourlyScrollWidth(rows, granularity) {
    var n = (rows || []).length;
    if (!n) return 640;
    if (granularity !== 'hourly') {
      return Math.max(640, Math.min(1200, n * 8));
    }
    var days = Math.max(1, countUniqueDates(rows));
    return Math.max(
      640,
      Math.ceil(n * HOURLY_CURVE_PX_PER_HOUR),
      days * HOURLY_CURVE_MIN_PX_PER_DAY
    );
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Leyenda fija fuera del scroll: se ve igual al inicio o al final del rango. */
  function externalLegendHtml(items) {
    if (!items || !items.length) return '';
    var parts = items.map(function (it) {
      if (!it || !it.label) return '';
      var swatchStyle = it.dashed
        ? 'width:16px;height:0;border-top:2px dashed ' +
          (it.color || '#78716c') +
          ';display:inline-block;flex-shrink:0;'
        : 'width:16px;height:3px;border-radius:2px;background:' +
          (it.color || '#78716c') +
          ';display:inline-block;flex-shrink:0;';
      return (
        '<span class="np-chart-ext-legend-item">' +
        '<span class="np-chart-ext-legend-swatch" style="' +
        swatchStyle +
        '"></span>' +
        escapeHtml(it.label) +
        '</span>'
      );
    });
    return (
      '<div class="np-chart-ext-legend" role="list">' + parts.join('') + '</div>'
    );
  }

  function dayKeyFromLabel(lab) {
    lab = String(lab || '');
    var m = lab.match(/^(\d{2}-\d{2})\b/);
    return m ? m[1] : '';
  }

  function isDayStartTick(lab, index, labels) {
    lab = String(lab || '');
    if (!lab) return false;
    if (/00:00$/.test(lab) || lab.indexOf(' 00:00') >= 0) return true;
    if (index === 0) return true;
    if (!labels || index <= 0) return false;
    var cur = dayKeyFromLabel(lab);
    var prev = dayKeyFromLabel(labels[index - 1]);
    return !!(cur && prev && cur !== prev);
  }

  /** Líneas verticales en el cambio de día (medianoche / primer punto del día). */
  function dayBoundaryPlugin(labels, enabled) {
    return {
      id: 'npThermalDayBoundaries',
      afterDatasetsDraw: function (chart) {
        if (!enabled || !labels || labels.length < 2) return;
        var xScale = chart.scales && chart.scales.x;
        var area = chart.chartArea;
        if (!xScale || !area) return;
        var ctx = chart.ctx;
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 45, 18, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([]);
        for (var i = 1; i < labels.length; i++) {
          if (!isDayStartTick(labels[i], i, labels)) continue;
          var x = xScale.getPixelForValue(i);
          if (!Number.isFinite(x) || x < area.left - 1 || x > area.right + 1) continue;
          ctx.beginPath();
          ctx.moveTo(x, area.top);
          ctx.lineTo(x, area.bottom);
          ctx.stroke();
        }
        ctx.restore();
      }
    };
  }

  var STICKY_Y_AXIS_W = 56;
  var STICKY_HEAT_AXIS_W = 118;
  var HEAT_TEMP_COLOR = '#c2410c';
  var HEAT_RAD_COLOR = '#ca8a04';

  function chartViewportHtml(canvasId, widthPx, heightPx, scrollHint, enableScroll, legendItems, stickyAxisW) {
    var h = heightPx || HOURLY_CHART_HEIGHT;
    var innerH = h - 12;
    var axisW = stickyAxisW || STICKY_Y_AXIS_W;
    var axisClass = axisW > STICKY_Y_AXIS_W ? ' is-dual' : '';
    var hint = scrollHint
      ? '<p style="margin:0 0 6px 0;font-size:11px;color:#9a3412;">↔️ ' +
        scrollHint +
        '</p>'
      : '';
    var scrollClass = enableScroll ? ' is-hourly-scroll' : '';
    var chartInner =
      '<div data-np-thermal-inner="1" style="width:' +
      widthPx +
      'px;min-width:' +
      widthPx +
      'px;max-width:' +
      widthPx +
      'px;height:' +
      innerH +
      'px;position:relative;box-sizing:border-box;">' +
      '<canvas id="' +
      canvasId +
      '" width="' +
      widthPx +
      '" height="' +
      innerH +
      '" style="display:block;width:' +
      widthPx +
      'px !important;max-width:none !important;height:' +
      innerH +
      'px;"></canvas></div>';
    // Eje Y en columna fija + serie en panel con scroll: no tapa la curva.
    var body = enableScroll
      ? '<div class="np-thermal-chart-shell" style="display:flex;align-items:stretch;width:100%;max-width:100%;min-width:0;height:' +
        innerH +
        'px;box-sizing:border-box;">' +
        '<canvas class="np-thermal-yaxis-sticky' +
        axisClass +
        '" data-yaxis-for="' +
        canvasId +
        '" data-axis-w="' +
        axisW +
        '" width="' +
        axisW +
        '" height="' +
        innerH +
        '" style="flex:0 0 ' +
        axisW +
        'px;width:' +
        axisW +
        'px;height:' +
        innerH +
        'px;display:block;background:#fff;border-right:1px solid #fed7aa;"></canvas>' +
        '<div class="np-thermal-chart-scroll" style="flex:1 1 auto;min-width:0;height:' +
        innerH +
        'px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;">' +
        chartInner +
        '</div></div>'
      : chartInner;
    return (
      hint +
      externalLegendHtml(legendItems) +
      '<div class="np-thermal-chart-viewport' +
      scrollClass +
      '" style="width:100%;max-width:100%;min-width:0;box-sizing:border-box;height:' +
      h +
      'px;overflow:hidden;border:1px solid #fed7aa;border-radius:8px;background:#fff;padding:4px 6px;">' +
      body +
      '</div>'
    );
  }

  function formatStickyTickLabel(scale, tick) {
    if (!scale || tick == null) return '';
    var val = tick.value != null ? tick.value : tick;
    try {
      var cb = scale.options && scale.options.ticks && scale.options.ticks.callback;
      if (typeof cb === 'function') {
        var out = cb.call(scale, val, 0, scale.ticks || []);
        if (out != null && out !== '') return String(out);
      }
    } catch (e) {}
    if (tick.label != null && tick.label !== '') return String(tick.label);
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.abs(val) >= 10 || val === Math.floor(val) ? String(Math.round(val)) : val.toFixed(1);
    }
    return String(val);
  }

  function stickyAxisWidth(sticky) {
    var raw = sticky && sticky.getAttribute('data-axis-w');
    var n = raw ? Number(raw) : STICKY_Y_AXIS_W;
    return Number.isFinite(n) && n > 0 ? n : STICKY_Y_AXIS_W;
  }

  function stickyTickY(scale, tick, ti, area, h) {
    var y =
      typeof scale.getPixelForTick === 'function'
        ? scale.getPixelForTick(ti)
        : scale.getPixelForValue(tick && tick.value != null ? tick.value : tick);
    if (!Number.isFinite(y) || y < area.top - 8 || y > area.bottom + 8) return null;
    // El número se dibuja centrado en la marca; si la marca queda al borde, el texto se corta.
    if (y < 8) y = 8;
    if (y > h - 8) y = h - 8;
    return y;
  }

  function paintStickyScaleColumn(ctx, scale, area, h, col) {
    if (!scale || !col) return;
    var title =
      (scale.options && scale.options.title && scale.options.title.text) || col.fallbackTitle || '';
    ctx.font = '10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    (scale.ticks || []).forEach(function (tick, ti) {
      var y = stickyTickY(scale, tick, ti, area, h);
      if (y == null) return;
      ctx.fillStyle = col.color;
      ctx.fillText(formatStickyTickLabel(scale, tick), col.labelRight, y);
      ctx.strokeStyle = col.color;
      ctx.beginPath();
      ctx.moveTo(col.tickLeft, y);
      ctx.lineTo(col.tickRight, y);
      ctx.stroke();
    });
    if (title) {
      ctx.save();
      ctx.translate(col.titleX, (area.top + area.bottom) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = col.titleColor || col.color;
      ctx.fillText(String(title), 0, 0);
      ctx.restore();
    }
  }

  function paintStickyYAxis(chart, canvasId, scaleIds) {
    if (!chart || !canvasId) return;
    var sticky = document.querySelector(
      'canvas.np-thermal-yaxis-sticky[data-yaxis-for="' + canvasId + '"]'
    );
    if (!sticky) return;
    var area = chart.chartArea;
    var main = chart.canvas;
    if (!area || !main) return;
    var h = main.clientHeight || main.height || HOURLY_CHART_HEIGHT;
    var axisW = stickyAxisWidth(sticky);
    var dpr = w.devicePixelRatio || 1;
    sticky.width = Math.max(1, Math.round(axisW * dpr));
    sticky.height = Math.max(1, Math.round(h * dpr));
    sticky.style.width = axisW + 'px';
    sticky.style.height = h + 'px';
    sticky.style.flex = '0 0 ' + axisW + 'px';
    var ctx = sticky.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, axisW, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, axisW, h);

    var ids = scaleIds && scaleIds.length ? scaleIds : ['y'];
    if (ids.length > 1) {
      var radScale = chart.scales && chart.scales[ids[0]];
      var tempScale = chart.scales && chart.scales[ids[1]];
      if (!radScale || !tempScale) return;
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.9)';
      ctx.beginPath();
      ctx.moveTo(62.5, area.top);
      ctx.lineTo(62.5, area.bottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(axisW - 0.5, area.top);
      ctx.lineTo(axisW - 0.5, area.bottom);
      ctx.stroke();
      paintStickyScaleColumn(ctx, radScale, area, h, {
        color: HEAT_RAD_COLOR,
        fallbackTitle: 'W/m²',
        titleX: 11,
        labelRight: 52,
        tickLeft: 54,
        tickRight: 62
      });
      paintStickyScaleColumn(ctx, tempScale, area, h, {
        color: HEAT_TEMP_COLOR,
        fallbackTitle: tempSymbol(),
        titleX: 74,
        labelRight: axisW - 8,
        tickLeft: axisW - 6,
        tickRight: axisW
      });
      return;
    }

    var scale = chart.scales && chart.scales[ids[0]];
    if (!scale) return;
    ctx.strokeStyle = 'rgba(254, 215, 170, 0.9)';
    ctx.beginPath();
    ctx.moveTo(axisW - 0.5, area.top);
    ctx.lineTo(axisW - 0.5, area.bottom);
    ctx.stroke();
    paintStickyScaleColumn(ctx, scale, area, h, {
      color: '#7c2d12',
      titleColor: '#9a3412',
      fallbackTitle: tempSymbol(),
      titleX: 12,
      labelRight: axisW - 8,
      tickLeft: axisW - 6,
      tickRight: axisW
    });
  }

  function stickyYAxisPlugin(canvasId, scaleIds, enabled) {
    return {
      id: 'npThermalStickyY_' + canvasId,
      afterDraw: function (chart) {
        if (!enabled) return;
        try {
          paintStickyYAxis(chart, canvasId, scaleIds);
        } catch (ePaint) {
          console.warn('paintStickyYAxis', ePaint);
        }
      }
    };
  }

  /** Chart.js a veces reescribe el canvas; vuelve a fijar px para el scroll interno. */
  function lockThermalCanvasSize(canvas, widthPx, heightPx) {
    if (!canvas || !widthPx) return;
    var h = heightPx || HOURLY_CHART_HEIGHT - 12;
    var inner = canvas.parentElement;
    if (inner && inner.getAttribute('data-np-thermal-inner') === '1') {
      inner.style.width = widthPx + 'px';
      inner.style.minWidth = widthPx + 'px';
      inner.style.maxWidth = widthPx + 'px';
      inner.style.height = h + 'px';
    }
    canvas.width = widthPx;
    canvas.height = h;
    canvas.style.width = widthPx + 'px';
    canvas.style.maxWidth = 'none';
    canvas.style.height = h + 'px';
    canvas.style.display = 'block';
  }

  /** Fijar el tamaño del canvas lo borra. resize a veces no vuelve a pintar; update sí. */
  function redrawThermalChart(chart) {
    if (!chart) return;
    try {
      if (typeof chart.resize === 'function') chart.resize();
    } catch (eResize) {}
    try {
      if (typeof chart.update === 'function') chart.update('none');
    } catch (eUpdate) {}
  }

  /**
   * El viewport debe medir el ancho VISIBLE del panel (.content), no el del canvas.
   * Sin esto el flex crece con el canvas y la página se hace “larga” sin scroll interno.
   */
  function constrainThermalScrollports() {
    var content = document.querySelector('.content');
    var avail = 0;
    if (content && content.clientWidth) {
      avail = Math.max(280, content.clientWidth - 48);
    } else {
      avail = Math.max(280, Math.floor((w.innerWidth || 900) * 0.72));
    }
    document.querySelectorAll('#thermal-results .np-thermal-chart-viewport').forEach(function (vp) {
      vp.style.width = '100%';
      vp.style.maxWidth = avail + 'px';
      vp.style.minWidth = '0';
      vp.style.overflow = 'hidden';
      vp.style.boxSizing = 'border-box';
      var scroll = vp.querySelector('.np-thermal-chart-scroll');
      if (scroll) {
        scroll.style.overflowX = 'auto';
        scroll.style.overflowY = 'hidden';
        scroll.style.minWidth = '0';
        scroll.style.flex = '1 1 auto';
      }
    });
    var hosts = document.querySelectorAll(
      '#climate-thermal, #thermal-results, #climate-thermal .thermal-section, #climate-thermal .card'
    );
    hosts.forEach(function (el) {
      if (!el || !el.style) return;
      el.style.maxWidth = '100%';
      el.style.minWidth = '0';
      el.style.overflowX = 'hidden';
      el.style.boxSizing = 'border-box';
    });
  }

  function hourlyXTickCallback(labels, isMulti) {
    if (!isMulti) return undefined;
    return function (value, index) {
      var lab = labels[index];
      if (lab == null && typeof this.getLabelForValue === 'function') {
        lab = this.getLabelForValue(value);
      }
      lab = String(lab || '');
      if (!lab) return '';
      if (isDayStartTick(lab, index, labels)) {
        return dayKeyFromLabel(lab) || lab.replace(/\s*00:00$/, '') || lab;
      }
      if (/06:00$|12:00$|18:00$/.test(lab)) {
        var parts = lab.split(' ');
        return parts.length > 1 ? parts[parts.length - 1] : lab;
      }
      return '';
    };
  }

  function hourlyXTickFont(labels, isMulti) {
    if (!isMulti) return { size: 9 };
    return function (ctx) {
      var index = ctx && ctx.index != null ? ctx.index : -1;
      var lab = index >= 0 ? labels[index] : '';
      if (isDayStartTick(lab, index, labels)) {
        return { size: 10, weight: '700' };
      }
      return { size: 9, weight: '400' };
    };
  }

  function hourlyXTickColor(labels, isMulti) {
    if (!isMulti) return '#7c2d12';
    return function (ctx) {
      var index = ctx && ctx.index != null ? ctx.index : -1;
      var lab = index >= 0 ? labels[index] : '';
      if (isDayStartTick(lab, index, labels)) return '#431407';
      return '#9a3412';
    };
  }

  function multiDayXScaleOpts(labels, hourlyScroll, isMulti, dayCount) {
    var days = Math.max(1, dayCount || 1);
    return {
      title: {
        display: true,
        text: isMulti || hourlyScroll
          ? t('Fecha / hora', 'Date / time')
          : t('Hora del día', 'Hour of day')
      },
      ticks: {
        maxRotation: 45,
        minRotation: 0,
        autoSkip: !hourlyScroll,
        maxTicksLimit: hourlyScroll ? days * 5 : 12,
        callback: hourlyXTickCallback(labels, hourlyScroll),
        font: hourlyXTickFont(labels, hourlyScroll),
        color: hourlyXTickColor(labels, hourlyScroll)
      },
      grid: { color: 'rgba(254, 215, 170, 0.4)' }
    };
  }

  function numOrNull(v) {
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function t(es, en) {
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.t === 'function') {
      return w.NpWaterClimateUI.t(es, en);
    }
    try {
      var p = w.NpPrefs && typeof w.NpPrefs.get === 'function' ? w.NpPrefs.get() : null;
      if (p && p.language === 'en') return en || es;
    } catch (e) {}
    return es;
  }

  function unitSystem() {
    try {
      var p = w.NpPrefs && typeof w.NpPrefs.get === 'function' ? w.NpPrefs.get() : null;
      if (p && p.unit_system === 'us_customary') return 'us_customary';
    } catch (e) {}
    return 'metric';
  }

  function isUs() {
    return unitSystem() === 'us_customary';
  }

  function tempSymbol() {
    return isUs() ? '°F' : '°C';
  }

  function fromSiTemp(celsius) {
    var n = numOrNull(celsius);
    if (n == null) return null;
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.fromSI === 'function') {
      try {
        return w.NpWaterClimateUI.fromSI(n, 'temperature');
      } catch (e) {}
    }
    if (isUs()) return (n * 9) / 5 + 32;
    return n;
  }

  function fmtDepthCm(cm) {
    var n = numOrNull(cm);
    if (n == null) return '—';
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.resultFromSI === 'function') {
      try {
        return w.NpWaterClimateUI.resultFromSI(n, 'depth', n === 0 ? 0 : 1);
      } catch (e) {}
    }
    return n + ' cm';
  }

  function depthLabel(cm) {
    return fmtDepthCm(cm);
  }

  function soilRefRangeLabel() {
    var lo = fromSiTemp(SOIL_REF_LO);
    var hi = fromSiTemp(SOIL_REF_HI);
    if (lo == null || hi == null) return SOIL_REF_LO + '–' + SOIL_REF_HI + ' °C';
    return Math.round(lo) + '–' + Math.round(hi) + ' ' + tempSymbol();
  }

  function todayIso() {
    if (typeof w.getTodayIsoDate === 'function') return w.getTodayIsoDate();
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function compareIso(a, b) {
    if (typeof w.compareIsoDates === 'function') return w.compareIsoDates(a, b);
    return String(a || '').localeCompare(String(b || ''));
  }

  function addDays(iso, days) {
    if (typeof w.addDaysIso === 'function') return w.addDaysIso(iso, days);
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function dateToIso(v) {
    if (typeof w.dateToIsoLike === 'function') return w.dateToIsoLike(v);
    return String(v || '').slice(0, 10);
  }

  function forecastMaxIso() {
    if (typeof w.vpdForecastMaxIso === 'function') return w.vpdForecastMaxIso();
    return addDays(todayIso(), 7);
  }

  /** Misma prioridad que climate-functions.persistClimateAnalysis (currentProject primero). */
  function getProject() {
    if (typeof w.currentProject !== 'undefined' && w.currentProject) return w.currentProject;
    try {
      if (w.projectManager && typeof w.projectManager.getCurrentProject === 'function') {
        return w.projectManager.getCurrentProject();
      }
    } catch (e) {}
    return null;
  }

  /** currentProject y projectManager a veces no son el mismo objeto: hay que espejar thermalRisk. */
  function getProjectPeers() {
    var peers = [];
    var seen = [];
    function add(p) {
      if (!p || seen.indexOf(p) >= 0) return;
      seen.push(p);
      peers.push(p);
    }
    if (typeof w.currentProject !== 'undefined') add(w.currentProject);
    try {
      if (w.projectManager && typeof w.projectManager.getCurrentProject === 'function') {
        add(w.projectManager.getCurrentProject());
      }
    } catch (e) {}
    return peers;
  }

  function ensureThermalRiskShape(p) {
    if (!p) return null;
    if (!p.climateAnalysis || typeof p.climateAnalysis !== 'object') p.climateAnalysis = {};
    if (!p.climateAnalysis.thermalRisk || typeof p.climateAnalysis.thermalRisk !== 'object') {
      p.climateAnalysis.thermalRisk = {
        rangeState: null,
        lastResult: null,
        depthEnabled: { soil0: true, soil6: true, soil18: true, soil54: true }
      };
    }
    if (!p.climateAnalysis.thermalRisk.depthEnabled) {
      p.climateAnalysis.thermalRisk.depthEnabled = { soil0: true, soil6: true, soil18: true, soil54: true };
    }
    return p.climateAnalysis.thermalRisk;
  }

  function ensureState() {
    if (typeof w.ensureClimateAnalysisStructures === 'function') w.ensureClimateAnalysisStructures();
    var peers = getProjectPeers();
    if (!peers.length) return null;
    var best = null;
    peers.forEach(function (p) {
      var tr = ensureThermalRiskShape(p);
      if (
        tr &&
        tr.lastResult &&
        tr.lastResult.hourlyRows &&
        tr.lastResult.hourlyRows.length &&
        !best
      ) {
        best = tr;
      }
    });
    if (!best) best = ensureThermalRiskShape(peers[0]);
    // Una sola referencia compartida: lo que escribe Riesgo térmico es lo que persiste Clima.
    peers.forEach(function (p) {
      ensureThermalRiskShape(p);
      if (p.climateAnalysis.thermalRisk !== best) {
        p.climateAnalysis.thermalRisk = best;
      }
    });
    return best;
  }

  function getLocation(project) {
    if (typeof w.getVPDLocation === 'function') return w.getVPDLocation(project || getProject());
    return null;
  }

  function destroyCharts() {
    chartInstances.forEach(function (c) {
      try {
        if (c && typeof c.destroy === 'function') c.destroy();
      } catch (e) {}
    });
    chartInstances = [];
  }

  function loadChartJs(cb) {
    if (w.NpVpdRangeCharts && typeof w.NpVpdRangeCharts.loadChartJs === 'function') {
      w.NpVpdRangeCharts.loadChartJs(cb);
      return;
    }
    if (typeof w.loadChartJsForReport === 'function') {
      w.loadChartJsForReport(cb);
      return;
    }
    if (typeof cb === 'function') cb(!!w.Chart);
  }

  function soilBandPlugin() {
    var loDisp = fromSiTemp(SOIL_REF_LO);
    var hiDisp = fromSiTemp(SOIL_REF_HI);
    return {
      id: 'npThermalSoilBand',
      beforeDatasetsDraw: function (chart) {
        var yScale = chart.scales && chart.scales.y;
        var area = chart.chartArea;
        if (!yScale || !area || loDisp == null || hiDisp == null) return;
        var yLo = yScale.getPixelForValue(loDisp);
        var yHi = yScale.getPixelForValue(hiDisp);
        if (!Number.isFinite(yLo) || !Number.isFinite(yHi)) return;
        var top = Math.min(yLo, yHi);
        var bottom = Math.max(yLo, yHi);
        top = Math.max(top, area.top);
        bottom = Math.min(bottom, area.bottom);
        if (bottom <= top) return;
        var ctx = chart.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
        ctx.clip();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
        ctx.fillRect(area.left, top, area.right - area.left, bottom - top);
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        if (yLo >= area.top && yLo <= area.bottom) {
          ctx.moveTo(area.left, yLo);
          ctx.lineTo(area.right, yLo);
        }
        if (yHi >= area.top && yHi <= area.bottom) {
          ctx.moveTo(area.left, yHi);
          ctx.lineTo(area.right, yHi);
        }
        ctx.stroke();
        ctx.restore();
      }
    };
  }

  /** Zona bajo el umbral de helada + línea etiquetada (se ve aunque no haya helada). */
  function frostThresholdPlugin(frostLineDisp) {
    var label =
      t('Umbral helada', 'Frost threshold') + ' ' + fmtTemp(FROST_THRESHOLD, 0);
    return {
      id: 'npFrostThreshold',
      beforeDatasetsDraw: function (chartInst) {
        var yScale = chartInst.scales && chartInst.scales.y;
        var area = chartInst.chartArea;
        if (!yScale || !area || frostLineDisp == null) return;
        var y0 = yScale.getPixelForValue(frostLineDisp);
        if (!Number.isFinite(y0)) return;
        var ctx = chartInst.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
        ctx.clip();
        // Franja de riesgo: todo lo que está en o bajo el umbral.
        var bandTop = Math.max(area.top, Math.min(area.bottom, y0));
        var bandH = area.bottom - bandTop;
        if (bandH > 0) {
          ctx.fillStyle = 'rgba(185, 28, 28, 0.12)';
          ctx.fillRect(area.left, bandTop, area.right - area.left, bandH);
        }
        if (y0 >= area.top - 1 && y0 <= area.bottom + 1) {
          ctx.strokeStyle = 'rgba(185, 28, 28, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 4]);
          ctx.beginPath();
          ctx.moveTo(area.left, y0);
          ctx.lineTo(area.right, y0);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#991b1b';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          var ty = y0 - 4;
          if (ty < area.top + 12) ty = y0 + 14;
          ctx.fillText(label, area.left + 6, ty);
        }
        ctx.restore();
      }
    };
  }

  function fmtTemp(v, digits) {
    var n = numOrNull(v);
    if (n == null) return '—';
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.resultFromSI === 'function') {
      return w.NpWaterClimateUI.resultFromSI(n, 'temperature', digits == null ? 1 : digits);
    }
    var disp = fromSiTemp(n);
    return (disp == null ? n : disp).toFixed(digits == null ? 1 : digits) + ' ' + tempSymbol();
  }

  /** Número de temperatura en unidad de preferencia, sin símbolo (tablas/gráficas). */
  function fmtTempNum(v, digits) {
    var disp = fromSiTemp(v);
    if (disp == null) return '—';
    return disp.toFixed(digits == null ? 1 : digits);
  }

  function fmtWind(kmh) {
    var n = numOrNull(kmh);
    if (n == null) return '—';
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.resultFromSI === 'function') {
      try {
        return w.NpWaterClimateUI.resultFromSI(n, 'speed', 1);
      } catch (e) {}
    }
    if (isUs()) return ((n / 1.609344)).toFixed(1) + ' mph';
    return n.toFixed(1) + ' km/h';
  }

  function hourLabel(at, multiDay) {
    var s = String(at || '');
    var date = s.slice(0, 10);
    var time = s.length >= 16 ? s.slice(11, 16) : '';
    if (multiDay && date) return date.slice(5, 10) + ' ' + time;
    return time || s;
  }

  async function fetchOpenMeteoThermalHourly(lat, lng, startDate, endDate, sourceType) {
    var base =
      sourceType === 'archive'
        ? 'https://archive-api.open-meteo.com/v1/archive'
        : 'https://api.open-meteo.com/v1/forecast';
    var hourlyVars = [
      'temperature_2m',
      'dew_point_2m',
      'wind_speed_10m',
      'cloud_cover',
      'shortwave_radiation',
      'soil_temperature_0cm',
      'soil_temperature_6cm',
      'soil_temperature_18cm',
      'soil_temperature_54cm'
    ].join(',');
    var url =
      base +
      '?latitude=' +
      encodeURIComponent(lat) +
      '&longitude=' +
      encodeURIComponent(lng) +
      '&start_date=' +
      encodeURIComponent(startDate) +
      '&end_date=' +
      encodeURIComponent(endDate) +
      '&hourly=' +
      hourlyVars +
      '&wind_speed_unit=kmh' +
      '&timezone=auto';
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          try {
            controller.abort();
          } catch (e) {}
        }, 28000)
      : null;
    var res;
    try {
      res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    } catch (fetchErr) {
      if (fetchErr && fetchErr.name === 'AbortError') {
        throw new Error('Tiempo de espera agotado consultando clima (' + sourceType + ')');
      }
      throw fetchErr;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new Error('Clima ' + sourceType + ' HTTP ' + res.status);
    var data = await res.json();
    if (data && data.error) {
      throw new Error(data.reason ? String(data.reason) : 'Clima ' + sourceType + ' rechazó la consulta');
    }
    var hourly = data && data.hourly ? data.hourly : null;
    if (!hourly || !Array.isArray(hourly.time)) return [];
    var out = [];
    for (var i = 0; i < hourly.time.length; i++) {
      var at = String(hourly.time[i] || '');
      var air = numOrNull(hourly.temperature_2m && hourly.temperature_2m[i]);
      out.push({
        at: at,
        date: at.slice(0, 10),
        airTemp: air,
        dewPoint: numOrNull(hourly.dew_point_2m && hourly.dew_point_2m[i]),
        windSpeed: numOrNull(hourly.wind_speed_10m && hourly.wind_speed_10m[i]),
        cloudCover: numOrNull(hourly.cloud_cover && hourly.cloud_cover[i]),
        shortwaveRadiationWm2: numOrNull(hourly.shortwave_radiation && hourly.shortwave_radiation[i]),
        soil0: numOrNull(hourly.soil_temperature_0cm && hourly.soil_temperature_0cm[i]),
        soil6: numOrNull(hourly.soil_temperature_6cm && hourly.soil_temperature_6cm[i]),
        soil18: numOrNull(hourly.soil_temperature_18cm && hourly.soil_temperature_18cm[i]),
        soil54: numOrNull(hourly.soil_temperature_54cm && hourly.soil_temperature_54cm[i])
      });
    }
    return out;
  }

  async function fetchOpenMeteoThermalChunked(lat, lng, startDate, endDate, sourceType) {
    var out = [];
    var cursor = startDate;
    var chunkDays = 90;
    while (compareIso(cursor, endDate) <= 0) {
      var chunkEnd = addDays(cursor, chunkDays - 1);
      if (compareIso(chunkEnd, endDate) > 0) chunkEnd = endDate;
      out = out.concat(await fetchOpenMeteoThermalHourly(lat, lng, cursor, chunkEnd, sourceType));
      cursor = addDays(chunkEnd, 1);
    }
    return out;
  }

  async function fetchThermalHourlyRows(lat, lng, startDate, endDate) {
    var today = todayIso();
    var forecastFloor = addDays(today, -OPEN_METEO_FORECAST_PAST_DAYS);
    var hourlyRows = [];

    if (compareIso(startDate, today) <= 0) {
      var pastEnd = compareIso(endDate, today) <= 0 ? endDate : today;
      if (compareIso(startDate, forecastFloor) >= 0) {
        hourlyRows = hourlyRows.concat(
          await fetchOpenMeteoThermalHourly(lat, lng, startDate, pastEnd, 'forecast')
        );
      } else {
        var archiveEnd =
          compareIso(pastEnd, addDays(forecastFloor, -1)) <= 0
            ? pastEnd
            : addDays(forecastFloor, -1);
        if (compareIso(startDate, archiveEnd) <= 0) {
          try {
            hourlyRows = hourlyRows.concat(
              await fetchOpenMeteoThermalChunked(lat, lng, startDate, archiveEnd, 'archive')
            );
          } catch (archiveErr) {
            console.warn('Riesgo térmico: archive falló, se continúa con forecast reciente', archiveErr);
          }
        }
        if (compareIso(forecastFloor, pastEnd) <= 0) {
          hourlyRows = hourlyRows.concat(
            await fetchOpenMeteoThermalHourly(lat, lng, forecastFloor, pastEnd, 'forecast')
          );
        }
      }
    }

    if (compareIso(endDate, today) > 0) {
      var futureStart = compareIso(startDate, today) > 0 ? startDate : addDays(today, 1);
      if (compareIso(futureStart, endDate) <= 0) {
        hourlyRows = hourlyRows.concat(
          await fetchOpenMeteoThermalHourly(lat, lng, futureStart, endDate, 'forecast')
        );
      }
    }

    var seen = {};
    var deduped = [];
    hourlyRows
      .sort(function (a, b) {
        return String(a.at || '').localeCompare(String(b.at || ''));
      })
      .forEach(function (r) {
        if (!r || !r.at || seen[r.at]) return;
        seen[r.at] = true;
        deduped.push(r);
      });
    return deduped;
  }

  function rowDateKey(r) {
    if (!r) return '';
    if (r.date) return String(r.date).slice(0, 10);
    var at = String(r.at || '');
    return at.length >= 10 ? at.slice(0, 10) : '';
  }

  function bumpDayHours(map, order, dateKey, at) {
    if (!dateKey) return;
    if (!map[dateKey]) {
      map[dateKey] = { date: dateKey, hours: 0, firstAt: at || null, lastAt: at || null };
      order.push(dateKey);
    }
    map[dateKey].hours += 1;
    if (at) map[dateKey].lastAt = at;
    if (!map[dateKey].firstAt && at) map[dateKey].firstAt = at;
  }

  function dayHoursListFromMap(map, order) {
    return order.map(function (k) {
      return map[k];
    });
  }

  function analyzeRows(rows) {
    var soilHoursBelow = 0;
    var soilHoursAbove = 0;
    var soilHoursIn = 0;
    var frostHours = 0;
    var frostEvents = [];
    var minAir = null;
    var minAirAt = null;
    var peakRad = null;
    var peakRadAt = null;
    var nightFrostDetails = [];
    var inFrostRun = false;
    var frostRunStart = null;
    var frostRunMin = null;
    var frostByDayMap = {};
    var frostByDayOrder = [];
    var soilBelowByDayMap = {};
    var soilBelowByDayOrder = [];
    var soilAboveByDayMap = {};
    var soilAboveByDayOrder = [];

    function closeFrostRun(endAt) {
      if (!inFrostRun) return;
      frostEvents.push({
        startAt: frostRunStart,
        endAt: endAt,
        minTemp: frostRunMin
      });
      inFrostRun = false;
      frostRunStart = null;
      frostRunMin = null;
    }

    (rows || []).forEach(function (r) {
      var dateKey = rowDateKey(r);
      var soil = numOrNull(r.soil0);
      if (soil != null) {
        if (soil < SOIL_REF_LO) {
          soilHoursBelow += 1;
          bumpDayHours(soilBelowByDayMap, soilBelowByDayOrder, dateKey, r.at);
        } else if (soil > SOIL_REF_HI) {
          soilHoursAbove += 1;
          bumpDayHours(soilAboveByDayMap, soilAboveByDayOrder, dateKey, r.at);
        } else soilHoursIn += 1;
      }
      var air = numOrNull(r.airTemp);
      if (air != null) {
        if (minAir == null || air < minAir) {
          minAir = air;
          minAirAt = r.at;
        }
        if (air <= FROST_THRESHOLD) {
          frostHours += 1;
          bumpDayHours(frostByDayMap, frostByDayOrder, dateKey, r.at);
          if (!inFrostRun) {
            inFrostRun = true;
            frostRunStart = r.at;
            frostRunMin = air;
          } else if (frostRunMin == null || air < frostRunMin) {
            frostRunMin = air;
          }
          var hour = r.at && r.at.length >= 13 ? Number(r.at.slice(11, 13)) : null;
          var isNight = hour == null || hour >= 18 || hour < 8;
          if (isNight) {
            nightFrostDetails.push({
              at: r.at,
              airTemp: air,
              dewPoint: r.dewPoint,
              windSpeed: r.windSpeed,
              cloudCover: r.cloudCover,
              soil0: r.soil0
            });
          }
        } else {
          closeFrostRun(r.at);
        }
      } else {
        closeFrostRun(r.at);
      }
      var rad = numOrNull(r.shortwaveRadiationWm2);
      if (rad != null && (peakRad == null || rad > peakRad)) {
        peakRad = rad;
        peakRadAt = r.at;
      }
    });
    closeFrostRun(rows && rows.length ? rows[rows.length - 1].at : null);

    return {
      soilHoursBelow: soilHoursBelow,
      soilHoursAbove: soilHoursAbove,
      soilHoursIn: soilHoursIn,
      frostHours: frostHours,
      frostEvents: frostEvents,
      frostByDay: dayHoursListFromMap(frostByDayMap, frostByDayOrder),
      soilBelowByDay: dayHoursListFromMap(soilBelowByDayMap, soilBelowByDayOrder),
      soilAboveByDay: dayHoursListFromMap(soilAboveByDayMap, soilAboveByDayOrder),
      minAir: minAir,
      minAirAt: minAirAt,
      peakRad: peakRad,
      peakRadAt: peakRadAt,
      nightFrostDetails: nightFrostDetails
    };
  }

  function periodKey(dateIso, granularity) {
    if (!dateIso) return '';
    if (granularity === 'monthly' || granularity === 'yearly') return dateIso.slice(0, 7);
    if (granularity === 'weekly') {
      var d = new Date(dateIso + 'T00:00:00');
      if (isNaN(d.getTime())) return dateIso;
      var day = d.getDay();
      var diff = day === 0 ? -6 : 1 - day;
      var monday = new Date(d);
      monday.setDate(d.getDate() + diff);
      return (
        monday.getFullYear() +
        '-' +
        pad2(monday.getMonth() + 1) +
        '-' +
        pad2(monday.getDate())
      );
    }
    return dateIso;
  }

  function aggregateByPeriod(rows, granularity) {
    var g = granularity === 'yearly' ? 'monthly' : granularity;
    if (g === 'hourly') g = 'daily';
    var map = {};
    var order = [];
    (rows || []).forEach(function (r) {
      var key = periodKey(r.date, g);
      if (!key) return;
      if (!map[key]) {
        map[key] = [];
        order.push(key);
      }
      map[key].push(r);
    });
    return order.map(function (key) {
      var stats = analyzeRows(map[key]);
      return {
        period: key,
        count: map[key].length,
        minAir: stats.minAir,
        minAirAt: stats.minAirAt,
        frostHours: stats.frostHours,
        soilHoursBelow: stats.soilHoursBelow,
        soilHoursAbove: stats.soilHoursAbove,
        soilHoursIn: stats.soilHoursIn,
        peakRad: stats.peakRad,
        peakRadAt: stats.peakRadAt
      };
    });
  }

  function defaultDates(granularity) {
    var today = todayIso();
    if (granularity === 'yearly') {
      return { start: addDays(today, -365), end: today };
    }
    if (granularity === 'hourly') {
      return { start: addDays(today, -2), end: today };
    }
    if (granularity === 'weekly') {
      return { start: addDays(today, -28), end: today };
    }
    if (granularity === 'monthly') {
      return { start: addDays(today, -90), end: today };
    }
    return { start: addDays(today, -14), end: today };
  }

  function limitsHintHtml(granularity) {
    var body =
      granularity === 'hourly'
        ? t(
            '<strong>Vista Hora:</strong> curvas hora a hora. Pronóstico confiable ~7 días adelante; histórico reciente ~15 días atrás.',
            '<strong>Hourly view:</strong> hour-by-hour curves. Reliable forecast ~7 days ahead; recent history ~15 days back.'
          )
        : t(
            '<strong>Aviso:</strong> puedes ir hacia atrás y hasta Hoy + 7 días. Más allá del pronóstico se descarga lo disponible.',
            '<strong>Notice:</strong> you can go back and up to Today + 7 days. Beyond the forecast horizon, whatever is available is downloaded.'
          );
    return (
      '<p id="thermal-range-limits-hint" style="margin:0 0 12px 0;color:#9a3412;font-size:12px;line-height:1.45;background:#fff7ed;border:1px dashed #fdba74;border-radius:6px;padding:8px 10px;">' +
      body +
      '</p>'
    );
  }

  function createClimateThermalRiskTabHTML(hasPolygon, loc) {
    if (!hasPolygon) {
      return (
        '<div style="background:#fef3c7;border:1px solid #fbbf24;border-radius:8px;padding:16px;">' +
        '<p style="margin:0;color:#92400e;">⚠️ ' +
        t('Agrega un polígono en <strong>Ubicación</strong>.', 'Add a polygon in <strong>Location</strong>.') +
        '</p></div>'
      );
    }
    var state = ensureState();
    var gran =
      (state && state.rangeState && state.rangeState.granularity) || 'hourly';
    var defaults = defaultDates(gran);
    var start =
      (state && state.rangeState && state.rangeState.startDate) || defaults.start;
    var end = (state && state.rangeState && state.rangeState.endDate) || defaults.end;

    return (
      '<div class="card" style="padding:24px;">' +
      '<h3 style="margin:0 0 8px 0;color:#9a3412;font-size:18px;font-weight:600;">🔥 ' +
      t('Riesgo térmico', 'Thermal risk') +
      '</h3>' +
      '<p style="margin:0 0 8px 0;font-size:13px;color:#7c2d12;">' +
      t('Punto del predio:', 'Field point:') +
      ' <strong>' +
      loc.lat.toFixed(5) +
      ', ' +
      loc.lng.toFixed(5) +
      '</strong>. ' +
      t(
        'Un selector actualiza suelo, helada y calor/radiación. Zona horaria local del punto.',
        'One selector updates soil, frost and heat/radiation. Local timezone of the point.'
      ) +
      '</p>' +
      limitsHintHtml(gran) +
      '<div style="display:grid;grid-template-columns:repeat(3,minmax(160px,1fr));gap:12px;align-items:end;margin-bottom:12px;">' +
      '<div>' +
      '<label style="display:block;font-weight:600;color:#374151;margin-bottom:6px;">' +
      t('Vista', 'View') +
      '</label>' +
      '<select id="thermal-range-granularity" onchange="window.syncThermalRangeGranularityUi&&window.syncThermalRangeGranularityUi()" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:6px;font-size:16px;">' +
      '<option value="hourly"' +
      (gran === 'hourly' ? ' selected' : '') +
      '>' +
      t('Hora', 'Hour') +
      '</option>' +
      '<option value="daily"' +
      (gran === 'daily' ? ' selected' : '') +
      '>' +
      t('Diario', 'Daily') +
      '</option>' +
      '<option value="weekly"' +
      (gran === 'weekly' ? ' selected' : '') +
      '>' +
      t('Semanal', 'Weekly') +
      '</option>' +
      '<option value="monthly"' +
      (gran === 'monthly' ? ' selected' : '') +
      '>' +
      t('Mensual', 'Monthly') +
      '</option>' +
      '<option value="yearly"' +
      (gran === 'yearly' ? ' selected' : '') +
      '>' +
      t('Anual', 'Yearly') +
      '</option>' +
      '</select>' +
      '</div>' +
      '<div>' +
      '<label style="display:block;font-weight:600;color:#374151;margin-bottom:6px;">' +
      t('Fecha inicio', 'Start date') +
      '</label>' +
      '<input type="date" id="thermal-range-start" value="' +
      start +
      '" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:6px;font-size:16px;" />' +
      '</div>' +
      '<div>' +
      '<label style="display:block;font-weight:600;color:#374151;margin-bottom:6px;">' +
      t('Fecha fin', 'End date') +
      '</label>' +
      '<input type="date" id="thermal-range-end" value="' +
      end +
      '" style="width:100%;padding:10px;border:1px solid #d1d5db;border-radius:6px;font-size:16px;" />' +
      '</div>' +
      '</div>' +
      '<button type="button" id="thermal-btn-fetch" onclick="window.fetchThermalRiskSeries&&window.fetchThermalRiskSeries(event)" ' +
      'style="padding:12px 18px;background:#ea580c;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;margin-bottom:12px;">⬇️ ' +
      t('Descargar serie', 'Download series') +
      '</button>' +
      '<p id="thermal-status" style="margin:0 0 12px 0;font-size:13px;color:#64748b;"></p>' +
      '<div id="thermal-results"></div>' +
      '</div>'
    );
  }

  function syncThermalRangeGranularityUi() {
    var g = document.getElementById('thermal-range-granularity');
    var startEl = document.getElementById('thermal-range-start');
    var endEl = document.getElementById('thermal-range-end');
    var hint = document.getElementById('thermal-range-limits-hint');
    var granularity = g && g.value ? g.value : 'daily';
    if (granularity === 'yearly' && startEl && endEl) {
      var today = todayIso();
      startEl.value = addDays(today, -365);
      endEl.value = today;
    } else if (startEl && endEl) {
      if (!endEl.value && startEl.value) endEl.value = startEl.value;
      if (
        startEl.value &&
        endEl.value &&
        compareIso(dateToIso(startEl.value), dateToIso(endEl.value)) > 0
      ) {
        endEl.value = startEl.value;
      }
    }
    var hintHtml = limitsHintHtml(granularity);
    if (hint) hint.outerHTML = hintHtml;
  }

  function allDepthsEnabled() {
    return { soil0: true, soil6: true, soil18: true, soil54: true };
  }

  function soilDepthLegendItems() {
    return DEPTHS.map(function (d) {
      return { label: depthLabel(d.cm), color: d.color };
    });
  }

  function formatDayShort(isoOrAt) {
    var s = String(isoOrAt || '');
    var d = s.length >= 10 ? s.slice(0, 10) : '';
    if (!d || d.length < 10) return s.slice(0, 16) || '—';
    var monthsEs = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    var monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m = Number(d.slice(5, 7)) - 1;
    var day = d.slice(8, 10);
    var useEn =
      w.NpPrefs && typeof w.NpPrefs.get === 'function' && w.NpPrefs.get() && w.NpPrefs.get().language === 'en';
    var mon = (useEn ? monthsEn : monthsEs)[m] || d.slice(5, 7);
    return day + '-' + mon;
  }

  function formatHourHM(isoOrAt) {
    var s = String(isoOrAt || '');
    if (s.length >= 16) return s.slice(11, 16);
    if (s.length >= 13) return s.slice(11, 13) + ':00';
    return '';
  }

  function formatFrostEpisodeShort(ev) {
    if (!ev || !ev.startAt) return '';
    var day = formatDayShort(ev.startAt);
    var t0 = formatHourHM(ev.startAt);
    var t1 = formatHourHM(ev.endAt || ev.startAt);
    if (t0 && t1 && t0 !== t1) return day + ' ' + t0 + '–' + t1;
    if (t0) return day + ' ' + t0;
    return day;
  }

  function formatDayHoursShort(list, maxItems) {
    var items = list || [];
    if (!items.length) return '';
    var max = maxItems == null ? 4 : maxItems;
    var parts = items.slice(0, max).map(function (d) {
      return formatDayShort(d.date) + ' (' + d.hours + ' h)';
    });
    if (items.length > max) {
      parts.push('+' + (items.length - max) + ' ' + t('días', 'days'));
    }
    return parts.join(' · ');
  }

  function peakDayDetail(stats) {
    if (!stats || stats.peakRad == null || !stats.peakRadAt) {
      return t('Sin pico en el periodo', 'No peak in the period');
    }
    var day = formatDayShort(stats.peakRadAt);
    var hm = formatHourHM(stats.peakRadAt);
    return hm ? day + ' · ' + hm : day;
  }

  function frostChipDetail(stats) {
    if (!stats || !stats.frostHours) {
      return t('Sin horas ≤ umbral en el periodo', 'No hours ≤ threshold in the period');
    }
    var events = stats.frostEvents || [];
    if (events.length) {
      var maxEv = 3;
      var parts = events.slice(0, maxEv).map(formatFrostEpisodeShort).filter(Boolean);
      if (events.length > maxEv) {
        parts.push('+' + (events.length - maxEv) + ' ' + t('episodios', 'episodes'));
      }
      return parts.join(' · ');
    }
    return formatDayHoursShort(stats.frostByDay, 4);
  }

  function soilChipDetail(byDay, hours) {
    if (!hours) {
      return t('Sin horas fuera de rango', 'No hours out of range');
    }
    var list = byDay || [];
    if (!list.length) return hours + ' h';
    if (list.length === 1) {
      var only = list[0];
      var span =
        formatHourHM(only.firstAt) && formatHourHM(only.lastAt)
          ? ' · ' + formatHourHM(only.firstAt) + '–' + formatHourHM(only.lastAt)
          : '';
      return formatDayShort(only.date) + ' · ' + only.hours + ' h' + span;
    }
    var peak = list.slice().sort(function (a, b) {
      return (b.hours || 0) - (a.hours || 0);
    })[0];
    var head =
      list.length +
      ' ' +
      t('días', 'days') +
      ' · ' +
      t('mayor', 'peak day') +
      ' ' +
      formatDayShort(peak.date) +
      ' (' +
      peak.hours +
      ' h)';
    return head + ' · ' + formatDayHoursShort(list, 3);
  }

  function summaryChipsHtml(stats) {
    stats = stats || {};
    return (
      '<div class="np-thermal-summary-chips" style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px 0;">' +
      chip(
        t('Helada', 'Frost'),
        (stats.frostHours || 0) + ' h ≤ ' + fmtTemp(FROST_THRESHOLD, 0),
        frostChipDetail(stats),
        stats.frostHours > 0 ? '#b91c1c' : '#15803d',
        stats.frostHours > 0 ? '#fee2e2' : '#dcfce7',
        'thermal-sec-frost'
      ) +
      chip(
        t('Suelo bajo', 'Soil low'),
        (stats.soilHoursBelow || 0) + ' h < ' + fmtTemp(SOIL_REF_LO, 0),
        soilChipDetail(stats.soilBelowByDay, stats.soilHoursBelow),
        '#1d4ed8',
        '#dbeafe',
        'thermal-sec-soil'
      ) +
      chip(
        t('Suelo alto', 'Soil high'),
        (stats.soilHoursAbove || 0) + ' h > ' + fmtTemp(SOIL_REF_HI, 0),
        soilChipDetail(stats.soilAboveByDay, stats.soilHoursAbove),
        '#c2410c',
        '#ffedd5',
        'thermal-sec-soil'
      ) +
      chip(
        t('Pico radiación', 'Peak radiation'),
        stats.peakRad != null ? Math.round(stats.peakRad) + ' W/m²' : '—',
        peakDayDetail(stats),
        '#7c2d12',
        '#fff7ed',
        'thermal-sec-heat'
      ) +
      '</div>' +
      '<p style="margin:0 0 16px 0;font-size:11px;color:#9a3412;">' +
      t(
        'Toca un resumen para ir a su gráfica. Ahí ves el detalle día a día (helada → sección Helada; suelo → Temperatura del suelo; pico → Calor y radiación).',
        'Tap a summary to jump to its chart. Day-by-day detail is there (frost → Frost; soil → Soil temperature; peak → Heat and radiation).'
      ) +
      '</p>'
    );
  }

  function chip(label, value, detail, color, bg, sectionId) {
    var detailHtml = detail
      ? '<span style="font-size:11px;line-height:1.35;font-weight:500;color:#57534e;max-width:220px;">' +
        escapeHtml(detail) +
        '</span>'
      : '';
    var tag = sectionId ? 'button' : 'span';
    var attrs = sectionId
      ? ' type="button" class="np-thermal-summary-chip" data-thermal-jump="' +
        escapeHtml(sectionId) +
        '" style="display:inline-flex;flex-direction:column;gap:3px;padding:8px 12px;border-radius:8px;background:' +
        bg +
        ';border:1px solid ' +
        color +
        '55;min-width:140px;max-width:260px;text-align:left;cursor:pointer;font:inherit;"'
      : ' style="display:inline-flex;flex-direction:column;gap:3px;padding:8px 12px;border-radius:8px;background:' +
        bg +
        ';border:1px solid ' +
        color +
        '33;min-width:140px;max-width:260px;"';
    return (
      '<' +
      tag +
      attrs +
      '>' +
      '<span style="font-size:11px;font-weight:600;color:' +
      color +
      ';">' +
      escapeHtml(label) +
      '</span>' +
      '<span style="font-size:14px;font-weight:700;color:#111827;">' +
      escapeHtml(value) +
      '</span>' +
      detailHtml +
      '</' +
      tag +
      '>'
    );
  }

  function bindThermalSummaryJumps(root) {
    var box = root || document.getElementById('thermal-results');
    if (!box || box.getAttribute('data-thermal-jump-bound') === '1') return;
    box.setAttribute('data-thermal-jump-bound', '1');
    box.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-thermal-jump]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-thermal-jump');
      var sec = id ? document.getElementById(id) : null;
      if (!sec) return;
      try {
        if (sec.tagName === 'DETAILS') sec.open = true;
      } catch (eOpen) {}
      try {
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (eScroll) {
        sec.scrollIntoView(true);
      }
    });
  }

  function sectionShell(id, title, summaryHtml, chartHtml, tableHtml, open) {
    return (
      '<details class="thermal-section" id="' +
      id +
      '" ' +
      (open ? 'open' : '') +
      ' style="background:#fff;border:1px solid #fed7aa;border-radius:12px;margin-bottom:14px;overflow:hidden;">' +
      '<summary style="cursor:pointer;padding:14px 16px;font-weight:600;color:#9a3412;background:#fff7ed;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
      '<span>' +
      title +
      '</span>' +
      '<span style="font-size:12px;font-weight:500;color:#7c2d12;">' +
      summaryHtml +
      '</span>' +
      '</summary>' +
      '<div style="padding:16px;">' +
      chartHtml +
      tableHtml +
      '</div></details>'
    );
  }

  function buildSoilTable(rows) {
    var cols = DEPTHS.slice();
    var head =
      '<tr><th style="padding:6px;border:1px solid #fed7aa;">' +
      t('Hora', 'Hour') +
      '</th>' +
      cols
        .map(function (d) {
          return (
            '<th style="padding:6px;border:1px solid #fed7aa;color:' +
            d.color +
            ';">' +
            depthLabel(d.cm) +
            '</th>'
          );
        })
        .join('') +
      '<th style="padding:6px;border:1px solid #fed7aa;">' +
      t('vs rango', 'vs range') +
      '</th></tr>';
    var body = (rows || [])
      .slice(0, 500)
      .map(function (r) {
        var soil = numOrNull(r.soil0);
        var zone =
          soil == null
            ? '—'
            : soil < SOIL_REF_LO
              ? t('bajo', 'low')
              : soil > SOIL_REF_HI
                ? t('alto', 'high')
                : t('en rango', 'in range');
        return (
          '<tr><td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          String(r.at || '').replace('T', ' ').slice(0, 16) +
          '</td>' +
          cols
            .map(function (d) {
              return (
                '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
                fmtTempNum(r[d.key]) +
                '</td>'
              );
            })
            .join('') +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          zone +
          '</td></tr>'
        );
      })
      .join('');
    return (
      '<details style="margin-top:12px;">' +
      '<summary style="cursor:pointer;font-size:13px;font-weight:600;color:#7c2d12;">📋 ' +
      t('Tabla de temperaturas de suelo', 'Soil temperature table') +
      '</summary>' +
      '<div style="overflow:auto;max-height:320px;margin-top:8px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead>' +
      head +
      '</thead><tbody>' +
      body +
      '</tbody></table></div></details>'
    );
  }

  function buildFrostTable(nightRows, frostEvents, stats) {
    var eventsHtml =
      '<p style="margin:0 0 8px 0;font-size:13px;color:#7c2d12;">' +
      t('Mínima del aire:', 'Air minimum:') +
      ' <strong>' +
      fmtTemp(stats.minAir) +
      '</strong>' +
      (stats.minAirAt
        ? ' · ' + t('hora', 'time') + ' ' + String(stats.minAirAt).replace('T', ' ').slice(0, 16)
        : '') +
      ' · ' +
      t('Horas ≤ umbral de helada:', 'Hours ≤ frost threshold:') +
      ' <strong>' +
      stats.frostHours +
      '</strong> (≤ ' +
      fmtTemp(FROST_THRESHOLD, 0) +
      ')</p>';
    if (frostEvents && frostEvents.length) {
      eventsHtml +=
        '<p style="margin:0 0 8px 0;font-size:12px;color:#92400e;">' +
        t('Episodios de helada:', 'Frost episodes:') +
        ' ' +
        frostEvents.length +
        '</p>';
    }
    var head =
      '<tr>' +
      [
        t('Hora', 'Hour'),
        t('Aire', 'Air') + ' (' + tempSymbol() + ')',
        t('Punto de rocío', 'Dew point') + ' (' + tempSymbol() + ')',
        t('Viento', 'Wind'),
        t('Nubosidad', 'Cloud cover'),
        t('Suelo superficie', 'Surface soil') + ' (' + depthLabel(0) + ')'
      ]
        .map(function (h) {
          return '<th style="padding:6px;border:1px solid #fecaca;">' + h + '</th>';
        })
        .join('') +
      '</tr>';
    var body = (nightRows || [])
      .slice(0, 300)
      .map(function (r) {
        return (
          '<tr>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          String(r.at || '').replace('T', ' ').slice(0, 16) +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          fmtTempNum(r.airTemp) +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          fmtTempNum(r.dewPoint) +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          fmtWind(r.windSpeed) +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          (r.cloudCover != null ? Math.round(r.cloudCover) + ' %' : '—') +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fecaca;text-align:center;">' +
          fmtTempNum(r.soil0) +
          '</td></tr>'
        );
      })
      .join('');
    return (
      eventsHtml +
      '<p style="margin:0 0 8px 0;font-size:12px;color:#78716c;">' +
      t(
        'Suelo a 0 cm = referencia de superficie, no temperatura de hoja.',
        '0 cm soil = surface reference, not leaf temperature.'
      ) +
      '</p>' +
      '<details style="margin-top:8px;">' +
      '<summary style="cursor:pointer;font-size:13px;font-weight:600;color:#991b1b;">📋 ' +
      t('Detalle nocturno (aire ≤ umbral de helada)', 'Night detail (air ≤ frost threshold)') +
      ' (≤ ' +
      fmtTemp(FROST_THRESHOLD, 0) +
      ')</summary>' +
      '<div style="overflow:auto;max-height:280px;margin-top:8px;">' +
      (body
        ? '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead>' +
          head +
          '</thead><tbody>' +
          body +
          '</tbody></table>'
        : '<p style="font-size:13px;color:#64748b;">' +
          t('Sin horas de helada en el periodo.', 'No frost hours in the period.') +
          '</p>') +
      '</div></details>'
    );
  }

  function buildHeatTable(rows) {
    var head =
      '<tr><th style="padding:6px;border:1px solid #fed7aa;">' +
      t('Hora', 'Hour') +
      '</th><th style="padding:6px;border:1px solid #fed7aa;">' +
      t('T aire', 'Air T') +
      ' (' +
      tempSymbol() +
      ')</th><th style="padding:6px;border:1px solid #fed7aa;">' +
      t('Radiación', 'Radiation') +
      ' (W/m²)</th></tr>';
    var body = (rows || [])
      .slice(0, 500)
      .map(function (r) {
        return (
          '<tr><td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          String(r.at || '').replace('T', ' ').slice(0, 16) +
          '</td><td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          fmtTempNum(r.airTemp) +
          '</td><td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          (r.shortwaveRadiationWm2 != null ? Math.round(r.shortwaveRadiationWm2) : '—') +
          '</td></tr>'
        );
      })
      .join('');
    return (
      '<details style="margin-top:12px;">' +
      '<summary style="cursor:pointer;font-size:13px;font-weight:600;color:#7c2d12;">📋 ' +
      t('Tabla aire / radiación', 'Air / radiation table') +
      '</summary>' +
      '<div style="overflow:auto;max-height:280px;margin-top:8px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead>' +
      head +
      '</thead><tbody>' +
      body +
      '</tbody></table></div></details>'
    );
  }

  function buildPeriodSummaryTable(periodRows) {
    if (!periodRows || !periodRows.length) return '';
    var head =
      '<tr>' +
      [
        t('Periodo', 'Period'),
        t('T mín aire', 'Min air T') + ' (' + tempSymbol() + ')',
        t('H helada', 'Frost h'),
        t('Suelo bajo', 'Soil low'),
        t('Suelo alto', 'Soil high'),
        t('Pico rad.', 'Peak rad.')
      ]
        .map(function (h) {
          return '<th style="padding:6px;border:1px solid #fed7aa;">' + h + '</th>';
        })
        .join('') +
      '</tr>';
    var body = periodRows
      .map(function (r) {
        return (
          '<tr>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          r.period +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          fmtTempNum(r.minAir) +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          r.frostHours +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          r.soilHoursBelow +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          r.soilHoursAbove +
          '</td>' +
          '<td style="padding:5px;border:1px solid #fed7aa;text-align:center;">' +
          (r.peakRad != null ? Math.round(r.peakRad) : '—') +
          '</td></tr>'
        );
      })
      .join('');
    return (
      '<details open style="margin-top:8px;">' +
      '<summary style="cursor:pointer;font-size:13px;font-weight:600;color:#7c2d12;">📋 ' +
      t('Resumen por periodo', 'Period summary') +
      '</summary>' +
      '<div style="overflow:auto;max-height:320px;margin-top:8px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead>' +
      head +
      '</thead><tbody>' +
      body +
      '</tbody></table></div></details>'
    );
  }

  function renderResults(result) {
    var box = document.getElementById('thermal-results');
    if (!box || !result) return;
    destroyCharts();
    var rows = result.hourlyRows || [];
    // Recalcular siempre: chips con días/horarios aunque la serie guardada sea anterior.
    var stats = rows.length ? analyzeRows(rows) : result.stats || analyzeRows([]);
    if (result) result.stats = stats;
    var granularity = (result.meta && result.meta.granularity) || 'hourly';
    var periodRows = result.periodRows || [];
    var showHourlyCharts = granularity === 'hourly' || rows.length <= 24 * 10;
    var daySpan = countUniqueDates(rows);
    /** Curvas hora-a-hora multi-día: siempre scroll ancho (también si la vista no es "Hora"). */
    var paintHourlyCurves =
      granularity === 'hourly' || (showHourlyCharts && daySpan > 1 && rows.length > 24);
    var scrollW = paintHourlyCurves
      ? hourlyScrollWidth(rows, 'hourly')
      : hourlyScrollWidth(rows, granularity);
    var hourlyScroll = paintHourlyCurves && daySpan > 1;
    var scrollHint = hourlyScroll
      ? t(
          'Cada día ~completo (00:00–23:59). Desplaza con la barra / trackpad DENTRO de esta gráfica (la página no se ensancha).',
          'Each day almost full (00:00–23:59). Scroll with the bar / trackpad INSIDE this chart (the page width stays put).'
        )
      : '';

    var frostHourlyMode = !!(hourlyScroll || granularity === 'hourly' || paintHourlyCurves);
    var frostLegendItems = frostHourlyMode
      ? [
          { label: t('T aire', 'Air T') + ' (' + tempSymbol() + ')', color: '#1d4ed8' },
          { label: t('Punto de rocío', 'Dew point'), color: '#0ea5e9', dashed: true },
          {
            label: t('Suelo superficie', 'Surface soil') + ' (' + depthLabel(0) + ')',
            color: '#ea580c'
          },
          {
            label: t('Umbral helada', 'Frost threshold') + ' ' + fmtTemp(FROST_THRESHOLD, 0),
            color: '#b91c1c',
            dashed: true
          }
        ]
      : [
          {
            label: t('Horas ≤ umbral helada', 'Hours ≤ frost threshold'),
            color: 'rgba(185, 28, 28, 0.75)'
          },
          { label: t('T mín aire', 'Min air T') + ' (' + tempSymbol() + ')', color: '#1d4ed8' }
        ];
    var heatLegendItems = [
      { label: t('T aire', 'Air T') + ' (' + tempSymbol() + ')', color: '#c2410c' },
      { label: t('Radiación (W/m²)', 'Radiation (W/m²)'), color: '#ca8a04' }
    ];

    var soilChart =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">' +
      '<span style="font-size:13px;color:#7c2d12;">' +
      t(
        'Curvas por profundidad · horas bajo/sobre el rango en superficie (0 cm)',
        'Depth curves · hours below/above range at surface (0 cm)'
      ) +
      '</span>' +
      '<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:600;">' +
      t('Rango de referencia:', 'Reference range:') +
      ' ' +
      soilRefRangeLabel() +
      '</span></div>' +
      chartViewportHtml(
        'thermal-chart-soil',
        scrollW,
        HOURLY_CHART_HEIGHT,
        scrollHint,
        hourlyScroll,
        soilDepthLegendItems()
      );

    var frostChart =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">' +
      '<span style="font-size:13px;color:#7c2d12;">' +
      t(
        'Si las curvas quedan por encima de la franja roja, no hubo horas de helada en el periodo.',
        'If the curves stay above the red band, there were no frost hours in the period.'
      ) +
      '</span>' +
      '<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:' +
      (stats.frostHours > 0 ? '#fee2e2' : '#dcfce7') +
      ';color:' +
      (stats.frostHours > 0 ? '#b91c1c' : '#166534') +
      ';font-size:12px;font-weight:600;">' +
      (stats.frostHours > 0
        ? t('Con helada', 'Frost present') + ': ' + stats.frostHours + ' h'
        : t('Sin helada', 'No frost') + ' · ' + t('mín', 'min') + ' ' + fmtTemp(stats.minAir)) +
      '</span></div>' +
      chartViewportHtml(
        'thermal-chart-frost',
        paintHourlyCurves || granularity === 'hourly'
          ? scrollW
          : Math.max(640, (periodRows.length || 1) * 56),
        280,
        hourlyScroll ? scrollHint : '',
        hourlyScroll,
        frostLegendItems
      );

    var heatChart =
      chartViewportHtml(
        'thermal-chart-heat',
        scrollW,
        HOURLY_CHART_HEIGHT,
        scrollHint,
        hourlyScroll,
        heatLegendItems,
        STICKY_HEAT_AXIS_W
      ) +
      '<p style="margin:8px 0 0;font-size:13px;color:#7c2d12;">' +
      t('Pico de radiación (no se suman watts):', 'Peak radiation (watts are not summed):') +
      ' <strong>' +
      (stats.peakRad != null ? Math.round(stats.peakRad) + ' W/m²' : '—') +
      '</strong>' +
      (stats.peakRadAt
        ? ' · ' + String(stats.peakRadAt).replace('T', ' ').slice(0, 16)
        : '') +
      '</p>';

    var periodTable = granularity !== 'hourly' ? buildPeriodSummaryTable(periodRows) : '';

    box.innerHTML =
      summaryChipsHtml(stats) +
      sectionShell(
        'thermal-sec-soil',
        '🌡️ ' + t('Temperatura del suelo', 'Soil temperature'),
        stats.soilHoursBelow +
          ' h ' +
          t('bajo', 'low') +
          ' · ' +
          stats.soilHoursAbove +
          ' h ' +
          t('alto', 'high'),
        soilChart,
        buildSoilTable(showHourlyCharts ? rows : rows.slice(0, 120)) + periodTable,
        true
      ) +
      sectionShell(
        'thermal-sec-frost',
        '❄️ ' + t('Helada', 'Frost'),
        stats.frostHours +
          ' h ≤ ' +
          fmtTemp(FROST_THRESHOLD, 0) +
          ' · ' +
          t('mín', 'min') +
          ' ' +
          fmtTemp(stats.minAir),
        frostChart,
        buildFrostTable(stats.nightFrostDetails, stats.frostEvents, stats),
        true
      ) +
      sectionShell(
        'thermal-sec-heat',
        '☀️ ' + t('Calor y radiación', 'Heat and radiation'),
        stats.peakRad != null ? Math.round(stats.peakRad) + ' W/m² ' + t('pico', 'peak') : '—',
        heatChart,
        buildHeatTable(showHourlyCharts ? rows : rows.slice(0, 120)),
        true
      );

    constrainThermalScrollports();
    bindThermalSummaryJumps(box);
    loadChartJs(function (ok) {
      if (!ok || !w.Chart) return;
      constrainThermalScrollports();
      paintSoilChart(rows, granularity, scrollW, hourlyScroll);
      paintFrostChart(rows, periodRows, granularity, scrollW, hourlyScroll);
      paintHeatChart(rows, granularity, scrollW, hourlyScroll);
      constrainThermalScrollports();
      try {
        w.requestAnimationFrame(function () {
          constrainThermalScrollports();
        });
      } catch (eRaf) {}
    });
  }

  function paintSoilChart(rows, granularity, scrollW, hourlyScroll) {
    var canvas = document.getElementById('thermal-chart-soil');
    if (!canvas || !w.Chart) return;
    var dayCount = countUniqueDates(rows);
    var isMulti = dayCount > 1;
    hourlyScroll = !!hourlyScroll;
    var widthPx = hourlyScroll
      ? scrollW || hourlyScrollWidth(rows, 'hourly')
      : canvas.parentElement
        ? canvas.parentElement.clientWidth || 640
        : 640;
    var heightPx = HOURLY_CHART_HEIGHT - 12;
    lockThermalCanvasSize(canvas, widthPx, heightPx);
    var labels = rows.map(function (r) {
      return hourLabel(r.at, isMulti || granularity === 'hourly' || hourlyScroll);
    });
    var loDisp = fromSiTemp(SOIL_REF_LO);
    var hiDisp = fromSiTemp(SOIL_REF_HI);
    var datasets = DEPTHS.map(function (d) {
      return {
        label: depthLabel(d.cm),
        data: rows.map(function (r) {
          return fromSiTemp(r[d.key]);
        }),
        borderColor: d.color,
        backgroundColor: d.color,
        borderWidth: 2,
        pointRadius: rows.length > 48 ? 0 : 2,
        tension: 0.25,
        spanGaps: true,
        fill: false
      };
    });
    if (!datasets.length) return;
    var chart = new w.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: { labels: labels, datasets: datasets },
      plugins: [
        soilBandPlugin(),
        dayBoundaryPlugin(labels, hourlyScroll),
        stickyYAxisPlugin('thermal-chart-soil', ['y'], hourlyScroll)
      ],
      options: {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text:
              t('Temperatura del suelo', 'Soil temperature') +
              (granularity === 'hourly'
                ? ' · ' + t('hora a hora', 'hour by hour')
                : '') +
              (hourlyScroll
                ? ' · ' + dayCount + ' ' + t('días', 'days')
                : '')
          },
          tooltip: {
            callbacks: {
              afterBody: function () {
                return [
                  t('Rango de referencia', 'Reference range') + ': ' + soilRefRangeLabel()
                ];
              }
            }
          }
        },
        scales: {
          x: multiDayXScaleOpts(labels, hourlyScroll, isMulti, dayCount),
          y: {
            title: { display: !hourlyScroll, text: tempSymbol() },
            ticks: { display: !hourlyScroll },
            afterFit: hourlyScroll
              ? function (axis) {
                  axis.width = 10;
                }
              : undefined,
            suggestedMin:
              loDisp != null ? Math.min(fromSiTemp(10), loDisp - (isUs() ? 8 : 4)) : undefined,
            suggestedMax:
              hiDisp != null ? Math.max(fromSiTemp(30), hiDisp + (isUs() ? 4 : 2)) : undefined
          }
        }
      }
    });
    lockThermalCanvasSize(canvas, widthPx, heightPx);
    redrawThermalChart(chart);
    if (hourlyScroll) paintStickyYAxis(chart, 'thermal-chart-soil', ['y']);
    chartInstances.push(chart);
  }

  function paintFrostChart(rows, periodRows, granularity, scrollW, hourlyScroll) {
    var canvas = document.getElementById('thermal-chart-frost');
    if (!canvas || !w.Chart) return;
    hourlyScroll = !!hourlyScroll;
    if (!hourlyScroll && granularity !== 'hourly' && periodRows && periodRows.length) {
      var chartP = new w.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: periodRows.map(function (r) {
            return r.period;
          }),
          datasets: [
            {
              label: t('Horas ≤ umbral helada', 'Hours ≤ frost threshold'),
              data: periodRows.map(function (r) {
                return r.frostHours;
              }),
              backgroundColor: 'rgba(185, 28, 28, 0.75)'
            },
            {
              label: t('T mín aire', 'Min air T') + ' (' + tempSymbol() + ')',
              data: periodRows.map(function (r) {
                return fromSiTemp(r.minAir);
              }),
              type: 'line',
              borderColor: '#1d4ed8',
              backgroundColor: '#1d4ed8',
              yAxisID: 'yTemp',
              tension: 0.2,
              pointRadius: 3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { title: { display: true, text: t('Horas', 'Hours') }, beginAtZero: true },
            yTemp: {
              position: 'right',
              title: { display: true, text: tempSymbol() },
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
      chartInstances.push(chartP);
      return;
    }
    var dayCount = countUniqueDates(rows);
    var isMulti = dayCount > 1;
    var widthPx = hourlyScroll
      ? scrollW || hourlyScrollWidth(rows, 'hourly')
      : canvas.parentElement
        ? canvas.parentElement.clientWidth || 640
        : 640;
    var frostLabels = rows.map(function (r) {
      return hourLabel(r.at, isMulti || granularity === 'hourly' || hourlyScroll);
    });
    var frostLine = fromSiTemp(FROST_THRESHOLD);
    var frostPad = isUs() ? 4 : 2;
    var yVals = [];
    rows.forEach(function (r) {
      var a = fromSiTemp(r.airTemp);
      var d = fromSiTemp(r.dewPoint);
      var s = fromSiTemp(r.soil0);
      if (a != null) yVals.push(a);
      if (d != null) yVals.push(d);
      if (s != null) yVals.push(s);
    });
    var dataMin = yVals.length ? Math.min.apply(null, yVals) : frostLine;
    var dataMax = yVals.length ? Math.max.apply(null, yVals) : frostLine + 10;
    // Siempre incluir el umbral con aire debajo, para que la “línea de helada” no quede pegada al borde.
    var yMin = Math.min(dataMin, frostLine) - frostPad;
    // Aire extra arriba: la escala sigue el máximo real, y el número de arriba no queda pegado al borde.
    var yMax = Math.max(dataMax, frostLine + frostPad) + frostPad + (isUs() ? 2 : 1);
    var heightPxFrost = 268;
    lockThermalCanvasSize(canvas, widthPx, heightPxFrost);
    var chart = new w.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: frostLabels,
        datasets: [
          {
            label: t('T aire', 'Air T') + ' (' + tempSymbol() + ')',
            data: rows.map(function (r) {
              return fromSiTemp(r.airTemp);
            }),
            borderColor: '#1d4ed8',
            backgroundColor: '#1d4ed8',
            borderWidth: 2,
            pointRadius: rows.length > 48 ? 0 : 2,
            tension: 0.25,
            fill: false
          },
          {
            label: t('Punto de rocío', 'Dew point'),
            data: rows.map(function (r) {
              return fromSiTemp(r.dewPoint);
            }),
            borderColor: '#0ea5e9',
            borderDash: [4, 3],
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.25,
            fill: false
          },
          {
            label:
              t('Suelo superficie', 'Surface soil') + ' (' + depthLabel(0) + ')',
            data: rows.map(function (r) {
              return fromSiTemp(r.soil0);
            }),
            borderColor: '#ea580c',
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.25,
            fill: false
          }
        ]
      },
      options: {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 12, bottom: 2, left: 0, right: 6 } },
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: multiDayXScaleOpts(frostLabels, hourlyScroll, isMulti, dayCount),
          y: {
            title: { display: !hourlyScroll, text: tempSymbol() },
            min: yMin,
            max: yMax,
            afterFit: hourlyScroll
              ? function (axis) {
                  axis.width = 10;
                }
              : undefined,
            ticks: {
              display: !hourlyScroll,
              callback: function (v) {
                return Number(v).toFixed(0);
              }
            }
          }
        }
      },
      plugins: [
        dayBoundaryPlugin(frostLabels, hourlyScroll),
        frostThresholdPlugin(frostLine),
        stickyYAxisPlugin('thermal-chart-frost', ['y'], hourlyScroll)
      ]
    });
    lockThermalCanvasSize(canvas, widthPx, heightPxFrost);
    redrawThermalChart(chart);
    if (hourlyScroll) paintStickyYAxis(chart, 'thermal-chart-frost', ['y']);
    chartInstances.push(chart);
  }

  function paintHeatChart(rows, granularity, scrollW, hourlyScroll) {
    var canvas = document.getElementById('thermal-chart-heat');
    if (!canvas || !w.Chart) return;
    var dayCount = countUniqueDates(rows);
    var isMulti = dayCount > 1;
    hourlyScroll = !!hourlyScroll;
    var widthPx = hourlyScroll
      ? scrollW || hourlyScrollWidth(rows, 'hourly')
      : canvas.parentElement
        ? canvas.parentElement.clientWidth || 640
        : 640;
    var heightPx = HOURLY_CHART_HEIGHT - 12;
    lockThermalCanvasSize(canvas, widthPx, heightPx);
    var heatLabels = rows.map(function (r) {
      return hourLabel(r.at, isMulti || granularity === 'hourly' || hourlyScroll);
    });
    var chart = new w.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: heatLabels,
        datasets: [
          {
            label: t('T aire', 'Air T') + ' (' + tempSymbol() + ')',
            data: rows.map(function (r) {
              return fromSiTemp(r.airTemp);
            }),
            borderColor: HEAT_TEMP_COLOR,
            backgroundColor: HEAT_TEMP_COLOR,
            yAxisID: 'yTemp',
            borderWidth: 2,
            pointRadius: rows.length > 48 ? 0 : 2,
            tension: 0.25,
            fill: false
          },
          {
            label: t('Radiación (W/m²)', 'Radiation (W/m²)'),
            data: rows.map(function (r) {
              return numOrNull(r.shortwaveRadiationWm2);
            }),
            borderColor: '#ca8a04',
            backgroundColor: 'rgba(250, 204, 21, 0.18)',
            yAxisID: 'yRad',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.2,
            fill: true
          }
        ]
      },
      options: {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text:
              t('Aire y radiación solar', 'Air and solar radiation') +
              (hourlyScroll
                ? ' · ' + dayCount + ' ' + t('días', 'days')
                : granularity
                  ? ' · ' + granularity
                  : '')
          }
        },
        scales: {
          x: multiDayXScaleOpts(heatLabels, hourlyScroll, isMulti, dayCount),
          yTemp: {
            type: 'linear',
            position: 'left',
            weight: 1,
            title: { display: !hourlyScroll, text: tempSymbol(), color: HEAT_TEMP_COLOR },
            ticks: { display: !hourlyScroll, color: HEAT_TEMP_COLOR },
            border: { color: HEAT_TEMP_COLOR },
            afterFit: hourlyScroll
              ? function (axis) {
                  axis.width = 10;
                }
              : undefined
          },
          yRad: {
            type: 'linear',
            position: 'left',
            weight: 2,
            title: { display: !hourlyScroll, text: 'W/m²', color: HEAT_RAD_COLOR },
            ticks: { display: !hourlyScroll, color: HEAT_RAD_COLOR },
            border: { color: HEAT_RAD_COLOR },
            grid: { drawOnChartArea: false },
            beginAtZero: true,
            afterFit: hourlyScroll
              ? function (axis) {
                  axis.width = 0;
                }
              : undefined
          }
        }
      },
      plugins: [
        dayBoundaryPlugin(heatLabels, hourlyScroll),
        stickyYAxisPlugin('thermal-chart-heat', ['yRad', 'yTemp'], hourlyScroll)
      ]
    });
    lockThermalCanvasSize(canvas, widthPx, heightPx);
    redrawThermalChart(chart);
    if (hourlyScroll) paintStickyYAxis(chart, 'thermal-chart-heat', ['yRad', 'yTemp']);
    chartInstances.push(chart);
  }

  async function fetchThermalRiskSeries(evt) {
    var loc = getLocation();
    if (!loc || loc.lat == null || loc.lng == null) {
      alert('⚠️ ' + t('Primero agrega un polígono en Ubicación.', 'First add a polygon in Location.'));
      return;
    }
    var granularityEl = document.getElementById('thermal-range-granularity');
    var startEl = document.getElementById('thermal-range-start');
    var endEl = document.getElementById('thermal-range-end');
    var statusEl = document.getElementById('thermal-status');
    var granularity = granularityEl ? granularityEl.value : 'hourly';
    var startDate = dateToIso(startEl ? startEl.value : '');
    var endDate = dateToIso(endEl ? endEl.value : '');
    if (!startDate || !endDate) {
      alert('⚠️ ' + t('Selecciona fecha inicio y fin.', 'Select start and end dates.'));
      return;
    }
    if (compareIso(startDate, endDate) > 0) {
      alert(
        '⚠️ ' +
          t(
            'La fecha inicio debe ser menor o igual a la fecha fin.',
            'Start date must be before or equal to end date.'
          )
      );
      return;
    }
    var forecastMax = forecastMaxIso();
    if (compareIso(endDate, forecastMax) > 0) {
      var go = w.confirm(
        t(
          'Aviso: el pronóstico confiable llega ~hasta ' +
            forecastMax +
            ' (hoy + 7 días).\n\n¿Continuar con lo disponible?',
          'Notice: reliable forecast goes ~to ' +
            forecastMax +
            ' (today + 7 days).\n\nContinue with whatever is available?'
        )
      );
      if (!go) return;
    }

    var depthEnabled = allDepthsEnabled();
    var btn = evt && evt.target ? evt.target : document.getElementById('thermal-btn-fetch');
    var original = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ ' + t('Descargando...', 'Downloading...');
    }
    if (statusEl) {
      statusEl.textContent = t('Consultando Open-Meteo…', 'Querying Open-Meteo…');
    }
    try {
      loadChartJs(function () {});
      var hourlyRows = await fetchThermalHourlyRows(loc.lat, loc.lng, startDate, endDate);
      if (!hourlyRows.length) {
        throw new Error(t('Sin datos para ese rango.', 'No data for that range.'));
      }
      var stats = analyzeRows(hourlyRows);
      var periodRows = aggregateByPeriod(hourlyRows, granularity);
      var result = {
        meta: {
          granularity: granularity,
          startDate: startDate,
          endDate: endDate,
          generatedAt: new Date().toISOString(),
          location: { lat: loc.lat, lng: loc.lng },
          sampleHours: hourlyRows.length,
          soilRefLo: SOIL_REF_LO,
          soilRefHi: SOIL_REF_HI
        },
        hourlyRows: hourlyRows,
        periodRows: periodRows,
        stats: stats,
        depthEnabled: depthEnabled
      };
      var state = ensureState();
      if (state) {
        state.rangeState = {
          granularity: granularity,
          startDate: startDate,
          endDate: endDate
        };
        state.depthEnabled = depthEnabled;
        // Guardar serie completa en el proyecto (como VPD currentRangeTable).
        state.lastResult = cloneThermalResult(result);
      }
      sessionLastResult = result;
      sessionProjectId = currentProjectId();
      var savedLocal = persistThermalRiskSafe();
      var boxAfter = document.getElementById('thermal-results');
      if (boxAfter) boxAfter.removeAttribute('data-thermal-restored');
      renderResults(result);
      if (boxAfter) boxAfter.setAttribute('data-thermal-restored', '1');
      setThermalStatusReady(hourlyRows.length, startDate, endDate, savedLocal);
    } catch (e) {
      console.error('fetchThermalRiskSeries:', e);
      var errMsg = e && e.message ? String(e.message) : t('Error de red', 'Network error');
      if (statusEl) statusEl.textContent = '❌ ' + errMsg;
      alert(
        '❌ ' +
          t('No se pudo descargar la serie de riesgo térmico.', 'Could not download thermal risk series.') +
          '\n\n' +
          errMsg
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = original || '⬇️ ' + t('Descargar serie', 'Download series');
      }
    }
  }

  function cloneThermalResult(result) {
    if (!result) return null;
    try {
      return JSON.parse(JSON.stringify(result));
    } catch (e) {
      return result;
    }
  }

  function persistThermalRiskSafe() {
    ensureState();
    var state = ensureState();
    var full =
      sessionLastResult && sessionLastResult.hourlyRows && sessionLastResult.hourlyRows.length
        ? sessionLastResult
        : state && state.lastResult && state.lastResult.hourlyRows && state.lastResult.hourlyRows.length
          ? state.lastResult
          : null;
    var seriesOk = false;
    if (full) {
      seriesOk = saveThermalSeriesLocal(full);
      if (state) {
        // En el JSON del proyecto solo meta/resumen: la serie completa vive en la clave local.
        state.rangeState = {
          granularity: (full.meta && full.meta.granularity) || (state.rangeState && state.rangeState.granularity) || 'hourly',
          startDate: (full.meta && full.meta.startDate) || (state.rangeState && state.rangeState.startDate) || '',
          endDate: (full.meta && full.meta.endDate) || (state.rangeState && state.rangeState.endDate) || ''
        };
        state.depthEnabled = allDepthsEnabled();
        state.lastResult = slimThermalLastResultForProject(full);
      }
    }
    if (typeof w.persistClimateAnalysis === 'function') {
      try {
        w.persistClimateAnalysis();
      } catch (ePersist) {
        console.warn('persistClimateAnalysis thermalRisk', ePersist);
      }
    }
    // Memoria de sesión sigue con la serie completa para no re-descargar en esta pestaña.
    if (state && full) state.lastResult = full;
    if (full) sessionLastResult = full;
    if (full && !seriesOk) {
      try {
        alert(
          t(
            'No se pudo guardar la serie térmica en este navegador (poco espacio). Al recargar tendrás que descargarla otra vez.',
            'Could not save the thermal series in this browser (low storage). After reload you will need to download it again.'
          )
        );
      } catch (eAlert) {}
    }
    return seriesOk;
  }

  function setThermalStatusReady(hours, startDate, endDate, savedLocal) {
    var statusEl = document.getElementById('thermal-status');
    if (!statusEl) return;
    var saveNote =
      savedLocal === false
        ? t('no quedó guardada al recargar', 'not saved for reload')
        : t('guardada en este navegador', 'saved in this browser');
    statusEl.textContent =
      t('Serie lista:', 'Series ready:') +
      ' ' +
      hours +
      ' ' +
      t('horas', 'hours') +
      ' · ' +
      startDate +
      ' → ' +
      endDate +
      ' · ' +
      saveNote;
  }

  function applyThermalFormFromState(state) {
    if (!state) return;
    var rs = state.rangeState || (state.lastResult && state.lastResult.meta) || null;
    if (!rs) return;
    var gEl = document.getElementById('thermal-range-granularity');
    var startEl = document.getElementById('thermal-range-start');
    var endEl = document.getElementById('thermal-range-end');
    if (gEl && rs.granularity) gEl.value = rs.granularity;
    if (startEl && rs.startDate) startEl.value = rs.startDate;
    if (endEl && rs.endDate) endEl.value = rs.endDate;
  }

  function getPersistedThermalResult() {
    var local = loadThermalSeriesLocal();
    if (local) return local;
    var state = ensureState();
    if (!state || !state.lastResult) return null;
    if (state.lastResult.hourlyRows && state.lastResult.hourlyRows.length) {
      return state.lastResult;
    }
    return null;
  }

  function restoreThermalRiskIfNeeded() {
    var box = document.getElementById('thermal-results');
    if (!box) return;
    syncSessionToProject();
    var state = ensureState();
    var localSeries = loadThermalSeriesLocal();
    if (localSeries && localSeries.meta) {
      if (!state.rangeState) {
        state.rangeState = {
          granularity: localSeries.meta.granularity || 'hourly',
          startDate: localSeries.meta.startDate || '',
          endDate: localSeries.meta.endDate || ''
        };
      } else {
        if (!state.rangeState.startDate && localSeries.meta.startDate) {
          state.rangeState.startDate = localSeries.meta.startDate;
        }
        if (!state.rangeState.endDate && localSeries.meta.endDate) {
          state.rangeState.endDate = localSeries.meta.endDate;
        }
        if (!state.rangeState.granularity && localSeries.meta.granularity) {
          state.rangeState.granularity = localSeries.meta.granularity;
        }
      }
    }
    applyThermalFormFromState(state);

    var result = null;
    if (
      sessionLastResult &&
      sessionLastResult.hourlyRows &&
      sessionLastResult.hourlyRows.length &&
      (!sessionProjectId || sessionProjectId === currentProjectId())
    ) {
      result = sessionLastResult;
    } else {
      result = getPersistedThermalResult();
      if (result) {
        sessionLastResult = cloneThermalResult(result);
        sessionProjectId = currentProjectId();
        if (state) state.lastResult = sessionLastResult;
      }
    }

    if (!result || !result.hourlyRows || !result.hourlyRows.length) {
      if (state && state.lastResult && state.lastResult.stats && !box.innerHTML.trim()) {
        box.innerHTML =
          summaryChipsHtml(state.lastResult.stats) +
          '<p style="margin:8px 0 0;font-size:13px;color:#7c2d12;">' +
          t(
            'Quedó un resumen, pero no la serie horaria. Pulsa «Descargar serie» otra vez para guardar gráficas completas en este navegador.',
            'A summary remains, but not the hourly series. Press “Download series” again to save full charts in this browser.'
          ) +
          '</p>';
      }
      return;
    }

    if (box.getAttribute('data-thermal-restored') === '1' && box.innerHTML.trim()) return;
    box.setAttribute('data-thermal-restored', '1');
    renderResults(result);
    var meta = result.meta || {};
    setThermalStatusReady(
      result.hourlyRows.length,
      meta.startDate || '',
      meta.endDate || '',
      true
    );
  }

  /** No-op: se dejaron de ocultar profundidades; se muestran las 4 siempre. */
  function bindThermalDepthToggles() {}

  function thermalGranularityLabel(granularity, lang) {
    var g = String(granularity || '');
    if (lang === 'en') {
      if (g === 'hourly') return 'Hourly';
      if (g === 'weekly') return 'Weekly';
      if (g === 'monthly') return 'Monthly';
      if (g === 'yearly') return 'Yearly';
      return 'Daily';
    }
    if (g === 'hourly') return 'Hora';
    if (g === 'weekly') return 'Semanal';
    if (g === 'monthly') return 'Mensual';
    if (g === 'yearly') return 'Anual';
    return 'Diario';
  }

  function rowsFromThermalSeries(series) {
    if (!series || !Array.isArray(series.at) || !series.at.length) return [];
    return series.at.map(function (at, i) {
      return {
        at: at,
        date: String(at || '').slice(0, 10),
        airTemp: series.airTemp ? series.airTemp[i] : null,
        dewPoint: series.dewPoint ? series.dewPoint[i] : null,
        windSpeed: series.windSpeed ? series.windSpeed[i] : null,
        cloudCover: series.cloudCover ? series.cloudCover[i] : null,
        shortwaveRadiationWm2: series.shortwaveRadiationWm2 ? series.shortwaveRadiationWm2[i] : null,
        soil0: series.soil0 ? series.soil0[i] : null,
        soil6: series.soil6 ? series.soil6[i] : null,
        soil18: series.soil18 ? series.soil18[i] : null,
        soil54: series.soil54 ? series.soil54[i] : null
      };
    });
  }

  function thermalRowsOf(result) {
    if (!result || typeof result !== 'object') return [];
    if (Array.isArray(result.hourlyRows) && result.hourlyRows.length) return result.hourlyRows;
    return rowsFromThermalSeries(result.hourlySeries);
  }

  function thermalAirAndSoilExtremes(rows) {
    var maxAir = null;
    var maxAirAt = null;
    var soil = DEPTHS.map(function (depth) {
      return { depth: depth.label, min: null, minAt: null, max: null, maxAt: null };
    });
    (rows || []).forEach(function (row) {
      var air = numOrNull(row && row.airTemp);
      if (air != null && (maxAir == null || air > maxAir)) {
        maxAir = air;
        maxAirAt = row.at || null;
      }
      DEPTHS.forEach(function (depth, idx) {
        var value = numOrNull(row && row[depth.key]);
        if (value == null) return;
        var slot = soil[idx];
        if (slot.min == null || value < slot.min) {
          slot.min = value;
          slot.minAt = row.at || null;
        }
        if (slot.max == null || value > slot.max) {
          slot.max = value;
          slot.maxAt = row.at || null;
        }
      });
    });
    return { maxAir: maxAir, maxAirAt: maxAirAt, soil: soil };
  }

  function thermalWhen(at) {
    if (!at) return '';
    return String(at).replace('T', ' ').slice(0, 16);
  }

  /**
   * Bloque estático para el reporte PDF y el panel admin.
   * Usa el resumen guardado. Si hay serie horaria, completa mínima, máxima y suelo.
   */
  function getClimateThermalReportHtml(escapeHtml, opts) {
    opts = opts || {};
    var lang = opts.language === 'en' ? 'en' : 'es';
    var rt = function (es, en) {
      return lang === 'en' ? en : es;
    };
    var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) {
      return String(s == null ? '' : s);
    };
    var ca = opts.climateAnalysis;
    if (!ca) {
      var project = getProject();
      ca = project && project.climateAnalysis ? project.climateAnalysis : null;
    }
    var thermal = ca && ca.thermalRisk && typeof ca.thermalRisk === 'object' ? ca.thermalRisk : null;
    var result = thermal && thermal.lastResult && typeof thermal.lastResult === 'object' ? thermal.lastResult : null;
    if (!result && !opts.climateAnalysis) {
      result = loadThermalSeriesLocal();
    }
    if (!result) return '';
    var rows = thermalRowsOf(result);
    if (!rows.length && (!opts.climateAnalysis || opts.allowLocalSeries)) {
      var local = loadThermalSeriesLocal();
      if (local) {
        rows = thermalRowsOf(local);
        if ((!result.stats || !result.periodRows) && local.stats) {
          result = Object.assign({}, result, {
            stats: result.stats || local.stats,
            periodRows: result.periodRows || local.periodRows,
            meta: result.meta || local.meta
          });
        }
      }
    }
    var stats = rows.length ? analyzeRows(rows) : result.stats;
    if (!stats || typeof stats !== 'object') return '';
    var extras = rows.length ? thermalAirAndSoilExtremes(rows) : { maxAir: stats.maxAir, maxAirAt: stats.maxAirAt, soil: [] };
    var meta = result.meta || thermal.rangeState || {};
    var granularity = meta.granularity || (thermal.rangeState && thermal.rangeState.granularity) || '';
    var periodRows = rows.length
      ? aggregateByPeriod(rows, granularity || 'daily')
      : Array.isArray(result.periodRows)
        ? result.periodRows
        : [];

    var build = function () {
      var cell = 'padding:5px 6px;border:1px solid #e2e8f0;text-align:center;';
      var headCell = 'padding:6px;border:1px solid #e2e8f0;background:#f8fafc;';
      var html =
        '<div class="report-block"><div class="report-block-title">🌡️ ' +
        rt('Riesgo térmico', 'Thermal risk') +
        '</div>' +
        '<p style="margin:0 0 8px;font-size:13px;">' +
        '<strong>' + rt('Vista', 'View') + ':</strong> ' +
        esc(thermalGranularityLabel(granularity, lang)) +
        ' · ' +
        esc(meta.startDate || '—') +
        ' → ' +
        esc(meta.endDate || '—') +
        '</p>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;font-size:13px;margin:0 0 10px;">' +
        '<div><strong>' + rt('Mínima del aire', 'Air minimum') + ':</strong> ' + fmtTemp(stats.minAir) +
        (stats.minAirAt ? ' · ' + esc(thermalWhen(stats.minAirAt)) : '') +
        '</div>' +
        '<div><strong>' + rt('Máxima del aire', 'Air maximum') + ':</strong> ' + fmtTemp(extras.maxAir) +
        (extras.maxAirAt ? ' · ' + esc(thermalWhen(extras.maxAirAt)) : '') +
        '</div>' +
        '<div><strong>' + rt('Helada', 'Frost') + ':</strong> ' + (stats.frostHours || 0) + ' h ≤ ' + fmtTemp(FROST_THRESHOLD, 0) + '</div>' +
        '<div><strong>' + rt('Suelo bajo', 'Soil low') + ':</strong> ' + (stats.soilHoursBelow || 0) + ' h &lt; ' + fmtTemp(SOIL_REF_LO, 0) + '</div>' +
        '<div><strong>' + rt('Suelo alto', 'Soil high') + ':</strong> ' + (stats.soilHoursAbove || 0) + ' h &gt; ' + fmtTemp(SOIL_REF_HI, 0) + '</div>' +
        '<div><strong>' + rt('Pico de radiación', 'Peak radiation') + ':</strong> ' +
        (stats.peakRad != null ? Math.round(stats.peakRad) + ' W/m²' : '—') +
        (stats.peakRadAt ? ' · ' + esc(thermalWhen(stats.peakRadAt)) : '') +
        '</div></div>' +
        '<p style="margin:0 0 10px;font-size:12px;color:#64748b;">' +
        rt(
          'El calor se lee por el pico de radiación. Los watts no se suman.',
          'Heat is read from the radiation peak. Watts are not summed.'
        ) +
        '</p>';

      if (extras.soil && extras.soil.some(function (slot) { return slot.min != null || slot.max != null; })) {
        html +=
          '<div class="report-table-wrap"><table class="report-admin-table" style="font-size:11px;width:100%;border-collapse:collapse;"><thead><tr>' +
          '<th style="' + headCell + '">' + rt('Suelo', 'Soil') + '</th>' +
          '<th style="' + headCell + '">' + rt('Mínima', 'Minimum') + '</th>' +
          '<th style="' + headCell + '">' + rt('Máxima', 'Maximum') + '</th>' +
          '</tr></thead><tbody>' +
          extras.soil.map(function (slot) {
            return (
              '<tr><td style="' + cell + '">' + esc(slot.depth) + '</td>' +
              '<td style="' + cell + '">' + fmtTemp(slot.min) + '</td>' +
              '<td style="' + cell + '">' + fmtTemp(slot.max) + '</td></tr>'
            );
          }).join('') +
          '</tbody></table></div>';
      }

      if (periodRows.length && granularity !== 'hourly') {
        html +=
          '<p style="margin:12px 0 6px;font-size:13px;font-weight:600;">' + rt('Resumen por periodo', 'Period summary') + '</p>' +
          '<div class="report-table-wrap"><table class="report-admin-table" style="font-size:11px;width:100%;border-collapse:collapse;"><thead><tr>' +
          '<th style="' + headCell + '">' + rt('Periodo', 'Period') + '</th>' +
          '<th style="' + headCell + '">' + rt('T mín aire', 'Min air T') + '</th>' +
          '<th style="' + headCell + '">' + rt('H helada', 'Frost h') + '</th>' +
          '<th style="' + headCell + '">' + rt('Suelo bajo', 'Soil low') + '</th>' +
          '<th style="' + headCell + '">' + rt('Suelo alto', 'Soil high') + '</th>' +
          '<th style="' + headCell + '">' + rt('Pico rad.', 'Peak rad.') + '</th>' +
          '</tr></thead><tbody>' +
          periodRows.map(function (row) {
            return (
              '<tr><td style="' + cell + '">' + esc(row.period || '—') + '</td>' +
              '<td style="' + cell + '">' + fmtTempNum(row.minAir) + '</td>' +
              '<td style="' + cell + '">' + (row.frostHours != null ? row.frostHours : '—') + '</td>' +
              '<td style="' + cell + '">' + (row.soilHoursBelow != null ? row.soilHoursBelow : '—') + '</td>' +
              '<td style="' + cell + '">' + (row.soilHoursAbove != null ? row.soilHoursAbove : '—') + '</td>' +
              '<td style="' + cell + '">' + (row.peakRad != null ? Math.round(row.peakRad) : '—') + '</td></tr>'
            );
          }).join('') +
          '</tbody></table></div>';
      }

      var nights = Array.isArray(stats.nightFrostDetails) ? stats.nightFrostDetails.slice(0, 24) : [];
      if (nights.length) {
        html +=
          '<p style="margin:12px 0 6px;font-size:13px;font-weight:600;">' + rt('Helada nocturna', 'Night frost') + '</p>' +
          '<div class="report-table-wrap"><table class="report-admin-table" style="font-size:11px;width:100%;border-collapse:collapse;"><thead><tr>' +
          '<th style="' + headCell + '">' + rt('Hora', 'Hour') + '</th>' +
          '<th style="' + headCell + '">' + rt('Aire', 'Air') + '</th>' +
          '<th style="' + headCell + '">' + rt('Rocío', 'Dew point') + '</th>' +
          '<th style="' + headCell + '">' + rt('Viento', 'Wind') + '</th>' +
          '<th style="' + headCell + '">0 cm</th>' +
          '</tr></thead><tbody>' +
          nights.map(function (row) {
            return (
              '<tr><td style="' + cell + '">' + esc(thermalWhen(row.at)) + '</td>' +
              '<td style="' + cell + '">' + fmtTemp(row.airTemp) + '</td>' +
              '<td style="' + cell + '">' + fmtTemp(row.dewPoint) + '</td>' +
              '<td style="' + cell + '">' + fmtWind(row.windSpeed) + '</td>' +
              '<td style="' + cell + '">' + fmtTemp(row.soil0) + '</td></tr>'
            );
          }).join('') +
          '</tbody></table></div>';
      }
      html += '</div>';
      return html;
    };

    if (
      (opts.unit_system || opts.language) &&
      w.NpWaterClimateUI &&
      typeof w.NpWaterClimateUI.withUnitSystem === 'function' &&
      typeof w.NpWaterClimateUI.withLanguage === 'function'
    ) {
      var unit = opts.unit_system === 'us_customary' ? 'us_customary' : 'metric';
      return w.NpWaterClimateUI.withLanguage(lang, function () {
        return w.NpWaterClimateUI.withUnitSystem(unit, build);
      });
    }
    return build();
  }

  w.NpThermalRisk = {
    createClimateThermalRiskTabHTML: createClimateThermalRiskTabHTML,
    fetchThermalRiskSeries: fetchThermalRiskSeries,
    syncThermalRangeGranularityUi: syncThermalRangeGranularityUi,
    restoreThermalRiskIfNeeded: restoreThermalRiskIfNeeded,
    bindThermalDepthToggles: bindThermalDepthToggles,
    getClimateThermalReportHtml: getClimateThermalReportHtml,
    SOIL_REF_LO: SOIL_REF_LO,
    SOIL_REF_HI: SOIL_REF_HI
  };
  w.getClimateThermalReportHtml = getClimateThermalReportHtml;
  w.createClimateThermalRiskTabHTML = createClimateThermalRiskTabHTML;
  w.fetchThermalRiskSeries = fetchThermalRiskSeries;
  w.syncThermalRangeGranularityUi = syncThermalRangeGranularityUi;
  w.restoreThermalRiskIfNeeded = restoreThermalRiskIfNeeded;
  w.bindThermalDepthToggles = bindThermalDepthToggles;
})(typeof window !== 'undefined' ? window : this);
