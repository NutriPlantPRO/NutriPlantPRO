'use strict';

/**
 * Radar y Lectura Satelital desde ChatGPT.
 * Usa el mismo polígono guardado y las mismas funciones de la página.
 */

const write = require('./public-mcp-write');
const radarCredits = require('./radar-credits');
const { buildLocationSnapshot } = require('./radar-pilot-job');
const faoKc = require('./fao-kc-reference.json');

const PHRASE_RADAR = 'GENERAR RADAR';
const PHRASE_HISTORY = 'GENERAR HISTORICO';
const MAX_LECTURA_RUNS = 8;

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function parseIso(iso) {
  const p = String(iso || '')
    .split('-')
    .map((x) => parseInt(x, 10));
  if (p.length !== 3 || p.some((n) => !Number.isFinite(n))) return null;
  return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
}

function toIso(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const d = parseIso(iso);
  if (!d) return iso;
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

function buildLecturaPeriods(frequency, count, endIso) {
  const today = todayIso();
  const n = Math.min(Math.max(parseInt(count, 10) || 2, 2), 6);
  const end = endIso && endIso <= today ? endIso : today;
  const freq = frequency === 'mensual' ? 'mensual' : 'quincenal';
  const periods = [];
  if (freq === 'mensual') {
    const base = parseIso(end);
    if (!base) return [];
    for (let i = 0; i < n; i++) {
      const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1, 12));
      const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12));
      const startIso = toIso(d);
      const endIsoP = toIso(last) <= today ? toIso(last) : today;
      periods.push({
        index: i,
        frequency: 'mensual',
        date_start: startIso,
        date_end: endIsoP,
        label: startIso.slice(0, 7)
      });
    }
  } else {
    for (let q = 0; q < n; q++) {
      const pEnd = addDays(end, -q * 15);
      const pStart = addDays(pEnd, -14);
      const pEndClamped = pEnd <= today ? pEnd : today;
      periods.push({
        index: q,
        frequency: 'quincenal',
        date_start: pStart,
        date_end: pEndClamped,
        label: pStart + ' – ' + pEndClamped
      });
    }
  }
  return periods;
}

function savedPolygon(row) {
  const loc = row && row.data && row.data.location;
  const snap = buildLocationSnapshot(loc);
  return snap && snap.polygon ? snap.polygon : null;
}

function areaHa(row) {
  const loc = row && row.data && row.data.location;
  const saved = radarCredits.getAreaHectaresFromLocation(loc);
  if (saved != null) return saved;
  const metrics = write.polygonMetrics(loc && loc.polygon);
  return metrics ? metrics.areaHectares : null;
}

async function callRadar(handlerPath, user, body) {
  if (!user || !user.accessToken) {
    return { ok: false, error: 'Sesión NutriPlant requerida. Conecta cuenta.' };
  }
  const mod = require(
    handlerPath === 'pilot'
      ? '../radar-cdse-pilot'
      : handlerPath === 'edafico'
        ? '../radar-edafico'
        : '../radar-ndvi'
  );
  const res = await mod.handler({
    httpMethod: 'POST',
    headers: { authorization: 'Bearer ' + user.accessToken },
    body: JSON.stringify(body || {})
  });
  let data = {};
  try {
    data = JSON.parse((res && res.body) || '{}');
  } catch (e) {
    data = { error: 'Respuesta de radar ilegible.' };
  }
  const status = res && res.statusCode;
  if (status >= 400) {
    return {
      ok: false,
      status: status,
      error: data.message || data.error || 'No se pudo completar el radar.',
      detail: data
    };
  }
  return { ok: true, status: status, data: data };
}

function needPhrase(params, phrase, costText) {
  const checked = write.assertConfirmPhrase(params && params.confirm_phrase, phrase);
  if (checked.ok) return null;
  return {
    ok: false,
    error:
      costText +
      ' Para generarlo, el usuario debe escribir exactamente: «' +
      phrase +
      '». No basta un «sí».',
    confirm_phrase_required: phrase
  };
}

async function generateMyRadarImage(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const polygon = savedPolygon(loaded.row);
  if (!polygon) return { ok: false, error: 'Guarda el predio antes de generar la imagen satelital.' };
  const ha = areaHa(loaded.row);
  const limit = radarCredits.getRadarAreaLimitError(ha);
  if (limit) return { ok: false, error: limit.message };
  const cost = radarCredits.getRadarCreditCostForArea(ha);
  const blockedEarly = needPhrase(
    params,
    PHRASE_RADAR,
    'Generar la imagen satelital de este predio usa ' + cost + (cost === 1 ? ' crédito Radar.' : ' créditos Radar.')
  );
  if (blockedEarly) {
    blockedEarly.credits = cost;
    blockedEarly.area_hectares = ha;
    return blockedEarly;
  }
  const called = await callRadar('pilot', user, {
    polygon: polygon,
    project_id: loaded.row.id,
    async: true,
    max_dim: 512,
    max_scenes: 8
  });
  if (!called.ok) return called;
  return {
    ok: true,
    queued: true,
    message:
      'La imagen satelital quedó encolada. Puede tardar unos minutos. Luego se lee con get_my_project, section radar.',
    credits: cost,
    request: called.data.request || called.data.pending_job || null
  };
}

async function generateMyRadarRelief(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  if (!savedPolygon(loaded.row)) {
    return { ok: false, error: 'Guarda el predio antes de generar el relieve.' };
  }
  const called = await callRadar('ndvi', user, {
    action: 'generate_dem',
    project_id: loaded.row.id
  });
  if (!called.ok) return called;
  return {
    ok: true,
    message: 'Quedó el relieve del predio. Usa 0 créditos Radar.',
    dem: called.data.dem || null,
    cached: !!called.data.cached
  };
}

