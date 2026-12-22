'use strict';

/**
 * Rendimiento hídrico (ISH) de Clima.
 * Mismas fechas, lluvia y ET₀ del ciclo, Kc compartido, macrotúnel, riego y cálculo que la pantalla.
 */

const path = require('path');
const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');
const radarWrite = require('./public-mcp-radar-write');
const NpIsh = require(path.join(__dirname, '..', '..', '..', 'assets', 'np-ish-core.js'));

const FETCH_TIMEOUT_MS = 10000;
const ARCHIVE_THRESHOLD_DAYS = 92;

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function asBool(value) {
  if (value === true || value === 'true' || value === 'si' || value === 'sí' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 'no' || value === 0 || value === '0') return false;
  return null;
}

function isoDate(value) {
  const s = String(value || '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

function defaultIsh() {
  return {
    cycleStart: null,
    cycleEnd: null,
    fp: 0.25,
    irrigationEffectivePct: 100,
    macroTunnelNoRain: false,
    weeks: [],
    result: null
  };
}

function readIsh(data) {
  const raw =
    data && data.climateAnalysis && data.climateAnalysis.ish && typeof data.climateAnalysis.ish === 'object'
      ? Object.assign({}, defaultIsh(), data.climateAnalysis.ish)
      : defaultIsh();
  raw.fp = raw.fp != null && Number.isFinite(Number(raw.fp)) ? Number(raw.fp) : 0.25;
  raw.irrigationEffectivePct = NpIsh.clampIrrigationEffectivePct(raw.irrigationEffectivePct);
  raw.macroTunnelNoRain = !!raw.macroTunnelNoRain;
  raw.weeks = Array.isArray(raw.weeks) ? raw.weeks : [];
  raw.cycleStart = isoDate(raw.cycleStart);
  raw.cycleEnd = isoDate(raw.cycleEnd);
  return raw;
}

function sharedKc(data) {
  const st = data && data.climateAnalysis && data.climateAnalysis.irrigationQuickCalc;
  if (!st || st.kc == null || !Number.isFinite(Number(st.kc))) return null;
  return Number(st.kc);
}

function faoRows(crop, stage) {
  const listed = radarWrite.listFaoKc({ crop: crop || '', stage: stage || '' });
  if (!crop) return { crops: listed.crops || [], rows: [] };
  return { crops: [], rows: listed.rows || [] };
}

function pickFao(crop, stage) {
  const rows = faoRows(crop, stage).rows;
  if (!rows.length) return { ok: false, error: 'No encontré ese cultivo o esa etapa en la tabla FAO-56.' };
  if (!stage || rows.length > 1) {
    return {
      ok: false,
      needs_stage: true,
      rows: rows,
      error: 'Di la etapa del cultivo. En la tabla FAO cada etapa tiene su Kc.'
    };
  }
  return { ok: true, row: rows[0] };
}

function daysFromToday(startDate, today) {
  const a = new Date(String(today).slice(0, 10) + 'T12:00:00Z');
  const b = new Date(String(startDate).slice(0, 10) + 'T12:00:00Z');
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.floor((a.getTime() - b.getTime()) / 86400000);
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
    '&daily=precipitation_sum,et0_fao_evapotranspiration&timezone=auto';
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
  if (!data || !data.daily || !Array.isArray(data.daily.time)) throw new Error('Sin datos diarios');
  return data.daily;
}

function mergeDaily(a, b) {
  if (!a) return b;
  if (!b) return a;
  const map = {};
  function ingest(daily) {
    const times = daily.time || [];
    const rain = daily.precipitation_sum || [];
    const et0 = daily.et0_fao_evapotranspiration || [];
    for (let i = 0; i < times.length; i += 1) {
      const day = String(times[i]).slice(0, 10);
      map[day] = { rain: rain[i], et0: et0[i] };
    }
  }
  ingest(a);
  ingest(b);
  const keys = Object.keys(map).sort();
  return {
    time: keys,
    precipitation_sum: keys.map(function (k) {
      return map[k].rain;
    }),
    et0_fao_evapotranspiration: keys.map(function (k) {
      return map[k].et0;
    })
  };
}

async function fetchCycleClimate(lat, lng, cycleStart, cycleEnd) {
  const today = todayIso();
  let end = cycleEnd;
  if (end > today) end = today;
  if (cycleStart > end) throw new Error('Rango sin días históricos aún');
  const needsArchive = daysFromToday(cycleStart, today) > ARCHIVE_THRESHOLD_DAYS;
  const recentCutoff = NpIsh.addDaysIso(today, -5);
  if (!needsArchive) return fetchDailyRange(lat, lng, cycleStart, end, false);
  if (end <= recentCutoff) return fetchDailyRange(lat, lng, cycleStart, end, true);
  const archiveEnd = recentCutoff < cycleStart ? cycleStart : recentCutoff;
  let archivePart = null;
  let forecastPart = null;
  if (cycleStart <= archiveEnd) archivePart = await fetchDailyRange(lat, lng, cycleStart, archiveEnd, true);
  const forecastStart = NpIsh.addDaysIso(archiveEnd, 1);
  if (forecastStart && forecastStart <= end) forecastPart = await fetchDailyRange(lat, lng, forecastStart, end, false);
  return mergeDaily(archivePart, forecastPart);
}

function ensureWeeks(ish) {
  if (!ish.cycleStart) return ish;
  const end = ish.cycleEnd || todayIso();
  const valid = NpIsh.validateCycle(ish.cycleStart, end);
  if (!valid.ok) return ish;
  const slots = NpIsh.buildWeekSlots(valid.cycleStart, valid.cycleEnd);
  ish.weeks = NpIsh.mergeWeeksPreserveManual(ish.weeks, slots);
  return ish;
}

function recompute(ish, kc) {
  if (kc == null || !ish.weeks.length) {
    ish.result = null;
    return ish;
  }
  const result = NpIsh.computeIsh({
    weeks: ish.weeks,
    kc: kc,
    fp: ish.fp,
    irrigationEffectivePct: ish.irrigationEffectivePct,
    macroTunnelNoRain: ish.macroTunnelNoRain
  });
  ish.weeks = result.weeks;
  ish.result = result.ok
    ? {
        ish: result.ish,
        sumEtc: result.sumEtc,
        sumPenalty: result.sumPenalty,
        fp: result.fp,
        irrigationEffectivePct: result.irrigationEffectivePct,
        band: result.band,
        updatedAt: result.updatedAt
      }
    : { error: result.error, errorEn: result.errorEn, updatedAt: new Date().toISOString() };
  return ish;
}

function buildView(data, projectName, faoFilter) {
  const ish = readIsh(data);
  const kc = sharedKc(data);
  const filter = faoFilter && typeof faoFilter === 'object' ? faoFilter : {};
  const fao = filter.crop || filter.showAll ? faoRows(filter.crop || '', filter.stage || '') : { crops: [], rows: [] };
  const weeks = (ish.weeks || []).map(function (w, i) {
    return {
      n: i + 1,
      week: String(w.weekStart || '').slice(5) + '→' + String(w.weekEnd || '').slice(5),
      week_start: w.weekStart || '',
      week_end: w.weekEnd || '',
      rain_mm: w.rain_mm,
      rain_used_mm: ish.macroTunnelNoRain ? 0 : w.rain_mm,
      et0_mm: w.et0_mm,
      irrigation_mm: w.irrigation_mm,
      irrigation_m3_ha: w.irrigation_mm != null ? NpIsh.mmToM3PerHa(w.irrigation_mm) : null,
      etc_mm: w.etc_mm,
      deficit_mm: w.deficit_mm,
      excess_mm: w.excess_mm,
      ish_cumulative: w.ish_cumulative,
      yield_relative: w.yield_relative
    };
  });
  const result = ish.result && ish.result.ish != null ? ish.result : null;
  return {
    kind: 'ish_yield',
    title: 'Rendimiento hídrico (ISH)',
    project_name: projectName || '',
    cycle_start: ish.cycleStart,
    cycle_end: ish.cycleEnd,
    cycle_end_label: ish.cycleEnd || 'hoy',
    kc: kc,
    kc_suggested: kc,
    macro_tunnel: ish.macroTunnelNoRain,
    irrigation_effective_pct: ish.irrigationEffectivePct,
    ish: result ? result.ish : null,
    band: result && result.band ? result.band.labelEs : '',
    sum_etc_mm: result ? result.sumEtc : null,
    sum_deficit_mm: result ? result.sumPenalty : null,
    weeks: weeks,
    chart: weeks.map(function (w) {
      return { label: 'S' + w.n, yield_relative: w.yield_relative };
    }),
    fao_crops: fao.crops,
    fao_rows: fao.rows,
    note:
      'ISH = 100 × [1 − Σ déficit / Σ ETc]. El exceso se drena y no baja el índice. El riego cuenta según el % efectivo. 1 mm = 10 m³/ha.'
  };
}

function applyCommon(data, params, options) {
  const opts = options || {};
  const p = params || {};
  const climateAnalysis =
    data.climateAnalysis && typeof data.climateAnalysis === 'object' ? Object.assign({}, data.climateAnalysis) : {};
  const ish = readIsh(data);
  const iqc =
    climateAnalysis.irrigationQuickCalc && typeof climateAnalysis.irrigationQuickCalc === 'object'
      ? Object.assign({}, climateAnalysis.irrigationQuickCalc)
      : {};

  const start = p.fecha_inicio != null ? isoDate(p.fecha_inicio) : null;
  if (p.fecha_inicio != null && !start) return { ok: false, error: 'Di la fecha de inicio como AAAA-MM-DD.' };
  if (start) ish.cycleStart = start;

  if (p.fecha_fin != null && String(p.fecha_fin).trim() !== '') {
    const end = isoDate(p.fecha_fin);
    if (!end) return { ok: false, error: 'Di la fecha de fin como AAAA-MM-DD, o déjala vacía para usar hoy.' };
    ish.cycleEnd = end;
  } else if (p.fecha_fin === '' || p.fecha_fin_hoy === true) {
    ish.cycleEnd = null;
  }

  const macro = asBool(p.macrotunel != null ? p.macrotunel : p.macro_tunel);
  if (macro === true || macro === false) ish.macroTunnelNoRain = macro;

  if (p.riego_efectivo_pct != null || p.porcentaje_efectivo != null) {
    const pct = Number(p.riego_efectivo_pct != null ? p.riego_efectivo_pct : p.porcentaje_efectivo);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { ok: false, error: 'El % efectivo del riego va de 0 a 100.' };
    }
    ish.irrigationEffectivePct = NpIsh.clampIrrigationEffectivePct(pct);
  }

  let kcNote = '';
  const faoCrop = p.fao_cultivo || p.fao_crop || '';
  const faoStage = p.fao_etapa || p.fao_stage || '';
  if (faoCrop) {
    const picked = pickFao(String(faoCrop), faoStage ? String(faoStage) : '');
    if (!picked.ok) return picked;
    const row = picked.row;
    iqc.cropName = row.crop + (row.stage ? ' — ' + row.stage : '');
    iqc.kc = Math.round(Number(row.kcMid) * 100) / 100;
    iqc.kcStage = row.stage || '';
    iqc.kcUpdatedAt = new Date().toISOString();
  } else if (p.kc != null && p.kc !== '') {
    const kc = Number(p.kc);
    if (!Number.isFinite(kc) || kc < 0 || kc > 2) return { ok: false, error: 'El Kc va de 0 a 2.' };
    iqc.kc = kc;
    iqc.kcUpdatedAt = new Date().toISOString();
  } else if (asBool(p.usar_kc_guardado) === true) {
    if (iqc.kc == null || !Number.isFinite(Number(iqc.kc))) {
      return { ok: false, error: 'No hay un Kc guardado en Lluvia/Riego. Dilo o elígelo en la tabla FAO.' };
    }
    kcNote = 'Usé el Kc ya guardado, ' + Number(iqc.kc) + '.';
  }

  if (ish.cycleStart) {
    const end = ish.cycleEnd || todayIso();
    const valid = NpIsh.validateCycle(ish.cycleStart, end);
    if (!valid.ok) return { ok: false, error: valid.error };
    ensureWeeks(ish);
  }

  if (p.semana != null) {
    const idx = Number(p.semana) - 1;
    if (!Number.isInteger(idx) || !ish.weeks[idx]) return { ok: false, error: 'Di el número de semana de la tabla.' };
    if (p.lluvia_mm != null) {
      const rain = Number(p.lluvia_mm);
      if (!Number.isFinite(rain) || rain < 0) return { ok: false, error: 'La lluvia de la semana va en mm.' };
      ish.weeks[idx].rain_mm = Math.round(rain * 10) / 10;
      ish.weeks[idx].rainSource = 'manual';
    }
    if (p.et0_mm != null) {
      const et0 = Number(p.et0_mm);
      if (!Number.isFinite(et0) || et0 < 0) return { ok: false, error: 'La ET₀ de la semana va en mm.' };
      ish.weeks[idx].et0_mm = Math.round(et0 * 10) / 10;
      ish.weeks[idx].et0Source = 'manual';
    }
    if (p.riego_mm != null || p.riego_m3_ha != null) {
      let mm = null;
      if (p.riego_mm != null) mm = Number(p.riego_mm);
      else mm = NpIsh.m3PerHaToMm(Number(p.riego_m3_ha));
      if (!Number.isFinite(mm) || mm < 0) return { ok: false, error: 'El riego de la semana va en mm o en m³/ha.' };
      ish.weeks[idx].irrigation_mm = Math.round(mm * 10) / 10;
      ish.weeks[idx].irrigationSource = 'manual';
    }
  }

  let pullNote = '';
  if (asBool(p.traer_riego) === true) {
    const sug = NpIsh.suggestIrrigationFromBalance(iqc, ish.weeks);
    if (!sug) {
      return {
        ok: false,
        error: 'Para traer el riego, en Lluvia/Riego el periodo debe ser 7 días y debe haber un valor de riego.'
      };
    }
    ish.weeks[sug.weekIndex].irrigation_mm = sug.irrigation_mm;
    ish.weeks[sug.weekIndex].irrigationSource = 'balance';
    pullNote = 'Riego de 7 días aplicado a la semana ' + (sug.weekIndex + 1) + ': ' + sug.irrigation_mm + ' mm.';
  }

  const kc = iqc.kc != null && Number.isFinite(Number(iqc.kc)) ? Number(iqc.kc) : null;
  if (!opts.skipCalc && kc != null && ish.weeks.length) recompute(ish, kc);
  else if (!opts.skipCalc && asBool(p.calcular) === true && kc == null) {
    ish.result = { error: 'Indica Kc para calcular ETc e ISH', updatedAt: new Date().toISOString() };
  }

  climateAnalysis.ish = ish;
  climateAnalysis.irrigationQuickCalc = iqc;
  climateAnalysis.lastUpdated = new Date().toISOString();
  data.climateAnalysis = climateAnalysis;
  return { ok: true, kcNote: kcNote, pullNote: pullNote, kc: kc };
}

async function saveAndView(user, params, data, loaded, extraMessage) {
  const saved = await write.persistProjectRow(
    loaded.supabase,
    user,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    params && params.expected_updated_at
  );
  if (!saved.ok) return saved;
  const savedData = saved.row && saved.row.data ? saved.row.data : data;
  const view = buildView(savedData, saved.row && (saved.row.name || saved.row.title), {
    crop: params && params.buscar_cultivo ? params.buscar_cultivo : '',
    stage: params && params.buscar_etapa ? params.buscar_etapa : '',
    showAll: !!(params && (params.tabla_fao === true || params.tabla_fao === 'true'))
  });
  return {
    ok: true,
    message: extraMessage,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').ISH_VIEW_URI
  };
}

async function fetchMyIshClimate(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const center = climate.projectCenter(data);
  if (!center) return { ok: false, error: 'Guarda el polígono antes de obtener lluvia y ET₀ del ciclo.' };
  const applied = applyCommon(data, params || {}, { skipCalc: true });
  if (!applied.ok) return applied;
  const ish = readIsh(data);
  if (!ish.cycleStart) return { ok: false, error: 'Di la fecha de inicio del ciclo.' };
  const end = ish.cycleEnd || todayIso();
  try {
    const daily = await fetchCycleClimate(center.lat, center.lng, ish.cycleStart, end);
    const slots = NpIsh.buildWeekSlots(ish.cycleStart, end);
    ish.weeks = NpIsh.applySatelliteToWeeks(NpIsh.mergeWeeksPreserveManual(ish.weeks, slots), daily, {
      preserveManual: true
    });
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'No pude traer lluvia y ET₀ del ciclo.' };
  }
  const kc = sharedKc(data);
  const asked =
    params &&
    (params.kc != null || params.usar_kc_guardado || params.fao_cultivo || params.calcular === true || params.calcular === 'true');
  if (kc != null && asked) recompute(ish, kc);
  else ish.result = null;
  data.climateAnalysis.ish = ish;
  const withEt0 = ish.weeks.filter(function (w) {
    return w.et0_mm != null;
  }).length;
  let message =
    'Quedó la lluvia y la ET₀ del ciclo: ' + ish.weeks.length + ' semanas, ET₀ en ' + withEt0 + '/' + ish.weeks.length + '.';
  if (ish.result && ish.result.ish != null) message += ' ISH ' + ish.result.ish + '%.';
  else if (kc != null) message += ' El Kc ya usado es ' + kc + '. ¿Lo uso para calcular el ISH?';
  else message += ' Falta el Kc para calcular el ISH.';
  return saveAndView(gate.userId, params, data, loaded, message);
}

