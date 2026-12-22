'use strict';

/**
 * Calculadora de balance hídrico de Clima → Lluvia/Riego.
 * Periodo, ETo y lluvia activas, valores de campo, cultivo, Kc,
 * almacén de suelo y raíces en superficie.
 */

const write = require('./public-mcp-write');
const climate = require('./public-mcp-climate-write');
const radarWrite = require('./public-mcp-radar-write');

const TEXTURE_CC_PMP = {
  Arena: { ccLo: 5, ccHi: 12, pmpLo: 1, pmpHi: 5 },
  'Arena franca': { ccLo: 8, ccHi: 15, pmpLo: 2, pmpHi: 6 },
  'Franco arenoso': { ccLo: 10, ccHi: 16, pmpLo: 4, pmpHi: 8 },
  Franco: { ccLo: 18, ccHi: 26, pmpLo: 8, pmpHi: 14 },
  'Franco limoso': { ccLo: 24, ccHi: 32, pmpLo: 10, pmpHi: 18 },
  Limo: { ccLo: 26, ccHi: 34, pmpLo: 12, pmpHi: 18 },
  'Franco arcilloso': { ccLo: 28, ccHi: 36, pmpLo: 14, pmpHi: 20 },
  'Franco arcilloso limoso': { ccLo: 30, ccHi: 38, pmpLo: 15, pmpHi: 22 },
  'Franco arcilloso arenoso': { ccLo: 26, ccHi: 34, pmpLo: 12, pmpHi: 18 },
  'Arcilloso limoso': { ccLo: 32, ccHi: 40, pmpLo: 16, pmpHi: 22 },
  'Arcilloso arenoso': { ccLo: 22, ccHi: 30, pmpLo: 10, pmpHi: 16 },
  Arcilla: { ccLo: 34, ccHi: 45, pmpLo: 18, pmpHi: 26 }
};

const TEXTURE_ALIASES = {
  'franco arcillo arenoso': 'Franco arcilloso arenoso',
  'franco arcillo limoso': 'Franco arcilloso limoso',
  'arcilla limosa': 'Arcilloso limoso',
  'arcilla arenosa': 'Arcilloso arenoso',
  'franco arenoso': 'Franco arenoso'
};

function round0(n) {
  return Math.round(Number(n));
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function projectHectares(data) {
  const loc = data && data.location ? data.location : null;
  if (!loc) return null;
  const ha = Number(loc.areaHectares);
  if (Number.isFinite(ha) && ha > 0) return round2(ha);
  const areaM2 = Number(loc.area);
  if (Number.isFinite(areaM2) && areaM2 > 0) return round2(areaM2 / 10000);
  return null;
}

function resolveAreas(state, data) {
  const projectHa = projectHectares(data);
  const cropHa =
    state.cropAreaHa != null && Number.isFinite(Number(state.cropAreaHa)) && Number(state.cropAreaHa) > 0
      ? Number(state.cropAreaHa)
      : projectHa;
  const irrigatedHa =
    state.irrigatedAreaHa != null && Number.isFinite(Number(state.irrigatedAreaHa)) && Number(state.irrigatedAreaHa) > 0
      ? Number(state.irrigatedAreaHa)
      : cropHa;
  return { projectHa: projectHa, cropHa: cropHa, irrigatedHa: irrigatedHa };
}

function irrigationMmFromM3(m3, irrigatedHa) {
  const v = Number(m3);
  if (!Number.isFinite(v) || v < 0) return null;
  if (!Number.isFinite(irrigatedHa) || irrigatedHa <= 0) return null;
  return round1(v / (irrigatedHa * 10));
}

function asBool(value) {
  if (value === true || value === 'true' || value === 'si' || value === 'sí' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 'no' || value === 0 || value === '0') return false;
  return null;
}

function normalizePeriod(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (n === 1 || n === 7 || n === 30) return n;
  const s = fold(value);
  if (s === '1' || s.indexOf('1 dia') >= 0 || s === 'un dia') return 1;
  if (s === '7' || s.indexOf('7 dia') >= 0) return 7;
  if (s === '30' || s.indexOf('30 dia') >= 0) return 30;
  return NaN;
}

function periodLabel(days) {
  return days === 1 ? '1 día' : days === 30 ? '30 días' : '7 días';
}

function normalizeRootReachPct(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return null;
  if (v < 10) return 10;
  if (v > 100) return 100;
  return Math.round(v);
}

function latestSoilAnalysis(data) {
  const list = data && Array.isArray(data.soilAnalyses) ? data.soilAnalyses : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i] && typeof list[i] === 'object') return list[i];
  }
  return null;
}

function latestSoilReachPct(data) {
  const list = data && Array.isArray(data.soilAnalyses) ? data.soilAnalyses : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const a = list[i];
    const r = a && a.fertility ? Number(a.fertility.reachPct) : NaN;
    if (Number.isFinite(r) && r >= 10 && r <= 100) return Math.round(r);
  }
  return null;
}

function matchTexture(value) {
  const key = fold(value);
  if (!key) return null;
  if (TEXTURE_ALIASES[key]) return TEXTURE_ALIASES[key];
  const names = Object.keys(TEXTURE_CC_PMP);
  for (let i = 0; i < names.length; i += 1) {
    if (fold(names[i]) === key) return names[i];
  }
  return null;
}

function textureMid(name) {
  const ref = name && TEXTURE_CC_PMP[name];
  if (!ref) return null;
  return {
    texture: name,
    cc: round1((ref.ccLo + ref.ccHi) / 2),
    pmp: round1((ref.pmpLo + ref.pmpHi) / 2),
    ccLo: ref.ccLo,
    ccHi: ref.ccHi,
    pmpLo: ref.pmpLo,
    pmpHi: ref.pmpHi
  };
}

function numOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function readSoilWaterRef(raw) {
  const src = raw && typeof raw === 'object' ? raw : null;
  if (!src) return null;
  const cc = numOrNull(src.cc);
  const pmp = numOrNull(src.pmp);
  if (cc == null || pmp == null) return null;
  return {
    texture: typeof src.texture === 'string' ? src.texture : '',
    cc: cc,
    pmp: pmp,
    depthCm: numOrNull(src.depthCm),
    theta: numOrNull(src.theta),
    source: typeof src.source === 'string' ? src.source : '',
    ccLo: numOrNull(src.ccLo),
    ccHi: numOrNull(src.ccHi),
    pmpLo: numOrNull(src.pmpLo),
    pmpHi: numOrNull(src.pmpHi)
  };
}

function labSoilNumbers(data) {
  const soil = latestSoilAnalysis(data);
  if (!soil) return null;
  const phys = soil.physical && typeof soil.physical === 'object' ? soil.physical : {};
  const fert = soil.fertility && typeof soil.fertility === 'object' ? soil.fertility : {};
  const cc = numOrNull(phys.fieldCapacity);
  const pmp = numOrNull(phys.wiltingPoint);
  const texture = matchTexture(phys.texturalClass);
  const depth = numOrNull(fert.depthCm);
  return {
    cc: cc,
    pmp: pmp,
    texture: texture,
    textureLabel: phys.texturalClass ? String(phys.texturalClass) : '',
    depthCm: depth != null && depth > 0 ? depth : null
  };
}

function resolveSoilReference(data, state, params) {
  const p = params && typeof params === 'object' ? params : {};
  const saved = readSoilWaterRef(state && state.soilWaterRef);
  const lab = labSoilNumbers(data);
  const userCc = numOrNull(p.cc_pct != null ? p.cc_pct : p.cc);
  const userPmp = numOrNull(p.pmp_pct != null ? p.pmp_pct : p.pmp);
  const userTexture = matchTexture(p.textura || p.texture);
  const userTheta = numOrNull(
    p.humedad_pct != null ? p.humedad_pct : p.theta_pct != null ? p.theta_pct : p.humedad
  );
  const userDepth = numOrNull(p.profundidad_cm != null ? p.profundidad_cm : p.depth_cm);

  let texture = '';
  let cc = null;
  let pmp = null;
  let source = '';
  let ranges = null;

  if (userCc != null && userPmp != null) {
    cc = userCc;
    pmp = userPmp;
    texture = userTexture || (saved && saved.texture) || (lab && lab.texture) || '';
    source = 'usuario';
  } else if (p.textura || p.texture) {
    if (!userTexture) {
      return {
        ok: false,
        error:
          'No reconocí esa textura. Usa Arena, Arena franca, Franco arenoso, Franco, Franco limoso, Limo, Franco arcilloso, Franco arcilloso limoso, Franco arcilloso arenoso, Arcilloso limoso, Arcilloso arenoso o Arcilla.'
      };
    }
    ranges = textureMid(userTexture);
    cc = ranges.cc;
    pmp = ranges.pmp;
    texture = userTexture;
    source = 'textura';
  } else if (saved) {
    cc = saved.cc;
    pmp = saved.pmp;
    texture = saved.texture || '';
    source = saved.source || 'guardado';
    if (saved.ccLo != null) ranges = saved;
  } else if (lab && lab.cc != null && lab.pmp != null) {
    cc = lab.cc;
    pmp = lab.pmp;
    texture = lab.texture || lab.textureLabel || '';
    source = 'analisis';
  } else if (lab && lab.texture) {
    ranges = textureMid(lab.texture);
    cc = ranges.cc;
    pmp = ranges.pmp;
    texture = lab.texture;
    source = 'analisis_textura';
  }

  if (cc == null || pmp == null) {
    return { ok: true, ref: null };
  }

  const theta = userTheta != null ? userTheta : saved && saved.theta != null ? saved.theta : null;
  const depth =
    userDepth != null && userDepth > 0
      ? userDepth
      : saved && saved.depthCm != null
        ? saved.depthCm
        : lab && lab.depthCm != null
          ? lab.depthCm
          : null;

  const ref = {
    texture: texture,
    cc: cc,
    pmp: pmp,
    depthCm: depth,
    theta: theta,
    source: source,
    ccLo: ranges && ranges.ccLo != null ? ranges.ccLo : null,
    ccHi: ranges && ranges.ccHi != null ? ranges.ccHi : null,
    pmpLo: ranges && ranges.pmpLo != null ? ranges.pmpLo : null,
    pmpHi: ranges && ranges.pmpHi != null ? ranges.pmpHi : null
  };
  return { ok: true, ref: ref };
}

function stripRootEff(state, data) {
  const reach = normalizeRootReachPct(state && state.rootReachPct);
  if (reach != null) return { pct: reach, source: 'raices' };
  const areas = resolveAreas(state || {}, data);
  if (areas.cropHa && areas.irrigatedHa && areas.cropHa > 0) {
    return { pct: round1((areas.irrigatedHa / areas.cropHa) * 100), source: 'franja' };
  }
  return { pct: 100, source: 'cultivo' };
}