function riegoByDates(state) {
  const map = {};
  const runs = state && Array.isArray(state.runs) ? state.runs : [];
  runs.forEach(function (run) {
    (run && run.rows ? run.rows : []).forEach(function (row) {
      if (!row || !row.date_start || !row.date_end || row.riego_m3 == null) return;
      map[row.date_start + '|' + row.date_end] = row.riego_m3;
    });
  });
  (state && state.rows ? state.rows : []).forEach(function (row) {
    if (!row || !row.date_start || !row.date_end || row.riego_m3 == null) return;
    map[row.date_start + '|' + row.date_end] = row.riego_m3;
  });
  return map;
}

async function saveLecturaState(loaded, state, expectedUpdatedAt) {
  const latest = await write.loadOwnProject(loaded.row.user_id, loaded.row.id);
  if (latest.ok) loaded = latest;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const loc = Object.assign({}, data.location && typeof data.location === 'object' ? data.location : {});
  loc.lecturaSatelital = state;
  const next = Object.assign({}, data, { location: loc });
  let saved = await write.persistProjectRow(
    loaded.supabase,
    loaded.row.user_id,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    next,
    expectedUpdatedAt
  );
  if (!saved.ok && expectedUpdatedAt && saved.conflict) {
    const again = await write.loadOwnProject(loaded.row.user_id, loaded.row.id);
    if (!again.ok) return saved;
    const fresh = again.row.data && typeof again.row.data === 'object' ? again.row.data : {};
    const freshLoc = Object.assign({}, fresh.location && typeof fresh.location === 'object' ? fresh.location : {});
    freshLoc.lecturaSatelital = state;
    saved = await write.persistProjectRow(
      again.supabase,
      again.row.user_id,
      again.row.id,
      again.row.name,
      again.row.title,
      Object.assign({}, fresh, { location: freshLoc }),
      null
    );
  }
  return saved;
}

function lecturaRowsOf(state) {
  if (!state || typeof state !== 'object') return [];
  if (Array.isArray(state.rows) && state.rows.length) return state.rows;
  const runs = Array.isArray(state.runs) ? state.runs : [];
  const active =
    runs.find(function (run) {
      return run && run.id === state.activeRunId;
    }) || runs[0];
  return active && Array.isArray(active.rows) ? active.rows : [];
}

function lecturaPeriodDates(meta) {
  const start = meta && (meta.period_date_start || meta.date_start);
  const end = meta && (meta.period_date_end || meta.date_end);
  if (!start || !end) return null;
  return { start: String(start).slice(0, 10), end: String(end).slice(0, 10) };
}

function lecturaStateHasRows(state) {
  if (!state || typeof state !== 'object') return false;
  if (Array.isArray(state.rows) && state.rows.length) return true;
  return (
    Array.isArray(state.runs) &&
    state.runs.some(function (run) {
      return run && Array.isArray(run.rows) && run.rows.length;
    })
  );
}

function lecturaStateFromRequests(requests) {
  const jobs = (Array.isArray(requests) ? requests : [])
    .filter(function (row) {
      const meta = row && row.meta;
      return !!(meta && meta.lectura && lecturaPeriodDates(meta));
    })
    .slice()
    .sort(function (a, b) {
      return Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0);
    });
  if (jobs.length < 2) return null;
  const newestTs = Date.parse(jobs[0].created_at || 0);
  const seen = {};
  const batch = [];
  for (let i = 0; i < jobs.length; i++) {
    const ts = Date.parse(jobs[i].created_at || 0);
    if (!Number.isFinite(newestTs) || !Number.isFinite(ts) || newestTs - ts > 10 * 60 * 1000) break;
    const meta = jobs[i].meta || {};
    const dates = lecturaPeriodDates(meta);
    const key =
      meta.period_index != null
        ? 'i' + String(meta.period_index)
        : dates.start + '|' + dates.end;
    if (seen[key]) continue;
    seen[key] = true;
    batch.push(jobs[i]);
    if (batch.length >= 6) break;
  }
  if (batch.length < 2) return null;
  batch.sort(function (a, b) {
    const ai = a.meta && a.meta.period_index != null ? Number(a.meta.period_index) : 0;
    const bi = b.meta && b.meta.period_index != null ? Number(b.meta.period_index) : 0;
    return ai - bi;
  });
  const frequency = batch[0].meta && batch[0].meta.frequency === 'mensual' ? 'mensual' : 'quincenal';
  const rows = batch.map(function (job, idx) {
    const meta = job.meta || {};
    const dates = lecturaPeriodDates(meta);
    const dateStart = dates.start;
    const dateEnd = dates.end;
    return {
      index: meta.period_index != null && Number.isFinite(Number(meta.period_index)) ? Number(meta.period_index) : idx,
      label: meta.period_label || dateStart + ' – ' + dateEnd,
      date_start: dateStart,
      date_end: dateEnd,
      frequency: meta.frequency === 'mensual' ? 'mensual' : frequency,
      request_id: job.id || null,
      status: job.image_storage_path ? 'done' : String(meta.status || 'pending'),
      ndvi_mean: meta.ndvi_mean != null ? meta.ndvi_mean : null,
      ndmi_mean: meta.ndmi_mean != null ? meta.ndmi_mean : null,
      ndre_mean: meta.ndre_mean != null ? meta.ndre_mean : null,
      riego_m3: null,
      riego_mm: null
    };
  });
  const nowIso = new Date().toISOString();
  const createdAt = jobs[0].created_at || nowIso;
  const runId = 'recovered-' + String(createdAt).replace(/[^0-9]/g, '').slice(0, 14);
  let endDate = rows[0].date_end;
  rows.forEach(function (row) {
    if (row.date_end && row.date_end > endDate) endDate = row.date_end;
  });
  return {
    franja_pct: null,
    activeRunId: runId,
    runs: [
      {
        id: runId,
        createdAt: createdAt,
        frequency: frequency,
        periods: rows.length,
        endDate: endDate,
        updatedAt: nowIso,
        rows: rows
      }
    ],
    frequency: frequency,
    periods: rows.length,
    endDate: endDate,
    updatedAt: nowIso,
    rows: rows
  };
}

