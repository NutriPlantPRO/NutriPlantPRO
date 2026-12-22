'use strict';

/**
 * Tiempo actual de Clima.
 * Misma lectura del centro del polígono: momento, lluvia acumulada de hoy y ET₀ de hoy.
 */

const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');

const FETCH_TIMEOUT_MS = 9000;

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

function numOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function round1(value) {
  const n = numOrNull(value);
  return n == null ? null : Math.round(n * 10) / 10;
}

function windDirLabel(deg) {
  const n = numOrNull(deg);
  if (n == null) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round(n / 45) % 8;
  return dirs[idx] + ' (' + Math.round(n) + '°)';
}

async function fetchJson(url, label) {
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
    if (err && err.name === 'AbortError') throw new Error('Tiempo de espera agotado consultando ' + label);
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
  const data = await res.json().catch(function () {
    return null;
  });
  if (!res.ok) {
    const reason = data && (data.reason || data.error);
    throw new Error(reason ? String(reason) : 'Open-Meteo HTTP ' + res.status);
  }
  if (data && data.error) throw new Error(data.reason ? String(data.reason) : 'Open-Meteo rechazó la consulta');
  return data;
}

function computeRollingWindows(daily) {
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
    dateEnd: times.length ? String(times[times.length - 1]) : todayIso(),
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

async function fetchLiveReading(lat, lng) {
  const today = todayIso();
  const start30 = addDaysIso(today, -29);
  const currentUrl =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    encodeURIComponent(lat) +
    '&longitude=' +
    encodeURIComponent(lng) +
    '&current=temperature_2m,relative_humidity_2m,shortwave_radiation,uv_index,dew_point_2m,wind_speed_10m,wind_direction_10m,cloud_cover' +
    '&wind_speed_unit=kmh' +
    '&timezone=auto';
  const dailyUrl =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    encodeURIComponent(lat) +
    '&longitude=' +
    encodeURIComponent(lng) +
    '&start_date=' +
    encodeURIComponent(start30) +
    '&end_date=' +
    encodeURIComponent(today) +
    '&daily=precipitation_sum,et0_fao_evapotranspiration' +
    '&timezone=auto';
  const pair = await Promise.all([fetchJson(currentUrl, 'tiempo actual'), fetchJson(dailyUrl, 'lluvia y ET₀ de hoy')]);
  const cur = pair[0] && pair[0].current;
  if (!cur) throw new Error('Sin lectura actual');
  const daily = pair[1] && pair[1].daily;
  if (!daily || !Array.isArray(daily.time)) throw new Error('Sin datos diarios');
  const rolling = computeRollingWindows(daily);
  const reading = {
    fetchedAt: new Date().toISOString(),
    lat: lat,
    lng: lng,
    temperature: numOrNull(cur.temperature_2m),
    humidity: numOrNull(cur.relative_humidity_2m),
    shortwaveRadiation: numOrNull(cur.shortwave_radiation),
    uvIndex: numOrNull(cur.uv_index),
    dewPoint: numOrNull(cur.dew_point_2m),
    windSpeedKmh: numOrNull(cur.wind_speed_10m),
    windDirection: numOrNull(cur.wind_direction_10m),
    cloudCover: numOrNull(cur.cloud_cover),
    rainTodayMm: rolling.rain_1d != null ? rolling.rain_1d : rolling.rainToday,
    et0TodayMm: rolling.et0_1d != null ? rolling.et0_1d : rolling.et0Today
  };
  return { reading: reading, rolling: rolling };
}

function dayWater(reading, rolling) {
  let rain = reading && reading.rainTodayMm != null ? numOrNull(reading.rainTodayMm) : null;
  let et0 = reading && reading.et0TodayMm != null ? numOrNull(reading.et0TodayMm) : null;
  if (rain == null && rolling) rain = numOrNull(rolling.rain_1d != null ? rolling.rain_1d : rolling.rainToday);
  if (et0 == null && rolling) et0 = numOrNull(rolling.et0_1d != null ? rolling.et0_1d : rolling.et0Today);
  return { rain: rain, et0: et0 };
}

function buildView(reading, rolling, projectName) {
  const r = reading && typeof reading === 'object' ? reading : {};
  const water = dayWater(r, rolling);
  return {
    kind: 'live_weather',
    project: projectName || '',
    lat: numOrNull(r.lat),
    lng: numOrNull(r.lng),
    fetched_at: r.fetchedAt || null,
    temperature_c: numOrNull(r.temperature != null ? r.temperature : r.temperature_2m),
    humidity_pct: numOrNull(r.humidity != null ? r.humidity : r.relative_humidity_2m),
    shortwave_radiation_wm2: numOrNull(r.shortwaveRadiation),
    uv_index: numOrNull(r.uvIndex),
    dew_point_c: numOrNull(r.dewPoint),
    wind_speed_kmh: numOrNull(r.windSpeedKmh),
    wind_direction_deg: numOrNull(r.windDirection),
    wind_direction_label: windDirLabel(r.windDirection),
    cloud_cover_pct: numOrNull(r.cloudCover),
    rain_today_mm: water.rain,
    et0_today_mm: water.et0
  };
}

function fmt(value, digits, unit) {
  const n = numOrNull(value);
  if (n == null) return '—';
  return n.toFixed(digits) + (unit ? ' ' + unit : '');
}

function summaryMessage(view) {
  const coords =
    view.lat != null && view.lng != null ? view.lat.toFixed(5) + ', ' + view.lng.toFixed(5) : '—';
  return (
    'Tiempo actual en ' +
    coords +
    '. Temperatura ' +
    fmt(view.temperature_c, 1, '°C') +
    ', humedad ' +
    fmt(view.humidity_pct, 0, '%') +
    ', radiación ' +
    (view.shortwave_radiation_wm2 == null ? '—' : Math.round(view.shortwave_radiation_wm2) + ' W/m²') +
    ', índice UV ' +
    fmt(view.uv_index, 1, '') +
    ', punto de rocío ' +
    fmt(view.dew_point_c, 1, '°C') +
    ', viento ' +
    fmt(view.wind_speed_kmh, 1, 'km/h') +
    ' ' +
    (view.wind_direction_label || '—') +
    ', nubosidad ' +
    (view.cloud_cover_pct == null ? '—' : Math.round(view.cloud_cover_pct) + ' %') +
    '. Lluvia acumulada de hoy ' +
    fmt(view.rain_today_mm, 1, 'mm') +
    '. ET₀ de hoy ' +
    fmt(view.et0_today_mm, 1, 'mm') +
    '.'
  );
}

async function fetchMyLiveWeather(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const center = climate.projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de obtener la lectura del tiempo actual.' };

  let live;
  try {
    live = await fetchLiveReading(center.lat, center.lng);
  } catch (err) {
    return { ok: false, error: 'No se pudo obtener la lectura del clima: ' + (err && err.message ? err.message : String(err)) };
  }

  const climateAnalysis =
    data.climateAnalysis && typeof data.climateAnalysis === 'object' ? Object.assign({}, data.climateAnalysis) : {};
  climateAnalysis.lastReading = live.reading;
  climateAnalysis.rolling = live.rolling;
  climateAnalysis.lastUpdated = live.reading.fetchedAt;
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

  const view = buildView(live.reading, live.rolling, saved.row && (saved.row.name || saved.row.title));
  return {
    ok: true,
    message: 'Quedó la lectura. ' + summaryMessage(view),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').LIVE_WEATHER_VIEW_URI
  };
}

async function showMyLiveWeather(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const climateAnalysis = data.climateAnalysis && typeof data.climateAnalysis === 'object' ? data.climateAnalysis : {};
  const reading = climateAnalysis.lastReading;
  if (!reading || (reading.temperature == null && reading.fetchedAt == null)) {
    return { ok: false, error: 'Todavía no hay una lectura de tiempo actual en este proyecto. Pide obtener la lectura.' };
  }
  const view = buildView(reading, climateAnalysis.rolling, loaded.row.name || loaded.row.title);
  return {
    ok: true,
    message: summaryMessage(view),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').LIVE_WEATHER_VIEW_URI
  };
}

module.exports = {
  computeRollingWindows,
  windDirLabel,
  buildView,
  fetchLiveReading,
  fetchMyLiveWeather,
  showMyLiveWeather
};
