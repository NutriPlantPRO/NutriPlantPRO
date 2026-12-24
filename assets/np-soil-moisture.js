/**
 * Humedad en suelo — pestaña de Radar Satelital.
 * Gráfica horaria Open-Meteo + mapas Sentinel-1 de cada pasada.
 */
(function (w) {
  var DEPTHS = [
    { key: 'sm_0_1', lo: 0, hi: 1, color: '#ea580c' },
    { key: 'sm_1_3', lo: 1, hi: 3, color: '#2563eb' },
    { key: 'sm_3_9', lo: 3, hi: 9, color: '#7c3aed' },
    { key: 'sm_9_27', lo: 9, hi: 27, color: '#166534' }
  ];
  var chart = null;
  var pollTimer = null;
  var state = null;
  var displayLang = null;
  var displayUnits = null;

  var STATUS_EN = {
    'Buscando pasadas Sentinel-1 y humedad del modelo…': 'Looking up Sentinel-1 passes and model moisture…',
    'Humedad en suelo guardada.': 'Soil moisture saved.',
    'Solicitud recibida. Preparando humedad en suelo…': 'Request received. Preparing soil moisture…',
    'Error al generar humedad en suelo': 'Could not generate soil moisture',
    'No se pudo generar humedad en suelo': 'Could not generate soil moisture',
    'Guarda el polígono del predio antes de generar humedad en suelo.': 'Save the field polygon before generating soil moisture.',
    'Ya hay una generación de humedad en suelo en curso.': 'A soil moisture generation is already running.',
    'No se pudieron reservar los créditos Radar.': 'Radar credits could not be reserved.',
    'Falta el polígono del predio': 'The field polygon is missing',
    'No hay pasadas Sentinel-1 de la misma órbita en este mes sobre el predio': 'There are no same-orbit Sentinel-1 passes over this field this month',
    'La pasada Sentinel-1 no cubre el predio': 'The Sentinel-1 pass does not cover the field',
    'La pasada Sentinel-1 no dejó píxeles útiles sobre el predio': 'The Sentinel-1 pass left no usable pixels over the field',
    'Open-Meteo no devolvió humedad horaria': 'Open-Meteo did not return hourly moisture',
    'Open-Meteo no cubrió la ventana del mes': 'Open-Meteo did not cover the month window',
    'GeoTIFF Sentinel-1 sin georreferencia': 'Sentinel-1 GeoTIFF has no georeference',
    'Planetary Computer no devolvió firma Sentinel-1': 'Planetary Computer did not return a Sentinel-1 signature',
    'Trabajo de humedad no encontrado': 'Soil moisture job not found',
    'Trabajo de otra cuenta': 'This job belongs to another account'
  };

  function currentLang() {
    if (displayLang === 'en' || displayLang === 'es') return displayLang;
    var lang = 'es';
    try {
      if (w.NpI18n && typeof w.NpI18n.lang === 'function') lang = w.NpI18n.lang();
      else if (w.NpPrefs && typeof w.NpPrefs.get === 'function' && w.NpPrefs.get() && w.NpPrefs.get().language) lang = w.NpPrefs.get().language;
      else if (w.np_prefs && w.np_prefs.language) lang = w.np_prefs.language;
    } catch (e) {}
    return lang === 'en' ? 'en' : 'es';
  }

  function t(es, en) {
    return currentLang() === 'en' ? en : es;
  }

  function isUs() {
    if (displayUnits === 'us_customary' || displayUnits === 'metric') return displayUnits === 'us_customary';
    try {
      var p = w.NpPrefs && typeof w.NpPrefs.get === 'function' ? w.NpPrefs.get() : null;
      if (p && p.unit_system === 'us_customary') return true;
    } catch (e) {}
    try {
      if (w.np_prefs && w.np_prefs.unit_system === 'us_customary') return true;
    } catch (e2) {}
    return false;
  }

  function inchNumber(cm) {
    var inches = Number(cm) / 2.54;
    if (w.NpWaterClimateUI && typeof w.NpWaterClimateUI.fromSI === 'function') {
      try {
        var converted = Number(w.NpWaterClimateUI.fromSI(Number(cm), 'depth'));
        if (Number.isFinite(converted)) inches = converted;
      } catch (e) {}
    }
    return (Math.round(inches * 10) / 10).toFixed(1).replace(/\.0$/, '');
  }

  function depthRange(lo, hi) {
    if (!isUs()) return lo + '–' + hi + ' cm';
    return inchNumber(lo) + '–' + inchNumber(hi) + ' in';
  }

  function depthLabel(d) {
    return depthRange(d.lo, d.hi);
  }

  function layerLabel() {
    return depthRange(15, 30);
  }

  function compareLabel() {
    return depthRange(9, 27);
  }

  function localizeStatus(msg) {
    if (!msg || currentLang() !== 'en') return msg || '';
    var text = String(msg);
    if (STATUS_EN[text]) return STATUS_EN[text];
    var credits = text.match(/^No tienes créditos Radar suficientes este mes\. Humedad en suelo requiere (\d+) créditos?\.$/);
    if (credits) {
      return 'You do not have enough Radar credits this month. Soil moisture needs ' + credits[1] + (credits[1] === '1' ? ' credit.' : ' credits.');
    }
    if (text.indexOf('No se pudo firmar Sentinel-1') === 0) return text.replace('No se pudo firmar Sentinel-1', 'Could not sign Sentinel-1');
    if (text.indexOf('Búsqueda Sentinel-1 HTTP') === 0) return text.replace('Búsqueda Sentinel-1 HTTP', 'Sentinel-1 search HTTP');
    if (text.indexOf('Open-Meteo humedad HTTP') === 0) return text.replace('Open-Meteo humedad HTTP', 'Open-Meteo moisture HTTP');
    if (text.indexOf('No se pudo guardar el mapa:') === 0) return text.replace('No se pudo guardar el mapa:', 'Could not save the map:');
    return text;
  }

  function withDisplay(opts, fn) {
    var prevLang = displayLang;
    var prevUnits = displayUnits;
    if (opts && (opts.language === 'en' || opts.language === 'es')) displayLang = opts.language;
    if (opts && (opts.unit_system === 'us_customary' || opts.unit_system === 'metric')) displayUnits = opts.unit_system;
    try {
      return fn();
    } finally {
      displayLang = prevLang;
      displayUnits = prevUnits;
    }
  }

  function todayLocalIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function apiUrl() {
    var base = typeof w.getNutriPlantApiBase === 'function' ? w.getNutriPlantApiBase() : '';
    return String(base || '').replace(/\/$/, '') + '/api/radar-soil-moisture';
  }

  function projectId() {
    try {
      if (typeof w.np_getRadarProjectIdForSession === 'function') {
        var id = w.np_getRadarProjectIdForSession();
        if (id) return String(id);
      }
    } catch (e) {}
    var p = w.currentProject;
    return p && p.id ? String(p.id) : '';
  }

  function token() {
    if (typeof w.np_getRadarAccessToken === 'function') return w.np_getRadarAccessToken();
    return Promise.resolve(null);
  }

  function post(body) {
    return token().then(function (tok) {
      if (!tok) throw new Error(t('Inicia sesión para ver humedad en suelo.', 'Sign in to view soil moisture.'));
      return fetch(apiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify(body)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          if (!res.ok && res.status !== 202) {
            throw new Error(localizeStatus((j && (j.message || j.error)) || ('HTTP ' + res.status)));
          }
          return j;
        });
      });
    });
  }

  function pct(v) {
    if (v == null || !Number.isFinite(Number(v))) return null;
    return Math.round(Number(v) * 1000) / 10;
  }

  function round1(n) {
    return Math.round(Number(n) * 10) / 10;
  }

  function fieldReferenceFromEdafico(cache) {
    var block = cache && cache.by_depth && cache.by_depth['15-30cm'];
    var props = block && block.properties;
    if (!props) return { available: false };
    var cc33 = props.wv0033 && Number(props.wv0033.q50);
    var cc10 = props.wv0010 && Number(props.wv0010.q50);
    var pmp = props.wv1500 && Number(props.wv1500.q50);
    var use33 = Number.isFinite(cc33);
    var cc = use33 ? cc33 : cc10;
    if (!Number.isFinite(cc) || !Number.isFinite(pmp)) return { available: false };
    return {
      available: true,
      depth: '15-30cm',
      depth_label: layerLabel(),
      compare_line: compareLabel(),
      cc_vol_pct: round1(cc),
      pmp_vol_pct: round1(pmp),
      au_vol_pct: round1(Math.max(0, cc - pmp)),
      target_low_pct: round1(round1(pmp) + 0.4 * Math.max(0, round1(cc) - round1(pmp))),
      target_high_pct: round1(round1(pmp) + 0.6 * Math.max(0, round1(cc) - round1(pmp))),
      cc_kpa: use33 ? 33 : 10
    };
  }

  function localEdaficoCache() {
    var p = w.currentProject;
    if (!p) return null;
    return p.radarEdafico || (p.data && p.data.radarEdafico) || null;
  }

  function latestPct(view, key) {
    var series = view && view.hourly && view.hourly.series && view.hourly.series[key];
    if (!series || !series.length) return null;
    for (var i = series.length - 1; i >= 0; i--) {
      var v = pct(series[i]);
      if (v != null) return v;
    }
    return null;
  }

  function formatDay(iso) {
    var day = String(iso || '').slice(0, 10);
    var parts = day.split('-');
    if (parts.length !== 3) return day;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function latestStamp(view) {
    var times = view && view.hourly && view.hourly.time;
    var series = view && view.hourly && view.hourly.series;
    if (!times || !times.length || !series) return '';
    for (var i = times.length - 1; i >= 0; i--) {
      var has = DEPTHS.some(function (d) {
        return pct(series[d.key] && series[d.key][i]) != null;
      });
      if (!has) continue;
      return formatDay(times[i]);
    }
    return '';
  }

  function generatedDay(view) {
    if (view && view.created_at) {
      var d = new Date(view.created_at);
      if (!isNaN(d.getTime())) {
        return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
      }
    }
    return view && view.window_end ? formatDay(view.window_end) : '';
  }

  function summaryWhen(view, say) {
    var stamp = latestStamp(view);
    var generated = generatedDay(view);
    var text = say('Humedad volumétrica más reciente de la gráfica', 'Latest volumetric moisture from the chart');
    if (stamp) text += say(', del ', ', from ') + stamp;
    text += '.';
    if (generated) text += ' ' + say('Generada el ', 'Generated on ') + generated + '.';
    return text;
  }

  function moisturePlace(value, ref) {
    if (value == null || !ref || !ref.available) return '';
    if (value < ref.pmp_vol_pct) return t('bajo el punto de marchitez', 'below the wilting point');
    if (value > ref.cc_vol_pct) return t('arriba de capacidad de campo', 'above field capacity');
    if (ref.target_low_pct != null && value < ref.target_low_pct) return t('dentro del agua útil, bajo la zona objetivo', 'inside available water, below the target zone');
    if (ref.target_high_pct != null && value > ref.target_high_pct) return t('dentro del agua útil, arriba de la zona objetivo', 'inside available water, above the target zone');
    return t('dentro de la zona objetivo 40–60% del agua útil', 'inside the 40–60% available-water target zone');
  }

  function fillBand(c, low, high, fill, stroke) {
    var yScale = c.scales && c.scales.y;
    var area = c.chartArea;
    if (!yScale || !area || low == null || high == null) return;
    var yLo = yScale.getPixelForValue(low);
    var yHi = yScale.getPixelForValue(high);
    if (!Number.isFinite(yLo) || !Number.isFinite(yHi)) return;
    var top = Math.max(Math.min(yLo, yHi), area.top);
    var bottom = Math.min(Math.max(yLo, yHi), area.bottom);
    if (bottom <= top) return;
    var ctx = c.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(area.left, top, area.right - area.left, bottom - top);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(area.left, yLo);
      ctx.lineTo(area.right, yLo);
      ctx.moveTo(area.left, yHi);
      ctx.lineTo(area.right, yHi);
      ctx.stroke();
    }
    ctx.restore();
  }

  function withTargetZone(ref) {
    if (!ref || !ref.available) return ref || { available: false };
    if (ref.target_low_pct != null && ref.target_high_pct != null) return ref;
    var au = Math.max(0, Number(ref.cc_vol_pct) - Number(ref.pmp_vol_pct));
    ref.target_low_pct = round1(Number(ref.pmp_vol_pct) + 0.4 * au);
    ref.target_high_pct = round1(Number(ref.pmp_vol_pct) + 0.6 * au);
    return ref;
  }

  function activeReference(payload) {
    if (payload && payload.field_reference && payload.field_reference.available) return withTargetZone(payload.field_reference);
    return withTargetZone(fieldReferenceFromEdafico(localEdaficoCache()));
  }

  function hourLabel(at) {
    var s = String(at || '');
    return s.slice(5, 10).replace('-', '/') + ' ' + s.slice(11, 16);
  }

  function dayLabel(at) {
    var s = String(at || '');
    return s.slice(5, 10).replace('-', '/');
  }

  function ensureChartJs(cb) {
    if (w.Chart) {
      cb();
      return;
    }
    var existing = document.querySelector('script[data-np-chartjs]');
    if (existing) {
      existing.addEventListener('load', cb);
      return;
    }
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
    s.setAttribute('data-np-chartjs', '1');
    s.onload = cb;
    document.head.appendChild(s);
  }

  function passIndexes(view) {
    var times = (view && view.hourly && view.hourly.time) || [];
    var marks = [];
    ((view && view.passes) || []).forEach(function (p) {
      if (!p || !p.datetime || !times.length) return;
      var target = Date.parse(p.datetime);
      var best = 0;
      var bestDiff = Infinity;
      for (var i = 0; i < times.length; i++) {
        var diff = Math.abs(Date.parse(times[i]) - target);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = i;
        }
      }
      marks.push({ index: best, date: p.date || String(p.datetime).slice(0, 10) });
    });
    return marks;
  }

  function chartConfig(view, forReport, stickyY) {
    var hourly = view.hourly || {};
    var times = hourly.time || [];
    var series = hourly.series || {};
    var labels = times.map(forReport ? dayLabel : hourLabel);
    var marks = passIndexes(view);
    var ref = view && view.field_reference && view.field_reference.available ? view.field_reference : null;
    var yVals = [];
    DEPTHS.forEach(function (d) {
      ((series[d.key] || []).map(pct)).forEach(function (v) { if (v != null) yVals.push(v); });
    });
    if (ref) {
      yVals.push(ref.pmp_vol_pct, ref.cc_vol_pct);
    }
    var yMin = yVals.length ? Math.min.apply(null, yVals) : 0;
    var yMax = yVals.length ? Math.max.apply(null, yVals) : 40;
    return {
      type: 'line',
      data: {
        labels: labels,
        datasets: DEPTHS.map(function (d) {
          return {
            label: depthLabel(d),
            data: (series[d.key] || []).map(pct),
            borderColor: d.color,
            backgroundColor: d.color,
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.2,
            spanGaps: true
          };
        })
      },
      options: {
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: !!forReport, position: 'bottom' },
          title: {
            display: true,
            text: t('Humedad volumétrica · referencia de la región', 'Volumetric moisture · regional reference')
          },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                var v = ctx.parsed && ctx.parsed.y;
                return ctx.dataset.label + ': ' + (v == null ? '—' : v.toFixed(1) + '%');
              }
            }
          }
        },
        scales: {
          x: {
            ticks: forReport
              ? { maxRotation: 90, minRotation: 90, autoSkip: false, font: { size: 10 } }
              : { maxRotation: 0, autoSkip: false, font: { size: 10 } },
            afterBuildTicks: function (axis) {
              var kept = [];
              (axis.ticks || []).forEach(function (tick) {
                var at = String(times[tick.value] || '');
                var hour = at.slice(11, 13);
                if (forReport) {
                  if (hour === '12') kept.push(tick);
                } else if (hour === '00' || hour === '06' || hour === '12' || hour === '18') {
                  kept.push(tick);
                }
              });
              if (kept.length) axis.ticks = kept;
            }
          },
          y: {
            title: { display: !stickyY, text: t('Humedad volumétrica (%)', 'Volumetric moisture (%)') },
            suggestedMin: Math.max(0, Math.floor(yMin - 2)),
            suggestedMax: Math.ceil(yMax + 2),
            ticks: {
              display: !stickyY,
              callback: function (v) { return v + '%'; }
            },
            afterFit: stickyY
              ? function (axis) { axis.width = 8; }
              : undefined
          }
        }
      },
      plugins: [{
        id: 'soilFieldBand',
        beforeDatasetsDraw: function (c) {
          if (!ref) return;
          fillBand(c, ref.pmp_vol_pct, ref.cc_vol_pct, 'rgba(74, 222, 128, 0.12)', 'rgba(34, 197, 94, 0.35)');
          fillBand(c, ref.target_low_pct, ref.target_high_pct, 'rgba(21, 128, 61, 0.28)', 'rgba(20, 83, 45, 0.55)');
        }
      }, {
        id: 'soilPassMarks',
        afterDraw: function (c) {
          var x = c.scales.x;
          var y = c.scales.y;
          if (!x || !y) return;
          var ctx = c.ctx;
          marks.forEach(function (m) {
            var px = x.getPixelForValue(m.index);
            ctx.save();
            ctx.strokeStyle = '#0f766e';
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(px, y.top);
            ctx.lineTo(px, y.bottom);
            ctx.stroke();
            ctx.fillStyle = '#0f766e';
            ctx.font = '10px sans-serif';
            ctx.fillText(m.date, px + 3, y.top + 12);
            ctx.restore();
          });
        }
      }]
    };
  }

  function destroyChart() {
    if (chart) {
      try { chart.destroy(); } catch (e) {}
      chart = null;
    }
  }

  function paintStickySoilAxis() {
    var sticky = document.getElementById('soilMoistureYAxis');
    if (!sticky || !chart || !chart.scales || !chart.scales.y || !chart.chartArea) return;
    var scale = chart.scales.y;
    var area = chart.chartArea;
    var h = chart.canvas.clientHeight || 280;
    var axisW = 62;
    var dpr = w.devicePixelRatio || 1;
    sticky.width = Math.max(1, Math.round(axisW * dpr));
    sticky.height = Math.max(1, Math.round(h * dpr));
    sticky.style.width = axisW + 'px';
    sticky.style.height = h + 'px';
    var ctx = sticky.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, axisW, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, axisW, h);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(axisW - 0.5, area.top);
    ctx.lineTo(axisW - 0.5, area.bottom);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    (scale.ticks || []).forEach(function (tick, ti) {
      var y = typeof scale.getPixelForTick === 'function' ? scale.getPixelForTick(ti) : scale.getPixelForValue(tick.value);
      if (!Number.isFinite(y)) return;
      var label = tick.label != null ? String(tick.label) : String(tick.value) + '%';
      if (label.indexOf('%') < 0) label += '%';
      ctx.fillText(label, axisW - 8, y);
      ctx.beginPath();
      ctx.strokeStyle = '#cbd5e1';
      ctx.moveTo(axisW - 6, y);
      ctx.lineTo(axisW - 1, y);
      ctx.stroke();
    });
    ctx.save();
    ctx.translate(12, (area.top + area.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(t('Humedad volumétrica (%)', 'Volumetric moisture (%)'), 0, 0);
    ctx.restore();
  }

  function paintChart(view) {
    var canvas = document.getElementById('soilMoistureChart');
    var scroll = document.getElementById('soilMoistureChartScroll');
    if (!canvas || !view || !view.hourly || !view.hourly.time) return;
    ensureChartJs(function () {
      destroyChart();
      var hours = view.hourly.time.length;
      var width = Math.max(720, hours * 16);
      canvas.width = width;
      canvas.height = 280;
      canvas.style.width = width + 'px';
      canvas.style.height = '280px';
      if (scroll) scroll.scrollLeft = scroll.scrollWidth;
      var cfg = chartConfig(view, false, true);
      cfg.plugins = (cfg.plugins || []).concat([{
        id: 'soilStickyY',
        afterDraw: function () { paintStickySoilAxis(); }
      }]);
      chart = new w.Chart(canvas.getContext('2d'), cfg);
      paintStickySoilAxis();
    });
  }

  function soilMapCrop(view) {
    var bounds = view && view.bounds;
    var polygon = view && view.polygon;
    if (!bounds || !Array.isArray(polygon) || polygon.length < 3) return null;
    var west = Number(bounds.west);
    var east = Number(bounds.east);
    var south = Number(bounds.south);
    var north = Number(bounds.north);
    var spanX = east - west;
    var spanY = north - south;
    if (!(spanX > 0 && spanY > 0)) return null;
    var minLat = 90;
    var maxLat = -90;
    var minLng = 180;
    var maxLng = -180;
    polygon.forEach(function (pt) {
      if (!pt) return;
      minLat = Math.min(minLat, Number(pt[0]));
      maxLat = Math.max(maxLat, Number(pt[0]));
      minLng = Math.min(minLng, Number(pt[1]));
      maxLng = Math.max(maxLng, Number(pt[1]));
    });
    if (!(maxLat > minLat && maxLng > minLng)) return null;
    var marginX = Math.max((maxLng - minLng) * 0.08, spanX * 0.015);
    var marginY = Math.max((maxLat - minLat) * 0.08, spanY * 0.015);
    var left = Math.max(0, (minLng - marginX - west) / spanX);
    var right = Math.min(1, (maxLng + marginX - west) / spanX);
    var top = Math.max(0, (north - (maxLat + marginY)) / spanY);
    var bottom = Math.min(1, (north - (minLat - marginY)) / spanY);
    var width = right - left;
    var height = bottom - top;
    if (!(width > 0.05 && height > 0.05)) return null;
    return {
      left: left,
      top: top,
      width: width,
      height: height,
      aspect: (width * spanX) / (height * spanY)
    };
  }

  function soilMapCropImgStyle(crop) {
    if (!crop) return '';
    return 'position:absolute;max-width:none;max-height:none;width:' + (100 / crop.width) + '%;height:' + (100 / crop.height) + '%;left:' + (-crop.left / crop.width * 100) + '%;top:' + (-crop.top / crop.height * 100) + '%;object-fit:fill;';
  }

  function openSoilMoistureLightbox(url, title, subtitle, crop) {
    var overlay = document.getElementById('soilMoistureLightbox');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'soilMoistureLightbox';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.96);display:flex;align-items:center;justify-content:center;padding:8px;';
      overlay.innerHTML =
        '<button type="button" id="soilMoistureLightboxClose" style="position:absolute;top:10px;right:10px;z-index:2;background:#2563eb;color:#fff;border:none;border-radius:999px;padding:9px 16px;font-size:14px;font-weight:800;cursor:pointer;">✕ ' + t('Cerrar', 'Close') + '</button>' +
        '<figure style="margin:0;max-width:min(99vw,1900px);max-height:96vh;width:100%;display:flex;flex-direction:column;gap:6px;align-items:center;">' +
          '<figcaption id="soilMoistureLightboxTitle" style="color:#fff;font-size:15px;font-weight:800;text-align:center;"></figcaption>' +
          '<div id="soilMoistureLightboxFrame" style="position:relative;overflow:hidden;border-radius:12px;background:transparent;">' +
            '<img id="soilMoistureLightboxImg" alt="">' +
          '</div>' +
          '<div id="soilMoistureLightboxSub" style="color:#cbd5e1;font-size:12px;text-align:center;"></div>' +
        '</figure>';
      document.body.appendChild(overlay);
      function closeLb() { overlay.style.display = 'none'; }
      overlay.addEventListener('click', function (ev) { if (ev.target === overlay) closeLb(); });
      overlay.querySelector('#soilMoistureLightboxClose').addEventListener('click', closeLb);
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && overlay.style.display !== 'none') closeLb();
      });
    }
    var frame = overlay.querySelector('#soilMoistureLightboxFrame');
    var img = overlay.querySelector('#soilMoistureLightboxImg');
    img.src = url;
    if (crop && crop.aspect) {
      frame.style.height = 'min(86vh, 980px)';
      frame.style.width = 'auto';
      frame.style.maxWidth = '96vw';
      frame.style.aspectRatio = String(crop.aspect);
      img.style.cssText = soilMapCropImgStyle(crop) + 'background:transparent;';
    } else {
      frame.style.height = 'auto';
      frame.style.width = 'auto';
      frame.style.maxWidth = '100%';
      frame.style.aspectRatio = 'auto';
      img.style.cssText = 'display:block;max-width:100%;max-height:90vh;object-fit:contain;background:#f1f5f9;';
    }
    overlay.querySelector('#soilMoistureLightboxTitle').textContent = title || '';
    overlay.querySelector('#soilMoistureLightboxSub').textContent = subtitle || '';
    overlay.style.display = 'flex';
  }

  function legendHtml(ref) {
    var html = DEPTHS.map(function (d) {
      return '<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:12px;font-weight:700;color:#334155;"><span style="width:14px;height:3px;background:' + d.color + ';display:inline-block;"></span>' + depthLabel(d) + '</span>';
    }).join('');
    if (ref && ref.available) {
      html += '<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-size:12px;font-weight:700;color:#166534;"><span style="width:14px;height:8px;background:rgba(74,222,128,0.35);display:inline-block;border:1px dashed #16a34a;"></span>' +
        t('Agua útil ', 'Available water ') + layerLabel() + '</span>' +
        '<span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;color:#14532d;"><span style="width:14px;height:8px;background:rgba(21,128,61,0.45);display:inline-block;border:1px dashed #14532d;"></span>' +
        t('Zona objetivo 40–60%', 'Target zone 40–60%') + '</span>';
    }
    return html;
  }

  function bandNoteHtml(ref) {
    if (!ref || !ref.available) return '';
    return '<div id="soilMoistureBandNote" style="font-size:12px;color:#166534;margin-top:6px;line-height:1.4;">' +
      t('La franja tenue va de marchitez (' + ref.pmp_vol_pct.toFixed(1) + '%) a capacidad de campo (' + ref.cc_vol_pct.toFixed(1) + '%): agua útil del estrato ' + layerLabel() + '. La franja verde más oscura es la zona objetivo, 40–60% de esa agua útil (' + ref.target_low_pct.toFixed(1) + '–' + ref.target_high_pct.toFixed(1) + '%). Se leen con la línea de ' + compareLabel() + '.',
        'The light band runs from wilting point (' + ref.pmp_vol_pct.toFixed(1) + '%) to field capacity (' + ref.cc_vol_pct.toFixed(1) + '%): available water of the ' + layerLabel() + ' layer. The darker green band is the target zone, 40–60% of that available water (' + ref.target_low_pct.toFixed(1) + '–' + ref.target_high_pct.toFixed(1) + '%). Read them against the ' + compareLabel() + ' line.') +
      '</div>';
  }

  function summaryHtml(view, ref) {
    if (!view || !view.hourly) return '';
    var cards = DEPTHS.map(function (d) {
      var v = latestPct(view, d.key);
      return '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;background:#fff;min-width:110px;">' +
        '<div style="font-size:11px;font-weight:700;color:' + d.color + ';">' + depthLabel(d) + '</div>' +
        '<div style="font-size:18px;font-weight:800;color:#0f172a;">' + (v == null ? '—' : v.toFixed(1) + '%') + '</div>' +
        '<div style="font-size:10px;color:#64748b;">' + t('Humedad volumétrica', 'Volumetric moisture') + '</div>' +
        '</div>';
    }).join('');
    var refBlock;
    if (ref && ref.available) {
      var deep = latestPct(view, 'sm_9_27');
      refBlock =
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">' +
          '<div style="border:1px solid #bbf7d0;border-radius:10px;padding:8px 10px;background:#f0fdf4;min-width:120px;"><div style="font-size:11px;font-weight:700;color:#166534;">' + t('Capacidad de campo', 'Field capacity') + '</div><div style="font-size:18px;font-weight:800;">' + ref.cc_vol_pct.toFixed(1) + '%</div><div style="font-size:10px;color:#64748b;">' + layerLabel() + ' · ' + ref.cc_kpa + ' kPa</div></div>' +
          '<div style="border:1px solid #fde68a;border-radius:10px;padding:8px 10px;background:#fffbeb;min-width:120px;"><div style="font-size:11px;font-weight:700;color:#92400e;">' + t('Punto de marchitez', 'Wilting point') + '</div><div style="font-size:18px;font-weight:800;">' + ref.pmp_vol_pct.toFixed(1) + '%</div><div style="font-size:10px;color:#64748b;">' + layerLabel() + ' · 1500 kPa</div></div>' +
          '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;background:#fff;min-width:120px;"><div style="font-size:11px;font-weight:700;color:#0f172a;">' + t('Agua útil', 'Available water') + '</div><div style="font-size:18px;font-weight:800;">' + ref.au_vol_pct.toFixed(1) + '%</div><div style="font-size:10px;color:#64748b;">' + t('Capacidad de campo − marchitez', 'Field capacity − wilting point') + '</div></div>' +
          '<div style="border:1px solid #86efac;border-radius:10px;padding:8px 10px;background:#dcfce7;min-width:140px;"><div style="font-size:11px;font-weight:700;color:#14532d;">' + t('Zona objetivo', 'Target zone') + '</div><div style="font-size:18px;font-weight:800;">' + ref.target_low_pct.toFixed(1) + '–' + ref.target_high_pct.toFixed(1) + '%</div><div style="font-size:10px;color:#64748b;">' + t('40–60% del agua útil', '40–60% of available water') + '</div></div>' +
        '</div>' +
        '<p style="margin:8px 0 0;font-size:12px;color:#334155;">' +
          t('La línea de ' + compareLabel() + ' está ahora en ', 'The ' + compareLabel() + ' line is now at ') + (deep == null ? '—' : deep.toFixed(1) + '%') +
          (deep == null ? '' : ', ' + moisturePlace(deep, ref)) +
          t(' respecto al estrato ' + layerLabel() + '.', ' relative to the ' + layerLabel() + ' layer.') +
        '</p>';
    } else {
      refBlock = '<p style="margin:8px 0 0;font-size:12px;color:#475569;">' +
        t('Trae de Radar Edáfico la capacidad de campo y el punto de marchitez de este predio, estrato ' + layerLabel() + '.',
          'Bring field capacity and wilting point for this field from Soil Radar, ' + layerLabel() + ' layer.') +
        '</p>';
    }
    return '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">' +
        '<h3 style="margin:0;font-size:14px;color:#0f172a;">' + t('Resumen', 'Summary') + '</h3>' +
        '<button type="button" id="soilMoistureBringEdafico" class="btn btn-secondary" style="font-size:12px;">' + t('Traer de Radar Edáfico', 'Bring from Soil Radar') + '</button>' +
      '</div>' +
      '<p style="margin:6px 0 8px;font-size:12px;color:#475569;">' + summaryWhen(view, t) + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + cards + '</div>' +
      refBlock;
  }

  function estimateNoteHtml(tr) {
    var say = typeof tr === 'function' ? tr : t;
    return '<div style="margin:10px 0;padding:10px 12px;border:1px solid #bfdbfe;border-radius:10px;background:#f8fbff;">' +
      '<div style="font-size:12px;font-weight:800;color:#1e3a8a;margin-bottom:4px;">' + say('Estimado satelital', 'Satellite estimate') + '</div>' +
      '<p style="margin:0;font-size:12px;line-height:1.45;color:#334155;">' +
      say('Estimado satelital de la humedad del suelo a escala de zona. Puede diferir de la medición en un punto y no sustituye la revisión en campo.',
        'Satellite estimate of soil moisture at zone scale. It can differ from a point measurement and does not replace a field check.') +
      '</p></div>';
  }

  function moistureScaleHtml(tr) {
    var say = typeof tr === 'function' ? tr : t;
    return '<div style="margin-top:8px;font-size:11px;color:#475569;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
      '<span style="font-weight:700;color:#1d4ed8;">' + say('Escala relativa de la pasada', 'Relative scale of the pass') + '</span>' +
      '<span>' + say('Menor humedad relativa', 'Lower relative moisture') + '</span>' +
      '<span style="width:160px;height:10px;border-radius:999px;border:1px solid rgba(15,23,42,0.12);background:linear-gradient(90deg,#d7eef8,#a9d7ef,#6bb8e0,#3b91c4,#1d6aa3,#123f73);display:inline-block;"></span>' +
      '<span>' + say('Mayor humedad relativa', 'Higher relative moisture') + '</span>' +
      '<span style="color:#64748b;">' + say('Humedad relativa de la superficie. El color compara zonas del mismo predio en esa pasada.', 'Relative surface moisture. Color compares zones of the same field on that pass.') + '</span>' +
      '</div>' +
      '<p style="margin:6px 0 0;font-size:11px;line-height:1.35;color:#64748b;">' +
      say('Si hay un reservorio descubierto y el agua está quieta, a veces se marca con menor humedad relativa.',
        'If an open reservoir has still water, it can sometimes show as lower relative moisture.') +
      '</p>' +
      '</div>';
  }

  function mapsHtml(view) {
    var passes = ((view && view.passes) || []).slice().sort(function (a, b) {
      return String(a.datetime || '').localeCompare(String(b.datetime || ''));
    });
    if (!passes.length) return '';
    var crop = soilMapCrop(view);
    return '<div style="display:flex;gap:12px;overflow-x:auto;padding:4px 0 8px;">' + passes.map(function (p) {
      var date = p.date || (p.datetime ? String(p.datetime).slice(0, 10) : '');
      var img = p.signed_url
        ? (crop
          ? '<div class="soil-moisture-map-frame" data-zoom-src="' + p.signed_url + '" data-zoom-title="' + t('Pasada ', 'Pass ') + date + '" data-zoom-sub="' + t('Humedad relativa de la superficie', 'Relative surface moisture') + '" style="height:320px;display:flex;align-items:center;justify-content:center;cursor:zoom-in;"><div style="position:relative;height:100%;max-width:100%;aspect-ratio:' + crop.aspect + ';overflow:hidden;border-radius:8px;background:#f8fafc;"><img class="soil-moisture-map" src="' + p.signed_url + '" alt="' + date + '" style="' + soilMapCropImgStyle(crop) + '"></div></div>'
          : '<img class="soil-moisture-map" src="' + p.signed_url + '" alt="' + date + '" data-zoom-title="' + t('Pasada ', 'Pass ') + date + '" data-zoom-sub="' + t('Humedad relativa de la superficie', 'Relative surface moisture') + '" style="width:100%;height:260px;object-fit:contain;background:#f8fafc;border-radius:8px;cursor:zoom-in;">')
        : '<div style="height:260px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;">' + t('Sin mapa', 'No map') + '</div>';
      return '<figure style="margin:0;min-width:240px;flex:1 1 240px;border:1px solid #e2e8f0;border-radius:10px;padding:10px;background:#fff;">' +
        img +
        '<figcaption style="margin-top:8px;font-size:13px;font-weight:700;color:#0f172a;">' + t('Pasada', 'Pass') + ' ' + date + '</figcaption>' +
        '</figure>';
    }).join('') + '</div>' + moistureScaleHtml();
  }

  function historyOptions(payload) {
    var sel = document.getElementById('soilMoistureHistory');
    var del = document.getElementById('soilMoistureDelete');
    if (!sel) return;
    var hist = (payload && payload.history) || [];
    if (!hist.length) {
      sel.innerHTML = '<option value="">' + t('Sin descargas', 'No downloads') + '</option>';
      sel.disabled = true;
      if (del) del.hidden = true;
      return;
    }
    var current = payload.view && payload.view.id;
    sel.disabled = false;
    sel.innerHTML = hist.map(function (h, idx) {
      var label = (h.window_start || '') + ' → ' + (h.window_end || '') + (idx === 0 ? t(' · más reciente', ' · latest') : '');
      return '<option value="' + h.id + '"' + (String(h.id) === String(current) ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
    if (del) del.hidden = false;
  }

  function setStatus(msg, isErr) {
    var el = document.getElementById('soilMoistureStatus');
    if (!el) return;
    el.textContent = localizeStatus(msg || '');
    el.style.color = isErr ? '#b91c1c' : '#166534';
  }

  function radarCreditBalance(c) {
    if (!c) return null;
    var used = Number(c.used);
    var base = Number(c.base);
    var bonus = Number(c.bonus);
    var bonusN = Number.isFinite(bonus) ? Math.max(0, Math.floor(bonus)) : 0;
    var available;
    if (Number.isFinite(base) || Number.isFinite(bonus)) {
      available = Math.max(0, (Number.isFinite(base) ? base : 20) - (Number.isFinite(used) ? used : 0)) + bonusN;
    } else if (c.available != null && Number.isFinite(Number(c.available))) {
      available = Math.max(0, Math.floor(Number(c.available)));
    } else {
      return null;
    }
    return { available: available, bonus: bonusN, used: Number.isFinite(used) ? used : 0, base: Number.isFinite(base) ? base : 20 };
  }

  function radarCreditLabel(c) {
    var bal = radarCreditBalance(c);
    if (!bal) return '—';
    if (bal.bonus > 0) {
      return t(bal.available + ' disponibles (bonus ' + bal.bonus + ')', bal.available + ' available (bonus ' + bal.bonus + ')');
    }
    return t(bal.available + ' disponibles', bal.available + ' available');
  }

  function syncSharedRadarCredits(c) {
    var bal = radarCreditBalance(c);
    if (!bal) return;
    var st = w.__nutriplantRadarNdviStatus;
    if (st && st.credits) {
      st.credits.used = bal.used;
      st.credits.base = bal.base;
      st.credits.bonus = bal.bonus;
      st.credits.available = bal.available;
      if (c && c.limit != null) st.credits.limit = c.limit;
    }
    if (typeof w.np_setRadarCreditsBadge === 'function') {
      w.np_setRadarCreditsBadge({ value: radarCreditLabel(c) });
    }
    if (typeof w.updateLecturaCreditsHint === 'function') w.updateLecturaCreditsHint();
  }

  function render(payload) {
    state = payload || {};
    historyOptions(state);
    var credits = document.getElementById('soilMoistureCredits');
    if (credits && state.credits) {
      credits.textContent = radarCreditLabel(state.credits);
      syncSharedRadarCredits(state.credits);
    }
    var view = state.view;
    var ref = activeReference(state);
    if (view) view.field_reference = ref;
    var chartWrap = document.getElementById('soilMoistureChartWrap');
    var mapsWrap = document.getElementById('soilMoistureMaps');
    var summaryWrap = document.getElementById('soilMoistureSummary');
    var legend = document.getElementById('soilMoistureLegend');
    var bandNote = document.getElementById('soilMoistureBandNoteWrap');
    if (state.pending) {
      setStatus(state.pending.status_message || t('Generando humedad en suelo…', 'Generating soil moisture…'));
      schedulePoll();
    } else if (state.latest_error && !view) {
      setStatus(state.latest_error, true);
    } else if (view) {
      setStatus(t('Ventana ', 'Window ') + (view.window_start || '') + ' → ' + (view.window_end || ''));
    } else {
      setStatus(t('Genera la humedad del último mes para este predio.', 'Generate last month’s soil moisture for this field.'));
    }
    if (chartWrap) chartWrap.style.display = view && view.hourly ? 'block' : 'none';
    if (legend) legend.innerHTML = legendHtml(ref);
    if (bandNote) bandNote.innerHTML = bandNoteHtml(ref);
    if (summaryWrap) {
      summaryWrap.style.display = view && view.hourly ? 'block' : 'none';
      summaryWrap.innerHTML = view && view.hourly ? summaryHtml(view, ref) : '';
      var bring = document.getElementById('soilMoistureBringEdafico');
      if (bring) bring.addEventListener('click', bringFromEdafico);
    }
    if (mapsWrap) {
      mapsWrap.innerHTML = view ? mapsHtml(view) : '';
      var crop = soilMapCrop(view);
      var mapTargets = mapsWrap.querySelectorAll('.soil-moisture-map-frame');
      if (!mapTargets.length) mapTargets = mapsWrap.querySelectorAll('img.soil-moisture-map');
      mapTargets.forEach(function (el) {
        el.addEventListener('click', function () {
          var img = el.tagName === 'IMG' ? el : el.querySelector('img');
          var src = el.getAttribute('data-zoom-src') || (img && img.src) || '';
          openSoilMoistureLightbox(src, el.getAttribute('data-zoom-title') || '', el.getAttribute('data-zoom-sub') || '', crop);
        });
      });
    }
    if (view && view.hourly) paintChart(view);
    else destroyChart();
    if (payload && Array.isArray(payload.download_summaries)) {
      w.__npSoilMoistureDownloadSummaries = payload.download_summaries;
    }
    if (payload && Array.isArray(payload.map_passes)) {
      applyMapPasses(payload.map_passes, projectId());
    } else if (payload && payload.view) {
      applyMapPasses(passesFromView(payload.view), projectId());
    }
    if (typeof w.np_renderRadarCropSummary === 'function') w.np_renderRadarCropSummary();
  }

  function schedulePoll() {
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = setTimeout(function () { refresh(); }, 4000);
  }

  function bringFromEdafico() {
    var local = fieldReferenceFromEdafico(localEdaficoCache());
    if (local.available) {
      state.field_reference = local;
      render(state);
      setStatus(t('Capacidad de campo y marchitez tomadas de Radar Edáfico, estrato ' + layerLabel() + '.', 'Field capacity and wilting point taken from Soil Radar, ' + layerLabel() + ' layer.'));
      return;
    }
    setStatus(t('Buscando Radar Edáfico de este predio…', 'Looking up Soil Radar for this field…'));
    var base = typeof w.getNutriPlantApiBase === 'function' ? w.getNutriPlantApiBase() : '';
    token().then(function (tok) {
      if (!tok) throw new Error(t('Inicia sesión para traer Radar Edáfico.', 'Sign in to bring Soil Radar.'));
      return fetch(String(base || '').replace(/\/$/, '') + '/api/radar-edafico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ action: 'status', project_id: projectId() })
      }).then(function (res) { return res.json().catch(function () { return {}; }); });
    }).then(function (j) {
      var ref = fieldReferenceFromEdafico(j && j.cache);
      if (ref.available) {
        state.field_reference = ref;
        if (w.currentProject) w.currentProject.radarEdafico = j.cache;
        render(state);
        setStatus(t('Capacidad de campo y marchitez tomadas de Radar Edáfico, estrato ' + layerLabel() + '.', 'Field capacity and wilting point taken from Soil Radar, ' + layerLabel() + ' layer.'));
        return;
      }
      setStatus(t('Este predio todavía no tiene Radar Edáfico. Genéralo en esa pestaña y vuelve a traerlo.', 'This field has no Soil Radar yet. Generate it in that tab, then bring it again.'), true);
      if (typeof w.applyRadarInternalTab === 'function') w.applyRadarInternalTab('edafico');
    }).catch(function (e) {
      setStatus(e.message || String(e), true);
    });
  }

  function refresh(requestId) {
    var pid = projectId();
    if (!pid) {
      setStatus(t('Abre un proyecto con predio guardado.', 'Open a project with a saved field.'), true);
      return Promise.resolve();
    }
    return post({ action: 'status', project_id: pid, request_id: requestId || '', today: todayLocalIso() })
      .then(render)
      .catch(function (e) { setStatus(e.message || String(e), true); });
  }

  function generate() {
    var pid = projectId();
    if (!pid) {
      setStatus(t('Abre un proyecto con predio guardado.', 'Open a project with a saved field.'), true);
      return;
    }
    setStatus(t('Generando humedad en suelo…', 'Generating soil moisture…'));
    post({ action: 'generate', project_id: pid, today: todayLocalIso() })
      .then(function (j) {
        render(j);
        if (j && j.pending) schedulePoll();
      })
      .catch(function (e) { setStatus(e.message || String(e), true); });
  }

  function bind() {
    var root = document.getElementById('soilMoistureRoot');
    if (!root || root.getAttribute('data-bound') === '1') return;
    root.setAttribute('data-bound', '1');
    var btn = document.getElementById('soilMoistureGenerate');
    if (btn) btn.addEventListener('click', generate);
    var sel = document.getElementById('soilMoistureHistory');
    if (sel) sel.addEventListener('change', function () { refresh(sel.value); });
    var del = document.getElementById('soilMoistureDelete');
    if (del) del.addEventListener('click', function () {
      var id = sel && sel.value;
      if (!id) return;
      if (!w.confirm(t('¿Borrar esta descarga de humedad en suelo?', 'Delete this soil moisture download?'))) return;
      post({ action: 'delete', project_id: projectId(), request_id: id, today: todayLocalIso() })
        .then(render)
        .catch(function (e) { setStatus(e.message || String(e), true); });
    });
  }

  w.createSoilMoistureHTML = function () {
    return (
      '<div id="soilMoistureRoot" class="card" style="padding:14px;">' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">' +
          '<div style="font-weight:800;color:#14532d;font-size:16px;">' + t('Humedad en suelo', 'Soil moisture') + '</div>' +
          '<div style="font-size:12px;font-weight:700;color:#14532d;">' + t('Créditos Radar:', 'Radar credits:') + ' <span id="soilMoistureCredits">—</span></div>' +
        '</div>' +
        '<p style="margin:8px 0;font-size:12.5px;color:#334155;line-height:1.45;">' +
          t('Sentinel-1 suele volver sobre el mismo predio cada 6 o 12 días, según la región. Por eso un mes trae pocas imágenes. Entre pasadas, la gráfica muestra la humedad del modelo hora por hora.',
            'Sentinel-1 usually revisits the same field every 6 or 12 days, depending on the region. A month therefore brings few images. Between passes, the chart shows model moisture hour by hour.') +
        '</p>' +
        estimateNoteHtml() +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 10px;">' +
          '<button type="button" id="soilMoistureGenerate" class="btn btn-primary" style="font-size:13px;">' + t('Generar humedad en suelo', 'Generate soil moisture') + '</button>' +
          '<label style="font-size:12px;font-weight:700;color:#14532d;">' + t('Descargas guardadas', 'Saved downloads') +
            ' <select id="soilMoistureHistory" style="margin-left:6px;border:1px solid #86efac;border-radius:8px;padding:5px 8px;"></select></label>' +
          '<button type="button" id="soilMoistureDelete" class="btn btn-secondary" hidden style="font-size:12px;">' + t('Borrar', 'Delete') + '</button>' +
        '</div>' +
        '<div id="soilMoistureStatus" style="font-size:12px;font-weight:700;margin-bottom:8px;"></div>' +
        '<section id="soilMoistureChartWrap" style="display:none;margin-top:8px;">' +
          '<h3 style="margin:0 0 4px;font-size:14px;color:#0f172a;">' + t('Humedad a diferentes profundidades', 'Moisture at different depths') + '</h3>' +
          '<p style="margin:0 0 6px;font-size:12px;color:#475569;">' + t('Referencia de la región, en el centro del predio. Humedad volumétrica.', 'Regional reference, at the field center. Volumetric moisture.') + '</p>' +
          '<div id="soilMoistureLegend" style="margin-bottom:6px;">' + legendHtml() + '</div>' +
          '<div style="display:flex;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;">' +
            '<canvas id="soilMoistureYAxis" width="62" height="280" style="flex:0 0 62px;width:62px;height:280px;display:block;background:#fff;border-right:1px solid #e2e8f0;"></canvas>' +
            '<div id="soilMoistureChartScroll" style="overflow-x:auto;overflow-y:hidden;flex:1 1 auto;min-width:0;">' +
              '<canvas id="soilMoistureChart" height="280"></canvas>' +
            '</div>' +
          '</div>' +
          '<div style="font-size:11px;color:#64748b;margin-top:4px;">' + t('Desplaza la gráfica hacia el lado. La hora antigua queda a la izquierda. Las marcas grises son 00:00, 06:00, 12:00 y 18:00. Las marcas verdes son pasadas Sentinel-1.', 'Scroll the chart sideways. Older hours are on the left. Gray marks are 00:00, 06:00, 12:00 and 18:00. Green marks are Sentinel-1 passes.') + '</div>' +
          '<div id="soilMoistureBandNoteWrap"></div>' +
        '</section>' +
        '<section id="soilMoistureSummary" style="display:none;margin-top:14px;border:1px solid #d1fae5;border-radius:10px;padding:10px;background:#f8fffb;"></section>' +
        '<section style="margin-top:14px;">' +
          '<h3 style="margin:0 0 6px;font-size:14px;color:#0f172a;">' + t('Lectura satelital de cada pasada', 'Satellite reading of each pass') + '</h3>' +
          '<div id="soilMoistureMaps"></div>' +
        '</section>' +
      '</div>'
    );
  };

  var mapPasses = [];
  var mapProjectId = '';
  var mapLayerPromise = null;
  var selectedPassKey = '';

  function passesFromView(view) {
    if (!view || !view.bounds || !Array.isArray(view.passes)) return [];
    return view.passes.filter(function (p) { return p && p.signed_url; }).map(function (p, idx) {
      return {
        key: String(view.id || '') + '|' + String(p.datetime || idx),
        request_id: view.id,
        created_at: view.created_at || null,
        window_start: view.window_start || null,
        window_end: view.window_end || null,
        datetime: p.datetime || null,
        date: p.date || (p.datetime ? String(p.datetime).slice(0, 10) : ''),
        signed_url: p.signed_url,
        polygon: view.polygon || null,
        bounds: view.bounds
      };
    }).sort(function (a, b) {
      return String(b.datetime || '').localeCompare(String(a.datetime || ''));
    });
  }

  function syncSoilOption(has) {
    var sel = document.getElementById('radarIndexSelect');
    if (!sel) return;
    var opt = sel.querySelector('option[value="soil"]');
    if (!has) {
      if (opt) opt.remove();
      return;
    }
    if (opt) {
      opt.textContent = t('🔵 Humedad en suelo', '🔵 Soil moisture');
      return;
    }
    opt = document.createElement('option');
    opt.value = 'soil';
    opt.setAttribute('data-i18n', 'radar.option_soil');
    opt.textContent = t('🔵 Humedad en suelo', '🔵 Soil moisture');
    var sat = sel.querySelector('optgroup');
    if (sat) sat.appendChild(opt);
    else sel.appendChild(opt);
  }

  function applyMapPasses(passes, pid) {
    mapPasses = Array.isArray(passes) ? passes.slice() : [];
    mapProjectId = pid ? String(pid) : '';
    var layer = document.getElementById('radarIndexSelect');
    var has = mapPasses.length > 0;
    syncSoilOption(has);
    var still = mapPasses.some(function (p) { return String(p.key) === String(selectedPassKey); });
    if (!still) selectedPassKey = mapPasses[0] ? String(mapPasses[0].key) : '';
    var soilSelected = layer && String(layer.value || '') === 'soil';
    if (!has && soilSelected && layer) {
      layer.value = 'ndvi';
      if (w.__nutriplantRadarOverlaySource === 'soil' && typeof w.hideRadarNdviOverlay === 'function') {
        w.hideRadarNdviOverlay();
      }
    }
    if (typeof w.np_updateRadarSnapshotSelectForIndex === 'function') {
      w.np_updateRadarSnapshotSelectForIndex();
    }
  }

  function refreshMapLayer() {
    var pid = projectId();
    if (!pid) {
      w.__npSoilMoistureDownloadSummaries = [];
      applyMapPasses([], '');
      if (typeof w.np_renderRadarCropSummary === 'function') w.np_renderRadarCropSummary();
      return Promise.resolve();
    }
    if (!document.getElementById('radarIndexSelect')) return Promise.resolve();
    mapLayerPromise = post({ action: 'status', project_id: pid, today: todayLocalIso() })
      .then(function (j) {
        if (String(projectId()) !== String(pid)) return false;
        var passes = j && Array.isArray(j.map_passes) ? j.map_passes : passesFromView(j && j.view);
        if (j && Array.isArray(j.download_summaries)) w.__npSoilMoistureDownloadSummaries = j.download_summaries;
        applyMapPasses(passes, pid);
        if (typeof w.np_renderRadarCropSummary === 'function') w.np_renderRadarCropSummary();
        return true;
      })
      .catch(function () {
        return false;
      });
    return mapLayerPromise;
  }

  w.np_refreshSoilMoistureMapLayer = refreshMapLayer;
  w.np_ensureSoilMoistureMapLayer = function () {
    if (mapPasses.length && String(mapProjectId) === String(projectId())) return Promise.resolve();
    return refreshMapLayer();
  };
  w.np_getSoilMoistureMapPasses = function () {
    return mapPasses.slice();
  };
  w.np_getSelectedSoilMoisturePass = function () {
    var found = mapPasses.filter(function (p) { return String(p.key) === String(selectedPassKey); })[0];
    return found || mapPasses[0] || null;
  };
  w.np_selectSoilMoisturePass = function (key) {
    if (!key) return;
    var ok = mapPasses.some(function (p) { return String(p.key) === String(key); });
    if (ok) selectedPassKey = String(key);
  };

  var watchedProjectId = '';
  function bootMapLayer() {
    var pid = projectId();
    if (document.getElementById('radarIndexSelect') && pid && pid !== watchedProjectId) {
      w.__npSoilMoistureDownloadSummaries = [];
      applyMapPasses([], pid);
      refreshMapLayer().then(function (ok) {
        if (ok && String(projectId()) === String(pid)) watchedProjectId = pid;
      });
    }
    setTimeout(bootMapLayer, 1200);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bootMapLayer(); });
  } else {
    bootMapLayer();
  }

  w.initSoilMoistureTab = function () {
    bind();
    refresh();
  };

  w.buildSoilMoistureChartDataUrlForReport = function (view, opts) {
    return new Promise(function (resolve) {
      if (!view || !view.hourly || !view.hourly.time || !view.hourly.time.length) {
        resolve(null);
        return;
      }
      ensureChartJs(function () {
        var prevLang = displayLang;
        var prevUnits = displayUnits;
        if (opts && (opts.language === 'en' || opts.language === 'es')) displayLang = opts.language;
        if (opts && (opts.unit_system === 'us_customary' || opts.unit_system === 'metric')) displayUnits = opts.unit_system;
        var canvas = document.createElement('canvas');
        canvas.width = 1100;
        canvas.height = 360;
        var c = new w.Chart(canvas.getContext('2d'), chartConfig(view, true));
        setTimeout(function () {
          var url = null;
          try { url = canvas.toDataURL('image/png'); } catch (e) {}
          try { c.destroy(); } catch (e2) {}
          displayLang = prevLang;
          displayUnits = prevUnits;
          resolve(url);
        }, 40);
      });
    });
  };

  w.soilMoistureFieldReferenceFromEdafico = fieldReferenceFromEdafico;
  w.soilMoistureFormatDepth = depthRange;
  w.soilMoistureLayerLabel = layerLabel;
  w.soilMoistureDepthLabels = function () {
    return DEPTHS.map(function (d) { return { key: d.key, label: depthLabel(d) }; });
  };
  w.soilMoistureSummaryHTML = function (view, ref) { return summaryHtml(view, ref); };
  w.soilMoistureScaleHTML = moistureScaleHtml;
  w.soilMoistureEstimateHTML = estimateNoteHtml;
  w.paintSoilMoistureCanvas = function (canvas, view) {
    if (!canvas || !view || !view.hourly || !w.Chart) return null;
    return new w.Chart(canvas.getContext('2d'), chartConfig(view, true));
  };

  w.renderSoilMoistureReportHTML = function (view, chartDataUrl, rt, opts) {
    if (!view || !view.hourly) return '';
    return withDisplay(opts, function () {
    var tr = typeof rt === 'function' ? rt : function (es, en) { return currentLang() === 'en' ? en : es; };
    var ref = withTargetZone(view.field_reference && view.field_reference.available ? view.field_reference : fieldReferenceFromEdafico(localEdaficoCache()));
    var summary = DEPTHS.map(function (d) {
      var v = latestPct(view, d.key);
      return '<span style="display:inline-block;margin:0 10px 4px 0;font-size:11px;"><strong>' + depthLabel(d) + '</strong> ' + (v == null ? '—' : v.toFixed(1) + '%') + '</span>';
    }).join('');
    var refLine = '';
    if (ref && ref.available) {
      var deep = latestPct(view, 'sm_9_27');
      refLine = '<p class="report-note-inline">' + tr('Resumen. Capacidad de campo ', 'Summary. Field capacity ') + ref.cc_vol_pct.toFixed(1) + '% · ' +
        tr('punto de marchitez ', 'wilting point ') + ref.pmp_vol_pct.toFixed(1) + '% · ' +
        tr('agua útil ', 'available water ') + ref.au_vol_pct.toFixed(1) + '% · ' +
        tr('zona objetivo ', 'target zone ') + ref.target_low_pct.toFixed(1) + '–' + ref.target_high_pct.toFixed(1) + '% · ' + tr('estrato ', 'layer ') + layerLabel() + '. ' +
        tr('La franja tenue es el agua útil y la verde más oscura es el 40–60% de esa agua útil. Se leen con la línea de ' + compareLabel(), 'The light band is available water and the darker green band is 40–60% of that available water. Read them against the ' + compareLabel() + ' line') +
        (deep == null ? '.' : ': ' + deep.toFixed(1) + '%.') + '</p>';
    }
    var reportCrop = soilMapCrop(view);
    var maps = ((view.passes) || []).slice().sort(function (a, b) {
      return String(a.datetime || '').localeCompare(String(b.datetime || ''));
    }).map(function (p) {
      var src = p.reportDataUrl || p.signed_url || '';
      if (!src) return '';
      var date = p.date || String(p.datetime || '').slice(0, 10);
      var mapImg = reportCrop
        ? '<div style="position:relative;height:220px;max-width:100%;aspect-ratio:' + reportCrop.aspect + ';margin:0 auto;overflow:hidden;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;"><img src="' + src + '" alt="' + date + '" style="' + soilMapCropImgStyle(reportCrop) + '"></div>'
        : '<img src="' + src + '" alt="' + date + '" style="width:100%;height:170px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;">';
      return '<figure style="margin:0;flex:1 1 180px;max-width:280px;">' +
        mapImg +
        '<figcaption style="font-size:10px;font-weight:700;margin-top:3px;">' + tr('Pasada ', 'Pass ') + date + '</figcaption></figure>';
    }).join('');
    return '<div class="report-block" style="margin-top:12px;border-color:#99f6e4;background:#f0fdfa;">' +
      '<div class="report-block-title">' + tr('Humedad en suelo', 'Soil moisture') + '</div>' +
      '<p class="report-note-inline">' + tr('Humedad a diferentes profundidades. Referencia de la región, centro del predio. Humedad volumétrica.', 'Moisture at different depths. Regional reference, field center. Volumetric moisture.') + '</p>' +
      (chartDataUrl ? '<img src="' + chartDataUrl + '" alt="" style="width:100%;max-height:320px;object-fit:contain;background:#fff;border:1px solid #e2e8f0;border-radius:8px;">' : '') +
      '<p class="report-note-inline" style="margin-top:8px;">' + tr('Resumen. ', 'Summary. ') + summaryWhen(view, tr) + ' ' + summary + '</p>' +
      refLine +
      '<p class="report-note-inline" style="margin-top:8px;">' + tr('Lectura satelital de cada pasada. Humedad relativa de la superficie.', 'Satellite reading of each pass. Relative surface moisture.') + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + maps + '</div>' +
      moistureScaleHtml(tr) +
      estimateNoteHtml(tr) +
      '<p class="report-note-inline" style="margin-top:6px;">' + tr('Ventana ', 'Window ') + (view.window_start || '') + ' → ' + (view.window_end || '') + '</p>' +
    '</div>';
    });
  };

  w.NpSoilMoistureDepths = DEPTHS;
})(window);