async function ensureLecturaState(loaded) {
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const loc = data.location && typeof data.location === 'object' ? data.location : {};
  let state =
    loc.lecturaSatelital && typeof loc.lecturaSatelital === 'object'
      ? JSON.parse(JSON.stringify(loc.lecturaSatelital))
      : null;
  const existingRows = lecturaRowsOf(state);
  if (existingRows.length) {
    if (!Array.isArray(state.rows) || !state.rows.length) state.rows = existingRows;
    return { ok: true, loaded: loaded, state: state, recovered: false };
  }
  const { data: requests, error } = await loaded.supabase
    .from('radar_requests')
    .select('id, created_at, image_storage_path, meta')
    .eq('user_id', loaded.row.user_id)
    .eq('project_id', loaded.row.id)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) return { ok: false, error: 'radar_requests: ' + error.message };
  const recovered = lecturaStateFromRequests(requests);
  if (!recovered) return { ok: true, loaded: loaded, state: null, recovered: false };
  const saved = await saveLecturaState(loaded, recovered, null);
  if (!saved.ok) return saved;
  return { ok: true, loaded: { ok: true, supabase: loaded.supabase, row: saved.row }, state: recovered, recovered: true };
}

async function generateMyLecturaSatelital(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const frequencyRaw = String((params && params.frequency) || '')
    .toLowerCase()
    .trim();
  const frequency =
    frequencyRaw === 'mensual' || frequencyRaw === 'mes' || frequencyRaw.indexOf('mensual') >= 0
      ? 'mensual'
      : frequencyRaw === 'quincenal' || frequencyRaw.indexOf('quincen') >= 0
        ? 'quincenal'
        : '';
  if (!frequency) {
    return { ok: false, error: 'Pregunta la frecuencia: quincenal o mensual.' };
  }
  const periodsCount = parseInt(params && params.periods, 10);
  if (!Number.isFinite(periodsCount) || periodsCount < 2 || periodsCount > 6) {
    return { ok: false, error: 'Pregunta el número de periodos: de 2 a 6.' };
  }
  const blockedEarly = needPhrase(
    params,
    PHRASE_HISTORY,
    'Generar el histórico usa créditos Radar, 3 o 4 según el tamaño del predio.'
  );
  if (blockedEarly) return blockedEarly;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const polygon = savedPolygon(loaded.row);
  if (!polygon) return { ok: false, error: 'Guarda el predio antes de generar el histórico.' };
  const ha = areaHa(loaded.row);
  const limit = radarCredits.getRadarAreaLimitError(ha);
  if (limit) return { ok: false, error: limit.message };
  const imageCost = radarCredits.getRadarCreditCostForArea(ha);
  const cost = imageCost >= 2 ? 4 : 3;
  const endDate = params && params.end_date ? String(params.end_date).slice(0, 10) : todayIso();
  const periods = buildLecturaPeriods(frequency, periodsCount, endDate);
  if (periods.length < 2) return { ok: false, error: 'No se pudieron armar los periodos.' };
  const called = await callRadar('pilot', user, {
    lectura: true,
    project_id: loaded.row.id,
    polygon: polygon,
    periods: periods,
    max_dim: 512,
    max_scenes: 6
  });
  if (!called.ok) return called;

  const prev =
    loaded.row.data &&
    loaded.row.data.location &&
    loaded.row.data.location.lecturaSatelital &&
    typeof loaded.row.data.location.lecturaSatelital === 'object'
      ? loaded.row.data.location.lecturaSatelital
      : {};
  const created = Array.isArray(called.data.periods) ? called.data.periods : [];
  const riegoMap = riegoByDates(prev);
  const nowIso = new Date().toISOString();
  const runId = 'mcp-' + nowIso.replace(/[^0-9]/g, '').slice(0, 14);
  const rows = periods.map(function (p) {
    const match =
      created.find(function (c) {
        return Number(c.period_index) === Number(p.index);
      }) || {};
    const riegoPrev = riegoMap[p.date_start + '|' + p.date_end];
    return {
      index: p.index,
      label: p.label,
      date_start: p.date_start,
      date_end: p.date_end,
      frequency: p.frequency,
      request_id: match.id || null,
      status: 'pending',
      riego_m3: riegoPrev != null ? riegoPrev : null,
      riego_mm: null
    };
  });
  const newRun = {
    id: runId,
    createdAt: nowIso,
    frequency: frequency,
    periods: periods.length,
    endDate: endDate <= todayIso() ? endDate : todayIso(),
    updatedAt: nowIso,
    rows: rows
  };
  let runs = Array.isArray(prev.runs) ? prev.runs.slice() : [];
  runs = runs.filter(function (r) {
    return r && r.id !== runId;
  });
  runs.unshift(newRun);
  if (runs.length > MAX_LECTURA_RUNS) runs = runs.slice(0, MAX_LECTURA_RUNS);
  const state = {
    franja_pct: prev.franja_pct != null ? prev.franja_pct : null,
    activeRunId: runId,
    runs: runs,
    frequency: frequency,
    periods: periods.length,
    endDate: newRun.endDate,
    updatedAt: nowIso,
    rows: rows
  };
  const saved = await saveLecturaState(loaded, state, params && params.expected_updated_at);
  if (!saved.ok) {
    return {
      ok: false,
      error:
        'El histórico se encoló, pero no se pudo guardar la tabla en el proyecto: ' + (saved.error || ''),
      queued: true,
      periods: created
    };
  }
  return {
    ok: true,
    queued: true,
    credits: cost,
    frequency: frequency,
    end_date: state.endDate,
    periods: rows,
    message:
      'El histórico quedó encolado. Puede tardar unos minutos. Luego llama refresh_my_lectura_satelital y lee get_my_project, section radar.'
  };
}

