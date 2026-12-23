'use strict';

/**
 * Serie VPD por Rango. Misma descarga, agregación y cuadro que Clima.
 */

const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');

const FORECAST_PAST_DAYS = 92;
const FORECAST_AHEAD_DAYS = 7;
const HOURLY_HISTORY_DAYS = 15;
const CRITICAL_DISPLAY_DAYS = 30;

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function addDaysIso(isoDate, days) {
  const d = new Date(String(isoDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function addYearsIso(isoDate, years) {
  const d = new Date(String(isoDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCFullYear(d.getUTCFullYear() + Number(years || 0));
  return d.toISOString().slice(0, 10);
}

function compareIso(a, b) {
  return String(a || '').localeCompare(String(b || ''));
}

function isoDate(value) {
  const s = String(value || '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function normalizeGranularity(value) {
  const s = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!s) return '';
  if (s === 'hourly' || s === 'hora' || s === 'horaria' || s === 'horario') return 'hourly';
  if (s === 'daily' || s === 'diario' || s === 'dia' || s === 'day') return 'daily';
  if (s === 'weekly' || s === 'semanal' || s === 'semana' || s === 'week') return 'weekly';
  if (s === 'monthly' || s === 'mensual' || s === 'mes' || s === 'month') return 'monthly';
  if (s === 'yearly' || s === 'anual' || s === 'ano' || s === 'un ano' || s === 'year') return 'yearly';
  return '';
}

function aggregateGranularity(granularity) {
  if (granularity === 'yearly') return 'monthly';
  if (granularity === 'hourly') return 'daily';
  return granularity || 'daily';
}

function granularityLabel(granularity) {
  if (granularity === 'hourly') return 'Horario';
  if (granularity === 'weekly') return 'Semanal';
  if (granularity === 'monthly') return 'Mensual';
  if (granularity === 'yearly') return 'Un año (mensual)';
  return 'Diario';
}

function isoWeekKey(isoDate) {
  const d = new Date(String(isoDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  const dayNum = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4, 12));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week = 1 + Math.round((d - firstThursday) / 604800000);
  return d.getUTCFullYear() + '-W' + String(week).padStart(2, '0');
}

function stampLabel(ts) {
  if (!ts) return '—';
  return String(ts).replace('T', ' ').slice(0, 16);
}

function stressLabel(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return 'N/D';
  if (n <= 10) return 'Bajo';
  if (n <= 30) return 'Moderado';
  if (n <= 60) return 'Alto';
  if (n <= 80) return 'Muy alto';
  return 'Extremo';
}

function limitsNote(granularity) {
  if (granularity === 'hourly') {
    return 'Vista Hora: el pronóstico confiable llega unos 7 días hacia adelante y el histórico reciente está pensado unos 15 días hacia atrás.';
  }
  if (granularity === 'yearly') {
    return 'Vista Un año: si no se dan fechas, el rango es hoy menos 1 año hasta hoy, con un resumen mensual.';
  }
  return 'El pronóstico confiable llega unos 7 días hacia adelante. Hacia atrás, Diario, Semanal, Mensual y Un año permiten un histórico más largo.';
}

async function fetchOpenMeteoHourly(lat, lng, startDate, endDate, sourceType) {
  const base =
    sourceType === 'archive'
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : 'https://api.open-meteo.com/v1/forecast';
  const url =
    base +
    '?latitude=' +
    encodeURIComponent(lat) +
    '&longitude=' +
    encodeURIComponent(lng) +
    '&start_date=' +
    encodeURIComponent(startDate) +
    '&end_date=' +
    encodeURIComponent(endDate) +
    '&hourly=temperature_2m,relative_humidity_2m,shortwave_radiation,uv_index' +
    '&timezone=auto';
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(function () {
        try {
          controller.abort();
        } catch (e) {}
      }, 12000)
    : null;
  let res;
  try {
    res = await fetch(url, controller ? { signal: controller.signal } : undefined);
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado consultando clima (' + sourceType + ')');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (!res.ok) throw new Error('Clima ' + sourceType + ' HTTP ' + res.status);
  const data = await res.json();
  if (data && data.error) throw new Error(data.reason ? String(data.reason) : 'Clima rechazó la consulta');
  const hourly = data && data.hourly ? data.hourly : null;
  if (!hourly || !Array.isArray(hourly.time)) return [];
  const out = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const t = Number(hourly.temperature_2m && hourly.temperature_2m[i]);
    const h = Number(hourly.relative_humidity_2m && hourly.relative_humidity_2m[i]);
    if (!Number.isFinite(t) || !Number.isFinite(h)) continue;
    const radRaw = Number(hourly.shortwave_radiation && hourly.shortwave_radiation[i]);
    const uvRaw = Number(hourly.uv_index && hourly.uv_index[i]);
    const hasSolar = Number.isFinite(radRaw) && radRaw >= 0;
    let uvEffective = Number.isFinite(uvRaw) ? uvRaw : null;
    if ((!Number.isFinite(uvEffective) || uvEffective <= 0) && Number.isFinite(radRaw) && radRaw > 0) {
      uvEffective = radRaw / 100;
    }
    const leafTemp = hasSolar ? climate.leafTempFromRadiation(t, radRaw) : null;
    const calc = hasSolar ? climate.vpdAdvanced(t, h, leafTemp) : climate.vpdSimple(t, h);
    const at = String(hourly.time[i] || '');
    out.push({
      at: at,
      date: at.slice(0, 10),
      temperature: Number(t.toFixed(2)),
      humidity: Number(h.toFixed(2)),
      shortwaveRadiationWm2: hasSolar ? Number(radRaw.toFixed(1)) : null,
      uvIndex: Number.isFinite(uvEffective) ? Number(uvEffective.toFixed(1)) : null,
      leafTemperature: hasSolar ? leafTemp : null,
      vpdMethod: hasSolar ? 'solar' : 'simple',
      vpd: calc.vpd,
      hd: calc.hd
    });
  }
  return out;
}

async function fetchHourlyChunked(lat, lng, startDate, endDate, sourceType) {
  const chunks = [];
  let cursor = startDate;
  while (compareIso(cursor, endDate) <= 0) {
    let chunkEnd = addDaysIso(cursor, 89);
    if (compareIso(chunkEnd, endDate) > 0) chunkEnd = endDate;
    chunks.push({ start: cursor, end: chunkEnd });
    cursor = addDaysIso(chunkEnd, 1);
  }
  const parts = await Promise.all(
    chunks.map(function (chunk) {
      return fetchOpenMeteoHourly(lat, lng, chunk.start, chunk.end, sourceType);
    })
  );
  return parts.reduce(function (all, rows) {
    return all.concat(rows);
  }, []);
}

async function fetchRangeHourlyRows(lat, lng, startDate, endDate) {
  const today = todayIso();
  const forecastFloor = addDaysIso(today, -FORECAST_PAST_DAYS);
  let hourlyRows = [];

  if (compareIso(startDate, today) <= 0) {
    const pastEnd = compareIso(endDate, today) <= 0 ? endDate : today;
    if (compareIso(startDate, forecastFloor) >= 0) {
      hourlyRows = hourlyRows.concat(await fetchOpenMeteoHourly(lat, lng, startDate, pastEnd, 'forecast'));
    } else {
      const archiveEnd =
        compareIso(pastEnd, addDaysIso(forecastFloor, -1)) <= 0 ? pastEnd : addDaysIso(forecastFloor, -1);
      if (compareIso(startDate, archiveEnd) <= 0) {
        try {
          hourlyRows = hourlyRows.concat(await fetchHourlyChunked(lat, lng, startDate, archiveEnd, 'archive'));
        } catch (archiveErr) {
          hourlyRows = hourlyRows;
        }
      }
      if (compareIso(forecastFloor, pastEnd) <= 0) {
        hourlyRows = hourlyRows.concat(await fetchOpenMeteoHourly(lat, lng, forecastFloor, pastEnd, 'forecast'));
      }
    }
  }

  if (compareIso(endDate, today) > 0) {
    const futureStart = compareIso(startDate, today) > 0 ? startDate : addDaysIso(today, 1);
    if (compareIso(futureStart, endDate) <= 0) {
      hourlyRows = hourlyRows.concat(await fetchOpenMeteoHourly(lat, lng, futureStart, endDate, 'forecast'));
    }
  }

  const seen = {};
  return hourlyRows
    .filter(function (row) {
      const key = row && row.at ? String(row.at) : '';
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    })
    .sort(function (a, b) {
      return String(a.at || '').localeCompare(String(b.at || ''));
    });
}

function aggregateStressRows(hourlyRows, granularity) {
  if (!Array.isArray(hourlyRows) || !hourlyRows.length) return [];
  const groups = new Map();
  hourlyRows.forEach(function (r) {
    let key = r.date;
    if (granularity === 'monthly') key = String(r.date || '').slice(0, 7);
    else if (granularity === 'weekly') key = isoWeekKey(r.date);
    if (!groups.has(key)) {
      groups.set(key, {
        key: key,
        start: r.date,
        end: r.date,
        maxVpd: -Infinity,
        maxAt: '',
        minVpd: Infinity,
        minAt: '',
        hoursHigh: 0,
        hoursLow: 0,
        hoursOptimal: 0,
        maxUv: null,
        total: 0
      });
    }
    const g = groups.get(key);
    const v = Number(r.vpd) || 0;
    g.total += 1;
    if (v > g.maxVpd) {
      g.maxVpd = v;
      g.maxAt = r.at;
    }
    if (v < g.minVpd) {
      g.minVpd = v;
      g.minAt = r.at;
    }
    if (v > 1.5) g.hoursHigh += 1;
    else if (v < 0.5) g.hoursLow += 1;
    else g.hoursOptimal += 1;
    const uv = Number(r.uvIndex);
    const radW = Number(r.shortwaveRadiationWm2);
    const daylight = Number.isFinite(radW) ? radW > 0 : null;
    const useUv =
      daylight === true
        ? Number.isFinite(uv) && uv >= 0
        : daylight === false
          ? false
          : Number.isFinite(uv) && uv > 0;
    if (useUv) g.maxUv = g.maxUv == null ? uv : Math.max(g.maxUv, uv);
    if (compareIso(r.date, g.start) < 0) g.start = r.date;
    if (compareIso(r.date, g.end) > 0) g.end = r.date;
  });
  return Array.from(groups.values())
    .sort(function (a, b) {
      return compareIso(a.start, b.start);
    })
    .map(function (g) {
      let period = g.start;
      if (granularity === 'weekly') period = g.key + ' (' + g.start + ' a ' + g.end + ')';
      if (granularity === 'monthly') period = g.key;
      const stressPct = g.total > 0 ? ((g.hoursHigh + g.hoursLow) * 100) / g.total : 0;
      return {
        period: period,
        date: g.start,
        maxVpd: Number(g.maxVpd.toFixed(2)),
        maxAt: stampLabel(g.maxAt),
        minVpd: Number(g.minVpd.toFixed(2)),
        minAt: stampLabel(g.minAt),
        hoursHigh: g.hoursHigh,
        hoursLow: g.hoursLow,
        hoursOptimal: g.hoursOptimal,
        maxUv: Number.isFinite(Number(g.maxUv)) ? Number(Number(g.maxUv).toFixed(1)) : null,
        stressPct: Number(stressPct.toFixed(1))
      };
    });
}

function extractCriticalEvents(hourlyRows, rangeStartDate, rangeEndDate) {
  if (!Array.isArray(hourlyRows)) return [];
  const windowStart = rangeStartDate ? String(rangeStartDate).slice(0, 10) : null;
  let windowEnd = windowStart ? addDaysIso(windowStart, CRITICAL_DISPLAY_DAYS - 1) : null;
  const rangeEnd = rangeEndDate ? String(rangeEndDate).slice(0, 10) : null;
  if (rangeEnd && windowEnd && compareIso(windowEnd, rangeEnd) > 0) windowEnd = rangeEnd;
  return hourlyRows
    .filter(function (r) {
      const v = Number(r && r.vpd);
      if (!Number.isFinite(v)) return false;
      const optimal = v >= 0.5 && v <= 1.5;
      if (!optimal) return true;
      if (!windowStart || !windowEnd) return true;
      const d = r.date ? String(r.date).slice(0, 10) : r.at ? String(r.at).slice(0, 10) : '';
      if (!d) return true;
      return compareIso(d, windowStart) >= 0 && compareIso(d, windowEnd) <= 0;
    })
    .map(function (r) {
      const v = Number(r.vpd);
      return {
        at: stampLabel(r.at),
        date: r.date,
        temperature: r.temperature,
        humidity: r.humidity,
        shortwaveRadiationWm2: Number.isFinite(Number(r.shortwaveRadiationWm2)) ? Number(r.shortwaveRadiationWm2) : null,
        uvIndex: Number.isFinite(Number(r.uvIndex)) ? Number(r.uvIndex) : null,
        vpd: r.vpd,
        type: v > 1.5 ? 'high' : v < 0.5 ? 'low' : 'optimal'
      };
    });
}

function buildHourlyCurveRows(hourlyRows) {
  if (!Array.isArray(hourlyRows)) return [];
  const dates = {};
  hourlyRows.forEach(function (r) {
    const d = (r && r.date) || (r && r.at ? String(r.at).slice(0, 10) : '');
    if (d) dates[d] = true;
  });
  const multiDay = Object.keys(dates).length > 1;
  return hourlyRows.map(function (r) {
    const v = Number(r && r.vpd);
    const at = String((r && r.at) || '');
    const date = r.date || (at ? at.slice(0, 10) : '');
    const time = at.length >= 16 ? at.slice(11, 16) : at;
    return {
      at: at,
      date: date,
      label: multiDay && date ? date.slice(5, 10) + ' ' + time : time,
      vpd: Number.isFinite(v) ? Number(v.toFixed(2)) : null,
      temperature: Number.isFinite(Number(r.temperature)) ? Number(r.temperature) : null,
      humidity: Number.isFinite(Number(r.humidity)) ? Number(r.humidity) : null,
      type: Number.isFinite(v) ? (v > 1.5 ? 'high' : v < 0.5 ? 'low' : 'optimal') : 'optimal'
    };
  });
}

function analyzeSolar(hourlyRows) {
  let total = 0;
  let solarHours = 0;
  let simpleHours = 0;
  let sumSolar = 0;
  let cntSolar = 0;
  (hourlyRows || []).forEach(function (r) {
    total += 1;
    if (r && r.vpdMethod === 'solar') {
      solarHours += 1;
      if (Number.isFinite(Number(r.shortwaveRadiationWm2))) {
        sumSolar += Number(r.shortwaveRadiationWm2);
        cntSolar += 1;
      }
    } else simpleHours += 1;
  });
  return {
    total: total,
    solarHours: solarHours,
    simpleHours: simpleHours,
    avgSolar: cntSolar > 0 ? Number((sumSolar / cntSolar).toFixed(1)) : null,
    vpdMode: solarHours > 0 ? 'mixed_solar' : 'simple',
    solarCoveragePct: total > 0 ? Number(((solarHours * 100) / total).toFixed(1)) : 0
  };
}

function displayWindow(startDate, endDate) {
  const windowStart = startDate;
  let windowEnd = addDaysIso(windowStart, CRITICAL_DISPLAY_DAYS - 1);
  if (endDate && compareIso(windowEnd, endDate) > 0) windowEnd = endDate;
  return { windowStart: windowStart, windowEnd: windowEnd };
}

function hoursInWindow(rows, windowStart, windowEnd) {
  return (rows || []).filter(function (r) {
    const d = r && (r.date || (r.at ? String(r.at).slice(0, 10) : ''));
    if (!d) return false;
    return compareIso(d, windowStart) >= 0 && compareIso(d, windowEnd) <= 0;
  });
}

function buildView(table, projectName) {
  const meta = (table && table.meta) || {};
  const summary = Array.isArray(table && table.summaryRows) ? table.summaryRows : [];
  const daily = Array.isArray(table && table.dailySummaryRows) ? table.dailySummaryRows : [];
  const critical = Array.isArray(table && table.criticalRows) ? table.criticalRows : [];
  const curve = Array.isArray(table && table.hourlyCurveRows) ? table.hourlyCurveRows : [];
  const win = displayWindow(meta.startDate, meta.endDate);
  const hourRows = hoursInWindow(critical, win.windowStart, win.windowEnd);
  const dailyWindow = daily.filter(function (r) {
    const d = String((r && (r.date || r.period)) || '').slice(0, 10);
    return d && compareIso(d, win.windowStart) >= 0 && compareIso(d, win.windowEnd) <= 0;
  });
  return {
    project_name: projectName || '',
    granularity: meta.granularity || 'daily',
    granularity_label: granularityLabel(meta.granularity),
    start_date: meta.startDate || null,
    end_date: meta.endDate || null,
    limits_note: limitsNote(meta.granularity),
    chart_note:
      meta.granularity === 'hourly'
        ? 'La gráfica es la curva de VPD hora a hora, con la banda óptima de 0.5 a 1.5 kPa.'
        : 'La gráfica de barras muestra el porcentaje de horas de cada zona VPD sobre las horas contadas de esa barra. Cada barra llega a 100%, así un periodo corto se compara con uno largo. La tabla sigue en horas. Un año resume por mes. PDF y admin usan la misma gráfica.',
    optimal_min: 0.5,
    optimal_max: 1.5,
    chart_kind:
      meta.granularity === 'hourly'
        ? 'hourly_curve'
        : meta.granularity === 'weekly' || meta.granularity === 'monthly' || meta.granularity === 'yearly'
          ? 'period_bars'
          : 'daily_hours',
    summary_rows: summary.map(function (r) {
      return Object.assign({}, r, { stress_label: stressLabel(r.stressPct) });
    }),
    daily_rows: dailyWindow,
    hour_rows: hourRows,
    hourly_curve: curve,
    hours_window: win,
    hours_listed: hourRows.length,
    critical_hours: hourRows.filter(function (r) {
      return r && (r.type === 'high' || r.type === 'low');
    }).length
  };
}

function ensureVpd(data) {
  const prev = data.vpdAnalysis && typeof data.vpdAnalysis === 'object' ? Object.assign({}, data.vpdAnalysis) : {};
  if (!prev.environmental || typeof prev.environmental !== 'object') prev.environmental = {};
  if (!prev.advanced || typeof prev.advanced !== 'object') prev.advanced = {};
  if (!Array.isArray(prev.history)) prev.history = [];
  if (!Array.isArray(prev.rangeTables)) prev.rangeTables = [];
  if (!prev.rangeState || typeof prev.rangeState !== 'object') {
    prev.rangeState = { granularity: 'daily', startDate: '', endDate: '' };
  }
  return prev;
}

function rangeWarnings(granularity, startDate, endDate) {
  const today = todayIso();
  const notes = [];
  const forecastMax = addDaysIso(today, FORECAST_AHEAD_DAYS);
  if (compareIso(endDate, forecastMax) > 0) {
    notes.push(
      'El pronóstico confiable llega hasta ' +
        forecastMax +
        '. Se descargó lo disponible; más allá de 7 días puede faltar dato o bajar la calidad.'
    );
  }
  if (granularity === 'hourly') {
    const historyMin = addDaysIso(today, -HOURLY_HISTORY_DAYS);
    if (compareIso(startDate, historyMin) < 0) {
      notes.push(
        'La vista Hora está pensada desde ' + historyMin + '. Más atrás puede venir incompleto.'
      );
    }
  }
  return notes;
}

async function downloadMyVpdRange(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const center = climate.projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de descargar la serie de VPD.' };

  const granularity = normalizeGranularity(params && (params.vista || params.granularity || params.view));
  if (!granularity) {
    return { ok: false, error: 'Di la vista: Hora, Diario, Semanal, Mensual o Un año.' };
  }
  let startDate = isoDate(params && (params.fecha_inicio || params.start_date));
  let endDate = isoDate(params && (params.fecha_fin || params.end_date));
  if (granularity === 'yearly' && !startDate && !endDate) {
    endDate = todayIso();
    startDate = addYearsIso(endDate, -1);
  }
  if (!startDate || !endDate) {
    return { ok: false, error: 'Di la fecha de inicio y la fecha de fin.' };
  }
  if (compareIso(startDate, endDate) > 0) {
    return { ok: false, error: 'La fecha de inicio debe ser menor o igual a la fecha de fin.' };
  }
  const confirmed = params && (params.confirmar_pronostico === true || params.confirmar_pronostico === 'true');
  const pending = rangeWarnings(granularity, startDate, endDate);
  if (pending.length && !confirmed) {
    return {
      ok: false,
      needs_confirm: true,
      error: pending.join(' ') + ' Si el usuario pide seguir, vuelve a llamar con confirmar_pronostico en verdadero.'
    };
  }

  let hourlyRows;
  try {
    hourlyRows = await fetchRangeHourlyRows(center.lat, center.lng, startDate, endDate);
  } catch (e) {
    return { ok: false, error: 'No se pudo descargar la serie VPD: ' + (e && e.message ? e.message : String(e)) };
  }
  if (!hourlyRows.length) return { ok: false, error: 'La fuente no trajo horas para ese rango.' };

  const summaryRows = aggregateStressRows(hourlyRows, aggregateGranularity(granularity));
  const dailySummaryRows = aggregateStressRows(hourlyRows, 'daily');
  const criticalRows = extractCriticalEvents(hourlyRows, startDate, endDate);
  const hourlyCurveRows = granularity === 'hourly' ? buildHourlyCurveRows(hourlyRows) : [];
  const solarMeta = analyzeSolar(hourlyRows);
  const table = {
    meta: {
      granularity: granularity,
      startDate: startDate,
      endDate: endDate,
      generatedAt: new Date().toISOString(),
      location: { lat: center.lat, lng: center.lng },
      sampleHours: solarMeta.total,
      vpdMode: solarMeta.vpdMode,
      solarHours: solarMeta.solarHours,
      simpleHours: solarMeta.simpleHours,
      solarCoveragePct: solarMeta.solarCoveragePct,
      avgSolarWm2: solarMeta.avgSolar
    },
    summaryRows: summaryRows,
    dailySummaryRows: dailySummaryRows,
    criticalRows: criticalRows,
    hourlyCurveRows: hourlyCurveRows,
    sampleHours: hourlyRows.length
  };

  const vpd = ensureVpd(data);
  vpd.rangeState = { granularity: granularity, startDate: startDate, endDate: endDate };
  vpd.currentRangeTable = table;
  vpd.lastUpdated = table.meta.generatedAt;
  data.vpdAnalysis = vpd;
  const saved = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;

  const view = buildView(table, saved.row && (saved.row.name || saved.row.title));
  const notes = rangeWarnings(granularity, startDate, endDate);
  return {
    ok: true,
    message:
      'Quedó la serie de VPD ' +
      granularityLabel(granularity).toLowerCase() +
      ' del ' +
      startDate +
      ' al ' +
      endDate +
      '. ' +
      limitsNote(granularity) +
      (notes.length ? ' ' + notes.join(' ') : ''),
    limits: {
      forecast_days: FORECAST_AHEAD_DAYS,
      hourly_history_days: HOURLY_HISTORY_DAYS,
      note: limitsNote(granularity)
    },
    summary_rows: view.summary_rows,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').VPD_RANGE_VIEW_URI
  };
}

async function showMyVpdRange(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const table = data.vpdAnalysis && data.vpdAnalysis.currentRangeTable;
  if (!table || !table.meta || !Array.isArray(table.summaryRows) || !table.summaryRows.length) {
    return { ok: false, error: 'Todavía no hay una serie de VPD descargada en este proyecto.' };
  }
  const view = buildView(table, loaded.row.name || loaded.row.title);
  return {
    ok: true,
    message: 'Serie de VPD lista para mostrar, con la tabla y la gráfica.',
    summary_rows: view.summary_rows,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').VPD_RANGE_VIEW_URI
  };
}

module.exports = {
  normalizeGranularity,
  aggregateStressRows,
  extractCriticalEvents,
  buildHourlyCurveRows,
  fetchRangeHourlyRows,
  downloadMyVpdRange,
  showMyVpdRange,
  limitsNote
};
