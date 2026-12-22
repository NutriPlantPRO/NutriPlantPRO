'use strict';

/**
 * Lluvia acumulada y ET₀ de Clima → Lluvia/Riego.
 * Misma consulta al centro del polígono, mismas tablas y la misma gráfica.
 */

const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');

const HISTORY_YEARS = 4;
const ARCHIVE_THRESHOLD_DAYS = 92;
const FETCH_TIMEOUT_MS = 16000;
const MONTH_KEYS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const RAIN_COLORS = ['#1e3a8a', '#2563eb', '#38bdf8', '#7dd3fc'];
const ET0_COLORS = ['#991b1b', '#c2410c', '#f97316', '#fbbf24'];
const ETC_COLOR = '#5f7a86';

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function addDaysIso(isoDate, days) {
  const d = new Date(String(isoDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function daysFromToday(startDate, today) {
  const a = new Date(String(today).slice(0, 10) + 'T12:00:00Z');
  const b = new Date(String(startDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.floor((a.getTime() - b.getTime()) / 86400000);
}

function shouldUseArchive(startDate, today) {
  return daysFromToday(startDate, today) > ARCHIVE_THRESHOLD_DAYS;
}

function emptyDaily(reason) {
  return {
    time: [],
    precipitation_sum: [],
    et0_fao_evapotranspiration: [],
    unavailable: true,
    reason: reason || 'Sin datos'
  };
}

function aggregateDailyByMonth(dailyTimes, dailyValues, yearFilter) {
  const months = {};
  const times = dailyTimes || [];
  for (let i = 0; i < times.length; i++) {
    const day = String(times[i] || '');
    if (day.length < 7) continue;
    const y = parseInt(day.slice(0, 4), 10);
    if (yearFilter && y !== yearFilter) continue;
    const m = day.slice(5, 7);
    let v = Number(dailyValues && dailyValues[i]);
    if (!Number.isFinite(v)) v = 0;
    months[m] = (months[m] || 0) + v;
  }
  return months;
}

function hasAnyMonthValue(monthsObj) {
  if (!monthsObj || typeof monthsObj !== 'object') return false;
  return Object.keys(monthsObj).some(function (k) {
    return monthsObj[k] != null && Number.isFinite(Number(monthsObj[k]));
  });
}

function monthDiff(curr, prev) {
  const out = {};
  for (let m = 1; m <= 12; m++) {
    const key = String(m).padStart(2, '0');
    let c = Number(curr && curr[key]);
    let p = Number(prev && prev[key]);
    if (!Number.isFinite(c)) c = null;
    if (!Number.isFinite(p)) p = null;
    if (c == null && p == null) out[key] = null;
    else out[key] = round1((c || 0) - (p || 0));
  }
  return out;
}

function sumMonthsTotal(monthsObj, maxMonth) {
  if (!monthsObj || typeof monthsObj !== 'object') return null;
  let sum = 0;
  let hasAny = false;
  for (let m = 1; m <= 12; m++) {
    if (maxMonth != null && m > maxMonth) continue;
    const key = String(m).padStart(2, '0');
    const v = monthsObj[key];
    if (v != null && Number.isFinite(Number(v))) {
      sum += Number(v);
      hasAny = true;
    }
  }
  return hasAny ? round1(sum) : null;
}

function yearEntries(block) {
  if (!block || typeof block !== 'object') return [];
  if (block.years && typeof block.years === 'object') {
    return Object.keys(block.years)
      .map(function (k) {
        const y = parseInt(k, 10);
        const entry = block.years[k] || {};
        return {
          year: y,
          months: entry.months || {},
          partial: !!entry.partial,
          unavailable: !!entry.unavailable
        };
      })
      .filter(function (e) {
        return Number.isFinite(e.year);
      })
      .sort(function (a, b) {
        return a.year - b.year;
      });
  }
  const legacy = [];
  if (block.previousYear != null && block.monthsPrev) {
    legacy.push({ year: block.previousYear, months: block.monthsPrev, partial: false, unavailable: false });
  }
  if (block.currentYear != null && block.monthsCurr) {
    legacy.push({ year: block.currentYear, months: block.monthsCurr, partial: true, unavailable: false });
  }
  return legacy.sort(function (a, b) {
    return a.year - b.year;
  });
}

function computeRollingWindows(daily, today) {
  const times = (daily && daily.time) || [];
  const rain = (daily && daily.precipitation_sum) || [];
  const et0 = (daily && daily.et0_fao_evapotranspiration) || [];
  function sumLast(n, values) {
    const start = Math.max(0, values.length - n);
    let s = 0;
    let has = false;
    for (let i = start; i < values.length; i++) {
      const v = Number(values[i]);
      if (Number.isFinite(v)) {
        s += v;
        has = true;
      }
    }
    return has ? round1(s) : null;
  }
  function lastVal(values) {
    if (!values.length) return null;
    const v = Number(values[values.length - 1]);
    return Number.isFinite(v) ? round1(v) : null;
  }
  return {
    fetchedAt: new Date().toISOString(),
    dateEnd: times.length ? String(times[times.length - 1]) : today,
    et0Today: lastVal(et0),
    rainToday: lastVal(rain),
    et0_1d: sumLast(1, et0),
    rain_1d: sumLast(1, rain),
    et0_7d: sumLast(7, et0),
    rain_7d: sumLast(7, rain),
    et0_30d: sumLast(30, et0),
    rain_30d: sumLast(30, rain)
  };
}

async function fetchDailyRange(lat, lng, startDate, endDate, useArchive) {
  const base = useArchive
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
    '&daily=precipitation_sum,et0_fao_evapotranspiration' +
    '&timezone=auto';
  const controller = new AbortController();
  const timer = setTimeout(function () {
    try {
      controller.abort();
    } catch (e) {}
  }, FETCH_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado consultando ' + (useArchive ? 'histórico' : 'pronóstico'));
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(function () {
    return null;
  });
  if (!res.ok) {
    const reason = data && (data.reason || data.error);
    throw new Error(reason ? String(reason) : 'Open-Meteo HTTP ' + res.status);
  }
  if (data && data.error) {
    throw new Error(data.reason ? String(data.reason) : 'Open-Meteo rechazó la consulta');
  }
  const daily = data && data.daily ? data.daily : null;
  if (!daily || !Array.isArray(daily.time)) throw new Error('Sin datos diarios');
  return daily;
}

async function fetchYearDaily(lat, lng, year, today) {
  const start = year + '-01-01';
  let end = year + '-12-31';
  if (end > today) end = today;
  try {
    return await fetchDailyRange(lat, lng, start, end, shouldUseArchive(start, today));
  } catch (err) {
    return emptyDaily(err && err.message ? err.message : 'Sin datos');
  }
}

function buildYearsPayload(yearsToFetch, dailyByYear, field, currYear) {
  const years = {};
  yearsToFetch.forEach(function (y, idx) {
    const daily = dailyByYear[idx] || emptyDaily('Sin datos');
    years[String(y)] = {
      months: aggregateDailyByMonth(daily.time, daily[field], y),
      partial: y === currYear,
      unavailable: !!daily.unavailable
    };
  });
  return years;
}

function climateBlock(years, prevYear, currYear, lat, lng, fetchedAt, anyUnavailable, unit) {
  const monthsPrev = years[String(prevYear)] ? years[String(prevYear)].months : {};
  const monthsCurr = years[String(currYear)] ? years[String(currYear)].months : {};
  const block = {
    fetchedAt: fetchedAt,
    lat: lat,
    lng: lng,
    previousYear: prevYear,
    currentYear: currYear,
    years: years,
    monthsPrev: monthsPrev,
    monthsCurr: monthsCurr,
    diff: hasAnyMonthValue(monthsPrev) && hasAnyMonthValue(monthsCurr) ? monthDiff(monthsCurr, monthsPrev) : {},
    partial: anyUnavailable,
    notes: anyUnavailable ? 'Algún año histórico no respondió; se muestra la información disponible.' : ''
  };
  if (unit) block.unit = unit;
  return block;
}

function normalizeView(value) {
  const s = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!s || s === 'tabla' || s === 'table' || s.indexOf('tabla') >= 0) return 'tabla';
  if (s === 'grafica' || s === 'grafico' || s === 'charts' || s === 'chart' || s.indexOf('graf') >= 0) return 'grafica';
  return '';
}

function savedKc(data) {
  const st = data && data.climateAnalysis && data.climateAnalysis.irrigationQuickCalc;
  if (!st || st.kc == null || st.kc === '') return null;
  const kc = Number(st.kc);
  return Number.isFinite(kc) && kc >= 0 ? kc : null;
}

function monthCells(monthsObj, maxMonth) {
  return MONTH_KEYS.map(function (key, idx) {
    if (maxMonth != null && idx + 1 > maxMonth) return null;
    const v = monthsObj && monthsObj[key];
    return v != null && Number.isFinite(Number(v)) ? round1(v) : null;
  });
}

function tableRows(block, currMonth) {
  const rows = yearEntries(block).map(function (entry) {
    const maxMonth = entry.partial ? currMonth : 12;
    return {
      label: entry.partial ? String(entry.year) + ' (parcial)' : String(entry.year),
      year: entry.year,
      partial: !!entry.partial,
      total_mm: sumMonthsTotal(entry.months, maxMonth),
      months_mm: monthCells(entry.months, maxMonth)
    };
  });
  if (block && block.diff && Object.keys(block.diff).length) {
    rows.push({
      label: 'Diferencia (' + block.currentYear + ' − ' + block.previousYear + ')',
      year: null,
      partial: true,
      difference: true,
      total_mm: sumMonthsTotal(block.diff, currMonth),
      months_mm: monthCells(block.diff, currMonth)
    });
  }
  return rows;
}

function chartSeries(block, colors, prefix, dashed, currYear, currMonth) {
  return yearEntries(block).map(function (entry, idx) {
    const maxMonth = entry.partial || entry.year === currYear ? currMonth : 12;
    const yearLabel = entry.partial ? String(entry.year) + ' (parcial)' : String(entry.year);
    return {
      id: prefix + '_' + entry.year,
      label: prefix + ' ' + yearLabel,
      metric: prefix.indexOf('ET') === 0 ? 'et0' : 'rain',
      year: entry.year,
      color: colors[idx] || colors[colors.length - 1],
      dashed: !!dashed,
      dotted: false,
      values: monthCells(entry.months, maxMonth)
    };
  });
}

function etcSeries(et0, kc, currYear, currMonth) {
  if (kc == null) return null;
  const entries = yearEntries(et0);
  if (!entries.length) return null;
  let entry = null;
  entries.forEach(function (e) {
    if (e.year === currYear) entry = e;
  });
  if (!entry) {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].partial) entry = entries[i];
    }
  }
  if (!entry) entry = entries[entries.length - 1];
  const maxMonth = entry.partial || entry.year === currYear ? currMonth : 12;
  const values = monthCells(entry.months, maxMonth).map(function (v) {
    return v != null ? round1(v * kc) : null;
  });
  const yearLabel = entry.partial ? String(entry.year) + ' (parcial)' : String(entry.year);
  const kcLabel = Math.round(kc * 100) / 100;
  return {
    id: 'etc_' + entry.year,
    label: 'ETc (Kc=' + kcLabel + ') · ' + yearLabel,
    metric: 'etc',
    year: entry.year,
    color: ETC_COLOR,
    dashed: false,
    dotted: true,
    values: values
  };
}

function buildView(data, projectName, vista) {
  const ca = data && data.climateAnalysis ? data.climateAnalysis : {};
  const rain = ca.rainfall;
  const et0 = ca.et0;
  const today = todayIso();
  const currYear = Number(today.slice(0, 4));
  const currMonth = Number(today.slice(5, 7));
  const kc = savedKc(data);
  const mode = vista === 'grafica' ? 'grafica' : 'tabla';
  const rainSeries = rain ? chartSeries(rain, RAIN_COLORS, 'Lluvia', false, currYear, currMonth) : [];
  const et0Series = et0 ? chartSeries(et0, ET0_COLORS, 'ET₀', true, currYear, currMonth) : [];
  const etc = etcSeries(et0, kc, currYear, currMonth);
  return {
    kind: 'rain_et0',
    title: 'Lluvia acumulada y ET₀',
    project_name: projectName || '',
    vista: mode,
    unit: 'mm',
    month_labels: MONTH_LABELS.slice(),
    lat: rain && rain.lat != null ? rain.lat : et0 && et0.lat,
    lng: rain && rain.lng != null ? rain.lng : et0 && et0.lng,
    years: HISTORY_YEARS,
    note: 'Centro del polígono. Hasta 4 años. El año en curso llega al mes actual.',
    rain_note: rain && rain.notes ? rain.notes : '',
    et0_note: et0 && et0.notes ? et0.notes : '',
    rain_rows: rain ? tableRows(rain, currMonth) : [],
    et0_rows: et0 ? tableRows(et0, currMonth) : [],
    kc: kc,
    etc_hint:
      kc == null
        ? 'Sin Kc: solo se muestran lluvia y ET₀. Al indicar Kc aparece ETc = ET₀ × Kc del año en curso.'
        : 'Línea punteada: ETc del año en curso con Kc = ' + (Math.round(kc * 100) / 100) + '.',
    chart: {
      labels: MONTH_LABELS.slice(),
      series: rainSeries.concat(et0Series).concat(etc ? [etc] : [])
    }
  };
}

function hasSavedRain(data) {
  const rain = data && data.climateAnalysis && data.climateAnalysis.rainfall;
  return !!(rain && rain.monthsPrev);
}

function ensureClimate(data) {
  const prev = data.climateAnalysis && typeof data.climateAnalysis === 'object' ? Object.assign({}, data.climateAnalysis) : {};
  return prev;
}

async function fetchMyRainEt0(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const center = climate.projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de obtener lluvia y ET₀.' };
  const vistaRaw = params && (params.vista || params.view);
  const vista = vistaRaw ? normalizeView(vistaRaw) : 'tabla';
  if (vistaRaw && !vista) return { ok: false, error: 'Di la vista: tabla o gráfica.' };

  const today = todayIso();
  const currYear = Number(today.slice(0, 4));
  const prevYear = currYear - 1;
  const yearsToFetch = [];
  for (let yi = HISTORY_YEARS - 1; yi >= 0; yi--) yearsToFetch.push(currYear - yi);

  let dailyByYear;
  let rolling;
  try {
    dailyByYear = await Promise.all(
      yearsToFetch.map(function (y) {
        return fetchYearDaily(center.lat, center.lng, y, today);
      })
    );
    const start30 = addDaysIso(today, -29);
    const rollingDaily = await fetchDailyRange(center.lat, center.lng, start30, today, false);
    rolling = computeRollingWindows(rollingDaily, today);
  } catch (e) {
    return {
      ok: false,
      error:
        'La lectura de lluvia y ET₀ no está disponible en este momento. Los datos guardados se mantienen sin cambios. ' +
        (e && e.message ? e.message : '')
    };
  }

  const anyUnavailable = dailyByYear.some(function (d) {
    return d && d.unavailable;
  });
  if (
    dailyByYear.every(function (d) {
      return d && d.unavailable;
    })
  ) {
    return { ok: false, error: 'No se pudo obtener lluvia y ET₀ del centro del polígono.' };
  }

  const fetchedAt = new Date().toISOString();
  const rainYears = buildYearsPayload(yearsToFetch, dailyByYear, 'precipitation_sum', currYear);
  const et0Years = buildYearsPayload(yearsToFetch, dailyByYear, 'et0_fao_evapotranspiration', currYear);
  const climateAnalysis = ensureClimate(data);
  climateAnalysis.rainfall = climateBlock(rainYears, prevYear, currYear, center.lat, center.lng, fetchedAt, anyUnavailable);
  climateAnalysis.et0 = climateBlock(et0Years, prevYear, currYear, center.lat, center.lng, fetchedAt, anyUnavailable, 'mm');
  climateAnalysis.rolling = rolling;
  climateAnalysis.lastUpdated = fetchedAt;
  data.climateAnalysis = climateAnalysis;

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
  const savedData = saved.row && saved.row.data ? saved.row.data : data;
  const view = buildView(savedData, saved.row && (saved.row.name || saved.row.title), vista);
  return {
    ok: true,
    message:
      'Quedó la lluvia y la ET₀ del centro del polígono, hasta 4 años. ' +
      (vista === 'grafica' ? 'Se muestra la gráfica.' : 'Se muestra la tabla.') +
      (anyUnavailable ? ' Algún año histórico no respondió.' : ''),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').RAIN_ET0_VIEW_URI
  };
}

async function showMyRainEt0(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  if (!hasSavedRain(data)) {
    return { ok: false, error: 'Todavía no hay lluvia y ET₀ guardadas. Primero obtén lluvia y ET₀.' };
  }
  const vistaRaw = params && (params.vista || params.view);
  const vista = vistaRaw ? normalizeView(vistaRaw) : 'tabla';
  if (!vista) return { ok: false, error: 'Di la vista: tabla o gráfica.' };
  const view = buildView(data, loaded.row.name || loaded.row.title, vista);
  return {
    ok: true,
    message: vista === 'grafica' ? 'Gráfica de lluvia y ET₀ lista para mostrar.' : 'Tabla de lluvia y ET₀ lista para mostrar.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').RAIN_ET0_VIEW_URI
  };
}

async function setMyRainChartKc(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  if (!hasSavedRain(data)) {
    return { ok: false, error: 'Todavía no hay lluvia y ET₀ guardadas. Primero obtén lluvia y ET₀.' };
  }
  const raw = params && (params.kc != null ? params.kc : params.Kc);
  if (raw == null || raw === '') return { ok: false, error: 'Di el coeficiente del cultivo, Kc.' };
  const kc = Number(raw);
  if (!Number.isFinite(kc) || kc < 0 || kc > 2) {
    return { ok: false, error: 'El Kc de la gráfica va de 0 a 2.' };
  }
  const climateAnalysis = ensureClimate(data);
  const prev =
    climateAnalysis.irrigationQuickCalc && typeof climateAnalysis.irrigationQuickCalc === 'object'
      ? Object.assign({}, climateAnalysis.irrigationQuickCalc)
      : {
          cropName: '',
          kc: null,
          kcStage: '',
          kcUpdatedAt: null,
          periodDays: 7,
          irrigationValue: null,
          irrigationUnit: 'm3',
          cropAreaHa: null,
          irrigatedAreaHa: null,
          rootReachPct: null,
          useManualEt0: false,
          manualEt0: null,
          useManualRain: false,
          manualRain: null,
          macroTunnelNoRain: false,
          soilStorageMode: null,
          soilStorageM3: null
        };
  prev.kc = kc;
  climateAnalysis.irrigationQuickCalc = prev;
  climateAnalysis.lastUpdated = new Date().toISOString();
  data.climateAnalysis = climateAnalysis;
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
  const savedData = saved.row && saved.row.data ? saved.row.data : data;
  const view = buildView(savedData, saved.row && (saved.row.name || saved.row.title), 'grafica');
  return {
    ok: true,
    message: 'Quedó el Kc ' + (Math.round(kc * 100) / 100) + ' en la gráfica. ETc = ET₀ × Kc del año en curso.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').RAIN_ET0_VIEW_URI
  };
}

module.exports = {
  aggregateDailyByMonth,
  monthDiff,
  sumMonthsTotal,
  computeRollingWindows,
  buildView,
  normalizeView,
  fetchMyRainEt0,
  showMyRainEt0,
  setMyRainChartKc
};