function polygonCenter(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  let lat = 0;
  let lng = 0;
  polygon.forEach(function (pt) {
    lat += Number(pt[0]);
    lng += Number(pt[1]);
  });
  return { lat: lat / polygon.length, lng: lng / polygon.length };
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function sumFinite(arr) {
  const vals = (arr || []).map(Number).filter((n) => Number.isFinite(n));
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0);
}

function vpdOf(temp, hum) {
  const es = 0.6108 * Math.exp((17.27 * temp) / (temp + 237.3));
  return es - es * (hum / 100);
}

async function fetchJson(url) {
  const res = await fetch(url);
  const data = await res.json().catch(function () {
    return null;
  });
  if (!res.ok || !data) throw new Error('Open-Meteo no disponible');
  return data;
}

async function climateForPeriod(center, startIso, endIso) {
  const q =
    '?latitude=' +
    encodeURIComponent(center.lat) +
    '&longitude=' +
    encodeURIComponent(center.lng) +
    '&start_date=' +
    startIso +
    '&end_date=' +
    endIso +
    '&timezone=auto';
  const daily = await fetchJson(
    'https://archive-api.open-meteo.com/v1/archive' +
      q +
      '&daily=precipitation_sum,et0_fao_evapotranspiration'
  );
  const hourly = await fetchJson(
    'https://archive-api.open-meteo.com/v1/archive' + q + '&hourly=temperature_2m,relative_humidity_2m'
  );
  const rain = sumFinite(daily.daily && daily.daily.precipitation_sum);
  const et0 = sumFinite(daily.daily && daily.daily.et0_fao_evapotranspiration);
  const temps = (hourly.hourly && hourly.hourly.temperature_2m) || [];
  const hums = (hourly.hourly && hourly.hourly.relative_humidity_2m) || [];
  const vpds = [];
  let low = 0;
  let opt = 0;
  let high = 0;
  for (let i = 0; i < temps.length; i++) {
    const temp = Number(temps[i]);
    const hum = Number(hums[i]);
    if (!Number.isFinite(temp) || !Number.isFinite(hum)) continue;
    const v = vpdOf(temp, hum);
    if (!Number.isFinite(v)) continue;
    vpds.push(v);
    if (v < 0.5) low++;
    else if (v <= 1.5) opt++;
    else high++;
  }
  return {
    rain_sum: rain != null ? round1(rain) : null,
    et0_sum: et0 != null ? round1(et0) : null,
    vpd_mean: vpds.length ? Math.round((vpds.reduce((a, b) => a + b, 0) / vpds.length) * 100) / 100 : null,
    vpd_min: vpds.length ? Math.round(Math.min.apply(null, vpds) * 100) / 100 : null,
    vpd_max: vpds.length ? Math.round(Math.max.apply(null, vpds) * 100) / 100 : null,
    vpd_hours_low: vpds.length ? low : null,
    vpd_hours_opt: vpds.length ? opt : null,
    vpd_hours_high: vpds.length ? high : null
  };
}