function computeSoilStorage(ref, state, data) {
  if (!ref || ref.cc == null || ref.pmp == null) return null;
  const cc = Number(ref.cc);
  const pmp = Number(ref.pmp);
  const aw = Math.max(0, cc - pmp);
  if (aw < 0.05) return null;
  const zone = {
    awPctVol: round1(aw),
    lowPctVol: round1(pmp + 0.4 * aw),
    highPctVol: round1(pmp + 0.6 * aw)
  };
  const areas = resolveAreas(state || {}, data);
  const root = stripRootEff(state, data);
  const depth = ref.depthCm != null && ref.depthCm > 0 ? ref.depthCm : null;
  const areaHa = areas.cropHa;
  const out = {
    texture: ref.texture || '',
    cc: cc,
    pmp: pmp,
    au: zone.awPctVol,
    zoneLow: zone.lowPctVol,
    zoneHigh: zone.highPctVol,
    depthCm: depth,
    theta: ref.theta,
    source: ref.source || '',
    cropHa: areaHa,
    rootEffPct: root.pct,
    rootSource: root.source,
    to60M3: null,
    toCcM3: null,
    surplusM3: null,
    pctAu: null,
    status: 'sin_humedad',
    note: 'Agua útil = CC − PMP. Zona objetivo de riego: 40–60% del agua útil. Falta la humedad actual en % vol. para sugerir m³.'
  };
  if (ref.theta == null || !Number.isFinite(Number(ref.theta))) return out;
  const theta = Number(ref.theta);
  out.pctAu = round1(((theta - pmp) / aw) * 100);
  if (depth == null || areaHa == null) {
    out.status = 'falta_profundidad_o_superficie';
    out.note =
      depth == null
        ? 'Hay humedad, pero falta la profundidad en cm para pasar el almacén a m³.'
        : 'Hay humedad, pero falta la superficie del cultivo para pasar el almacén a m³.';
    return out;
  }
  const volSoilM3 = areaHa * 10000 * (depth / 100);
  const deficitToCc = Math.max(0, cc - theta);
  const surplusPct = Math.max(0, theta - cc);
  const defObjPct = Math.max(0, zone.highPctVol - theta);
  out.toCcM3 = round0(volSoilM3 * (deficitToCc / 100) * (root.pct / 100));
  out.to60M3 = round0(volSoilM3 * (defObjPct / 100) * (root.pct / 100));
  out.surplusM3 = round0(volSoilM3 * (surplusPct / 100) * (root.pct / 100));
  if (theta - cc > 0.05) {
    out.status = 'surplus';
    out.note =
      'Humedad por encima de CC. Exceso en la franja ≈ ' +
      out.surplusM3 +
      ' m³. Se puede usar como Exceso (− riego).';
  } else if (deficitToCc <= 0.05) {
    out.status = 'at_cc';
    out.note = 'Suelo cerca de CC. Sin déficit de reposición. No se rellena el ajuste.';
  } else if (out.pctAu != null && out.pctAu >= 59.5) {
    out.status = 'sobre_60';
    out.note =
      'Humedad en ' +
      out.pctAu +
      '% de agua útil, ya en el tope de 60%. No hace falta reponer almacén. Se puede dejar vacío.';
  } else {
    out.status = 'deficit';
    out.note =
      'Humedad en ' +
      out.pctAu +
      '% de agua útil. Hasta 60% AU: ' +
      out.to60M3 +
      ' m³. Hasta CC: ' +
      out.toCcM3 +
      ' m³. El usuario elige el ajuste.';
  }
  return out;
}

function suggestSoilStorage(computed, target) {
  const wantCc = target === 'cc';
  if (!computed) {
    return {
      mode: null,
      m3: null,
      clearFields: true,
      message: 'Falta la referencia de suelo: textura, o CC y PMP, y la humedad actual.'
    };
  }
  if (computed.theta == null) {
    return { mode: null, m3: null, clearFields: true, message: computed.note };
  }
  if (computed.status === 'falta_profundidad_o_superficie') {
    return { mode: null, m3: null, clearFields: true, message: computed.note };
  }
  if (computed.status === 'surplus') {
    if (computed.surplusM3 != null && computed.surplusM3 > 0) {
      return {
        mode: 'surplus',
        m3: computed.surplusM3,
        clearFields: false,
        message:
          'Sugerido exceso por encima de CC: ' +
          computed.surplusM3 +
          ' m³ en la franja. Modo Exceso (− riego).'
      };
    }
    return {
      mode: null,
      m3: null,
      clearFields: true,
      message: 'Humedad por encima de CC, con exceso muy bajo. El volumen se puede poner a mano.'
    };
  }
  if (computed.status === 'at_cc' || computed.status === 'sobre_60') {
    return { mode: null, m3: null, clearFields: true, message: computed.note };
  }
  if (wantCc && computed.toCcM3 != null && computed.toCcM3 > 0) {
    return {
      mode: 'deficit',
      m3: computed.toCcM3,
      clearFields: false,
      message:
        'Sugerido hasta CC (' +
        computed.cc +
        '% vol.): ' +
        computed.toCcM3 +
        ' m³. Hasta 60% AU: ' +
        (computed.to60M3 != null ? computed.to60M3 : '—') +
        ' m³.'
    };
  }
  if (!wantCc && computed.to60M3 != null && computed.to60M3 > 0) {
    return {
      mode: 'deficit',
      m3: computed.to60M3,
      clearFields: false,
      message:
        'Sugerido hasta 60% agua útil (' +
        computed.zoneHigh +
        '% vol.): ' +
        computed.to60M3 +
        ' m³. Hasta CC: ' +
        (computed.toCcM3 != null ? computed.toCcM3 : '—') +
        ' m³.'
    };
  }
  return {
    mode: null,
    m3: null,
    clearFields: true,
    message: computed.note || 'Sin déficit claro. El volumen se puede poner a mano.'
  };
}

function normalizeSuggestTarget(value) {
  const s = fold(value);
  if (!s) return null;
  if (s === 'cc' || s === 'fc' || s.indexOf('capacidad de campo') >= 0 || s.indexOf('hasta cc') >= 0) return 'cc';
  if (
    s === '60' ||
    s === '60au' ||
    s === '60 au' ||
    s === 'objective60' ||
    s.indexOf('60') >= 0 ||
    s.indexOf('agua util') >= 0
  ) {
    return 'objective60';
  }
  return NaN;
}

function normalizeStorageMode(value) {
  const s = fold(value);
  if (!s) return null;
  if (s === 'ninguno' || s === 'sin ajuste' || s === 'vacio' || s === 'no') return '';
  if (s === 'deficit' || s === 'deficit + riego' || s.indexOf('deficit') >= 0) return 'deficit';
  if (s === 'surplus' || s === 'exceso' || s.indexOf('exceso') >= 0) return 'surplus';
  return NaN;
}

function defaultState() {
  return {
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
    soilStorageM3: null,
    soilWaterRef: null
  };
}