async function updateMyIsh(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  if (!climate.projectCenter(data)) {
    return { ok: false, error: 'Guarda el polígono antes de usar Rendimiento hídrico.' };
  }
  const applied = applyCommon(data, params || {});
  if (!applied.ok) {
    return {
      ok: false,
      error: applied.error,
      fao_rows: applied.rows || [],
      needs_stage: !!applied.needs_stage
    };
  }
  const ish = readIsh(data);
  let message = 'Quedó Rendimiento hídrico.';
  if (applied.kcNote) message += ' ' + applied.kcNote;
  if (applied.pullNote) message += ' ' + applied.pullNote;
  if (ish.result && ish.result.ish != null) message += ' ISH ' + ish.result.ish + '%.';
  else if (applied.kc == null) message += ' Falta el Kc para calcular el ISH.';
  else message += ' Falta lluvia y ET₀ del ciclo, o ET₀ en la tabla, para calcular el ISH.';
  return saveAndView(gate.userId, params, data, loaded, message);
}

async function showMyIsh(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  if (!climate.projectCenter(data)) {
    return { ok: false, error: 'Guarda el polígono antes de ver Rendimiento hídrico.' };
  }
  const view = buildView(data, loaded.row.name || loaded.row.title, {
    crop: params && (params.buscar_cultivo || params.fao_cultivo) ? params.buscar_cultivo || params.fao_cultivo : '',
    stage: params && (params.buscar_etapa || params.fao_etapa) ? params.buscar_etapa || params.fao_etapa : '',
    showAll: !!(params && (params.tabla_fao === true || params.tabla_fao === 'true'))
  });
  return {
    ok: true,
    message:
      view.ish != null
        ? 'Rendimiento hídrico listo para mostrar. ISH ' + view.ish + '%.'
        : 'Rendimiento hídrico listo para mostrar. Todavía no hay ISH calculado.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').ISH_VIEW_URI
  };
}

module.exports = {
  readIsh,
  sharedKc,
  buildView,
  applyCommon,
  fetchMyIshClimate,
  updateMyIsh,
  showMyIsh
};