async function refreshMyLecturaSatelital(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const ensured = await ensureLecturaState(loaded);
  if (!ensured.ok) return ensured;
  const state = ensured.state;
  if (!state || !Array.isArray(state.rows) || !state.rows.length) {
    return { ok: false, error: 'No hay histórico de Lectura Satelital en este proyecto.' };
  }
  loaded.row = ensured.loaded.row;
  loaded.supabase = ensured.loaded.supabase;
  const ids = state.rows.map((r) => r && r.request_id).filter(Boolean);
  let byId = {};
  if (ids.length) {
    const { data, error } = await loaded.supabase
      .from('radar_requests')
      .select('id, image_storage_path, meta')
      .eq('user_id', gate.userId)
      .eq('project_id', loaded.row.id)
      .in('id', ids);
    if (error) return { ok: false, error: 'radar_requests: ' + error.message };
    (data || []).forEach(function (row) {
      byId[String(row.id)] = row;
    });
  }
  let pending = 0;
  state.rows.forEach(function (row) {
    const found = row.request_id ? byId[String(row.request_id)] : null;
    if (!found) return;
    const meta = found.meta || {};
    row.status = found.image_storage_path ? 'done' : String(meta.status || 'pending');
    if (row.status !== 'done' && row.status !== 'error') pending++;
    if (meta.ndvi_mean != null) row.ndvi_mean = meta.ndvi_mean;
    if (meta.ndmi_mean != null) row.ndmi_mean = meta.ndmi_mean;
    if (meta.ndre_mean != null) row.ndre_mean = meta.ndre_mean;
    row.lookback_expanded = !!meta.lookback_expanded;
  });
  const polygon = savedPolygon(loaded.row);
  const center = polygonCenter(polygon);
  if (center && pending === 0) {
    for (let i = 0; i < state.rows.length; i++) {
      const row = state.rows[i];
      if (row.et0_sum != null && row.rain_sum != null && row.vpd_mean != null) continue;
      try {
        const clim = await climateForPeriod(center, row.date_start, row.date_end);
        if (clim.et0_sum != null) row.et0_sum = clim.et0_sum;
        if (clim.rain_sum != null) row.rain_sum = clim.rain_sum;
        if (clim.vpd_mean != null) row.vpd_mean = clim.vpd_mean;
        if (clim.vpd_min != null) row.vpd_min = clim.vpd_min;
        if (clim.vpd_max != null) row.vpd_max = clim.vpd_max;
        row.vpd_hours_low = clim.vpd_hours_low;
        row.vpd_hours_opt = clim.vpd_hours_opt;
        row.vpd_hours_high = clim.vpd_hours_high;
      } catch (e) {
        row.climate_error = 'No se pudo completar el clima de este periodo.';
      }
    }
  }
  state.updatedAt = new Date().toISOString();
  syncActiveLecturaRun(state);
  const saved = await saveLecturaState(loaded, state, params && params.expected_updated_at);
  if (!saved.ok) return saved;
  return {
    ok: true,
    pending: pending,
    message:
      pending > 0
        ? 'Todavía hay periodos en proceso. Vuelve a llamar refresh_my_lectura_satelital en unos minutos.'
        : 'El histórico ya tiene imágenes y clima guardados. Léelo con get_my_project, section radar.',
    lectura: require('./public-mcp-climate-radar').summarizeLecturaSatelital(
      saved.row.data.location,
      saved.row.data.climateAnalysis
    )
  };
}

function findFaoKc(crop, stage) {
  const cropQ = String(crop || '')
    .trim()
    .toLowerCase();
  const stageQ = String(stage || '')
    .trim()
    .toLowerCase();
  if (!cropQ) return [];
  return faoKc.filter(function (row) {
    const cropOk = String(row.crop || '')
      .toLowerCase()
      .indexOf(cropQ) >= 0;
    const stageOk =
      !stageQ ||
      String(row.stage || '')
        .toLowerCase()
        .indexOf(stageQ) >= 0;
    return cropOk && stageOk;
  });
}

function normalizeRadarLayer(raw) {
  const key = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!key) return '';
  if (key === 'ndvi' || key.indexOf('vigor') >= 0) return 'ndvi';
  if (key === 'ndmi' || key.indexOf('humedad') >= 0) return 'ndmi';
  if (key === 'ndre' || key.indexOf('clorofila') >= 0) return 'ndre';
  if (key === 'rgb' || key.indexOf('natural') >= 0) return 'rgb';
  if (key === 'pendiente' || key === 'slope' || key.indexOf('pendiente') >= 0) return 'pendiente';
  if (key === 'altura' || key === 'elev' || key.indexOf('altura') >= 0 || key.indexOf('elevacion') >= 0) return 'altura';
  return '';
}

async function showMySoilMoisture(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const soil = await require('./public-mcp-climate-radar').readSoilMoistureForSubscriber(
    loaded.supabase,
    gate.userId,
    loaded.row.id
  );
  if (!soil || !soil.has_data) {
    return { ok: false, error: (soil && soil.message) || 'Todavía no hay humedad en suelo generada en este proyecto.' };
  }
  return { ok: true, project_id: loaded.row.id, soil_moisture: soil };
}

async function showMyLecturaSatelital(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const ensured = await ensureLecturaState(loaded);
  if (!ensured.ok) return ensured;
  loaded.row = ensured.loaded.row;
  loaded.supabase = ensured.loaded.supabase;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const lectura = require('./public-mcp-climate-radar').summarizeLecturaSatelital(
    data.location,
    data.climateAnalysis
  );
  if (!lectura || !lectura.has_data) {
    return { ok: false, error: 'Todavía no hay Lectura Satelital generada en este proyecto.' };
  }
  const ids = (lectura.rows || []).map(function (row) {
    return row && row.request_id;
  }).filter(Boolean);
  if (ids.length) {
    const climateRadar = require('./public-mcp-climate-radar');
    const { data, error } = await loaded.supabase
      .from('radar_requests')
      .select('id, created_at, month_key, image_storage_path, meta')
      .eq('user_id', gate.userId)
      .eq('project_id', loaded.row.id)
      .in('id', ids);
    if (error) return { ok: false, error: 'radar_requests: ' + error.message };
    const byId = {};
    for (let i = 0; i < (data || []).length; i++) {
      byId[String(data[i].id)] = await climateRadar.buildRadarImageSnapshot(loaded.supabase, data[i]);
    }
    lectura.rows.forEach(function (row) {
      const snap = row && row.request_id ? byId[String(row.request_id)] : null;
      const images = snap && snap.images ? snap.images : null;
      row.images = {
        ndvi: images && images.ndvi ? images.ndvi.signed_url : null,
        ndmi: images && images.ndmi ? images.ndmi.signed_url : null,
        ndre: images && images.ndre ? images.ndre.signed_url : null,
        rgb: images && images.rgb ? images.rgb.signed_url : null
      };
    });
  }
  return {
    ok: true,
    message: 'Lectura Satelital devuelta: tabla por periodo y enlaces de las imágenes. La pantalla no se abre en el chat.',
    lectura: lectura,
    view: lectura,
    _uiResourceUri: require('./public-mcp-ui').LECTURA_VIEW_URI
  };
}