function readState(data) {
  const raw =
    data && data.climateAnalysis && data.climateAnalysis.irrigationQuickCalc && typeof data.climateAnalysis.irrigationQuickCalc === 'object'
      ? Object.assign({}, defaultState(), data.climateAnalysis.irrigationQuickCalc)
      : defaultState();
  raw.periodDays = raw.periodDays === 1 || raw.periodDays === 30 ? raw.periodDays : 7;
  raw.kc = raw.kc != null && Number.isFinite(Number(raw.kc)) ? Number(raw.kc) : null;
  raw.manualEt0 = raw.manualEt0 != null && Number.isFinite(Number(raw.manualEt0)) ? Number(raw.manualEt0) : null;
  raw.manualRain = raw.manualRain != null && Number.isFinite(Number(raw.manualRain)) ? Number(raw.manualRain) : null;
  raw.useManualEt0 = !!raw.useManualEt0;
  raw.useManualRain = !!raw.useManualRain && !raw.macroTunnelNoRain;
  raw.macroTunnelNoRain = !!raw.macroTunnelNoRain;
  raw.cropName = typeof raw.cropName === 'string' ? raw.cropName : '';
  raw.kcStage = typeof raw.kcStage === 'string' ? raw.kcStage : '';
  raw.irrigationValue =
    raw.irrigationValue != null && Number.isFinite(Number(raw.irrigationValue)) ? Number(raw.irrigationValue) : null;
  raw.irrigationUnit = 'm3';
  raw.cropAreaHa =
    raw.cropAreaHa != null && Number.isFinite(Number(raw.cropAreaHa)) && Number(raw.cropAreaHa) > 0
      ? Number(raw.cropAreaHa)
      : null;
  raw.irrigatedAreaHa =
    raw.irrigatedAreaHa != null && Number.isFinite(Number(raw.irrigatedAreaHa)) && Number(raw.irrigatedAreaHa) > 0
      ? Number(raw.irrigatedAreaHa)
      : null;
  raw.rootReachPct = normalizeRootReachPct(raw.rootReachPct);
  const mode = raw.soilStorageMode === 'deficit' || raw.soilStorageMode === 'surplus' ? raw.soilStorageMode : null;
  const m3 = raw.soilStorageM3 != null && Number.isFinite(Number(raw.soilStorageM3)) ? Number(raw.soilStorageM3) : null;
  raw.soilStorageMode = mode && m3 != null && m3 > 0 ? mode : null;
  raw.soilStorageM3 = raw.soilStorageMode ? round1(m3) : null;
  raw.soilWaterRef = readSoilWaterRef(raw.soilWaterRef);
  return raw;
}

function rollingForPeriod(rolling, periodDays) {
  if (!rolling || typeof rolling !== 'object') return { et0: null, rain: null };
  if (periodDays === 1) {
    return {
      et0: rolling.et0_1d != null ? Number(rolling.et0_1d) : rolling.et0Today != null ? Number(rolling.et0Today) : null,
      rain: rolling.rain_1d != null ? Number(rolling.rain_1d) : rolling.rainToday != null ? Number(rolling.rainToday) : null
    };
  }
  if (periodDays === 30) {
    return {
      et0: rolling.et0_30d != null ? Number(rolling.et0_30d) : null,
      rain: rolling.rain_30d != null ? Number(rolling.rain_30d) : null
    };
  }
  return {
    et0: rolling.et0_7d != null ? Number(rolling.et0_7d) : null,
    rain: rolling.rain_7d != null ? Number(rolling.rain_7d) : null
  };
}

function resolveActive(state, rolling) {
  const sat = rollingForPeriod(rolling, state.periodDays);
  let et0 = null;
  let rain = null;
  let et0Source = null;
  let rainSource = null;
  if (state.useManualEt0 && state.manualEt0 != null) {
    et0 = round1(state.manualEt0);
    et0Source = 'campo';
  } else if (sat.et0 != null && Number.isFinite(sat.et0)) {
    et0 = round1(sat.et0);
    et0Source = 'satélite';
  }
  if (state.macroTunnelNoRain) {
    rain = 0;
    rainSource = 'macrotúnel';
  } else if (state.useManualRain && state.manualRain != null) {
    rain = round1(state.manualRain);
    rainSource = 'campo';
  } else if (sat.rain != null && Number.isFinite(sat.rain)) {
    rain = round1(sat.rain);
    rainSource = 'satélite';
  }
  const etc = et0 != null && state.kc != null ? round1(et0 * state.kc) : null;
  return { et0: et0, rain: rain, et0Source: et0Source, rainSource: rainSource, etc: etc, sat: sat };
}

function faoRows(crop, stage) {
  const listed = radarWrite.listFaoKc({ crop: crop || '', stage: stage || '' });
  if (!crop) return { crops: listed.crops || [], rows: [] };
  return { crops: [], rows: listed.rows || [] };
}

function storageLabel(mode) {
  if (mode === 'deficit') return 'Déficit (+ riego)';
  if (mode === 'surplus') return 'Exceso (− riego)';
  return 'Sin ajuste';
}

function mmToVolTotal(mm, ha) {
  if (mm == null || !Number.isFinite(Number(mm)) || !Number.isFinite(ha) || ha <= 0) return null;
  return round1(Number(mm) * 10 * ha);
}

function volTotalToCropRefMm(volTotal, cropHa) {
  if (volTotal == null || !Number.isFinite(Number(volTotal)) || !Number.isFinite(cropHa) || cropHa <= 0) return null;
  return round1(Number(volTotal) / (cropHa * 10));
}

function computeBalanceMm(deficitCropMm, irrStripMm, cropHa, irrigatedHa) {
  if (deficitCropMm == null || !Number.isFinite(Number(deficitCropMm))) return null;
  const irr = irrStripMm != null && Number.isFinite(Number(irrStripMm)) ? Number(irrStripMm) : 0;
  const cHa = cropHa != null && Number.isFinite(cropHa) && cropHa > 0 ? cropHa : 1;
  const iHa = irrigatedHa != null && Number.isFinite(irrigatedHa) && irrigatedHa > 0 ? irrigatedHa : cHa;
  const deficitVol = mmToVolTotal(deficitCropMm, cHa);
  const irrVol = mmToVolTotal(irr, iHa);
  if (deficitVol == null || irrVol == null) return null;
  return volTotalToCropRefMm(deficitVol - irrVol, cHa);
}

