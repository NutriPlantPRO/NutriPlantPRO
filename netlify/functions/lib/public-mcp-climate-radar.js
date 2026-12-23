'use strict';

/**
 * Clima guardado + Radar satelital (URLs firmadas) para el complemento público.
 * Solo lectura del propio suscriptor.
 */

const RADAR_BUCKET = 'radar-ndvi';
const { fieldReferenceFromEdafico } = require('./radar-soil-moisture-core');
const CLIMATE_MONTH_KEYS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const CLIMATE_MONTH_LABELS = {
  '01': 'Ene',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Abr',
  '05': 'May',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Ago',
  '09': 'Sep',
  '10': 'Oct',
  '11': 'Nov',
  '12': 'Dic'
};
const CLIMATE_HISTORY_YEARS = 4;
const RADAR_SIGN_TTL_SEC = 3600;
const RADAR_DEFAULT_LIMIT = 8;
const RADAR_MAX_LIMIT = 16;

function asNum(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function getClimateYearEntriesFromBlock(block) {
  if (!block || typeof block !== 'object') return [];
  if (block.years && typeof block.years === 'object') {
    return Object.keys(block.years)
      .map((k) => {
        const y = parseInt(k, 10);
        const entry = block.years[k] || {};
        return {
          year: y,
          months: entry.months || {},
          partial: !!entry.partial,
          unavailable: !!entry.unavailable
        };
      })
      .filter((e) => Number.isFinite(e.year))
      .sort((a, b) => a.year - b.year);
  }
  const legacy = [];
  if (block.previousYear != null && block.monthsPrev) {
    legacy.push({ year: block.previousYear, months: block.monthsPrev, partial: false, unavailable: false });
  }
  if (block.currentYear != null && block.monthsCurr) {
    legacy.push({ year: block.currentYear, months: block.monthsCurr, partial: true, unavailable: false });
  }
  return legacy.sort((a, b) => a.year - b.year);
}

function sumClimateMonths(monthsObj, maxMonth) {
  if (!monthsObj || typeof monthsObj !== 'object') return null;
  let t = 0;
  let n = 0;
  CLIMATE_MONTH_KEYS.forEach((k, i) => {
    if (maxMonth != null && i >= maxMonth) return;
    const v = Number(monthsObj[k]);
    if (Number.isFinite(v)) {
      t += v;
      n += 1;
    }
  });
  return n ? round1(t) : null;
}

function climateMonthsToRows(monthsObj, year, maxMonth) {
  if (!monthsObj) return [];
  return CLIMATE_MONTH_KEYS.map((k, i) => {
    if (maxMonth != null && i >= maxMonth) return null;
    const v = monthsObj[k];
    return {
      month: k,
      label: CLIMATE_MONTH_LABELS[k],
      year,
      mm: v != null && Number.isFinite(Number(v)) ? round1(v) : null
    };
  }).filter(Boolean);
}

function summarizeRainfallOrEt0(block, kind) {
  if (!block || typeof block !== 'object' || !block.monthsPrev) {
    return {
      has_data: false,
      message:
        'Sin datos guardados. El usuario debe pulsar «Obtener lluvia y ET₀» en Clima → Lluvia/Riego (hasta ' +
        CLIMATE_HISTORY_YEARS +
        ' años mensuales).'
    };
  }
  const maxMonth = new Date().getMonth() + 1;
  const entries = getClimateYearEntriesFromBlock(block);
  const years = entries.map((entry) => ({
    year: entry.year,
    partial: !!entry.partial,
    unavailable: !!entry.unavailable,
    rows_mm_by_month: climateMonthsToRows(entry.months, entry.year, entry.partial ? maxMonth : 12),
    total_mm: sumClimateMonths(entry.months, entry.partial ? maxMonth : 12)
  }));
  return {
    has_data: true,
    kind,
    unit: block.unit || 'mm',
    fetched_at: block.fetchedAt || null,
    lat: block.lat != null ? block.lat : null,
    lng: block.lng != null ? block.lng : null,
    years_available: years.length,
    years,
    previous_year: block.previousYear,
    current_year: block.currentYear,
    rows_previous_year: climateMonthsToRows(block.monthsPrev, block.previousYear, 12),
    rows_current_year: climateMonthsToRows(block.monthsCurr, block.currentYear, maxMonth),
    monthly_diff_current_vs_previous_mm: block.diff || null,
    total_previous_year_mm: sumClimateMonths(block.monthsPrev, 12),
    total_current_year_partial_mm: sumClimateMonths(block.monthsCurr, maxMonth),
    note:
      'Histórico mensual Open-Meteo (mm/mes). La app guarda hasta ' +
      CLIMATE_HISTORY_YEARS +
      ' años (año en curso parcial).'
  };
}

function summarizeClimateLiveReading(r) {
  if (!r || typeof r !== 'object') {
    return { has_data: false, message: 'Sin lectura de tiempo actual guardada.' };
  }
  return {
    has_data: true,
    fetched_at: r.fetchedAt || null,
    lat: asNum(r.lat),
    lng: asNum(r.lng),
    temperature_c: asNum(r.temperature != null ? r.temperature : r.temperature_2m),
    humidity_pct: asNum(r.humidity != null ? r.humidity : r.relative_humidity_2m),
    shortwave_radiation_wm2: asNum(r.shortwaveRadiation),
    uv_index: asNum(r.uvIndex),
    dew_point_c: asNum(r.dewPoint),
    wind_speed_kmh: asNum(r.windSpeedKmh),
    wind_direction_deg: asNum(r.windDirection),
    cloud_cover_pct: asNum(r.cloudCover),
    rain_today_mm: asNum(r.rainTodayMm != null ? r.rainTodayMm : r.rain_1d),
    et0_today_mm: asNum(r.et0TodayMm != null ? r.et0TodayMm : r.et0_1d),
    note: 'Lectura guardada en Clima → Tiempo actual (Open-Meteo en el centro del polígono).'
  };
}

function summarizeClimateRolling(rolling) {
  if (!rolling || typeof rolling !== 'object') {
    return { has_data: false, message: 'Sin ventanas rodantes 1/7/30 d.' };
  }
  return {
    has_data: true,
    fetched_at: rolling.fetchedAt || null,
    et0_1d_mm: asNum(rolling.et0_1d != null ? rolling.et0_1d : rolling.et0Today),
    rain_1d_mm: asNum(rolling.rain_1d != null ? rolling.rain_1d : rolling.rainToday),
    et0_7d_mm: asNum(rolling.et0_7d),
    rain_7d_mm: asNum(rolling.rain_7d),
    et0_30d_mm: asNum(rolling.et0_30d),
    rain_30d_mm: asNum(rolling.rain_30d),
    note: 'Sumas acumuladas Open-Meteo (referencia satélite) para balance hídrico.'
  };
}

function summarizeIrrigationQuickCalc(iqc, rolling) {
  if (!iqc || typeof iqc !== 'object') {
    return { has_data: false, message: 'Sin calculadora de balance hídrico guardada.' };
  }
  const periodDays = iqc.periodDays === 1 || iqc.periodDays === 30 ? iqc.periodDays : 7;
  const kc = asNum(iqc.kc);
  let et0 = null;
  let rain = null;
  let et0Source = null;
  let rainSource = null;
  const roll = rolling && typeof rolling === 'object' ? rolling : null;
  if (iqc.useManualEt0 && iqc.manualEt0 != null) {
    et0 = round1(Number(iqc.manualEt0));
    et0Source = 'campo';
  } else if (roll) {
    if (periodDays === 1) et0 = asNum(roll.et0_1d != null ? roll.et0_1d : roll.et0Today);
    else if (periodDays === 30) et0 = asNum(roll.et0_30d);
    else et0 = asNum(roll.et0_7d);
    if (et0 != null) et0Source = 'satélite';
  }
  if (iqc.macroTunnelNoRain) {
    rain = 0;
    rainSource = 'macrotúnel';
  } else if (iqc.useManualRain && iqc.manualRain != null) {
    rain = round1(Number(iqc.manualRain));
    rainSource = 'campo';
  } else if (roll) {
    if (periodDays === 1) rain = asNum(roll.rain_1d != null ? roll.rain_1d : roll.rainToday);
    else if (periodDays === 30) rain = asNum(roll.rain_30d);
    else rain = asNum(roll.rain_7d);
    if (rain != null) rainSource = 'satélite';
  }
  const etc = et0 != null && kc != null ? round1(et0 * kc) : null;
  let irrigationMm = null;
  const irrVal = asNum(iqc.irrigationValue != null ? iqc.irrigationValue : iqc.irrigationM3);
  const irrUnit = iqc.irrigationUnit === 'm3' ? 'm3' : 'mm';
  const irrigatedHa = asNum(iqc.irrigatedAreaHa != null ? iqc.irrigatedAreaHa : iqc.irrigatedHa);
  const cropHa = asNum(iqc.cropAreaHa != null ? iqc.cropAreaHa : iqc.cropHa);
  if (irrVal != null && irrVal >= 0) {
    if (irrUnit === 'm3') {
      if (irrigatedHa != null && irrigatedHa > 0) irrigationMm = round1(irrVal / (irrigatedHa * 10));
    } else {
      irrigationMm = round1(irrVal);
    }
  }
  const deficitClimate = et0 != null && rain != null ? round1(et0 - rain) : null;
  const deficitCrop = etc != null && rain != null ? round1(etc - rain) : null;
  const cHa = cropHa != null && cropHa > 0 ? cropHa : 1;
  const iHa = irrigatedHa != null && irrigatedHa > 0 ? irrigatedHa : cHa;
  const irrMmBal = irrigationMm != null ? irrigationMm : 0;
  const balance =
    deficitCrop != null
      ? round1((deficitCrop * 10 * cHa - irrMmBal * 10 * iHa) / (cHa * 10))
      : null;
  return {
    has_data: true,
    crop_name: iqc.cropName || iqc.crop || null,
    period_days: periodDays,
    kc,
    etc_mm: etc,
    et0_mm: et0,
    et0_source: et0Source,
    rain_mm: rain,
    rain_source: rainSource,
    deficit_climate_mm: deficitClimate,
    deficit_crop_mm: deficitCrop,
    irrigation_mm: irrigationMm,
    irrigation_input: irrVal,
    irrigation_unit: irrUnit,
    balance_mm: balance,
    crop_area_ha: cropHa,
    irrigated_area_ha: irrigatedHa,
    note: 'Calculadora balance hídrico (Clima → Lluvia y ET₀). Estimación; decide el agrónomo.'
  };
}

function summarizeClimateAnalysis(ca) {
  if (!ca || typeof ca !== 'object') {
    return {
      has_data: false,
      message: 'Sin Clima guardado (climateAnalysis).'
    };
  }
  const hasRain = !!(ca.rainfall && ca.rainfall.monthsPrev);
  const hasEt0 = !!(ca.et0 && ca.et0.monthsPrev);
  const hasLive = !!(ca.lastReading && (ca.lastReading.fetchedAt || ca.lastReading.temperature != null));
  const hasIrr = !!(ca.irrigationQuickCalc && typeof ca.irrigationQuickCalc === 'object');
  const hasRolling = !!(ca.rolling && typeof ca.rolling === 'object');
  const rolling = summarizeClimateRolling(ca.rolling);
  const iqc = summarizeIrrigationQuickCalc(ca.irrigationQuickCalc, ca.rolling);
  const live = summarizeClimateLiveReading(ca.lastReading);
  const rain = summarizeRainfallOrEt0(ca.rainfall, 'precipitation');
  const et0 = summarizeRainfallOrEt0(ca.et0, 'et0_fao');

  const chart_elements = [];
  function pushMetric(id, label, lab, unit, group) {
    if (lab == null) return;
    chart_elements.push({
      id: id,
      label: label,
      lab: lab,
      ideal: null,
      unit: unit,
      dop_or_diff_pct: null,
      status: null,
      group: group
    });
  }
  if (rolling && rolling.has_data) {
    pushMetric('et0_7d', 'ET₀ 7 d', rolling.et0_7d_mm, 'mm', 'rolling');
    pushMetric('rain_7d', 'Lluvia 7 d', rolling.rain_7d_mm, 'mm', 'rolling');
    pushMetric('et0_30d', 'ET₀ 30 d', rolling.et0_30d_mm, 'mm', 'rolling');
    pushMetric('rain_30d', 'Lluvia 30 d', rolling.rain_30d_mm, 'mm', 'rolling');
  }
  if (iqc && iqc.has_data) {
    pushMetric('kc', 'Kc', iqc.kc, null, 'balance');
    pushMetric('etc', 'ETc', iqc.etc_mm, 'mm', 'balance');
    pushMetric('balance', 'Balance riego', iqc.balance_mm, 'mm', 'balance');
    pushMetric('irrigation', 'Riego', iqc.irrigation_mm, 'mm', 'balance');
  }
  if (live && live.has_data) {
    pushMetric('T', 'Temperatura', live.temperature_c, '°C', 'tiempo_actual');
    pushMetric('HR', 'Humedad relativa', live.humidity_pct, '%', 'tiempo_actual');
    pushMetric('rad', 'Radiación solar', live.shortwave_radiation_wm2, 'W/m²', 'tiempo_actual');
    pushMetric('uv', 'Índice UV', live.uv_index, null, 'tiempo_actual');
    pushMetric('dew', 'Punto de rocío', live.dew_point_c, '°C', 'tiempo_actual');
    pushMetric('wind', 'Viento', live.wind_speed_kmh, 'km/h', 'tiempo_actual');
    pushMetric('cloud', 'Nubosidad', live.cloud_cover_pct, '%', 'tiempo_actual');
    pushMetric('rain_today', 'Lluvia acumulada hoy', live.rain_today_mm, 'mm', 'tiempo_actual');
    pushMetric('et0_today', 'ET₀ hoy', live.et0_today_mm, 'mm', 'tiempo_actual');
  }

  const chart_months = [];
  if (rain && rain.has_data && Array.isArray(rain.rows_current_year)) {
    rain.rows_current_year.forEach((row) => {
      if (!row || row.mm == null) return;
      chart_months.push({
        id: 'rain_' + row.month,
        label: 'Lluvia ' + (row.label || row.month),
        lab: row.mm,
        ideal: null,
        unit: 'mm',
        group: 'rainfall_month'
      });
    });
  }
  if (et0 && et0.has_data && Array.isArray(et0.rows_current_year)) {
    et0.rows_current_year.forEach((row) => {
      if (!row || row.mm == null) return;
      chart_months.push({
        id: 'et0_' + row.month,
        label: 'ET₀ ' + (row.label || row.month),
        lab: row.mm,
        ideal: null,
        unit: 'mm',
        group: 'et0_month'
      });
    });
  }

  return {
    has_data: hasRain || hasEt0 || hasLive || hasIrr || hasRolling,
    last_updated: ca.lastUpdated || null,
    last_tab: ca.lastTab || null,
    rainfall: rain,
    et0: et0,
    rolling_windows: rolling,
    irrigation_quick_calc: iqc,
    tiempo_actual_guardado: live,
    chart_elements,
    chart_months,
    presentation_hint:
      'Didáctico: 1) tablas lluvia/ET₀ por mes, 2) chart_months (selector mes), 3) chart_elements (rolling/balance/tiempo actual). Filtra un mes o una métrica si lo piden. Radar va en detail.radar con links.',
    note:
      'Clima del proyecto (guardado). Lluvia/ET₀ mensual, ventanas 1/7/30 d, balance riego y tiempo actual. Radar satelital va aparte (URLs firmadas). Para satélite en vivo sin guardar: calculate_irrigation_balance / agroclimate_forecast_at_point.'
  };
}

async function signedRadarUrl(supabase, path, ttlSec) {
  if (!path || !supabase) return null;
  const { data, error } = await supabase.storage
    .from(RADAR_BUCKET)
    .createSignedUrl(path, ttlSec == null ? RADAR_SIGN_TTL_SEC : ttlSec);
  if (error || !data || !data.signedUrl) return null;
  return data.signedUrl;
}

function radarPathFromMeta(meta, key) {
  if (!meta || typeof meta !== 'object') return null;
  if (meta[key]) return meta[key];
  const short = key.replace('_storage_path', '');
  if (meta.images && meta.images[short] && meta.images[short].storage_path) {
    return meta.images[short].storage_path;
  }
  return null;
}

async function buildRadarImageSnapshot(supabase, row) {
  if (!row) return null;
  const meta = row.meta || {};
  const ndviPath = row.image_storage_path || radarPathFromMeta(meta, 'ndvi_storage_path');
  const ndmiPath = radarPathFromMeta(meta, 'ndmi_storage_path');
  const ndrePath = radarPathFromMeta(meta, 'ndre_storage_path');
  const rgbPath = radarPathFromMeta(meta, 'rgb_storage_path');
  const [ndviUrl, ndmiUrl, ndreUrl, rgbUrl] = await Promise.all([
    signedRadarUrl(supabase, ndviPath),
    signedRadarUrl(supabase, ndmiPath),
    signedRadarUrl(supabase, ndrePath),
    signedRadarUrl(supabase, rgbPath)
  ]);
  const loc = meta.location_snapshot || null;
  return {
    id: row.id,
    created_at: row.created_at,
    month_key: row.month_key,
    kind: meta.lectura ? 'lectura_satelital' : 'pilot',
    sentinel_period: {
      from: meta.date_start || null,
      to: meta.date_end || null
    },
    source: meta.source || 'COPERNICUS/S2_SR_HARMONIZED',
    area_hectares: loc && loc.area_hectares != null ? loc.area_hectares : null,
    location_center: loc && loc.center ? loc.center : null,
    images: {
      ndvi: {
        label: 'NDVI — vigor vegetativo relativo',
        signed_url: ndviUrl,
        legend: 'Relativo al predio/fecha: verde = mayor vigor; rojo/naranja = menor.'
      },
      ndmi: {
        label: 'NDMI — humedad del dosel',
        signed_url: ndmiUrl,
        legend: 'Relativo al predio/fecha: verde/azul = mayor humedad; marrón = menor.'
      },
      ndre: {
        label: 'NDRE — clorofila / dosel',
        signed_url: ndreUrl,
        legend: 'Relativo al predio/fecha: verde/teal = mayor; rojo/ámbar = menor.'
      },
      rgb: {
        label: 'RGB — natural',
        signed_url: rgbUrl,
        legend: 'Verde≈planta; rojo/café≈suelo (no escala Menor/Mayor).'
      }
    },
    urls_expire_in_seconds: RADAR_SIGN_TTL_SEC,
    note: 'URLs firmadas (~1 h). Para mostrar la imagen en el chat, usa show_my_radar_image. No analices píxeles.'
  };
}

function radarHistoryMeta(row) {
  const meta = (row && row.meta) || {};
  const loc = meta.location_snapshot || null;
  return {
    id: row.id,
    created_at: row.created_at,
    month_key: row.month_key,
    kind: meta.lectura ? 'lectura_satelital' : 'pilot',
    sentinel_period: { from: meta.date_start || null, to: meta.date_end || null },
    has_ndvi: !!row.image_storage_path,
    has_ndmi: !!radarPathFromMeta(meta, 'ndmi_storage_path'),
    has_ndre: !!radarPathFromMeta(meta, 'ndre_storage_path'),
    has_rgb: !!radarPathFromMeta(meta, 'rgb_storage_path'),
    area_hectares: loc && loc.area_hectares != null ? loc.area_hectares : null,
    location_center: loc && loc.center ? loc.center : null
  };
}

/**
 * Lista imágenes Radar del proyecto del usuario y firma URLs.
 * Por defecto firma cada imagen reciente (cap); request_id firma solo esa.
 */
async function readReliefLinks(supabase, userId, projectId) {
  const slope = await signedRadarUrl(supabase, String(userId) + '/' + String(projectId) + '/dem_slope.png');
  const elev = await signedRadarUrl(supabase, String(userId) + '/' + String(projectId) + '/dem_elev.png');
  return {
    has_relief: !!slope,
    slope_url: slope,
    elev_url: elev
  };
}

async function readPendingRadarImage(supabase, userId, projectId) {
  try {
    const jobs = require('./radar-pilot-job');
    return await jobs.getPendingPilotJobForStatus(supabase, userId, projectId);
  } catch (e) {
    return null;
  }
}

async function readSoilMoistureForSubscriber(supabase, userId, projectId) {
  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, image_storage_path, meta')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) return { has_data: false, error: error.message };
  const done = (data || []).filter(function (row) {
    return row && row.meta && row.meta.soil_moisture && row.meta.status === 'done' && row.image_storage_path;
  });
  if (!done.length) {
    return {
      has_data: false,
      message: 'Sin humedad en suelo guardada. El usuario la genera en Radar Satelital → Humedad en suelo.'
    };
  }
  const latest = done[0];
  const meta = latest.meta || {};
  const hourly = meta.hourly || {};
  const lastIdx = Array.isArray(hourly.time) ? hourly.time.length - 1 : -1;
  function lastPct(key) {
    const arr = hourly.series && hourly.series[key];
    const v = lastIdx >= 0 && arr ? Number(arr[lastIdx]) : NaN;
    return Number.isFinite(v) ? Math.round(v * 1000) / 10 : null;
  }
  return {
    has_data: true,
    downloads: done.length,
    latest_id: latest.id,
    window_start: meta.window_start || null,
    window_end: meta.window_end || null,
    pass_count: meta.pass_count || (Array.isArray(meta.passes) ? meta.passes.length : 0),
    pass_dates: (meta.passes || []).map(function (p) { return p && p.datetime ? String(p.datetime).slice(0, 10) : null; }).filter(Boolean),
    latest_volumetric_pct: {
      '0-1 cm': lastPct('sm_0_1'),
      '1-3 cm': lastPct('sm_1_3'),
      '3-9 cm': lastPct('sm_3_9'),
      '9-27 cm': lastPct('sm_9_27')
    },
    field_reference: await readSoilMoistureFieldReference(supabase, userId, projectId),
    note: 'La gráfica es humedad volumétrica de referencia de la región, en el centro del predio, hora por hora. Los mapas Sentinel-1 son humedad relativa de la superficie en cada pasada. No son la misma medida. Si hay Radar Edáfico guardado, field_reference trae capacidad de campo, punto de marchitez y la zona objetivo 40–60% del agua útil del estrato 15–30 cm. La franja tenue es el agua útil y la verde más oscura es esa zona objetivo. Se leen con la línea de 9–27 cm. request_id de una descarga anterior se consulta en la plataforma.'
  };
}

async function readSoilMoistureFieldReference(supabase, userId, projectId) {
  const { data, error } = await supabase
    .from('projects')
    .select('data')
    .eq('id', projectId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return { available: false };
  return fieldReferenceFromEdafico(data.data && data.data.radarEdafico);
}

async function buildSubscriberRadar(supabase, userId, projectId, params) {
  if (!supabase || !userId || !projectId) {
    return { has_data: false, message: 'Sin contexto para Radar.' };
  }
  const limit = Math.min(
    Math.max(parseInt((params && (params.radar_limit || params.history_limit)) || RADAR_DEFAULT_LIMIT, 10) || RADAR_DEFAULT_LIMIT, 1),
    RADAR_MAX_LIMIT
  );
  const requestId = String((params && (params.request_id || params.radar_request_id)) || '').trim();

  const { data, error } = await supabase
    .from('radar_requests')
    .select('id, created_at, month_key, image_storage_path, meta')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .not('image_storage_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return { has_data: false, error: 'radar_requests: ' + error.message };
  }
  const rows = (data || []).filter(function (row) {
    return !(row && row.meta && row.meta.soil_moisture);
  });
  const soilMoisture = await readSoilMoistureForSubscriber(supabase, userId, projectId);
  const pending = await readPendingRadarImage(supabase, userId, projectId);
  const relief = await readReliefLinks(supabase, userId, projectId);
  if (!rows.length) {
    return {
      has_data: !!(relief && relief.has_relief),
      images_count: 0,
      pending_image: pending,
      relief: relief,
      soil_moisture: soilMoisture,
      message: pending
        ? 'La imagen satelital se está generando. Vuelve a leer en unos minutos.'
        : 'Sin imágenes Radar guardadas en este proyecto.',
      note: 'El usuario genera NDVI/NDMI/NDRE/RGB en Radar Satelital (créditos). Humedad en suelo es otra pestaña: gráfica volumétrica de referencia y mapas Sentinel-1. Deep link: sección ubicación/radar del dashboard.'
    };
  }

  let toSign = rows;
  if (requestId) {
    const one = rows.find((r) => String(r.id) === requestId);
    if (!one) {
      const { data: byId, error: e2 } = await supabase
        .from('radar_requests')
        .select('id, created_at, month_key, image_storage_path, meta')
        .eq('id', requestId)
        .eq('user_id', userId)
        .eq('project_id', projectId)
        .not('image_storage_path', 'is', null)
        .maybeSingle();
      if (e2 || !byId) {
        return {
          has_data: true,
          images_count: rows.length,
          history: rows.map(radarHistoryMeta),
          error: 'radar_snapshot_not_found',
          message: 'No se encontró esa imagen. Usa history[].id o omite request_id.'
        };
      }
      toSign = [byId];
    } else {
      toSign = [one];
    }
  }

  const images = [];
  for (let i = 0; i < toSign.length; i++) {
    images.push(await buildRadarImageSnapshot(supabase, toSign[i]));
  }

  const chart_images = images.map((img) => ({
    id: img && img.id,
    label:
      (img && img.sentinel_period && (img.sentinel_period.from || img.sentinel_period.to)
        ? (img.sentinel_period.from || '') + ' → ' + (img.sentinel_period.to || '')
        : img && img.created_at) || img.id,
    kind: img && img.kind,
    area_hectares: img && img.area_hectares,
    layers: img && img.images
      ? ['ndvi', 'ndmi', 'ndre', 'rgb'].filter((k) => img.images[k] && img.images[k].signed_url)
      : [],
    links: img && img.images
      ? {
          ndvi: img.images.ndvi && img.images.ndvi.signed_url,
          ndmi: img.images.ndmi && img.images.ndmi.signed_url,
          ndre: img.images.ndre && img.images.ndre.signed_url,
          rgb: img.images.rgb && img.images.rgb.signed_url
        }
      : null
  }));

  return {
    has_data: true,
    images_count: rows.length,
    signed_count: images.length,
    pending_image: pending,
    relief: relief,
    latest: images[0] || null,
    images,
    history: rows.map(radarHistoryMeta),
    soil_moisture: soilMoisture,
    chart_images,
    presentation_hint:
      'Didáctico: 1) lista chart_images (fecha/periodo + capas), 2) si piden ver NDVI, NDMI, NDRE, RGB, pendiente o altura, llama show_my_radar_image. No analices píxeles. Clima completo va en detail.climate.',
    note:
      'Cada imagen del proyecto trae links firmados NDVI/NDMI/NDRE/RGB (~1 h). Por defecto las más recientes (hasta ' +
      limit +
      '). request_id = una sola. No inventes URLs; no analices píxeles: pasa enlaces + fecha/periodo. ≠ clima Open-Meteo ≠ VPD.'
  };
}

/**
 * Radar Edáfico (SoilGrids) ya guardado en projects.data.radarEdafico.
 * Solo lectura; no consulta SoilGrids.
 */
function periodDays(start, end) {
  const a = Date.parse(String(start || '').slice(0, 10) + 'T12:00:00Z');
  const b = Date.parse(String(end || '').slice(0, 10) + 'T12:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const days = Math.round((b - a) / 86400000) + 1;
  return days > 0 ? days : null;
}

function summarizeLecturaSatelital(location, climateAnalysis) {
  const loc = location && typeof location === 'object' ? location : {};
  let state = loc.lecturaSatelital && typeof loc.lecturaSatelital === 'object' ? loc.lecturaSatelital : null;
  if (state && Array.isArray(state.runs) && state.runs.length) {
    const active =
      state.runs.find(function (run) {
        return run && run.id === state.activeRunId;
      }) || state.runs[0];
    if (active && Array.isArray(active.rows) && active.rows.length) {
      state = Object.assign({}, state, {
        frequency: active.frequency || state.frequency,
        periods: active.periods != null ? active.periods : state.periods,
        endDate: active.endDate || state.endDate,
        rows: active.rows
      });
    }
  }
  const iqc =
    climateAnalysis && climateAnalysis.irrigationQuickCalc && typeof climateAnalysis.irrigationQuickCalc === 'object'
      ? climateAnalysis.irrigationQuickCalc
      : null;
  const kc = iqc ? asNum(iqc.kc) : null;
  const kcCrop = iqc && iqc.cropName ? String(iqc.cropName) : null;
  const kcStage = iqc && iqc.kcStage ? String(iqc.kcStage) : null;
  const area = asNum(loc.areaHectares);
  if (!state || !Array.isArray(state.rows) || !state.rows.length) {
    return {
      has_data: false,
      message: 'Sin Lectura Satelital guardada.',
      kc: kc,
      kc_crop: kcCrop,
      kc_stage: kcStage
    };
  }
  const franjaRaw = asNum(state.franja_pct);
  const franja =
    franjaRaw != null && franjaRaw > 0 ? Math.min(100, Math.max(1, Math.round(franjaRaw))) : null;
  const stripHa = area != null && franja != null ? Math.round(area * franja) / 100 : null;
  const rows = state.rows
    .slice()
    .sort(function (a, b) {
      return (Number(a && a.index) || 0) - (Number(b && b.index) || 0);
    })
    .map(function (r) {
      const row = r && typeof r === 'object' ? r : {};
      const et0 = asNum(row.et0_sum);
      const riegoM3 = asNum(row.riego_m3);
      let riegoMm = asNum(row.riego_mm);
      if (riegoMm == null && riegoM3 != null && stripHa) riegoMm = round1(riegoM3 / (stripHa * 10));
      const rain = asNum(row.rain_sum);
      const hasRain = rain != null;
      const hasRiego = riegoMm != null;
      return {
        index: row.index != null ? row.index : null,
        id: row.index != null ? 'P' + (Number(row.index) + 1) : null,
        request_id: row.request_id || null,
        days: periodDays(row.date_start, row.date_end),
        label: row.label || null,
        date_start: row.date_start || null,
        date_end: row.date_end || null,
        ndvi_mean: asNum(row.ndvi_mean),
        ndmi_mean: asNum(row.ndmi_mean),
        ndre_mean: asNum(row.ndre_mean),
        vpd_mean: asNum(row.vpd_mean),
        vpd_min: asNum(row.vpd_min),
        vpd_max: asNum(row.vpd_max),
        vpd_hours_low: asNum(row.vpd_hours_low),
        vpd_hours_opt: asNum(row.vpd_hours_opt),
        vpd_hours_high: asNum(row.vpd_hours_high),
        et0_mm: et0,
        etc_mm: et0 != null && kc != null ? round1(et0 * kc) : null,
        rain_mm: rain,
        rain_riego_mm: !hasRain && !hasRiego ? null : round1((hasRain ? rain : 0) + (hasRiego ? riegoMm : 0)),
        riego_m3: riegoM3,
        riego_mm: riegoMm,
        status: row.status || null,
        lookback_expanded: !!row.lookback_expanded
      };
    });
  return {
    has_data: true,
    frequency: state.frequency || null,
    periods: state.periods != null ? state.periods : rows.length,
    end_date: state.endDate || null,
    franja_pct: franja,
    predio_ha: area,
    franja_ha: stripHa,
    kc: kc,
    kc_crop: kcCrop,
    kc_stage: kcStage,
    rows: rows,
    chart: {
      labels: rows.map(function (r) {
        return r.label || r.id;
      }),
      lines: {
        ndvi: rows.map(function (r) { return r.ndvi_mean; }),
        ndmi: rows.map(function (r) { return r.ndmi_mean; }),
        ndre: rows.map(function (r) { return r.ndre_mean; }),
        et0_mm: rows.map(function (r) { return r.et0_mm; }),
        etc_mm: rows.map(function (r) { return r.etc_mm; }),
        rain_mm: rows.map(function (r) { return r.rain_mm; }),
        riego_mm: rows.map(function (r) { return r.riego_mm; }),
        rain_riego_mm: rows.map(function (r) { return r.rain_riego_mm; })
      },
      bars: {
        vpd_hours_low: rows.map(function (r) { return r.vpd_hours_low; }),
        vpd_hours_opt: rows.map(function (r) { return r.vpd_hours_opt; }),
        vpd_hours_high: rows.map(function (r) { return r.vpd_hours_high; })
      },
      kc: kc
    },
    note:
      'riego_mm es la lámina en la franja regada. riego_m3 es el mismo riego en volumen de esa franja. 1 mm en la franja = 10 m³ × ha de franja. ETc = ET₀ × Kc. El Kc es el mismo de Clima. Valores en mm y m³ internos. En la gráfica, las barras VPD son el porcentaje de las horas contadas del periodo; cada barra llega a 100%. La tabla sigue en horas.'
  };
}

function buildSubscriberRadarEdafico(projectData, params) {
  const { formatRadarEdaficoForApi } = require('./soilgrids');
  const cache =
    projectData && projectData.radarEdafico && typeof projectData.radarEdafico === 'object'
      ? projectData.radarEdafico
      : null;
  const rawDepth = params && (params.depth || params.profundidad || params.edafico_depth);
  const depth = normalizeEdaficoDepth(rawDepth);
  const formatted = formatRadarEdaficoForApi(cache, { depth: depth || undefined });
  if (!formatted || !formatted.has_data) return formatted;
  const cc = normalizeEdaficoCc(params && (params.cc_kpa || params.cc || params.fc_kpa));
  const viewDepth = depth || '0-5cm';
  formatted.depth = viewDepth;
  formatted.cc_kpa = Number(cc);
  formatted.stratum = buildEdaficoStratum(cache, viewDepth, cc);
  formatted.prefs = readStoredEdaficoPrefs(projectData);
  formatted.root_zone = buildEdaficoRootZone(cache, formatted.prefs, cc, projectData);
  return formatted;
}

function readStoredEdaficoPrefs(projectData) {
  const raw = projectData && projectData.radarEdaficoPrefs;
  const prefs = raw && typeof raw === 'object' ? raw : {};
  const root = Math.round(Number(prefs.root_cm));
  const wet = Math.round(Number(prefs.wet_pct));
  const deplete = Math.round(Number(prefs.deplete_pct));
  return {
    root_cm: Number.isFinite(root) ? Math.max(5, Math.min(200, Math.round(root / 5) * 5)) : 60,
    wet_pct: Number.isFinite(wet) ? Math.max(1, Math.min(100, wet)) : 100,
    deplete_pct: Number.isFinite(deplete) ? Math.max(5, Math.min(95, deplete)) : 50
  };
}

function buildEdaficoProfile(cache) {
  const viz = loadEdaficoViz();
  const depths = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];
  if (!cache || !cache.by_depth) return [];
  return depths
    .filter(function (depth) {
      return cache.by_depth[depth] && cache.by_depth[depth].properties;
    })
    .map(function (depth) {
      const props = cache.by_depth[depth].properties || {};
      const soc = propQ50(props, 'soc');
      const nitrogen = propQ50(props, 'nitrogen');
      return {
        depth: depth,
        ph: propQ50(props, 'phh2o'),
        cec: propQ50(props, 'cec'),
        soc: soc,
        om: viz ? viz.omFromSoc(soc) : null,
        cn: viz ? viz.cnRatio(soc, nitrogen) : null,
        clay: propQ50(props, 'clay'),
        silt: propQ50(props, 'silt'),
        sand: propQ50(props, 'sand'),
        bdod: propQ50(props, 'bdod')
      };
    });
}

function buildEdaficoRootZone(cache, prefs, ccRef, projectData) {
  const viz = loadEdaficoViz();
  if (!cache || !cache.by_depth || !viz) {
    return { ready: false, message: 'La zona radicular todavía no se puede calcular.' };
  }
  const loc = projectData && projectData.location ? projectData.location : {};
  const areaHa = Number(cache.area_ha) || Number(loc.areaHectares) || 0;
  const root = viz.rootZoneStorage(cache, {
    rootCm: prefs.root_cm,
    areaHa: areaHa,
    wetPct: prefs.wet_pct,
    depletePct: prefs.deplete_pct,
    ccRef: ccRef === '10' ? '10' : '33'
  });
  if (!root || !root.layers || !root.layers.length) {
    return {
      ready: false,
      root_cm: prefs.root_cm,
      wet_pct: prefs.wet_pct,
      deplete_pct: prefs.deplete_pct,
      area_ha: areaHa,
      message: 'El agua de la zona radicular todavía se está completando.'
    };
  }
  const thickMm = prefs.root_cm * 10;
  return {
    ready: true,
    root_cm: prefs.root_cm,
    wet_pct: prefs.wet_pct,
    deplete_pct: prefs.deplete_pct,
    area_ha: areaHa,
    cc_kpa: ccRef === '10' ? 10 : 33,
    layers: root.layers,
    lamina_cc_mm: root.lamina_cc_mm,
    lamina_pmp_mm: root.lamina_pmp_mm,
    lamina_au_mm: root.lamina_au_mm,
    lamina_easy_mm: root.lamina_easy_mm,
    m3_ha_cc: root.m3_ha_cc,
    m3_ha_pmp: root.m3_ha_pmp,
    m3_ha_au: root.m3_ha_au,
    m3_ha_easy: root.m3_ha_easy,
    m3_project_au: root.m3_project_au,
    m3_project_easy: root.m3_project_easy,
    cc_vol_pct: thickMm > 0 ? Math.round((root.lamina_cc_mm / thickMm) * 1000) / 10 : null,
    pmp_vol_pct: thickMm > 0 ? Math.round((root.lamina_pmp_mm / thickMm) * 1000) / 10 : null
  };
}

const EDAFICO_DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];

function normalizeEdaficoDepth(raw) {
  const text = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/centimetros|centimetro|cm/g, '')
    .replace(/\s+/g, '');
  if (!text) return '';
  const range = text.match(/(\d+)(?:a|al|-|–|—)(\d+)/);
  const key = range ? range[1] + '-' + range[2] + 'cm' : '';
  if (EDAFICO_DEPTHS.indexOf(key) >= 0) return key;
  const compact = String(raw || '').replace(/\s+/g, '').toLowerCase();
  if (EDAFICO_DEPTHS.indexOf(compact) >= 0) return compact;
  return '';
}