async function showMyRadarImage(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const layer = normalizeRadarLayer(params && (params.layer || params.capa));
  if (!layer) {
    return { ok: false, error: 'Di la capa: ndvi, ndmi, ndre, rgb, pendiente o altura.' };
  }
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const climateRadar = require('./public-mcp-climate-radar');
  const radar = await climateRadar.buildSubscriberRadar(loaded.supabase, gate.userId, loaded.row.id, {
    request_id: params && params.request_id,
    radar_limit: 1
  });
  const projectName = loaded.row.name || loaded.row.title || '';
  let imageUrl = null;
  let label = '';
  let legend = '';
  let period = '';
  if (layer === 'pendiente' || layer === 'altura') {
    const relief = radar && radar.relief ? radar.relief : {};
    imageUrl = layer === 'pendiente' ? relief.slope_url : relief.elev_url;
    label = layer === 'pendiente' ? 'Pendiente del predio' : 'Altura del predio';
    legend = layer === 'pendiente' ? 'Pendiente del terreno dentro del predio.' : 'Altura del terreno dentro del predio.';
  } else {
    const latest = radar && radar.latest ? radar.latest : null;
    const img = latest && latest.images ? latest.images[layer] : null;
    imageUrl = img && img.signed_url ? img.signed_url : null;
    label = img && img.label ? img.label : layer.toUpperCase();
    legend = img && img.legend ? img.legend : '';
    if (latest && latest.sentinel_period) {
      period = [latest.sentinel_period.from, latest.sentinel_period.to].filter(Boolean).join(' → ');
    }
    if (!imageUrl && radar && radar.pending_image) {
      return {
        ok: false,
        error: 'La imagen satelital todavía se está generando. Vuelve a pedirla en unos minutos.',
        pending_image: radar.pending_image
      };
    }
  }
  if (!imageUrl) {
    return {
      ok: false,
      error:
        layer === 'pendiente' || layer === 'altura'
          ? 'Todavía no hay relieve generado para este predio.'
          : 'Todavía no hay imagen satelital generada para este predio.'
    };
  }
  const view = {
    layer: layer,
    label: label,
    legend: legend,
    period: period,
    project_name: projectName,
    image_url: imageUrl
  };
  return {
    ok: true,
    message: 'Imagen ' + label + ' devuelta con su enlace. No se abre en el chat.',
    view: view,
    image_url: imageUrl,
    _uiResourceUri: require('./public-mcp-ui').RADAR_IMAGE_VIEW_URI
  };
}

async function generateMyRadarEdafico(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const climateRadar = require('./public-mcp-climate-radar');
  const depth = climateRadar.normalizeEdaficoDepth(params && (params.depth || params.profundidad));
  if (!depth) {
    return {
      ok: false,
      error: 'Di la profundidad: 0-5, 5-15, 15-30, 30-60, 60-100 o 100-200 cm.'
    };
  }
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  if (!savedPolygon(loaded.row)) {
    return { ok: false, error: 'Guarda el predio antes de consultar el suelo.' };
  }
  const called = await callRadar('edafico', user, {
    action: 'refresh',
    project_id: loaded.row.id,
    force: true
  });
  if (!called.ok) return called;
  const cache = called.data && called.data.cache ? called.data.cache : null;
  const cc = climateRadar.normalizeEdaficoCc(params && (params.cc_kpa || params.cc));
  const stratum = climateRadar.buildEdaficoStratum(cache, depth, cc);
  return {
    ok: true,
    depth: depth,
    cc_kpa: Number(cc),
    from_cache: !!(called.data && called.data.from_cache),
    enrich_pending: !!(called.data && called.data.enrich_pending),
    stratum: stratum,
    message: called.data && called.data.enrich_pending
      ? 'La consulta de suelo quedó guardada. El perfil completo y el agua se terminan en segundo plano. Llama refresh_my_radar_edafico.'
      : 'La consulta de suelo quedó guardada para la profundidad ' + depth + '.'
  };
}

async function refreshMyRadarEdafico(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const climateRadar = require('./public-mcp-climate-radar');
  const depth = climateRadar.normalizeEdaficoDepth(params && (params.depth || params.profundidad)) || '0-5cm';
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const called = await callRadar('edafico', user, {
    action: 'status',
    project_id: loaded.row.id
  });
  if (!called.ok) return called;
  const cache = called.data && called.data.cache ? called.data.cache : null;
  const cc = climateRadar.normalizeEdaficoCc(params && (params.cc_kpa || params.cc));
  const stratum = climateRadar.buildEdaficoStratum(cache, depth, cc);
  const pending = !!(cache && cache.enrich_pending && (!stratum.ready || (stratum.water && stratum.water.pending)));
  return {
    ok: true,
    depth: depth,
    cc_kpa: Number(cc),
    cache_stale: !!(called.data && called.data.cache_stale),
    enrich_pending: pending,
    stratum: stratum,
    message: pending
      ? 'El suelo todavía se está completando. Vuelve a llamar refresh_my_radar_edafico en unos segundos.'
      : stratum.ready
        ? 'El estrato ' + depth + ' ya está listo.'
        : 'Todavía no hay Radar Edáfico guardado.'
  };
}

