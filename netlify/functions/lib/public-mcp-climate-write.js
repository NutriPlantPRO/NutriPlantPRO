'use strict';

/**
 * Estimador ambiental simple de Clima, desde ChatGPT.
 * Misma fórmula y el mismo centro de polígono que la pantalla.
 */

const write = require('./public-mcp-write');

function saturationHumidity(tempC) {
  return 5.018 + 0.32321 * tempC + 0.0081847 * tempC * tempC + 0.00031243 * tempC * tempC * tempC;
}

function vpdSimple(airTemp, humidity) {
  const es = 0.6108 * Math.exp((17.27 * airTemp) / (airTemp + 237.3));
  const ea = es * (humidity / 100);
  const vpd = es - ea;
  const hd = saturationHumidity(airTemp) * ((100 - humidity) / 100);
  return { vpd: parseFloat(vpd.toFixed(2)), hd: parseFloat(hd.toFixed(2)) };
}

function leafTempFromRadiation(airTemp, solarRadiation) {
  const leafTemp = solarRadiation > 200 ? airTemp + ((solarRadiation - 200) * 0.6) / 100 : airTemp;
  return parseFloat(leafTemp.toFixed(1));
}

function vpdAdvanced(airTemp, airHumidity, leafTemp) {
  const esLeaf = 0.6108 * Math.exp((17.27 * leafTemp) / (leafTemp + 237.3));
  const esAir = 0.6108 * Math.exp((17.27 * airTemp) / (airTemp + 237.3));
  const ea = esAir * (airHumidity / 100);
  const vpd = esLeaf - ea;
  const hd = saturationHumidity(leafTemp) - saturationHumidity(airTemp) * (airHumidity / 100);
  return { vpd: parseFloat(vpd.toFixed(2)), hd: parseFloat(hd.toFixed(2)) };
}

function vpdStatus(vpd) {
  if (!Number.isFinite(vpd)) return 'N/D';
  if (vpd < 0.5) return 'Bajo';
  if (vpd <= 1.5) return 'Óptimo';
  return 'Alto';
}

function hdStatus(hd) {
  if (!Number.isFinite(hd)) return 'N/D';
  if (hd < 3) return 'Muy bajo';
  if (hd < 6) return 'Bajo-moderado';
  if (hd < 10) return 'Moderado';
  if (hd <= 15) return 'Alto';
  return 'Muy alto';
}

function projectCenter(data) {
  const loc = data && data.location ? data.location : null;
  if (!loc) return null;
  const center = loc.center;
  if (center) {
    const lat = Number(Array.isArray(center) ? center[0] : center.lat);
    const lng = Number(Array.isArray(center) ? center[1] : center.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat: lat, lng: lng };
  }
  const poly =
    Array.isArray(loc.polygon) && loc.polygon.length >= 3
      ? loc.polygon
      : Array.isArray(loc.coordinates) && loc.coordinates.length >= 3
        ? loc.coordinates
        : null;
  if (!poly) return null;
  let lat = 0;
  let lng = 0;
  let n = 0;
  poly.forEach(function (c) {
    const pLat = Number(Array.isArray(c) ? c[0] : c.lat);
    const pLng = Number(Array.isArray(c) ? c[1] : c.lng);
    if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
      lat += pLat;
      lng += pLng;
      n += 1;
    }
  });
  if (n < 3) return null;
  return { lat: lat / n, lng: lng / n };
}

function readTemperatureC(params) {
  const p = params || {};
  if (p.temperature_c != null && p.temperature_c !== '') return Number(p.temperature_c);
  if (p.temperature_C != null && p.temperature_C !== '') return Number(p.temperature_C);
  if (p.temperature_f != null && p.temperature_f !== '') return ((Number(p.temperature_f) - 32) * 5) / 9;
  if (p.temperature != null && p.temperature !== '') {
    const unit = String(p.temperature_unit || 'C').toUpperCase();
    const n = Number(p.temperature);
    return unit === 'F' ? ((n - 32) * 5) / 9 : n;
  }
  return NaN;
}

function readLeafTemperatureC(params) {
  const p = params || {};
  if (p.leaf_temperature_c != null && p.leaf_temperature_c !== '') return Number(p.leaf_temperature_c);
  if (p.temperatura_hoja_c != null && p.temperatura_hoja_c !== '') return Number(p.temperatura_hoja_c);
  if (p.leaf_temperature_f != null && p.leaf_temperature_f !== '') return ((Number(p.leaf_temperature_f) - 32) * 5) / 9;
  if (p.leaf_temperature != null && p.leaf_temperature !== '') {
    const unit = String(p.temperature_unit || 'C').toUpperCase();
    const n = Number(p.leaf_temperature);
    return unit === 'F' ? ((n - 32) * 5) / 9 : n;
  }
  return NaN;
}