function volMm(mmVal, cropHa, stripFactor) {
  if (mmVal == null || !Number.isFinite(Number(mmVal)) || cropHa == null) {
    return { per_ha_m3: null, total_m3: null, wetted_mm: null };
  }
  const perHa = round1(Number(mmVal) * 10);
  const total = round1(perHa * cropHa);
  const wettedMm = stripFactor != null && Number.isFinite(stripFactor) ? round1(Number(mmVal) * stripFactor) : null;
  return { per_ha_m3: perHa, total_m3: total, wetted_mm: wettedMm };
}

function volFromTotalM3(totalM3, cropHa, stripFactor) {
  if (!Number.isFinite(totalM3) || !Number.isFinite(cropHa) || cropHa <= 0) return null;
  const mmCrop = totalM3 / (cropHa * 10);
  return {
    per_ha_m3: round1(totalM3 / cropHa),
    total_m3: round1(totalM3),
    wetted_mm: stripFactor != null && Number.isFinite(stripFactor) ? round1(mmCrop * stripFactor) : round1(mmCrop)
  };
}

function gapLabel(deficitLabel, surplusLabel, mmVal) {
  if (mmVal != null && Number(mmVal) < 0) return surplusLabel;
  return deficitLabel;
}

function computeQuickEstimate(state, data) {
  const rolling = data && data.climateAnalysis ? data.climateAnalysis.rolling : null;
  const active = resolveActive(state, rolling);
  const areas = resolveAreas(state, data);
  const cropHa = areas.cropHa;
  const irrigatedHa = areas.irrigatedHa;
  const hasSplit = cropHa != null && irrigatedHa != null && Math.abs(cropHa - irrigatedHa) > 0.001;
  const stripFactor = hasSplit && irrigatedHa > 0 ? cropHa / irrigatedHa : null;
  const irrMm = irrigationMmFromM3(state.irrigationValue, irrigatedHa);
  const deficitClimate = active.et0 != null && active.rain != null ? round1(active.et0 - active.rain) : null;
  const deficitCrop = active.etc != null && active.rain != null ? round1(active.etc - active.rain) : null;
  const balance = deficitCrop != null ? computeBalanceMm(deficitCrop, irrMm, cropHa, irrigatedHa) : null;
  const deficitClimateVol = volMm(deficitClimate, cropHa, stripFactor);
  const deficitCropVol = volMm(deficitCrop, cropHa, stripFactor);
  const balanceVol = volMm(balance, cropHa, stripFactor);
  const irrTotal = irrMm != null && irrigatedHa != null ? mmToVolTotal(irrMm, irrigatedHa) : null;
  const soilMode = state.soilStorageMode;
  const soilM3 = state.soilStorageM3;
  const soilDelta =
    (soilMode === 'deficit' || soilMode === 'surplus') && soilM3 != null && soilM3 > 0
      ? soilMode === 'deficit'
        ? soilM3
        : round1(-soilM3)
      : 0;
  let fieldMm = null;
  let fieldVol = null;
  if (balance != null && balanceVol.total_m3 != null && irrMm != null && irrMm > 0) {
    fieldMm = balance;
    fieldVol = balanceVol;
  } else if (deficitCrop != null) {
    fieldMm = deficitCrop;
    fieldVol = deficitCropVol;
  }
  if (soilDelta && fieldVol && fieldVol.total_m3 != null) {
    const adjusted = round1(Number(fieldVol.total_m3) + soilDelta);
    fieldVol = volFromTotalM3(adjusted, cropHa, stripFactor);
    fieldMm = volTotalToCropRefMm(adjusted, cropHa);
  }
  const rows = [];
  function push(label, mm, vol, source) {
    rows.push({
      label: label,
      mm: mm,
      per_ha_m3: vol && vol.per_ha_m3 != null ? vol.per_ha_m3 : null,
      total_m3: vol && vol.total_m3 != null ? vol.total_m3 : null,
      wetted_mm: hasSplit && vol ? vol.wetted_mm : null,
      source: source || '',
      kind: mm == null ? 'neutral' : mm > 0 ? 'deficit' : mm < 0 ? 'surplus' : 'equilibrio'
    });
  }
  push('ETo', active.et0, null, active.et0Source);
  push('Lluvia', active.rain, null, active.rainSource);
  push(
    gapLabel('Déficit climático (ETo − lluvia)', 'Superávit climático (lluvia − ETo)', deficitClimate),
    deficitClimate,
    deficitClimateVol
  );
  push('ETc estimada (ETo × Kc)', active.etc, null);
  push(
    gapLabel('Déficit del cultivo (ETc − lluvia)', 'Superávit del cultivo (lluvia − ETc)', deficitCrop),
    deficitCrop,
    deficitCropVol
  );
  push('Riego aplicado (mm en franja)', irrMm, {
    per_ha_m3: irrTotal != null && cropHa > 0 ? round1(irrTotal / cropHa) : null,
    total_m3: irrTotal,
    wetted_mm: irrMm
  });
  push(
    gapLabel('Balance hídrico (ETc − lluvia − riego)', 'Superávit hídrico (lluvia + riego − ETc)', balance),
    balance,
    balanceVol
  );
  if (soilDelta) {
    rows.push({
      label:
        'Ajuste almacén suelo (' +
        (soilMode === 'deficit' ? 'déficit +' : 'exceso −') +
        soilM3 +
        ' m³)',
      mm: null,
      per_ha_m3: null,
      total_m3: soilDelta,
      wetted_mm: null,
      source: 'en franja',
      kind: soilMode === 'deficit' ? 'deficit' : 'surplus'
    });
    push(
      gapLabel('Total integrado (clima ± almacén suelo)', 'Superávit integrado (clima ± almacén suelo)', fieldMm),
      fieldMm,
      fieldVol
    );
  }
  const suggestedM3 = fieldVol && fieldVol.total_m3 != null ? fieldVol.total_m3 : null;
  return {
    period_days: state.periodDays,
    period_label: periodLabel(state.periodDays),
    crop_ha: cropHa,
    irrigated_ha: irrigatedHa,
    has_split: hasSplit,
    et0_mm: active.et0,
    rain_mm: active.rain,
    etc_mm: active.etc,
    deficit_climate_mm: deficitClimate,
    deficit_crop_mm: deficitCrop,
    irrigation_mm: irrMm,
    irrigation_m3: irrTotal,
    balance_mm: balance,
    soil_delta_m3: soilDelta || null,
    integrated_mm: soilDelta ? fieldMm : null,
    integrated_m3: soilDelta ? suggestedM3 : null,
    suggested_m3: suggestedM3,
    suggested_strip_mm: hasSplit && fieldVol ? fieldVol.wetted_mm : fieldMm,
    rows: rows
  };
}