function edaficoPrefsFromParams(data, params) {
  const climateRadar = require('./public-mcp-climate-radar');
  const prefs = climateRadar.readStoredEdaficoPrefs(data);
  const p = params || {};
  if (p.root_cm != null && p.root_cm !== '') prefs.root_cm = Number(p.root_cm);
  if (p.wet_pct != null && p.wet_pct !== '') prefs.wet_pct = Number(p.wet_pct);
  if (p.deplete_pct != null && p.deplete_pct !== '') prefs.deplete_pct = Number(p.deplete_pct);
  return climateRadar.readStoredEdaficoPrefs({ radarEdaficoPrefs: prefs });
}

async function updateMyRadarEdafico(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const climateRadar = require('./public-mcp-climate-radar');
  const current = climateRadar.readStoredEdaficoPrefs(data);
  const p = params || {};
  if (p.root_cm != null && p.root_cm !== '') {
    const n = Number(p.root_cm);
    if (!Number.isFinite(n) || n < 5 || n > 200 || Math.round(n) % 5 !== 0) {
      return { ok: false, error: 'La profundidad radicular va de 5 a 200 cm, de 5 en 5.' };
    }
    current.root_cm = Math.round(n);
  }
  if (p.wet_pct != null && p.wet_pct !== '') {
    const n = Number(p.wet_pct);
    if (!Number.isFinite(n) || n < 1 || n > 100) {
      return { ok: false, error: 'La superficie de suelo considerada va de 1 a 100%.' };
    }
    current.wet_pct = Math.round(n);
  }
  if (p.deplete_pct != null && p.deplete_pct !== '') {
    const n = Number(p.deplete_pct);
    if (!Number.isFinite(n) || n < 5 || n > 95 || Math.round(n) % 5 !== 0) {
      return { ok: false, error: 'El agotamiento permisible va de 5 a 95%, de 5 en 5.' };
    }
    current.deplete_pct = Math.round(n);
  }
  if (p.root_cm == null && p.wet_pct == null && p.deplete_pct == null) {
    return { ok: false, error: 'Di la profundidad radicular, la superficie de suelo considerada o el agotamiento permisible.' };
  }
  data.radarEdaficoPrefs = current;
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
  const cc = climateRadar.normalizeEdaficoCc(p.cc_kpa || p.cc);
  const cache = data.radarEdafico && typeof data.radarEdafico === 'object' ? data.radarEdafico : null;
  return {
    ok: true,
    prefs: current,
    area_ha: cache && cache.area_ha != null ? cache.area_ha : null,
    root_zone: climateRadar.buildEdaficoRootZone(cache, current, cc, data),
    message:
      'Quedó la zona radicular: ' +
      current.root_cm +
      ' cm, superficie de suelo considerada ' +
      current.wet_pct +
      '%, agotamiento permisible ' +
      current.deplete_pct +
      '%.'
  };
}

async function showMyRadarEdafico(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const climateRadar = require('./public-mcp-climate-radar');
  const depth = climateRadar.normalizeEdaficoDepth(params && (params.depth || params.profundidad)) || '0-5cm';
  const cc = climateRadar.normalizeEdaficoCc(params && (params.cc_kpa || params.cc));
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const cache = data.radarEdafico && typeof data.radarEdafico === 'object' ? data.radarEdafico : null;
  if (!cache || !cache.by_depth) {
    return { ok: false, error: 'Todavía no hay Radar Edáfico consultado en este proyecto.' };
  }
  const stratum = climateRadar.buildEdaficoStratum(cache, depth, cc);
  if (!stratum.ready) {
    return {
      ok: false,
      error: cache.enrich_pending
        ? 'Ese estrato todavía se está completando. Llama refresh_my_radar_edafico y vuelve a mostrar.'
        : 'Ese estrato no está en la consulta guardada.'
    };
  }
  const prefs = edaficoPrefsFromParams(data, params);
  const rootZone = climateRadar.buildEdaficoRootZone(cache, prefs, cc, data);
  const view = {
    project_name: loaded.row.name || loaded.row.title || '',
    depth: depth,
    cc_kpa: Number(cc),
    enrich_pending: !!cache.enrich_pending,
    attribution: cache.attribution || '',
    stratum: stratum,
    prefs: prefs,
    root_zone: rootZone,
    profile: climateRadar.buildEdaficoProfile(cache)
  };
  return {
    ok: true,
    message:
      'Radar Edáfico listo para mostrar: tarjetas, triángulo, barra del estrato ' +
      depth +
      ', zona radicular 0–' +
      prefs.root_cm +
      ' cm y perfil vertical.',
    view: view,
    stratum: stratum,
    root_zone: rootZone,
    _uiResourceUri: require('./public-mcp-ui').EDAFICO_VIEW_URI
  };
}

function syncActiveLecturaRun(state) {
  if (!state || !Array.isArray(state.runs) || !state.runs.length) return state;
  let run = state.runs.find(function (item) {
    return item && item.id === state.activeRunId;
  });
  if (!run) run = state.runs[0];
  if (!run) return state;
  state.activeRunId = run.id;
  run.frequency = state.frequency;
  run.periods = state.periods;
  run.endDate = state.endDate;
  run.updatedAt = state.updatedAt || new Date().toISOString();
  run.rows = state.rows;
  return state;
}