function normalizeEdaficoCc(raw) {
  const n = Number(String(raw == null ? '' : raw).replace(/[^\d.]/g, ''));
  return n === 10 ? '10' : '33';
}

function loadEdaficoViz() {
  if (global.NpEdaficoViz) return global.NpEdaficoViz;
  try {
    require('../../../assets/np-edafico-viz.js');
  } catch (e) {
    return null;
  }
  return global.NpEdaficoViz || null;
}

function propQ50(props, key) {
  const p = props && props[key];
  const n = p && p.q50 != null ? Number(p.q50) : NaN;
  return Number.isFinite(n) ? n : null;
}

function buildEdaficoStratum(cache, depth, ccRef) {
  const block = cache && cache.by_depth && cache.by_depth[depth];
  const props = block && block.properties ? block.properties : null;
  if (!props) {
    return {
      depth: depth,
      ready: false,
      message: 'Ese estrato todavía no está en la consulta guardada.'
    };
  }
  const viz = loadEdaficoViz();
  const sand = propQ50(props, 'sand');
  const silt = propQ50(props, 'silt');
  const clay = propQ50(props, 'clay');
  const derived = block.derived && block.derived.texture ? block.derived.texture : null;
  const classUsda =
    (derived && derived.class_usda) ||
    (viz && sand != null && silt != null && clay != null ? viz.classifyUSDA(sand, silt, clay) : null);
  const cards = [];
  const order = [
    ['phh2o', 'pH'],
    ['cec', 'CIC'],
    ['soc', 'Carbono orgánico'],
    ['om', 'Materia orgánica est.'],
    ['nitrogen', 'Nitrógeno total'],
    ['cn', 'Relación C/N'],
    ['bdod', 'Densidad aparente'],
    ['cfvo', 'Fragmentos gruesos'],
    ['sand', 'Arena'],
    ['silt', 'Limo'],
    ['clay', 'Arcilla']
  ];
  order.forEach(function (item) {
    const key = item[0];
    if (key === 'om') {
      const om = viz ? viz.omFromSoc(propQ50(props, 'soc')) : null;
      if (om == null) return;
      cards.push({ key: key, label: item[1], value: om, unit: '%', note: 'SOC × 1.724' });
      return;
    }
    if (key === 'cn') {
      const cn = viz ? viz.cnRatio(propQ50(props, 'soc'), propQ50(props, 'nitrogen')) : null;
      if (cn == null) return;
      cards.push({ key: key, label: item[1], value: cn, unit: '', note: 'SOC / N total' });
      return;
    }
    const prop = props[key];
    if (!prop || prop.q50 == null) return;
    cards.push({
      key: key,
      label: prop.label || item[1],
      value: prop.q50,
      unit: prop.unit || '',
      q05: prop.q05 != null ? prop.q05 : null,
      q95: prop.q95 != null ? prop.q95 : null
    });
  });
  const hyd = viz ? viz.layerHydraulics(props, depth, ccRef === '10' ? '10' : '33') : null;
  return {
    depth: depth,
    ready: true,
    cards: cards,
    texture: {
      sand: sand,
      silt: silt,
      clay: clay,
      class_usda: classUsda,
      fractions_normalized: !!(derived && derived.fractions_normalized)
    },
    water: {
      cc_kpa: ccRef === '10' ? 10 : 33,
      pmp_kpa: 1500,
      retention: {
        wv0010: propQ50(props, 'wv0010'),
        wv0033: propQ50(props, 'wv0033'),
        wv1500: propQ50(props, 'wv1500')
      },
      hydraulics: hyd,
      pending: !hyd
    }
  };
}

module.exports = {
  summarizeClimateAnalysis,
  summarizeRainfallOrEt0,
  summarizeClimateRolling,
  summarizeIrrigationQuickCalc,
  summarizeClimateLiveReading,
  buildSubscriberRadar,
  readSoilMoistureForSubscriber,
  summarizeLecturaSatelital,
  buildSubscriberRadarEdafico,
  buildEdaficoStratum,
  buildEdaficoRootZone,
  buildEdaficoProfile,
  readStoredEdaficoPrefs,
  normalizeEdaficoDepth,
  normalizeEdaficoCc,
  loadEdaficoViz,
  buildRadarImageSnapshot,
  RADAR_DEFAULT_LIMIT,
  RADAR_SIGN_TTL_SEC
};