function buildView(data, projectName, faoFilter) {
  const state = readState(data);
  const rolling = data && data.climateAnalysis ? data.climateAnalysis.rolling : null;
  const active = resolveActive(state, rolling);
  const areas = resolveAreas(state, data);
  const irrigationMm = irrigationMmFromM3(state.irrigationValue, areas.irrigatedHa);
  const filter = faoFilter && typeof faoFilter === 'object' ? faoFilter : {};
  const fao = filter.crop || filter.showAll ? faoRows(filter.crop || '', filter.stage || '') : { crops: [], rows: [] };
  const resolved = resolveSoilReference(data, state, {});
  const soil = resolved.ok ? computeSoilStorage(resolved.ref, state, data) : null;
  const labReach = latestSoilReachPct(data);
  const suggestedHa =
    areas.cropHa != null && state.rootReachPct != null ? round2(areas.cropHa * (state.rootReachPct / 100)) : null;
  const delta =
    state.soilStorageMode === 'deficit'
      ? state.soilStorageM3
      : state.soilStorageMode === 'surplus'
        ? round1(-state.soilStorageM3)
        : null;
  const estimate = computeQuickEstimate(state, data);
  return {
    kind: 'water_balance',
    title: 'Calculadora de balance hídrico',
    project_name: projectName || '',
    period_days: state.periodDays,
    period_label: periodLabel(state.periodDays),
    et0_mm: active.et0,
    et0_source: active.et0Source,
    rain_mm: active.rain,
    rain_source: active.rainSource,
    satellite_et0_mm: active.sat.et0 != null && Number.isFinite(active.sat.et0) ? round1(active.sat.et0) : null,
    satellite_rain_mm: active.sat.rain != null && Number.isFinite(active.sat.rain) ? round1(active.sat.rain) : null,
    use_manual_et0: state.useManualEt0,
    manual_et0_mm: state.manualEt0,
    use_manual_rain: state.useManualRain,
    manual_rain_mm: state.manualRain,
    macrotunel: state.macroTunnelNoRain,
    crop_name: state.cropName || '',
    kc: state.kc,
    kc_stage: state.kcStage || '',
    etc_mm: active.etc,
    irrigation_m3: state.irrigationValue,
    irrigation_mm: irrigationMm,
    crop_area_ha: areas.cropHa,
    crop_area_source: state.cropAreaHa != null ? 'cultivo' : areas.projectHa != null ? 'predio' : null,
    irrigated_area_ha: areas.irrigatedHa,
    irrigated_area_source: state.irrigatedAreaHa != null ? 'franja' : areas.cropHa != null ? 'cultivo' : null,
    project_area_ha: areas.projectHa,
    root_reach_pct: state.rootReachPct,
    soil_lab_reach_pct: labReach,
    suggested_irrigated_ha: suggestedHa,
    soil_texture: soil ? soil.texture : '',
    soil_cc_pct: soil ? soil.cc : null,
    soil_pmp_pct: soil ? soil.pmp : null,
    soil_au_pct: soil ? soil.au : null,
    soil_zone_low_pct: soil ? soil.zoneLow : null,
    soil_zone_high_pct: soil ? soil.zoneHigh : null,
    soil_depth_cm: soil ? soil.depthCm : null,
    soil_theta_pct: soil ? soil.theta : null,
    soil_au_current_pct: soil ? soil.pctAu : null,
    soil_source: soil ? soil.source : '',
    soil_suggest_60_m3: soil ? soil.to60M3 : null,
    soil_suggest_cc_m3: soil ? soil.toCcM3 : null,
    soil_surplus_m3: soil ? soil.surplusM3 : null,
    soil_note: soil ? soil.note : '',
    soil_storage_mode: state.soilStorageMode,
    soil_storage_label: storageLabel(state.soilStorageMode),
    soil_storage_m3: state.soilStorageM3,
    soil_storage_delta_m3: delta,
    estimate: estimate,
    fao_crops: fao.crops,
    fao_rows: fao.rows,
    note:
      'ETo y lluvia son acumulados del periodo. El almacén de suelo es un ajuste manual: déficit suma m³ y exceso los resta. Agua útil = CC − PMP. El % de raíces es área, no profundidad.'
  };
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
  const row = rows[0];
  return { ok: true, row: row };
}

