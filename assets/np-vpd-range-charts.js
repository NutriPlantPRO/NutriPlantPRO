/**
 * NutriPlant — gráficas VPD por rango (24 h apiladas) y horas críticas.
 * Dashboard, PDF y admin.
 */
(function (w) {
  'use strict';

  var CRITICAL_DISPLAY_DAYS = 30;
  var RANGE_CHART_PDF_MAX_BARS = 31;
  /** Barras visibles en gráfica de rangos (dashboard/admin); el resto en Tabla. */
  var RANGE_CHART_DASHBOARD_MAX_BARS = 31;
  /** Ancho útil A4 con márgenes ~2 cm — solo PDF. */
  var CRITICAL_CHART_PAGE_WIDTH = 680;
  var CRITICAL_CHART_PAGE_HEIGHT = 288;
  /** Dashboard: ocupa el ancho del bloque de resultados. */
  var CRITICAL_CHART_DASHBOARD_HEIGHT = 320;
  var CRITICAL_CHART_DASHBOARD_MIN_WIDTH = 680;
  var CRITICAL_CHART_DASHBOARD_MAX_WIDTH = 1280;
  /**
   * Ancho mínimo por hora en curva multi-día (scroll lateral interno).
   * ~32 px/h ≈ 768 px por día: un día se lee casi completo (00:00–23:59) sin aplastarlo.
   */
  var HOURLY_CURVE_PX_PER_HOUR = 32;
  /** Ancho mínimo por día calendario en Vista Hora (refuerza el scroll día a día). */
  var HOURLY_CURVE_MIN_PX_PER_DAY = 720;
  var CHART_BAR_PX = 20;
  var CHART_VIEWPORT_H = 228;
  var CHART_INNER_H = 200;

  function chartT(es, en) {
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.t === 'function') {
      return w.NpWaterClimateUI.t(es, en);
    }
    try {
      var p = w.NpPrefs && typeof w.NpPrefs.get === 'function' ? w.NpPrefs.get() : null;
      if (p && p.language === 'en') return en || es;
    } catch (e) {}
    return es;
  }

  function compareIsoDates(a, b) {
    if (!a || !b) return 0;
    return String(a).localeCompare(String(b));
  }

  function addDaysIso(isoDate, days) {
    var d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    d.setDate(d.getDate() + days);
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function isoDateSpanInclusiveDays(start, end) {
    if (!start || !end) return 0;
    var d0 = new Date(start + 'T00:00:00');
    var d1 = new Date(end + 'T00:00:00');
    if (isNaN(d0.getTime()) || isNaN(d1.getTime())) return 0;
    return Math.max(0, Math.round((d1 - d0) / 86400000) + 1);
  }

  function resolveCriticalRowDate(row) {
    if (!row) return null;
    if (row.date) return String(row.date).slice(0, 10);
    if (row.at) return String(row.at).slice(0, 10);
    return null;
  }

  function getCriticalDisplayLabel() {
    return chartT('1 mes (' + CRITICAL_DISPLAY_DAYS + ' días)', '1 month (' + CRITICAL_DISPLAY_DAYS + ' days)');
  }

  /** Semanal / mensual / un año: la gráfica usa summaryRows (una barra por periodo), no la ventana de 30 días. */
  function isPeriodSummaryGranularity(granularity) {
    return granularity === 'weekly' || granularity === 'monthly' || granularity === 'yearly';
  }

  function periodUnitLabel(granularity) {
    if (granularity === 'weekly') return chartT('semana', 'week');
    return chartT('mes', 'month');
  }

  function periodAxisTitle(granularity) {
    if (granularity === 'weekly') return chartT('Semana', 'Week');
    return chartT('Mes', 'Month');
  }

  function periodViewLabel(granularity) {
    if (granularity === 'yearly') return chartT('Un año', 'One year');
    if (granularity === 'monthly') return chartT('Mensual', 'Monthly');
    if (granularity === 'weekly') return chartT('Semanal', 'Weekly');
    return chartT('Periodo', 'Period');
  }

  function hoursSharePct(hours, total) {
    var h = Number(hours) || 0;
    var t = Number(total) || 0;
    if (!(t > 0)) return 0;
    return (h / t) * 100;
  }

  function hoursForChartLabel(row, dsLabel) {
    var lab = String(dsLabel || '');
    if (!row) return 0;
    if (lab.indexOf('bajo') >= 0 || lab.indexOf('Low') >= 0 || lab.indexOf('<0.5') >= 0) return row.low;
    if (lab.indexOf('alto') >= 0 || lab.indexOf('High') >= 0 || lab.indexOf('>1.5') >= 0) return row.high;
    return row.optimal;
  }

  function computeHoursAxisMax(items) {
    var maxTotal = 0;
    (items || []).forEach(function (i) {
      var t =
        (Number(i.low) || 0) + (Number(i.optimal) || 0) + (Number(i.high) || 0);
      if (t > maxTotal) maxTotal = t;
    });
    if (maxTotal <= 24) return 24;
    var step = maxTotal <= 120 ? 20 : maxTotal <= 400 ? 50 : 100;
    return Math.ceil(maxTotal / step) * step;
  }

  function periodChartTooltipCallbacks(metaItems) {
    return {
      callbacks: {
        title: function (items) {
          var idx = items[0] && items[0].dataIndex;
          return idx != null && metaItems[idx] ? metaItems[idx].period : '';
        },
        label: function (ctx) {
          var row = metaItems[ctx.dataIndex];
          if (!row) return '';
          var dsLabel = String(ctx.dataset.label || '');
          if (dsLabel.indexOf('VPD mín') >= 0 || dsLabel.indexOf('Min VPD') >= 0) {
            return (
              chartT('VPD mín:', 'Min VPD:') +
              ' ' +
              (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(2) : '—') +
              ' kPa · ' +
              chartT('hora', 'time') +
              ' ' +
              String(row.minAt || '—')
            );
          }
          if (dsLabel.indexOf('VPD máx') >= 0 || dsLabel.indexOf('Max VPD') >= 0) {
            return (
              chartT('VPD máx:', 'Max VPD:') +
              ' ' +
              (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(2) : '—') +
              ' kPa · ' +
              chartT('hora', 'time') +
              ' ' +
              String(row.maxAt || '—')
            );
          }
          var h = hoursForChartLabel(row, dsLabel);
          var pct = row.total > 0 ? Math.round((h / row.total) * 100) : 0;
          return (
            dsLabel +
            ': ' +
            h +
            ' h (' +
            pct +
            '% ' +
            chartT('del periodo', 'of the period') +
            ')'
          );
        },
        afterBody: function (items) {
          var idx = items[0] && items[0].dataIndex;
          var row = idx != null ? metaItems[idx] : null;
          if (!row) return [];
          return [
            chartT('VPD mín:', 'Min VPD:') +
              ' ' +
              (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.minAt,
            chartT('VPD máx:', 'Max VPD:') +
              ' ' +
              (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.maxAt,
            chartT('Horas:', 'Hours:') +
              ' ' +
              chartT('bajo', 'low') +
              ' ' +
              row.low +
              ' + ' +
              chartT('óptimo', 'optimal') +
              ' ' +
              row.optimal +
              ' + ' +
              chartT('alto', 'high') +
              ' ' +
              row.high
          ];
        }
      }
    };
  }

  function periodDistributionBlockTitle(cfg, critPrep) {
    cfg = cfg || {};
    var n = cfg.summaryCount != null ? cfg.summaryCount : 0;
    var g = cfg.granularity;
    var head =
      g === 'weekly'
        ? chartT('Distribución VPD por semana', 'VPD distribution by week')
        : chartT('Distribución VPD por mes', 'VPD distribution by month');
    var span = '';
    if (critPrep && critPrep.rangeStart && critPrep.rangeEnd) {
      span =
        ' · ' +
        critPrep.rangeStart +
        ' ' +
        chartT('a', 'to') +
        ' ' +
        critPrep.rangeEnd;
    }
    return head + ' (' + n + ') · ' + periodViewLabel(g) + span;
  }

  function buildPeriodScopeNoteHtml(cfg) {
    cfg = cfg || {};
    var unit = periodUnitLabel(cfg.granularity);
    return (
      chartT(
        'Gráfica: <strong>una barra por {unit}</strong> con el % de horas en cada zona VPD (eje izquierdo) y líneas de VPD máx/mín (eje derecho). Cada barra llega a 100%, así un periodo corto se compara con uno largo. Cubre <strong>todo el periodo</strong> de la tabla de arriba, no solo 30 días.',
        'Chart: <strong>one bar per {unit}</strong> with the % of hours in each VPD zone (left axis) and max/min VPD lines (right axis). Each bar reaches 100%, so a short period can be compared with a long one. Covers the <strong>full period</strong> from the table above, not just 30 days.'
      ).replace(/\{unit\}/g, unit) +
      ' ' +
      chartT(
        'Tabla (toggle): detalle horario del primer mes del rango (hasta 30 días) para inspeccionar horas sueltas.',
        'Table (toggle): hourly detail for the first month of the range (up to 30 days) to inspect individual hours.'
      ) +
      ' ' +
      chartT(
        '<strong style="color:#15803d;">Banda verde</strong> = rango óptimo VPD 0.5–1.5 kPa (eje derecho).',
        '<strong style="color:#15803d;">Green band</strong> = optimal VPD range 0.5–1.5 kPa (right axis).'
      )
    );
  }

  function isCriticalHourRow(row) {
    if (!row) return false;
    if (row.type === 'optimal') return false;
    if (row.type === 'high' || row.type === 'low') return true;
    var v = Number(row.vpd);
    return Number.isFinite(v) && (v > 1.5 || v < 0.5);
  }

  function countCriticalHourRows(rows) {
    var n = 0;
    (rows || []).forEach(function (r) {
      if (isCriticalHourRow(r)) n += 1;
    });
    return n;
  }

  function seriesIncludesOptimalHours(rows) {
    return (rows || []).some(function (r) {
      return r && r.type === 'optimal';
    });
  }

  function prepareCriticalRowsForDisplay(criticalRows, rangeEndDate, rangeStartDate) {
    var all = Array.isArray(criticalRows) ? criticalRows.slice() : [];
    var totalAll = all.length;
    var dataStart = null;
    var dataEnd = null;

    all.forEach(function (r) {
      var d = resolveCriticalRowDate(r);
      if (!d) return;
      if (!dataEnd || compareIsoDates(d, dataEnd) > 0) dataEnd = d;
      if (!dataStart || compareIsoDates(d, dataStart) < 0) dataStart = d;
    });

    var rangeStart = rangeStartDate ? String(rangeStartDate).slice(0, 10) : dataStart;
    var rangeEnd = rangeEndDate ? String(rangeEndDate).slice(0, 10) : dataEnd;

    if (!rangeStart && !rangeEnd) {
      return {
        rows: [],
        totalAll: totalAll,
        totalCritical: countCriticalHourRows(all),
        criticalCount: 0,
        includesOptimal: seriesIncludesOptimalHours(all),
        windowStart: null,
        windowEnd: null,
        rangeStart: null,
        rangeEnd: null,
        rangeTruncated: false
      };
    }

    var windowStart = rangeStart || rangeEnd;
    var windowEnd = addDaysIso(windowStart, CRITICAL_DISPLAY_DAYS - 1);
    if (rangeEnd && compareIsoDates(windowEnd, rangeEnd) > 0) {
      windowEnd = rangeEnd;
    }

    var rows = all.filter(function (r) {
      var d = resolveCriticalRowDate(r);
      if (!d) return false;
      return compareIsoDates(d, windowStart) >= 0 && compareIsoDates(d, windowEnd) <= 0;
    });

    var fullSpan =
      rangeStart && rangeEnd ? isoDateSpanInclusiveDays(rangeStart, rangeEnd) : 0;

    var includesOptimal = seriesIncludesOptimalHours(all);
    return {
      rows: rows,
      totalAll: totalAll,
      totalCritical: countCriticalHourRows(all),
      criticalCount: countCriticalHourRows(rows),
      includesOptimal: includesOptimal,
      windowStart: windowStart,
      windowEnd: windowEnd,
      rangeStart: rangeStart,
      rangeEnd: rangeEnd,
      rangeTruncated: fullSpan > CRITICAL_DISPLAY_DAYS
    };
  }

  function criticalBlockTitle(prep) {
    prep = prep || { rows: [] };
    var n = prep.rows ? prep.rows.length : 0;
    var crit = prep.criticalCount != null ? prep.criticalCount : n;
    var span =
      prep.windowStart && prep.windowEnd
        ? ' · ' + prep.windowStart + ' ' + chartT('a', 'to') + ' ' + prep.windowEnd
        : '';
    var head = prep.includesOptimal
      ? chartT('Todas las horas', 'All hours') +
        ' (' +
        n +
        ') · ' +
        chartT('críticas', 'critical') +
        ' ' +
        crit
      : chartT('Horas críticas', 'Critical hours') + ' (' + crit + ')';
    return head + ' · ' + getCriticalDisplayLabel() + span;
  }

  function buildCriticalScopeNoteHtml(prep) {
    if (!prep || !prep.windowStart || !prep.windowEnd) return '';
    var shown = prep.rows ? prep.rows.length : 0;
    var crit = prep.criticalCount != null ? prep.criticalCount : shown;
    var periodStart = prep.rangeStart || prep.windowStart;
    var totalCrit = prep.totalCritical != null ? prep.totalCritical : prep.totalAll;
    var msg = prep.includesOptimal
      ? chartT(
          'Desde el <strong>inicio del periodo que elegiste</strong> (<strong>{start}</strong>) se listan hasta <strong>{days} días</strong> de todas las horas (<strong>{w0}</strong> al <strong>{w1}</strong>). En ese tramo: <strong>{n}</strong> hora(s), de ellas <strong>{crit}</strong> fuera de rango.',
          'From the <strong>start of the period you chose</strong> (<strong>{start}</strong>) up to <strong>{days} days</strong> of all hours are listed (<strong>{w0}</strong> to <strong>{w1}</strong>). In that span: <strong>{n}</strong> hour(s), <strong>{crit}</strong> of them out of range.'
        )
      : chartT(
          'Desde el <strong>inicio del periodo que elegiste</strong> (<strong>{start}</strong>) se listan hasta <strong>{days} días</strong> de horas críticas (<strong>{w0}</strong> al <strong>{w1}</strong>). En ese tramo: <strong>{n}</strong> hora(s).',
          'From the <strong>start of the period you chose</strong> (<strong>{start}</strong>) up to <strong>{days} days</strong> of critical hours are listed (<strong>{w0}</strong> to <strong>{w1}</strong>). In that span: <strong>{n}</strong> hour(s).'
        );
    msg = msg
      .replace('{start}', periodStart)
      .replace('{days}', String(CRITICAL_DISPLAY_DAYS))
      .replace('{w0}', prep.windowStart)
      .replace('{w1}', prep.windowEnd)
      .replace('{n}', String(shown))
      .replace('{crit}', String(crit));
    if (prep.rangeTruncated && prep.rangeEnd) {
      msg +=
        ' ' +
        chartT(
          'El rango completo descargado en Clima ({start} a <strong>{end}</strong>) tiene <strong>{total}</strong> horas críticas. Acota fechas y vuelve a descargar para ver otro tramo de 30 días.',
          'The full range downloaded in Climate ({start} to <strong>{end}</strong>) has <strong>{total}</strong> critical hours. Narrow the dates and download again to see another 30-day window.'
        )
          .replace('{start}', periodStart)
          .replace('{end}', prep.rangeEnd)
          .replace('{total}', String(totalCrit));
    }
    return msg;
  }

  function criticalTableCaptionHtml(prep) {
    var chartBit = chartT(
      'Gráfica: barras delgadas = % de las horas del día por zona VPD (eje izquierdo) · <strong style="color:#15803d;">banda verde</strong> = rango óptimo VPD 0.5–1.5 kPa (solo eje derecho, no las horas) · línea <strong>azul</strong> = VPD mín · línea <strong>tinta</strong> = VPD máx.',
      'Chart: thin bars = % of the day’s hours by VPD zone (left axis) · <strong style="color:#15803d;">green band</strong> = optimal VPD range 0.5–1.5 kPa (right axis only, not the hours) · <strong>blue</strong> line = min VPD · <strong>ink</strong> line = max VPD.'
    );
    if (prep && prep.includesOptimal) {
      return (
        chartBit +
        ' ' +
        chartT(
          'Tabla: <strong>todas las horas</strong>. <strong style="color:#15803d;">Verde</strong> = VPD óptimo (0.5–1.5 kPa), <strong style="color:#1d4ed8;">azul</strong> = bajo, <strong style="color:#7f1d1d;">tinta</strong> = alto.',
          'Table: <strong>all hours</strong>. <strong style="color:#15803d;">Green</strong> = optimal VPD (0.5–1.5 kPa), <strong style="color:#1d4ed8;">blue</strong> = low, <strong style="color:#7f1d1d;">ink</strong> = high.'
        )
      );
    }
    return (
      chartBit +
      ' ' +
      chartT(
        'Tabla: solo horas fuera de rango. Descarga de nuevo la serie para ver también las horas en VPD óptimo (verde).',
        'Table: out-of-range hours only. Download the series again to also see optimal VPD hours (green).'
      )
    );
  }

  function mapSummaryChartItems(summaryRows) {
    return (summaryRows || []).map(function (r) {
      var low = Number(r.hoursLow) || 0;
      var optimal = Number(r.hoursOptimal) || 0;
      var high = Number(r.hoursHigh) || 0;
      var total = low + optimal + high;
      if (total <= 0) total = 24;
      var period = String(r.period || '—');
      var label = period.length >= 10 ? period.slice(5, 10) : period;
      return {
        label: label,
        period: period,
        low: low,
        optimal: optimal,
        high: high,
        total: total,
        maxVpd: Number(r.maxVpd),
        maxAt: r.maxAt || '—',
        minVpd: Number(r.minVpd),
        minAt: r.minAt || '—',
        stressPct: r.stressPct
      };
    });
  }

  function sliceSummaryForDisplay(summaryRows, maxBars) {
    var items = mapSummaryChartItems(summaryRows);
    if (!maxBars || items.length <= maxBars) {
      return {
        items: items,
        truncated: false,
        totalPeriods: items.length,
        fromPeriod: items.length ? items[0].period : null,
        toPeriod: items.length ? items[items.length - 1].period : null
      };
    }
    var sliced = items.slice(items.length - maxBars);
    return {
      items: sliced,
      truncated: true,
      totalPeriods: items.length,
      fromPeriod: sliced.length ? sliced[0].period : null,
      toPeriod: sliced.length ? sliced[sliced.length - 1].period : null
    };
  }

  function sizeChartInner(innerEl, barCount) {
    if (!innerEl) return;
    var w = Math.max(260, barCount * CHART_BAR_PX);
    innerEl.style.width = w + 'px';
    innerEl.style.minWidth = w + 'px';
    innerEl.style.height = CHART_INNER_H + 'px';
  }

  function computeCriticalChartLayout(barCount, targetWidth, targetHeight) {
    barCount = Math.max(1, Number(barCount) || CRITICAL_DISPLAY_DAYS);
    var canvasWidth = Math.floor(Number(targetWidth) || CRITICAL_CHART_PAGE_WIDTH);
    var canvasHeight = Math.floor(Number(targetHeight) || CRITICAL_CHART_PAGE_HEIGHT);
    var plotPad = 52;
    var barSlotPx = (canvasWidth - plotPad) / barCount;
    return {
      barCount: barCount,
      canvasWidth: canvasWidth,
      canvasHeight: canvasHeight,
      barSlotPx: barSlotPx
    };
  }

  function resolveCriticalChartTargetWidth(anchorEl) {
    var w = 0;
    var results =
      document.getElementById('vpd-range-results') ||
      document.getElementById('admin-vpd-critical-graph') ||
      (anchorEl && anchorEl.closest && anchorEl.closest('.project-detail-content, .admin-project-detail, [data-admin-project]'));
    if (results && results.clientWidth > 40) {
      w = results.clientWidth - 28;
    }
    if (anchorEl && anchorEl.clientWidth > 40) {
      // Preferir el ancho real del bloque (sin forzar más ancho del que ya tiene).
      w = w > 0 ? Math.min(w, anchorEl.clientWidth - 12) : anchorEl.clientWidth - 12;
    }
    if (!w && typeof window !== 'undefined' && window.innerWidth) {
      w = Math.min(1100, Math.max(320, window.innerWidth - 300));
    }
    if (!w) w = CRITICAL_CHART_DASHBOARD_MIN_WIDTH;
    return Math.max(
      280,
      Math.min(CRITICAL_CHART_DASHBOARD_MAX_WIDTH, Math.floor(w))
    );
  }

  function measureDashboardCriticalChartLayout(barCount, anchorEl) {
    return computeCriticalChartLayout(
      barCount,
      resolveCriticalChartTargetWidth(anchorEl),
      CRITICAL_CHART_DASHBOARD_HEIGHT
    );
  }

  function applyCriticalChartLayout(innerEl, canvasEl, layout, fluid) {
    if (!layout) return;
    if (innerEl) {
      if (fluid) {
        innerEl.style.width = '100%';
        innerEl.style.minWidth = '0';
        innerEl.style.maxWidth = '100%';
      } else {
        innerEl.style.width = layout.canvasWidth + 'px';
        innerEl.style.minWidth = layout.canvasWidth + 'px';
        innerEl.style.maxWidth = layout.canvasWidth + 'px';
      }
      innerEl.style.height = layout.canvasHeight + 'px';
      innerEl.style.minHeight = layout.canvasHeight + 'px';
      innerEl.style.boxSizing = 'border-box';
    }
    if (canvasEl) {
      canvasEl.width = layout.canvasWidth;
      canvasEl.height = layout.canvasHeight;
      // Fluido: CSS al 100% del contenedor (no forzar px o la sección se alarga al pintar).
      canvasEl.style.width = fluid ? '100%' : layout.canvasWidth + 'px';
      canvasEl.style.height = layout.canvasHeight + 'px';
      canvasEl.style.maxWidth = fluid ? '100%' : '';
      canvasEl.style.display = 'block';
    }
  }

  function chartViewportHtml(prefix, kind) {
    return (
      '<div class="np-vpd-chart-viewport" style="max-height:' +
      CHART_VIEWPORT_H +
      'px;overflow-x:auto;overflow-y:hidden;border:1px solid #fed7aa;border-radius:8px;background:#fff;padding:4px 6px;">' +
      '<div data-np-chart-inner="' +
      kind +
      '" style="height:' +
      CHART_INNER_H +
      'px;min-width:260px;position:relative;">' +
      '<canvas id="' +
      prefix +
      '-' +
      kind +
      '-canvas"></canvas></div></div>'
    );
  }

  var VPD_STICKY_Y_W = 54;

  function criticalChartViewportHtml(prefix) {
    var canvasId = prefix + '-critical-canvas';
    var h = CRITICAL_CHART_DASHBOARD_HEIGHT;
    return (
      '<div class="np-vpd-critical-chart-viewport" data-np-chart-mode="dashboard" style="width:100%;max-width:100%;min-width:0;min-height:' +
      h +
      'px;box-sizing:border-box;overflow:hidden;border:1px solid #fed7aa;border-radius:8px;background:#fff;padding:4px 6px;position:relative;">' +
      '<div data-np-critical-chart-status style="display:flex;align-items:center;justify-content:center;position:absolute;inset:4px 6px;z-index:4;background:#fff;color:#9a3412;font-size:12px;font-weight:600;text-align:center;padding:12px;box-sizing:border-box;">' +
      chartT('Cargando gráfica…', 'Loading chart…') +
      '</div>' +
      '<div class="np-vpd-chart-shell" style="display:flex;align-items:stretch;width:100%;max-width:100%;min-width:0;height:' +
      h +
      'px;box-sizing:border-box;">' +
      '<canvas class="np-vpd-yaxis-sticky" data-yaxis-for="' +
      canvasId +
      '" width="' +
      VPD_STICKY_Y_W +
      '" height="' +
      h +
      '" style="display:none;flex:0 0 ' +
      VPD_STICKY_Y_W +
      'px;width:' +
      VPD_STICKY_Y_W +
      'px;height:' +
      h +
      'px;background:#fff;border-right:1px solid #fed7aa;"></canvas>' +
      '<div class="np-vpd-chart-scroll" style="flex:1 1 auto;min-width:0;height:' +
      h +
      'px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;">' +
      '<div data-np-chart-inner="critical" style="width:100%;max-width:100%;min-width:0;height:' +
      h +
      'px;min-height:' +
      h +
      'px;box-sizing:border-box;position:relative;">' +
      '<canvas id="' +
      canvasId +
      '" style="display:block;width:100%;height:' +
      h +
      'px;visibility:hidden;"></canvas></div></div></div></div>'
    );
  }

  function paintVpdStickyYAxis(chart, canvasId) {
    if (!chart || !canvasId) return;
    var sticky = document.querySelector(
      'canvas.np-vpd-yaxis-sticky[data-yaxis-for="' + canvasId + '"]'
    );
    if (!sticky) return;
    var area = chart.chartArea;
    var main = chart.canvas;
    if (!area || !main) return;
    sticky.style.display = 'block';
    sticky.style.flex = '0 0 ' + VPD_STICKY_Y_W + 'px';
    var h = main.clientHeight || main.height || CRITICAL_CHART_DASHBOARD_HEIGHT;
    var dpr = w.devicePixelRatio || 1;
    sticky.width = Math.max(1, Math.round(VPD_STICKY_Y_W * dpr));
    sticky.height = Math.max(1, Math.round(h * dpr));
    sticky.style.width = VPD_STICKY_Y_W + 'px';
    sticky.style.height = h + 'px';
    var ctx = sticky.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VPD_STICKY_Y_W, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, VPD_STICKY_Y_W, h);
    var scale = chart.scales && chart.scales.yVpd;
    if (!scale) return;
    ctx.strokeStyle = 'rgba(254, 215, 170, 0.9)';
    ctx.beginPath();
    ctx.moveTo(VPD_STICKY_Y_W - 0.5, area.top);
    ctx.lineTo(VPD_STICKY_Y_W - 0.5, area.bottom);
    ctx.stroke();
    ctx.fillStyle = '#7c2d12';
    ctx.font = '10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    (scale.ticks || []).forEach(function (tick, ti) {
      var y =
        typeof scale.getPixelForTick === 'function'
          ? scale.getPixelForTick(ti)
          : scale.getPixelForValue(tick && tick.value != null ? tick.value : tick);
      if (!Number.isFinite(y) || y < area.top - 4 || y > area.bottom + 4) return;
      var val = tick && tick.value != null ? tick.value : tick;
      var label =
        typeof val === 'number' && Number.isFinite(val) ? Number(val).toFixed(1) : String(val);
      ctx.fillText(label, VPD_STICKY_Y_W - 8, y);
      ctx.strokeStyle = 'rgba(154, 52, 18, 0.35)';
      ctx.beginPath();
      ctx.moveTo(VPD_STICKY_Y_W - 6, y);
      ctx.lineTo(VPD_STICKY_Y_W, y);
      ctx.stroke();
    });
    ctx.save();
    ctx.translate(12, (area.top + area.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#9a3412';
    ctx.fillText('VPD (kPa)', 0, 0);
    ctx.restore();
  }

  function vpdStickyYAxisPlugin(canvasId, enabled) {
    return {
      id: 'npVpdStickyY_' + (canvasId || 'critical'),
      afterDraw: function (chart) {
        if (!enabled) return;
        try {
          paintVpdStickyYAxis(chart, canvasId || (chart.canvas && chart.canvas.id));
        } catch (ePaint) {
          console.warn('paintVpdStickyYAxis', ePaint);
        }
      }
    };
  }

  function rangeStackedDatasets(items) {
    return [
      {
        label: chartT('VPD bajo (<0.5 kPa)', 'Low VPD (<0.5 kPa)'),
        data: items.map(function (i) {
          return i.low;
        }),
        backgroundColor: 'rgba(29, 78, 216, 0.85)',
        borderColor: '#1d4ed8',
        borderWidth: 1,
        stack: 'day24'
      },
      {
        label: chartT('VPD óptimo (0.5–1.5 kPa)', 'Optimal VPD (0.5–1.5 kPa)'),
        data: items.map(function (i) {
          return i.optimal;
        }),
        backgroundColor: 'rgba(22, 163, 74, 0.85)',
        borderColor: '#16a34a',
        borderWidth: 1,
        stack: 'day24'
      },
      {
        label: chartT('VPD alto (>1.5 kPa)', 'High VPD (>1.5 kPa)'),
        data: items.map(function (i) {
          return i.high;
        }),
        backgroundColor: 'rgba(127, 29, 29, 0.88)',
        borderColor: '#7f1d1d',
        borderWidth: 1,
        stack: 'day24'
      }
    ];
  }

  /** Barras tenues 24 h + líneas VPD máx/mín (eje derecho) en gráfica horas críticas. */
  function criticalHoursChartDatasets(items, vpdAxisMax) {
    var bars = [
      {
        type: 'bar',
        label: chartT('% VPD bajo', 'Low VPD %'),
        yAxisID: 'y',
        data: items.map(function (i) {
          return hoursSharePct(i.low, i.total);
        }),
        backgroundColor: 'rgba(29, 78, 216, 0.26)',
        borderColor: 'rgba(29, 78, 216, 0.42)',
        borderWidth: 1,
        stack: 'day24',
        order: 3
      },
      {
        type: 'bar',
        label: chartT('% VPD óptimo', 'Optimal VPD %'),
        yAxisID: 'y',
        data: items.map(function (i) {
          return hoursSharePct(i.optimal, i.total);
        }),
        backgroundColor: 'rgba(22, 163, 74, 0.18)',
        borderColor: 'rgba(22, 163, 74, 0.35)',
        borderWidth: 1,
        stack: 'day24',
        order: 3
      },
      {
        type: 'bar',
        label: chartT('% VPD alto', 'High VPD %'),
        yAxisID: 'y',
        data: items.map(function (i) {
          return hoursSharePct(i.high, i.total);
        }),
        backgroundColor: 'rgba(127, 29, 29, 0.26)',
        borderColor: 'rgba(127, 29, 29, 0.44)',
        borderWidth: 1,
        stack: 'day24',
        order: 3
      }
    ];
    var lines = [
      {
        type: 'line',
        label: chartT('VPD mín (kPa)', 'Min VPD (kPa)'),
        yAxisID: 'yVpd',
        data: items.map(function (i) {
          return Number.isFinite(i.minVpd) ? i.minVpd : null;
        }),
        borderColor: '#1d4ed8',
        backgroundColor: '#1d4ed8',
        pointBackgroundColor: '#1d4ed8',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2,
        tension: 0.25,
        spanGaps: false,
        fill: false,
        order: 1
      },
      {
        type: 'line',
        label: chartT('VPD máx (kPa)', 'Max VPD (kPa)'),
        yAxisID: 'yVpd',
        data: items.map(function (i) {
          return Number.isFinite(i.maxVpd) ? i.maxVpd : null;
        }),
        borderColor: '#7f1d1d',
        backgroundColor: '#7f1d1d',
        pointBackgroundColor: '#7f1d1d',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2,
        tension: 0.25,
        spanGaps: false,
        fill: false,
        order: 1
      }
    ];
    return bars.concat(lines);
  }

  function computeVpdAxisMax(items) {
    var maxVal = 1.5;
    (items || []).forEach(function (i) {
      if (Number.isFinite(i.maxVpd)) maxVal = Math.max(maxVal, i.maxVpd);
      if (Number.isFinite(i.minVpd)) maxVal = Math.max(maxVal, i.minVpd);
    });
    return Math.ceil(maxVal * 10) / 10 + 0.3;
  }

  function criticalChartTooltipCallbacks(metaItems) {
    return {
      callbacks: {
        title: function (items) {
          var idx = items[0] && items[0].dataIndex;
          return idx != null && metaItems[idx] ? metaItems[idx].period : '';
        },
        label: function (ctx) {
          var row = metaItems[ctx.dataIndex];
          if (!row) return '';
          var dsLabel = String(ctx.dataset.label || '');
          if (dsLabel.indexOf('VPD mín') >= 0 || dsLabel.indexOf('Min VPD') >= 0) {
            return (
              chartT('VPD mín:', 'Min VPD:') + ' ' +
              (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(2) : '—') +
              ' kPa · ' + chartT('hora', 'time') + ' ' +
              String(row.minAt || '—')
            );
          }
          if (dsLabel.indexOf('VPD máx') >= 0 || dsLabel.indexOf('Max VPD') >= 0) {
            return (
              chartT('VPD máx:', 'Max VPD:') + ' ' +
              (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(2) : '—') +
              ' kPa · ' + chartT('hora', 'time') + ' ' +
              String(row.maxAt || '—')
            );
          }
          var h = hoursForChartLabel(row, dsLabel);
          var pct = row.total > 0 ? Math.round((h / row.total) * 100) : 0;
          return dsLabel + ': ' + h + ' h (' + pct + '% ' + chartT('del día', 'of the day') + ')';
        },
        afterBody: function (items) {
          var idx = items[0] && items[0].dataIndex;
          var row = idx != null ? metaItems[idx] : null;
          if (!row) return [];
          var lines = [
            chartT('VPD mín:', 'Min VPD:') + ' ' +
              (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.minAt,
            chartT('VPD máx:', 'Max VPD:') + ' ' +
              (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.maxAt
          ];
          if (row.total > 0) {
            lines.push(
              chartT('Horas:', 'Hours:') + ' ' + chartT('bajo', 'low') + ' ' +
                row.low +
                ' + ' + chartT('óptimo', 'optimal') + ' ' +
                row.optimal +
                ' + ' + chartT('alto', 'high') + ' ' +
                row.high +
                (row.total < 24 ? ' · ' + chartT('día incompleto', 'incomplete day') : '')
            );
          }
          return lines;
        }
      }
    };
  }

  function rangeChartTooltipCallbacks(metaItems) {
    return {
      callbacks: {
        title: function (items) {
          var idx = items[0] && items[0].dataIndex;
          return idx != null && metaItems[idx] ? metaItems[idx].period : '';
        },
        label: function (ctx) {
          var row = metaItems[ctx.dataIndex];
          var h = ctx.raw;
          var pct = row && row.total > 0 ? Math.round((h / row.total) * 100) : 0;
          return ctx.dataset.label + ': ' + h + ' h (' + pct + '% ' + chartT('del día', 'of the day') + ')';
        },
        afterBody: function (items) {
          var idx = items[0] && items[0].dataIndex;
          var row = idx != null ? metaItems[idx] : null;
          if (!row) return [];
          return [
            chartT('VPD máx:', 'Max VPD:') + ' ' +
              (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.maxAt,
            chartT('VPD mín:', 'Min VPD:') + ' ' +
              (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(2) : '—') +
              ' kPa @ ' +
              row.minAt,
            chartT('Horas contadas:', 'Hours counted:') + ' ' +
            row.total +
            ' (' + chartT('bajo', 'low') + ' ' +
            row.low +
            ' + ' + chartT('óptimo', 'optimal') + ' ' +
            row.optimal +
            ' + ' + chartT('alto', 'high') + ' ' +
            row.high +
            ')' +
            (row.total < 24 ? ' · ' + chartT('día incompleto en serie', 'incomplete day in series') : '')
          ];
        }
      }
    };
  }

  function vpdRangeBarFooterPlugin(metaItems) {
    return {
      id: 'npVpdRangeBarFooter',
      afterDatasetsDraw: function (chart) {
        var ctx = chart.ctx;
        var meta = chart.getDatasetMeta(2);
        if (!meta || !meta.data) return;
        ctx.save();
        ctx.fillStyle = '#7c2d12';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        meta.data.forEach(function (bar, index) {
          var row = metaItems[index];
          if (!row || !bar) return;
          var y = chart.chartArea.bottom + 12;
          var maxTxt =
            '↑' +
            (Number.isFinite(row.maxVpd) ? row.maxVpd.toFixed(1) : '—') +
            '@' +
            String(row.maxAt).slice(-5);
          var minTxt =
            '↓' +
            (Number.isFinite(row.minVpd) ? row.minVpd.toFixed(1) : '—') +
            '@' +
            String(row.minAt).slice(-5);
          ctx.fillText(maxTxt, bar.x, y);
          ctx.fillText(minTxt, bar.x, y + 9);
        });
        ctx.restore();
      }
    };
  }

  /** Banda 0.5–1.5 kPa en eje VPD (derecha); no aplica al eje de horas. */
  var VPD_OPTIMAL_LO = 0.5;
  var VPD_OPTIMAL_HI = 1.5;

  function vpdOptimalBandPlugin() {
    return {
      id: 'npVpdOptimalBand',
      beforeDatasetsDraw: function (chart) {
        var yScale = chart.scales && chart.scales.yVpd;
        var area = chart.chartArea;
        if (!yScale || !area) return;
        var yLo = yScale.getPixelForValue(VPD_OPTIMAL_LO);
        var yHi = yScale.getPixelForValue(VPD_OPTIMAL_HI);
        if (!Number.isFinite(yLo) || !Number.isFinite(yHi)) return;
        var top = Math.min(yLo, yHi);
        var bottom = Math.max(yLo, yHi);
        top = Math.max(top, area.top);
        bottom = Math.min(bottom, area.bottom);
        if (bottom <= top) return;
        var ctx = chart.ctx;
        var width = area.right - area.left;
        ctx.save();
        ctx.beginPath();
        ctx.rect(area.left, area.top, width, area.bottom - area.top);
        ctx.clip();
        // Verde más tenue que las barras de horas, para no taparlas.
        ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
        ctx.fillRect(area.left, top, width, bottom - top);
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.32)';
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

  function criticalChartLegendLabels(chart) {
    var defaults = w.Chart && w.Chart.defaults && w.Chart.defaults.plugins && w.Chart.defaults.plugins.legend;
    var gen = defaults && defaults.labels && defaults.labels.generateLabels;
    var items = typeof gen === 'function' ? gen(chart) : [];
    items.push({
      text: chartT('Rango óptimo de referencia', 'Reference optimal range'),
      fillStyle: 'rgba(74, 222, 128, 0.22)',
      strokeStyle: 'rgba(34, 197, 94, 0.45)',
      lineWidth: 1,
      hidden: false,
      datasetIndex: -1,
      index: items.length
    });
    return items;
  }

  function escapeHtmlLegend(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function dayKeyFromHourlyLabel(lab) {
    lab = String(lab || '');
    var m = lab.match(/^(\d{2}-\d{2})\b/);
    return m ? m[1] : '';
  }

  function isHourlyDayStartTick(lab, index, labels) {
    lab = String(lab || '');
    if (!lab) return false;
    if (/00:00$/.test(lab) || lab.indexOf(' 00:00') >= 0) return true;
    if (index === 0) return true;
    if (!labels || index <= 0) return false;
    var cur = dayKeyFromHourlyLabel(lab);
    var prev = dayKeyFromHourlyLabel(labels[index - 1]);
    return !!(cur && prev && cur !== prev);
  }

  function vpdDayBoundaryPlugin(labels, enabled) {
    return {
      id: 'npVpdDayBoundaries',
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
          if (!isHourlyDayStartTick(labels[i], i, labels)) continue;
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

  /** Leyenda fija fuera del viewport con scroll (no se pierde al ir al día 1 o al último). */
  function mountExternalChartLegend(viewport, items) {
    if (!viewport || !viewport.parentNode) return;
    var host = viewport.previousElementSibling;
    if (!host || !host.classList || !host.classList.contains('np-chart-ext-legend')) {
      host = document.createElement('div');
      host.className = 'np-chart-ext-legend';
      host.setAttribute('role', 'list');
      viewport.parentNode.insertBefore(host, viewport);
    }
    if (!items || !items.length) {
      host.innerHTML = '';
      host.style.display = 'none';
      return;
    }
    host.style.display = '';
    host.innerHTML = items
      .map(function (it) {
        if (!it || !it.label) return '';
        var swatch =
          it.band
            ? '<span class="np-chart-ext-legend-swatch np-chart-ext-legend-band" style="background:' +
              (it.color || 'rgba(74,222,128,0.35)') +
              ';border:1px solid ' +
              (it.border || 'rgba(34,197,94,0.55)') +
              ';"></span>'
            : '<span class="np-chart-ext-legend-swatch" style="background:' +
              (it.color || '#c2410c') +
              ';"></span>';
        return (
          '<span class="np-chart-ext-legend-item">' +
          swatch +
          escapeHtmlLegend(it.label) +
          '</span>'
        );
      })
      .join('');
  }

  function clearExternalChartLegend(viewport) {
    if (!viewport) return;
    var host = viewport.previousElementSibling;
    if (host && host.classList && host.classList.contains('np-chart-ext-legend')) {
      host.innerHTML = '';
      host.style.display = 'none';
    }
  }

  function computeHourlyCurveAxisMax(points) {
    var maxVal = VPD_OPTIMAL_HI;
    (points || []).forEach(function (p) {
      if (Number.isFinite(p.vpd)) maxVal = Math.max(maxVal, p.vpd);
    });
    return Math.ceil(maxVal * 10) / 10 + 0.3;
  }

  function hourlyCurveTooltipCallbacks(points) {
    return {
      callbacks: {
        title: function (items) {
          var idx = items[0] && items[0].dataIndex;
          var row = idx != null ? points[idx] : null;
          if (!row) return '';
          return row.at ? String(row.at).replace('T', ' ').slice(0, 16) : String(row.label || '');
        },
        label: function (ctx) {
          var row = points[ctx.dataIndex];
          if (!row) return '';
          var v = Number.isFinite(row.vpd) ? row.vpd.toFixed(2) : '—';
          var zone =
            row.type === 'high'
              ? chartT('alto', 'high')
              : row.type === 'low'
                ? chartT('bajo', 'low')
                : chartT('óptimo', 'optimal');
          return 'VPD: ' + v + ' kPa · ' + zone;
        },
        afterBody: function (items) {
          var idx = items[0] && items[0].dataIndex;
          var row = idx != null ? points[idx] : null;
          if (!row) return [];
          var lines = [];
          if (Number.isFinite(row.temperature)) {
            lines.push(chartT('Temp', 'Temp') + ': ' + Number(row.temperature).toFixed(1) + ' °C');
          }
          if (Number.isFinite(row.humidity)) {
            lines.push(chartT('HR', 'RH') + ': ' + Number(row.humidity).toFixed(0) + ' %');
          }
          return lines;
        }
      }
    };
  }

  /** Curva VPD horaria (1 día o rango) + banda óptima; sin barras de horas. */
  function createHourlyVpdCurveChart(canvas, points, opts) {
    if (!canvas || !w.Chart || !points || !points.length) return null;
    destroyChartOnCanvas(canvas);
    opts = opts || {};
    var dayLabel = opts.dayLabel || (points[0] && points[0].date) || '';
    var uniqueDates = {};
    points.forEach(function (p) {
      if (p && p.date) uniqueDates[p.date] = true;
    });
    var dayCount = Object.keys(uniqueDates).length || 1;
    var multiDay = dayCount > 1 || !!opts.multiDay;
    var axisMax = computeHourlyCurveAxisMax(points);
    var ink = opts.pdfExport ? '#334155' : '#7c2d12';
    var gridTone = opts.pdfExport ? 'rgba(148, 163, 184, 0.35)' : 'rgba(254, 215, 170, 0.45)';
    var maxIdx = -1;
    var minIdx = -1;
    var maxV = -Infinity;
    var minV = Infinity;
    points.forEach(function (p, i) {
      if (!Number.isFinite(p.vpd)) return;
      if (p.vpd > maxV) {
        maxV = p.vpd;
        maxIdx = i;
      }
      if (p.vpd < minV) {
        minV = p.vpd;
        minIdx = i;
      }
    });
    var useResponsive = opts.responsive !== false && !opts.layout;
    var animOn = opts.animation !== false;
    if (opts.layout) applyCriticalChartLayout(null, canvas, opts.layout, !!opts.fluid);
    var title = multiDay
      ? chartT('VPD por hora', 'Hourly VPD') +
        (dayLabel ? ' · ' + dayLabel : '') +
        ' · ' +
        chartT('{n} días hora a hora', '{n} days hour by hour').replace('{n}', String(dayCount))
      : chartT('VPD por hora', 'Hourly VPD') +
        (dayLabel ? ' · ' + dayLabel : '') +
        ' · ' +
        chartT('curva 00:00–23:59', 'curve 00:00–23:59');
    var pointR = multiDay ? 2 : 3;
    var pointRHi = multiDay ? 4 : 5;
    var xLabels = points.map(function (p) {
      return p.label || '';
    });
    var legendVp = opts.legendViewport || null;
    if (
      !legendVp &&
      !opts.pdfExport &&
      canvas &&
      typeof canvas.closest === 'function'
    ) {
      legendVp = canvas.closest(
        '.np-vpd-critical-chart-viewport, .np-vpd-chart-viewport, .np-thermal-chart-viewport'
      );
    }
    var useExternalLegend = !opts.pdfExport && !!legendVp;
    if (useExternalLegend) {
      mountExternalChartLegend(legendVp, [
        { label: 'VPD (kPa)', color: '#c2410c' },
        {
          label: chartT('Rango óptimo de referencia', 'Reference optimal range'),
          color: 'rgba(74, 222, 128, 0.35)',
          border: 'rgba(34, 197, 94, 0.55)',
          band: true
        }
      ]);
    }
    var stickyY =
      multiDay && !opts.pdfExport && canvas && canvas.id
        ? !!document.querySelector(
            'canvas.np-vpd-yaxis-sticky[data-yaxis-for="' + canvas.id + '"]'
          )
        : false;
    if (!stickyY && legendVp && legendVp.classList && legendVp.classList.contains('is-hourly-scroll')) {
      stickyY = multiDay && !opts.pdfExport;
    }
    var chartInst = new w.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: xLabels,
        datasets: [
          {
            label: 'VPD (kPa)',
            yAxisID: 'yVpd',
            data: points.map(function (p) {
              return Number.isFinite(p.vpd) ? p.vpd : null;
            }),
            borderColor: '#c2410c',
            backgroundColor: '#c2410c',
            pointBackgroundColor: points.map(function (_p, i) {
              if (i === maxIdx) return '#7f1d1d';
              if (i === minIdx) return '#1d4ed8';
              return '#c2410c';
            }),
            pointBorderColor: '#ffffff',
            pointBorderWidth: 1.5,
            pointRadius: points.map(function (_p, i) {
              return i === maxIdx || i === minIdx ? pointRHi : pointR;
            }),
            pointHoverRadius: 6,
            borderWidth: multiDay ? 2 : 2.5,
            tension: multiDay ? 0.2 : 0.3,
            spanGaps: false,
            fill: false
          }
        ]
      },
      plugins: [
        vpdOptimalBandPlugin(),
        vpdDayBoundaryPlugin(xLabels, multiDay),
        vpdStickyYAxisPlugin(canvas.id, stickyY)
      ],
      options: {
        responsive: useResponsive,
        maintainAspectRatio: false,
        animation: animOn ? undefined : false,
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { left: 2, right: 8, top: 4, bottom: 0 } },
        plugins: {
          legend: useExternalLegend
            ? { display: false }
            : {
                display: true,
                position: 'bottom',
                onClick: function (e, legendItem, legend) {
                  if (!legendItem || legendItem.datasetIndex == null || legendItem.datasetIndex < 0) return;
                  var chart = legend.chart;
                  if (chart && typeof chart.toggleDataVisibility === 'function') {
                    chart.toggleDataVisibility(legendItem.datasetIndex);
                    chart.update();
                  }
                },
                labels: {
                  usePointStyle: true,
                  boxWidth: 10,
                  font: { size: opts.legendFontSize || 10 },
                  color: ink,
                  generateLabels: criticalChartLegendLabels
                }
              },
          title: {
            display: true,
            text: title,
            font: { size: opts.titleFontSize || 12, weight: '600' },
            color: ink
          },
          tooltip: hourlyCurveTooltipCallbacks(points)
        },
        scales: {
          x: {
            title: {
              display: true,
              text: multiDay
                ? chartT('Fecha / hora', 'Date / time')
                : chartT('Hora del día', 'Hour of day'),
              font: { size: 10 },
              color: ink
            },
            ticks: {
              maxRotation: multiDay ? 45 : 45,
              minRotation: 0,
              autoSkip: !multiDay,
              maxTicksLimit: multiDay ? dayCount * 5 : 12,
              font: multiDay
                ? function (ctx) {
                    var index = ctx && ctx.index != null ? ctx.index : -1;
                    var lab = index >= 0 ? xLabels[index] : '';
                    if (isHourlyDayStartTick(lab, index, xLabels)) {
                      return { size: 10, weight: '700' };
                    }
                    return { size: 9, weight: '400' };
                  }
                : { size: 9 },
              color: multiDay
                ? function (ctx) {
                    var index = ctx && ctx.index != null ? ctx.index : -1;
                    var lab = index >= 0 ? xLabels[index] : '';
                    if (isHourlyDayStartTick(lab, index, xLabels)) return '#431407';
                    return ink;
                  }
                : ink,
              callback: multiDay
                ? function (value, index) {
                    var lab = this.getLabelForValue
                      ? this.getLabelForValue(value)
                      : points[index] && points[index].label;
                    if (lab == null && points[index]) lab = points[index].label;
                    lab = String(lab || '');
                    if (!lab) return '';
                    if (isHourlyDayStartTick(lab, index, xLabels)) {
                      return dayKeyFromHourlyLabel(lab) || lab.replace(/\s*00:00$/, '') || lab;
                    }
                    if (/06:00$|12:00$|18:00$/.test(lab)) {
                      var parts = lab.split(' ');
                      return parts.length > 1 ? parts[parts.length - 1] : lab;
                    }
                    return '';
                  }
                : undefined
            },
            grid: { color: gridTone }
          },
          yVpd: {
            type: 'linear',
            position: 'left',
            min: 0,
            max: axisMax,
            title: {
              display: !stickyY,
              text: 'VPD (kPa)',
              font: { size: 10 },
              color: ink
            },
            afterFit: stickyY
              ? function (axis) {
                  axis.width = 10;
                }
              : undefined,
            ticks: {
              display: !stickyY,
              font: { size: 9 },
              color: ink,
              callback: function (v) {
                return Number(v).toFixed(1);
              }
            },
            grid: { color: gridTone }
          }
        }
      }
    });
    if (stickyY) {
      try {
        paintVpdStickyYAxis(chartInst, canvas.id);
      } catch (eSticky) {}
    } else {
      var hideSticky = document.querySelector(
        'canvas.np-vpd-yaxis-sticky[data-yaxis-for="' + (canvas.id || '') + '"]'
      );
      if (hideSticky) hideSticky.style.display = 'none';
    }
    return chartInst;
  }

  function createRangeStackedChart(canvas, summaryRows, opts) {
    if (!canvas || !w.Chart || !summaryRows || !summaryRows.length) return null;
    opts = opts || {};
    var slice = sliceSummaryForDisplay(summaryRows, opts.maxBars);
    var items = slice.items;
    if (!items.length) return null;
    var title =
      opts.title ||
      (chartT('Distribución horaria VPD', 'Hourly VPD distribution') +
        ' · ' +
        (slice.truncated
          ? chartT('últimos {n} de {total} periodos', 'last {n} of {total} periods')
              .replace('{n}', String(items.length))
              .replace('{total}', String(slice.totalPeriods))
          : chartT('{n} periodos', '{n} periods').replace('{n}', String(items.length))) +
        ' ' +
        chartT('(suma bajo+óptimo+alto = horas/día)', '(low+optimal+high sum = hours/day)'));
    return new w.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: items.map(function (i) {
          return i.label;
        }),
        datasets: rangeStackedDatasets(items)
      },
      plugins: [opts.showBarFooters ? vpdRangeBarFooterPlugin(items, true) : null].filter(Boolean),
      options: {
        responsive: opts.responsive !== false,
        maintainAspectRatio: opts.maintainAspectRatio !== false,
        animation: opts.animation !== false,
        layout: opts.showBarFooters ? { padding: { bottom: 22 } } : {},
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            labels: { usePointStyle: true, boxWidth: 10, font: { size: opts.legendFontSize || 11 } }
          },
          title: {
            display: true,
            text: title,
            font: { size: opts.titleFontSize || 12, weight: '600' },
            color: '#7c2d12'
          },
          tooltip: rangeChartTooltipCallbacks(items)
        },
        scales: {
          x: {
            stacked: true,
            title: { display: true, text: 'Periodo', font: { size: 10 } },
            ticks: { maxRotation: 45, minRotation: 0, font: { size: 9 } }
          },
          y: {
            stacked: true,
            min: 0,
            max: 24,
            title: { display: true, text: 'Horas del día', font: { size: 10 } },
            ticks: { stepSize: 4, font: { size: 9 } }
          }
        }
      }
    });
  }

  function aggregateDailyVpdForChart(dailyRows, windowStart, windowEnd) {
    var map = {};
    (dailyRows || []).forEach(function (r) {
      var d = r.date ? String(r.date).slice(0, 10) : String(r.period || '').slice(0, 10);
      if (!d || d.length < 10) return;
      map[d] = {
        label: d.slice(5),
        period: d,
        low: Number(r.hoursLow) || 0,
        optimal: Number(r.hoursOptimal) || 0,
        high: Number(r.hoursHigh) || 0,
        maxVpd: Number(r.maxVpd),
        maxAt: r.maxAt || '—',
        minVpd: Number(r.minVpd),
        minAt: r.minAt || '—'
      };
    });
    var items = [];
    if (windowStart && windowEnd) {
      var cur = windowStart;
      while (compareIsoDates(cur, windowEnd) <= 0) {
        var bucket = map[cur] || {
          label: cur.slice(5),
          period: cur,
          low: 0,
          optimal: 0,
          high: 0,
          maxVpd: NaN,
          maxAt: '—',
          minVpd: NaN,
          minAt: '—'
        };
        bucket.total = bucket.low + bucket.optimal + bucket.high;
        items.push(bucket);
        if (cur === windowEnd) break;
        cur = addDaysIso(cur, 1);
      }
    }
    return { items: items };
  }

  function resolveDailySummaryRows(dailyRows, summaryRows, granularity) {
    if (Array.isArray(dailyRows) && dailyRows.length) return dailyRows;
    if (Array.isArray(summaryRows) && summaryRows.length) {
      if (granularity === 'daily') return summaryRows;
      // Series guardadas a veces solo traen summaryRows con periodo diario (YYYY-MM-DD).
      var looksDaily = summaryRows.every(function (r) {
        var p = String((r && (r.period || r.date)) || '');
        return /^\d{4}-\d{2}-\d{2}/.test(p);
      });
      if (looksDaily) return summaryRows;
    }
    return [];
  }

  function hourZoneType(row) {
    if (!row) return 'low';
    if (row.type === 'high' || row.type === 'low' || row.type === 'optimal') return row.type;
    var v = Number(row.vpd);
    if (Number.isFinite(v) && v > 1.5) return 'high';
    if (Number.isFinite(v) && v < 0.5) return 'low';
    if (Number.isFinite(v)) return 'optimal';
    return 'low';
  }

  /** Fallback PDF: armar filas diarias desde horas si no hay dailySummaryRows. */
  function dailyRowsFromCriticalEvents(criticalRows, windowStart, windowEnd) {
    if (!windowStart || !windowEnd) return [];
    var includesOptimal = seriesIncludesOptimalHours(criticalRows);
    var map = {};
    (criticalRows || []).forEach(function (r) {
      var d = resolveCriticalRowDate(r);
      if (!d) return;
      if (compareIsoDates(d, windowStart) < 0 || compareIsoDates(d, windowEnd) > 0) return;
      if (!map[d]) {
        map[d] = {
          date: d,
          period: d,
          hoursLow: 0,
          hoursOptimal: 0,
          hoursHigh: 0,
          maxVpd: -Infinity,
          minVpd: Infinity,
          maxAt: '—',
          minAt: '—'
        };
      }
      var g = map[d];
      var v = Number(r.vpd);
      var t = hourZoneType(r);
      if (t === 'high') g.hoursHigh += 1;
      else if (t === 'optimal') g.hoursOptimal += 1;
      else g.hoursLow += 1;
      if (Number.isFinite(v)) {
        if (v > g.maxVpd) {
          g.maxVpd = v;
          g.maxAt = r.at || '—';
        }
        if (v < g.minVpd) {
          g.minVpd = v;
          g.minAt = r.at || '—';
        }
      }
    });
    var out = [];
    var cur = windowStart;
    while (compareIsoDates(cur, windowEnd) <= 0) {
      var g2 = map[cur];
      if (g2) {
        if (!includesOptimal) {
          var used = (g2.hoursLow || 0) + (g2.hoursHigh || 0);
          g2.hoursOptimal = Math.max(0, 24 - used);
        }
        if (!Number.isFinite(g2.maxVpd) || g2.maxVpd === -Infinity) g2.maxVpd = null;
        if (!Number.isFinite(g2.minVpd) || g2.minVpd === Infinity) g2.minVpd = null;
        out.push(g2);
      }
      if (cur === windowEnd) break;
      cur = addDaysIso(cur, 1);
    }
    return out;
  }

  function createCriticalHoursChart(canvas, dailyRows, prep, opts) {
    if (!canvas || !w.Chart) return null;
    destroyChartOnCanvas(canvas);
    opts = opts || {};
    var rows = resolveDailySummaryRows(
      dailyRows,
      opts.summaryRows,
      opts.granularity
    );
    var agg = aggregateDailyVpdForChart(rows, prep && prep.windowStart, prep && prep.windowEnd);
    if (!agg.items.length) return null;
    var layout = opts.layout || computeCriticalChartLayout(agg.items.length);
    var vpdAxisMax = computeVpdAxisMax(agg.items);
    var title =
      chartT('Distribución VPD por día', 'Daily VPD distribution') +
      ' · ' +
      getCriticalDisplayLabel() +
      (prep && prep.windowStart && prep.windowEnd
        ? ' (' + prep.windowStart + ' ' + chartT('a', 'to') + ' ' + prep.windowEnd + ')'
        : '') +
      ' · ' +
      chartT('barras % + VPD máx/mín', '% bars + max/min VPD');
    applyCriticalChartLayout(null, canvas, layout, !!opts.fluid);
    var useResponsive = opts.responsive !== false && !opts.layout;
    var animOn = opts.animation !== false;
    var ink = opts.pdfExport ? '#334155' : '#7c2d12';
    var gridTone = opts.pdfExport ? 'rgba(148, 163, 184, 0.35)' : 'rgba(254, 215, 170, 0.45)';
    return new w.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: agg.items.map(function (i) {
          return i.label;
        }),
        datasets: criticalHoursChartDatasets(agg.items, vpdAxisMax)
      },
      plugins: [vpdOptimalBandPlugin()],
      options: {
        responsive: useResponsive,
        maintainAspectRatio: false,
        animation: animOn ? undefined : false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        datasets: {
          bar: {
            categoryPercentage: 0.52,
            barPercentage: 0.72
          }
        },
        layout: {
          padding: { left: 2, right: 12, top: 4, bottom: 0 }
        },
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            onClick: function (e, legendItem, legend) {
              if (!legendItem || legendItem.datasetIndex == null || legendItem.datasetIndex < 0) return;
              var chart = legend.chart;
              if (chart && typeof chart.toggleDataVisibility === 'function') {
                chart.toggleDataVisibility(legendItem.datasetIndex);
                chart.update();
              }
            },
            labels: {
              usePointStyle: true,
              boxWidth: 10,
              font: { size: opts.legendFontSize || 10 },
              color: ink,
              generateLabels: criticalChartLegendLabels
            }
          },
          title: {
            display: true,
            text: title,
            font: { size: opts.titleFontSize || 12, weight: '600' },
            color: ink
          },
          tooltip: criticalChartTooltipCallbacks(agg.items)
        },
        scales: {
          x: {
            stacked: true,
            title: { display: true, text: chartT('Día', 'Day'), font: { size: 10 }, color: ink },
            ticks: { maxRotation: 45, font: { size: 9 }, color: ink }
          },
          y: {
            stacked: true,
            position: 'left',
            min: 0,
            max: 100,
            title: { display: true, text: chartT('% de horas / día', '% of hours / day'), font: { size: 10 }, color: ink },
            ticks: { stepSize: 20, precision: 0, font: { size: 9 }, color: ink },
            grid: { color: gridTone }
          },
          yVpd: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: vpdAxisMax,
            title: { display: true, text: 'VPD (kPa)', font: { size: 10 }, color: ink },
            ticks: {
              font: { size: 9 },
              color: ink,
              callback: function (v) {
                return Number(v).toFixed(1);
              }
            },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }

  /**
   * Vista semanal / mensual / un año: barras apiladas por periodo (summaryRows)
   * + líneas VPD máx/mín. No usa la ventana de 30 días diarios.
   */
  function createPeriodDistributionChart(canvas, summaryRows, opts) {
    if (!canvas || !w.Chart || !summaryRows || !summaryRows.length) return null;
    destroyChartOnCanvas(canvas);
    opts = opts || {};
    var items = mapSummaryChartItems(summaryRows);
    if (!items.length) return null;
    var gran = opts.granularity || 'monthly';
    var layout = opts.layout || computeCriticalChartLayout(items.length);
    var vpdAxisMax = computeVpdAxisMax(items);
    var hoursAxisMax = 100;
    var span =
      opts.startDate && opts.endDate
        ? ' (' + opts.startDate + ' ' + chartT('a', 'to') + ' ' + opts.endDate + ')'
        : '';
    var title =
      opts.title ||
      ((gran === 'weekly'
        ? chartT('Distribución VPD por semana', 'VPD distribution by week')
        : chartT('Distribución VPD por mes', 'VPD distribution by month')) +
        ' · ' +
        periodViewLabel(gran) +
        span +
        ' · ' +
        chartT('barras % + VPD máx/mín', '% bars + max/min VPD'));
    applyCriticalChartLayout(null, canvas, layout, !!opts.fluid);
    var useResponsive = opts.responsive !== false && !opts.layout;
    var animOn = opts.animation !== false;
    var ink = opts.pdfExport ? '#334155' : '#7c2d12';
    var gridTone = opts.pdfExport ? 'rgba(148, 163, 184, 0.35)' : 'rgba(254, 215, 170, 0.45)';
    var yTicks = { stepSize: 20, precision: 0, font: { size: 9 }, color: ink };
    return new w.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: items.map(function (i) {
          return i.label;
        }),
        datasets: criticalHoursChartDatasets(items, vpdAxisMax)
      },
      plugins: [vpdOptimalBandPlugin()],
      options: {
        responsive: useResponsive,
        maintainAspectRatio: false,
        animation: animOn ? undefined : false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        datasets: {
          bar: {
            categoryPercentage: 0.55,
            barPercentage: 0.78
          }
        },
        layout: {
          padding: { left: 2, right: 12, top: 4, bottom: 0 }
        },
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            onClick: function (e, legendItem, legend) {
              if (!legendItem || legendItem.datasetIndex == null || legendItem.datasetIndex < 0) return;
              var chart = legend.chart;
              if (chart && typeof chart.toggleDataVisibility === 'function') {
                chart.toggleDataVisibility(legendItem.datasetIndex);
                chart.update();
              }
            },
            labels: {
              usePointStyle: true,
              boxWidth: 10,
              font: { size: opts.legendFontSize || 10 },
              color: ink,
              generateLabels: criticalChartLegendLabels
            }
          },
          title: {
            display: true,
            text: title,
            font: { size: opts.titleFontSize || 12, weight: '600' },
            color: ink
          },
          tooltip: periodChartTooltipCallbacks(items)
        },
        scales: {
          x: {
            stacked: true,
            title: {
              display: true,
              text: periodAxisTitle(gran),
              font: { size: 10 },
              color: ink
            },
            ticks: { maxRotation: 45, font: { size: 9 }, color: ink }
          },
          y: {
            stacked: true,
            position: 'left',
            min: 0,
            max: hoursAxisMax,
            title: {
              display: true,
              text: chartT('% de horas / periodo', '% of hours / period'),
              font: { size: 10 },
              color: ink
            },
            ticks: yTicks,
            grid: { color: gridTone }
          },
          yVpd: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: vpdAxisMax,
            title: { display: true, text: 'VPD (kPa)', font: { size: 10 }, color: ink },
            ticks: {
              font: { size: 9 },
              color: ink,
              callback: function (v) {
                return Number(v).toFixed(1);
              }
            },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }

  var chartJsWaiters = [];
  var chartJsLoading = false;
  var CHART_JS_SRC = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';

  function flushChartJsWaiters(ok) {
    chartJsLoading = false;
    var list = chartJsWaiters.splice(0, chartJsWaiters.length);
    list.forEach(function (fn) {
      try {
        fn(!!ok && !!w.Chart);
      } catch (e) {}
    });
  }

  function loadChartJs(cb) {
    if (typeof cb !== 'function') cb = function () {};
    if (w.Chart) {
      cb(true);
      return;
    }
    chartJsWaiters.push(cb);
    if (chartJsLoading) return;
    chartJsLoading = true;

    var existing = document.querySelector('script[data-np-chartjs="1"]');
    if (existing) {
      var tries = 0;
      var poll = setInterval(function () {
        tries += 1;
        if (w.Chart) {
          clearInterval(poll);
          flushChartJsWaiters(true);
        } else if (tries > 200) {
          clearInterval(poll);
          flushChartJsWaiters(false);
        }
      }, 50);
      return;
    }

    var s = document.createElement('script');
    s.src = CHART_JS_SRC;
    s.async = true;
    s.setAttribute('data-np-chartjs', '1');
    s.onload = function () {
      flushChartJsWaiters(!!w.Chart);
    };
    s.onerror = function () {
      flushChartJsWaiters(false);
    };
    document.head.appendChild(s);
  }

  function setCriticalChartStatus(viewport, state) {
    if (!viewport) return;
    var status = viewport.querySelector('[data-np-critical-chart-status]');
    // No usar querySelector('canvas'): el eje Y sticky también es canvas y queda primero.
    var canvas =
      viewport.querySelector('[data-np-chart-inner="critical"] canvas') ||
      viewport.querySelector('canvas[id$="-critical-canvas"]') ||
      viewport.querySelector('canvas:not(.np-vpd-yaxis-sticky)');
    if (!status) return;
    if (state === 'loading') {
      status.style.display = 'flex';
      status.textContent = chartT('Cargando gráfica…', 'Loading chart…');
      if (canvas) canvas.style.visibility = 'hidden';
    } else if (state === 'error') {
      status.style.display = 'flex';
      status.textContent = chartT(
        'No se pudo cargar la gráfica. Revisa la conexión o pulsa Gráfica de nuevo.',
        'Could not load the chart. Check your connection or tap Chart again.'
      );
      if (canvas) canvas.style.visibility = 'hidden';
    } else if (state === 'empty') {
      status.style.display = 'flex';
      status.textContent = chartT(
        'Sin datos diarios para graficar en este tramo.',
        'No daily data to chart in this span.'
      );
      if (canvas) canvas.style.visibility = 'hidden';
    } else {
      status.style.display = 'none';
      status.textContent = '';
      if (canvas) canvas.style.visibility = 'visible';
    }
  }

  function resolveCriticalChartDailyRows(cfg, prep) {
    cfg = cfg || {};
    var rows = resolveDailySummaryRows(
      cfg.dailySummaryRows || [],
      cfg.summaryRows,
      (cfg.meta || {}).granularity
    );
    var agg = aggregateDailyVpdForChart(rows, prep && prep.windowStart, prep && prep.windowEnd);
    var hasSignal =
      agg.items.length &&
      agg.items.some(function (i) {
        return (i.total || 0) > 0 || Number.isFinite(i.maxVpd) || Number.isFinite(i.minVpd);
      });
    if (!hasSignal && prep && prep.windowStart && prep.windowEnd) {
      rows = dailyRowsFromCriticalEvents(
        cfg.criticalRows || [],
        prep.windowStart,
        prep.windowEnd
      );
    }
    return rows;
  }

  function whenLayoutReady(fn) {
    requestAnimationFrame(function () {
      requestAnimationFrame(fn);
    });
  }

  /** JPEG/PDF: el canvas transparente se ve negro; pintar fondo blanco antes de exportar. */
  function canvasToOpaqueDataUrl(sourceCanvas, mime, quality) {
    if (!sourceCanvas) return null;
    var tmp = document.createElement('canvas');
    tmp.width = sourceCanvas.width;
    tmp.height = sourceCanvas.height;
    var ctx = tmp.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(sourceCanvas, 0, 0);
    try {
      if (mime === 'image/png') return tmp.toDataURL('image/png');
      return tmp.toDataURL('image/jpeg', quality != null ? quality : 0.93);
    } catch (e) {
      try {
        return tmp.toDataURL('image/png');
      } catch (e2) {
        return null;
      }
    }
  }

  function chartToDataUrl(renderFn, width, height) {
    return new Promise(function (resolve) {
      loadChartJs(function () {
        if (!w.Chart) {
          resolve(null);
          return;
        }
        var W = Math.max(120, Number(width) || 720);
        var H = Math.max(80, Number(height) || 300);
        var canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        // En viewport (opacity 0): left:-9999px a veces deja el canvas en blanco al exportar.
        canvas.style.cssText =
          'position:fixed;left:0;top:0;width:' + W + 'px;height:' + H + 'px;opacity:0;pointer-events:none;z-index:-1;background:#fff;';
        document.body.appendChild(canvas);
        var chart = null;
        var url = null;
        try {
          var pre = canvas.getContext('2d');
          if (pre) {
            pre.fillStyle = '#ffffff';
            pre.fillRect(0, 0, W, H);
          }
          chart = renderFn(canvas);
          if (!chart) {
            resolve(null);
            return;
          }
          try {
            if (typeof chart.resize === 'function') chart.resize();
            if (typeof chart.update === 'function') chart.update('none');
            if (typeof chart.draw === 'function') chart.draw();
          } catch (eDraw) { /* ignore */ }
          url = canvasToOpaqueDataUrl(canvas, 'image/jpeg', 0.93);
          if (!url && chart.toBase64Image) {
            try {
              url = chart.toBase64Image('image/png');
            } catch (ePng) {
              url = null;
            }
          }
          // Data URL minúscula = canvas vacío / fallido
          if (!url || typeof url !== 'string' || url.length < 800) url = null;
        } catch (e) {
          console.warn('NpVpdRangeCharts chartToDataUrl:', e);
          url = null;
        } finally {
          if (chart) {
            try {
              chart.destroy();
            } catch (e2) {}
          }
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        }
        resolve(url);
      });
    });
  }

  function normalizeHourlyPointsForPdf(points, meta) {
    var list = Array.isArray(points) ? points.slice() : [];
    var ud = {};
    list.forEach(function (p) {
      var d = (p && p.date) || (p && p.at ? String(p.at).slice(0, 10) : '');
      if (d) ud[d] = true;
    });
    var multi =
      Object.keys(ud).length > 1 ||
      (meta &&
        meta.startDate &&
        meta.endDate &&
        meta.startDate !== meta.endDate);
    if (!multi) return { points: list, multiDay: false, dayCount: Math.max(1, Object.keys(ud).length) };
    list = list.map(function (p) {
      var at = String((p && p.at) || '');
      var date = (p && p.date) || (at ? at.slice(0, 10) : '');
      var time = at.length >= 16 ? at.slice(11, 16) : (p && p.label) || at;
      return Object.assign({}, p, {
        date: date,
        label: date ? date.slice(5, 10) + ' ' + time : time
      });
    });
    return {
      points: list,
      multiDay: true,
      dayCount: Math.max(1, Object.keys(ud).length)
    };
  }

  /**
   * PDF: misma gráfica que en pantalla, pero siempre al ancho de página (~680 px).
   * En pantalla multi-día hace scroll; en PDF se comprime para que quepa legible.
   */
  function getReportChartUrls(summaryRows, criticalRows, meta, dailySummaryRows, hourlyCurveRows) {
    var prep = prepareCriticalRowsForDisplay(
      criticalRows,
      meta && meta.endDate,
      meta && meta.startDate
    );
    var isPeriod = isPeriodSummaryGranularity(meta && meta.granularity);
    if ((!prep.windowStart || !prep.windowEnd) && !(isPeriod && summaryRows && summaryRows.length)) {
      return Promise.resolve({ vpdCritical: null, criticalPrep: prep, chartKind: null });
    }

    var isHourly = meta && meta.granularity === 'hourly';
    if (isHourly) {
      var hourlyPoints = Array.isArray(hourlyCurveRows) ? hourlyCurveRows.slice() : [];
      if (!hourlyPoints.length && Array.isArray(criticalRows)) {
        hourlyPoints = criticalRows.map(function (r) {
          var at = String((r && r.at) || '');
          var v = Number(r && r.vpd);
          return {
            at: at,
            date: resolveCriticalRowDate(r) || (at ? at.slice(0, 10) : ''),
            label: at.length >= 16 ? at.slice(11, 16) : at,
            vpd: Number.isFinite(v) ? Number(v.toFixed(2)) : null,
            temperature: Number.isFinite(Number(r.temperature)) ? Number(r.temperature) : null,
            humidity: Number.isFinite(Number(r.humidity)) ? Number(r.humidity) : null,
            type:
              r.type ||
              (Number.isFinite(v) ? (v > 1.5 ? 'high' : v < 0.5 ? 'low' : 'optimal') : 'optimal')
          };
        });
      }
      var norm = normalizeHourlyPointsForPdf(hourlyPoints, meta);
      if (!norm.points.length || !norm.points.some(function (p) { return Number.isFinite(p.vpd); })) {
        return Promise.resolve({ vpdCritical: null, criticalPrep: prep, chartKind: null });
      }
      var hStart = (meta && meta.startDate) || '';
      var hEnd = (meta && meta.endDate) || hStart;
      var dayLabel =
        hStart && hEnd && hStart !== hEnd ? hStart + ' → ' + hEnd : hStart || hEnd || '';
      var hLayout = {
        barCount: Math.max(1, norm.dayCount),
        canvasWidth: CRITICAL_CHART_PAGE_WIDTH,
        canvasHeight: CRITICAL_CHART_PAGE_HEIGHT,
        barSlotPx: CRITICAL_CHART_PAGE_WIDTH / Math.max(1, norm.dayCount)
      };
      return chartToDataUrl(function (canvas) {
        return createHourlyVpdCurveChart(canvas, norm.points, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          fluid: false,
          layout: hLayout,
          multiDay: norm.multiDay,
          dayLabel: dayLabel,
          pdfExport: true,
          legendFontSize: 10,
          titleFontSize: 11
        });
      }, hLayout.canvasWidth, hLayout.canvasHeight).then(function (url) {
        return { vpdCritical: url, criticalPrep: prep, chartKind: 'hourly_curve' };
      });
    }

    if (isPeriod) {
      var periodItems = mapSummaryChartItems(summaryRows);
      if (
        !periodItems.length ||
        !periodItems.some(function (i) {
          return (i.total || 0) > 0 || Number.isFinite(i.maxVpd) || Number.isFinite(i.minVpd);
        })
      ) {
        return Promise.resolve({ vpdCritical: null, criticalPrep: prep, chartKind: null });
      }
      var pLayout = computeCriticalChartLayout(
        periodItems.length,
        CRITICAL_CHART_PAGE_WIDTH,
        CRITICAL_CHART_PAGE_HEIGHT
      );
      return chartToDataUrl(function (canvas) {
        return createPeriodDistributionChart(canvas, summaryRows, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          legendFontSize: 11,
          titleFontSize: 12,
          layout: pLayout,
          granularity: meta && meta.granularity,
          startDate: meta && meta.startDate,
          endDate: meta && meta.endDate,
          pdfExport: true
        });
      }, pLayout.canvasWidth, pLayout.canvasHeight).then(function (url) {
        return { vpdCritical: url, criticalPrep: prep, chartKind: 'period_bars' };
      });
    }

    var rows = resolveDailySummaryRows(
      dailySummaryRows,
      summaryRows,
      meta && meta.granularity
    );
    var agg = aggregateDailyVpdForChart(rows, prep.windowStart, prep.windowEnd);
    if (!agg.items.length || !agg.items.some(function (i) { return i.total > 0; })) {
      rows = dailyRowsFromCriticalEvents(criticalRows, prep.windowStart, prep.windowEnd);
      agg = aggregateDailyVpdForChart(rows, prep.windowStart, prep.windowEnd);
    }
    if (!agg.items.length || !agg.items.some(function (i) { return i.total > 0; })) {
      return Promise.resolve({ vpdCritical: null, criticalPrep: prep, chartKind: null });
    }
    var layout = computeCriticalChartLayout(
      agg.items.length,
      CRITICAL_CHART_PAGE_WIDTH,
      CRITICAL_CHART_PAGE_HEIGHT
    );
    return chartToDataUrl(function (canvas) {
      return createCriticalHoursChart(canvas, rows, prep, {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        legendFontSize: 11,
        titleFontSize: 12,
        summaryRows: summaryRows,
        granularity: meta && meta.granularity,
        layout: layout,
        pdfExport: true
      });
    }, layout.canvasWidth, layout.canvasHeight).then(function (url) {
      return { vpdCritical: url, criticalPrep: prep, chartKind: 'critical_bars' };
    });
  }

  function bindViewToggle(graphBtn, tableBtn, graphPanel, tablePanel, onShowGraph, onShowTable) {
    if (!graphBtn || !tableBtn || !graphPanel || !tablePanel) return;
    function setActive(view) {
      var isGraph = view === 'graph';
      graphPanel.style.display = isGraph ? 'block' : 'none';
      tablePanel.style.display = isGraph ? 'none' : 'block';
      graphBtn.style.fontWeight = isGraph ? '700' : '600';
      graphBtn.style.background = isGraph ? '#ffedd5' : '#fff7ed';
      tableBtn.style.fontWeight = isGraph ? '600' : '700';
      tableBtn.style.background = isGraph ? '#fff7ed' : '#ffedd5';
      if (isGraph && onShowGraph) onShowGraph();
      if (!isGraph && onShowTable) onShowTable();
    }
    graphBtn.addEventListener('click', function () {
      setActive('graph');
    });
    tableBtn.addEventListener('click', function () {
      setActive('table');
    });
    setActive('graph');
  }

  function viewToggleButtonsHtml(prefix) {
    return (
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '<button type="button" id="' +
      prefix +
      '-view-graph" style="padding:6px 12px;font-size:12px;font-weight:700;border-radius:8px;border:1px solid #fdba74;background:#ffedd5;color:#9a3412;cursor:pointer;">📈 ' + chartT('Gráfica', 'Chart') + '</button>' +
      '<button type="button" id="' +
      prefix +
      '-view-table" style="padding:6px 12px;font-size:12px;font-weight:600;border-radius:8px;border:1px solid #fdba74;background:#fff7ed;color:#9a3412;cursor:pointer;">📋 ' + chartT('Tabla', 'Table') + '</button>' +
      '</div>'
    );
  }

  /** Libera Chart.js ligado al canvas (evita "Canvas is already in use" tras re-init). */
  function destroyChartOnCanvas(canvas) {
    if (!canvas || !w.Chart) return;
    try {
      if (typeof w.Chart.getChart === 'function') {
        var bound = w.Chart.getChart(canvas);
        if (bound) bound.destroy();
      }
    } catch (e) {}
  }

  function paintCriticalChartInteractive(cfg, prep, charts) {
    var canvas = document.getElementById(cfg.prefix + '-critical-canvas');
    var graphPanel = document.getElementById(cfg.prefix + '-critical-graph');
    var viewport =
      graphPanel && graphPanel.querySelector('.np-vpd-critical-chart-viewport');
    var inner =
      graphPanel && graphPanel.querySelector('[data-np-chart-inner="critical"]');
    var gran = (cfg.meta && cfg.meta.granularity) || '';
    var isPeriod = isPeriodSummaryGranularity(gran);
    var periodRows = isPeriod && Array.isArray(cfg.summaryRows) ? cfg.summaryRows : [];
    if (
      !canvas ||
      !canvas.isConnected ||
      (!isPeriod && (!prep || !prep.windowStart)) ||
      (isPeriod && !periodRows.length)
    ) {
      setCriticalChartStatus(viewport, 'empty');
      return false;
    }
    if (!w.Chart) {
      setCriticalChartStatus(viewport, 'error');
      return false;
    }
    if (viewport) viewport._npCriticalPaintLock = true;
    if (charts.critical) {
      try {
        charts.critical.destroy();
      } catch (e) {}
      charts.critical = null;
    }
    destroyChartOnCanvas(canvas);
    var isHourly = gran === 'hourly';
    var hourlyPoints = Array.isArray(cfg.hourlyCurveRows) ? cfg.hourlyCurveRows.slice() : [];
    if (isHourly && !hourlyPoints.length && prep && Array.isArray(prep.rows)) {
      hourlyPoints = prep.rows.map(function (r) {
        var at = String((r && r.at) || '');
        var v = Number(r && r.vpd);
        var date = resolveCriticalRowDate(r) || (at ? at.slice(0, 10) : '');
        var time = at.length >= 16 ? at.slice(11, 16) : at;
        return {
          at: at,
          date: date,
          label: time,
          vpd: Number.isFinite(v) ? Number(v.toFixed(2)) : null,
          temperature: Number.isFinite(Number(r.temperature)) ? Number(r.temperature) : null,
          humidity: Number.isFinite(Number(r.humidity)) ? Number(r.humidity) : null,
          type: r.type || (Number.isFinite(v) ? (v > 1.5 ? 'high' : v < 0.5 ? 'low' : 'optimal') : 'optimal')
        };
      });
    }
    if (isHourly && !hourlyPoints.length) {
      setCriticalChartStatus(viewport, 'empty');
      if (viewport) {
        requestAnimationFrame(function () {
          viewport._npCriticalPaintLock = false;
        });
      }
      return false;
    }
    var hourlyDaySpan = 1;
    if (isHourly) {
      var hs = cfg.meta && cfg.meta.startDate;
      var he = cfg.meta && cfg.meta.endDate;
      var udHours = {};
      hourlyPoints.forEach(function (p) {
        var d = (p && p.date) || (p && p.at ? String(p.at).slice(0, 10) : '');
        if (d) udHours[d] = true;
      });
      var uniqueHourDays = Object.keys(udHours).length;
      if (hs && he) hourlyDaySpan = Math.max(1, isoDateSpanInclusiveDays(hs, he), uniqueHourDays || 1);
      else hourlyDaySpan = Math.max(1, uniqueHourDays || 1);
      // Dashboard y admin: misma etiqueta multi-día (MM-DD HH:MM) para scroll lateral.
      if (hourlyDaySpan > 1) {
        hourlyPoints = hourlyPoints.map(function (p) {
          var at = String((p && p.at) || '');
          var date = (p && p.date) || (at ? at.slice(0, 10) : '');
          var time = at.length >= 16 ? at.slice(11, 16) : (p && p.label) || at;
          return Object.assign({}, p, {
            date: date,
            label: date ? date.slice(5, 10) + ' ' + time : time
          });
        });
      }
    }
    var days = isHourly
      ? hourlyDaySpan
      : isPeriod
        ? Math.max(1, periodRows.length)
        : prep.windowStart && prep.windowEnd
          ? isoDateSpanInclusiveDays(prep.windowStart, prep.windowEnd)
          : CRITICAL_DISPLAY_DAYS;
    var layout = measureDashboardCriticalChartLayout(days, viewport || graphPanel);
    // Multi-día en Vista Hora: gráfica más ancha + scroll DENTRO del viewport (no ensanchar la página).
    var hourlyScroll = isHourly && hourlyDaySpan > 1;
    var graphHost = viewport && viewport.parentElement;
    if (graphHost && graphHost.id && /critical-graph$/.test(graphHost.id)) {
      graphHost.style.width = '100%';
      graphHost.style.maxWidth = '100%';
      graphHost.style.minWidth = '0';
      graphHost.style.boxSizing = 'border-box';
      graphHost.style.overflowX = 'hidden';
    }
    if (hourlyScroll) {
      var needW = Math.max(
        layout.canvasWidth,
        Math.ceil(hourlyPoints.length * HOURLY_CURVE_PX_PER_HOUR),
        hourlyDaySpan * HOURLY_CURVE_MIN_PX_PER_DAY
      );
      layout = {
        barCount: layout.barCount,
        canvasWidth: needW,
        canvasHeight: layout.canvasHeight,
        barSlotPx: layout.barSlotPx
      };
      if (viewport) {
        var contentEl = document.querySelector('.content');
        var availVp =
          contentEl && contentEl.clientWidth
            ? Math.max(280, contentEl.clientWidth - 48)
            : 0;
        viewport.style.width = '100%';
        viewport.style.maxWidth = availVp ? availVp + 'px' : '100%';
        viewport.style.minWidth = '0';
        viewport.style.boxSizing = 'border-box';
        viewport.style.overflow = 'hidden';
        viewport.classList.add('is-hourly-scroll');
        var scrollPane = viewport.querySelector('.np-vpd-chart-scroll');
        if (scrollPane) {
          scrollPane.style.overflowX = 'auto';
          scrollPane.style.overflowY = 'hidden';
          scrollPane.style.minWidth = '0';
          scrollPane.style.flex = '1 1 auto';
          scrollPane.style.webkitOverflowScrolling = 'touch';
        }
      }
    } else if (viewport) {
      viewport.style.width = '100%';
      viewport.style.maxWidth = '100%';
      viewport.style.minWidth = '0';
      viewport.style.overflow = 'hidden';
      viewport.classList.remove('is-hourly-scroll');
      var stickyOff = viewport.querySelector('.np-vpd-yaxis-sticky');
      if (stickyOff) stickyOff.style.display = 'none';
      var scrollOff = viewport.querySelector('.np-vpd-chart-scroll');
      if (scrollOff) {
        scrollOff.style.overflowX = 'hidden';
      }
    }
    applyCriticalChartLayout(inner, canvas, layout, !hourlyScroll);
    try {
      if (isHourly) {
        var hStart = (cfg.meta && cfg.meta.startDate) || '';
        var hEnd = (cfg.meta && cfg.meta.endDate) || hStart;
        var dayLabel =
          hStart && hEnd && hStart !== hEnd ? hStart + ' → ' + hEnd : hStart || hEnd || '';
        charts.critical = createHourlyVpdCurveChart(canvas, hourlyPoints, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          fluid: !hourlyScroll,
          layout: layout,
          multiDay: hourlyDaySpan > 1,
          dayLabel: dayLabel,
          legendViewport: viewport
        });
      } else if (isPeriod) {
        clearExternalChartLegend(viewport);
        charts.critical = createPeriodDistributionChart(canvas, periodRows, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          fluid: true,
          layout: layout,
          granularity: gran,
          startDate: cfg.meta && cfg.meta.startDate,
          endDate: cfg.meta && cfg.meta.endDate
        });
      } else {
        clearExternalChartLegend(viewport);
        var dailyRows = resolveCriticalChartDailyRows(cfg, prep);
        charts.critical = createCriticalHoursChart(canvas, dailyRows, prep, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          fluid: true,
          summaryRows: cfg.summaryRows,
          granularity: gran,
          layout: layout
        });
      }
    } catch (err) {
      console.warn('NpVpdRangeCharts paintCriticalChartInteractive:', err);
      charts.critical = null;
    }
    if (!charts.critical) {
      setCriticalChartStatus(viewport, 'empty');
      if (viewport) {
        requestAnimationFrame(function () {
          viewport._npCriticalPaintLock = false;
        });
      }
      return false;
    }
    setCriticalChartStatus(viewport, 'ready');
    if (viewport) {
      viewport._npCriticalLastWidth = layout.canvasWidth;
      requestAnimationFrame(function () {
        viewport._npCriticalPaintLock = false;
      });
    }
    return true;
  }

  function scheduleCriticalChartPaint(cfg, prep, charts, viewport) {
    setCriticalChartStatus(viewport, 'loading');
    loadChartJs(function (ok) {
      if (!ok) {
        setCriticalChartStatus(viewport, 'error');
        return;
      }
      whenLayoutReady(function () {
        var canvas = document.getElementById(cfg.prefix + '-critical-canvas');
        if (!canvas || !canvas.isConnected) return;
        paintCriticalChartInteractive(cfg, prep, charts);
      });
    });
  }

  function initInteractiveBlock(cfg) {
    cfg = cfg || {};
    var charts = { critical: null };
    var criticalRows = cfg.criticalRows || [];
    var meta = cfg.meta || {};
    var prep = prepareCriticalRowsForDisplay(criticalRows, meta.endDate, meta.startDate);
    var prefix = cfg.prefix || 'np-vpd';
    var graphPanel = document.getElementById(prefix + '-critical-graph');
    var viewport =
      graphPanel && graphPanel.querySelector('.np-vpd-critical-chart-viewport');

    // Una sola suscripción global por prefijo (evita listeners huérfanos al re-render).
    if (w._npVpdCriticalRuntime && w._npVpdCriticalRuntime[prefix]) {
      try {
        var prev = w._npVpdCriticalRuntime[prefix];
        if (prev.ro) prev.ro.disconnect();
        if (prev.onResize) window.removeEventListener('resize', prev.onResize);
        if (prev.charts && prev.charts.critical) {
          try {
            prev.charts.critical.destroy();
          } catch (e0) {}
        }
      } catch (eClean) {}
    }
    w._npVpdCriticalRuntime = w._npVpdCriticalRuntime || {};
    destroyChartOnCanvas(document.getElementById(prefix + '-critical-canvas'));

    // Evitar listeners duplicados si init se llama varias veces (p. ej. admin rAF + timeout).
    var graphBtn = document.getElementById(prefix + '-critical-view-graph');
    var tableBtn = document.getElementById(prefix + '-critical-view-table');
    var tablePanel = document.getElementById(prefix + '-critical-table');
    if (graphBtn && graphBtn.parentNode) {
      var freshGraph = graphBtn.cloneNode(true);
      graphBtn.parentNode.replaceChild(freshGraph, graphBtn);
      graphBtn = freshGraph;
    }
    if (tableBtn && tableBtn.parentNode) {
      var freshTable = tableBtn.cloneNode(true);
      tableBtn.parentNode.replaceChild(freshTable, tableBtn);
      tableBtn = freshTable;
    }

    bindViewToggle(
      graphBtn,
      tableBtn,
      graphPanel,
      tablePanel,
      function () {
        scheduleCriticalChartPaint(cfg, prep, charts, viewport);
      }
    );

    var resultsHost =
      document.getElementById('vpd-range-results') ||
      document.getElementById(prefix + '-critical-graph') ||
      graphPanel;
    var resizeTimer = null;
    var onResize = function () {
      if (!viewport || !viewport.isConnected) return;
      if (viewport._npCriticalPaintLock) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!viewport.isConnected) return;
        if (!graphPanel || !graphPanel.isConnected || graphPanel.style.display === 'none') return;
        if (viewport._npCriticalPaintLock) return;
        // Con scroll lateral multi-día el ancho del canvas es intencional; no re-pintar por el scroll.
        if (viewport.scrollWidth > viewport.clientWidth + 24) return;
        var nextW = resolveCriticalChartTargetWidth(viewport || graphPanel);
        if (
          viewport._npCriticalLastWidth &&
          Math.abs(nextW - viewport._npCriticalLastWidth) < 16
        ) {
          return;
        }
        scheduleCriticalChartPaint(cfg, prep, charts, viewport);
      }, 220);
    };
    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      // Observar el host de resultados (dashboard o admin), no el canvas que se repinta.
      ro.observe(resultsHost || viewport);
    }
    window.addEventListener('resize', onResize);
    w._npVpdCriticalRuntime[prefix] = {
      onResize: onResize,
      ro: ro,
      charts: charts
    };

    return { prep: prep, charts: charts };
  }

  function buildInteractiveBlockShell(cfg) {
    cfg = cfg || {};
    var prefix = cfg.prefix || 'np-vpd';
    var critPrep = cfg.criticalPrep || { rows: [], windowStart: null, windowEnd: null };
    var critToggle = viewToggleButtonsHtml(prefix + '-critical');
    var isHourly = cfg.granularity === 'hourly';
    var isPeriod = isPeriodSummaryGranularity(cfg.granularity);
    var hourlyMulti =
      isHourly &&
      cfg.summaryCount != null &&
      Number(cfg.summaryCount) > 1;
    var granularityNote = isHourly
      ? hourlyMulti
        ? chartT(
            'Vista horaria: rango de fechas, VPD hora a hora (histórico hasta 15 días atrás; pronóstico hasta 7 días adelante).',
            'Hourly view: date range, VPD hour by hour (history up to 15 days back; forecast up to 7 days ahead).'
          )
        : chartT(
            'Vista horaria: VPD hora a hora (00:00–23:59). Puedes elegir un rango: hasta 15 días atrás y 7 de pronóstico.',
            'Hourly view: VPD hour by hour (00:00–23:59). You can pick a range: up to 15 days back and 7 days forecast.'
          )
      : cfg.granularity === 'weekly'
        ? chartT('Vista semanal: máximos y mínimos por semana.', 'Weekly view: maxima and minima per week.')
        : cfg.granularity === 'monthly'
          ? chartT('Vista mensual: máximos y mínimos por mes.', 'Monthly view: maxima and minima per month.')
          : cfg.granularity === 'yearly'
            ? chartT('Vista un año: resumen mensual del último año hasta hoy.', 'One-year view: monthly summary from one year ago through today.')
          : chartT('Vista diaria: resumen por día.', 'Daily view: summary per day.');
    var summaryTitle = isHourly
      ? hourlyMulti
        ? chartT('Resumen por día', 'Daily summary')
        : chartT('Resumen del día', 'Day summary')
      : chartT('Serie VPD por periodo', 'VPD series by period');
    var summaryHint = isHourly
      ? hourlyMulti
        ? chartT('Una fila por día: máx/mín, horas por zona y % estrés.', 'One row per day: max/min, hours by zone and % stress.')
        : chartT('Máx/mín del día, horas por zona y % estrés.', 'Day max/min, hours by zone and % stress.')
      : chartT('Tabla con VPD máx/mín, horas por zona y % estrés.', 'Table with max/min VPD, hours by zone and % stress.');
    var critTitle = isHourly
      ? hourlyMulti
        ? chartT('VPD del rango (por hora)', 'Range VPD (hourly)')
        : chartT('VPD del día (por hora)', 'Day VPD (hourly)')
      : isPeriod
        ? periodDistributionBlockTitle(cfg, critPrep)
        : criticalBlockTitle(critPrep);
    var scopeNote = isHourly
      ? hourlyMulti
        ? chartT(
            'Gráfica: curva continua hora a hora · <strong>desliza horizontal</strong> para recorrer los días · banda verde = rango óptimo 0.5–1.5 kPa · puntos más grandes = máx (tinta) y mín (azul) del rango. Tabla: todas las horas del periodo.',
            'Chart: continuous hour-by-hour curve · <strong>scroll sideways</strong> to move through the days · green band = optimal range 0.5–1.5 kPa · larger dots = range max (ink) and min (blue). Table: every hour in the period.'
          )
        : chartT(
            'Gráfica: curva de VPD del día · banda verde = rango óptimo de referencia 0.5–1.5 kPa · puntos más grandes = máx (tinta) y mín (azul). Tabla: las 24 horas.',
            'Chart: day VPD curve · green band = reference optimal range 0.5–1.5 kPa · larger dots = max (ink) and min (blue). Table: all 24 hours.'
          )
      : isPeriod
        ? buildPeriodScopeNoteHtml(cfg)
        : critPrep.windowStart
          ? buildCriticalScopeNoteHtml(critPrep) + ' ' + criticalTableCaptionHtml(critPrep)
          : '';
    return (
      '<div style="margin-top:10px;border-top:1px dashed #fed7aa;padding-top:10px;">' +
      '<div style="margin-bottom:8px;"><strong style="color:#9a3412;font-size:13px;">' +
      summaryTitle +
      ' (' +
      (cfg.summaryCount || 0) +
      ')</strong></div>' +
      '<div style="font-size:11px;color:#7c2d12;line-height:1.45;background:#fff7ed;border:1px dashed #fdba74;border-radius:6px;padding:6px 8px;margin-bottom:8px;">' +
      granularityNote +
      ' ' +
      summaryHint +
      '</div>' +
      '<div style="overflow:auto;max-height:240px;">' +
      (cfg.summaryTableHtml || '') +
      '</div></div>' +
      '<div style="margin-top:10px;border-top:1px dashed #fed7aa;padding-top:10px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">' +
      '<strong style="color:#9a3412;font-size:13px;">' +
      critTitle +
      '</strong>' +
      critToggle +
      '</div>' +
      (scopeNote
        ? '<div style="margin-bottom:6px;font-size:11px;color:#7c2d12;line-height:1.45;background:#fff7ed;border:1px dashed #fdba74;border-radius:6px;padding:6px 8px;">' +
          scopeNote +
          '</div>'
        : '') +
      '<div id="' +
      prefix +
      '-critical-graph" class="np-vpd-critical-graph-host" style="display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;overflow-x:hidden;min-height:' +
      CRITICAL_CHART_DASHBOARD_HEIGHT +
      'px;">' +
      criticalChartViewportHtml(prefix) +
      '</div>' +
      '<div id="' +
      prefix +
      '-critical-table" style="display:none;overflow:auto;max-height:480px;">' +
      (cfg.criticalTableHtml || '') +
      '</div></div>'
    );
  }

  w.NpVpdRangeCharts = {
    CRITICAL_DISPLAY_DAYS: CRITICAL_DISPLAY_DAYS,
    CRITICAL_CHART_PAGE_WIDTH: CRITICAL_CHART_PAGE_WIDTH,
    CRITICAL_CHART_PAGE_HEIGHT: CRITICAL_CHART_PAGE_HEIGHT,
    CRITICAL_CHART_DASHBOARD_HEIGHT: CRITICAL_CHART_DASHBOARD_HEIGHT,
    RANGE_CHART_PDF_MAX_BARS: RANGE_CHART_PDF_MAX_BARS,
    RANGE_CHART_DASHBOARD_MAX_BARS: RANGE_CHART_DASHBOARD_MAX_BARS,
    getCriticalDisplayLabel: getCriticalDisplayLabel,
    isPeriodSummaryGranularity: isPeriodSummaryGranularity,
    prepareCriticalRowsForDisplay: prepareCriticalRowsForDisplay,
    criticalBlockTitle: criticalBlockTitle,
    buildCriticalScopeNoteHtml: buildCriticalScopeNoteHtml,
    buildPeriodScopeNoteHtml: buildPeriodScopeNoteHtml,
    criticalTableCaptionHtml: criticalTableCaptionHtml,
    countCriticalHourRows: countCriticalHourRows,
    computeCriticalChartLayout: computeCriticalChartLayout,
    createRangeStackedChart: createRangeStackedChart,
    createCriticalHoursChart: createCriticalHoursChart,
    createPeriodDistributionChart: createPeriodDistributionChart,
    createHourlyVpdCurveChart: createHourlyVpdCurveChart,
    getReportChartUrls: getReportChartUrls,
    viewToggleButtonsHtml: viewToggleButtonsHtml,
    buildInteractiveBlockShell: buildInteractiveBlockShell,
    initInteractiveBlock: initInteractiveBlock,
    loadChartJs: loadChartJs
  };
})(window);