function listFaoKc(params) {
  const crop = params && params.crop ? String(params.crop).trim() : '';
  const stage = params && params.stage ? String(params.stage).trim() : '';
  if (!crop) {
    const crops = [];
    faoKc.forEach(function (row) {
      if (row && row.crop && crops.indexOf(row.crop) < 0) crops.push(row.crop);
    });
    return {
      ok: true,
      crops: crops,
      note: 'Elige un cultivo y una etapa. Al elegir la fila se usa kcMid, el promedio de kcMin y kcMax. Se puede poner otro Kc a mano.'
    };
  }
  const rows = findFaoKc(crop, stage);
  return {
    ok: true,
    count: rows.length,
    rows: rows,
    note: 'Al elegir una fila se usa kcMid, el promedio de kcMin y kcMax. Es referencia FAO-56. Se puede editar.'
  };
}

async function updateMyLecturaSatelital(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const loc = Object.assign({}, data.location && typeof data.location === 'object' ? data.location : {});
  const state =
    loc.lecturaSatelital && typeof loc.lecturaSatelital === 'object'
      ? JSON.parse(JSON.stringify(loc.lecturaSatelital))
      : null;
  if (!state || !Array.isArray(state.rows) || !state.rows.length) {
    return { ok: false, error: 'Primero genera el histórico. Después se ponen franja, riego y Kc.' };
  }
  if (params && params.franja_pct != null) {
    const pct = Math.round(Number(params.franja_pct));
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
      return { ok: false, error: 'franja_pct va de 1 a 100.' };
    }
    state.franja_pct = pct;
  }
  const ha = areaHa(loaded.row);
  const franja = state.franja_pct != null ? Number(state.franja_pct) : null;
  const stripHa = ha != null && franja != null ? (ha * franja) / 100 : null;
  if (params && params.franja_pct != null && stripHa) {
    state.rows.forEach(function (row) {
      if (!row || row.riego_m3 == null) return;
      row.riego_mm = round1(Number(row.riego_m3) / (stripHa * 10));
    });
  }
  const riego = Array.isArray(params && params.riego) ? params.riego : [];
  for (let i = 0; i < riego.length; i++) {
    const item = riego[i] || {};
    const row = state.rows.find(function (r) {
      if (item.index != null) return Number(r.index) === Number(item.index);
      return item.date_start && r.date_start === item.date_start;
    });
    if (!row) return { ok: false, error: 'No está el periodo de riego indicado.' };
    if (item.riego_m3 != null) {
      const m3 = Number(item.riego_m3);
      if (!Number.isFinite(m3) || m3 < 0) return { ok: false, error: 'riego_m3 inválido.' };
      row.riego_m3 = round1(m3);
      row.riego_mm = stripHa ? round1(m3 / (stripHa * 10)) : null;
    } else if (item.riego_mm != null) {
      if (!stripHa) return { ok: false, error: 'Falta el % de franja y el área del predio para pasar mm a m³.' };
      const mm = Number(item.riego_mm);
      if (!Number.isFinite(mm) || mm < 0) return { ok: false, error: 'riego_mm inválido.' };
      row.riego_mm = round1(mm);
      row.riego_m3 = round1(mm * stripHa * 10);
    }
  }
  let kc = params && params.kc != null ? Number(params.kc) : null;
  let kcCrop = params && params.kc_crop ? String(params.kc_crop) : null;
  let kcStage = params && params.kc_stage ? String(params.kc_stage) : null;
  if (kc == null && kcCrop) {
    const matches = findFaoKc(kcCrop, kcStage);
    if (matches.length !== 1) {
      return {
        ok: false,
        error: 'Hay ' + matches.length + ' filas FAO para ese cultivo. Indica la etapa, o el Kc.',
        matches: matches
      };
    }
    kc = matches[0].kcMid;
    kcCrop = matches[0].crop;
    kcStage = matches[0].stage;
  }
  const next = Object.assign({}, data, { location: loc });
  if (kc != null) {
    if (!Number.isFinite(kc) || kc < 0 || kc > 2) return { ok: false, error: 'Kc fuera de rango.' };
    const climate = Object.assign({}, next.climateAnalysis && typeof next.climateAnalysis === 'object' ? next.climateAnalysis : {});
    const iqc = Object.assign(
      {},
      climate.irrigationQuickCalc && typeof climate.irrigationQuickCalc === 'object' ? climate.irrigationQuickCalc : {}
    );
    iqc.kc = Math.round(kc * 100) / 100;
    iqc.kcUpdatedAt = new Date().toISOString();
    if (kcCrop) iqc.cropName = kcCrop;
    if (kcStage) iqc.kcStage = kcStage;
    climate.irrigationQuickCalc = iqc;
    climate.lastUpdated = new Date().toISOString();
    next.climateAnalysis = climate;
  }
  state.updatedAt = new Date().toISOString();
  syncActiveLecturaRun(state);
  loc.lecturaSatelital = state;
  next.location = loc;
  const saved = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    next,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  return {
    ok: true,
    message: 'Quedaron la franja, el riego y el Kc de la Lectura Satelital.',
    lectura: require('./public-mcp-climate-radar').summarizeLecturaSatelital(
      saved.row.data.location,
      saved.row.data.climateAnalysis
    )
  };
}

module.exports = {
  PHRASE_RADAR,
  PHRASE_HISTORY,
  buildLecturaPeriods,
  generateMyRadarImage,
  generateMyRadarRelief,
  generateMyLecturaSatelital,
  refreshMyLecturaSatelital,
  updateMyLecturaSatelital,
  listFaoKc,
  normalizeRadarLayer,
  showMyRadarImage,
  showMySoilMoisture,
  showMyLecturaSatelital,
  generateMyRadarEdafico,
  refreshMyRadarEdafico,
  updateMyRadarEdafico,
  showMyRadarEdafico,
  syncActiveLecturaRun,
  lecturaStateFromRequests,
  lecturaStateHasRows
};