function applySoilAndRoots(state, data, p) {
  const touchedRef =
    p.textura != null ||
    p.texture != null ||
    p.cc_pct != null ||
    p.pmp_pct != null ||
    p.cc != null ||
    p.pmp != null ||
    p.humedad_pct != null ||
    p.theta_pct != null ||
    p.humedad != null ||
    p.profundidad_cm != null ||
    p.depth_cm != null ||
    p.sugerir_almacen != null ||
    p.soil_suggest != null;
  if (touchedRef) {
    const resolved = resolveSoilReference(data, state, p);
    if (!resolved.ok) return resolved;
    if (!resolved.ref) {
      return {
        ok: false,
        error:
          'Para el almacén de suelo di la textura, o CC y PMP. Si hay análisis de suelo con esos datos, también se pueden usar.'
      };
    }
    state.soilWaterRef = resolved.ref;
  }

  if (p.raices_pct != null || p.root_reach_pct != null) {
    const reach = normalizeRootReachPct(p.raices_pct != null ? p.raices_pct : p.root_reach_pct);
    if (reach == null) return { ok: false, error: 'Di el porcentaje de raíces en superficie, de 10 a 100.' };
    state.rootReachPct = reach;
  }

  const useLabReach = asBool(
    p.usar_pct_analisis_suelo != null ? p.usar_pct_analisis_suelo : p.use_soil_reach
  );
  if (useLabReach === true) {
    const labPct = latestSoilReachPct(data);
    if (labPct == null) {
      return {
        ok: false,
        error: 'El análisis de suelo no tiene Superficie de suelo considerada entre 10 y 100.'
      };
    }
    state.rootReachPct = labPct;
  }

  const suggestStrip = asBool(p.sugerir_franja != null ? p.sugerir_franja : p.suggest_irrigated_strip);
  if (suggestStrip === true) {
    const areas = resolveAreas(state, data);
    if (state.rootReachPct == null || areas.cropHa == null) {
      return {
        ok: false,
        error: 'Para sugerir la franja regada hace falta el % de raíces en superficie y la superficie del cultivo.'
      };
    }
    state.irrigatedAreaHa = round2(areas.cropHa * (state.rootReachPct / 100));
  }

  if (p.ajuste_almacen != null || p.soil_storage_mode != null || p.almacen_m3 != null || p.soil_storage_m3 != null) {
    const modeRaw = p.ajuste_almacen != null ? p.ajuste_almacen : p.soil_storage_mode;
    const mode = modeRaw != null && modeRaw !== '' ? normalizeStorageMode(modeRaw) : state.soilStorageMode;
    if (Number.isNaN(mode)) return { ok: false, error: 'El ajuste de almacén es déficit, exceso o ninguno.' };
    if (mode === '') {
      state.soilStorageMode = null;
      state.soilStorageM3 = null;
    } else {
      const m3 = numOrNull(p.almacen_m3 != null ? p.almacen_m3 : p.soil_storage_m3 != null ? p.soil_storage_m3 : state.soilStorageM3);
      if (!mode) return { ok: false, error: 'Di si el almacén está en déficit o en exceso.' };
      if (m3 == null || m3 <= 0) return { ok: false, error: 'Di los m³ del almacén en la franja regada.' };
      state.soilStorageMode = mode;
      state.soilStorageM3 = round1(m3);
    }
  }

  const suggestRaw = p.sugerir_almacen != null ? p.sugerir_almacen : p.soil_suggest;
  if (suggestRaw != null && suggestRaw !== '' && suggestRaw !== false) {
    const target = normalizeSuggestTarget(suggestRaw === true ? '60au' : suggestRaw);
    if (!target) {
      return { ok: false, error: 'Di si el almacén se sugiere hasta 60% de agua útil o hasta capacidad de campo.' };
    }
    const resolved = resolveSoilReference(data, state, p);
    if (!resolved.ok) return resolved;
    const computed = computeSoilStorage(resolved.ref, state, data);
    const sug = suggestSoilStorage(computed, target);
    if (sug.clearFields) {
      state.soilStorageMode = null;
      state.soilStorageM3 = null;
    } else {
      state.soilStorageMode = sug.mode;
      state.soilStorageM3 = sug.m3;
    }
    state.soilSuggestMessage = sug.message;
  }
  return { ok: true };
}