function normalizeAdvancedMode(value) {
  const s = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!s) return '';
  if (s === 'leaf' || s === 'hoja' || s === 'temperatura de hoja' || s.indexOf('hoja') >= 0) return 'leaf';
  if (s === 'radiation' || s === 'radiacion' || s.indexOf('radiacion') >= 0) return 'radiation';
  return '';
}

function viewFromEnvironmental(env, projectName) {
  const e = env && typeof env === 'object' ? env : {};
  const vpd = Number(e.vpd);
  const hd = Number(e.hd);
  return {
    kind: 'environmental',
    title: 'Estimador ambiental simple',
    project_name: projectName || '',
    source: e.source || null,
    temperature_c: Number.isFinite(Number(e.temperature)) ? Number(e.temperature) : null,
    humidity_pct: Number.isFinite(Number(e.humidity)) ? Number(e.humidity) : null,
    leaf_temperature_c: Number.isFinite(Number(e.leafTemperature)) ? Number(e.leafTemperature) : null,
    vpd_kpa: Number.isFinite(vpd) ? vpd : null,
    hd_gm3: Number.isFinite(hd) ? hd : null,
    vpd_status: vpdStatus(vpd),
    hd_status: hdStatus(hd),
    shortwave_radiation_wm2: Number.isFinite(Number(e.shortwaveRadiationWm2)) ? Number(e.shortwaveRadiationWm2) : null,
    uv_index: Number.isFinite(Number(e.uvIndex)) ? Number(e.uvIndex) : null,
    uses_solar: e.environmentalVpdUsesSolar === true,
    bar: {
      min: 0,
      max: 3,
      optimal_min: 0.5,
      optimal_max: 1.5,
      position_pct: Number.isFinite(vpd) ? Math.max(0, Math.min(100, (vpd / 3) * 100)) : null
    }
  };
}

async function saveEnvironmental(loaded, userId, environmental, expectedUpdatedAt) {
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const prev = data.vpdAnalysis && typeof data.vpdAnalysis === 'object' ? Object.assign({}, data.vpdAnalysis) : {};
  if (!Array.isArray(prev.history)) prev.history = [];
  if (!Array.isArray(prev.rangeTables)) prev.rangeTables = [];
  if (!prev.rangeState || typeof prev.rangeState !== 'object') {
    prev.rangeState = { granularity: 'daily', startDate: '', endDate: '' };
  }
  if (!prev.advanced || typeof prev.advanced !== 'object') prev.advanced = {};
  if (prev.currentRangeTable == null) prev.currentRangeTable = null;
  data.vpdAnalysis = Object.assign({}, prev, {
    environmental: environmental,
    lastUpdated: environmental.calculatedAt
  });
  return write.persistProjectRow(
    loaded.supabase,
    userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    expectedUpdatedAt
  );
}

function resultPayload(saved, environmental, message) {
  const view = viewFromEnvironmental(environmental, saved.row && (saved.row.name || saved.row.title));
  return {
    ok: true,
    message: message,
    environmental: environmental,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').VPD_VIEW_URI
  };
}

async function calculateMyEnvironmentalVpd(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  if (!projectCenter(data)) {
    return { ok: false, error: 'Guarda el polígono antes de calcular el VPD del proyecto.' };
  }
  const temperature = readTemperatureC(params);
  const humidity = Number(
    params &&
      (params.humidity_pct != null
        ? params.humidity_pct
        : params.rh_pct != null
          ? params.rh_pct
          : params.humidity)
  );
  if (!Number.isFinite(temperature) || !Number.isFinite(humidity)) {
    return { ok: false, error: 'Di la temperatura del aire y la humedad relativa.' };
  }
  if (humidity < 0 || humidity > 100) {
    return { ok: false, error: 'La humedad relativa va de 0 a 100%.' };
  }
  const results = vpdSimple(temperature, humidity);
  const center = projectCenter(data);
  const environmental = {
    temperature: parseFloat(temperature.toFixed(1)),
    humidity: humidity,
    vpd: results.vpd,
    hd: results.hd,
    calculatedAt: new Date().toISOString(),
    location: { lat: center.lat, lng: center.lng },
    source: 'manual',
    environmentalVpdUsesSolar: false
  };
  const saved = await saveEnvironmental(loaded, gate.userId, environmental, params && params.expected_updated_at);
  if (!saved.ok) return saved;
  return resultPayload(
    saved,
    environmental,
    'Quedó el VPD simple del estimador ambiental: ' + results.vpd + ' kPa.'
  );
}

