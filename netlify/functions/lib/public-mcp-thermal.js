'use strict';

/**
 * Riesgo térmico de Clima.
 * Misma descarga, resumen y curvas que la pestaña: suelo, helada y calor/radiación.
 */

const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');
const guard = require('./public-mcp-guard');

const SOIL_REF_LO = 18;
const SOIL_REF_HI = 28;
const FROST_THRESHOLD = 0;
const FORECAST_PAST_DAYS = 92;
const FORECAST_AHEAD_DAYS = 7;
const HOURLY_HISTORY_DAYS = 15;
const FETCH_TIMEOUT_MS = 9000;
const MAX_RANGE_DAYS = 366;
const DEPTHS = [
  { key: 'soil0', cm: 0, label: '0 cm' },
  { key: 'soil6', cm: 6, label: '6 cm' },
  { key: 'soil18', cm: 18, label: '18 cm' },
  { key: 'soil54', cm: 54, label: '54 cm' }
];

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

function compareIso(a, b) {
  return String(a || '').localeCompare(String(b || ''));
}

function isoDate(value) {
  const s = String(value || '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function daysBetween(startDate, endDate) {
  const a = new Date(String(startDate).slice(0, 10) + 'T12:00:00Z').getTime();
  const b = new Date(String(endDate).slice(0, 10) + 'T12:00:00Z').getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

function numOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function round1(value) {
  const n = numOrNull(value);
  return n == null ? null : Number(n.toFixed(1));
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
  if (s === 'yearly' || s === 'anual' || s === 'ano' || s === 'year') return 'yearly';
  return '';
}

function granularityLabel(granularity) {
  if (granularity === 'hourly') return 'Hora';
  if (granularity === 'weekly') return 'Semanal';
  if (granularity === 'monthly') return 'Mensual';
  if (granularity === 'yearly') return 'Anual';
  return 'Diario';
}

function defaultDates(granularity) {
  const today = todayIso();
  if (granularity === 'yearly') return { start: addDaysIso(today, -365), end: today };
  if (granularity === 'hourly') return { start: addDaysIso(today, -2), end: today };
  if (granularity === 'weekly') return { start: addDaysIso(today, -28), end: today };
  if (granularity === 'monthly') return { start: addDaysIso(today, -90), end: today };
  return { start: addDaysIso(today, -14), end: today };
}

function periodKey(dateIso, granularity) {
  if (!dateIso) return '';
  if (granularity === 'monthly' || granularity === 'yearly') return dateIso.slice(0, 7);
  if (granularity === 'weekly') {
    const d = new Date(dateIso + 'T12:00:00Z');
    if (Number.isNaN(d.getTime())) return dateIso;
    const day = d.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    return addDaysIso(dateIso, diff);
  }
  return dateIso;
}

function rowDateKey(row) {
  if (!row) return '';
  if (row.date) return String(row.date).slice(0, 10);
  const at = String(row.at || '');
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

function dayHoursList(map, order) {
  return order.map(function (key) {
    return map[key];
  });
}

function analyzeRows(rows) {
  let soilHoursBelow = 0;
  let soilHoursAbove = 0;
  let soilHoursIn = 0;
  let frostHours = 0;
  const frostEvents = [];
  let minAir = null;
  let minAirAt = null;
  let maxAir = null;
  let maxAirAt = null;
  let peakRad = null;
  let peakRadAt = null;
  const nightFrostDetails = [];
  let inFrostRun = false;
  let frostRunStart = null;
  let frostRunMin = null;
  const frostByDayMap = {};
  const frostByDayOrder = [];
  const soilBelowByDayMap = {};
  const soilBelowByDayOrder = [];
  const soilAboveByDayMap = {};
  const soilAboveByDayOrder = [];
  const soilExt = {};
  DEPTHS.forEach(function (depth) {
    soilExt[depth.key] = { min: null, minAt: null, max: null, maxAt: null };
  });

  function closeFrostRun(endAt) {
    if (!inFrostRun) return;
    frostEvents.push({ startAt: frostRunStart, endAt: endAt, minTemp: frostRunMin });
    inFrostRun = false;
    frostRunStart = null;
    frostRunMin = null;
  }

  (rows || []).forEach(function (row) {
    const dateKey = rowDateKey(row);
    const soil = numOrNull(row.soil0);
    if (soil != null) {
      if (soil < SOIL_REF_LO) {
        soilHoursBelow += 1;
        bumpDayHours(soilBelowByDayMap, soilBelowByDayOrder, dateKey, row.at);
      } else if (soil > SOIL_REF_HI) {
        soilHoursAbove += 1;
        bumpDayHours(soilAboveByDayMap, soilAboveByDayOrder, dateKey, row.at);
      } else {
        soilHoursIn += 1;
      }
    }
    DEPTHS.forEach(function (depth) {
      const value = numOrNull(row[depth.key]);
      if (value == null) return;
      const slot = soilExt[depth.key];
      if (slot.min == null || value < slot.min) {
        slot.min = value;
        slot.minAt = row.at;
      }
      if (slot.max == null || value > slot.max) {
        slot.max = value;
        slot.maxAt = row.at;
      }
    });
    const air = numOrNull(row.airTemp);
    if (air != null) {
      if (minAir == null || air < minAir) {
        minAir = air;
        minAirAt = row.at;
      }
      if (maxAir == null || air > maxAir) {
        maxAir = air;
        maxAirAt = row.at;
      }
      if (air <= FROST_THRESHOLD) {
        frostHours += 1;
        bumpDayHours(frostByDayMap, frostByDayOrder, dateKey, row.at);
        if (!inFrostRun) {
          inFrostRun = true;
          frostRunStart = row.at;
          frostRunMin = air;
        } else if (frostRunMin == null || air < frostRunMin) {
          frostRunMin = air;
        }
        const hour = row.at && row.at.length >= 13 ? Number(row.at.slice(11, 13)) : null;
        const isNight = hour == null || hour >= 18 || hour < 8;
        if (isNight) {
          nightFrostDetails.push({
            at: row.at,
            airTemp: air,
            dewPoint: row.dewPoint,
            windSpeed: row.windSpeed,
            cloudCover: row.cloudCover,
            soil0: row.soil0
          });
        }
      } else {
        closeFrostRun(row.at);
      }
    } else {
      closeFrostRun(row.at);
    }
    const rad = numOrNull(row.shortwaveRadiationWm2);
    if (rad != null && (peakRad == null || rad > peakRad)) {
      peakRad = rad;
      peakRadAt = row.at;
    }
  });
  closeFrostRun(rows && rows.length ? rows[rows.length - 1].at : null);

  return {
    soilHoursBelow: soilHoursBelow,
    soilHoursAbove: soilHoursAbove,
    soilHoursIn: soilHoursIn,
    frostHours: frostHours,
    frostEvents: frostEvents,
    frostByDay: dayHoursList(frostByDayMap, frostByDayOrder),
    soilBelowByDay: dayHoursList(soilBelowByDayMap, soilBelowByDayOrder),
    soilAboveByDay: dayHoursList(soilAboveByDayMap, soilAboveByDayOrder),
    minAir: minAir,
    minAirAt: minAirAt,
    maxAir: maxAir,
    maxAirAt: maxAirAt,
    peakRad: peakRad,
    peakRadAt: peakRadAt,
    nightFrostDetails: nightFrostDetails,
    soilExt: soilExt
  };
}

function screenStats(stats) {
  return {
    soilHoursBelow: stats.soilHoursBelow,
    soilHoursAbove: stats.soilHoursAbove,
    soilHoursIn: stats.soilHoursIn,
    frostHours: stats.frostHours,
    frostEvents: stats.frostEvents,
    frostByDay: stats.frostByDay,
    soilBelowByDay: stats.soilBelowByDay,
    soilAboveByDay: stats.soilAboveByDay,
    minAir: stats.minAir,
    minAirAt: stats.minAirAt,
    peakRad: stats.peakRad,
    peakRadAt: stats.peakRadAt,
    nightFrostDetails: stats.nightFrostDetails
  };
}

function aggregateByPeriod(rows, granularity) {
  const g = granularity === 'yearly' ? 'monthly' : granularity === 'hourly' ? 'daily' : granularity;
  const map = {};
  const order = [];
  (rows || []).forEach(function (row) {
    const key = periodKey(rowDateKey(row), g);
    if (!key) return;
    if (!map[key]) {
      map[key] = [];
      order.push(key);
    }
    map[key].push(row);
  });
  return order.map(function (key) {
    const stats = analyzeRows(map[key]);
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

function compactSeries(rows) {
  const series = {
    at: [],
    airTemp: [],
    dewPoint: [],
    windSpeed: [],
    cloudCover: [],
    shortwaveRadiationWm2: [],
    soil0: [],
    soil6: [],
    soil18: [],
    soil54: []
  };
  (rows || []).forEach(function (row) {
    series.at.push(row.at || '');
    series.airTemp.push(round1(row.airTemp));
    series.dewPoint.push(round1(row.dewPoint));
    series.windSpeed.push(round1(row.windSpeed));
    series.cloudCover.push(round1(row.cloudCover));
    series.shortwaveRadiationWm2.push(round1(row.shortwaveRadiationWm2));
    series.soil0.push(round1(row.soil0));
    series.soil6.push(round1(row.soil6));
    series.soil18.push(round1(row.soil18));
    series.soil54.push(round1(row.soil54));
  });
  return series;
}

function rowsFromSeries(series) {
  if (!series || !Array.isArray(series.at) || !series.at.length) return [];
  return series.at.map(function (at, i) {
    return {
      at: at,
      date: String(at || '').slice(0, 10),
      airTemp: numOrNull(series.airTemp && series.airTemp[i]),
      dewPoint: numOrNull(series.dewPoint && series.dewPoint[i]),
      windSpeed: numOrNull(series.windSpeed && series.windSpeed[i]),
      cloudCover: numOrNull(series.cloudCover && series.cloudCover[i]),
      shortwaveRadiationWm2: numOrNull(series.shortwaveRadiationWm2 && series.shortwaveRadiationWm2[i]),
      soil0: numOrNull(series.soil0 && series.soil0[i]),
      soil6: numOrNull(series.soil6 && series.soil6[i]),
      soil18: numOrNull(series.soil18 && series.soil18[i]),
      soil54: numOrNull(series.soil54 && series.soil54[i])
    };
  });
}

function dailyChartRows(rows) {
  const map = {};
  const order = [];
  (rows || []).forEach(function (row) {
    const key = rowDateKey(row);
    if (!key) return;
    if (!map[key]) {
      map[key] = [];
      order.push(key);
    }
    map[key].push(row);
  });
  return order.map(function (key) {
    const stats = analyzeRows(map[key]);
    const means = {};
    DEPTHS.forEach(function (depth) {
      let sum = 0;
      let n = 0;
      map[key].forEach(function (row) {
        const value = numOrNull(row[depth.key]);
        if (value == null) return;
        sum += value;
        n += 1;
      });
      means[depth.key] = n ? Number((sum / n).toFixed(1)) : null;
    });
    let airSum = 0;
    let airN = 0;
    map[key].forEach(function (row) {
      const air = numOrNull(row.airTemp);
      if (air == null) return;
      airSum += air;
      airN += 1;
    });
    return {
      label: key,
      airTemp: stats.minAir,
      airHeat: airN ? Number((airSum / airN).toFixed(1)) : null,
      airMax: stats.maxAir,
      dewPoint: null,
      soil0: means.soil0,
      soil6: means.soil6,
      soil18: means.soil18,
      soil54: means.soil54,
      shortwaveRadiationWm2: stats.peakRad
    };
  });
}

function chartPoints(rows, granularity) {
  const showHourly = granularity === 'hourly' || (rows || []).length <= 24 * 31;
  if (showHourly) {
    return {
      mode: 'hourly',
      points: (rows || []).map(function (row) {
        const at = String(row.at || '');
        return {
          label: at.length >= 16 ? at.slice(5, 10) + ' ' + at.slice(11, 16) : at,
          airTemp: round1(row.airTemp),
          airHeat: round1(row.airTemp),
          dewPoint: round1(row.dewPoint),
          soil0: round1(row.soil0),
          soil6: round1(row.soil6),
          soil18: round1(row.soil18),
          soil54: round1(row.soil54),
          shortwaveRadiationWm2: round1(row.shortwaveRadiationWm2)
        };
      })
    };
  }
  return { mode: 'daily', points: dailyChartRows(rows) };
}

function rangeWarnings(granularity, startDate, endDate) {
  const today = todayIso();
  const notes = [];
  const forecastMax = addDaysIso(today, FORECAST_AHEAD_DAYS);
  if (compareIso(endDate, forecastMax) > 0) {
    notes.push(
      'El pronóstico confiable llega hasta ' +
        forecastMax +
        '. Más allá de 7 días puede faltar dato o bajar la calidad.'
    );
  }
  if (granularity === 'hourly') {
    const historyMin = addDaysIso(today, -HOURLY_HISTORY_DAYS);
    if (compareIso(startDate, historyMin) < 0) {
      notes.push('La vista Hora está pensada desde ' + historyMin + '. Más atrás puede venir incompleto.');
    }
  }
  return notes;
}

async function fetchOpenMeteoThermalHourly(lat, lng, startDate, endDate, sourceType) {
  const base =
    sourceType === 'archive'
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : 'https://api.open-meteo.com/v1/forecast';
  const hourlyVars = [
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
    '&hourly=' +
    hourlyVars +
    '&wind_speed_unit=kmh' +
    '&timezone=auto';
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(function () {
        try {
          controller.abort();
        } catch (e) {}
      }, FETCH_TIMEOUT_MS)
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
  if (data && data.error) {
    throw new Error(data.reason ? String(data.reason) : 'Clima ' + sourceType + ' rechazó la consulta');
  }
  const hourly = data && data.hourly ? data.hourly : null;
  if (!hourly || !Array.isArray(hourly.time)) return [];
  const out = [];
  for (let i = 0; i < hourly.time.length; i++) {
    const at = String(hourly.time[i] || '');
    out.push({
      at: at,
      date: at.slice(0, 10),
      airTemp: numOrNull(hourly.temperature_2m && hourly.temperature_2m[i]),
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
      return fetchOpenMeteoThermalHourly(lat, lng, chunk.start, chunk.end, sourceType);
    })
  );
  return parts.reduce(function (all, rows) {
    return all.concat(rows);
  }, []);
}

async function fetchThermalHourlyRows(lat, lng, startDate, endDate) {
  const today = todayIso();
  const forecastFloor = addDaysIso(today, -FORECAST_PAST_DAYS);
  let hourlyRows = [];

  if (compareIso(startDate, today) <= 0) {
    const pastEnd = compareIso(endDate, today) <= 0 ? endDate : today;
    if (compareIso(startDate, forecastFloor) >= 0) {
      hourlyRows = hourlyRows.concat(await fetchOpenMeteoThermalHourly(lat, lng, startDate, pastEnd, 'forecast'));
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
        hourlyRows = hourlyRows.concat(await fetchOpenMeteoThermalHourly(lat, lng, forecastFloor, pastEnd, 'forecast'));
      }
    }
  }

  if (compareIso(endDate, today) > 0) {
    const futureStart = compareIso(startDate, today) > 0 ? startDate : addDaysIso(today, 1);
    if (compareIso(futureStart, endDate) <= 0) {
      hourlyRows = hourlyRows.concat(await fetchOpenMeteoThermalHourly(lat, lng, futureStart, endDate, 'forecast'));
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

function hourLabel(at) {
  const s = String(at || '');
  return s.length >= 16 ? s.replace('T', ' ').slice(0, 16) : s;
}

function fmtTemp(value) {
  const n = numOrNull(value);
  return n == null ? '—' : n.toFixed(1) + ' °C';
}

function buildView(result, projectName) {
  const meta = (result && result.meta) || {};
  const rows = result && Array.isArray(result.hourlyRows) ? result.hourlyRows : rowsFromSeries(result && result.hourlySeries);
  const stats = rows.length ? analyzeRows(rows) : (result && result.stats) || analyzeRows([]);
  const granularity = meta.granularity || 'hourly';
  const chart = rows.length ? chartPoints(rows, granularity) : { mode: result && result.chartMode, points: (result && result.chartPoints) || [] };
  const soil = DEPTHS.map(function (depth) {
    const slot = stats.soilExt && stats.soilExt[depth.key] ? stats.soilExt[depth.key] : {};
    return {
      depth: depth.label,
      min: slot.min == null ? null : round1(slot.min),
      min_at: slot.minAt || null,
      max: slot.max == null ? null : round1(slot.max),
      max_at: slot.maxAt || null
    };
  });
  return {
    kind: 'thermal_risk',
    project: projectName || '',
    granularity: granularity,
    granularity_label: granularityLabel(granularity),
    start_date: meta.startDate || '',
    end_date: meta.endDate || '',
    sample_hours: rows.length || meta.sampleHours || 0,
    soil_ref: '18–28 °C',
    frost_threshold: '0 °C',
    min_air: stats.minAir == null ? null : round1(stats.minAir),
    min_air_at: stats.minAirAt || null,
    max_air: stats.maxAir == null ? null : round1(stats.maxAir),
    max_air_at: stats.maxAirAt || null,
    frost_hours: stats.frostHours || 0,
    soil_hours_below: stats.soilHoursBelow || 0,
    soil_hours_above: stats.soilHoursAbove || 0,
    peak_rad: stats.peakRad == null ? null : Math.round(stats.peakRad),
    peak_rad_at: stats.peakRadAt || null,
    soil: soil,
    period_rows: granularity === 'hourly' ? [] : result.periodRows || aggregateByPeriod(rows, granularity),
    night_frost: (stats.nightFrostDetails || []).slice(0, 24).map(function (row) {
      return {
        at: hourLabel(row.at),
        air: round1(row.airTemp),
        dew: round1(row.dewPoint),
        wind: round1(row.windSpeed),
        clouds: round1(row.cloudCover),
        soil0: round1(row.soil0)
      };
    }),
    chart_mode: chart.mode || 'hourly',
    chart_points: chart.points || [],
    series_note: result && result.seriesNote ? result.seriesNote : ''
  };
}

function summaryMessage(view) {
  const parts = [
    'Riesgo térmico ' + String(view.granularity_label || '').toLowerCase() + ' del ' + view.start_date + ' al ' + view.end_date + '.',
    'Aire: mínima ' + fmtTemp(view.min_air) + (view.min_air_at ? ' a las ' + hourLabel(view.min_air_at) : '') +
      ', máxima ' + fmtTemp(view.max_air) + (view.max_air_at ? ' a las ' + hourLabel(view.max_air_at) : '') + '.',
    'Helada: ' + (view.frost_hours || 0) + ' h con aire ≤ 0 °C.',
    'Suelo en superficie: ' + (view.soil_hours_below || 0) + ' h bajo 18 °C y ' + (view.soil_hours_above || 0) + ' h sobre 28 °C.'
  ];
  if (view.soil && view.soil[0]) {
    parts.push('Suelo 0 cm: mínima ' + fmtTemp(view.soil[0].min) + ', máxima ' + fmtTemp(view.soil[0].max) + '.');
  }
  parts.push(
    'Pico de radiación: ' +
      (view.peak_rad == null ? '—' : view.peak_rad + ' W/m²') +
      (view.peak_rad_at ? ' a las ' + hourLabel(view.peak_rad_at) : '') +
      '. El calor se lee por el pico, no se suman los watts.'
  );
  return parts.join(' ');
}

function ensureClimate(data) {
  const climateAnalysis =
    data.climateAnalysis && typeof data.climateAnalysis === 'object' ? Object.assign({}, data.climateAnalysis) : {};
  const prev =
    climateAnalysis.thermalRisk && typeof climateAnalysis.thermalRisk === 'object'
      ? Object.assign({}, climateAnalysis.thermalRisk)
      : {};
  climateAnalysis.thermalRisk = prev;
  return climateAnalysis;
}

function savedResultFrom(lastResult) {
  if (!lastResult || typeof lastResult !== 'object') return null;
  const rows = Array.isArray(lastResult.hourlyRows) && lastResult.hourlyRows.length
    ? lastResult.hourlyRows
    : rowsFromSeries(lastResult.hourlySeries);
  if (!lastResult.meta) return null;
  return Object.assign({}, lastResult, { hourlyRows: rows });
}

async function downloadMyThermalRisk(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const center = climate.projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de descargar la serie de riesgo térmico.' };

  const granularity = normalizeGranularity(params && (params.vista || params.granularity || params.view));
  if (!granularity) return { ok: false, error: 'Di la vista: Hora, Diario, Semanal, Mensual o Anual.' };

  let startDate = isoDate(params && (params.fecha_inicio || params.start_date));
  let endDate = isoDate(params && (params.fecha_fin || params.end_date));
  const defaults = defaultDates(granularity);
  let usedDefaults = false;
  if (granularity === 'yearly' && !startDate && !endDate) {
    startDate = defaults.start;
    endDate = defaults.end;
    usedDefaults = true;
  }
  if (!startDate && !endDate) {
    startDate = defaults.start;
    endDate = defaults.end;
    usedDefaults = true;
  }
  if (startDate && !endDate) endDate = startDate;
  if (!startDate || !endDate) return { ok: false, error: 'Di la fecha de inicio y la fecha de fin.' };
  if (compareIso(startDate, endDate) > 0) {
    return { ok: false, error: 'La fecha de inicio debe ser menor o igual a la fecha de fin.' };
  }
  if (daysBetween(startDate, endDate) > MAX_RANGE_DAYS) {
    return { ok: false, error: 'El rango máximo es de 366 días.' };
  }

  const confirmed = params && (params.confirmar_pronostico === true || params.confirmar_pronostico === 'true');
  const pending = rangeWarnings(granularity, startDate, endDate).filter(function (note) {
    return note.indexOf('pronóstico confiable') >= 0;
  });
  if (pending.length && !confirmed) {
    return {
      ok: false,
      needs_confirm: true,
      error: pending.join(' ') + ' Si el usuario pide seguir, vuelve a llamar con confirmar_pronostico en verdadero.'
    };
  }

  let hourlyRows;
  try {
    hourlyRows = await fetchThermalHourlyRows(center.lat, center.lng, startDate, endDate);
  } catch (err) {
    return { ok: false, error: 'No se pudo descargar la serie de riesgo térmico: ' + (err && err.message ? err.message : String(err)) };
  }
  if (!hourlyRows.length) return { ok: false, error: 'La fuente no trajo horas para ese rango.' };

  const stats = analyzeRows(hourlyRows);
  const periodRows = aggregateByPeriod(hourlyRows, granularity);
  const series = compactSeries(hourlyRows);
  const result = {
    meta: {
      granularity: granularity,
      startDate: startDate,
      endDate: endDate,
      generatedAt: new Date().toISOString(),
      location: { lat: center.lat, lng: center.lng },
      sampleHours: hourlyRows.length,
      soilRefLo: SOIL_REF_LO,
      soilRefHi: SOIL_REF_HI
    },
    periodRows: periodRows,
    stats: screenStats(stats),
    depthEnabled: { soil0: true, soil6: true, soil18: true, soil54: true },
    hourlyRows: null,
    hourlySeries: series,
    seriesStoredLocally: false
  };

  const climateAnalysis = ensureClimate(data);
  climateAnalysis.thermalRisk = {
    rangeState: { granularity: granularity, startDate: startDate, endDate: endDate },
    depthEnabled: result.depthEnabled,
    lastResult: result
  };
  data.climateAnalysis = climateAnalysis;
  let size = guard.assertPayloadSize(data.climateAnalysis, 'climateAnalysis');
  if (!size.ok) {
    const chart = chartPoints(hourlyRows, granularity);
    result.hourlySeries = null;
    result.chartMode = chart.mode;
    result.chartPoints = chart.points;
    result.seriesNote =
      'La serie hora a hora no cupo en el proyecto. Quedó el resumen y la gráfica del periodo. Para volver a ver las curvas, descarga otra vez.';
    climateAnalysis.thermalRisk.lastResult = result;
    data.climateAnalysis = climateAnalysis;
    size = guard.assertPayloadSize(data.climateAnalysis, 'climateAnalysis');
    if (!size.ok) {
      result.chartPoints = dailyChartRows(hourlyRows);
      result.chartMode = 'daily';
      climateAnalysis.thermalRisk.lastResult = result;
      data.climateAnalysis = climateAnalysis;
      size = guard.assertPayloadSize(data.climateAnalysis, 'climateAnalysis');
      if (!size.ok) return size;
    }
  }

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

  const view = buildView(Object.assign({}, result, { hourlyRows: hourlyRows }), saved.row && (saved.row.name || saved.row.title));
  const notes = rangeWarnings(granularity, startDate, endDate);
  return {
    ok: true,
    message:
      summaryMessage(view) +
      (usedDefaults ? ' Se usaron las fechas de la pantalla para esta vista.' : '') +
      (notes.length ? ' ' + notes.join(' ') : '') +
      (result.seriesNote ? ' ' + result.seriesNote : ''),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').THERMAL_VIEW_URI
  };
}

async function showMyThermalRisk(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const last = data.climateAnalysis && data.climateAnalysis.thermalRisk && data.climateAnalysis.thermalRisk.lastResult;
  const saved = savedResultFrom(last);
  if (!saved || (!saved.hourlyRows.length && !(saved.chartPoints && saved.chartPoints.length) && !saved.stats)) {
    return { ok: false, error: 'Todavía no hay una serie de riesgo térmico descargada en este proyecto.' };
  }
  if (!saved.hourlyRows.length && !(saved.chartPoints && saved.chartPoints.length)) {
    return {
      ok: false,
      error: 'El proyecto guarda el resumen, pero la serie hora a hora no está aquí. Vuelve a descargar la serie para ver las gráficas.'
    };
  }
  const view = buildView(saved, loaded.row.name || loaded.row.title);
  return {
    ok: true,
    message: summaryMessage(view) + (view.series_note ? ' ' + view.series_note : ''),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').THERMAL_VIEW_URI
  };
}

module.exports = {
  normalizeGranularity,
  defaultDates,
  analyzeRows,
  aggregateByPeriod,
  compactSeries,
  rowsFromSeries,
  chartPoints,
  buildView,
  fetchThermalHourlyRows,
  downloadMyThermalRisk,
  showMyThermalRisk
};