async function updateMyWaterBalance(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  if (!climate.projectCenter(data)) {
    return { ok: false, error: 'Guarda el polígono antes de usar la calculadora de balance hídrico.' };
  }
  const p = params || {};
  const state = readState(data);
  const prevPeriod = state.periodDays;
  const hadManual =
    (state.useManualEt0 && state.manualEt0 != null) || (state.useManualRain && state.manualRain != null);

  if (p.periodo != null || p.period_days != null || p.periodo_dias != null) {
    const period = normalizePeriod(p.periodo != null ? p.periodo : p.period_days != null ? p.period_days : p.periodo_dias);
    if (!Number.isFinite(period)) return { ok: false, error: 'Di el periodo: 1 día, 7 días o 30 días.' };
    state.periodDays = period;
  }

  const useEt0 = asBool(p.usar_mi_eto != null ? p.usar_mi_eto : p.use_manual_et0);
  if (useEt0 === false) {
    state.useManualEt0 = false;
    state.manualEt0 = null;
  } else if (useEt0 === true || p.eto_mm != null || p.manual_et0_mm != null) {
    const et0 = Number(p.eto_mm != null ? p.eto_mm : p.manual_et0_mm != null ? p.manual_et0_mm : state.manualEt0);
    if (!Number.isFinite(et0) || et0 < 0) return { ok: false, error: 'Di el acumulado de ETo del periodo, en mm.' };
    state.useManualEt0 = true;
    state.manualEt0 = et0;
  }

  const macro = asBool(p.macrotunel != null ? p.macrotunel : p.macro_tunel);
  if (macro === true) {
    state.macroTunnelNoRain = true;
    state.useManualRain = false;
    state.manualRain = null;
  } else if (macro === false) {
    state.macroTunnelNoRain = false;
  }

  const useRain = asBool(p.usar_mi_lluvia != null ? p.usar_mi_lluvia : p.use_manual_rain);
  if (state.macroTunnelNoRain) {
    state.useManualRain = false;
    state.manualRain = null;
  } else if (useRain === false) {
    state.useManualRain = false;
    state.manualRain = null;
  } else if (useRain === true || p.lluvia_mm != null || p.manual_rain_mm != null) {
    const rain = Number(p.lluvia_mm != null ? p.lluvia_mm : p.manual_rain_mm != null ? p.manual_rain_mm : state.manualRain);
    if (!Number.isFinite(rain) || rain < 0) return { ok: false, error: 'Di el acumulado de lluvia del periodo, en mm.' };
    state.useManualRain = true;
    state.manualRain = rain;
  }

  if (p.cultivo != null || p.crop_name != null) {
    state.cropName = String(p.cultivo != null ? p.cultivo : p.crop_name).trim();
  }

  const faoCrop = p.fao_cultivo || p.fao_crop || '';
  const faoStage = p.fao_etapa || p.fao_stage || '';
  if (faoCrop) {
    const picked = pickFao(String(faoCrop), faoStage ? String(faoStage) : '');
    if (!picked.ok) {
      return {
        ok: false,
        error: picked.error,
        fao_rows: picked.rows || [],
        needs_stage: !!picked.needs_stage
      };
    }
    const row = picked.row;
    state.cropName = row.crop + (row.stage ? ' — ' + row.stage : '');
    state.kc = Math.round(Number(row.kcMid) * 100) / 100;
    state.kcStage = row.stage || '';
    state.kcUpdatedAt = new Date().toISOString();
  }

  if (p.superficie_cultivo_ha != null || p.crop_area_ha != null) {
    const cropHa = Number(p.superficie_cultivo_ha != null ? p.superficie_cultivo_ha : p.crop_area_ha);
    if (!Number.isFinite(cropHa) || cropHa <= 0) return { ok: false, error: 'Di la superficie del cultivo en hectáreas.' };
    state.cropAreaHa = cropHa;
  }
  if (p.superficie_regada_ha != null || p.irrigated_area_ha != null) {
    const irrHa = Number(p.superficie_regada_ha != null ? p.superficie_regada_ha : p.irrigated_area_ha);
    if (!Number.isFinite(irrHa) || irrHa <= 0) return { ok: false, error: 'Di la superficie regada en hectáreas.' };
    state.irrigatedAreaHa = irrHa;
  }
  if (p.riego_m3 != null || p.irrigation_m3 != null) {
    const m3 = Number(p.riego_m3 != null ? p.riego_m3 : p.irrigation_m3);
    if (!Number.isFinite(m3) || m3 < 0) return { ok: false, error: 'Di el riego aplicado en la franja, en m³.' };
    state.irrigationValue = m3;
    state.irrigationUnit = 'm3';
  }

  const soilStep = applySoilAndRoots(state, data, p);
  if (!soilStep.ok) return soilStep;

  if (state.irrigationValue != null) {
    const areas = resolveAreas(state, data);
    if (areas.irrigatedHa == null) {
      return { ok: false, error: 'Di la superficie regada en hectáreas para pasar el riego de m³ a mm.' };
    }
  }

  if (p.kc != null && p.kc !== '') {
    const kc = Number(p.kc);
    if (!Number.isFinite(kc) || kc < 0 || kc > 2) return { ok: false, error: 'El Kc va de 0 a 2.' };
    state.kc = kc;
    state.kcUpdatedAt = new Date().toISOString();
    if (!faoCrop) state.kcStage = p.etapa ? String(p.etapa) : state.kcStage;
  }

  const suggestMessage = state.soilSuggestMessage || '';
  delete state.soilSuggestMessage;

  const climateAnalysis =
    data.climateAnalysis && typeof data.climateAnalysis === 'object' ? Object.assign({}, data.climateAnalysis) : {};
  climateAnalysis.irrigationQuickCalc = state;
  climateAnalysis.lastUpdated = new Date().toISOString();
  data.climateAnalysis = climateAnalysis;

  const saved = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    p.expected_updated_at
  );
  if (!saved.ok) return saved;
  const savedData = saved.row && saved.row.data ? saved.row.data : data;
  const view = buildView(savedData, saved.row && (saved.row.name || saved.row.title), {
    crop: p.buscar_cultivo || '',
    stage: p.buscar_etapa || '',
    showAll: p.tabla_fao === true || p.tabla_fao === 'true'
  });
  const periodChanged = state.periodDays !== prevPeriod;
  return {
    ok: true,
    message:
      'Quedó la calculadora de balance hídrico en ' +
      periodLabel(state.periodDays) +
      '.' +
      (periodChanged && hadManual ? ' Actualiza ETo y lluvia al acumulado de ese periodo.' : '') +
      (view.soil_note ? ' ' + view.soil_note : '') +
      (suggestMessage ? ' ' + suggestMessage : '') +
      (view.estimate && view.estimate.balance_mm != null
        ? ' Balance del periodo: ' + view.estimate.balance_mm + ' mm.'
        : view.estimate && view.estimate.deficit_crop_mm != null
          ? ' Déficit del cultivo: ' + view.estimate.deficit_crop_mm + ' mm.'
          : ''),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').WATER_BALANCE_VIEW_URI
  };
}

async function showMyWaterBalance(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  if (!climate.projectCenter(data)) {
    return { ok: false, error: 'Guarda el polígono antes de ver la calculadora de balance hídrico.' };
  }
  const view = buildView(data, loaded.row.name || loaded.row.title, {
    crop: params && (params.buscar_cultivo || params.fao_cultivo) ? params.buscar_cultivo || params.fao_cultivo : '',
    stage: params && (params.buscar_etapa || params.fao_etapa) ? params.buscar_etapa || params.fao_etapa : '',
    showAll: !!(params && (params.tabla_fao === true || params.tabla_fao === 'true'))
  });
  return {
    ok: true,
    message:
      'Calculadora de balance hídrico lista para mostrar, con el periodo ' +
      view.period_label +
      '.' +
      (view.estimate && view.estimate.etc_mm != null ? ' ETc ' + view.estimate.etc_mm + ' mm.' : '') +
      (view.estimate && view.estimate.balance_mm != null
        ? ' Balance ' + view.estimate.balance_mm + ' mm.'
        : view.estimate && view.estimate.deficit_crop_mm != null
          ? ' Déficit del cultivo ' + view.estimate.deficit_crop_mm + ' mm.'
          : '') +
      (view.soil_note ? ' ' + view.soil_note : ''),
    view: view,
    _uiResourceUri: require('./public-mcp-ui').WATER_BALANCE_VIEW_URI
  };
}

module.exports = {
  normalizePeriod,
  normalizeRootReachPct,
  latestSoilReachPct,
  matchTexture,
  resolveSoilReference,
  computeSoilStorage,
  suggestSoilStorage,
  readState,
  resolveActive,
  resolveAreas,
  irrigationMmFromM3,
  computeQuickEstimate,
  buildView,
  pickFao,
  updateMyWaterBalance,
  showMyWaterBalance
};