async function fetchMyEnvironmentalClimate(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const center = projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de obtener el clima.' };
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    encodeURIComponent(center.lat) +
    '&longitude=' +
    encodeURIComponent(center.lng) +
    '&current=temperature_2m,relative_humidity_2m,shortwave_radiation,uv_index';
  let weather;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Open-Meteo HTTP ' + res.status);
    const json = await res.json();
    if (!json || !json.current) throw new Error('Datos de clima no válidos');
    const cur = json.current;
    weather = {
      temperature: Number(cur.temperature_2m),
      humidity: Number(cur.relative_humidity_2m),
      shortwaveRadiation: cur.shortwave_radiation != null ? Number(cur.shortwave_radiation) : null,
      uvIndex: cur.uv_index != null ? Number(cur.uv_index) : null
    };
  } catch (e) {
    return { ok: false, error: 'No se pudo obtener el clima: ' + (e && e.message ? e.message : String(e)) };
  }
  if (!Number.isFinite(weather.temperature) || !Number.isFinite(weather.humidity)) {
    return { ok: false, error: 'El clima no trajo temperatura y humedad.' };
  }
  const useSolar = weather.shortwaveRadiation != null && Number.isFinite(weather.shortwaveRadiation) && weather.shortwaveRadiation >= 0;
  const leafTemp = useSolar ? leafTempFromRadiation(weather.temperature, weather.shortwaveRadiation) : null;
  const results = useSolar
    ? vpdAdvanced(weather.temperature, weather.humidity, leafTemp)
    : vpdSimple(weather.temperature, weather.humidity);
  const environmental = {
    temperature: weather.temperature,
    humidity: weather.humidity,
    vpd: results.vpd,
    hd: results.hd,
    calculatedAt: new Date().toISOString(),
    location: { lat: center.lat, lng: center.lng },
    source: 'api',
    shortwaveRadiationWm2: useSolar ? weather.shortwaveRadiation : undefined,
    uvIndex: Number.isFinite(weather.uvIndex) ? weather.uvIndex : null,
    leafTemperature: useSolar ? leafTemp : undefined,
    environmentalVpdUsesSolar: useSolar
  };
  const saved = await saveEnvironmental(loaded, gate.userId, environmental, params && params.expected_updated_at);
  if (!saved.ok) return saved;
  return resultPayload(
    saved,
    environmental,
    'Quedó el clima del centro del polígono y el VPD del estimador ambiental: ' + results.vpd + ' kPa.'
  );
}

function viewFromAdvanced(adv, projectName) {
  const a = adv && typeof adv === 'object' ? adv : {};
  const vpd = Number(a.vpd);
  const hd = Number(a.hd);
  const leaf =
    a.mode === 'radiation'
      ? Number(a.calculatedLeafTemp)
      : Number(a.leafTemperature);
  return {
    kind: 'advanced',
    title: 'Estimador avanzado',
    project_name: projectName || '',
    source: 'manual',
    mode: a.mode || null,
    temperature_c: Number.isFinite(Number(a.airTemperature)) ? Number(a.airTemperature) : null,
    humidity_pct: Number.isFinite(Number(a.airHumidity)) ? Number(a.airHumidity) : null,
    leaf_temperature_c: Number.isFinite(leaf) ? leaf : null,
    calculated_leaf: a.mode === 'radiation',
    shortwave_radiation_wm2: Number.isFinite(Number(a.solarRadiation)) ? Number(a.solarRadiation) : null,
    vpd_kpa: Number.isFinite(vpd) ? vpd : null,
    hd_gm3: Number.isFinite(hd) ? hd : null,
    vpd_status: vpdStatus(vpd),
    hd_status: hdStatus(hd),
    uses_solar: a.mode === 'radiation',
    bar: {
      min: 0,
      max: 3,
      optimal_min: 0.5,
      optimal_max: 1.5,
      position_pct: Number.isFinite(vpd) ? Math.max(0, Math.min(100, (vpd / 3) * 100)) : null
    }
  };
}

