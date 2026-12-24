/**
 * Lectura Satelital — histórico por periodos (quincenal/mensual) del predio.
 * Combina NDVI/NDMI/NDRE/RGB (Pilot Sentinel-2 por rango de fechas) con clima (Open-Meteo:
 * VPD promedio/mín/máx, ET₀ acumulada, lluvia acumulada) y riego manual por periodo.
 *
 * Reutiliza helpers globales de map.js (np_getRadarAccessToken, np_polygonCoordsForPilot,
 * getNutriPlantApiBase) y de dashboard.js (calculateVPDAdvanced/Simple).
 */
(function () {
  'use strict';

  var MESES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var lecturaChart = null;
  var lecturaChartPrefsFp = '';
  var lecturaChartSeriesFp = '';
  var lecturaChartWaterFp = '';
  var LECTURA_LANE_COLORS = ['#2563eb', '#0f766e', '#ca8a04', '#c2410c', '#7c3aed', '#be123c'];
  function lecturaLaneColor(i) {
    return LECTURA_LANE_COLORS[Math.abs(Number(i) || 0) % LECTURA_LANE_COLORS.length];
  }
  function highlightLecturaPeriod(index) {
    var nodes = document.querySelectorAll('[data-lectura-period]');
    var has = index != null && index !== '';
    nodes.forEach(function (el) {
      var on = has && el.getAttribute('data-lectura-period') === String(index);
      el.classList.toggle('is-hot', on);
      el.classList.toggle('is-dim', has && !on);
    });
  }
  var lecturaPeriodLanesPlugin = {
    id: 'lecturaPeriodLanes',
    afterDraw: function (chart) {
      var x = chart.scales && chart.scales.x;
      var area = chart.chartArea;
      if (!x || !area) return;
      var ctx = chart.ctx;
      var n = (x.ticks || []).length;
      if (!n) return;
      ctx.save();
      for (var i = 0; i < n; i++) {
        var left = i === 0 ? area.left : (x.getPixelForValue(i - 1) + x.getPixelForValue(i)) / 2;
        var right = i === n - 1 ? area.right : (x.getPixelForValue(i) + x.getPixelForValue(i + 1)) / 2;
        if (i > 0) {
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.round(left) + 0.5, area.top);
          ctx.lineTo(Math.round(left) + 0.5, area.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        var w = Math.max(16, right - left - 12);
        ctx.fillStyle = lecturaLaneColor(i);
        ctx.fillRect(left + (right - left - w) / 2, area.bottom - 4, w, 4);
      }
      ctx.restore();
    }
  };
  var lecturaPollTimer = null;
  var lecturaRefreshInFlight = false;
  var lecturaLastAutoRefreshAt = 0;
  /** Firma de la tabla montada (evita parpadeo al solo actualizar métricas). */
  var lecturaTableSig = '';
  /** Filas actuales de la gráfica (tooltip lee de aquí en soft-update). */
  var lecturaChartRows = [];
  var lecturaSeriesVis = {
    ndvi: true,
    ndmi: true,
    ndre: true,
    vpd: true,
    et0: true,
    etc: true,
    rain: true,
    riego: true,
    rainRiego: true
  };

  function lecturaPrefs() {
    try {
      var p = window.NpPrefs && typeof window.NpPrefs.get === 'function' ? window.NpPrefs.get() : null;
      return {
        language: p && p.language === 'en' ? 'en' : 'es',
        unit_system: p && p.unit_system === 'us_customary' ? 'us_customary' : 'metric'
      };
    } catch (e) {
      return { language: 'es', unit_system: 'metric' };
    }
  }
  function lecturaUsesInches() {
    return lecturaPrefs().unit_system === 'us_customary';
  }
  function lecturaDepthUnit() {
    return lecturaUsesInches() ? 'in' : 'mm';
  }

  function lecturaVolumeUnit() {
    return lecturaUsesInches() ? 'US gal' : 'm³';
  }
  function lecturaAreaUnit() {
    return lecturaUsesInches() ? 'acre' : 'ha';
  }
  function areaFromHa(ha) {
    if (ha == null || !Number.isFinite(Number(ha))) return null;
    var n = Number(ha);
    if (window.NpAgronomicUnits && typeof window.NpAgronomicUnits.fromSI === 'function') {
      try { return window.NpAgronomicUnits.fromSI(n, 'area'); } catch (e) { /* fall through */ }
    }
    return lecturaUsesInches() ? n * 2.47105381 : n;
  }
  function fmtAreaHa(ha, dec) {
    var v = areaFromHa(ha);
    if (v == null || !Number.isFinite(v)) return '—';
    return Number(v).toFixed(dec == null ? 2 : dec) + ' ' + lecturaAreaUnit();
  }
  /** Canonical irrigation volume is always m³; display US gal when imperial. */
  function volumeFromM3(m3) {
    if (m3 == null || !Number.isFinite(Number(m3))) return null;
    var n = Number(m3);
    if (!lecturaUsesInches()) return n;
    if (window.NpAgronomicUnits && typeof window.NpAgronomicUnits.fromSI === 'function') {
      try { return window.NpAgronomicUnits.fromSI(n, 'volume'); } catch (e) { /* fall through */ }
    }
    return n * 264.172052;
  }
  function volumeDisplayToM3(display) {
    if (display == null || !Number.isFinite(Number(display))) return null;
    var n = Number(display);
    if (!lecturaUsesInches()) return n;
    if (window.NpAgronomicUnits && typeof window.NpAgronomicUnits.toSI === 'function') {
      try { return window.NpAgronomicUnits.toSI(n, 'volume'); } catch (e) { /* fall through */ }
    }
    return n / 264.172052;
  }
  function volumeInputValue(m3) {
    var v = volumeFromM3(m3);
    if (v == null || !Number.isFinite(v)) return '';
    return lecturaUsesInches() ? String(Math.round(v * 10) / 10) : String(round1(v));
  }
  function fmtVolumeM3(m3, dec) {
    var v = volumeFromM3(m3);
    if (v == null || !Number.isFinite(v)) return '—';
    var d = dec != null ? dec : (lecturaUsesInches() ? 0 : 1);
    return Number(v).toFixed(d);
  }

  function lecturaPrefsFingerprint() {
    var p = lecturaPrefs();
    return p.language + '|' + p.unit_system + '|tipHtml1';
  }
  /** Canonical mm → display depth (in or mm). */
  function depthFromMm(mm) {
    if (mm == null || !Number.isFinite(Number(mm))) return null;
    var n = Number(mm);
    if (window.NpWaterClimateUI && typeof window.NpWaterClimateUI.fromSI === 'function') {
      try {
        return window.NpWaterClimateUI.fromSI(n, 'water_depth');
      } catch (e) { /* fall through */ }
    }
    return lecturaUsesInches() ? n / 25.4 : n;
  }
  function depthDisplayToMm(display) {
    if (display == null || !Number.isFinite(Number(display))) return null;
    var n = Number(display);
    if (window.NpWaterClimateUI && typeof window.NpWaterClimateUI.toSI === 'function') {
      try {
        return window.NpWaterClimateUI.toSI(n, 'water_depth');
      } catch (e) { /* fall through */ }
    }
    return lecturaUsesInches() ? n * 25.4 : n;
  }
  function fmtDepth(mm, dec) {
    var v = depthFromMm(mm);
    if (v == null || !Number.isFinite(v)) return '—';
    var d = dec != null ? dec : (lecturaUsesInches() ? 2 : 1);
    return Number(v).toFixed(d);
  }
  function depthInputValue(mm) {
    var v = depthFromMm(mm);
    if (v == null || !Number.isFinite(v)) return '';
    if (lecturaUsesInches()) return String(Math.round(v * 100) / 100);
    return String(Math.round(v * 10) / 10);
  }
  /** Display depth (mm or in) → canonical mm SI for storage. */
  function parseDepthInput(display) {
    return depthDisplayToMm(display);
  }
  function roundDepthDisplay(v) {
    if (v == null || !Number.isFinite(Number(v))) return null;
    var n = Number(v);
    return lecturaUsesInches() ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10;
  }
  function depthSeriesFromMm(mm) {
    var v = depthFromMm(mm);
    return v == null ? null : roundDepthDisplay(v);
  }
  /** Chart.js needs a visible non-zero box; soft-update on a 0×0 canvas stays blank. */
  function lecturaChartHostReady(canvas) {
    if (!canvas || !canvas.isConnected) return false;
    var host = canvas.parentElement;
    if (!host) return false;
    var w = host.clientWidth || canvas.clientWidth || 0;
    var h = host.clientHeight || canvas.clientHeight || 0;
    return w >= 40 && h >= 40;
  }
  /** Buffer real de Chart.js (a veces el host mide bien pero el canvas quedó en 0 → blanca). */
  function lecturaChartDrawnOk() {
    if (!lecturaChart) return false;
    var w = Number(lecturaChart.width) || 0;
    var h = Number(lecturaChart.height) || 0;
    return w >= 40 && h >= 40;
  }
  function ensureLecturaChartHostSize(canvas) {
    var parent = canvas && canvas.parentElement;
    if (!parent) return;
    if (!parent.style.height || parent.clientHeight < 40) {
      parent.style.height = '280px';
      parent.style.position = 'relative';
      parent.style.width = '100%';
      parent.style.minHeight = '280px';
    }
  }
  /** Si el wrap cambia de tamaño (pestaña, layout), resize o reconstruye para no dejar la gráfica blanca. */
  function ensureLecturaChartResizeObserver() {
    if (typeof ResizeObserver === 'undefined') return;
    var wrap = document.getElementById('lecturaChartWrap');
    if (!wrap) return;
    if (wrap._npLecturaRo) return;
    var timer = null;
    var ro = new ResizeObserver(function () {
      if (window.__lecturaChartRoBusy) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        if (window.__lecturaChartRoBusy) return;
        var canvas = document.getElementById('lecturaChart');
        var w = document.getElementById('lecturaChartWrap');
        if (!canvas || !w || w.style.display === 'none') return;
        ensureLecturaChartHostSize(canvas);
        if (!lecturaChartHostReady(canvas)) return;
        if (lecturaChart && typeof lecturaChart.resize === 'function') {
          try {
            lecturaChart.resize();
          } catch (eR) {}
          if (lecturaChartDrawnOk()) {
            try {
              lecturaChart.update('resize');
            } catch (eU) {}
            return;
          }
        }
        // Host ya mide, pero no hay chart o el buffer sigue en 0 → hard rebuild.
        var st = typeof loadState === 'function' ? loadState() : null;
        if (!st || !st.rows || !st.rows.length) return;
        window.__lecturaChartRoBusy = true;
        lecturaChartPrefsFp = '';
        lecturaChartSeriesFp = '';
        lecturaChartWaterFp = '';
        window.__lecturaChartDeferPending = false;
        destroyLecturaChart();
        try {
          renderChart(st);
        } finally {
          setTimeout(function () {
            window.__lecturaChartRoBusy = false;
          }, 200);
        }
      }, 60);
    });
    ro.observe(wrap);
    var host = canvasParent(wrap);
    if (host) {
      try {
        ro.observe(host);
      } catch (eH) {}
    }
    wrap._npLecturaRo = ro;
  }
  function canvasParent(wrap) {
    var c = wrap && wrap.querySelector('#lecturaChart');
    return c && c.parentElement ? c.parentElement : null;
  }

  function parseLecturaKcInputValue() {
    var inp = document.getElementById('lectura-kc');
    if (!inp) return null;
    var raw = String(inp.value || '').trim();
    if (raw === '') return null;
    var kc = parseFloat(raw);
    return Number.isFinite(kc) && kc >= 0 ? kc : null;
  }

  /** Kc desde Clima (balance) o override (PDF/admin). ETc = ET₀ × Kc. */
  function getClimateKcForLectura(overrideKc) {
    if (overrideKc != null && Number.isFinite(Number(overrideKc))) {
      var ok = Number(overrideKc);
      return ok >= 0 ? ok : null;
    }
    try {
      if (window.NpIrrBalance && typeof window.NpIrrBalance.readSharedProjectKcMeta === 'function') {
        var meta = window.NpIrrBalance.readSharedProjectKcMeta(window.currentProject || getProject());
        if (meta && meta.kc != null && Number.isFinite(Number(meta.kc)) && Number(meta.kc) >= 0) {
          return Number(meta.kc);
        }
      }
    } catch (eMeta) { /* fall through */ }
    var proj = getProject() || (typeof window.currentProject !== 'undefined' ? window.currentProject : null);
    if (proj && proj.climateAnalysis && typeof proj.climateAnalysis === 'object') {
      var iqc = proj.climateAnalysis.irrigationQuickCalc;
      if (iqc && iqc.kc != null) {
        var kcProj = Number(iqc.kc);
        if (Number.isFinite(kcProj) && kcProj >= 0) return kcProj;
      }
    }
    // Fallback: valor en el input de Lectura (p. ej. recién escrito y aún no en proyecto).
    return parseLecturaKcInputValue();
  }

  function etcSeriesFromRows(rows, kc) {
    if (kc == null || !Number.isFinite(kc) || kc < 0) return null;
    return (rows || []).map(function (r) {
      var et0 = r && r.et0_sum != null ? Number(r.et0_sum) : NaN;
      if (!Number.isFinite(et0)) return null;
      return depthSeriesFromMm(et0 * kc);
    });
  }

  /** ETc en mm (SI) para una fila: ET₀ × Kc. */
  function etcMmForRow(r, kc) {
    if (kc == null || !Number.isFinite(Number(kc)) || Number(kc) < 0) return null;
    var et0 = r && r.et0_sum != null ? Number(r.et0_sum) : NaN;
    if (!Number.isFinite(et0)) return null;
    return Math.round(et0 * Number(kc) * 10) / 10;
  }

  /** Lluvia + riego (mm SI) del periodo. Misma resolución de riego que la serie «Riego». */
  function rainPlusRiegoMm(r, iHa) {
    if (!r) return null;
    var rain = r.rain_sum != null ? Number(r.rain_sum) : null;
    var riegoMm = null;
    if (r.riego_mm != null && Number.isFinite(Number(r.riego_mm))) {
      riegoMm = Number(r.riego_mm);
    } else {
      riegoMm = m3ToMm(r.riego_m3, iHa);
    }
    var hasRain = rain != null && Number.isFinite(rain);
    var hasRiego = riegoMm != null && Number.isFinite(riegoMm);
    if (!hasRain && !hasRiego) return null;
    return Math.round(((hasRain ? rain : 0) + (hasRiego ? riegoMm : 0)) * 10) / 10;
  }

  /** Lámina de riego (mm SI) para gráfica/tabla — misma regla en todas las series. */
  function riegoMmForRow(r, iHa) {
    if (!r) return null;
    if (r.riego_mm != null && Number.isFinite(Number(r.riego_mm))) return Number(r.riego_mm);
    return m3ToMm(r.riego_m3, iHa);
  }

  /** Brújula «Norte arriba» — misma orientación en Radar / Lectura / PDF / admin. */
  function createRadarNorthBadgeHTML(opts) {
    opts = opts || {};
    var size = opts.size === 'sm' || opts.size === 'pdf' || opts.size === 'md' ? opts.size : 'md';
    var inline = !!opts.inline;
    var tFn =
      typeof opts.t === 'function'
        ? opts.t
        : function (key, fallback) {
            return lecturaT(key, fallback);
          };
    var title = tFn('radar.north_up_title', 'Norte arriba');
    var hint = tFn(
      'radar.north_up_hint',
      'En todas estas imágenes el norte apunta hacia arriba (arriba = norte).'
    );
    var box = size === 'sm' ? 42 : size === 'pdf' ? 38 : 50;
    var fontN = size === 'sm' ? 12 : size === 'pdf' ? 11 : 13;
    var fontLbl = size === 'sm' ? 8 : size === 'pdf' ? 8 : 9;
    var wrapStyle = inline
      ? 'display:inline-flex;flex-direction:column;align-items:center;justify-content:center;' +
        'width:' +
        box +
        'px;height:' +
        box +
        'px;border-radius:10px;background:rgba(255,255,255,0.94);' +
        'border:1px solid #cbd5e1;box-shadow:0 2px 8px rgba(15,23,42,0.12);' +
        'color:#0f172a;line-height:1;flex-shrink:0;vertical-align:middle;'
      : 'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
        'width:' +
        box +
        'px;height:' +
        box +
        'px;border-radius:10px;background:rgba(255,255,255,0.94);' +
        'border:1px solid #cbd5e1;box-shadow:0 2px 8px rgba(15,23,42,0.12);color:#0f172a;line-height:1;';
    var svgH = size === 'md' ? 20 : 16;
    return (
      '<div class="radar-north-badge" role="img" aria-label="' +
      esc(hint) +
      '" title="' +
      esc(hint) +
      '" style="' +
      wrapStyle +
      '">' +
      '<svg width="' +
      (svgH + 4) +
      '" height="' +
      svgH +
      '" viewBox="0 0 24 20" aria-hidden="true" focusable="false">' +
      '<polygon points="12,1 16,11 12,9 8,11" fill="#0f172a"/>' +
      '<line x1="12" y1="9" x2="12" y2="18" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>' +
      '<span style="font-size:' +
      fontN +
      'px;font-weight:900;letter-spacing:0.04em;margin-top:1px;">N</span>' +
      '<span style="font-size:' +
      fontLbl +
      'px;font-weight:700;color:#475569;margin-top:1px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 2px;">' +
      esc(title) +
      '</span>' +
      '</div>'
    );
  }
  window.createRadarNorthBadgeHTML = createRadarNorthBadgeHTML;

  // ---------- utilidades de fecha ----------
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parseIso(iso) {
    var p = String(iso || '').split('-').map(function (x) { return parseInt(x, 10); });
    if (p.length !== 3 || p.some(function (n) { return !Number.isFinite(n); })) return null;
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function toIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(iso, days) {
    var d = parseIso(iso);
    if (!d) return iso;
    d.setDate(d.getDate() + days);
    return toIso(d);
  }
  function minIso(a, b) { return a < b ? a : b; }
  function fmtDayMonth(iso) {
    var d = parseIso(iso);
    if (!d) return iso;
    var meses = lecturaPrefs().language === 'en' ? MESES_EN : MESES_ES;
    return d.getDate() + ' ' + meses[d.getMonth()];
  }

  /** Construye N periodos hacia atrás desde endIso (clamp a hoy). */
  function buildPeriods(frequency, count, endIso) {
    var periods = [];
    var today = todayIso();
    var n = Math.min(Math.max(parseInt(count, 10) || 2, 2), 6);
    var end = endIso && endIso <= today ? endIso : today;

    if (frequency === 'mensual') {
      var base = parseIso(end);
      for (var i = 0; i < n; i++) {
        var y = base.getFullYear();
        var m = base.getMonth() - i;
        var d = new Date(y, m, 1);
        var first = new Date(d.getFullYear(), d.getMonth(), 1);
        var last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        var startIso = toIso(first);
        var endIsoP = minIso(toIso(last), today);
        periods.push({
          index: i,
          frequency: 'mensual',
          date_start: startIso,
          date_end: endIsoP,
          label: (lecturaPrefs().language === 'en' ? MESES_EN : MESES_ES)[first.getMonth()] + ' ' + first.getFullYear()
        });
      }
    } else {
      // quincenal: bloques contiguos de 15 días
      for (var q = 0; q < n; q++) {
        var pEnd = addDays(end, -q * 15);
        var pStart = addDays(pEnd, -14);
        var pEndClamped = minIso(pEnd, today);
        periods.push({
          index: q,
          frequency: 'quincenal',
          date_start: pStart,
          date_end: pEndClamped,
          label: fmtDayMonth(pStart) + ' – ' + fmtDayMonth(pEndClamped)
        });
      }
    }
    return periods;
  }

  // ---------- helpers de acceso ----------
  function getToken() {
    if (typeof np_getRadarAccessToken === 'function') return np_getRadarAccessToken();
    return Promise.resolve(null);
  }
  function apiUrl(path) {
    var base = typeof window.getNutriPlantApiBase === 'function' ? window.getNutriPlantApiBase() : '';
    return (base || '').replace(/\/$/, '') + path;
  }
  function getProject() {
    if (typeof nutriPlantMap !== 'undefined' && nutriPlantMap && typeof nutriPlantMap.getCurrentProject === 'function') {
      return nutriPlantMap.getCurrentProject();
    }
    return typeof window.currentProject !== 'undefined' ? window.currentProject : null;
  }
  function getPolygonCoords() {
    if (typeof np_polygonCoordsForPilot === 'function') return np_polygonCoordsForPilot();
    return null;
  }
  function polygonCenter(coords) {
    if (!coords || !coords.length) return null;
    var sLat = 0, sLng = 0;
    coords.forEach(function (c) { sLat += Number(c[0]); sLng += Number(c[1]); });
    return { lat: sLat / coords.length, lng: sLng / coords.length };
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /** Encabezado de tabla en 2 renglones (título + unidad/subtítulo). */
  function lecturaThTwoLines(line1, line2Html) {
    var l2 =
      line2Html != null && String(line2Html).trim() !== ''
        ? '<span class="lectura-th-l2">' + line2Html + '</span>'
        : '';
    return '<span class="lectura-th-lines"><span class="lectura-th-l1">' + esc(line1) + '</span>' + l2 + '</span>';
  }
  function lecturaThUnit(unit) {
    return '<span class="lectura-th-unit">' + esc(unit) + '</span>';
  }

  // ---------- persistencia (bloques / runs) ----------
  var MAX_LECTURA_RUNS = 8;

  function newRunId() {
    return 'run_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function runLabel(run) {
    if (!run) return 'Bloque';
    var freq = run.frequency === 'mensual'
      ? lecturaT('radar.monthly', 'Mensual')
      : lecturaT('radar.biweekly', 'Quincenal');
    var n = (run.rows && run.rows.length) || run.periods || 0;
    var end = run.endDate ? String(run.endDate) : '—';
    var range = '';
    if (run.rows && run.rows.length) {
      var sorted = run.rows.slice().sort(function (a, b) {
        return String(a.date_start || '').localeCompare(String(b.date_start || ''));
      });
      var first = sorted[0];
      var last = sorted[sorted.length - 1];
      if (first && last && first.date_start && last.date_end) {
        range = ' · ' + first.date_start + ' → ' + last.date_end;
      }
    }
    var when = run.createdAt ? String(run.createdAt).slice(0, 10) : '';
    return (when ? when + ' · ' : '') + freq + ' · ' + n + ' per. · fin ' + end + range;
  }

  function snapshotRunFromState(state, id, createdAt) {
    return {
      id: id || newRunId(),
      createdAt: createdAt || state.updatedAt || new Date().toISOString(),
      frequency: state.frequency || 'quincenal',
      periods: state.periods != null ? state.periods : (state.rows ? state.rows.length : 0),
      endDate: state.endDate || null,
      updatedAt: state.updatedAt || new Date().toISOString(),
      rows: Array.isArray(state.rows) ? state.rows : []
    };
  }

  /** Migra estado viejo (solo rows) a runs[] y refleja el bloque activo arriba. */
  function ensureRuns(state) {
    if (!state || typeof state !== 'object') return null;
    if (!Array.isArray(state.runs) || !state.runs.length) {
      if (Array.isArray(state.rows) && state.rows.length) {
        var legacyId = 'run_legacy_' + String(state.updatedAt || Date.now()).replace(/\W/g, '');
        state.runs = [snapshotRunFromState(state, legacyId, state.updatedAt)];
        state.activeRunId = legacyId;
      } else {
        state.runs = [];
      }
    }
    if (!state.activeRunId && state.runs.length) state.activeRunId = state.runs[0].id;
    return applyActiveToTop(state);
  }

  function getActiveRun(state) {
    if (!state || !Array.isArray(state.runs) || !state.runs.length) return null;
    var run = null;
    for (var i = 0; i < state.runs.length; i++) {
      if (state.runs[i] && state.runs[i].id === state.activeRunId) {
        run = state.runs[i];
        break;
      }
    }
    return run || state.runs[0];
  }

  function applyActiveToTop(state) {
    var run = getActiveRun(state);
    if (!run) return state;
    state.activeRunId = run.id;
    state.frequency = run.frequency;
    state.periods = run.periods;
    state.endDate = run.endDate;
    state.updatedAt = run.updatedAt;
    state.rows = run.rows;
    return state;
  }

  /** Tras mutar state.rows / metas, escribe de vuelta al run activo. */
  function persistActiveFromTop(state) {
    if (!state || !Array.isArray(state.runs)) return state;
    var run = getActiveRun(state);
    if (!run) return state;
    run.frequency = state.frequency;
    run.periods = state.periods;
    run.endDate = state.endDate;
    run.updatedAt = state.updatedAt || new Date().toISOString();
    run.rows = state.rows;
    return state;
  }

  /** URLs firmadas no deben pintarse desde un JSON copiado (duplicado/asignado): suelen estar rotas o de otro dueño. */
  function scrubEphemeralImageUrlsFromState(state) {
    if (!state) return state;
    function scrubRow(r) {
      if (!r || typeof r !== 'object') return;
      r.signed_url = null;
      r.ndmi_signed_url = null;
      r.ndre_signed_url = null;
      r.rgb_signed_url = null;
      r.cloud_mask_signed_url = null;
    }
    if (Array.isArray(state.rows)) state.rows.forEach(scrubRow);
    if (Array.isArray(state.runs)) {
      state.runs.forEach(function (run) {
        if (run && Array.isArray(run.rows)) run.rows.forEach(scrubRow);
      });
    }
    return state;
  }

  /** Si todos los request_id son not_found (p. ej. proyecto duplicado), vaciar Lectura: sin recuadros fantasma. */
  function purgeOrphanLecturaState(state, items) {
    if (!state || !items || !items.length) return false;
    var known = 0;
    var orphans = 0;
    items.forEach(function (it) {
      if (!it || it.id == null) return;
      known++;
      if (String(it.status || '') === 'not_found') orphans++;
    });
    if (!known || orphans < known) return false;
    state.rows = [];
    state.runs = [];
    state.activeRunId = null;
    state.updatedAt = new Date().toISOString();
    return true;
  }

  function loadState() {
    var proj = getProject();
    if (!proj || !proj.id) return null;
    var loc = null;
    if (window.projectStorage && window.projectStorage.loadSection) {
      loc = window.projectStorage.loadSection('location', proj.id) || {};
    } else {
      loc = (proj.location) || {};
    }
    // No pintar miniaturas con URLs firmadas viejas; «Mostrar imágenes» las rehidrata si son de este proyecto.
    return scrubEphemeralImageUrlsFromState(ensureRuns(loc.lecturaSatelital || null));
  }
  function lecturaStateHasRows(state) {
    if (!state || typeof state !== 'object') return false;
    if (Array.isArray(state.rows) && state.rows.length) return true;
    return Array.isArray(state.runs) && state.runs.some(function (run) {
      return run && Array.isArray(run.rows) && run.rows.length;
    });
  }
  var lecturaRecoverInFlight = null;
  /** Si la tabla del proyecto se perdió, rearma el último histórico desde las imágenes ya generadas. No cobra créditos. */
  async function recoverLecturaIfMissing() {
    var state = loadState();
    if (lecturaStateHasRows(state)) return state;
    if (lecturaRecoverInFlight) return lecturaRecoverInFlight;
    lecturaRecoverInFlight = (async function () {
      var token = await getToken();
      var proj = getProject();
      if (!token || !proj || !proj.id) return loadState();
      try {
        var res = await fetch(apiUrl('/api/radar-ndvi'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ action: 'lectura_recover', project_id: String(proj.id) })
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data || !data.state) return loadState();
        var recovered = scrubEphemeralImageUrlsFromState(ensureRuns(data.state));
        if (!lecturaStateHasRows(recovered)) return loadState();
        saveState(recovered);
        return recovered;
      } catch (eRec) {
        console.warn('Lectura recover:', eRec);
        return loadState();
      }
    })();
    try {
      return await lecturaRecoverInFlight;
    } finally {
      lecturaRecoverInFlight = null;
    }
  }
  function saveState(state) {
    var proj = getProject();
    if (!proj || !proj.id) return;
    persistActiveFromTop(state);
    applyActiveToTop(state);
    var loc;
    if (window.projectStorage && window.projectStorage.loadSection) {
      loc = window.projectStorage.loadSection('location', proj.id) || {};
    } else {
      loc = Object.assign({}, proj.location || {});
    }
    loc.lecturaSatelital = state;
    if (window.projectStorage && window.projectStorage.saveSection) {
      window.projectStorage.saveSection('location', loc, proj.id);
    }
    if (window.currentProject && window.currentProject.id === proj.id) {
      window.currentProject.location = Object.assign({}, window.currentProject.location || {}, loc);
    }
  }

  // ---------- clima Open-Meteo por periodo ----------
  // Forecast API cubre ~92 d hacia atrás pero en el borde (>60 d) llega a devolver
  // series vacías; el archivo (ERA5) es confiable para todo lo que tenga >7 días.
  var ARCHIVE_THRESHOLD_DAYS = 60;
  function daysAgo(startIso) {
    var t = parseIso(todayIso());
    var s = parseIso(startIso);
    if (!t || !s) return 0;
    return Math.floor((t.getTime() - s.getTime()) / 86400000);
  }
  function omBase(useArchive) {
    return useArchive ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  }
  function hasFiniteValues(arr) {
    return (arr || []).some(function (v) { return Number.isFinite(Number(v)); });
  }
  async function fetchDailyFrom(useArchive, lat, lng, startIso, endIso) {
    var url = omBase(useArchive) + '?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lng) +
      '&start_date=' + startIso + '&end_date=' + endIso +
      '&daily=precipitation_sum,et0_fao_evapotranspiration&timezone=auto';
    var res = await fetch(url);
    var data = await res.json().catch(function () { return null; });
    if (!res.ok || !data || !data.daily) throw new Error('Open-Meteo daily no disponible');
    return data.daily;
  }
  async function fetchDaily(lat, lng, startIso, endIso) {
    var preferArchive = daysAgo(startIso) > ARCHIVE_THRESHOLD_DAYS;
    var daily = null;
    try {
      daily = await fetchDailyFrom(preferArchive, lat, lng, startIso, endIso);
    } catch (e) {
      daily = null;
    }
    // Si la fuente preferida vino vacía (pasa en el borde del forecast), probar la otra.
    if (!daily || !hasFiniteValues(daily.et0_fao_evapotranspiration)) {
      try {
        var alt = await fetchDailyFrom(!preferArchive, lat, lng, startIso, endIso);
        if (alt && hasFiniteValues(alt.et0_fao_evapotranspiration)) daily = alt;
      } catch (e2) { /* conservar lo que haya */ }
    }
    if (!daily) throw new Error('Open-Meteo daily no disponible');
    return daily;
  }
  async function fetchHourlyFrom(useArchive, lat, lng, startIso, endIso) {
    var url = omBase(useArchive) + '?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lng) +
      '&start_date=' + startIso + '&end_date=' + endIso +
      '&hourly=temperature_2m,relative_humidity_2m,shortwave_radiation&timezone=auto';
    var res = await fetch(url);
    var data = await res.json().catch(function () { return null; });
    if (!res.ok || !data || !data.hourly) throw new Error('Open-Meteo hourly no disponible');
    return data.hourly;
  }
  async function fetchHourly(lat, lng, startIso, endIso) {
    var preferArchive = daysAgo(startIso) > ARCHIVE_THRESHOLD_DAYS;
    var hourly = null;
    try {
      hourly = await fetchHourlyFrom(preferArchive, lat, lng, startIso, endIso);
    } catch (e) {
      hourly = null;
    }
    if (!hourly || !hasFiniteValues(hourly.temperature_2m)) {
      try {
        var alt = await fetchHourlyFrom(!preferArchive, lat, lng, startIso, endIso);
        if (alt && hasFiniteValues(alt.temperature_2m)) hourly = alt;
      } catch (e2) { /* conservar lo que haya */ }
    }
    if (!hourly) throw new Error('Open-Meteo hourly no disponible');
    return hourly;
  }
  function sum(arr) {
    return (arr || []).reduce(function (a, b) {
      var n = Number(b);
      return a + (Number.isFinite(n) ? n : 0);
    }, 0);
  }
  /** Suma solo si hay datos reales; si toda la serie viene nula → null (no 0 falso). */
  function sumOrNull(arr) {
    if (!hasFiniteValues(arr)) return null;
    return sum(arr);
  }
  /** Horas teóricas del periodo (inclusive): quincena 15 d = 360 h. */
  function periodHoursExpected(startIso, endIso) {
    var s = parseIso(startIso);
    var e = parseIso(endIso);
    if (!s || !e) return null;
    var days = Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;
    if (days < 1) days = 1;
    return days * 24;
  }
  /** Horas VPD contadas. El % de la gráfica se calcula sobre este total, no sobre la duración del mes. */
  function vpdHoursCounted(row) {
    if (!row) return 0;
    return (Number(row.vpd_hours_low) || 0) + (Number(row.vpd_hours_opt) || 0) + (Number(row.vpd_hours_high) || 0);
  }
  function vpdHoursSharePct(hours, row) {
    var h = Number(hours);
    var tot = vpdHoursCounted(row);
    if (!Number.isFinite(h) || !(tot > 0)) return null;
    return (h / tot) * 100;
  }
  function vpdHoursCellTitle(base, hours, row) {
    var pct = vpdHoursSharePct(hours, row);
    if (pct == null || hours == null || !Number.isFinite(Number(hours))) return base;
    return base + ' · ' + Math.round(Number(hours)) + ' h · ' + (Math.round(pct * 10) / 10) + '%';
  }
  function hourVpdValue(temp, hum, rad) {
    var r;
    if (Number.isFinite(rad) && typeof calculateVPDAdvanced === 'function' && typeof calculateLeafTempFromRadiation === 'function') {
      var leaf = calculateLeafTempFromRadiation(temp, rad);
      r = calculateVPDAdvanced(temp, hum, leaf);
    } else if (typeof calculateVPDSimple === 'function') {
      r = calculateVPDSimple(temp, hum);
    } else {
      var es = 0.6108 * Math.exp((17.27 * temp) / (temp + 237.3));
      r = { vpd: es - es * (hum / 100) };
    }
    return r && Number.isFinite(Number(r.vpd)) ? Number(r.vpd) : null;
  }
  /** Promedio + min/máx + horas por rango (igual criterio que Clima: <0.5 / 0.5–1.5 / >1.5). */
  function computeVpdStats(hourly, startIso, endIso) {
    var t = hourly.temperature_2m || [];
    var rh = hourly.relative_humidity_2m || [];
    var rad = hourly.shortwave_radiation || [];
    var vals = [];
    var low = 0;
    var opt = 0;
    var high = 0;
    for (var i = 0; i < t.length; i++) {
      var temp = Number(t[i]);
      var hum = Number(rh[i]);
      if (!Number.isFinite(temp) || !Number.isFinite(hum)) continue;
      var v = hourVpdValue(temp, hum, Number(rad[i]));
      if (v == null) continue;
      vals.push(v);
      if (v < 0.5) low++;
      else if (v <= 1.5) opt++;
      else high++;
    }
    var expected = periodHoursExpected(startIso, endIso);
    var counted = low + opt + high;
    if (!counted) {
      // Serie horaria vacía: no inventar 0/0/0, dejar nulos para reintentar.
      return {
        vpd_mean: null,
        vpd_min: null,
        vpd_max: null,
        vpd_hours_low: null,
        vpd_hours_opt: null,
        vpd_hours_high: null,
        vpd_hours_total: null,
        vpd_hours_expected: expected
      };
    }
    var vmin = vals.length ? Math.min.apply(null, vals) : null;
    var vmax = vals.length ? Math.max.apply(null, vals) : null;
    return {
      vpd_mean: vals.length
        ? Math.round((vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) * 100) / 100
        : null,
      vpd_min: vmin != null ? Math.round(vmin * 100) / 100 : null,
      vpd_max: vmax != null ? Math.round(vmax * 100) / 100 : null,
      vpd_hours_low: low,
      vpd_hours_opt: opt,
      vpd_hours_high: high,
      vpd_hours_total: counted,
      vpd_hours_expected: expected
    };
  }
  async function fetchClimateForPeriod(center, period) {
    var out = {
      vpd_mean: null,
      vpd_min: null,
      vpd_max: null,
      et0_sum: null,
      rain_sum: null,
      vpd_hours_low: null,
      vpd_hours_opt: null,
      vpd_hours_high: null,
      vpd_hours_total: null,
      vpd_hours_expected: periodHoursExpected(period.date_start, period.date_end)
    };
    try {
      var daily = await fetchDaily(center.lat, center.lng, period.date_start, period.date_end);
      var rain = sumOrNull(daily.precipitation_sum);
      var et0 = sumOrNull(daily.et0_fao_evapotranspiration);
      out.rain_sum = rain != null ? Math.round(rain * 10) / 10 : null;
      out.et0_sum = et0 != null ? Math.round(et0 * 10) / 10 : null;
    } catch (e) { console.warn('Lectura clima daily:', e); }
    try {
      var hourly = await fetchHourly(center.lat, center.lng, period.date_start, period.date_end);
      var st = computeVpdStats(hourly, period.date_start, period.date_end);
      out.vpd_mean = st.vpd_mean;
      out.vpd_min = st.vpd_min;
      out.vpd_max = st.vpd_max;
      out.vpd_hours_low = st.vpd_hours_low;
      out.vpd_hours_opt = st.vpd_hours_opt;
      out.vpd_hours_high = st.vpd_hours_high;
      out.vpd_hours_total = st.vpd_hours_total;
      out.vpd_hours_expected = st.vpd_hours_expected;
    } catch (e) { console.warn('Lectura clima hourly:', e); }
    return out;
  }

  function lecturaT(key, fallback, params) {
    try {
      if (window.NpI18n && typeof window.NpI18n.t === 'function') {
        var translated = window.NpI18n.t(key, params);
        if (translated !== key) return translated;
      }
    } catch (e) {}
    if (fallback == null) return key;
    if (!params) return fallback;
    return String(fallback).replace(/\{([A-Za-z0-9_]+)\}/g, function (match, name) {
      return params[name] !== undefined ? String(params[name]) : match;
    });
  }

  // ---------- HTML ----------
  function lecturaMaxAreaLabel() {
    if (typeof window.radarMaxAreaLabel === 'function') return window.radarMaxAreaLabel(250);
    var prefs = window.NpPrefs && typeof window.NpPrefs.get === 'function' ? window.NpPrefs.get() : null;
    if (prefs && prefs.unit_system === 'us_customary') return '250 ha (≈ 618 acres)';
    return '250 ha';
  }

  function createLecturaSatelitalHTML() {
    var t = lecturaT;
    var maxArea = lecturaMaxAreaLabel();
    var introParams = { unit: lecturaDepthUnit(), max_area: maxArea };
    var introParamsAttr = JSON.stringify(introParams).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    var introHtml = t(
      'radar.lectura_intro_html',
      'Arma un histórico del <strong>mismo predio</strong> (2 a 6 periodos hacia atrás) con <strong>NDVI</strong>, <strong>NDMI</strong>, <strong>NDRE</strong>, <strong>VPD</strong>, <strong>ET₀</strong>, <strong>lluvia</strong> y tu <strong>riego</strong> (m³ ↔ {unit} con % de franja). Máximo <strong>{max_area}</strong> por predio.',
      introParams
    );
    return '' +
      '<div class="lectura-satelital-panel" style="padding:4px 2px;">' +
        '<div style="background:linear-gradient(135deg,#f0fdf4,#ecfdf5);border:1px solid #bbf7d0;border-radius:12px;padding:14px;">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">' +
            '<div style="font-weight:700;color:#14532d;font-size:15px;" data-i18n="radar.lectura_title">' + t('radar.lectura_title', '📈 Lectura Satelital — histórico del predio') + '</div>' +
            '<div id="lecturaCreditsBadge" class="radar-credits-badge" data-i18n-title="radar.lectura_credits_title" title="' + t('radar.lectura_credits_title', 'Mismo saldo de créditos Radar que la imagen satelital') + '">' +
              '<span class="radar-credits-badge__kicker" data-i18n="radar.credits_kicker">' + t('radar.credits_kicker', 'Créditos Radar:') + '</span>' +
              '<span id="lecturaCreditsLabel" class="radar-credits-badge__value">—</span>' +
              '<span id="lecturaCreditsCost" class="radar-credits-badge__cost"></span>' +
            '</div>' +
          '</div>' +
          '<div style="font-size:12px;color:#334155;line-height:1.5;margin-bottom:10px;" data-i18n-html="radar.lectura_intro_html" data-i18n-params="' + introParamsAttr + '">' +
            introHtml +
          '</div>' +
          '<div style="font-size:11px;color:#334155;line-height:1.45;padding:8px 10px;margin:0 0 12px;border-radius:8px;background:rgba(255,255,255,0.75);border:1px dashed #86efac;">' +
            '<strong style="color:#14532d;" data-i18n="radar.lectura_how_built_label">' + t('radar.lectura_how_built_label', 'Cada periodo:') + '</strong> ' +
            '<span data-i18n-html="radar.lectura_how_built_html">' +
            t('radar.lectura_how_built_html', 'tiene <strong>su fecha</strong> y <strong>una imagen satelital</strong> de esos días (la más clara), más clima y riego del mismo tramo. Se genera en segundo plano: puedes cerrar y luego pulsar «Mostrar imágenes».') +
            '</span>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;">' +
            '<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#14532d;font-weight:700;"><span data-i18n="radar.frecuencia">' + t('radar.frecuencia', 'Frecuencia') + '</span>' +
              '<select id="lecturaFreq" style="border:1px solid #86efac;border-radius:8px;padding:6px 8px;font-size:13px;font-weight:600;color:#14532d;background:#fff;">' +
                '<option value="quincenal" selected data-i18n="radar.freq_biweekly">' + t('radar.freq_biweekly', 'Quincenal (15 días)') + '</option>' +
                '<option value="mensual" data-i18n="radar.freq_monthly">' + t('radar.freq_monthly', 'Mensual (mes calendario)') + '</option>' +
              '</select>' +
            '</label>' +
            '<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#14532d;font-weight:700;"><span data-i18n="radar.periods_count">' + t('radar.periods_count', 'Nº de periodos') + '</span>' +
              '<select id="lecturaCount" style="border:1px solid #86efac;border-radius:8px;padding:6px 8px;font-size:13px;font-weight:600;color:#14532d;background:#fff;">' +
                '<option value="2">2</option><option value="3">3</option><option value="4">4</option>' +
                '<option value="5">5</option><option value="6" selected>6</option>' +
              '</select>' +
            '</label>' +
            '<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#14532d;font-weight:700;"><span data-i18n="radar.end_date">' + t('radar.end_date', 'Fecha final') + '</span>' +
              '<input type="date" id="lecturaEndDate" style="border:1px solid #86efac;border-radius:8px;padding:6px 8px;font-size:13px;font-weight:600;color:#14532d;background:#fff;">' +
            '</label>' +
            '<button type="button" id="lecturaBtnGenerate" class="btn btn-primary" style="font-size:13px;" data-i18n="radar.btn_generate_history">' + t('radar.btn_generate_history', '🛰 Generar histórico') + '</button>' +
          '</div>' +
          '<div id="lecturaCostHint" style="font-size:12px;color:#166534;margin-top:10px;font-weight:600;"></div>' +
          '<div class="lectura-view-bar" role="group" aria-label="' + t('radar.lectura_view_label', 'Ver imágenes') + '">' +
            '<span class="radar-view-bar__kicker" data-i18n="radar.lectura_view_label">' + t('radar.lectura_view_label', 'Ver imágenes') + '</span>' +
            '<button type="button" id="lecturaBtnRefresh" class="radar-view-btn" data-i18n="radar.btn_show_images" data-i18n-title="radar.btn_show_images_title" title="' + t('radar.btn_show_images_title', 'Trae y muestra las imágenes NDVI/NDMI/NDRE guardadas, revisa periodos pendientes y completa clima si falta.') + '">' + t('radar.btn_show_images', '👁 Mostrar imágenes') + '</button>' +
            '<div id="lecturaRunsWrap" class="radar-snapshot-picker" style="display:none;">' +
              '<span class="radar-snapshot-picker__label" data-i18n="radar.saved_blocks">' + t('radar.saved_blocks', 'Bloques guardados') + '</span>' +
              '<select id="lecturaRunSelect" class="radar-snapshot-picker__select"></select>' +
              '<button type="button" id="lecturaBtnDeleteRun" class="radar-snapshot-picker__delete" data-i18n="radar.btn_delete_block" data-i18n-title="radar.btn_delete_block_title" title="' + t('radar.btn_delete_block_title', 'Borrar de la nube este bloque (imágenes y lectura)') + '">' + t('radar.btn_delete_block', '🗑 Borrar bloque') + '</button>' +
            '</div>' +
            '<div class="lectura-view-bar__help" data-i18n="radar.saved_blocks_help">' + t('radar.saved_blocks_help', 'Si generas otro bloque de periodos, el anterior queda aquí para seguir viendo su tabla e imágenes.') + '</div>' +
          '</div>' +
          '<div id="lecturaStatusHint" style="font-size:12px;color:#475569;margin-top:6px;line-height:1.5;"></div>' +
        '</div>' +
        '<div id="lecturaTableWrap" class="lectura-table-wrap"></div>' +
        '<div id="lecturaChartWrap" style="margin-top:14px;display:none;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;overflow:visible;position:relative;">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
            '<div style="font-weight:700;color:#0f172a;font-size:14px;" data-i18n="radar.chart_by_period">' + t('radar.chart_by_period', 'Gráfica por periodo') + '</div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:flex-end;">' +
            '<div class="lectura-kc-combo" title="' + t('radar.lectura_kc_title', 'Kc del cultivo (mismo valor que en Clima). ETc = ET₀ × Kc.') + '">' +
              '<label class="lectura-kc-box">' +
                '<span data-i18n="radar.lectura_kc_label">' + t('radar.lectura_kc_label', 'Kc') + '</span>' +
                '<input type="number" id="lectura-kc" min="0" max="2" step="0.01" placeholder="" inputmode="decimal" aria-label="Kc">' +
              '</label>' +
              (window.NpIrrBalance && typeof window.NpIrrBalance.getKcOpenTableButtonHtml === 'function'
                ? window.NpIrrBalance.getKcOpenTableButtonHtml('lectura')
                : '<button type="button" class="np-irr-kc-open-btn" data-kc-prefix="lectura">📋 <span data-i18n="radar.btn_kc_table">' + t('radar.btn_kc_table', 'Rangos FAO') + '</span></button>') +
            '</div>' +
              '<div id="lecturaChartToggles" style="display:flex;flex-wrap:wrap;gap:6px;"></div>' +
            '</div>' +
          '</div>' +
          '<div style="position:relative;width:100%;height:280px;min-height:280px;overflow:visible;">' +
            '<canvas id="lecturaChart"></canvas>' +
          '</div>' +
          '<div style="font-size:10.5px;color:#64748b;margin-top:6px;line-height:1.4;" data-i18n="radar.chart_help" id="lecturaChartHelp">' +
            t('radar.chart_help', 'Izquierda: NDVI / NDMI / NDRE. Derecha: {unit} (ET₀, ETc si hay Kc, lluvia, riego, lluvia+riego). Barras tenues: % de las horas VPD del periodo (<0.5 azul, 0.5–1.5 verde, >1.5 tinto). Cada barra llega a 100%, así un mes corto se compara con uno largo.', { unit: lecturaDepthUnit() }) +
          '</div>' +
        '</div>' +
        '<div id="lecturaGallery" style="margin-top:14px;"></div>' +
      '</div>';
  }
  window.createLecturaSatelitalHTML = createLecturaSatelitalHTML;

  // ---------- costo ----------
  function creditBase() {
    var st = window.__nutriplantRadarNdviStatus;
    var pricing = st && st.pricing;
    var c = pricing && Number(pricing.credits_charged);
    return Number.isFinite(c) && c > 0 ? Math.floor(c) : 1;
  }
  /** Costo FIJO por toda la consulta: 3 normal, 4 si el predio es >30 ha. */
  function lecturaCost() {
    return creditBase() >= 2 ? 4 : 3;
  }
  function updateCostHint() {
    var hint = document.getElementById('lecturaCostHint');
    var credEl = document.getElementById('lecturaCreditsLabel');
    var costEl = document.getElementById('lecturaCreditsCost');
    var badge = document.getElementById('lecturaCreditsBadge');
    var total = lecturaCost();
    var st = window.__nutriplantRadarNdviStatus;
    var availRaw = st && st.credits && Number.isFinite(Number(st.credits.available))
      ? Number(st.credits.available)
      : null;
    var usedN = st && st.credits && Number.isFinite(Number(st.credits.used)) ? Number(st.credits.used) : null;
    var baseN = st && st.credits && Number.isFinite(Number(st.credits.base)) ? Number(st.credits.base) : null;
    var bonusN = st && st.credits && Number.isFinite(Number(st.credits.bonus))
      ? Math.max(0, Math.floor(Number(st.credits.bonus)))
      : 0;
    var avail =
      baseN != null || (st && st.credits && st.credits.bonus != null)
        ? Math.max(0, (baseN != null ? baseN : 20) - (usedN != null ? usedN : 0)) + bonusN
        : availRaw;
    var limit = st && st.credits && Number.isFinite(Number(st.credits.limit))
      ? Number(st.credits.limit)
      : null;
    var pricing = st && st.pricing;
    var ha = pricing && pricing.area_hectares != null ? Number(pricing.area_hectares) : null;
    var maxHa = Number((pricing && (pricing.max_area_ha || (pricing.pricing && pricing.pricing.max_area_ha))) || 250) || 250;
    var overArea = ha != null && Number.isFinite(ha) && ha > maxHa;
    var tone = 'ok';
    if (avail != null && (avail <= 0 || avail < total)) tone = 'low';
    else if (avail != null && avail <= total + 2) tone = 'warn';
    else if (overArea) tone = 'warn';

    if (credEl) {
      if (avail != null) {
        credEl.textContent = bonusN > 0
          ? lecturaT('radar.credits_available_bonus', '{n} disponibles (bonus {bonus})', { n: avail, bonus: bonusN })
          : lecturaT('radar.credits_available', '{n} disponibles', { n: avail });
      } else {
        credEl.textContent = '—';
      }
    }
    if (costEl) costEl.textContent = '';
    if (badge) {
      badge.classList.remove('is-low', 'is-warn');
      if (tone === 'low') badge.classList.add('is-low');
      else if (tone === 'warn') badge.classList.add('is-warn');
      var over30 = total === 4 ? lecturaT('radar.over30', ' (>30 ha)') : '';
      if (overArea) {
        badge.title = lecturaT('radar.query_cost_over', 'Máx. {maxHa} ha · este predio {ha} ha', {
          maxHa: maxHa,
          ha: Math.round(ha * 100) / 100
        });
      } else if (avail != null) {
        badge.title = lecturaT('radar.query_cost_remain', 'Esta consulta: {total} créd.{over30} · quedarían {left}', {
          total: total,
          over30: over30,
          left: Math.max(0, avail - total)
        });
      } else {
        badge.title = lecturaT('radar.query_cost', 'Esta consulta: {total} créditos{over30}', {
          total: total,
          over30: over30
        });
      }
    }
    if (hint) {
      if (overArea) {
        hint.textContent = lecturaT('radar.max_area_hint', 'Radar máximo {maxHa} ha; divide el polígono. Este predio tiene {ha} ha.', {
          maxHa: maxHa,
          ha: Math.round(ha * 100) / 100
        });
      } else {
        hint.textContent = lecturaT('radar.cost_hint', 'Costo de esta consulta: {total} créditos{over30}.', {
          total: total,
          over30: total === 4 ? lecturaT('radar.over30', ' (>30 ha)') : ''
        });
      }
    }
  }
  window.updateLecturaCreditsHint = updateCostHint;

  // ---------- riego m³ ↔ mm (franja regada) ----------
  // Misma regla que balance hídrico: 1 mm sobre 1 ha = 10 m³.
  function round1(v) {
    return Math.round(Number(v) * 10) / 10;
  }
  function getLocationData() {
    var proj = getProject();
    if (!proj || !proj.id) return {};
    if (window.projectStorage && window.projectStorage.loadSection) {
      return window.projectStorage.loadSection('location', proj.id) || {};
    }
    return (proj.location) || {};
  }
  function getCropHa() {
    var loc = getLocationData();
    var ha = loc.areaHectares != null ? Number(loc.areaHectares) : NaN;
    return Number.isFinite(ha) && ha > 0 ? ha : null;
  }
  function suggestFranjaPct() {
    try {
      var proj = getProject();
      if (!proj || !proj.id) return 100;
      var soil = null;
      if (window.projectStorage && window.projectStorage.loadSection) {
        soil = window.projectStorage.loadSection('soil', proj.id);
      }
      var reach = soil && soil.fertility && Number(soil.fertility.reachPct);
      if (Number.isFinite(reach) && reach > 0 && reach <= 100) return Math.round(reach);
    } catch (e) { /* ignore */ }
    return 100;
  }
  function getFranjaPct(state) {
    var p = state && state.franja_pct != null ? Number(state.franja_pct) : NaN;
    if (!Number.isFinite(p) || p <= 0) p = suggestFranjaPct();
    return Math.min(100, Math.max(1, Math.round(p)));
  }
  function irrigatedHa(state) {
    var crop = getCropHa();
    if (crop == null) return null;
    return crop * (getFranjaPct(state) / 100);
  }
  function m3ToMm(m3, iHa) {
    if (m3 == null || !Number.isFinite(Number(m3)) || iHa == null || !(iHa > 0)) return null;
    return round1(Number(m3) / (iHa * 10));
  }
  function mmToM3(mm, iHa) {
    if (mm == null || !Number.isFinite(Number(mm)) || iHa == null || !(iHa > 0)) return null;
    return round1(Number(mm) * iHa * 10);
  }
  function syncRiegoMmFromM3(state) {
    var iHa = irrigatedHa(state);
    (state.rows || []).forEach(function (r) {
      r.riego_mm = m3ToMm(r.riego_m3, iHa);
    });
  }

  // ---------- render tabla / gráfica / galería ----------
  function fmtNum(v, dec) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    return Number(v).toFixed(dec == null ? 2 : dec);
  }
  function statusBadge(row) {
    var hasImg = !!(row.signed_url || row.ndmi_signed_url || row.ndre_signed_url || row.rgb_signed_url);
    // Sin cobertura mínima: no hay imagen, solo motivo.
    if (row.image_omitted || (row.status === 'error' && row.error_code === 'radar_low_coverage' && !hasImg)) {
      var whyOnly =
        row.omit_reason ||
        row.error_message ||
        lecturaT('radar.status_no_image_reason', 'Sin imagen por cobertura insuficiente (nubosidad).');
      return (
        '<span style="color:#b45309;font-weight:700;cursor:help;" title="' +
        esc(whyOnly) +
        '">' + lecturaT('radar.status_no_image', '⚠ Sin imagen') + '</span>'
      );
    }
    if (row.status === 'error') {
      return '<span style="color:#b45309;font-weight:700;" title="' + esc(row.error_message || '') + '">⚠ ' +
        (row.error_code === 'radar_low_coverage'
          ? lecturaT('radar.status_cloudy', 'Nublado')
          : lecturaT('radar.status_error', 'Error')) + '</span>';
    }
    // Imagen publicada aunque incompleta: se muestra + porqué.
    if (hasImg && (row.image_incomplete || row.error_code === 'radar_incomplete_coverage')) {
      var whyInc =
        row.incomplete_reason ||
        row.error_message ||
        lecturaT('radar.status_incomplete_reason', 'Imagen incompleta por nubosidad.');
      return (
        '<span style="color:#166534;font-weight:700;">' + lecturaT('radar.status_ready', '✔ Lista') + '</span>' +
        ' <span style="color:#b45309;font-weight:700;cursor:help;" title="' +
        esc(whyInc) +
        '">' + lecturaT('radar.status_incomplete_suffix', '· incompleta') + '</span>'
      );
    }
    if (row.status === 'done') {
      return '<span style="color:#166534;font-weight:700;">' + lecturaT('radar.status_ready', '✔ Lista') + '</span>';
    }
    if (row.status === 'not_found') return '<span style="color:#94a3b8;">—</span>';
    return '<span style="color:#0369a1;font-weight:700;">' + lecturaT('radar.status_generating', '⏳ Generando…') + '</span>';
  }
  function translateRadarReason(text) {
    var raw = String(text || '');
    if (!raw) return '';
    if (lecturaPrefs().language !== 'en') return raw;
    return raw
      .replace(/Imagen incompleta por nubosidad/g, 'Incomplete image due to cloud cover')
      .replace(/Sin imagen por cobertura insuficiente \(nubosidad\)/g, 'No image due to insufficient coverage (cloud)')
      .replace(/útiles /g, 'useful ')
      .replace(/ con /g, ' with ')
      .replace(/ pasadas? Sentinel/g, function (m) {
        return m.indexOf('pasadas') >= 0 ? ' Sentinel passes' : ' Sentinel pass';
      })
      .replace(/meta ~100% del predio con dato válido/g, 'target ~100% of the field with valid data')
      .replace(/del predio con dato válido/g, 'of the field with valid data')
      .replace(/Quincena incompleta: imagen ampliada al mes calendario de este periodo\./g,
        'Incomplete biweek: image expanded to this period’s calendar month.')
      .replace(/Clima\/riego siguen en /g, 'Climate/irrigation stay on ')
      .replace(/Imagen buscada en mes /g, 'Image searched in month ')
      .replace(/^Imagen incompleta/, 'Incomplete image')
      .replace(/^Sin imagen/, 'No image');
  }
  function incompleteImageReason(r) {
    if (r && (r.incomplete_reason || r.omit_reason || r.error_message)) {
      return translateRadarReason(r.incomplete_reason || r.omit_reason || r.error_message);
    }
    if (!r) return '';
    var pct = r.valid_pct != null ? r.valid_pct : null;
    var n = r.scene_count != null ? r.scene_count : null;
    return lecturaT(
      'radar.status_incomplete_detail',
      'Imagen incompleta por nubosidad — útiles {pct}{scenes}.',
      {
        pct: pct != null ? pct + '%' : '—',
        scenes: n != null
          ? (Number(n) === 1
            ? lecturaT('radar.with_pass_one', ' con {n} pasada Sentinel', { n: n })
            : lecturaT('radar.with_pass_many', ' con {n} pasadas Sentinel', { n: n }))
          : ''
      }
    );
  }
  function omitImageReason(r) {
    if (r && r.omit_reason) return translateRadarReason(r.omit_reason);
    if (r && r.error_message && r.image_omitted) return translateRadarReason(r.error_message);
    var inc = incompleteImageReason(r);
    if (lecturaPrefs().language === 'en') {
      return inc.replace(/^Incomplete image/, 'No image').replace(/^Imagen incompleta/, 'No image');
    }
    return inc.replace(/^Imagen incompleta/, 'Sin imagen');
  }
  function periodIdLabel(r) {
    var idx = Number(r && r.index);
    if (!Number.isFinite(idx) || idx < 0) return '—';
    return 'P' + (idx + 1);
  }
  function periodDaysCount(r) {
    if (!r || !r.date_start || !r.date_end) return null;
    var a = parseIso(String(r.date_start).slice(0, 10));
    var b = parseIso(String(r.date_end).slice(0, 10));
    if (!a || !b) return null;
    var days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
    return days > 0 ? days : null;
  }

  function lecturaTableSignature(state) {
    if (!state || !state.rows || !state.rows.length) return '';
    return (
      'vpdminmax1|etcRainRiego1|hdr2lines1|' +
      String(state.activeRunId || '') +
      '|' +
      lecturaPrefsFingerprint() +
      '|' +
      state.rows
        .slice()
        .sort(function (a, b) { return a.index - b.index; })
        .map(function (r) {
          return String(r.index) + ':' + String(r.date_start || '') + ':' + String(r.date_end || '');
        })
        .join(',')
    );
  }

  function lecturaTableMounted(state) {
    var wrap = document.getElementById('lecturaTableWrap');
    if (!wrap || !state || !state.rows || !state.rows.length) return false;
    if (wrap.getAttribute('data-lectura-sig') !== lecturaTableSignature(state)) return false;
    return wrap.querySelectorAll('tbody tr[data-lectura-index]').length === state.rows.length;
  }

  function setLecturaFieldCell(tr, field, textOrHtml, asHtml) {
    var cell = tr.querySelector('[data-field="' + field + '"]');
    if (!cell) return;
    if (asHtml) cell.innerHTML = textOrHtml;
    else if (cell.textContent !== textOrHtml) cell.textContent = textOrHtml;
  }

  /** Actualiza NDVI/NDMI/NDRE/clima/estado sin reconstruir la tabla (sin parpadeo). */
  function patchTableLive(state) {
    var wrap = document.getElementById('lecturaTableWrap');
    if (!wrap || !lecturaTableMounted(state)) {
      renderTable(state);
      return false;
    }
    if (state.franja_pct == null) state.franja_pct = suggestFranjaPct();
    syncRiegoMmFromM3(state);
    var iHa = irrigatedHa(state);
    (state.rows || []).forEach(function (r) {
      var tr = wrap.querySelector('tr[data-lectura-index="' + r.index + '"]');
      if (!tr) return;
      setLecturaFieldCell(tr, 'ndvi', fmtNum(r.ndvi_mean, 3), false);
      setLecturaFieldCell(tr, 'ndmi', fmtNum(r.ndmi_mean, 3), false);
      setLecturaFieldCell(tr, 'ndre', fmtNum(r.ndre_mean, 3), false);
      setLecturaFieldCell(tr, 'vpd', fmtNum(r.vpd_mean, 2), false);
      setLecturaFieldCell(tr, 'vpd_max', fmtNum(r.vpd_max, 2), false);
      setLecturaFieldCell(tr, 'vpd_min', fmtNum(r.vpd_min, 2), false);
      setLecturaFieldCell(tr, 'vpd_low', fmtNum(r.vpd_hours_low, 0), false);
      setLecturaFieldCell(tr, 'vpd_opt', fmtNum(r.vpd_hours_opt, 0), false);
      setLecturaFieldCell(tr, 'vpd_high', fmtNum(r.vpd_hours_high, 0), false);
      var lowCell = tr.querySelector('[data-field="vpd_low"]');
      var optCell = tr.querySelector('[data-field="vpd_opt"]');
      var highCell = tr.querySelector('[data-field="vpd_high"]');
      if (lowCell) lowCell.title = vpdHoursCellTitle(lecturaT('radar.vpd_hours_low_title', 'Horas VPD bajo'), r.vpd_hours_low, r);
      if (optCell) optCell.title = vpdHoursCellTitle(lecturaT('radar.vpd_hours_opt_title', 'Horas VPD óptimo'), r.vpd_hours_opt, r);
      if (highCell) highCell.title = vpdHoursCellTitle(lecturaT('radar.vpd_hours_high_title', 'Horas VPD alto'), r.vpd_hours_high, r);
      setLecturaFieldCell(tr, 'et0', fmtDepth(r.et0_sum), false);
      setLecturaFieldCell(tr, 'etc', fmtDepth(etcMmForRow(r, getClimateKcForLectura())), false);
      setLecturaFieldCell(tr, 'rain', fmtDepth(r.rain_sum), false);
      setLecturaFieldCell(tr, 'rain_riego', fmtDepth(rainPlusRiegoMm(r, iHa)), false);
      setLecturaFieldCell(tr, 'status', statusBadge(r), true);
      var mmVal = r.riego_mm != null ? r.riego_mm : m3ToMm(r.riego_m3, iHa);
      var mmInp = tr.querySelector('input[data-riego-mm-index="' + r.index + '"]');
      var m3Inp = tr.querySelector('input[data-riego-m3-index="' + r.index + '"]');
      if (mmInp && document.activeElement !== mmInp) {
        mmInp.value = depthInputValue(mmVal);
      }
      if (m3Inp && document.activeElement !== m3Inp) {
        m3Inp.value = volumeInputValue(r.riego_m3);
      }
    });
    return true;
  }

  function renderTable(state) {
    var wrap = document.getElementById('lecturaTableWrap');
    if (!wrap) return;
    if (!state || !state.rows || !state.rows.length) {
      wrap.innerHTML = '';
      wrap.removeAttribute('data-lectura-sig');
      lecturaTableSig = '';
      return;
    }
    if (state.franja_pct == null) state.franja_pct = suggestFranjaPct();
    syncRiegoMmFromM3(state);
    var rows = state.rows.slice().sort(function (a, b) { return a.index - b.index; });
    var cropHa = getCropHa();
    var pct = getFranjaPct(state);
    var iHa = irrigatedHa(state);
    var sig = lecturaTableSignature(state);

    var volU = lecturaVolumeUnit();
    var areaU = lecturaAreaUnit();
    var html = '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:0 0 10px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;color:#334155;">' +
      '<label style="display:flex;align-items:center;gap:6px;font-weight:700;color:#14532d;">' +
        lecturaT('radar.franja_pct_label', '% franja regada') +
        '<input type="number" id="lecturaFranjaPct" min="1" max="100" step="1" value="' + pct + '" style="width:64px;border:1px solid #86efac;border-radius:6px;padding:4px 6px;font-size:13px;font-weight:700;color:#14532d;text-align:right;">' +
        '%' +
      '</label>' +
      '<span>' + lecturaT('radar.field_area_label', 'Predio:') + ' <strong>' + (cropHa != null ? fmtAreaHa(cropHa, 2) : '—') + '</strong></span>' +
      '<span>' + lecturaT('radar.strip_area_label', 'Franja:') + ' <strong>' + (iHa != null ? fmtAreaHa(iHa, 2) : '—') + '</strong></span>' +
      '<span style="color:#64748b;font-size:11px;">' +
      lecturaT(
        lecturaUsesInches() ? 'radar.franja_convert_hint_us' : 'radar.franja_convert_hint',
        lecturaUsesInches()
          ? '1 {unit} on strip ≈ 27,154 US gal × strip acres · edit gal or depth and it converts'
          : '1 {unit} en franja = 10 m³ × ha franja · edita m³ o lámina y se convierte solo',
        { unit: lecturaDepthUnit() }
      ) +
      '</span>' +
    '</div>';

    var haLabel = cropHa != null ? fmtAreaHa(cropHa, 2) : ('— ' + areaU);
    var depthU = lecturaDepthUnit();
    var kpa = lecturaT('radar.kpa_unit', 'kPa');
    var riegoMmHeader = lecturaThTwoLines(
      lecturaT('radar.riego_depth_header', 'Riego'),
      lecturaThUnit(depthU)
    );
    var riegoM3Header = lecturaThTwoLines(
      lecturaT('radar.riego_m3_header', 'Riego'),
      lecturaThUnit(volU) + ' <span class="lectura-th-l2-plain">/ ' + esc(haLabel) + '</span>'
    );

    var headers = [
      [lecturaThTwoLines('ID', ''), lecturaT('radar.period_id_title', 'Identificador del periodo (P1, P2…).'), true, null],
      [
        lecturaThTwoLines(lecturaT('radar.col_days', 'Días'), lecturaT('radar.col_days_sub', 'del periodo')),
        lecturaT('radar.col_days_title', 'Cantidad de días del periodo (fecha inicio → fin, inclusive).'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.col_period', 'Periodo'), lecturaT('radar.col_period_sub', 'fechas')),
        lecturaT('radar.col_period_title', 'Rango de fechas del periodo analizado.'),
        true,
        null
      ],
      [
        lecturaThTwoLines('NDVI', lecturaT('radar.col_ndvi_sub', 'prom')),
        'NDVI = vigor vegetativo. Promedio de píxeles válidos dentro del predio.',
        true,
        null
      ],
      [
        lecturaThTwoLines('NDMI', lecturaT('radar.col_ndmi_sub', 'prom')),
        'NDMI = humedad relativa del dosel. Promedio de píxeles válidos dentro del predio.',
        true,
        null
      ],
      [
        lecturaThTwoLines('NDRE', lecturaT('radar.col_ndre_sub', 'prom')),
        'NDRE = clorofila y estado del dosel (red edge). Promedio de píxeles válidos dentro del predio.',
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.col_vpd_avg_short', 'VPD prom'), lecturaThUnit(kpa)),
        lecturaT('radar.col_vpd_avg_title', 'VPD promedio horario del periodo.'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.col_vpd_max_short', 'VPD máx'), lecturaThUnit(kpa)),
        lecturaT('radar.col_vpd_max_title', 'VPD máximo horario del periodo.'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.col_vpd_min_short', 'VPD mín'), lecturaThUnit(kpa)),
        lecturaT('radar.col_vpd_min_title', 'VPD mínimo horario del periodo.'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.vpd_hours_low_short', 'Horas VPD'), '&lt; 0.5 ' + esc(kpa)),
        lecturaT('radar.vpd_hours_low_title', 'Horas VPD bajo'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.vpd_hours_opt_short', 'Horas VPD'), '0.5–1.5 ' + esc(kpa)),
        lecturaT('radar.vpd_hours_opt_title', 'Horas VPD óptimo'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.vpd_hours_high_short', 'Horas VPD'), '&gt; 1.5 ' + esc(kpa)),
        lecturaT('radar.vpd_hours_high_title', 'Horas VPD alto'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.et0_acum_short', 'ET₀ acum'), lecturaThUnit(depthU)),
        lecturaT('radar.et0_acum_title', 'ET₀ acumulada durante todo el periodo.'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.etc_acum_short', 'ETc acum'), lecturaThUnit(depthU)),
        lecturaT('radar.etc_acum_title', 'ETc = ET₀ × Kc (mismo Kc que en Clima).'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.rain_acum_short', 'Lluvia acum'), lecturaThUnit(depthU)),
        lecturaT('radar.rain_acum_title', 'Lluvia acumulada durante todo el periodo.'),
        true,
        null
      ],
      [
        lecturaThTwoLines(lecturaT('radar.rain_riego_short', 'Lluvia + Riego'), lecturaThUnit(depthU)),
        lecturaT('radar.rain_riego_title', 'Suma de lluvia acumulada y riego (lámina) del periodo.'),
        true,
        null
      ],
      [
        riegoMmHeader,
        lecturaT('radar.riego_mm_cell_title', 'Mismo riego que {vol} (lámina en franja, {unit})', { unit: depthU, vol: volU }),
        true,
        'riegoL'
      ],
      [
        riegoM3Header,
        lecturaT('radar.riego_m3_cell_title', 'Mismo riego que {unit} (volumen del polígono)', { ha: haLabel, unit: depthU, vol: volU }),
        true,
        'riegoR'
      ],
      [
        lecturaThTwoLines(lecturaT('radar.col_status', 'Estado'), lecturaT('radar.col_status_sub', 'satélite')),
        lecturaT('radar.col_status_title', 'Estado de la imagen satelital del periodo.'),
        true,
        null
      ]
    ];
    var colgroup =
      '<colgroup>' +
      '<col class="lectura-col lectura-col-id">' +
      '<col class="lectura-col lectura-col-days">' +
      '<col class="lectura-col lectura-col-period">' +
      '<col class="lectura-col lectura-col-idx"><col class="lectura-col lectura-col-idx"><col class="lectura-col lectura-col-idx">' +
      '<col class="lectura-col lectura-col-vpd"><col class="lectura-col lectura-col-vpd"><col class="lectura-col lectura-col-vpd">' +
      '<col class="lectura-col lectura-col-vpdh"><col class="lectura-col lectura-col-vpdh"><col class="lectura-col lectura-col-vpdh">' +
      '<col class="lectura-col lectura-col-mm"><col class="lectura-col lectura-col-mm"><col class="lectura-col lectura-col-mm"><col class="lectura-col lectura-col-mm">' +
      '<col class="lectura-col lectura-col-riego"><col class="lectura-col lectura-col-riego">' +
      '<col class="lectura-col lectura-col-status">' +
      '</colgroup>';
    var thClass = 'lectura-data-table__th';
    html += '<table class="lectura-data-table">' + colgroup + '<thead><tr>' +
      headers.map(function (h) {
        var cls = thClass;
        if (h[3] === 'riegoL') cls += ' lectura-data-table__th--riego-l';
        else if (h[3] === 'riegoR') cls += ' lectura-data-table__th--riego-r';
        return '<th class="' + cls + '" title="' + esc(h[1]) + '">' + (h[2] ? h[0] : esc(h[0])) + '</th>';
      }).join('') +
      '</tr></thead><tbody>';
    function expandedTip(r) {
      if (!r || !r.lookback_expanded) return '';
      var search =
        r.search_date_start && r.search_date_end
          ? ' ' + lecturaT('radar.image_searched_month', 'Imagen buscada en mes {start} → {end}.', {
              start: r.search_date_start,
              end: r.search_date_end
            })
          : '';
      var scenes =
        Array.isArray(r.scene_dates) && r.scene_dates.length
          ? ' Sentinel: ' + r.scene_dates.join(', ') + '.'
          : '';
      return (
        lecturaT(
          'radar.lookback_expanded_tip',
          'Quincena incompleta: imagen ampliada al mes calendario de este periodo. Clima/riego siguen en {start} – {end}.',
          { start: r.date_start || '', end: r.date_end || '' }
        ) +
        search +
        scenes
      );
    }

    var kcTable = getClimateKcForLectura();
    rows.forEach(function (r, rowIdx) {
      var mmVal = r.riego_mm != null ? r.riego_mm : m3ToMm(r.riego_m3, iHa);
      var tip = expandedTip(r);
      var days = periodDaysCount(r);
      html += '<tr data-lectura-index="' + r.index + '">' +
        '<td title="' + esc(lecturaT('radar.period_id_title', 'ID del periodo')) + '">' +
          esc(periodIdLabel(r)) +
        '</td>' +
        '<td title="' + esc((r.date_start || '') + ' → ' + (r.date_end || '')) + '">' +
          (days != null ? days : '—') +
        '</td>' +
        '<td>' + esc(r.label || '') +
          (r.lookback_expanded
            ? ' <span title="' + esc(tip) + '" style="color:#b45309;cursor:help;">*</span>'
            : '') + '</td>' +
        '<td data-field="ndvi">' + fmtNum(r.ndvi_mean, 3) + '</td>' +
        '<td data-field="ndmi">' + fmtNum(r.ndmi_mean, 3) + '</td>' +
        '<td data-field="ndre">' + fmtNum(r.ndre_mean, 3) + '</td>' +
        '<td data-field="vpd">' + fmtNum(r.vpd_mean, 2) + '</td>' +
        '<td data-field="vpd_max" title="' + esc(lecturaT('radar.col_vpd_max_title', 'VPD máximo horario del periodo.')) + '">' + fmtNum(r.vpd_max, 2) + '</td>' +
        '<td data-field="vpd_min" title="' + esc(lecturaT('radar.col_vpd_min_title', 'VPD mínimo horario del periodo.')) + '">' + fmtNum(r.vpd_min, 2) + '</td>' +
        '<td data-field="vpd_low" title="' + esc(vpdHoursCellTitle(lecturaT('radar.vpd_hours_low_title', 'Horas VPD bajo'), r.vpd_hours_low, r)) + '">' + fmtNum(r.vpd_hours_low, 0) + '</td>' +
        '<td data-field="vpd_opt" title="' + esc(vpdHoursCellTitle(lecturaT('radar.vpd_hours_opt_title', 'Horas VPD óptimo'), r.vpd_hours_opt, r)) + '">' + fmtNum(r.vpd_hours_opt, 0) + '</td>' +
        '<td data-field="vpd_high" title="' + esc(vpdHoursCellTitle(lecturaT('radar.vpd_hours_high_title', 'Horas VPD alto'), r.vpd_hours_high, r)) + '">' + fmtNum(r.vpd_hours_high, 0) + '</td>' +
        '<td data-field="et0">' + fmtDepth(r.et0_sum) + '</td>' +
        '<td data-field="etc" title="' + esc(lecturaT('radar.etc_acum_title', 'ETc = ET₀ × Kc (mismo Kc que en Clima).')) + '">' + fmtDepth(etcMmForRow(r, kcTable)) + '</td>' +
        '<td data-field="rain">' + fmtDepth(r.rain_sum) + '</td>' +
        '<td data-field="rain_riego" title="' + esc(lecturaT('radar.rain_riego_title', 'Suma de lluvia acumulada y riego (lámina) del periodo.')) + '">' + fmtDepth(rainPlusRiegoMm(r, iHa)) + '</td>' +
        '<td class="lectura-data-table__td--riego-l" title="' + esc(lecturaT('radar.riego_mm_cell_title', 'Mismo riego que {vol} (lámina en franja, {unit})', { unit: depthU, vol: volU })) + '">' +
          '<input type="number" min="0" step="' + (lecturaUsesInches() ? '0.01' : '0.1') + '" value="' + esc(depthInputValue(mmVal)) +
          '" data-riego-mm-index="' + r.index + '" placeholder="0" title="' + esc(lecturaT('radar.riego_mm_input_title', 'Lámina en franja regada (mismo riego que {vol})', { vol: volU })) + '"' +
          (iHa == null ? ' disabled' : '') + '>' +
        '</td>' +
        '<td class="lectura-data-table__td--riego-r" title="' + esc(lecturaT('radar.riego_m3_cell_title', 'Mismo riego que {unit} (volumen del polígono)', { unit: depthU, vol: volU })) + '">' +
          '<input type="number" min="0" step="' + (lecturaUsesInches() ? '1' : '0.1') + '" value="' + esc(volumeInputValue(r.riego_m3)) +
          '" data-riego-m3-index="' + r.index + '" placeholder="0" title="' + esc(lecturaT('radar.riego_m3_input_title', 'Volumen total referido al polígono ({ha}) — mismo riego que {unit}', { ha: haLabel, unit: depthU, vol: volU })) + '">' +
        '</td>' +
        '<td data-field="status">' + statusBadge(r) + '</td>' +
      '</tr>';
    });
    html += '</tbody></table>';
    html +=
      '<div style="font-size:11px;color:#64748b;margin-top:6px;">' +
      lecturaT(
        'radar.table_footnote',
        '<span style="color:#0f766e;font-weight:700;">Riego {unit}</span> y <span style="color:#0f766e;font-weight:700;">{vol}</span> son el <strong>mismo riego</strong>: editas uno y se convierte el otro. <span style="color:#b45309;">*</span> la imagen usó el <strong>mes calendario</strong>; clima y riego siguen en los 15 días del periodo.',
        { unit: depthU, vol: volU }
      ) +
      (cropHa == null
        ? ' <span style="color:#b45309;">' +
          lecturaT('radar.need_ha_convert', 'Guarda el polígono con área (ha) para convertir m³ ↔ {unit}.', { unit: depthU }) +
          '</span>'
        : '') +
      '</div>';
    wrap.innerHTML = html;
    wrap.setAttribute('data-lectura-sig', sig);
    lecturaTableSig = sig;

    var franjaInp = document.getElementById('lecturaFranjaPct');
    if (franjaInp) {
      franjaInp.addEventListener('change', function () {
        var v = parseFloat(franjaInp.value);
        state.franja_pct = Number.isFinite(v) ? Math.min(100, Math.max(1, Math.round(v))) : 100;
        syncRiegoMmFromM3(state);
        saveState(state);
        lecturaChartWaterFp = '';
        destroyLecturaChart();
        renderTable(state);
        renderChart(state);
      });
    }
    wrap.querySelectorAll('input[data-riego-m3-index]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var idx = parseInt(inp.getAttribute('data-riego-m3-index'), 10);
        var row = (state.rows || []).find(function (x) { return x.index === idx; });
        if (!row) return;
        var v = parseFloat(inp.value);
        var m3Si = Number.isFinite(v) ? volumeDisplayToM3(v) : null;
        row.riego_m3 = m3Si != null ? round1(m3Si) : null;
        row.riego_mm = m3ToMm(row.riego_m3, irrigatedHa(state));
        saveState(state);
        inp.value = volumeInputValue(row.riego_m3);
        var mmInp = wrap.querySelector('input[data-riego-mm-index="' + idx + '"]');
        if (mmInp) mmInp.value = depthInputValue(row.riego_mm);
        var rrCell = wrap.querySelector('tr[data-lectura-index="' + idx + '"] [data-field="rain_riego"]');
        if (rrCell) rrCell.textContent = fmtDepth(rainPlusRiegoMm(row, irrigatedHa(state)));
        lecturaChartWaterFp = '';
        destroyLecturaChart();
        renderChart(state);
      });
    });
    wrap.querySelectorAll('input[data-riego-mm-index]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var idx = parseInt(inp.getAttribute('data-riego-mm-index'), 10);
        var row = (state.rows || []).find(function (x) { return x.index === idx; });
        if (!row) return;
        var v = parseFloat(inp.value);
        var iHaNow = irrigatedHa(state);
        if (iHaNow == null) {
          alert(
            lecturaT(
              'radar.need_ha_convert',
              'Guarda el polígono del predio (con área en ha) para convertir {unit} ↔ m³.',
              { unit: lecturaDepthUnit() }
            )
          );
          return;
        }
        var mmSi = Number.isFinite(v) ? parseDepthInput(v) : null;
        row.riego_mm = mmSi != null ? round1(mmSi) : null;
        row.riego_m3 = mmToM3(row.riego_mm, iHaNow);
        saveState(state);
        inp.value = depthInputValue(row.riego_mm);
        var m3Inp = wrap.querySelector('input[data-riego-m3-index="' + idx + '"]');
        if (m3Inp) m3Inp.value = volumeInputValue(row.riego_m3);
        var rrCellMm = wrap.querySelector('tr[data-lectura-index="' + idx + '"] [data-field="rain_riego"]');
        if (rrCellMm) rrCellMm.textContent = fmtDepth(rainPlusRiegoMm(row, iHaNow));
        lecturaChartWaterFp = '';
        destroyLecturaChart();
        renderChart(state);
      });
    });
  }

  function chipStyle(on, color) {
    return 'border:1px solid ' + (on ? color : '#cbd5e1') +
      ';background:' + (on ? color : '#fff') +
      ';color:' + (on ? '#fff' : '#475569') +
      ';border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;';
  }
  function fillLecturaKcInput() {
    var inp = document.getElementById('lectura-kc');
    if (!inp || document.activeElement === inp) return;
    var kc = getClimateKcForLectura();
    if (kc != null) {
      inp.value = String(Math.round(kc * 100) / 100);
      return;
    }
    // No borrar un valor que el usuario acaba de poner si aún no está en el proyecto.
    if (String(inp.value || '').trim() !== '') return;
    inp.value = '';
  }

  function refreshLecturaKcDependentUi(state) {
    if (!state) state = loadState();
    if (!state) return;
    patchTableLive(state);
    renderChartToggles(state);
    renderChart(state);
  }

  var lecturaKcChartTimer = null;
  function persistLecturaKcFromInput() {
    var inp = document.getElementById('lectura-kc');
    if (!inp) return;
    var raw = String(inp.value || '').trim();
    var kc = raw === '' ? null : parseFloat(raw);
    if (kc != null && !(Number.isFinite(kc) && kc >= 0)) return;
    lastLecturaKcShown = kc;
    if (window.NpIrrBalance && typeof window.NpIrrBalance.writeSharedProjectKc === 'function') {
      window.NpIrrBalance.writeSharedProjectKc(kc, null);
    }
    if (lecturaKcChartTimer) clearTimeout(lecturaKcChartTimer);
    lecturaKcChartTimer = setTimeout(function () {
      refreshLecturaKcDependentUi(loadState());
    }, 180);
  }

  var lastLecturaKcShown = undefined;
  function syncLecturaKcFromShared() {
    var detailKc =
      arguments.length && arguments[0] && arguments[0].detail && arguments[0].detail.kc != null
        ? Number(arguments[0].detail.kc)
        : null;
    if (detailKc != null && Number.isFinite(detailKc) && detailKc >= 0) {
      var inp = document.getElementById('lectura-kc');
      if (inp) inp.value = String(Math.round(detailKc * 100) / 100);
      lastLecturaKcShown = detailKc;
    } else {
      fillLecturaKcInput();
    }
    var kc = getClimateKcForLectura();
    if (kc == null && detailKc != null && Number.isFinite(detailKc)) kc = detailKc;
    if (kc === lastLecturaKcShown && detailKc == null) return;
    lastLecturaKcShown = kc;
    refreshLecturaKcDependentUi(loadState());
  }

  function renderChartToggles(state) {
    var box = document.getElementById('lecturaChartToggles');
    if (!box) return;
    fillLecturaKcInput();
    var kc = getClimateKcForLectura();
    var chips = [
      { key: 'ndvi', label: 'NDVI', color: '#16a34a' },
      { key: 'ndmi', label: 'NDMI', color: '#0369a1' },
      { key: 'ndre', label: 'NDRE', color: '#0f766e' },
      { key: 'vpd', label: lecturaT('radar.vpd_hours_chip', 'VPD horas'), color: '#7f1d1d' },
      { key: 'et0', label: 'ET₀', color: '#a16207' }
    ];
    if (kc != null) {
      var kcLabel = Math.round(kc * 100) / 100;
      chips.push({ key: 'etc', label: 'ETc (Kc=' + kcLabel + ')', color: '#5f7a86' });
    }
    chips.push(
      { key: 'rain', label: lecturaT('radar.rain_chip', 'Lluvia'), color: '#2563eb' },
      { key: 'riego', label: lecturaT('radar.riego_chip', 'Riego {unit}', { unit: lecturaDepthUnit() }), color: '#7c3aed' },
      {
        key: 'rainRiego',
        label: lecturaT('radar.rain_riego_chip', 'Lluvia + Riego'),
        color: '#0e7490'
      }
    );
    box.innerHTML = chips.map(function (c) {
      return '<button type="button" data-lectura-series="' + c.key + '" style="' +
        chipStyle(!!lecturaSeriesVis[c.key], c.color) + '" title="' + esc(lecturaT('radar.toggle_series', 'Mostrar / ocultar {label}', { label: c.label })) + '">' +
        c.label + '</button>';
    }).join('');
    box.querySelectorAll('[data-lectura-series]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-lectura-series');
        lecturaSeriesVis[key] = !lecturaSeriesVis[key];
        renderChartToggles(state);
        renderChart(state);
      });
    });
  }
  function ensureChartJs(callback) {
    if (typeof Chart !== 'undefined') {
      if (typeof callback === 'function') callback();
      return;
    }
    if (typeof window.loadChartJs === 'function') {
      window.loadChartJs(function () {
        if (typeof callback === 'function') callback();
      });
      return;
    }
    if (window.__lecturaChartJsLoading) {
      window.__lecturaChartJsLoading.push(callback);
      return;
    }
    window.__lecturaChartJsLoading = [callback];
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
    s.onload = function () {
      var cbs = window.__lecturaChartJsLoading || [];
      window.__lecturaChartJsLoading = null;
      cbs.forEach(function (cb) {
        try { if (typeof cb === 'function') cb(); } catch (e) {}
      });
    };
    s.onerror = function () {
      window.__lecturaChartJsLoading = null;
      console.warn('Lectura Satelital: no se pudo cargar Chart.js');
    };
    document.head.appendChild(s);
  }

  function getLecturaTooltipEl() {
    var el = document.getElementById('lecturaChartTooltip');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'lecturaChartTooltip';
    el.setAttribute('role', 'tooltip');
    el.style.cssText =
      'position:absolute;z-index:40;pointer-events:none;display:none;' +
      'min-width:200px;max-width:min(320px,92vw);padding:10px 12px;border-radius:10px;' +
      'background:rgba(15,23,42,0.94);color:#f8fafc;font-size:12px;line-height:1.35;' +
      'box-shadow:0 12px 28px rgba(15,23,42,0.35);border:1px solid rgba(148,163,184,0.35);';
    var host = document.getElementById('lecturaChartWrap') || document.body;
    host.style.position = host.style.position || 'relative';
    host.appendChild(el);
    return el;
  }

  function hideLecturaTooltip() {
    var el = document.getElementById('lecturaChartTooltip');
    if (el) el.style.display = 'none';
  }

  function lecturaTipColor(ds) {
    if (!ds) return '#94a3b8';
    var c = ds.borderColor || ds.backgroundColor || '#94a3b8';
    if (Array.isArray(c)) c = c[0];
    return String(c || '#94a3b8');
  }

  function lecturaTipRank(ds) {
    if (!ds) return 99;
    var lab = String(ds.label || '');
    if (lab === 'NDVI') return 1;
    if (lab === 'NDMI') return 2;
    if (lab === 'NDRE') return 3;
    if (/ET[₀0]/i.test(lab) && !/^ETc/i.test(lab)) return 10;
    if (/^ETc/i.test(lab)) return 11;
    if (/Lluvia\s*\+|Rain\s*\+/i.test(lab)) return 14;
    if (/Lluvia|Rain/i.test(lab)) return 12;
    if (/Riego|Irrigation/i.test(lab)) return 13;
    if (ds.yAxisID === 'yMm') return 14;
    if (ds.yAxisID === 'yIdx') return 5;
    return 50;
  }

  function buildLecturaExternalTooltipHtml(title, points, row) {
    function rowHtml(color, text, bold) {
      return (
        '<div style="display:flex;align-items:flex-start;gap:8px;margin:2px 0;">' +
        (color
          ? '<span style="width:10px;height:10px;border-radius:2px;background:' +
            color +
            ';flex-shrink:0;margin-top:3px;"></span>'
          : '<span style="width:10px;flex-shrink:0;"></span>') +
        '<span style="font-weight:' +
        (bold ? '800' : '600') +
        ';">' +
        esc(text) +
        '</span></div>'
      );
    }
    function sep() {
      return '<div style="height:1px;background:rgba(248,250,252,0.28);margin:7px 0;"></div>';
    }
    var html = '<div style="font-weight:800;margin:0 0 6px;font-size:12.5px;">' + esc(title || '') + '</div>';
    var sat = [];
    var water = [];
    (points || []).forEach(function (p) {
      if (!p || !p.dataset) return;
      if (p.dataset.yAxisID === 'yHours') return;
      if (p.dataset.hidden) return;
      var lab = String(p.dataset.label || '');
      var raw = p.parsed && p.parsed.y != null ? p.parsed.y : p.raw;
      var text =
        raw == null || !Number.isFinite(Number(raw))
          ? lab + ': —'
          : lab + ': ' + Number(raw);
      var item = { rank: lecturaTipRank(p.dataset), color: lecturaTipColor(p.dataset), text: text, lab: lab };
      if (item.rank <= 5) sat.push(item);
      else water.push(item);
    });
    sat.sort(function (a, b) { return a.rank - b.rank; });
    water.sort(function (a, b) { return a.rank - b.rank; });
    sat.forEach(function (it) { html += rowHtml(it.color, it.text, false); });
    if (sat.length && water.length) html += sep();
    water.forEach(function (it) { html += rowHtml(it.color, it.text, false); });
    if (!row) return html;
    if (sat.length || water.length) html += sep();
    if (row.vpd_max != null && Number.isFinite(Number(row.vpd_max))) {
      html += rowHtml(null, lecturaT('radar.tooltip_vpd_max', 'VPD máximo') + ': ' + Number(row.vpd_max).toFixed(2) + ' kPa', false);
    }
    if (row.vpd_min != null && Number.isFinite(Number(row.vpd_min))) {
      html += rowHtml(null, lecturaT('radar.tooltip_vpd_min', 'VPD mínimo') + ': ' + Number(row.vpd_min).toFixed(2) + ' kPa', false);
    }
    var den = vpdHoursCounted(row);
    function hourLine(labelKey, fallback, hours, color) {
      if (hours == null || !Number.isFinite(Number(hours))) return '';
      var h = Number(hours);
      var base = lecturaT(labelKey, fallback) + ': ' + h;
      if (den > 0) base += ' (' + (Math.round((h / den) * 1000) / 10) + '%)';
      return rowHtml(color, base, false);
    }
    if (lecturaSeriesVis.vpd) {
      html += sep();
      html += hourLine('radar.vpd_hours_high_label', 'Horas VPD >1.5', row.vpd_hours_high, 'rgba(127,29,29,0.9)');
      html += hourLine('radar.vpd_hours_opt_label', 'Horas VPD 0.5–1.5', row.vpd_hours_opt, 'rgba(22,163,74,0.9)');
      html += hourLine('radar.vpd_hours_low_label', 'Horas VPD <0.5', row.vpd_hours_low, 'rgba(29,78,216,0.9)');
    }
    var tot =
      (Number(row.vpd_hours_low) || 0) +
      (Number(row.vpd_hours_opt) || 0) +
      (Number(row.vpd_hours_high) || 0);
    var exp =
      row.vpd_hours_expected != null
        ? row.vpd_hours_expected
        : periodHoursExpected(row.date_start, row.date_end);
    html += sep();
    html +=
      '<div style="margin-top:2px;padding:6px 8px;border-radius:7px;background:#0f766e;font-weight:800;text-align:center;">' +
      esc(
        exp != null
          ? lecturaT('radar.vpd_hours_footer', 'Horas VPD: {tot} / {exp} h del periodo', { tot: tot, exp: exp })
          : lecturaT('radar.vpd_hours_footer_short', 'Horas VPD: {tot} h', { tot: tot })
      ) +
      '</div>';
    return html;
  }

  function externalLecturaTooltip(context) {
    var tip = getLecturaTooltipEl();
    var tooltip = context.tooltip;
    if (!tooltip || tooltip.opacity === 0 || !tooltip.dataPoints || !tooltip.dataPoints.length) {
      tip.style.display = 'none';
      return;
    }
    var idx = tooltip.dataPoints[0].dataIndex;
    var row = lecturaChartRows[idx] || null;
    var title = tooltip.title && tooltip.title.length ? tooltip.title.join(' ') : (row && row.label) || '';
    tip.innerHTML = buildLecturaExternalTooltipHtml(title, tooltip.dataPoints, row);
    tip.style.display = 'block';
    tip.style.visibility = 'hidden';

    var canvas = context.chart && context.chart.canvas;
    var host = tip.parentElement || document.getElementById('lecturaChartWrap');
    if (!canvas || !host) {
      tip.style.visibility = 'visible';
      return;
    }
    var canvasRect = canvas.getBoundingClientRect();
    var hostRect = host.getBoundingClientRect();
    var caretX = tooltip.caretX;
    var caretY = tooltip.caretY;
    // Medir tras pintar
    var tw = tip.offsetWidth || 240;
    var th = tip.offsetHeight || 180;
    var left = canvasRect.left - hostRect.left + caretX - tw / 2;
    var top = canvasRect.top - hostRect.top + caretY - th - 14;
    // Si no cabe arriba, poner debajo del punto (el HTML puede sobresalir del canvas sin cortarse).
    if (top < 6) top = canvasRect.top - hostRect.top + caretY + 16;
    left = Math.max(6, Math.min(left, Math.max(6, host.clientWidth - tw - 6)));
    tip.style.left = left + 'px';
    tip.style.top = Math.max(6, top) + 'px';
    tip.style.visibility = 'visible';
  }

  function destroyLecturaChart() {
    hideLecturaTooltip();
    if (lecturaChart) {
      try { lecturaChart.destroy(); } catch (e) {}
      lecturaChart = null;
    }
    lecturaChartSeriesFp = '';
    lecturaChartWaterFp = '';
    var canvas = document.getElementById('lecturaChart');
    if (canvas && typeof Chart !== 'undefined' && typeof Chart.getChart === 'function') {
      try {
        var existing = Chart.getChart(canvas);
        if (existing) existing.destroy();
      } catch (e2) {}
    }
  }

  function lecturaChartIsAlive() {
    if (!lecturaChart || !lecturaChart.canvas) return false;
    try {
      if (!lecturaChart.canvas.isConnected) return false;
      if (typeof Chart !== 'undefined' && typeof Chart.getChart === 'function') {
        var bound = Chart.getChart(lecturaChart.canvas);
        if (bound && bound !== lecturaChart) return false;
      }
      // Host con tamaño no basta: a veces Chart.js quedó en 0×0 (blanca hasta cambiar de pestaña).
      return lecturaChartHostReady(lecturaChart.canvas) && lecturaChartDrawnOk();
    } catch (e) {
      return false;
    }
  }

  function renderChart(state) {
    var wrap = document.getElementById('lecturaChartWrap');
    var canvas = document.getElementById('lecturaChart');
    if (!wrap || !canvas) return;
    if (!state || !state.rows || !state.rows.length) {
      wrap.style.display = 'none';
      destroyLecturaChart();
      lecturaChartPrefsFp = '';
      return;
    }
    if (typeof Chart === 'undefined') {
      ensureChartJs(function () { renderChart(state); });
      return;
    }
    if (state.franja_pct == null) state.franja_pct = suggestFranjaPct();
    syncRiegoMmFromM3(state);
    // Mismo orden que las miniaturas: más reciente a la izquierda.
    var rows = state.rows.slice().sort(function (a, b) { return a.index - b.index; });
    lecturaChartRows = rows;
    var labels = rows.map(function (r) { return r.label; });
    var iHa = irrigatedHa(state);
    var depthU = lecturaDepthUnit();
    var prefsFp = lecturaPrefsFingerprint();
    var waterFp = rows
      .map(function (r) {
        return [
          r.rain_sum,
          riegoMmForRow(r, iHa),
          rainPlusRiegoMm(r, iHa),
          r.et0_sum,
          getClimateKcForLectura()
        ].join(':');
      })
      .join('|');
    // Lluvia/riego/ETc: soft-update de Chart.js a veces no redibuja hasta cambiar de pestaña.
    var forceRebuild =
      prefsFp !== lecturaChartPrefsFp ||
      waterFp !== lecturaChartWaterFp ||
      !lecturaChartIsAlive();
    var hoursMax = 100;
    var helpEl = document.getElementById('lecturaChartHelp');
    if (helpEl) {
      helpEl.textContent = lecturaT(
        'radar.chart_help',
        'Izquierda: NDVI / NDMI / NDRE. Derecha: {unit} (ET₀, ETc si hay Kc en Clima, lluvia, riego, lluvia+riego). Barras tenues: % de las horas VPD del periodo (<0.5 azul, 0.5–1.5 verde, >1.5 tinto). Cada barra llega a 100%, así un mes corto se compara con uno largo.',
        { unit: depthU }
      );
    }
    var vpdLowLabel = lecturaT('radar.vpd_hours_low_pct', '% VPD <0.5');
    var vpdOptLabel = lecturaT('radar.vpd_hours_opt_pct', '% VPD 0.5–1.5');
    var vpdHighLabel = lecturaT('radar.vpd_hours_high_pct', '% VPD >1.5');
    var ds = [
      {
        type: 'bar',
        seriesKey: 'vpdLow',
        label: vpdLowLabel,
        yAxisID: 'yHours',
        data: rows.map(function (r) { return vpdHoursSharePct(r.vpd_hours_low, r); }),
        backgroundColor: 'rgba(29, 78, 216, 0.26)',
        borderColor: 'rgba(29, 78, 216, 0.42)',
        borderWidth: 1,
        stack: 'vpdHours',
        order: 3,
        barPercentage: 0.72,
        categoryPercentage: 0.78,
        hidden: !lecturaSeriesVis.vpd
      },
      {
        type: 'bar',
        seriesKey: 'vpdOpt',
        label: vpdOptLabel,
        yAxisID: 'yHours',
        data: rows.map(function (r) { return vpdHoursSharePct(r.vpd_hours_opt, r); }),
        backgroundColor: 'rgba(22, 163, 74, 0.18)',
        borderColor: 'rgba(22, 163, 74, 0.35)',
        borderWidth: 1,
        stack: 'vpdHours',
        order: 3,
        barPercentage: 0.72,
        categoryPercentage: 0.78,
        hidden: !lecturaSeriesVis.vpd
      },
      {
        type: 'bar',
        seriesKey: 'vpdHigh',
        label: vpdHighLabel,
        yAxisID: 'yHours',
        data: rows.map(function (r) { return vpdHoursSharePct(r.vpd_hours_high, r); }),
        backgroundColor: 'rgba(127, 29, 29, 0.26)',
        borderColor: 'rgba(127, 29, 29, 0.44)',
        borderWidth: 1,
        stack: 'vpdHours',
        order: 3,
        barPercentage: 0.72,
        categoryPercentage: 0.78,
        hidden: !lecturaSeriesVis.vpd
      },
      {
        type: 'line',
        seriesKey: 'ndvi',
        label: 'NDVI',
        yAxisID: 'yIdx',
        data: rows.map(function (r) { return r.ndvi_mean; }),
        borderColor: '#16a34a',
        backgroundColor: '#16a34a',
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2.5,
        order: 1,
        hidden: !lecturaSeriesVis.ndvi
      },
      {
        type: 'line',
        seriesKey: 'ndmi',
        label: 'NDMI',
        yAxisID: 'yIdx',
        data: rows.map(function (r) { return r.ndmi_mean; }),
        borderColor: '#0369a1',
        backgroundColor: '#0369a1',
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2.5,
        order: 1,
        hidden: !lecturaSeriesVis.ndmi
      },
      {
        type: 'line',
        seriesKey: 'ndre',
        label: 'NDRE',
        yAxisID: 'yIdx',
        data: rows.map(function (r) { return r.ndre_mean; }),
        borderColor: '#0f766e',
        backgroundColor: '#0f766e',
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2.5,
        order: 1,
        hidden: !lecturaSeriesVis.ndre
      },
      {
        type: 'line',
        seriesKey: 'et0',
        label: lecturaT('radar.et0_acum_header', 'ET₀ acum ({unit})', { unit: depthU }),
        yAxisID: 'yMm',
        data: rows.map(function (r) { return depthSeriesFromMm(r.et0_sum); }),
        borderColor: '#a16207',
        backgroundColor: '#a16207',
        borderDash: [4, 3],
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2,
        order: 1,
        hidden: !lecturaSeriesVis.et0
      },
      {
        type: 'line',
        seriesKey: 'rain',
        label: lecturaT('radar.rain_acum_header', 'Lluvia acum ({unit})', { unit: depthU }),
        yAxisID: 'yMm',
        data: rows.map(function (r) { return depthSeriesFromMm(r.rain_sum); }),
        borderColor: '#2563eb',
        backgroundColor: '#2563eb',
        borderDash: [2, 3],
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2,
        order: 1,
        hidden: !lecturaSeriesVis.rain
      },
      {
        type: 'line',
        seriesKey: 'riego',
        label: lecturaT('radar.riego_chip', 'Riego {unit}', { unit: depthU }),
        yAxisID: 'yMm',
        data: rows.map(function (r) {
          return depthSeriesFromMm(riegoMmForRow(r, iHa));
        }),
        borderColor: '#7c3aed',
        backgroundColor: '#7c3aed',
        borderDash: [6, 3],
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2,
        order: 1,
        hidden: !lecturaSeriesVis.riego
      },
      {
        type: 'line',
        seriesKey: 'rainRiego',
        label: lecturaT('radar.rain_riego_header', 'Lluvia + Riego ({unit})', { unit: depthU }),
        yAxisID: 'yMm',
        data: rows.map(function (r) {
          return depthSeriesFromMm(rainPlusRiegoMm(r, iHa));
        }),
        borderColor: '#0e7490',
        backgroundColor: '#0e7490',
        tension: 0.3,
        spanGaps: true,
        pointRadius: 3,
        borderWidth: 2.5,
        order: 1,
        hidden: !lecturaSeriesVis.rainRiego
      }
    ];
    var kc = getClimateKcForLectura();
    var etcData = etcSeriesFromRows(rows, kc);
    if (etcData) {
      var kcLabel = Math.round(kc * 100) / 100;
      ds.splice(7, 0, {
        type: 'line',
        seriesKey: 'etc',
        label: 'ETc (Kc=' + kcLabel + ') ' + depthU,
        yAxisID: 'yMm',
        data: etcData,
        borderColor: '#5f7a86',
        backgroundColor: '#5f7a86',
        borderDash: [3, 5],
        tension: 0.3,
        spanGaps: true,
        pointRadius: 2,
        borderWidth: 1.75,
        order: 1,
        hidden: !lecturaSeriesVis.etc
      });
    }
    wrap.style.display = 'block';
    ensureLecturaChartHostSize(canvas);
    ensureLecturaChartResizeObserver();
    var yMmTitle = depthU + ' (ET₀ / ETc / ' +
      (lecturaPrefs().language === 'en' ? 'rain / irrigation / rain+irrigation)' : 'lluvia / riego / lluvia+riego)');
    var seriesFp = ds.map(function (d) { return d.seriesKey || d.label; }).join('|');
    if (seriesFp !== lecturaChartSeriesFp) forceRebuild = true;

    // Soft-update by seriesKey (not index): ETc splice used to shift indexes and leave
    // «Lluvia + Riego» stuck with the rain series values.
    if (
      !forceRebuild &&
      lecturaChartIsAlive() &&
      lecturaChart.data &&
      Array.isArray(lecturaChart.data.labels) &&
      lecturaChart.data.labels.join('|') === labels.join('|') &&
      Array.isArray(lecturaChart.data.datasets) &&
      lecturaChart.data.datasets.length === ds.length
    ) {
      var oldByKey = {};
      var softOk = true;
      lecturaChart.data.datasets.forEach(function (oldDs) {
        if (oldDs && oldDs.seriesKey) oldByKey[oldDs.seriesKey] = oldDs;
      });
      ds.forEach(function (neu) {
        var oldDs = neu.seriesKey ? oldByKey[neu.seriesKey] : null;
        if (!oldDs) {
          softOk = false;
          return;
        }
        oldDs.data = Array.isArray(neu.data) ? neu.data.slice() : neu.data;
        oldDs.hidden = neu.hidden;
        if (neu.label) oldDs.label = neu.label;
      });
      if (softOk) {
        if (lecturaChart.options && lecturaChart.options.scales) {
          if (lecturaChart.options.scales.yHours) lecturaChart.options.scales.yHours.max = hoursMax;
          if (lecturaChart.options.scales.yMm && lecturaChart.options.scales.yMm.title) {
            lecturaChart.options.scales.yMm.title.text = yMmTitle;
          }
        }
        try {
          // 'active' fuerza reparseo de datos (update('none') dejaba Lluvia+Riego pegada a lluvia).
          lecturaChart.update('active');
          lecturaChartPrefsFp = prefsFp;
          lecturaChartSeriesFp = seriesFp;
          lecturaChartWaterFp = waterFp;
          var togglesBox = document.getElementById('lecturaChartToggles');
          if (togglesBox && !togglesBox.children.length) renderChartToggles(state);
          requestAnimationFrame(function () {
            try {
              if (lecturaChart) lecturaChart.resize();
              if (
                lecturaChart &&
                (!lecturaChartHostReady(lecturaChart.canvas) || !lecturaChartDrawnOk())
              ) {
                lecturaChartPrefsFp = '';
                lecturaChartSeriesFp = '';
                lecturaChartWaterFp = '';
                destroyLecturaChart();
                renderChart(state);
              }
            } catch (eR) {}
          });
          return;
        } catch (e) {
          /* fall through to rebuild */
        }
      }
    }
    renderChartToggles(state);
    destroyLecturaChart();
    wrap.style.display = 'block';
    ensureLecturaChartHostSize(canvas);
    ensureLecturaChartResizeObserver();
    // Tab still hidden (Radar Polígono): defer until host has size — avoid Chart.js blank canvas.
    if (!lecturaChartHostReady(canvas)) {
      lecturaChartPrefsFp = '';
      lecturaChartSeriesFp = '';
      lecturaChartWaterFp = '';
      if (!window.__lecturaChartDeferPending) {
        window.__lecturaChartDeferPending = true;
        var tries = 0;
        var deferDraw = function () {
          tries += 1;
          var c = document.getElementById('lecturaChart');
          var w = document.getElementById('lecturaChartWrap');
          if (!c || !w || !state || !state.rows || !state.rows.length) {
            window.__lecturaChartDeferPending = false;
            return;
          }
          w.style.display = 'block';
          ensureLecturaChartHostSize(c);
          ensureLecturaChartResizeObserver();
          if (lecturaChartHostReady(c)) {
            window.__lecturaChartDeferPending = false;
            renderChart(state);
            return;
          }
          if (tries > 90) {
            // Still hidden — ResizeObserver / tab switch will rebuild when visible.
            window.__lecturaChartDeferPending = false;
            return;
          }
          requestAnimationFrame(deferDraw);
        };
        requestAnimationFrame(deferDraw);
      }
      return;
    }
    try {
      lecturaChart = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        plugins: [lecturaPeriodLanesPlugin],
        data: { labels: labels, datasets: ds },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          onHover: function (evt, els) {
            highlightLecturaPeriod(els && els.length ? els[0].index : null);
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: false,
              external: externalLecturaTooltip,
              mode: 'index',
              intersect: false,
              filter: function (item) {
                return !(item && item.dataset && item.dataset.yAxisID === 'yHours');
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              ticks: {
                maxRotation: 40,
                font: { size: 10 },
                callback: function (value, index) {
                  var label = this.getLabelForValue(value);
                  return (index + 1) + ' · ' + label;
                }
              }
            },
            yIdx: {
              type: 'linear',
              position: 'left',
              min: 0,
              max: 1,
              title: { display: true, text: 'NDVI / NDMI / NDRE', font: { size: 11 } },
              grid: { color: 'rgba(148,163,184,0.25)' },
              ticks: { font: { size: 10 } }
            },
            yMm: {
              type: 'linear',
              position: 'right',
              min: 0,
              title: { display: true, text: yMmTitle, font: { size: 11 } },
              grid: { drawOnChartArea: false },
              ticks: { font: { size: 10 } }
            },
            yHours: {
              type: 'linear',
              position: 'right',
              display: false,
              min: 0,
              max: hoursMax,
              stacked: true,
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
      lecturaChartPrefsFp = prefsFp;
      lecturaChartSeriesFp = seriesFp;
      lecturaChartWaterFp = waterFp;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          try {
            if (lecturaChart && typeof lecturaChart.resize === 'function') lecturaChart.resize();
            // Primera pintura a veces queda blanca (buffer 0); reintentar sin esperar cambio de pestaña.
            if (lecturaChart && !lecturaChartDrawnOk()) {
              setTimeout(function () {
                try {
                  if (!lecturaChart) return;
                  lecturaChart.resize();
                  if (!lecturaChartDrawnOk()) {
                    lecturaChartPrefsFp = '';
                    lecturaChartSeriesFp = '';
                    lecturaChartWaterFp = '';
                    destroyLecturaChart();
                    window.__lecturaChartDeferPending = false;
                    renderChart(state);
                  } else {
                    lecturaChart.update('resize');
                  }
                } catch (eFix) {}
              }, 120);
            }
          } catch (e3) {}
        });
      });
    } catch (err) {
      console.warn('Lectura Satelital chart', err);
      destroyLecturaChart();
      lecturaChartPrefsFp = '';
    }
    if (canvas && !canvas.dataset.lecturaHoverBound) {
      canvas.dataset.lecturaHoverBound = '1';
      canvas.addEventListener('mouseleave', function () {
        highlightLecturaPeriod(null);
      });
    }
  }

  // ---------- visor grande (lightbox) ----------
  function openLecturaLightbox(url, title, subtitle) {
    var overlay = document.getElementById('lecturaLightbox');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'lecturaLightbox';
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.96);display:flex;align-items:center;justify-content:center;padding:8px;';
      overlay.innerHTML =
        '<button type="button" id="lecturaLightboxClose" ' +
          'style="position:absolute;top:10px;right:10px;z-index:2;display:inline-flex;align-items:center;gap:6px;' +
          'background:#2563eb;color:#fff;border:none;border-radius:999px;padding:9px 16px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.35);">' +
          '✕ Cerrar' +
        '</button>' +
        '<figure id="lecturaLightboxFigure" style="margin:0;max-width:min(99vw,1900px);max-height:96vh;width:100%;display:flex;flex-direction:column;gap:6px;align-items:center;">' +
          '<figcaption id="lecturaLightboxTitle" style="color:#fff;font-size:15px;font-weight:800;text-align:center;"></figcaption>' +
          '<img id="lecturaLightboxImg" alt="" style="max-width:100%;width:auto;max-height:90vh;height:auto;object-fit:contain;background:transparent;">' +
          '<div id="lecturaLightboxSub" style="color:#cbd5e1;font-size:12px;text-align:center;"></div>' +
        '</figure>';
      document.body.appendChild(overlay);
      function closeLb() { overlay.style.display = 'none'; }
      overlay.addEventListener('click', function (ev) { if (ev.target === overlay) closeLb(); });
      var closeBtn = overlay.querySelector('#lecturaLightboxClose');
      if (closeBtn) closeBtn.addEventListener('click', closeLb);
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && overlay.style.display !== 'none') closeLb();
      });
    }
    // Si el overlay ya existía con tamaños viejos, agranda en cada apertura (laptop).
    var fig = overlay.querySelector('#lecturaLightboxFigure') || overlay.querySelector('figure');
    var img = overlay.querySelector('#lecturaLightboxImg');
    if (fig) {
      fig.style.maxWidth = 'min(99vw, 1900px)';
      fig.style.maxHeight = '96vh';
      fig.style.width = '100%';
    }
    if (img) {
      img.style.maxHeight = '90vh';
      img.style.maxWidth = '100%';
      img.style.width = 'auto';
      img.style.height = 'auto';
      img.style.objectFit = 'contain';
      img.style.background = 'transparent';
      img.style.borderRadius = '0';
      img.style.boxShadow = 'none';
      img.src = url;
      img.alt = title || '';
    }
    var t = overlay.querySelector('#lecturaLightboxTitle');
    var s = overlay.querySelector('#lecturaLightboxSub');
    if (t) t.textContent = title || '';
    if (s) s.textContent = subtitle || '';
    overlay.style.display = 'flex';
  }

  function renderGallery(state) {
    var el = document.getElementById('lecturaGallery');
    if (!el) return;
    if (!state || !state.rows || !state.rows.length) { el.innerHTML = ''; return; }
    // Solo periodos con al menos una imagen útil: si hubo nubes, no se muestra hueco vacío.
    var rows = state.rows
      .slice()
      .sort(function (a, b) { return a.index - b.index; })
      .filter(function (r) { return !!(r.signed_url || r.ndmi_signed_url || r.ndre_signed_url || r.rgb_signed_url); });
    if (!rows.length) {
      var skipped = (state.rows || []).filter(function (r) {
        return r.status === 'error' || r.error_code === 'radar_low_coverage';
      }).length;
      el.innerHTML = skipped
        ? '<div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:12.5px;line-height:1.45;">' +
            'Sin imágenes para mostrar: ' + skipped + ' periodo(s) quedaron sin mapa por nubosidad. Los datos de clima y riego siguen en la tabla.' +
          '</div>'
        : '';
      return;
    }
    var count = Math.max(1, rows.length);
    var gridStyle = 'display:grid;grid-template-columns:repeat(' + count + ',minmax(0,1fr));gap:8px;align-items:stretch;';
    var allCount = (state.rows || []).length;
    var skippedCount = allCount - rows.length;
    function scaleLegend(kind) {
      var cfg = {
        ndvi: {
          title: lecturaT('radar.scale_ndvi_title', 'Escala NDVI relativa al predio'),
          color: '#166534',
          bar: 'linear-gradient(90deg,#7f1d1d,#b91c1c,#ea580c,#f59e0b,#fde68a,#bef264,#65a30d,#15803d,#064e3b)',
          tip: lecturaT('radar.scale_ndvi_tip_gallery', 'Verde = mayor vigor dentro de ese predio/periodo; rojo = menor. No es escala absoluta universal.'),
          help: lecturaT('radar.scale_rel_help', 'Color según los niveles de <strong>ese predio y periodo</strong> (píxeles válidos dentro del polígono), no un valor fijo absoluto.')
        },
        ndmi: {
          title: lecturaT('radar.scale_ndmi_title', 'Escala NDMI relativa al predio'),
          color: '#0369a1',
          bar: 'linear-gradient(90deg,#7c2d12,#ea580c,#f59e0b,#fde68a,#bbf7d0,#22c55e,#0f766e,#0369a1)',
          tip: lecturaT('radar.scale_ndmi_tip_gallery', 'Azul/verde = mayor humedad relativa del dosel dentro de ese predio/periodo; naranja/café = menor.'),
          help: lecturaT('radar.scale_rel_help', 'Color según los niveles de <strong>ese predio y periodo</strong> (píxeles válidos dentro del polígono), no un valor fijo absoluto.')
        },
        ndre: {
          title: lecturaT('radar.scale_ndre_title', 'Escala NDRE relativa al predio'),
          color: '#0f766e',
          bar: 'linear-gradient(90deg,#7f1d1d,#c2410c,#ca8a04,#eab308,#a3e635,#22c55e,#0d9488,#0f766e,#134e4a)',
          tip: lecturaT('radar.scale_ndre_tip_gallery', 'Teal/verde = mayor clorofila / dosel dentro de ese predio/periodo; rojo/ámbar = menor.'),
          help: lecturaT('radar.scale_rel_help', 'Color según los niveles de <strong>ese predio y periodo</strong> (píxeles válidos dentro del polígono), no un valor fijo absoluto.')
        },
        rgb: {
          title: lecturaT('radar.scale_rgb_title_short', 'Vista natural RGB'),
          color: '#334155',
          bar: 'linear-gradient(90deg,#1e3a8a,#2563eb,#22c55e,#eab308,#ea580c,#b91c1c)',
          tip: lecturaT('radar.scale_rgb_tip_gallery', 'Colores naturales del predio (bandas azul/verde/rojo de Sentinel-2).'),
          help: lecturaT('radar.scale_rgb_help_gallery', 'Imagen en color natural del mismo predio/periodo (píxeles válidos dentro del polígono).')
        },
        clouds: {
          title: lecturaT('radar.scale_clouds_title', 'Máscara de nubes Sentinel-2'),
          color: '#6d28d9',
          bar: 'linear-gradient(90deg,#7c3aed,#64748b,#cbd5e1,#ffffff)',
          tip: lecturaT('radar.scale_clouds_tip_gallery', 'Morado = sombra; blanco/gris = nube; transparente = superficie despejada.'),
          help: lecturaT('radar.scale_clouds_help_gallery', 'Máscara SCL del mismo predio y periodo; las zonas transparentes quedaron despejadas.')
        }
      };
      var c = cfg[kind] || cfg.ndvi;
      var isRgb = kind === 'rgb';
      var isClouds = kind === 'clouds';
      return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;font-size:11px;color:#475569;">' +
        '<span style="font-weight:700;color:' + c.color + ';">' + c.title + '</span>' +
        (isRgb ? '' : (isClouds ? '<span>' + lecturaT('radar.scale_clouds_low', 'Morado = sombra') + '</span>' : '<span>' + lecturaT('radar.scale_low_short', 'Menor') + '</span>')) +
        '<span style="width:140px;height:8px;border-radius:999px;background:' + c.bar + ';display:inline-block;" title="' + esc(c.tip) + '"></span>' +
        (isRgb ? '' : (isClouds ? '<span>' + lecturaT('radar.scale_clouds_high', 'Blanco = nube') + '</span>' : '<span>' + lecturaT('radar.scale_high_short', 'Mayor') + '</span>')) +
        '<span style="color:#64748b;line-height:1.35;">' + c.help + '</span>' +
      '</div>';
    }
    function miniCardUrl(r, key) {
      if (key === 'ndvi') return r.signed_url || null;
      if (key === 'ndmi') return r.ndmi_signed_url || null;
      if (key === 'ndre') return r.ndre_signed_url || null;
      if (key === 'rgb') return r.rgb_signed_url || null;
      if (key === 'clouds') return r.cloud_mask_signed_url || null;
      return null;
    }
    function miniCard(r, key, label, color, periodIdx) {
      var omitted = !!r.image_omitted && !(r.signed_url || r.ndmi_signed_url || r.ndre_signed_url || r.rgb_signed_url || r.cloud_mask_signed_url);
      var incomplete = !omitted && !!(r.image_incomplete || r.error_code === 'radar_incomplete_coverage');
      var url = omitted ? null : miniCardUrl(r, key);
      var metaParts = [];
      if (r.avg_cloud_cover != null) metaParts.push(lecturaT('radar.clouds_approx', 'nubes ~{pct}%', { pct: esc(r.avg_cloud_cover) }));
      if (r.valid_pct != null) metaParts.push(lecturaT('radar.useful_pct', 'útil {pct}%', { pct: esc(r.valid_pct) }));
      if (r.scene_count != null) {
        metaParts.push(
          Number(r.scene_count) === 1
            ? lecturaT('radar.scene_pass_one', '{n} pasada', { n: r.scene_count })
            : lecturaT('radar.scene_pass_many', '{n} pasadas', { n: r.scene_count })
        );
      }
      if (incomplete) metaParts.push(lecturaT('radar.meta_incomplete', 'incompleta'));
      if (r.lookback_expanded) {
        if (r.search_date_start && r.search_date_end) {
          metaParts.push('mes ' + esc(r.search_date_start) + '→' + esc(r.search_date_end) + '*');
        } else {
          metaParts.push('mes*');
        }
      }
      if (Array.isArray(r.scene_dates) && r.scene_dates.length) {
        metaParts.push('Sentinel ' + esc(r.scene_dates.join(', ')));
      }
      var meta = metaParts.join(' · ');
      var why = omitted ? omitImageReason(r) : incomplete ? incompleteImageReason(r) : '';
      var tip =
        (why ? why + ' ' : '') +
        (r.lookback_expanded
          ? lecturaT('radar.period_climate_tip', 'Periodo clima: {start} – {end}. ', {
              start: r.date_start || '',
              end: r.date_end || ''
            })
          : '') +
        meta;
      var lane = lecturaLaneColor(periodIdx);
      var n = Number(periodIdx) + 1;
      return '<figure class="lectura-mini-card" data-lectura-period="' + periodIdx + '" style="--lane:' + lane + ';margin:0;min-width:0;border:1px solid #e2e8f0;border-top:4px solid ' + lane + ';border-radius:10px;background:#fff;padding:6px;">' +
        '<figcaption style="font-size:10.5px;line-height:1.25;font-weight:800;color:' + color + ';margin:0 0 4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + esc(r.label || '') + '">' +
          '<span class="lectura-period-chip" style="background:' + lane + ';">' + n + '</span> ' +
          esc(r.label || '') +
          (incomplete ? ' <span style="color:#b45309;">*</span>' : '') +
        '</figcaption>' +
        (url
          ? '<img src="' + esc(url) + '" alt="' + label + ' ' + esc(r.label) + '" data-lectura-zoom="1" data-zoom-title="' + esc(label + ' · ' + (r.label || '')) + '" data-zoom-sub="' + esc(tip) + '" style="width:100%;height:142px;object-fit:contain;border-radius:7px;display:block;background:transparent;cursor:zoom-in;' +
            (incomplete ? 'outline:2px solid #f59e0b;' : '') +
            '" title="' + esc(incomplete ? why : lecturaT('radar.tap_to_enlarge', 'Toca para ver en grande')) + '">'
          : '<div style="height:142px;display:flex;align-items:center;justify-content:center;text-align:center;color:#92400e;background:#fffbeb;border:1px dashed #f59e0b;border-radius:7px;font-size:10.5px;line-height:1.35;padding:8px;" title="' +
            esc(why || tip) +
            '">' +
            esc(why || 'Sin ' + label) +
            '</div>') +
        '<div style="font-size:9.5px;color:' + (incomplete || omitted ? '#b45309' : '#64748b') + ';text-align:center;margin-top:4px;line-height:1.3;' +
          (omitted || incomplete ? '' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;') +
          '" title="' + esc(tip) + '">' +
          esc(why || meta || '\u00a0') +
        '</div>' +
      '</figure>';
    }
    var html =
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin:4px 0 2px;">' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="font-weight:700;color:#0f172a;font-size:14px;">' + lecturaT('radar.gallery_title', 'Imágenes comparativas por periodo') + '</div>' +
          '<div style="font-size:11px;color:#64748b;margin:2px 0 0;line-height:1.4;">' + lecturaT('radar.gallery_align_hint', 'El mismo número y color une cada columna de la gráfica con su imagen de abajo.') + '</div>' +
        '</div>' +
        createRadarNorthBadgeHTML({ size: 'sm', inline: true }) +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:10px;background:#fff;overflow-x:auto;position:relative;">' +
        '<div style="font-size:12px;font-weight:800;color:#166534;margin:0 0 4px;">' + lecturaT('radar.gallery_ndvi', 'NDVI — vigor vegetativo') + '</div>' +
        scaleLegend('ndvi') +
        '<div style="' + gridStyle + 'min-width:' + (count * 118) + 'px;">' +
          rows.map(function (r, i) { return miniCard(r, 'ndvi', 'NDVI', '#166534', i); }).join('') +
        '</div>' +
        '<div style="font-size:12px;font-weight:800;color:#0369a1;margin:14px 0 4px;">' + lecturaT('radar.gallery_ndmi', 'NDMI — humedad del dosel') + '</div>' +
        scaleLegend('ndmi') +
        '<div style="' + gridStyle + 'min-width:' + (count * 118) + 'px;">' +
          rows.map(function (r, i) { return miniCard(r, 'ndmi', 'NDMI', '#0369a1', i); }).join('') +
        '</div>' +
        '<div style="font-size:12px;font-weight:800;color:#0f766e;margin:14px 0 4px;">' + lecturaT('radar.gallery_ndre', 'NDRE — clorofila y estado del dosel') + '</div>' +
        scaleLegend('ndre') +
        '<div style="' + gridStyle + 'min-width:' + (count * 118) + 'px;">' +
          rows.map(function (r, i) { return miniCard(r, 'ndre', 'NDRE', '#0f766e', i); }).join('') +
        '</div>' +
        '<div style="font-size:12px;font-weight:800;color:#6d28d9;margin:14px 0 4px;">' + lecturaT('radar.gallery_clouds', '☁️ Nubes y sombras — máscara SCL') + '</div>' +
        scaleLegend('clouds') +
        '<div style="' + gridStyle + 'min-width:' + (count * 118) + 'px;">' +
          rows.map(function (r, i) { return miniCard(r, 'clouds', lecturaT('radar.clouds_label', 'Nubes SCL'), '#6d28d9', i); }).join('') +
        '</div>' +
        '<div style="font-size:10.5px;color:#64748b;margin-top:8px;">' +
          lecturaT(
            'radar.gallery_footer',
            '* mes = quincena ampliada al mes calendario solo para la imagen (clima/riego = periodo de 15 d). El color compara zonas dentro del mismo predio/periodo; el valor numérico promedio está en la tabla. Toca cualquier imagen para verla en grande.'
          ) +
          (skippedCount
            ? ' · ' + lecturaT('radar.gallery_skipped', '{n} periodo(s) sin imagen por nubes no se muestran aquí (sí quedan en la tabla).', { n: skippedCount })
            : '') +
        '</div>' +
      '</div>';
    el.innerHTML = html;
    el.querySelectorAll('img[data-lectura-zoom]').forEach(function (img) {
      img.addEventListener('click', function () {
        openLecturaLightbox(img.src, img.getAttribute('data-zoom-title') || '', img.getAttribute('data-zoom-sub') || '');
      });
    });
    el.querySelectorAll('[data-lectura-period]').forEach(function (card) {
      card.addEventListener('mouseenter', function () {
        highlightLecturaPeriod(card.getAttribute('data-lectura-period'));
      });
      card.addEventListener('mouseleave', function () {
        highlightLecturaPeriod(null);
      });
    });
  }

  function renderRunSelector(state) {
    var wrap = document.getElementById('lecturaRunsWrap');
    var sel = document.getElementById('lecturaRunSelect');
    var delBtn = document.getElementById('lecturaBtnDeleteRun');
    if (!wrap || !sel) return;
    var runs = state && Array.isArray(state.runs) ? state.runs : [];
    if (!runs.length) {
      wrap.style.display = 'none';
      sel.innerHTML = '';
      if (delBtn) delBtn.disabled = true;
      return;
    }
    wrap.style.display = 'flex';
    sel.disabled = false;
    if (delBtn) delBtn.disabled = false;
    sel.innerHTML = runs
      .map(function (run, idx) {
        var tag = run.id === state.activeRunId ? ' (viendo)' : idx === 0 ? '' : '';
        return (
          '<option value="' +
          esc(run.id) +
          '"' +
          (run.id === state.activeRunId ? ' selected' : '') +
          '>' +
          esc(runLabel(run) + tag) +
          '</option>'
        );
      })
      .join('');
  }

  function switchLecturaRun(runId) {
    var state = loadState();
    if (!state || !runId) return;
    var found = (state.runs || []).some(function (r) {
      return r && r.id === runId;
    });
    if (!found) return;
    state.activeRunId = runId;
    applyActiveToTop(state);
    saveState(state);
    var f = document.getElementById('lecturaFreq');
    var c = document.getElementById('lecturaCount');
    var e = document.getElementById('lecturaEndDate');
    if (f && state.frequency) f.value = state.frequency;
    if (c && state.periods) c.value = String(state.periods);
    if (e && state.endDate) e.value = state.endDate;
    renderAll(state);
    setStatus('Mostrando bloque: ' + runLabel(getActiveRun(state)));
    refreshLectura();
  }

  async function deleteLecturaRun() {
    var state = loadState();
    if (!state || !Array.isArray(state.runs) || !state.runs.length) {
      alert(lecturaT('radar.delete_block_none', 'No hay bloque seleccionado para borrar.'));
      return;
    }
    var sel = document.getElementById('lecturaRunSelect');
    var runId = (sel && sel.value) || state.activeRunId || (state.runs[0] && state.runs[0].id);
    if (!runId) {
      alert(lecturaT('radar.delete_block_none', 'No hay bloque seleccionado para borrar.'));
      return;
    }
    var run = null;
    for (var i = 0; i < state.runs.length; i++) {
      if (state.runs[i] && String(state.runs[i].id) === String(runId)) {
        run = state.runs[i];
        break;
      }
    }
    if (!run) {
      alert(lecturaT('radar.delete_block_none', 'No hay bloque seleccionado para borrar.'));
      return;
    }

    var ok = window.confirm(
      lecturaT(
        'radar.delete_block_confirm',
        '¿Borrar este bloque de Lectura Satelital de la nube?\n\nSe eliminarán las imágenes NDVI/NDMI/NDRE/RGB de todos sus periodos y ya no aparecerá en la lista. Esta acción no se puede deshacer.'
      ) +
        '\n\n' +
        runLabel(run)
    );
    if (!ok) return;

    var token = await getToken();
    var proj = getProject();
    if (!token || !proj || !proj.id) {
      alert(lecturaT('radar.delete_block_fail', 'No se pudo borrar el bloque.'));
      return;
    }

    var ids = [];
    (run.rows || []).forEach(function (r) {
      if (r && r.request_id) ids.push(String(r.request_id));
    });

    var delBtn = document.getElementById('lecturaBtnDeleteRun');
    var prevTxt = delBtn ? delBtn.textContent : '';
    if (delBtn) {
      delBtn.disabled = true;
      delBtn.textContent = '…';
    }
    setStatus(lecturaT('radar.delete_block_busy', 'Borrando bloque de la nube…'));

    try {
      var res = await fetch(apiUrl('/api/radar-ndvi'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          action: 'delete',
          project_id: String(proj.id),
          request_ids: ids,
          lectura_run_id: String(runId)
        })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.ok) {
        throw new Error(data.message || data.error || lecturaT('radar.delete_block_fail', 'No se pudo borrar el bloque.'));
      }

      // Actualizar estado local (el servidor ya limpió la nube).
      state = loadState() || state;
      state.runs = (state.runs || []).filter(function (r) {
        return r && String(r.id) !== String(runId);
      });
      if (!state.runs.length) {
        state.rows = [];
        state.activeRunId = null;
        state.updatedAt = new Date().toISOString();
        saveState(state);
        renderAll(state);
        setStatus(lecturaT('radar.delete_block_ok', 'Bloque borrado de la nube.'));
        return;
      }
      if (String(state.activeRunId) === String(runId)) {
        state.activeRunId = state.runs[0].id;
      }
      applyActiveToTop(state);
      saveState(state);
      var f = document.getElementById('lecturaFreq');
      var c = document.getElementById('lecturaCount');
      var e = document.getElementById('lecturaEndDate');
      if (f && state.frequency) f.value = state.frequency;
      if (c && state.periods) c.value = String(state.periods);
      if (e && state.endDate) e.value = state.endDate;
      renderAll(state);
      setStatus(lecturaT('radar.delete_block_ok', 'Bloque borrado de la nube.'));
      refreshLectura();
      if (typeof window.refreshRadarNdviStatus === 'function') {
        window.refreshRadarNdviStatus().catch(function () {});
      }
    } catch (err) {
      console.warn('deleteLecturaRun:', err);
      alert(
        lecturaT('radar.delete_block_fail', 'No se pudo borrar el bloque.') +
          (err && err.message ? '\n\n' + err.message : '')
      );
      setStatus(lecturaT('radar.delete_block_fail', 'No se pudo borrar el bloque.'));
    } finally {
      if (delBtn) {
        delBtn.disabled = false;
        delBtn.textContent = prevTxt || lecturaT('radar.btn_delete_block', '🗑 Borrar bloque');
      }
    }
  }

  /**
   * mode:
   *  - 'full' (default): reconstruye selector + tabla + gráfica + galería
   *  - 'live': parchea tabla/gráfica sin parpadeo; galería sí se refresca (imágenes)
   */
  function renderAll(state, mode) {
    var live = mode === 'live';
    if (!live) renderRunSelector(state);
    if (live && lecturaTableMounted(state)) {
      patchTableLive(state);
      renderChart(state);
      renderGallery(state);
      return;
    }
    renderRunSelector(state);
    renderTable(state);
    renderChart(state);
    renderGallery(state);
  }

  function setStatus(msg) {
    var el = document.getElementById('lecturaStatusHint');
    if (!el) return;
    var text = msg || '';
    var isBusy = /⏳|Generando|Enviando|Actualizando|Obteniendo/.test(text);
    if (isBusy) {
      el.innerHTML =
        '<span style="display:inline-block;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-weight:800;font-size:13px;padding:7px 12px;border-radius:8px;line-height:1.45;">' +
        text +
        '</span>';
    } else {
      el.innerHTML = text;
    }
  }

  // ---------- polling de estado ----------
  function stopPoll() { if (lecturaPollTimer) { clearInterval(lecturaPollTimer); lecturaPollTimer = null; } }

  async function fetchLecturaStatus(ids) {
    var token = await getToken();
    var proj = getProject();
    if (!token || !proj || !proj.id) return [];
    var res = await fetch(apiUrl('/api/radar-ndvi'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ action: 'lectura_status', project_id: String(proj.id), request_ids: ids })
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.message || data.error || 'No se pudo consultar estado');
    return data.items || [];
  }

  function mergeStatusIntoState(state, items) {
    items.forEach(function (it) {
      var row = state.rows.find(function (r) { return String(r.request_id) === String(it.id); });
      if (!row) return;
      row.status = it.status;
      if (String(it.status || '') === 'not_found') {
        // Ref de otro proyecto (duplicado/asignado) o borrada: sin recuadro fantasma.
        row.signed_url = null;
        row.ndmi_signed_url = null;
        row.ndre_signed_url = null;
        row.rgb_signed_url = null;
        row.cloud_mask_signed_url = null;
        row.request_id = null;
        row.error_message = null;
        row.error_code = null;
        return;
      }
      if (it.ndvi_mean != null) row.ndvi_mean = it.ndvi_mean;
      if (it.ndmi_mean != null) row.ndmi_mean = it.ndmi_mean;
      if (it.ndre_mean != null) row.ndre_mean = it.ndre_mean;
      if (it.valid_pct != null) row.valid_pct = it.valid_pct;
      if (it.avg_cloud_cover != null) row.avg_cloud_cover = it.avg_cloud_cover;
      if (it.scene_count != null) row.scene_count = it.scene_count;
      row.lookback_expanded = !!it.lookback_expanded;
      if (it.expanded_to) row.expanded_to = it.expanded_to;
      if (it.search_date_start) row.search_date_start = it.search_date_start;
      if (it.search_date_end) row.search_date_end = it.search_date_end;
      if (Array.isArray(it.scene_dates) && it.scene_dates.length) row.scene_dates = it.scene_dates;
      row.image_omitted = !!it.image_omitted;
      row.image_incomplete = !!it.image_incomplete;
      if (it.omit_reason) row.omit_reason = it.omit_reason;
      if (it.incomplete_reason) row.incomplete_reason = it.incomplete_reason;
      if (it.signed_url) row.signed_url = it.signed_url;
      if (it.ndmi_signed_url) row.ndmi_signed_url = it.ndmi_signed_url;
      if (it.ndre_signed_url) row.ndre_signed_url = it.ndre_signed_url;
      if (it.rgb_signed_url) row.rgb_signed_url = it.rgb_signed_url;
      if (it.cloud_mask_signed_url) row.cloud_mask_signed_url = it.cloud_mask_signed_url;
      if (row.image_omitted) {
        row.signed_url = null;
        row.ndmi_signed_url = null;
        row.ndre_signed_url = null;
        row.rgb_signed_url = null;
        row.cloud_mask_signed_url = null;
      }
      if (it.error_message) row.error_message = it.error_message;
      if (it.error_code) row.error_code = it.error_code;
    });
  }

  async function pollUntilDone(state) {
    stopPoll();
    var ids = state.rows.map(function (r) { return r.request_id; }).filter(Boolean);
    if (!ids.length) return;
    var attempts = 0;
    lecturaPollTimer = setInterval(async function () {
      attempts++;
      try {
        var items = await fetchLecturaStatus(ids);
        mergeStatusIntoState(state, items);
        saveState(state);
        renderAll(state, 'live');
        var pending = state.rows.filter(function (r) { return r.status === 'pending' || r.status === 'processing'; });
        var done = state.rows.filter(function (r) { return r.status === 'done'; });
        if (!pending.length) {
          stopPoll();
          await enrichClimateAndFinish(state);
        } else {
          setStatus('⏳ Generando ' + done.length + '/' + state.rows.length + ' periodos… puede tardar unos minutos por la disponibilidad satelital.');
        }
      } catch (e) {
        console.warn('Lectura poll:', e);
      }
      if (attempts > 60) { stopPoll(); setStatus('El proceso está tardando más de lo normal. Pulsa «Mostrar imágenes» en unos minutos.'); }
    }, 20000);
  }

  async function enrichClimateAndFinish(state) {
    setStatus('🌦️ Obteniendo VPD, ET₀ y lluvia por periodo…');
    var coords = getPolygonCoords();
    var center = polygonCenter(coords);
    if (center) {
      for (var i = 0; i < state.rows.length; i++) {
        var row = state.rows[i];
        // ET₀ = 0 en un periodo de 15 días es físicamente imposible: es un cero
        // falso de una respuesta vacía de Open-Meteo. Igual el patrón de horas
        // 0 / total / 0 (sin ninguna hora baja ni alta). En esos casos se vuelve
        // a pedir el clima y se sobreescribe.
        var suspectEt0 = Number(row.et0_sum) === 0;
        var suspectHours =
          row.vpd_hours_low != null &&
          Number(row.vpd_hours_low) === 0 &&
          Number(row.vpd_hours_high) === 0;
        var needsClimate =
          row.vpd_mean == null ||
          row.vpd_min == null ||
          row.vpd_max == null ||
          row.et0_sum == null ||
          row.rain_sum == null ||
          row.vpd_hours_low == null ||
          suspectEt0 ||
          suspectHours;
        if (!needsClimate) continue;
        try {
          var clim = await fetchClimateForPeriod(center, { date_start: row.date_start, date_end: row.date_end });
          if (clim.vpd_mean != null) row.vpd_mean = clim.vpd_mean;
          if (clim.vpd_min != null) row.vpd_min = clim.vpd_min;
          if (clim.vpd_max != null) row.vpd_max = clim.vpd_max;
          if (clim.et0_sum != null) row.et0_sum = clim.et0_sum;
          if (clim.rain_sum != null) row.rain_sum = clim.rain_sum;
          if (clim.vpd_hours_low != null) {
            row.vpd_hours_low = clim.vpd_hours_low;
            row.vpd_hours_opt = clim.vpd_hours_opt;
            row.vpd_hours_high = clim.vpd_hours_high;
            row.vpd_hours_total = clim.vpd_hours_total;
            row.vpd_hours_expected = clim.vpd_hours_expected;
            if (row.vpd_mean == null) row.vpd_mean = clim.vpd_mean;
            if (row.vpd_min == null) row.vpd_min = clim.vpd_min;
            if (row.vpd_max == null) row.vpd_max = clim.vpd_max;
          }
        } catch (e) { console.warn('Lectura clima:', e); }
      }
    }
    state.updatedAt = new Date().toISOString();
    saveState(state);
    renderAll(state, 'live');
    var cloudFails = state.rows.filter(function (r) {
      return (
        r.error_code === 'radar_low_coverage' ||
        /nubes|nubosidad|cobertura satelital útil|píxeles válidos|No hay escenas/i.test(
          String(r.error_message || '') + ' ' + String(r.error_code || '')
        )
      );
    });
    var otherFails = state.rows.filter(function (r) {
      return r.status === 'error' && cloudFails.indexOf(r) < 0;
    });
    var okImg = state.rows.filter(function (r) { return !!(r.signed_url || r.ndmi_signed_url || r.ndre_signed_url || r.rgb_signed_url); }).length;
    var nCloud = cloudFails.length;
    var nOther = otherFails.length;

    if (!nCloud && !nOther) {
      setStatus(
        lecturaT(
          'radar.history_complete',
          '✔ Histórico completo. Edita el riego en m³ o {unit} (con % de franja arriba) para completar la correlación.',
          { unit: lecturaDepthUnit() }
        )
      );
    } else if (okImg > 0 && nCloud && !nOther) {
      var labels = cloudFails
        .map(function (r) { return r.label || ('#' + (r.index + 1)); })
        .slice(0, 3)
        .join(', ');
      var more = nCloud > 3 ? '…' : '';
      setStatus(
        '✔ Histórico listo (' + okImg + ' con imagen). ' +
        nCloud + ' periodo' + (nCloud === 1 ? '' : 's') +
        ' sin mapa por nubosidad' +
        (labels ? ' (' + labels + more + ')' : '') +
        ': solo se omitió esa imagen; clima y riego siguen en la tabla.'
      );
    } else if (okImg > 0 && nOther) {
      setStatus(
        '✔ Histórico listo (' + okImg + ' con imagen). ' +
        nOther + ' periodo' + (nOther === 1 ? '' : 's') +
        ' no se pudo generar (error técnico, no necesariamente nubes). Pulsa «Mostrar imágenes» o vuelve a generar.'
      );
    } else if (nCloud && !nOther) {
      setStatus(
        '✔ Histórico listo, pero ninguna imagen salió útil por nubosidad. Los datos de clima y riego sí quedaron en la tabla.'
      );
    } else {
      setStatus(
        '⚠ Histórico con errores técnicos al generar imágenes (no necesariamente nubosidad). Clima y riego pueden estar en la tabla. Prueba «Mostrar imágenes» o vuelve a generar.'
      );
    }
  }

  // ---------- generar ----------
  async function generateLectura() {
    var token = await getToken();
    if (!token) { alert('Inicia sesión con tu cuenta en la nube.'); return; }
    var proj = getProject();
    if (!proj || !proj.id) { alert('Selecciona un proyecto.'); return; }
    var coords = getPolygonCoords();
    if (!coords || coords.length < 3) { alert('Traza y guarda el polígono del predio en la pestaña «Polígono / NDVI y NDMI».'); return; }

    var localHa = null;
    try {
      var st = window.__nutriplantRadarNdviStatus;
      if (st && st.pricing && st.pricing.area_hectares != null) localHa = Number(st.pricing.area_hectares);
      if (localHa == null && proj.location && proj.location.areaHectares != null) {
        localHa = Number(proj.location.areaHectares);
      }
      if (localHa == null && nutriPlantMap && nutriPlantMap.area != null) {
        localHa = Number(nutriPlantMap.area) / 10000;
      }
    } catch (eHa) {}
    var maxHa = 250;
    try {
      var stMax = window.__nutriplantRadarNdviStatus;
      if (stMax && stMax.pricing) {
        maxHa = Number(stMax.pricing.max_area_ha || (stMax.pricing.pricing && stMax.pricing.pricing.max_area_ha) || 250) || 250;
      }
    } catch (eMax) {}
    if (localHa != null && Number.isFinite(localHa) && localHa > maxHa) {
      alert(
        'Radar máximo ' +
          maxHa +
          ' ha; divide el polígono. Este predio tiene ' +
          (Math.round(localHa * 100) / 100) +
          ' ha.'
      );
      return;
    }

    var freq = (document.getElementById('lecturaFreq') || {}).value === 'mensual' ? 'mensual' : 'quincenal';
    var count = parseInt((document.getElementById('lecturaCount') || {}).value, 10) || 6;
    var endDate = (document.getElementById('lecturaEndDate') || {}).value || todayIso();
    var periods = buildPeriods(freq, count, endDate);

    var total = lecturaCost();
    if (!confirm(
      'Se generará la Lectura Satelital de ' +
        periods.length +
        ' periodos (' +
        freq +
        ').\n\nCosto: ' +
        total +
        ' créditos Radar por toda la consulta (no por periodo).\n\nLas imágenes se procesan en la nube en segundo plano (puedes cerrar NutriPlant). Luego pulsa «Mostrar imágenes».\n\n¿Continuar?'
    ))
      return;

    var btn = document.getElementById('lecturaBtnGenerate');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Enviando…'; }
    setStatus('Enviando solicitud de ' + periods.length + ' periodos…');

    try {
      var res = await fetch(apiUrl('/api/radar-cdse-pilot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          lectura: true,
          project_id: String(proj.id),
          polygon: coords,
          periods: periods,
          max_dim: 512,
          max_scenes: 6
        })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        setStatus('');
        alert(data.message || data.error || 'No se pudo iniciar la Lectura Satelital.');
        return;
      }
      var created = data.periods || [];
      var prev = ensureRuns(loadState() || {}) || {
        franja_pct: suggestFranjaPct(),
        runs: [],
        activeRunId: null
      };
      var franjaKeep = prev.franja_pct != null ? prev.franja_pct : suggestFranjaPct();
      // Reutilizar riego de periodos con mismas fechas (en cualquier bloque previo).
      var riegoByKey = {};
      (prev.runs || []).forEach(function (run) {
        (run.rows || []).forEach(function (x) {
          if (!x || !x.date_start || !x.date_end || x.riego_m3 == null) return;
          riegoByKey[x.date_start + '|' + x.date_end] = x.riego_m3;
        });
      });
      (prev.rows || []).forEach(function (x) {
        if (!x || !x.date_start || !x.date_end || x.riego_m3 == null) return;
        riegoByKey[x.date_start + '|' + x.date_end] = x.riego_m3;
      });

      var newId = newRunId();
      var nowIso = new Date().toISOString();
      var newRows = periods.map(function (p) {
        var match = created.find(function (c) { return Number(c.period_index) === Number(p.index); }) || {};
        var riegoPrev = riegoByKey[p.date_start + '|' + p.date_end];
        return {
          index: p.index,
          label: p.label,
          date_start: p.date_start,
          date_end: p.date_end,
          frequency: p.frequency,
          request_id: match.id || null,
          status: 'pending',
          ndvi_mean: null, ndmi_mean: null, ndre_mean: null,
          vpd_mean: null, vpd_min: null, vpd_max: null, et0_sum: null, rain_sum: null,
          vpd_hours_low: null, vpd_hours_opt: null, vpd_hours_high: null,
          vpd_hours_total: null,
          vpd_hours_expected: periodHoursExpected(p.date_start, p.date_end),
          riego_m3: riegoPrev != null ? riegoPrev : null,
          riego_mm: null,
          signed_url: null, ndmi_signed_url: null, ndre_signed_url: null, rgb_signed_url: null
        };
      });
      var newRun = {
        id: newId,
        createdAt: nowIso,
        frequency: freq,
        periods: count,
        endDate: endDate,
        updatedAt: nowIso,
        rows: newRows
      };
      var runs = Array.isArray(prev.runs) ? prev.runs.slice() : [];
      // Evitar duplicar si el activo aún no tiene request_ids (reintento vacío).
      runs = runs.filter(function (r) {
        if (!r || r.id === newId) return false;
        var hasData = (r.rows || []).some(function (row) {
          return row && (row.request_id || row.signed_url || row.ndvi_mean != null);
        });
        return hasData;
      });
      runs.unshift(newRun);
      if (runs.length > MAX_LECTURA_RUNS) runs = runs.slice(0, MAX_LECTURA_RUNS);

      var state = {
        franja_pct: franjaKeep,
        activeRunId: newId,
        runs: runs,
        frequency: freq,
        periods: count,
        endDate: endDate,
        updatedAt: nowIso,
        rows: newRows
      };
      syncRiegoMmFromM3(state);
      saveState(state);
      renderAll(state);
      setStatus(
        '⏳ Histórico encolado en la nube (Sentinel-2 en segundo plano). ' +
        'Por el proveedor satelital puede tardar unos minutos. ' +
        '<strong>Se guardará aunque cierres NutriPlant</strong>. ' +
        'Vuelve y pulsa «Mostrar imágenes» para ver tablas e imágenes; el clima (VPD/ET₀/lluvia) se completa al refrescar.'
      );
      pollUntilDone(state);
    } catch (e) {
      console.error('Lectura generar:', e);
      setStatus('');
      alert('No se pudo conectar. Revisa tu conexión e intenta de nuevo.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🛰 Generar histórico'; }
    }
  }

  async function refreshLectura(opts) {
    opts = opts || {};
    if (lecturaRefreshInFlight) return;
    var state = loadState();
    if (!lecturaStateHasRows(state)) state = await recoverLecturaIfMissing();
    if (!lecturaStateHasRows(state)) { setStatus('Aún no hay histórico. Configura y pulsa «Generar histórico».'); return; }
    // Si la tabla ya está en pantalla (p. ej. al entrar al tab), no la reconstruyas: evita parpadeo.
    if (!opts.skipInitialPaint) {
      if (lecturaTableMounted(state)) renderAll(state, 'live');
      else renderAll(state);
    } else if (!lecturaTableMounted(state)) {
      renderAll(state);
    }
    var ids = state.rows.map(function (r) { return r.request_id; }).filter(Boolean);
    if (!ids.length) return;
    lecturaRefreshInFlight = true;
    setStatus('🔄 Trayendo imágenes NDVI/NDMI…');
    try {
      var items = await fetchLecturaStatus(ids);
      mergeStatusIntoState(state, items);
      if (purgeOrphanLecturaState(state, items)) {
        saveState(state);
        renderAll(state);
        setStatus(lecturaT('radar.history_none_here', 'Aún no hay histórico en este proyecto. Configura y pulsa «Generar histórico».'));
        return;
      }
      saveState(state);
      // Índices/estado llegan aquí: parchea celdas al instante; miniaturas siguen cargando.
      renderAll(state, 'live');
      var pending = state.rows.filter(function (r) { return r.status === 'pending' || r.status === 'processing'; });
      if (pending.length) { setStatus('⏳ ' + pending.length + ' periodo(s) aún generándose…'); pollUntilDone(state); }
      else { await enrichClimateAndFinish(state); }
    } catch (e) {
      console.warn('Lectura refresh:', e);
      setStatus('No se pudieron traer las imágenes. Intenta de nuevo en unos minutos.');
    } finally {
      lecturaRefreshInFlight = false;
    }
  }

  /** Al entrar a Lectura: muestra caché y sincroniza estado/URLs sin obligar a pulsar el botón. */
  async function autoShowLecturaImages() {
    var state = loadState();
    if (!lecturaStateHasRows(state)) state = await recoverLecturaIfMissing();
    if (!lecturaStateHasRows(state)) return;
    if (!lecturaTableMounted(state)) renderAll(state);
    var ids = state.rows.map(function (r) { return r.request_id; }).filter(Boolean);
    if (!ids.length) return;
    var now = Date.now();
    if (now - lecturaLastAutoRefreshAt < 5000) return;
    lecturaLastAutoRefreshAt = now;
    // La tabla/gráfica ya se pintó con caché; solo sincroniza en vivo.
    refreshLectura({ skipInitialPaint: true });
  }

  // ---------- init ----------
  function applyRadarInternalTab(tab, opts) {
    var container = document.querySelector('.radar-satelital-container');
    if (!container) return false;
    var target = 'poligono';
    if (tab === 'lectura') target = 'lectura';
    else if (tab === 'humedad') target = 'humedad';
    else if (tab === 'edafico') target = 'edafico';
    var btn = container.querySelector('.radar-tab-button[data-radartab="' + target + '"]');
    if (!btn) return false;
    var contentId =
      target === 'lectura' ? 'radarTabLectura' : target === 'humedad' ? 'radarTabHumedad' : target === 'edafico' ? 'radarTabEdafico' : 'radarTabPoligono';
    container.querySelectorAll('.radar-tab-button').forEach(function (b) {
      var active = b === btn;
      b.classList.toggle('active', active);
      // Estilos de carpeta vía CSS (.radar-tab-button.active); no pisar con inline.
      b.style.background = '';
      b.style.color = '';
      b.style.borderColor = '';
    });
    container.querySelectorAll('.radar-tab-content').forEach(function (c) {
      c.style.display = c.id === contentId ? 'block' : 'none';
      c.classList.toggle('active', c.id === contentId);
    });
    window.__nutriplantRadarInternalTab = target;
    try {
      if (window.__nutriplantRadarSession) {
        window.__nutriplantRadarSession.internalTab = target;
        window.__nutriplantRadarSession.at = Date.now();
      }
    } catch (eSess) {}
    var silent = opts && opts.silent;
    if (target === 'lectura') {
      updateCostHint();
      if (typeof window.refreshRadarNdviStatus === 'function') {
        window.refreshRadarNdviStatus().then(function () { updateCostHint(); }).catch(function () {});
      }
      var st = loadState();
      // Si tabla/galería ya están montadas (cambio de pestaña interna), no reconstruir:
      // evita el parpadeo de las miniaturas NDVI/NDMI al volver.
      var gallery = document.getElementById('lecturaGallery');
      var galleryReady = !!(gallery && gallery.querySelector('img'));
      var chartOk = lecturaChartIsAlive();
      var alreadyShowing = !!(lecturaStateHasRows(st) && lecturaTableMounted(st) && (galleryReady || chartOk));
      if (alreadyShowing) {
        try {
          ensureLecturaChartResizeObserver();
          setTimeout(function () {
            try {
              var c = document.getElementById('lecturaChart');
              if (c) ensureLecturaChartHostSize(c);
              if (lecturaChart && typeof lecturaChart.resize === 'function') {
                lecturaChart.resize();
              }
              // Si sigue blanca al volver a la pestaña, reconstruir (no solo resize).
              if (!lecturaChartIsAlive() && st) {
                lecturaChartPrefsFp = '';
                lecturaChartSeriesFp = '';
                lecturaChartWaterFp = '';
                destroyLecturaChart();
                window.__lecturaChartDeferPending = false;
                renderChart(st);
              } else if (lecturaChart) {
                try {
                  lecturaChart.update('resize');
                } catch (eU) {}
              }
            } catch (eR) {}
          }, 40);
        } catch (eKeep) {}
      } else {
        lecturaChartPrefsFp = '';
        destroyLecturaChart();
        window.__lecturaChartDeferPending = false;
        if (lecturaStateHasRows(st)) renderAll(st);
        if (!silent) autoShowLecturaImages();
      }
    } else if (target === 'humedad') {
      if (typeof window.initSoilMoistureTab === 'function') window.initSoilMoistureTab();
    } else if (target === 'edafico') {
      if (typeof window.initRadarEdafico === 'function') window.initRadarEdafico();
      else if (typeof window.refreshRadarEdaficoStatus === 'function') window.refreshRadarEdaficoStatus();
    } else if (typeof nutriPlantMap !== 'undefined' && nutriPlantMap && nutriPlantMap.map && typeof google !== 'undefined') {
      setTimeout(function () { try { google.maps.event.trigger(nutriPlantMap.map, 'resize'); } catch (e) {} }, 60);
    }
    return true;
  }

  function np_applyRadarInternalTabFromSession() {
    var tab =
      (window.__nutriplantRadarSession && window.__nutriplantRadarSession.internalTab) ||
      window.__nutriplantRadarInternalTab ||
      'poligono';
    return applyRadarInternalTab(tab, { silent: true });
  }

  function initRadarSatelitalTabs() {
    var container = document.querySelector('.radar-satelital-container');
    if (!container || container.dataset.radarTabsBound === '1') return;
    container.dataset.radarTabsBound = '1';
    container.querySelectorAll('.radar-tab-button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-radartab');
        applyRadarInternalTab(tab, { silent: false });
      });
    });
    // Restaurar pestaña interna si se recargó el HTML al volver desde otra sección.
    np_applyRadarInternalTabFromSession();
  }
  window.applyRadarInternalTab = applyRadarInternalTab;
  window.np_applyRadarInternalTabFromSession = np_applyRadarInternalTabFromSession;
  window.initRadarSatelitalTabs = initRadarSatelitalTabs;

  function initLecturaSatelital() {
    var panel = document.querySelector('.lectura-satelital-panel');
    if (!panel) return;
    var endInput = document.getElementById('lecturaEndDate');
    if (endInput && !endInput.value) endInput.value = todayIso();

    var state = loadState();
    function paintLecturaState(next) {
      if (!lecturaStateHasRows(next)) return;
      var f = document.getElementById('lecturaFreq');
      var c = document.getElementById('lecturaCount');
      var e = document.getElementById('lecturaEndDate');
      if (f && next.frequency) f.value = next.frequency;
      if (c && next.periods) c.value = String(next.periods);
      if (e && next.endDate) e.value = next.endDate;
      updateCostHint();
      renderAll(next);
      var needsHours = (next.rows || []).some(function (r) {
        return r.vpd_hours_low == null || r.vpd_min == null || r.vpd_max == null;
      });
      if (needsHours) enrichClimateAndFinish(next);
      autoShowLecturaImages();
    }
    updateCostHint();
    fillLecturaKcInput();
    if (lecturaStateHasRows(state)) paintLecturaState(state);
    else {
      recoverLecturaIfMissing().then(function (recovered) {
        paintLecturaState(recovered);
      });
    }

    if (panel.dataset.lecturaBound === '1') return;
    panel.dataset.lecturaBound = '1';
    var genBtn = document.getElementById('lecturaBtnGenerate');
    var refBtn = document.getElementById('lecturaBtnRefresh');
    var countSel = document.getElementById('lecturaCount');
    var freqSel = document.getElementById('lecturaFreq');
    if (genBtn) genBtn.addEventListener('click', generateLectura);
    if (refBtn) refBtn.addEventListener('click', refreshLectura);
    if (countSel) countSel.addEventListener('change', updateCostHint);
    if (freqSel) freqSel.addEventListener('change', updateCostHint);
    var kcInp = document.getElementById('lectura-kc');
    if (kcInp) {
      kcInp.addEventListener('input', persistLecturaKcFromInput);
      kcInp.addEventListener('change', persistLecturaKcFromInput);
    }
    if (!window.__npLecturaKcBound) {
      window.__npLecturaKcBound = true;
      window.addEventListener('np:kc-changed', function (ev) {
        syncLecturaKcFromShared(ev);
      });
    }
    var runSel = document.getElementById('lecturaRunSelect');
    if (runSel) {
      runSel.addEventListener('change', function () {
        switchLecturaRun(runSel.value);
      });
    }
    var delRunBtn = document.getElementById('lecturaBtnDeleteRun');
    if (delRunBtn) {
      delRunBtn.addEventListener('click', function () {
        deleteLecturaRun().catch(function (err) {
          console.warn('Lectura delete:', err);
        });
      });
    }
    if (!window.__npLecturaPrefsBound) {
      window.__npLecturaPrefsBound = true;
      window.addEventListener('np:prefs-changed', function (ev) {
        var changed = (ev && ev.detail && ev.detail.changed) || [];
        var langOrUnit =
          !changed.length ||
          changed.indexOf('language') >= 0 ||
          changed.indexOf('unit_system') >= 0 ||
          changed.indexOf('locale') >= 0;
        if (!langOrUnit) return;
        try {
          var intro = document.querySelector('[data-i18n-html="radar.lectura_intro_html"]');
          if (intro) {
            var obj = { unit: lecturaDepthUnit(), max_area: lecturaMaxAreaLabel() };
            try {
              var raw = intro.getAttribute('data-i18n-params');
              if (raw) obj = Object.assign(JSON.parse(raw) || {}, obj);
            } catch (eMerge) { /* keep obj */ }
            intro.setAttribute('data-i18n-params', JSON.stringify(obj));
            if (window.NpI18n && typeof window.NpI18n.apply === 'function') {
              window.NpI18n.apply(intro);
            } else {
              intro.innerHTML = lecturaT(
                'radar.lectura_intro_html',
                'Arma un histórico del <strong>mismo predio</strong> (2 a 6 periodos hacia atrás) con <strong>NDVI</strong>, <strong>NDMI</strong>, <strong>NDRE</strong>, <strong>VPD</strong>, <strong>ET₀</strong>, <strong>lluvia</strong> y tu <strong>riego</strong> (m³ ↔ {unit} con % de franja). Máximo <strong>{max_area}</strong> por predio.',
                obj
              );
            }
          }
        } catch (eIntro) { /* ignore */ }
        var st = loadState();
        if (!st || !st.rows || !st.rows.length) return;
        // Force full remount so headers/units/chart axis refresh (not soft live patch).
        lecturaTableSig = '';
        var wrap = document.getElementById('lecturaTableWrap');
        if (wrap) wrap.removeAttribute('data-lectura-sig');
        lecturaChartPrefsFp = '';
        destroyLecturaChart();
        renderAll(st);
      });
    }
  }
  window.initLecturaSatelital = initLecturaSatelital;

  /** Exporta la gráfica de Lectura como PNG (PDF / admin). */
  function buildLecturaChartDataUrlForReport(rows, opts) {
    opts = opts || {};
    if (typeof Chart === 'undefined' || !rows || !rows.length) return null;
    // Mismo orden que miniaturas / gráfica UI: más reciente a la izquierda.
    var sorted = rows.slice().sort(function (a, b) {
      return (Number(a.index) || 0) - (Number(b.index) || 0);
    });
    if (!sorted.length) return null;

    var franjaPct = opts.franja_pct != null ? Number(opts.franja_pct) : 100;
    var areaHa = opts.area_ha != null ? Number(opts.area_ha) : null;
    var iHa = areaHa && franjaPct > 0 ? areaHa * (franjaPct / 100) : null;

    var labels = sorted.map(function (r) { return r.label || ''; });
    var hoursMax = 100;

    var reportDatasets = [
            {
              type: 'bar',
              label: lecturaT('radar.vpd_hours_low_pct', '% VPD <0.5'),
              yAxisID: 'yHours',
              data: sorted.map(function (r) { return vpdHoursSharePct(r.vpd_hours_low, r); }),
              backgroundColor: 'rgba(29, 78, 216, 0.26)',
              borderColor: 'rgba(29, 78, 216, 0.42)',
              borderWidth: 1,
              stack: 'vpdHours',
              order: 3
            },
            {
              type: 'bar',
              label: lecturaT('radar.vpd_hours_opt_pct', '% VPD 0.5–1.5'),
              yAxisID: 'yHours',
              data: sorted.map(function (r) { return vpdHoursSharePct(r.vpd_hours_opt, r); }),
              backgroundColor: 'rgba(22, 163, 74, 0.18)',
              borderColor: 'rgba(22, 163, 74, 0.35)',
              borderWidth: 1,
              stack: 'vpdHours',
              order: 3
            },
            {
              type: 'bar',
              label: lecturaT('radar.vpd_hours_high_pct', '% VPD >1.5'),
              yAxisID: 'yHours',
              data: sorted.map(function (r) { return vpdHoursSharePct(r.vpd_hours_high, r); }),
              backgroundColor: 'rgba(127, 29, 29, 0.26)',
              borderColor: 'rgba(127, 29, 29, 0.44)',
              borderWidth: 1,
              stack: 'vpdHours',
              order: 3
            },
            {
              type: 'line',
              label: 'NDVI',
              yAxisID: 'yIdx',
              data: sorted.map(function (r) { return r.ndvi_mean; }),
              borderColor: '#16a34a',
              backgroundColor: '#16a34a',
              tension: 0.3,
              spanGaps: true,
              pointRadius: 3,
              borderWidth: 2.5,
              order: 1
            },
            {
              type: 'line',
              label: 'NDMI',
              yAxisID: 'yIdx',
              data: sorted.map(function (r) { return r.ndmi_mean; }),
              borderColor: '#0369a1',
              backgroundColor: '#0369a1',
              tension: 0.3,
              spanGaps: true,
              pointRadius: 3,
              borderWidth: 2.5,
              order: 1
            },
            {
              type: 'line',
              label: 'NDRE',
              yAxisID: 'yIdx',
              data: sorted.map(function (r) { return r.ndre_mean; }),
              borderColor: '#0f766e',
              backgroundColor: '#0f766e',
              tension: 0.3,
              spanGaps: true,
              pointRadius: 3,
              borderWidth: 2.5,
              order: 1
            },
            {
              type: 'line',
              label: lecturaT('radar.et0_acum_header', 'ET₀ acum ({unit})', { unit: lecturaDepthUnit() }),
              yAxisID: 'yMm',
              data: sorted.map(function (r) { return depthSeriesFromMm(r.et0_sum); }),
              borderColor: '#a16207',
              borderDash: [4, 3],
              tension: 0.3,
              spanGaps: true,
              pointRadius: 2,
              borderWidth: 2,
              order: 1
            },
            {
              type: 'line',
              label: lecturaT('radar.rain_acum_header', 'Lluvia acum ({unit})', { unit: lecturaDepthUnit() }),
              yAxisID: 'yMm',
              data: sorted.map(function (r) { return depthSeriesFromMm(r.rain_sum); }),
              borderColor: '#2563eb',
              borderDash: [2, 3],
              tension: 0.3,
              spanGaps: true,
              pointRadius: 2,
              borderWidth: 2,
              order: 1
            },
            {
              type: 'line',
              label: lecturaT('radar.riego_chip', 'Riego {unit}', { unit: lecturaDepthUnit() }),
              yAxisID: 'yMm',
              data: sorted.map(function (r) {
                return depthSeriesFromMm(riegoMmForRow(r, iHa));
              }),
              borderColor: '#7c3aed',
              borderDash: [6, 3],
              tension: 0.3,
              spanGaps: true,
              pointRadius: 2,
              borderWidth: 2,
              order: 1
            },
            {
              type: 'line',
              label: lecturaT('radar.rain_riego_header', 'Lluvia + Riego ({unit})', { unit: lecturaDepthUnit() }),
              yAxisID: 'yMm',
              data: sorted.map(function (r) {
                return depthSeriesFromMm(rainPlusRiegoMm(r, iHa));
              }),
              borderColor: '#0e7490',
              tension: 0.3,
              spanGaps: true,
              pointRadius: 2,
              borderWidth: 2.5,
              order: 1
            }
    ];
    var reportKc = getClimateKcForLectura(opts.kc);
    var reportEtc = etcSeriesFromRows(sorted, reportKc);
    if (reportEtc) {
      var reportKcLabel = Math.round(reportKc * 100) / 100;
      reportDatasets.splice(7, 0, {
        type: 'line',
        label: 'ETc (Kc=' + reportKcLabel + ') ' + lecturaDepthUnit(),
        yAxisID: 'yMm',
        data: reportEtc,
        borderColor: '#5f7a86',
        borderDash: [3, 5],
        tension: 0.3,
        spanGaps: true,
        pointRadius: 2,
        borderWidth: 1.75,
        order: 1
      });
    }

    var canvas = document.createElement('canvas');
    canvas.width = opts.width || 1100;
    canvas.height = opts.height || 300;
    var chart = null;
    try {
      chart = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: reportDatasets
        },
        options: {
          responsive: false,
          animation: false,
          plugins: {
            legend: {
              display: true,
              position: 'bottom',
              labels: { boxWidth: 10, font: { size: 9 }, padding: 8 }
            }
          },
          scales: {
            x: { stacked: true, ticks: { maxRotation: 35, font: { size: 9 } } },
            yIdx: {
              type: 'linear',
              position: 'left',
              min: 0,
              max: 1,
              title: { display: true, text: 'NDVI / NDMI / NDRE', font: { size: 10 } },
              ticks: { font: { size: 9 } }
            },
            yMm: {
              type: 'linear',
              position: 'right',
              min: 0,
              title: {
                display: true,
                text: lecturaDepthUnit() + ' (ET₀ / ETc / ' +
                  (lecturaPrefs().language === 'en' ? 'rain / irrigation)' : 'lluvia / riego)'),
                font: { size: 10 }
              },
              grid: { drawOnChartArea: false },
              ticks: { font: { size: 9 } }
            },
            yHours: {
              type: 'linear',
              position: 'right',
              display: false,
              min: 0,
              max: hoursMax,
              stacked: true,
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
      return canvas.toDataURL('image/png');
    } catch (e) {
      console.warn('buildLecturaChartDataUrlForReport:', e);
      return null;
    } finally {
      if (chart) {
        try { chart.destroy(); } catch (e2) {}
      }
    }
  }
  window.buildLecturaChartDataUrlForReport = buildLecturaChartDataUrlForReport;
})();