async function calculateMyAdvancedVpd(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const airTemp = readTemperatureC(params);
  const humidity = Number(
    params &&
      (params.humidity_pct != null
        ? params.humidity_pct
        : params.rh_pct != null
          ? params.rh_pct
          : params.humidity)
  );
  if (!Number.isFinite(airTemp) || !Number.isFinite(humidity)) {
    return { ok: false, error: 'Di la temperatura del aire y la humedad relativa.' };
  }
  if (humidity < 0 || humidity > 100) {
    return { ok: false, error: 'La humedad relativa va de 0 a 100%.' };
  }
  const leafGiven = readLeafTemperatureC(params);
  const radiation = Number(
    params &&
      (params.radiacion_wm2 != null
        ? params.radiacion_wm2
        : params.solar_radiation != null
          ? params.solar_radiation
          : params.radiacion)
  );
  let mode = normalizeAdvancedMode(params && (params.modo || params.mode));
  if (!mode) {
    if (Number.isFinite(leafGiven) && Number.isFinite(radiation)) {
      return { ok: false, error: 'Di si el cálculo usa temperatura de hoja o radiación solar.' };
    }
    if (Number.isFinite(leafGiven)) mode = 'leaf';
    else if (Number.isFinite(radiation)) mode = 'radiation';
  }
  if (!mode) {
    return { ok: false, error: 'Di el modo: temperatura de hoja o radiación solar.' };
  }
  let leafTemp = null;
  let calculatedLeafTemp = null;
  let solarRadiation = null;
  if (mode === 'leaf') {
    if (!Number.isFinite(leafGiven)) return { ok: false, error: 'Di la temperatura de hoja.' };
    leafTemp = leafGiven;
  } else {
    if (!Number.isFinite(radiation)) return { ok: false, error: 'Di la radiación solar en W/m².' };
    solarRadiation = radiation;
    calculatedLeafTemp = leafTempFromRadiation(airTemp, solarRadiation);
    leafTemp = calculatedLeafTemp;
  }
  const results = vpdAdvanced(airTemp, humidity, leafTemp);
  const advanced = {
    airTemperature: airTemp,
    airHumidity: humidity,
    mode: mode,
    leafTemperature: mode === 'leaf' ? leafTemp : null,
    solarRadiation: mode === 'radiation' ? solarRadiation : null,
    calculatedLeafTemp: calculatedLeafTemp,
    vpd: results.vpd,
    hd: results.hd,
    calculatedAt: new Date().toISOString()
  };
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const prev = data.vpdAnalysis && typeof data.vpdAnalysis === 'object' ? Object.assign({}, data.vpdAnalysis) : {};
  if (!prev.environmental || typeof prev.environmental !== 'object') prev.environmental = {};
  if (!Array.isArray(prev.history)) prev.history = [];
  if (!Array.isArray(prev.rangeTables)) prev.rangeTables = [];
  data.vpdAnalysis = Object.assign({}, prev, {
    advanced: advanced,
    lastUpdated: advanced.calculatedAt
  });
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
  const view = viewFromAdvanced(advanced, saved.row && (saved.row.name || saved.row.title));
  return {
    ok: true,
    message: 'Quedó el VPD del estimador avanzado: ' + results.vpd + ' kPa.',
    advanced: advanced,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').VPD_VIEW_URI
  };
}

async function showMyAdvancedVpd(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const adv = data.vpdAnalysis && data.vpdAnalysis.advanced ? data.vpdAnalysis.advanced : null;
  if (!adv || adv.vpd == null) {
    return { ok: false, error: 'Todavía no hay VPD del estimador avanzado guardado en este proyecto.' };
  }
  return {
    ok: true,
    message: 'VPD del estimador avanzado listo para mostrar, con la barra de referencia.',
    advanced: adv,
    view: viewFromAdvanced(adv, loaded.row.name || loaded.row.title),
    _uiResourceUri: require('./public-mcp-ui').VPD_VIEW_URI
  };
}

async function showMyEnvironmentalVpd(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const env = data.vpdAnalysis && data.vpdAnalysis.environmental ? data.vpdAnalysis.environmental : null;
  if (!env || env.vpd == null) {
    return { ok: false, error: 'Todavía no hay VPD del estimador ambiental guardado en este proyecto.' };
  }
  return resultPayload(
    { row: loaded.row },
    env,
    'VPD del estimador ambiental listo para mostrar, con la barra de referencia.'
  );
}

module.exports = {
  vpdSimple,
  vpdAdvanced,
  leafTempFromRadiation,
  projectCenter,
  calculateMyEnvironmentalVpd,
  fetchMyEnvironmentalClimate,
  showMyEnvironmentalVpd,
  calculateMyAdvancedVpd,
  showMyAdvancedVpd
};
