// Fertirriego — Distribución del requerimiento por etapa (curva del proyecto)
(function (w) {
  'use strict';

  var NUTS = [
    { ferti: 'N', id: 'n', label: 'N' },
    { ferti: 'P2O5', id: 'p', label: 'P2O5' },
    { ferti: 'K2O', id: 'k', label: 'K2O' },
    { ferti: 'CaO', id: 'ca', label: 'CaO' },
    { ferti: 'MgO', id: 'mg', label: 'MgO' },
    { ferti: 'SO4', id: 's', label: 'SO4' },
    { ferti: 'Fe', id: 'fe', label: 'Fe' },
    { ferti: 'Mn', id: 'mn', label: 'Mn' },
    { ferti: 'B', id: 'b', label: 'B' },
    { ferti: 'Zn', id: 'zn', label: 'Zn' },
    { ferti: 'Cu', id: 'cu', label: 'Cu' },
    { ferti: 'Mo', id: 'mo', label: 'Mo' },
    { ferti: 'SiO2', id: 'si', label: 'SiO2' }
  ];
  var DEFAULT_STAGES = ['Brotación', 'Vegetativo', 'Floración', 'Llenado', 'Maduración'];
  var PHENO_STAGES = ['Brotación', 'Establecimiento', 'Vegetativo', 'Prefloración', 'Floración', 'Amarre', 'Llenado', 'Maduración', 'Cosecha'];
  var DEFAULT_PCT = {
    n: [10, 30, 20, 30, 10],
    p: [15, 25, 25, 20, 15],
    k: [5, 20, 25, 35, 15],
    ca: [12, 28, 22, 28, 10],
    mg: [12, 28, 22, 28, 10]
  };
  var STAGE_EN = {
    'Brotación': 'Bud break', 'Establecimiento': 'Establishment', 'Vegetativo': 'Vegetative',
    'Prefloración': 'Pre-flowering', 'Floración': 'Flowering', 'Amarre': 'Fruit set',
    'Llenado': 'Filling', 'Maduración': 'Maturity', 'Cosecha': 'Harvest',
    'Mes 1': 'Month 1', 'Mes 2': 'Month 2', 'Mes 3': 'Month 3',
    'Nueva etapa': 'New stage', 'Inicio de ciclo': 'Cycle start', 'Desarrollo': 'Development'
  };
  var STAGE_SUGGEST = ['Brotación', 'Vegetativo', 'Floración', 'Llenado', 'Maduración', 'Cosecha', 'Mes 1', 'Mes 2', 'Mes 3'];
  var STAGE_CANON = STAGE_SUGGEST.concat(['Nueva etapa', 'Inicio de ciclo', 'Desarrollo', 'Establecimiento', 'Prefloración', 'Amarre']);

  var totals = {};
  var stages = DEFAULT_STAGES.slice();
  var pct = {};
  var presetsList = [];
  var activePresetId = '';
  var persistTimer = null;
  var programPushTimer = null;
  var distProgramSync = false;
  var distDrivesProgram = false;
  var assistNutId = null;
  var externalCredits = { water: {}, base: {}, waterLinked: false, granularLinked: false };
  var mounted = false;
  var booting = false;
  var lastAutoTitle = '';
  var axis = 'semana';
  var waterDepthByStageM3ha = [];

  function t(key, es) {
    return typeof fertiT === 'function' ? fertiT(key, es) : es;
  }
  function isEnglish() {
    try {
      var ui = w.NpFertigationUI;
      if (ui && typeof ui.getPrefs === 'function') return ui.getPrefs().language === 'en';
    } catch (e) {}
    return false;
  }
  function stageLabel(name) {
    var raw = String(name == null ? '' : name);
    var week = /^(?:Semana|Week)\s+(\d+)$/i.exec(raw);
    if (week) return t('week', 'Semana') + ' ' + week[1];
    var month = /^(?:Mes|Month)\s+(\d+)$/i.exec(raw);
    if (month) return t('month', 'Mes') + ' ' + month[1];
    if (w.NpFertigationUI && typeof w.NpFertigationUI.stageName === 'function') {
      var fromUi = w.NpFertigationUI.stageName(raw);
      if (fromUi && fromUi !== raw) return fromUi;
    }
    return isEnglish() && STAGE_EN[raw] ? STAGE_EN[raw] : raw;
  }
  function canonicalStage(display) {
    var value = String(display || '');
    var week = /^(?:Semana|Week)\s+(\d+)$/i.exec(value);
    if (week) return 'Semana ' + week[1];
    var month = /^(?:Mes|Month)\s+(\d+)$/i.exec(value);
    if (month) return 'Mes ' + month[1];
    for (var i = 0; i < STAGE_CANON.length; i++) {
      if (STAGE_CANON[i] === value || stageLabel(STAGE_CANON[i]) === value) return STAGE_CANON[i];
    }
    var keys = Object.keys(STAGE_EN);
    for (var j = 0; j < keys.length; j++) {
      if (STAGE_EN[keys[j]] === value) return keys[j];
    }
    return value;
  }
  function detectAxis(list) {
    var rows = Array.isArray(list) ? list : [];
    if (!rows.length) return 'semana';
    var week = 0;
    var month = 0;
    rows.forEach(function (s) {
      if (/^(?:Semana|Week)\s+\d+$/i.test(String(s))) week += 1;
      else if (/^(?:Mes|Month)\s+\d+$/i.test(String(s))) month += 1;
    });
    if (week >= rows.length * 0.6) return 'semana';
    if (month >= rows.length * 0.6) return 'mes';
    return 'semana';
  }
  function axisLabel(ax) {
    if (ax === 'mes') return t('month', 'Mes');
    return t('week', 'Semana');
  }
  function addStageLabel() {
    return axis === 'mes' ? t('add_month', 'Agregar mes') : t('add_week', 'Agregar semana');
  }
  function isPeriodName(name) {
    return /^(?:Semana|Week|Mes|Month)\s+\d+$/i.test(String(name || ''));
  }
  function phenoNameForIndex(index) {
    return PHENO_STAGES[index] || (t('dist_stage', 'Etapa') + ' ' + (index + 1));
  }
  function normalizePhenologyNames() {
    stages = stages.map(function (s, i) {
      var canon = canonicalStage(s);
      if (isPeriodName(canon)) return phenoNameForIndex(i);
      return canon || phenoNameForIndex(i);
    });
  }
  function periodLabel(index) {
    return (axis === 'mes' ? t('month', 'Mes') : t('week', 'Semana')) + ' ' + (index + 1);
  }
  function rowDisplayLabel(st, index) {
    return stageLabel(st) + ' ' + periodLabel(index);
  }
  function periodHeadLabel() {
    return axis === 'mes' ? t('month', 'Mes') : t('week', 'Semana');
  }
  function nextAddName() {
    for (var i = 0; i < PHENO_STAGES.length; i++) {
      if (stages.indexOf(PHENO_STAGES[i]) < 0) return PHENO_STAGES[i];
    }
    return 'Nueva etapa';
  }
  function stageOptionList() {
    return PHENO_STAGES.slice();
  }
  function stageSelectHtml(st, ri) {
    var canon = canonicalStage(st);
    if (isPeriodName(canon)) canon = phenoNameForIndex(ri);
    var opts = stageOptionList();
    if (canon && opts.indexOf(canon) < 0) opts = [canon].concat(opts);
    return '<select class="ferti-dist-stage" data-ri="' + ri + '">' +
      opts.map(function (v) {
        return '<option value="' + escapeHtml(v) + '"' + (v === canon ? ' selected' : '') + '>' + escapeHtml(stageLabel(v)) + '</option>';
      }).join('') + '</select>';
  }
  function stageCellHtml(st, ri) {
    return '<td class="ferti-dist-stage-cell"><div class="ferti-dist-stage-wrap">' +
      stageSelectHtml(st, ri) +
      '<button type="button" class="ferti-week-remove-btn ferti-dist-rm" data-ri="' + ri + '"' +
      (stages.length <= 1 ? ' disabled' : '') +
      ' title="' + escapeHtml(t('dist_remove_stage', 'Quitar')) + '">✕</button>' +
      '</div></td>';
  }
  function periodCellHtml(ri) {
    return '<td class="ferti-dist-period-cell">' + escapeHtml(String(ri + 1)) + '</td>';
  }
  function round1(n) {
    return Math.round(Number(n) * 10) / 10;
  }
  function equalSplit(len) {
    if (len <= 0) return [];
    var base = round1(100 / len);
    var arr = [];
    var sum = 0;
    for (var i = 0; i < len; i++) {
      var v = i === len - 1 ? round1(100 - sum) : base;
      arr.push(v);
      sum += v;
    }
    return arr;
  }
  function weightsToPct(weights) {
    var len = weights.length;
    if (len <= 0) return [];
    var sum = 0;
    var i;
    for (i = 0; i < len; i++) sum += Number(weights[i]) || 0;
    if (sum <= 0) return equalSplit(len);
    var arr = [];
    var acc = 0;
    for (i = 0; i < len; i++) {
      var v = i === len - 1 ? round1(100 - acc) : round1(100 * (Number(weights[i]) || 0) / sum);
      if (v < 0) v = 0;
      arr.push(v);
      acc += v;
    }
    return arr;
  }
  function shapeDesc(len) {
    var w = [];
    var i;
    for (i = 0; i < len; i++) w.push(len - i);
    return weightsToPct(w);
  }
  function shapeAsc(len) {
    var w = [];
    var i;
    for (i = 0; i < len; i++) w.push(i + 1);
    return weightsToPct(w);
  }
  function shapeBell(len) {
    var w = [];
    var mid = (len - 1) / 2;
    var span = Math.max(mid, len - 1 - mid) || 1;
    var i;
    for (i = 0; i < len; i++) w.push(1 + (1 - Math.abs(i - mid) / span));
    return weightsToPct(w);
  }
  function normalizePctArr(arr, len) {
    var n = len || (arr && arr.length) || 0;
    if (n <= 0) return [];
    if (!arr || !arr.length) return equalSplit(n);
    var sum = 0;
    var i;
    for (i = 0; i < n; i++) sum += Math.max(0, parseFloat(arr[i]) || 0);
    if (sum <= 0.0001) return equalSplit(n);
    var out = [];
    var acc = 0;
    for (i = 0; i < n; i++) {
      var raw = Math.max(0, parseFloat(arr[i]) || 0);
      var v = i === n - 1 ? round1(100 - acc) : round1(100 * raw / sum);
      if (v < 0) v = 0;
      out.push(v);
      acc += v;
    }
    return out;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function projectId() {
    try {
      if (typeof w.np_getCurrentProjectId === 'function') {
        var id = w.np_getCurrentProjectId();
        if (id) return id;
      }
    } catch (e) {}
    try {
      var p = w.projectManager && w.projectManager.getCurrentProject && w.projectManager.getCurrentProject();
      if (p && p.id) return p.id;
    } catch (e2) {}
    return localStorage.getItem('nutriplant-current-project') || localStorage.getItem('currentProjectId') || '';
  }
  function projectName(id) {
    try {
      var p = w.projectManager && w.projectManager.getCurrentProject && w.projectManager.getCurrentProject();
      if (p && (!id || p.id === id) && (p.projectName || p.name)) return p.projectName || p.name;
    } catch (e) {}
    try {
      var raw = localStorage.getItem('nutriplant_project_' + (id || projectId()));
      if (raw) {
        var o = JSON.parse(raw);
        if (o && (o.projectName || o.name)) return o.projectName || o.name;
      }
    } catch (e2) {}
    return t('dist_project_fallback', 'proyecto');
  }
  function curveTitle(id) {
    return t('dist_title_prefix', 'Distribución objetivo') + ' ' + projectName(id);
  }
  function userId() {
    return localStorage.getItem('nutriplant_user_id') || '';
  }
  function nutLabel(n) {
    if (typeof getConvertedValue === 'function' && w.isFertirriegoElementalMode) {
      if (n.ferti === 'P2O5') return 'P';
      if (n.ferti === 'K2O') return 'K';
      if (n.ferti === 'CaO') return 'Ca';
      if (n.ferti === 'MgO') return 'Mg';
      if (n.ferti === 'SiO2') return 'Si';
      if (n.ferti === 'SO4') return 'S';
    }
    return n.ferti === 'SO4' ? 'SO₄' : n.label;
  }
  function colorForNut(id) {
    if (w.NpFertigationUI && typeof w.NpFertigationUI.nutrientColor === 'function') {
      return w.NpFertigationUI.nutrientColor(id);
    }
    var fallback = {
      n: '#2563eb', p: '#16a34a', k: '#ea580c', ca: '#7c3aed', mg: '#0891b2', s: '#ca8a04',
      fe: '#db2777', mn: '#0d9488', b: '#4f46e5', zn: '#64748b', cu: '#059669', mo: '#b45309', si: '#be185d'
    };
    return fallback[id] || '#64748b';
  }
  function nutCss(n) {
    return 'style="--ferti-nut:' + colorForNut(n && n.id) + '"';
  }
  function oxideToShownSi(oxideSi, fertiKey) {
    var shown = parseFloat(oxideSi) || 0;
    if (typeof getConvertedValue === 'function') shown = parseFloat(getConvertedValue(fertiKey, shown)) || 0;
    return shown;
  }
  function doseShownNumber(oxideSi, fertiKey) {
    var shown = oxideToShownSi(oxideSi, fertiKey);
    var ui = w.NpFertigationUI;
    if (ui && typeof ui.fromSI === 'function') return ui.fromSI(shown, 'dose_mass_area');
    return shown;
  }
  function fmtDose(oxideSi, fertiKey) {
    var shown = oxideToShownSi(oxideSi, fertiKey);
    var digits = typeof fertiAdjDisplayDigits === 'function' ? fertiAdjDisplayDigits(fertiKey) : 2;
    if (typeof fertiResultFromSI === 'function') return fertiResultFromSI(shown, 'dose_mass_area', digits);
    return Number(shown || 0).toFixed(digits);
  }
  function doseInputValue(oxideSi, fertiKey) {
    var shown = doseShownNumber(oxideSi, fertiKey);
    var digits = typeof fertiAdjDisplayDigits === 'function' ? fertiAdjDisplayDigits(fertiKey) : 2;
    if (!Number.isFinite(shown)) return '0';
    return String(Number(shown.toFixed(digits)));
  }
  function doseUnit() {
    return typeof fertiUnit === 'function' ? fertiUnit('dose_mass_area', 'kg/ha') : 'kg/ha';
  }
  function waterUnit() {
    return typeof fertiUnit === 'function' ? fertiUnit('volume_area', 'm³/ha') : 'm³/ha';
  }
  function unitToHtml(label) {
    return escapeHtml(String(label || ''))
      .replace(/cm³/g, 'cm<sup>3</sup>')
      .replace(/m³/g, 'm<sup>3</sup>')
      .replace(/cm3/g, 'cm<sup>3</sup>')
      .replace(/m3/g, 'm<sup>3</sup>');
  }
  function waterInputValue(siValue) {
    if (typeof fertiInputFromSI === 'function') return fertiInputFromSI(siValue, 'volume_area', 4);
    var ui = w.NpFertigationUI;
    if (ui && typeof ui.inputFromSI === 'function') return ui.inputFromSI(siValue, 'volume_area', 4);
    return String(parseFloat(siValue) || 0);
  }
  function waterToSI(value) {
    var ui = w.NpFertigationUI;
    if (ui && typeof ui.toSI === 'function') return Math.max(0, ui.toSI(value, 'volume_area') || 0);
    return Math.max(0, parseFloat(value) || 0);
  }
  function withUnit(es, key) {
    return t(key, es).replace(/\{unit\}/g, doseUnit());
  }

  function ensurePct() {
    NUTS.forEach(function (n) {
      if (!pct[n.id] || pct[n.id].length !== stages.length) {
        pct[n.id] = DEFAULT_PCT[n.id] && DEFAULT_PCT[n.id].length === stages.length
          ? DEFAULT_PCT[n.id].slice()
          : equalSplit(stages.length);
      }
    });
    while (waterDepthByStageM3ha.length < stages.length) waterDepthByStageM3ha.push(0);
    if (waterDepthByStageM3ha.length > stages.length) waterDepthByStageM3ha.length = stages.length;
  }
  function sumPct(id) {
    return (pct[id] || []).reduce(function (a, b) { return a + (parseFloat(b) || 0); }, 0);
  }
  function applyTotals(realRequirement) {
    NUTS.forEach(function (n) {
      var v = realRequirement && realRequirement[n.ferti];
      totals[n.id] = parseFloat(v) || 0;
    });
  }

  function snapshotState() {
    ensurePct();
    return {
      version: 1,
      source: 'fertirriego',
      title: curveTitle(),
      updatedAt: Date.now(),
      nutrients: NUTS.map(function (n) {
        return { id: n.id, label: n.label, total: totals[n.id] || 0, optional: false };
      }),
      stages: stages.slice(),
      pct: JSON.parse(JSON.stringify(pct)),
      waterDepthByStageM3ha: waterDepthByStageM3ha.slice(),
      axis: axis,
      drivesProgram: !!distDrivesProgram,
      structureEdited: !!w._fertiDistStructureEdited,
      activePresetId: activePresetId || ''
    };
  }

  function applyPctFromState(state) {
    if (!state) return;
    if (Array.isArray(state.stages) && state.stages.length) {
      stages = state.stages.map(function (s, i) {
        var txt = String(s || '').trim();
        return txt || (t('dist_stage', 'Etapa') + ' ' + (i + 1));
      });
    }
    if (state.pct && typeof state.pct === 'object') {
      var next = {};
      NUTS.forEach(function (n) {
        var arr = state.pct[n.id];
        next[n.id] = Array.isArray(arr) && arr.length === stages.length
          ? arr.map(function (x) { return round1(parseFloat(x) || 0); })
          : equalSplit(stages.length);
      });
      pct = next;
    }
    if (state.axis === 'mes' || state.axis === 'semana') {
      axis = state.axis;
    }
    distDrivesProgram = state.drivesProgram === true;
    w._fertiDistDrivesProgram = distDrivesProgram;
    if (state.structureEdited === true) w._fertiDistStructureEdited = true;
    activePresetId = typeof state.activePresetId === 'string' ? state.activePresetId : '';
    normalizePhenologyNames();
    var savedWater = Array.isArray(state.waterDepthByStageM3ha)
      ? state.waterDepthByStageM3ha
      : (Array.isArray(state.chartWaterByStageM3ha) ? state.chartWaterByStageM3ha : null);
    if (savedWater) {
      waterDepthByStageM3ha = savedWater.slice(0, stages.length).map(function (v) {
        return Math.max(0, parseFloat(v) || 0);
      });
    }
    ensurePct();
  }

  function surgicalTimeUnitKey(pid) {
    return 'np_ferti_time_unit_' + String(pid || '');
  }

  function readSurgicalTimeUnit(pid) {
    try {
      var raw = localStorage.getItem(surgicalTimeUnitKey(pid));
      if (!raw) return null;
      var tu = JSON.parse(raw);
      if (tu && (tu.unit === 'mes' || tu.unit === 'semana')) {
        return { unit: tu.unit, updatedAt: Number(tu.updatedAt) || 0 };
      }
    } catch (e) {}
    return null;
  }

  function writeSurgicalTimeUnit(unit, pid) {
    var next = unit === 'mes' ? 'mes' : 'semana';
    var id = pid || projectId();
    if (!id) return;
    try {
      localStorage.setItem(surgicalTimeUnitKey(id), JSON.stringify({ unit: next, updatedAt: Date.now() }));
    } catch (e0) {}
    try {
      if (typeof w.persistFertiTimeUnitNow === 'function') w.persistFertiTimeUnitNow(next, id);
    } catch (e1) {}
  }

  function stateUpdatedAt(state) {
    if (!state) return 0;
    var n = Number(state.updatedAt);
    if (n) return n;
    return Date.parse(state.timestamp || state.updated_at || 0) || 0;
  }

  function applySurgicalAxis(state, pid) {
    if (!state || typeof state !== 'object') return state;
    var tu = readSurgicalTimeUnit(pid);
    if (tu && (tu.unit === 'mes' || tu.unit === 'semana')) {
      state.axis = tu.unit;
    }
    return state;
  }

  function saveProjectCurve() {
    var pid = projectId();
    var uid = userId();
    if (!pid || !uid) return;
    var state = snapshotState();
    try { writeSurgicalTimeUnit(state.axis, pid); } catch (eTu) {}
    try {
      localStorage.setItem('np_extraccion_etapa_' + uid + '_' + pid, JSON.stringify(state));
    } catch (e0) {}
    try {
      if (typeof w.nutriplantSaveExtractionStageToCloud === 'function') {
        w.nutriplantSaveExtractionStageToCloud({ userId: uid, projectId: pid, state: state });
      }
    } catch (e) {}
    try {
      w.dispatchEvent(new CustomEvent('np:ferti-distribution-changed', {
        detail: { projectId: pid, updatedAt: state.updatedAt, axis: state.axis }
      }));
    } catch (e2) {}
  }
  function scheduleSave() {
    if (booting) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(saveProjectCurve, 550);
  }

  async function loadProjectCurve() {
    var pid = projectId();
    var uid = userId();
    if (!pid) return null;
    var local = null;
    try {
      var raw = localStorage.getItem('np_extraccion_etapa_' + uid + '_' + pid);
      if (raw) local = JSON.parse(raw);
    } catch (e2) {}
    var cloud = null;
    try {
      if (typeof w.nutriplantLoadExtractionStageFromCloud === 'function') {
        cloud = w.nutriplantLoadExtractionStageFromCloud({ userId: uid, projectId: pid });
        if (cloud && cloud.then) cloud = await cloud;
      }
    } catch (e) {}
    var best = null;
    var localOk = !!(local && Array.isArray(local.stages));
    var cloudOk = !!(cloud && Array.isArray(cloud.stages));
    if (localOk && cloudOk) {
      // Antes la nube ganaba siempre y pisaba un Mes local recién elegido.
      best = stateUpdatedAt(local) >= stateUpdatedAt(cloud) ? local : cloud;
    } else if (localOk) {
      best = local;
    } else if (cloudOk) {
      best = cloud;
    }
    if (best) {
      best = applySurgicalAxis(Object.assign({}, best), pid);
      try { localStorage.setItem('np_extraccion_etapa_' + uid + '_' + pid, JSON.stringify(best)); } catch (e0) {}
      return best;
    }
    var tuOnly = readSurgicalTimeUnit(pid);
    if (tuOnly) return { axis: tuOnly.unit, updatedAt: tuOnly.updatedAt, stages: [] };
    return null;
  }

  function persistPresetsBucket() {
    var uid = userId();
    if (!uid || uid === 'guest') return;
    var bucket = { version: 1, updatedAt: Date.now(), presets: presetsList.slice() };
    try {
      localStorage.setItem('np_extraccion_etapa_presets_user_' + uid, JSON.stringify(bucket));
    } catch (e) {}
    try {
      if (typeof w.nutriplantSaveExtractionPresetsToCloud === 'function') {
        w.nutriplantSaveExtractionPresetsToCloud({ userId: uid, presetsData: bucket });
      }
    } catch (e2) {}
    pingCatalogIframe();
  }
  async function hydratePresets() {
    var uid = userId();
    presetsList = [];
    if (!uid || uid === 'guest') return;
    try {
      if (typeof w.nutriplantLoadExtractionPresetsFromCloud === 'function') {
        var data = await w.nutriplantLoadExtractionPresetsFromCloud({ userId: uid });
        if (data && Array.isArray(data.presets)) presetsList = data.presets.slice();
      }
    } catch (e) {}
    if (!presetsList.length) {
      try {
        var raw = localStorage.getItem('np_extraccion_etapa_presets_user_' + uid);
        var loc = raw ? JSON.parse(raw) : null;
        if (loc && Array.isArray(loc.presets)) presetsList = loc.presets.slice();
      } catch (e2) {}
    }
  }
  function pingCatalogIframe() {
    try {
      var frame = document.getElementById('extraccionEtapaCalculatorFrame');
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: 'np-extraccion-etapa-presets-changed' }, '*');
      }
    } catch (e) {}
  }

  function hostEl() {
    return document.getElementById('fertiDistribucionBlock');
  }

  function shellHtml() {
    return (
      '<div class="ferti-dist-card">' +
        '<h3 class="ferti-dist-title" id="fertiDistTitle"></h3>' +
        '<p class="ferti-dist-lead">' + escapeHtml(withUnit('Define la distribución objetivo del Requerimiento real por etapa o periodo. Después podrás compararla con un programa generado, editado o capturado manualmente.', 'dist_lead')) + '</p>' +
        '<div class="ferti-dist-catalog" aria-label="' + escapeHtml(t('dist_catalog', 'Catálogo de curvas')) + '">' +
          '<label>' + escapeHtml(t('dist_catalog', 'Catálogo de curvas')) +
            '<select id="fertiDistPresetSelect"><option value="">' + escapeHtml(t('dist_pick_curve', '— Elegir curva —')) + '</option></select>' +
          '</label>' +
          '<label>' + escapeHtml(t('dist_template_title', 'Título (plantilla)')) +
            '<input type="text" id="fertiDistPresetTitle" maxlength="80" placeholder="' + escapeHtml(t('dist_template_ph', 'Ej. Aguacate hass · 5 etapas')) + '" />' +
          '</label>' +
          '<div class="ferti-dist-actions">' +
            '<button type="button" class="btn btn-info btn-sm" id="fertiDistSavePreset">' + escapeHtml(t('dist_save_catalog', '💾 Guardar en catálogo')) + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="fertiDistApplyOther">' + escapeHtml(t('dist_apply_other', 'Aplicar a otro proyecto')) + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="fertiDistDeletePreset" disabled>' + escapeHtml(t('dist_delete_catalog', '🗑 Eliminar del catálogo')) + '</button>' +
          '</div>' +
          '<p class="ferti-dist-hint" id="fertiDistCatalogStatus" role="status" aria-live="polite" hidden></p>' +
          '<p class="ferti-dist-hint">' + escapeHtml(t('dist_catalog_hint', 'El catálogo son plantillas tuyas. Lo que ves en la tabla/gráfica es siempre la curva de este proyecto. Si el desplegable está en «— Elegir curva —», no hay plantilla cargada: es la del proyecto (aunque la hayas editado o se haya movido con el programa).')) + '</p>' +
        '</div>' +
        '<div class="ferti-dist-panel">' +
          '<div class="ferti-dist-panel-head">' +
            '<div class="ferti-dist-seg ferti-dist-axis" role="group" aria-label="' + escapeHtml(t('dist_axis', 'Periodo')) + '">' +
              '<button type="button" data-axis="semana">' + escapeHtml(t('week', 'Semana')) + '</button>' +
              '<button type="button" data-axis="mes">' + escapeHtml(t('month', 'Mes')) + '</button>' +
            '</div>' +
            '<h4>' + escapeHtml(t('dist_h2', '1. Distribución por etapa (%)')) + '</h4>' +
          '</div>' +
          '<p class="ferti-dist-hint">' + escapeHtml(t('dist_h2_hint', 'Esta tabla es el % del requerimiento real por etapa. Semana o Mes es el mismo periodo que el Programa. Cada nutriente suma 100 %.')) + '</p>' +
          '<div class="ferti-dist-scroll"><table class="data ferti-dist-table" id="fertiDistPctTable"></table></div>' +
          '<div class="ferti-dist-table-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="fertiDistAddStage">+ ' + escapeHtml(addStageLabel()) + '</button>' +
            '<button type="button" class="btn btn-info btn-sm" id="fertiDistSuggestPct" title="' + escapeHtml(t('dist_suggest_title', 'Coloca % según las etapas elegidas, buscando una solución adecuada en los triángulos N-P-S y K-Ca-Mg.')) + '">' + escapeHtml(t('dist_suggest_btn', 'Sugerir %')) + '</button>' +
            '<p class="ferti-dist-hint" id="fertiDistSuggestHint">' + escapeHtml(t('dist_suggest_hint', 'Al agregar o quitar etapas, el % se reajusta solo a la curva sugerida. El botón Sugerir % vuelve a esa curva si moviste un valor. Si editas un % y ya hay programa con los mismos periodos, se reajustan esas dosis (no hace falta generar de nuevo la propuesta). Si cambias una dosis en Programa, el % de acá se mueve. Sugerir % no toca el programa hasta la propuesta automática. La barrita de cada celda ajusta el %; también puedes escribir el número.')) + '</p>' +
          '</div>' +
          '<div class="ferti-dist-charts-wrap">' +
            '<p class="ferti-dist-chart-edit-hint" id="fertiDistChartEditHint">' +
              escapeHtml(t('dist_chart_edit_hint', 'Selecciona un elemento en la leyenda para verlo solo y arrastra sus puntos. Las demás etapas se reajustan proporcionalmente para conservar 100%.')) +
            '</p>' +
            '<div class="charts-grid ferti-dist-charts-grid">' +
              '<div class="chart-container ferti-dist-chart-box">' +
                '<h4 id="fertiDistMacroChartTitle">' + escapeHtml(t('macronutrients', 'Macronutrientes')) + '</h4>' +
                '<canvas id="fertiDistMacroChart" aria-label="' + escapeHtml(t('dist_chart_macro', 'Distribución % macronutrientes')) + '"></canvas>' +
              '</div>' +
              '<div class="chart-container ferti-dist-chart-box">' +
                '<h4 id="fertiDistMicroChartTitle">' + escapeHtml(t('micronutrients', 'Micronutrientes')) + '</h4>' +
                '<canvas id="fertiDistMicroChart" aria-label="' + escapeHtml(t('dist_chart_micro', 'Distribución % micronutrientes')) + '"></canvas>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="ferti-dist-warn" id="fertiDistWarn" hidden></div>' +
        '</div>' +
      '</div>' +
      '<div class="ferti-dist-nut-menu" id="fertiDistNutMenu" hidden role="menu">' +
        '<p class="ferti-dist-nut-menu-title" id="fertiDistNutMenuTitle"></p>' +
        '<button type="button" class="ferti-dist-nut-menu-item ferti-dist-nut-menu-suggest" data-suggest-pct="1">' + escapeHtml(t('dist_suggest_btn', 'Sugerir %')) + '</button>' +
        '<button type="button" class="ferti-dist-nut-menu-item" data-shape="desc">' + escapeHtml(t('dist_shape_desc', 'Más → menos')) + '</button>' +
        '<button type="button" class="ferti-dist-nut-menu-item" data-shape="asc">' + escapeHtml(t('dist_shape_asc', 'Menos → más')) + '</button>' +
        '<button type="button" class="ferti-dist-nut-menu-item" data-shape="bell">' + escapeHtml(t('dist_shape_bell', 'Campana')) + '</button>' +
        '<button type="button" class="ferti-dist-nut-menu-item" data-shape="equal">' + escapeHtml(t('dist_shape_equal', 'Uniforme')) + '</button>' +
        '<button type="button" class="ferti-dist-nut-menu-item" data-shape="norm">' + escapeHtml(t('dist_shape_norm', 'Cerrar a 100%')) + '</button>' +
        '<div class="ferti-dist-nut-menu-copy">' +
          '<label>' + escapeHtml(t('dist_copy_from', 'Copiar de')) +
            '<select id="fertiDistCopyFrom" aria-label="' + escapeHtml(t('dist_copy_from', 'Copiar de')) + '"></select>' +
          '</label>' +
          '<button type="button" class="btn btn-info btn-sm" id="fertiDistCopyGo">' + escapeHtml(t('dist_copy_go', 'Copiar %')) + '</button>' +
        '</div>' +
        '<button type="button" class="ferti-dist-nut-menu-item" id="fertiDistCopyOthers">' + escapeHtml(t('dist_copy_others', 'Copiar este % a los demás')) + '</button>' +
      '</div>' +
      '<div class="ferti-dist-modal" id="fertiDistApplyModal" hidden>' +
        '<div class="ferti-dist-modal-box" role="dialog">' +
          '<h4>' + escapeHtml(t('dist_apply_other', 'Aplicar a otro proyecto')) + '</h4>' +
          '<p class="ferti-dist-hint">' + escapeHtml(t('dist_apply_hint', 'Copia etapas y % a ese expediente. Las dosis salen de su requerimiento.')) + '</p>' +
          '<select id="fertiDistApplySelect"></select>' +
          '<div class="ferti-dist-actions" style="margin-top:12px;">' +
            '<button type="button" class="btn btn-info btn-sm" id="fertiDistApplyGo">' + escapeHtml(t('dist_apply_go', 'Aplicar')) + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="fertiDistApplyCancel">' + escapeHtml(t('cancel', 'Cancelar')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPresetSelect(selectId) {
    var sel = document.getElementById('fertiDistPresetSelect');
    if (!sel) return;
    var current = selectId || sel.value;
    sel.innerHTML = '<option value="">' + escapeHtml(t('dist_pick_curve', '— Elegir curva —')) + '</option>';
    presetsList.slice().sort(function (a, b) {
      return String(a.title || '').localeCompare(String(b.title || ''), 'es');
    }).forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.title || p.id;
      sel.appendChild(opt);
    });
    if (presetsList.some(function (p) { return p.id === current; })) sel.value = current;
    var del = document.getElementById('fertiDistDeletePreset');
    if (del) del.disabled = !sel.value;
    syncSaveCatalogButtonLabel();
  }

  function syncSaveCatalogButtonLabel() {
    var saveBtn = document.getElementById('fertiDistSavePreset');
    var sel = document.getElementById('fertiDistPresetSelect');
    if (!saveBtn) return;
    if (sel && sel.value) {
      saveBtn.textContent = t('dist_update_catalog', '💾 Actualizar en catálogo');
    } else {
      saveBtn.textContent = t('dist_save_catalog', '💾 Guardar en catálogo');
    }
  }

  var catalogStatusTimer = null;
  function setCatalogStatus(message, kind) {
    var el = document.getElementById('fertiDistCatalogStatus');
    if (!el) return;
    if (catalogStatusTimer) {
      clearTimeout(catalogStatusTimer);
      catalogStatusTimer = null;
    }
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'ferti-dist-hint';
      return;
    }
    el.hidden = false;
    el.textContent = message;
    el.className = 'ferti-dist-hint ferti-dist-catalog-status ferti-dist-catalog-status--' + (kind || 'info');
    catalogStatusTimer = setTimeout(function () {
      el.hidden = true;
      el.textContent = '';
      el.className = 'ferti-dist-hint';
      catalogStatusTimer = null;
    }, 4500);
  }

  function notifyCatalog(message, type) {
    setCatalogStatus(message, type === 'error' ? 'error' : type === 'warning' ? 'warn' : 'ok');
    if (typeof w.showMessage === 'function') w.showMessage(message, type || 'success');
  }

  function renderTotals() {
    var el = document.getElementById('fertiDistTotals');
    if (!el) return;
    el.innerHTML = NUTS.map(function (n) {
      return '<span class="ferti-dist-chip" ' + nutCss(n) + '><strong>' + escapeHtml(nutLabel(n)) + '</strong> ' + escapeHtml(fmtDose(totals[n.id] || 0, n.ferti)) + '</span>';
    }).join('');
  }

  function readExternalCredits() {
    try {
      if (typeof w.fertiGetDistributionCredits === 'function') {
        var next = w.fertiGetDistributionCredits();
        if (next && typeof next === 'object') {
          externalCredits = {
            water: next.water && typeof next.water === 'object' ? next.water : {},
            base: next.base && typeof next.base === 'object' ? next.base : {},
            waterLinked: next.waterLinked === true,
            granularLinked: next.granularLinked === true
          };
        }
      }
    } catch (e) {}
    return externalCredits;
  }

  function creditValue(source, n) {
    return Math.max(0, parseFloat(source && source[n.ferti]) || 0);
  }

  function stageDoseBreakdown(n, ri) {
    var fraction = (parseFloat(pct[n.id] && pct[n.id][ri]) || 0) / 100;
    var req = Math.max(0, totals[n.id] || 0);
    var credits = externalCredits;
    var waterTotal = creditValue(credits.water, n);
    var baseTotal = creditValue(credits.base, n);
    var pending = Math.max(0, req - waterTotal - baseTotal);
    var water = waterTotal * fraction;
    var base = baseTotal * fraction;
    return {
      target: req * fraction,
      water: water,
      base: base,
      net: pending * fraction
    };
  }

  function kgFor(n, ri) {
    return stageDoseBreakdown(n, ri).net;
  }

  function refreshCreditsHint() {}

  function renderPct() {
    closeAssistMenu();
    readExternalCredits();
    var table = document.getElementById('fertiDistPctTable');
    if (!table) return;
    var head = '<thead><tr><th class="ferti-dist-stage-head">' + escapeHtml(t('dist_stage', 'Etapa')) + '</th>' +
      '<th class="ferti-dist-period-head">' + escapeHtml(periodHeadLabel()) + '</th>' +
      NUTS.map(function (n) {
        return '<th class="ferti-dist-nut-start ferti-dist-nut-name" ' + nutCss(n) + '>' +
          '<span class="ferti-dist-nut-head">' +
            '<span>' + escapeHtml(nutLabel(n)) + '</span>' +
            '<button type="button" class="ferti-dist-nut-menu-btn" data-assist="' + n.id + '" title="' + escapeHtml(t('dist_assist_btn', 'Apoyo: forma inicial de %')) + '" aria-label="' + escapeHtml(t('dist_assist_btn', 'Apoyo: forma inicial de %') + ' · ' + nutLabel(n)) + '" aria-haspopup="true" aria-expanded="false">▾</button>' +
          '</span>' +
        '</th>';
      }).join('') +
      '</tr></thead>';
    var body = '<tbody>' + stages.map(function (st, ri) {
      var cells = NUTS.map(function (n) {
        var v = pct[n.id] && pct[n.id][ri] != null ? pct[n.id][ri] : 0;
        var barW = Math.max(0, Math.min(100, Number(v) || 0));
        var nudgeTitle = escapeHtml(t('dist_pct_nudge', 'La barrita ajusta el %. También puedes escribir el número.'));
        return '<td class="ferti-dist-pct-cell ferti-dist-nut-start" ' + nutCss(n) + '>' +
          '<div class="ferti-dist-pct-wrap">' +
            '<input type="number" class="ferti-dist-pct" data-id="' + n.id + '" data-ri="' + ri + '" value="' + v + '" step="any" min="0" max="100" inputmode="decimal" title="' + nudgeTitle + '">' +
            '<div class="ferti-dist-pct-bar" role="slider" tabindex="-1" aria-label="' + escapeHtml(t('dist_pct_bar', 'Ajustar %')) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + barW + '">' +
              '<span class="ferti-dist-pct-bar-fill" style="width:' + barW + '%"></span>' +
            '</div>' +
          '</div>' +
        '</td>';
      }).join('');
      return '<tr>' + stageCellHtml(st, ri) + periodCellHtml(ri) + cells + '</tr>';
    }).join('') + '</tbody>';
    var footCells = NUTS.map(function (n) {
      var s = round1(sumPct(n.id));
      var ok = Math.abs(s - 100) <= 0.15;
      return '<td class="ferti-dist-nut-start ferti-dist-sum ' + (ok ? 'ok' : 'bad') + '" ' + nutCss(n) + '>' + s + '%</td>';
    }).join('');
    var foot = '<tfoot><tr><th colspan="2">Σ</th>' + footCells + '</tr></tfoot>';
    table.innerHTML = head + body + foot;
    refreshPctSums();
    refreshCreditsHint();
  }

  function refreshKgCells() {
    readExternalCredits();
    var cells = document.querySelectorAll('#fertiDistPctTable .ferti-dist-kg');
    for (var i = 0; i < cells.length; i++) {
      var id = cells[i].getAttribute('data-id');
      var ri = parseInt(cells[i].getAttribute('data-ri'), 10);
      var n = nutFromId(id);
      if (!n) continue;
      var dose = stageDoseBreakdown(n, ri);
      cells[i].textContent = fmtDose(dose.net, n.ferti);
      cells[i].title = t(
        'dist_kg_net_title',
        'Pendiente: (requerimiento − agua − granular) × %. Agua {water} · granular {base}.'
      )
        .replace('{target}', fmtDose(dose.target, n.ferti))
        .replace('{water}', fmtDose(dose.water, n.ferti))
        .replace('{base}', fmtDose(dose.base, n.ferti));
    }
    refreshCreditsHint();
  }

  function renderWaterByStage() {}

  function refreshPctSums() {
    var table = document.getElementById('fertiDistPctTable');
    var warn = document.getElementById('fertiDistWarn');
    if (table) {
      var tds = table.querySelectorAll('tfoot td');
      NUTS.forEach(function (n, i) {
        if (!tds[i]) return;
        var s = round1(sumPct(n.id));
        var ok = Math.abs(s - 100) <= 0.15;
        tds[i].textContent = s + '%';
        tds[i].className = 'ferti-dist-nut-start ferti-dist-sum ' + (ok ? 'ok' : 'bad');
        tds[i].style.setProperty('--ferti-nut', colorForNut(n.id));
      });
    }
    var bad = NUTS.some(function (n) { return Math.abs(sumPct(n.id) - 100) > 0.15; });
    if (warn) {
      warn.hidden = !bad;
      warn.textContent = bad ? t('dist_sum_warn', 'La suma de % por nutriente debe ser 100%.') : '';
    }
  }

  function fillCopyFromSelect(excludeId) {
    var from = document.getElementById('fertiDistCopyFrom');
    if (!from) return;
    var keep = from.value;
    from.innerHTML = NUTS.filter(function (n) { return n.id !== excludeId; }).map(function (n) {
      return '<option value="' + n.id + '">' + escapeHtml(nutLabel(n)) + '</option>';
    }).join('');
    if (keep && keep !== excludeId && NUTS.some(function (n) { return n.id === keep; })) from.value = keep;
    else if (from.options.length) from.selectedIndex = 0;
  }
  function closeAssistMenu() {
    assistNutId = null;
    var menu = document.getElementById('fertiDistNutMenu');
    if (menu) menu.hidden = true;
    var btns = document.querySelectorAll('#fertiDistPctTable .ferti-dist-nut-menu-btn');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-expanded', 'false');
  }
  function positionAssistMenu(btn) {
    var menu = document.getElementById('fertiDistNutMenu');
    if (!menu || !btn) return;
    var box = btn.getBoundingClientRect();
    var width = Math.max(220, menu.offsetWidth || 220);
    var left = box.left;
    if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
    var top = box.bottom + 4;
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }
  function openAssistMenu(btn, id) {
    var n = nutFromId(id);
    var menu = document.getElementById('fertiDistNutMenu');
    if (!n || !menu || !btn) return;
    if (assistNutId === id && !menu.hidden) {
      closeAssistMenu();
      return;
    }
    assistNutId = id;
    var title = document.getElementById('fertiDistNutMenuTitle');
    if (title) title.textContent = t('dist_assist_title', 'Apoyo') + ' · ' + nutLabel(n);
    fillCopyFromSelect(id);
    menu.hidden = false;
    positionAssistMenu(btn);
    var btns = document.querySelectorAll('#fertiDistPctTable .ferti-dist-nut-menu-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-expanded', btns[i].getAttribute('data-assist') === id ? 'true' : 'false');
    }
  }
  function markDistDrivesProgram() {
    distDrivesProgram = true;
    w._fertiDistDrivesProgram = true;
    w._fertiDistKeepSuggestedPct = false;
  }
  function markProgramDrivesDist() {
    distDrivesProgram = false;
    w._fertiDistDrivesProgram = false;
    // El programa movió los %: soltar plantilla del catálogo (aunque el fingerprint aún no se haya recalculado).
    if (activePresetId) {
      activePresetId = '';
      try {
        var selProg = document.getElementById('fertiDistPresetSelect');
        if (selProg) selProg.value = '';
        syncSaveCatalogButtonLabel();
      } catch (eClr) {}
    }
  }

  /** Huella de etapas + % (+ eje) para saber si la curva del proyecto sigue igual a una plantilla del catálogo. */
  function curveFingerprint(stateLike) {
    if (!stateLike) return '';
    var stStages = Array.isArray(stateLike.stages) ? stateLike.stages : [];
    var stPct = stateLike.pct && typeof stateLike.pct === 'object' ? stateLike.pct : {};
    var stAxis = stateLike.axis === 'mes' ? 'mes' : (stateLike.axis === 'semana' ? 'semana' : '');
    var parts = [stAxis, stStages.join('|')];
    NUTS.forEach(function (n) {
      var arr = Array.isArray(stPct[n.id]) ? stPct[n.id] : [];
      parts.push(
        n.id +
          ':' +
          arr
            .map(function (v) {
              return (Number(v) || 0).toFixed(1);
            })
            .join(',')
      );
    });
    return parts.join(';;');
  }

  function currentCurveFingerprint() {
    return curveFingerprint({ stages: stages, pct: pct, axis: axis });
  }

  function findPresetById(id) {
    if (!id) return null;
    for (var i = 0; i < presetsList.length; i++) {
      if (presetsList[i] && presetsList[i].id === id) return presetsList[i];
    }
    return null;
  }

  /**
   * Si la curva del proyecto ya no coincide con la plantilla marcada en el desplegable,
   * dejar «— Elegir curva —». Así al recargar no parece que “eligió” otra plantilla.
   */
  function clearActivePresetIfDiverged(opts) {
    opts = opts || {};
    if (!activePresetId) return false;
    var preset = findPresetById(activePresetId);
    if (!preset || !preset.state) {
      activePresetId = '';
      if (!opts.silentUi) {
        renderPresetSelect('');
        if (!opts.skipSave) scheduleSave();
      }
      return true;
    }
    if (curveFingerprint(preset.state) === currentCurveFingerprint()) return false;
    activePresetId = '';
    if (!opts.silentUi) {
      renderPresetSelect('');
      if (!opts.skipSave) scheduleSave();
    }
    return true;
  }

  function commitPctIds(ids, opts) {
    ensurePct();
    clearActivePresetIfDiverged({ skipSave: true });
    scheduleSave();
    syncPctInputsFromData();
    refreshKgCells();
    scheduleDistChartRefresh();
    if (opts && opts.skipProgramPush) return;
    markDistDrivesProgram();
    scheduleProgramPush(ids && ids.length === 1 ? ids[0] : undefined);
  }
  function applyShape(kind, ids) {
    ensurePct();
    ids = ids && ids.length ? ids : (assistNutId ? [assistNutId] : []);
    if (!ids.length) return;
    var len = stages.length;
    var shaped = null;
    if (kind === 'desc') shaped = shapeDesc(len);
    else if (kind === 'asc') shaped = shapeAsc(len);
    else if (kind === 'bell') shaped = shapeBell(len);
    else if (kind === 'equal') shaped = equalSplit(len);
    else if (kind !== 'norm') return;
    ids.forEach(function (id) {
      pct[id] = kind === 'norm' ? normalizePctArr(pct[id], len) : shaped.slice();
    });
    commitPctIds(ids);
    closeAssistMenu();
  }
  function copyPctOnto(fromId, toIds) {
    if (!fromId || !toIds || !toIds.length) return;
    ensurePct();
    var src = (pct[fromId] && pct[fromId].length === stages.length)
      ? pct[fromId].slice()
      : equalSplit(stages.length);
    toIds.forEach(function (id) {
      if (id === fromId) return;
      pct[id] = src.slice();
    });
    commitPctIds(toIds.filter(function (id) { return id !== fromId; }));
    closeAssistMenu();
  }
  function copyPctFromTo() {
    var fromEl = document.getElementById('fertiDistCopyFrom');
    var fromId = fromEl && fromEl.value;
    if (!fromId || !assistNutId || fromId === assistNutId) return;
    copyPctOnto(fromId, [assistNutId]);
  }
  function copyPctToOthers() {
    if (!assistNutId) return;
    copyPctOnto(assistNutId, NUTS.map(function (n) { return n.id; }));
  }
  function pendingTotalsOxide() {
    readExternalCredits();
    var out = {};
    NUTS.forEach(function (n) {
      var req = Math.max(0, totals[n.id] || 0);
      out[n.ferti] = Math.max(0, req - creditValue(externalCredits.water, n) - creditValue(externalCredits.base, n));
    });
    return out;
  }
  function applySuggestPct(opts) {
    opts = opts || {};
    var api = w.NpFertigationDistSuggest;
    if (!api || typeof api.suggestPct !== 'function') return false;
    ensurePct();
    var result = api.suggestPct(stages, { totals: pendingTotalsOxide() });
    var suggested = result && result.pct ? result.pct : result;
    if (!suggested) return false;
    NUTS.forEach(function (n) {
      if (suggested[n.id] && suggested[n.id].length === stages.length) {
        pct[n.id] = suggested[n.id].slice();
      }
    });
    commitPctIds(NUTS.map(function (n) { return n.id; }), { skipProgramPush: true });
    refreshKgCells();
    closeAssistMenu();
    w._fertiDistKeepSuggestedPct = true;
    if (!opts.silent && typeof w.showMessage === 'function') {
      w.showMessage(
        result && result.stagesInZone === false
          ? t('dist_suggest_out', 'Porcentajes colocados según las etapas. El requerimiento del ciclo ya sale de los rangos de los triángulos; revisa N-P-S o K-Ca-Mg.')
          : t('dist_suggest_done', 'Porcentajes colocados según las etapas, buscando una solución adecuada en los triángulos ternarios.'),
        result && result.stagesInZone === false ? 'warning' : 'success'
      );
    }
    return true;
  }
  function requestSuggestPct(opts) {
    opts = opts || {};
    if (!opts.silent) {
      var ok = window.confirm(
        t('dist_suggest_confirm', '¿Reemplazar los % actuales por la curva sugerida según las etapas? No toca el programa hasta la propuesta automática.')
      );
      if (!ok) return false;
    }
    return applySuggestPct(opts);
  }
  function adoptFromProgram(layout) {
    if (!layout || !Array.isArray(layout.stages) || !layout.stages.length) return false;
    distProgramSync = true;
    try {
      w._fertiDistStructureEdited = false;
      axis = layout.axis === 'mes' ? 'mes' : 'semana';
      stages = layout.stages.map(function (name) { return canonicalStage(name) || String(name || 'Nueva etapa'); });
      waterDepthByStageM3ha = Array.isArray(layout.waterDepths) ? layout.waterDepths.slice(0, stages.length) : [];
      ensurePct();
      NUTS.forEach(function (n) {
        var arr = layout.splits && layout.splits[n.id];
        if (Array.isArray(arr) && arr.length === stages.length) {
          pct[n.id] = arr.map(function (x) { return round1(parseFloat(x) || 0); });
        } else {
          pct[n.id] = equalSplit(stages.length);
        }
      });
      if (hostEl() && hostEl().dataset.ready === '1') renderAll();
      scheduleSave();
      if (typeof w.setFertiTimeUnit === 'function') {
        try { w.setFertiTimeUnit(axis, { fromDistribution: true }); } catch (e) {}
      }
      clearActivePresetIfDiverged({ skipSave: true });
    } finally {
      distProgramSync = false;
    }
    return true;
  }

  function syncPctInputsFromData() {
    var inputs = document.querySelectorAll('#fertiDistPctTable .ferti-dist-pct');
    for (var i = 0; i < inputs.length; i++) {
      var id = inputs[i].getAttribute('data-id');
      var ri = parseInt(inputs[i].getAttribute('data-ri'), 10);
      if (pct[id] && pct[id][ri] != null) inputs[i].value = pct[id][ri];
      syncPctBar(inputs[i]);
    }
    refreshKgCells();
    refreshPctSums();
  }

  function nutFromId(id) {
    for (var i = 0; i < NUTS.length; i++) {
      if (NUTS[i].id === id) return NUTS[i];
    }
    return null;
  }

  function pctAt(id, ri) {
    return pct[id] && pct[id][ri] != null ? Number(pct[id][ri]) || 0 : 0;
  }
  function programKeyFor(n) {
    if (n.id === 'n') return 'N';
    if (n.id === 'p') return 'P2O5';
    if (n.id === 'k') return 'K2O';
    if (n.id === 'ca') return 'CaO';
    if (n.id === 'mg') return 'MgO';
    if (n.id === 's') return 'SO4';
    if (n.id === 'si') return 'SiO2';
    return n.ferti;
  }
  function canLinkProgram() {
    if (axis !== 'semana' && axis !== 'mes') return false;
    return typeof w.fertiApplyDistributionTargetsToProgram === 'function';
  }
  function pushDistToProgram(nutId) {
    if (distProgramSync || !canLinkProgram()) return;
    var n = nutId ? nutFromId(nutId) : null;
    var list = n ? [n] : NUTS.slice();
    distProgramSync = true;
    var applied = false;
    try {
      list.forEach(function (nut) {
        var oxideKg = stages.map(function (_, ri) {
          return kgFor(nut, ri);
        });
        if (typeof w.fertiApplyDistributionTargetsToProgram === 'function') {
          applied = !!w.fertiApplyDistributionTargetsToProgram(programKeyFor(nut), oxideKg, { silent: true }) || applied;
        }
      });
      if (applied && typeof w.fertiFlushDistributionProgramPaint === 'function') {
        w.fertiFlushDistributionProgramPaint();
      }
    } catch (e) {}
    distProgramSync = false;
  }
  function scheduleProgramPush(nutId) {
    if (programPushTimer) clearTimeout(programPushTimer);
    programPushTimer = setTimeout(function () { pushDistToProgram(nutId); }, 280);
  }
  function applyPctFromTableInput(el) {
    if (!el || !el.classList || !el.classList.contains('ferti-dist-pct')) return false;
    if (!el.closest || !el.closest('#fertiDistPctTable')) return false;
    var id = el.getAttribute('data-id');
    var ri = parseInt(el.getAttribute('data-ri'), 10);
    if (!id || !isFinite(ri)) return false;
    if (!pct[id]) pct[id] = equalSplit(stages.length);
    pct[id][ri] = parseFloat(el.value) || 0;
    markDistDrivesProgram();
    scheduleSave();
    refreshPctSums();
    refreshKgCells();
    scheduleProgramPush(id);
    syncPctBar(el);
    scheduleDistChartRefresh();
    return true;
  }

  function syncPctBar(input) {
    if (!input || !input.closest) return;
    var wrap = input.closest('.ferti-dist-pct-wrap');
    var fill = wrap && wrap.querySelector('.ferti-dist-pct-bar-fill');
    if (!fill) return;
    var v = parseFloat(input.value);
    if (!isFinite(v)) v = 0;
    v = Math.max(0, Math.min(100, v));
    fill.style.width = v + '%';
    var bar = wrap.querySelector('.ferti-dist-pct-bar');
    if (bar) {
      bar.setAttribute('aria-valuenow', String(v));
      bar.setAttribute('aria-valuetext', v + '%');
    }
  }

  function pctFromBarEvent(bar, ev) {
    var rect = bar.getBoundingClientRect();
    var x = (ev.clientX - rect.left) / Math.max(1, rect.width);
    return round1(Math.max(0, Math.min(100, x * 100)));
  }

  function pctNudgeDelta(ev) {
    if (ev.altKey) return 0.1;
    if (ev.shiftKey) return 5;
    return 1;
  }

  function nudgePctInput(el, direction, delta) {
    var current = parseFloat(el.value);
    if (!isFinite(current)) current = 0;
    var next = round1(Math.max(0, Math.min(100, current + direction * delta)));
    el.value = String(next);
    applyPctFromTableInput(el);
  }

  function fillPresetTitle() {
    var inp = document.getElementById('fertiDistPresetTitle');
    if (!inp) return;
    var next = curveTitle().slice(0, 80);
    var current = (inp.value || '').trim();
    if (!current || current === lastAutoTitle) inp.value = next;
    lastAutoTitle = next;
  }

  function syncAxisUi() {
    var wrap = document.querySelector('#fertiDistribucionBlock .ferti-dist-axis');
    if (wrap) {
      var buttons = wrap.querySelectorAll('[data-axis]');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('is-on', buttons[i].getAttribute('data-axis') === axis);
      }
    }
    var add = document.getElementById('fertiDistAddStage');
    if (add) add.textContent = '+ ' + addStageLabel();
  }

  function renderAll() {
    var title = document.getElementById('fertiDistTitle');
    if (title) title.textContent = '📊 ' + curveTitle();
    fillPresetTitle();
    syncAxisUi();
    renderPresetSelect(activePresetId);
    renderTotals();
    try { renderPct(); } catch (ePct) {}
    try { renderWaterByStage(); } catch (eWater) {}
    scheduleDistChartRefresh();
  }

  function markDistStructureEdited() {
    w._fertiDistKeepSuggestedPct = true;
    w._fertiDistStructureEdited = true;
    distDrivesProgram = true;
    w._fertiDistDrivesProgram = true;
    clearActivePresetIfDiverged({ skipSave: true });
  }

  function refreshAfterStageCountChange() {
    markDistStructureEdited();
    try {
      if (!applySuggestPct({ silent: true })) ensurePct();
    } catch (e) {
      ensurePct();
    }
    try { saveProjectCurve(); } catch (e2) {}
    renderAll();
  }

  function addDistStage() {
    stages.push(nextAddName());
    waterDepthByStageM3ha.push(0);
    refreshAfterStageCountChange();
  }

  function removeDistStage(ri) {
    if (stages.length <= 1) return;
    ri = parseInt(ri, 10);
    if (!isFinite(ri) || ri < 0 || ri >= stages.length) return;
    NUTS.forEach(function (n) {
      if (pct[n.id]) pct[n.id].splice(ri, 1);
    });
    waterDepthByStageM3ha.splice(ri, 1);
    stages.splice(ri, 1);
    refreshAfterStageCountChange();
  }

  function bind() {
    var host = hostEl();
    if (!host) return;

    if (host.dataset.delegated !== '1') {
      host.dataset.delegated = '1';
      host.addEventListener('input', function (ev) {
        var el = ev.target;
        if (el.classList.contains('ferti-dist-water-input')) {
          var wi = parseInt(el.getAttribute('data-ri'), 10);
          waterDepthByStageM3ha[wi] = waterToSI(el.value);
          scheduleSave();
          if (typeof w.fertiRefreshLinkedWaterKgFromLamina === 'function') {
            try { w.fertiRefreshLinkedWaterKgFromLamina(); } catch (e) {}
          }
          refreshKgCells();
          return;
        }
        if (el.classList.contains('ferti-dist-pct')) {
          applyPctFromTableInput(el);
        }
      });
      host.addEventListener('change', function (ev) {
        var el = ev.target;
        if (el && el.classList.contains('ferti-dist-stage')) {
          var si = parseInt(el.getAttribute('data-ri'), 10);
          stages[si] = canonicalStage(el.value);
          scheduleSave();
          renderWaterByStage();
          scheduleDistChartRefresh();
          return;
        }
        if (ev.target && ev.target.id === 'fertiDistPresetSelect') {
          var del = document.getElementById('fertiDistDeletePreset');
          if (del) del.disabled = !ev.target.value;
          syncSaveCatalogButtonLabel();
          var id = ev.target.value;
          activePresetId = id || '';
          if (!id) {
            scheduleSave();
            return;
          }
          var p = null;
          for (var i = 0; i < presetsList.length; i++) {
            if (presetsList[i].id === id) { p = presetsList[i]; break; }
          }
          if (!p || !p.state) return;
          applyPctFromState(p.state);
          activePresetId = id;
          markDistDrivesProgram();
          var titleInp = document.getElementById('fertiDistPresetTitle');
          if (titleInp) {
            titleInp.value = (p.title || curveTitle()).slice(0, 120);
            lastAutoTitle = titleInp.value;
          }
          scheduleSave();
          renderAll();
          syncSaveCatalogButtonLabel();
        }
      });
      host.addEventListener('click', function (ev) {
        var axisBtn = ev.target.closest && ev.target.closest('[data-axis]');
        if (axisBtn && axisBtn.closest('.ferti-dist-axis')) {
          setAxis(axisBtn.getAttribute('data-axis'));
          return;
        }
        var assistBtn = ev.target.closest && ev.target.closest('.ferti-dist-nut-menu-btn');
        if (assistBtn) {
          openAssistMenu(assistBtn, assistBtn.getAttribute('data-assist'));
          return;
        }
        var suggestMenuBtn = ev.target.closest && ev.target.closest('[data-suggest-pct]');
        if (suggestMenuBtn && suggestMenuBtn.closest('#fertiDistNutMenu')) {
          requestSuggestPct();
          return;
        }
        var shapeBtn = ev.target.closest && ev.target.closest('[data-shape]');
        if (shapeBtn && shapeBtn.closest('#fertiDistNutMenu')) {
          applyShape(shapeBtn.getAttribute('data-shape'));
          return;
        }
        if (ev.target && ev.target.id === 'fertiDistCopyGo') {
          copyPctFromTo();
          return;
        }
        if (ev.target && ev.target.id === 'fertiDistCopyOthers') {
          copyPctToOthers();
          return;
        }
        var pctBtn = ev.target.closest && ev.target.closest('.ferti-dist-pct-btn');
        if (pctBtn) {
          ev.preventDefault();
          var wrap = pctBtn.closest('.ferti-dist-pct-wrap');
          var input = wrap && wrap.querySelector('.ferti-dist-pct');
          if (!input) return;
          var dir = Number(pctBtn.getAttribute('data-dir')) || 0;
          nudgePctInput(input, dir, 1);
          input.focus();
          return;
        }
      });
      host.addEventListener('pointerdown', function (ev) {
        var bar = ev.target.closest && ev.target.closest('.ferti-dist-pct-bar');
        if (!bar || !host.contains(bar)) return;
        ev.preventDefault();
        var wrap = bar.closest('.ferti-dist-pct-wrap');
        var input = wrap && wrap.querySelector('.ferti-dist-pct');
        if (!input) return;
        function move(e) {
          input.value = String(pctFromBarEvent(bar, e));
          applyPctFromTableInput(input);
        }
        move(ev);
        function up() {
          document.removeEventListener('pointermove', move);
          document.removeEventListener('pointerup', up);
        }
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
      });
    }

    var suggestBtn = document.getElementById('fertiDistSuggestPct');
    if (suggestBtn) suggestBtn.onclick = function () {
      requestSuggestPct();
    };

    var saveBtn = document.getElementById('fertiDistSavePreset');
    if (saveBtn) saveBtn.addEventListener('click', function () {
      if (saveBtn.disabled || saveBtn.dataset.busy === '1') {
        notifyCatalog(
          t('dist_save_wait', '⏳ Ya se guardó. Espera un momento antes de volver a pulsar.'),
          'warning'
        );
        return;
      }
      var inp = document.getElementById('fertiDistPresetTitle');
      var title = inp && inp.value ? inp.value.trim() : '';
      if (!title) title = curveTitle();
      title = title.slice(0, 120);
      if (!title) {
        notifyCatalog(
          t('dist_save_need_title', '⚠️ Ponle un título a la curva antes de guardarla en el catálogo.'),
          'warning'
        );
        if (inp) inp.focus();
        return;
      }
      var st = snapshotState();
      st.title = title;
      delete st.waterDepthByStageM3ha;
      var sel = document.getElementById('fertiDistPresetSelect');
      var selectedId = sel && sel.value ? sel.value : '';
      var existing = null;
      if (selectedId) {
        for (var i = 0; i < presetsList.length; i++) {
          if (presetsList[i].id === selectedId) {
            existing = presetsList[i];
            break;
          }
        }
      }
      var savedId;
      if (existing) {
        existing.title = title;
        existing.state = st;
        existing.savedAt = Date.now();
        savedId = existing.id;
        activePresetId = savedId;
        persistPresetsBucket();
        renderPresetSelect(savedId);
        notifyCatalog(
          t('dist_updated', '✅ Curva actualizada en el catálogo') + ': «' + title + '»',
          'success'
        );
      } else {
        savedId = 'pex_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        presetsList.push({
          id: savedId,
          title: title,
          state: st,
          savedAt: Date.now()
        });
        activePresetId = savedId;
        persistPresetsBucket();
        renderPresetSelect(savedId);
        notifyCatalog(
          t('dist_saved', '✅ Curva agregada al catálogo') + ': «' + title + '»',
          'success'
        );
      }
      lastAutoTitle = '';
      fillPresetTitle();
      markDistDrivesProgram();
      scheduleSave();
      saveBtn.dataset.busy = '1';
      saveBtn.disabled = true;
      setTimeout(function () {
        saveBtn.dataset.busy = '';
        saveBtn.disabled = false;
        syncSaveCatalogButtonLabel();
      }, 2000);
    });

    var delBtn = document.getElementById('fertiDistDeletePreset');
    if (delBtn) delBtn.addEventListener('click', function () {
      var sel = document.getElementById('fertiDistPresetSelect');
      if (!sel || !sel.value) return;
      var id = sel.value;
      var titleDel = '';
      presetsList.forEach(function (p) { if (p.id === id) titleDel = p.title; });
      if (!confirm(t('dist_confirm_del', '¿Eliminar la curva «') + titleDel + t('dist_confirm_del_2', '» del catálogo?'))) return;
      presetsList = presetsList.filter(function (p) { return p.id !== id; });
      if (activePresetId === id) activePresetId = '';
      persistPresetsBucket();
      renderPresetSelect('');
      scheduleSave();
      notifyCatalog(
        t('dist_deleted', '🗑 Curva eliminada del catálogo') + (titleDel ? ': «' + titleDel + '»' : ''),
        'success'
      );
    });

    var applyBtn = document.getElementById('fertiDistApplyOther');
    if (applyBtn) applyBtn.addEventListener('click', openApplyModal);
    var cancel = document.getElementById('fertiDistApplyCancel');
    if (cancel) cancel.addEventListener('click', closeApplyModal);
    var go = document.getElementById('fertiDistApplyGo');
    if (go) go.addEventListener('click', applyToSelectedProject);
  }

  function syncProgramTimeUnit(next) {
    if (next !== 'semana' && next !== 'mes') return;
    if (typeof w.setFertiTimeUnit !== 'function') return;
    try { w.setFertiTimeUnit(next, { fromDistribution: true }); } catch (e) {}
  }

  function setAxis(next, opts) {
    opts = opts || {};
    next = next === 'mes' ? 'mes' : 'semana';
    if (next === axis) return false;
    axis = next;
    normalizePhenologyNames();
    try { writeSurgicalTimeUnit(next); } catch (eTu) {}
    if (!opts.silent) syncProgramTimeUnit(next);
    // Persistir al instante: si solo hay debounce, un remount puede volver a Semana.
    if (!booting) {
      try { saveProjectCurve(); } catch (eSave) {}
    } else {
      scheduleSave();
    }
    try { if (typeof w.saveFertirriegoProgram === 'function' && w.fertiProgramInitialized) w.saveFertirriegoProgram(); } catch (e) {}
    renderAll();
    return true;
  }

  function listOtherProjects() {
    var cur = projectId();
    var list = [];
    try {
      if (typeof w.np_loadProjects === 'function') {
        list = w.np_loadProjects() || [];
      } else if (w.nutriPlantStorage && typeof w.nutriPlantStorage.getAllProjects === 'function') {
        list = w.nutriPlantStorage.getAllProjects() || [];
      } else if (w.projectManager && typeof w.projectManager.getAllProjects === 'function') {
        list = w.projectManager.getAllProjects() || [];
      }
    } catch (e) {}
    return list.filter(function (p) { return p && p.id && p.id !== cur; });
  }

  function destReqTotals(dest) {
    var out = {};
    NUTS.forEach(function (n) { out[n.id] = 0; });
    try {
      var req = dest && dest.fertirriego && dest.fertirriego.requirements;
      if (!req) return out;
      NUTS.forEach(function (n) {
        var adj = req.adjustment && typeof req.adjustment[n.ferti] === 'number' ? req.adjustment[n.ferti] : 0;
        var eff = req.efficiency && typeof req.efficiency[n.ferti] === 'number' ? req.efficiency[n.ferti] : 0;
        var div = eff > 0 ? eff / 100 : 1;
        out[n.id] = div ? adj / div : 0;
      });
    } catch (e) {}
    return out;
  }

  function openApplyModal() {
    var modal = document.getElementById('fertiDistApplyModal');
    var sel = document.getElementById('fertiDistApplySelect');
    if (!modal || !sel) return;
    var others = listOtherProjects();
    sel.innerHTML = others.length
      ? others.map(function (p) {
          return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name || p.title || p.id) + '</option>';
        }).join('')
      : '<option value="">' + escapeHtml(t('dist_no_other', 'No hay otros proyectos')) + '</option>';
    modal.hidden = false;
  }
  function closeApplyModal() {
    var modal = document.getElementById('fertiDistApplyModal');
    if (modal) modal.hidden = true;
  }
  function applyToSelectedProject() {
    var sel = document.getElementById('fertiDistApplySelect');
    var destId = sel && sel.value;
    if (!destId) return;
    var key = 'nutriplant_project_' + destId;
    var dest = {};
    try { dest = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { dest = {}; }
    if (dest.calculators && dest.calculators.extraccionEtapa) {
      if (!confirm(t('dist_replace_warn', 'Ese proyecto ya tiene distribución. ¿Reemplazar etapas y %?'))) return;
    }
    var reqTotals = destReqTotals(dest);
    var state = snapshotState();
    state.title = curveTitle(destId);
    state.waterDepthByStageM3ha = stages.map(function () { return 0; });
    state.nutrients = NUTS.map(function (n) {
      return { id: n.id, label: n.label, total: reqTotals[n.id] || 0, optional: false };
    });
    if (!dest.calculators || typeof dest.calculators !== 'object') dest.calculators = {};
    dest.calculators.extraccionEtapa = state;
    dest.updatedAt = new Date().toISOString();
    try { localStorage.setItem(key, JSON.stringify(dest)); } catch (e2) {}
    try {
      if (typeof w.nutriplantSyncProjectToCloud === 'function') w.nutriplantSyncProjectToCloud(destId, dest);
    } catch (e3) {}
    closeApplyModal();
    alert(t('dist_applied', 'Curva aplicada a') + ' ' + projectName(destId));
  }

  var distMacroChart = null;
  var distMicroChart = null;
  var distChartRaf = 0;
  var distChartResizeTimer = null;
  var distChartSelected = { macro: null, micro: null };
  var distActiveChartDrag = null;
  var DIST_MACRO_IDS = { n: 1, p: 1, k: 1, ca: 1, mg: 1, s: 1 };
  var DIST_MICRO_IDS = { fe: 1, mn: 1, b: 1, zn: 1, cu: 1, mo: 1, si: 1 };

  function destroyDistCharts() {
    if (distMacroChart) {
      try { distMacroChart.destroy(); } catch (e) {}
      distMacroChart = null;
    }
    if (distMicroChart) {
      try { distMicroChart.destroy(); } catch (e) {}
      distMicroChart = null;
    }
  }

  function distChartNiceYMax(rawMax) {
    if (!(rawMax > 0)) return 25;
    if (rawMax >= 94.5) return 100;
    var padded = rawMax + 4;
    if (padded > 100) padded = 100;
    var step = padded <= 50 ? 5 : 10;
    var nice = Math.ceil(padded / step) * step;
    if (nice > 100) nice = 100;
    if (nice < 20) nice = 20;
    return nice;
  }

  function distChartGroupMax(idMap) {
    var max = 0;
    NUTS.forEach(function (n) {
      if (!idMap[n.id]) return;
      (pct[n.id] || []).forEach(function (v) {
        var y = Number(v) || 0;
        if (y > max) max = y;
      });
    });
    return max;
  }

  function distChartLabels() {
    return stages.map(function (st, i) { return rowDisplayLabel(st, i); });
  }

  function loadDistChartJs(callback) {
    if (typeof callback !== 'function') callback = function () {};
    if (typeof w.loadChartJs === 'function') {
      w.loadChartJs(callback);
      return;
    }
    if (w.Chart) {
      callback();
      return;
    }
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
    s.onload = callback;
    document.head.appendChild(s);
  }

  function distChartStyle(totalStages) {
    var chartStroke = totalStages >= 24 ? 1.6 : (totalStages >= 16 ? 1.8 : 2.0);
    var chartPoint = chartStroke + 0.25;
    var xTickRotation = totalStages >= 16 ? 48 : 38;
    var xTickAutoSkip = totalStages >= 10;
    var xLabelBottomPad = xTickRotation >= 45 ? 48 : 40;
    return {
      chartStroke: chartStroke,
      chartPoint: chartPoint,
      chartPointHover: chartPoint + 1.1,
      chartPointBorder: Math.max(1.2, chartStroke - 0.2),
      xTickRotation: xTickRotation,
      xTickAutoSkip: xTickAutoSkip,
      xLabelBottomPad: xLabelBottomPad
    };
  }

  function distChartMakeDataset(n, style) {
    var color = colorForNut(n.id);
    return {
      label: nutLabel(n),
      _fertiDistNutId: n.id,
      data: stages.map(function (_, ri) { return pctAt(n.id, ri); }),
      borderColor: color,
      backgroundColor: 'transparent',
      tension: 0.3,
      borderWidth: style.chartStroke,
      pointRadius: style.chartPoint,
      pointHoverRadius: style.chartPointHover,
      pointHitRadius: Math.max(9, style.chartPointHover + 2),
      pointBorderWidth: style.chartPointBorder,
      pointBackgroundColor: color,
      pointBorderColor: '#ffffff'
    };
  }

  function distChartApplySelection(chart, group) {
    if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return;
    var selectedId = distChartSelected[group] || null;
    var hasSelected = selectedId && chart.data.datasets.some(function (dataset) {
      return dataset._fertiDistNutId === selectedId;
    });
    if (!hasSelected) {
      selectedId = null;
      distChartSelected[group] = null;
    }
    chart.data.datasets.forEach(function (dataset, index) {
      chart.setDatasetVisibility(index, !selectedId || dataset._fertiDistNutId === selectedId);
    });
    if (chart.canvas && chart.canvas.classList) {
      chart.canvas.classList.toggle('is-dist-chart-selected', !!selectedId);
      chart.canvas.setAttribute('aria-describedby', 'fertiDistChartEditHint');
    }
  }

  function distChartSelectFromLegend(chart, group, datasetIndex) {
    if (!chart || !chart.data || !chart.data.datasets[datasetIndex]) return;
    var nutrientId = chart.data.datasets[datasetIndex]._fertiDistNutId;
    if (!nutrientId) return;
    distChartSelected[group] = distChartSelected[group] === nutrientId ? null : nutrientId;
    distChartApplySelection(chart, group);
    try { chart.update('none'); } catch (e) { chart.update(); }
  }

  function distChartMakeOptions(style, yMax, group) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 180, easing: 'easeOutQuad' },
      layout: { padding: { bottom: style.xLabelBottomPad, top: 6, left: 2, right: 6 } },
      plugins: {
        legend: {
          position: 'top',
          onClick: function (event, item, legend) {
            if (event && event.native && typeof event.native.preventDefault === 'function') {
              event.native.preventDefault();
            }
            distChartSelectFromLegend(legend.chart, group, item.datasetIndex);
          },
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 10,
            boxHeight: 10,
            generateLabels: function (chart) {
              var selectedId = distChartSelected[group] || null;
              return chart.data.datasets.map(function (ds, i) {
                return {
                  text: ds.label || '',
                  fillStyle: ds.borderColor,
                  strokeStyle: ds.borderColor,
                  lineWidth: ds.borderWidth || 2,
                  hidden: !chart.isDatasetVisible(i),
                  datasetIndex: i,
                  fontColor: !selectedId || selectedId === ds._fertiDistNutId ? ds.borderColor : '#94a3b8',
                  pointStyle: 'circle'
                };
              });
            }
          }
        },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              var val = ctx.parsed && ctx.parsed.y != null ? ctx.parsed.y : 0;
              return (ctx.dataset.label || '') + ': ' + (Math.round(val * 10) / 10) + '%';
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          suggestedMax: yMax,
          max: yMax,
          title: { display: true, text: t('dist_chart_y', '% de distribución') },
          ticks: {
            stepSize: yMax <= 50 ? 5 : 10,
            precision: 0
          },
          grid: { drawTicks: true }
        },
        x: {
          type: 'category',
          title: { display: true, text: t('stage', 'Etapa') },
          ticks: {
            minRotation: style.xTickRotation,
            maxRotation: style.xTickRotation,
            autoSkip: style.xTickAutoSkip,
            autoSkipPadding: 4
          }
        }
      }
    };
  }

  function distChartSyncSeries(chart, labels, datasets, options, group) {
    chart.data.labels = labels.slice();
    datasets.forEach(function (next, idx) {
      var curr = chart.data.datasets[idx];
      if (curr) {
        Object.assign(curr, next);
        curr.data = Array.isArray(next.data) ? next.data.slice() : next.data;
      } else {
        chart.data.datasets.push(Object.assign({}, next, {
          data: Array.isArray(next.data) ? next.data.slice() : next.data
        }));
      }
    });
    chart.data.datasets.length = datasets.length;
    chart.options = options;
    distChartApplySelection(chart, group);
    chart.update();
  }

  function distChartDestroyIfOrphaned(chart) {
    if (!chart) return null;
    try {
      if (!chart.canvas || !chart.canvas.isConnected) {
        try { chart.destroy(); } catch (e) {}
        return null;
      }
    } catch (e2) {
      try { chart.destroy(); } catch (e3) {}
      return null;
    }
    return chart;
  }

  function distChartBuildDatasets(idMap, style) {
    return NUTS.filter(function (n) { return idMap[n.id]; }).map(function (n) {
      return distChartMakeDataset(n, style);
    });
  }

  function distChartPaintOne(canvasId, chartRef, idMap, style, yMax, labels, group) {
    var ctx = document.getElementById(canvasId);
    if (!ctx) return chartRef;
    var datasets = distChartBuildDatasets(idMap, style);
    var options = distChartMakeOptions(style, yMax, group);
    chartRef = distChartDestroyIfOrphaned(chartRef);
    if (!chartRef) {
      try {
        chartRef = new w.Chart(ctx.getContext('2d'), {
          type: 'line',
          data: { labels: labels, datasets: datasets },
          options: options
        });
        distChartApplySelection(chartRef, group);
        chartRef.update('none');
      } catch (e) {
        console.warn('Dist chart create:', canvasId, e);
        chartRef = null;
      }
      return chartRef;
    }
    try {
      distChartSyncSeries(chartRef, labels, datasets, options, group);
    } catch (e2) {
      console.warn('Dist chart sync, recreando', canvasId, e2);
      try { chartRef.destroy(); } catch (e3) {}
      chartRef = null;
      try {
        chartRef = new w.Chart(ctx.getContext('2d'), {
          type: 'line',
          data: { labels: labels, datasets: datasets },
          options: distChartMakeOptions(style, yMax, group)
        });
        distChartApplySelection(chartRef, group);
        chartRef.update('none');
      } catch (e4) {
        console.warn('Dist chart recreate:', canvasId, e4);
      }
    }
    return chartRef;
  }

  function distSyncPctColumnInputs(nutrientId) {
    var inputs = document.querySelectorAll('#fertiDistPctTable .ferti-dist-pct');
    for (var i = 0; i < inputs.length; i += 1) {
      if (inputs[i].getAttribute('data-id') !== nutrientId) continue;
      var rowIndex = parseInt(inputs[i].getAttribute('data-ri'), 10);
      if (pct[nutrientId] && pct[nutrientId][rowIndex] != null) {
        inputs[i].value = pct[nutrientId][rowIndex];
      }
      syncPctBar(inputs[i]);
    }
    refreshKgCells();
    refreshPctSums();
  }

  function distChartUpdatePctData(nutrientId) {
    [distMacroChart, distMicroChart].forEach(function (chart) {
      if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return;
      var dataset = chart.data.datasets.find(function (item) {
        return item._fertiDistNutId === nutrientId;
      });
      if (!dataset) return;
      dataset.data = stages.map(function (_, rowIndex) { return pctAt(nutrientId, rowIndex); });
      try { chart.update('none'); } catch (e) { chart.update(); }
    });
  }

  function distSetChartDragging(canvas, active) {
    if (canvas && canvas.classList) canvas.classList.toggle('is-dist-chart-dragging', !!active);
    var box = canvas && canvas.closest ? canvas.closest('.ferti-dist-chart-box') : null;
    if (box && box.classList) box.classList.toggle('is-dist-chart-dragging', !!active);
  }

  function distBindChartPointDragging(canvas, getChart, group) {
    if (!canvas || canvas._fertiDistPointDragBound) return;
    canvas._fertiDistPointDragBound = true;

    canvas.addEventListener('pointerdown', function (event) {
      var selectedId = distChartSelected[group];
      if (!selectedId) return;
      var chart = getChart();
      if (!chart || typeof chart.getElementsAtEventForMode !== 'function') return;
      var hits = chart.getElementsAtEventForMode(event, 'nearest', { intersect: true }, true);
      if (!hits || !hits.length) return;
      var hit = hits[0];
      var dataset = chart.data.datasets[hit.datasetIndex];
      if (!dataset || dataset._fertiDistNutId !== selectedId || !stages[hit.index]) return;
      distActiveChartDrag = {
        canvas: canvas,
        chart: chart,
        group: group,
        nutrientId: selectedId,
        stageIndex: hit.index,
        pointerId: event.pointerId
      };
      try { canvas.setPointerCapture(event.pointerId); } catch (e) {}
      distSetChartDragging(canvas, true);
      event.preventDefault();
    });

    canvas.addEventListener('pointermove', function (event) {
      var drag = distActiveChartDrag;
      if (!drag || drag.canvas !== canvas || drag.pointerId !== event.pointerId) return;
      var scale = drag.chart && drag.chart.scales && drag.chart.scales.y;
      var editApi = w.NpFertigationDistEdit;
      if (!scale || typeof scale.getValueForPixel !== 'function' ||
          !editApi || typeof editApi.redistributePctAtStage !== 'function') return;
      var rect = canvas.getBoundingClientRect();
      var yPixel = event.clientY - rect.top;
      var nextValue = Math.max(0, Math.min(100, scale.getValueForPixel(yPixel)));
      pct[drag.nutrientId] = editApi.redistributePctAtStage(
        pct[drag.nutrientId],
        drag.stageIndex,
        nextValue
      );
      distSyncPctColumnInputs(drag.nutrientId);
      distChartUpdatePctData(drag.nutrientId);
      event.preventDefault();
    });

    var finish = function (event) {
      var drag = distActiveChartDrag;
      if (!drag || drag.canvas !== canvas || drag.pointerId !== event.pointerId) return;
      distActiveChartDrag = null;
      try { canvas.releasePointerCapture(event.pointerId); } catch (e) {}
      distSetChartDragging(canvas, false);
      commitPctIds([drag.nutrientId]);
      event.preventDefault();
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
  }

  function resizeDistCharts() {
    try {
      if (distMacroChart && typeof distMacroChart.resize === 'function') distMacroChart.resize();
    } catch (e) {}
    try {
      if (distMicroChart && typeof distMicroChart.resize === 'function') distMicroChart.resize();
    } catch (e2) {}
  }

  function refreshDistCharts() {
    if (!hostEl() || hostEl().dataset.ready !== '1') return;
    if (!document.getElementById('fertiDistMacroChart') && !document.getElementById('fertiDistMicroChart')) return;
    loadDistChartJs(function () {
      if (typeof w.Chart === 'undefined') return;
      var labels = distChartLabels();
      var totalStages = labels.length;
      if (!totalStages) return;
      var style = distChartStyle(totalStages);
      var macroTitle = document.getElementById('fertiDistMacroChartTitle');
      if (macroTitle) macroTitle.textContent = t('macronutrients', 'Macronutrientes');
      var microTitle = document.getElementById('fertiDistMicroChartTitle');
      if (microTitle) microTitle.textContent = t('micronutrients', 'Micronutrientes');
      var macroYMax = distChartNiceYMax(distChartGroupMax(DIST_MACRO_IDS));
      var microYMax = distChartNiceYMax(distChartGroupMax(DIST_MICRO_IDS));
      distMacroChart = distChartPaintOne('fertiDistMacroChart', distMacroChart, DIST_MACRO_IDS, style, macroYMax, labels, 'macro');
      distMicroChart = distChartPaintOne('fertiDistMicroChart', distMicroChart, DIST_MICRO_IDS, style, microYMax, labels, 'micro');
      distBindChartPointDragging(document.getElementById('fertiDistMacroChart'), function () { return distMacroChart; }, 'macro');
      distBindChartPointDragging(document.getElementById('fertiDistMicroChart'), function () { return distMicroChart; }, 'micro');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          resizeDistCharts();
          setTimeout(resizeDistCharts, 120);
        });
      });
    });
  }

  function scheduleDistChartRefresh() {
    if (distChartRaf) return;
    distChartRaf = w.requestAnimationFrame(function () {
      distChartRaf = 0;
      refreshDistCharts();
    });
  }

  if (!w._npFertiDistChartsResizeBound) {
    w._npFertiDistChartsResizeBound = true;
    w.addEventListener('resize', function () {
      if (distChartResizeTimer) clearTimeout(distChartResizeTimer);
      distChartResizeTimer = setTimeout(function () {
        if (hostEl() && hostEl().dataset.ready === '1') resizeDistCharts();
      }, 120);
    });
  }

  async function mount(realRequirement) {
    var host = hostEl();
    if (!host) return;
    if (realRequirement) applyTotals(realRequirement);
    var pid = projectId();
    var needBoot = !host.dataset.ready || host.dataset.pid !== pid;
    if (needBoot) {
      mounted = false;
      host.dataset.bound = '';
      // Quitar ready durante el boot: si queda en 1, el Programa cree que el eje vivo es Semana y lo pisa.
      host.dataset.ready = '';
      host.dataset.pid = '';
      booting = true;
      host.innerHTML = shellHtml();
      bind();
      stages = DEFAULT_STAGES.slice();
      axis = 'semana';
      pct = {};
      activePresetId = '';
      distDrivesProgram = false;
      w._fertiDistDrivesProgram = false;
      distChartSelected = { macro: null, micro: null };
      distActiveChartDrag = null;
      waterDepthByStageM3ha = [];
      ensurePct();
      NUTS.forEach(function (n) {
        if (totals[n.id] == null) totals[n.id] = 0;
      });
      var saved = await loadProjectCurve();
      if (saved) applyPctFromState(saved);
      var progSnap = null;
      try {
        var pidProg = projectId();
        if (pidProg) {
          var rawProg = localStorage.getItem('nutriplant_project_' + pidProg);
          if (rawProg) {
            var oProg = JSON.parse(rawProg);
            var prog =
              (oProg && oProg.fertirriego && oProg.fertirriego.program) ||
              (oProg && oProg.fertirriegoProgram) ||
              null;
            if (prog && (prog.timeUnit === 'mes' || prog.timeUnit === 'semana')) {
              progSnap = {
                timeUnit: prog.timeUnit,
                timestamp: prog.timestamp || prog.updatedAt || oProg.updated_at || oProg.updatedAt || null
              };
            }
          }
        }
      } catch (eProg) {}
      // Prioridad al boot (evita flash Semana):
      // 0) clave quirúrgica np_ferti_time_unit_*
      // 1) Programa ya cargado en memoria
      // 2) timeUnit guardado del programa
      // 3) eje guardado de Distribución
      try {
        var surgical = readSurgicalTimeUnit(pid);
        if (surgical && (surgical.unit === 'mes' || surgical.unit === 'semana')) {
          axis = surgical.unit;
        } else if (w.fertiProgramInitialized && typeof w.getFertiTimeUnit === 'function') {
          var liveUnit = w.getFertiTimeUnit();
          if (liveUnit === 'mes' || liveUnit === 'semana') {
            axis = liveUnit;
          } else if (progSnap && (progSnap.timeUnit === 'mes' || progSnap.timeUnit === 'semana')) {
            axis = progSnap.timeUnit;
          } else if (saved && (saved.axis === 'mes' || saved.axis === 'semana')) {
            axis = saved.axis;
          }
        } else if (progSnap && (progSnap.timeUnit === 'mes' || progSnap.timeUnit === 'semana')) {
          axis = progSnap.timeUnit;
        } else if (saved && (saved.axis === 'mes' || saved.axis === 'semana')) {
          axis = saved.axis;
        }
      } catch (e4) {
        var surgical2 = readSurgicalTimeUnit(pid);
        if (surgical2 && (surgical2.unit === 'mes' || surgical2.unit === 'semana')) axis = surgical2.unit;
        else if (progSnap && (progSnap.timeUnit === 'mes' || progSnap.timeUnit === 'semana')) axis = progSnap.timeUnit;
        else if (saved && (saved.axis === 'mes' || saved.axis === 'semana')) axis = saved.axis;
      }
      if (axis !== 'mes') axis = 'semana';
      try { writeSurgicalTimeUnit(axis, pid); } catch (eWriteTu) {}
      var migratedWater = false;
      if (!saved || !Array.isArray(saved.waterDepthByStageM3ha)) {
        try {
          if (typeof w.fertiGetProgramWaterByStage === 'function') {
            var legacyWater = w.fertiGetProgramWaterByStage();
            if (Array.isArray(legacyWater) && legacyWater.length) {
              waterDepthByStageM3ha = legacyWater.slice(0, stages.length).map(function (v) {
                return Math.max(0, parseFloat(v) || 0);
              });
              ensurePct();
              migratedWater = true;
            }
          }
        } catch (e3) {}
      }
      await hydratePresets();
      // Tras cargar: solo dejar plantilla seleccionada si sigue coincidiendo con la curva del proyecto.
      clearActivePresetIfDiverged({ silentUi: true, skipSave: true });
      host.dataset.ready = '1';
      host.dataset.pid = pid;
      mounted = true;
      booting = false;
      renderAll();
      if (typeof w.setFertiTimeUnit === 'function') {
        try {
          // Si el Programa ya cargó (p. ej. Mes), Dist se alinea a él; no empujar Semana por defecto.
          if (w.fertiProgramInitialized && typeof w.getFertiTimeUnit === 'function') {
            var progUnit = w.getFertiTimeUnit();
            if (progUnit === 'mes' || progUnit === 'semana') {
              if (axis !== progUnit) {
                axis = progUnit;
                syncAxisUi();
              }
            } else {
              w.setFertiTimeUnit(axis, { fromDistribution: true });
            }
          } else {
            w.setFertiTimeUnit(axis, { fromDistribution: true });
          }
        } catch (e5) {}
      }
      if (migratedWater) saveProjectCurve();
      // Si el programa ya tiene dosis, el % se alinea a esa gráfica. No se reescriben las dosis al recargar.
      alignDistToLoadedProgram();
      clearActivePresetIfDiverged();
      return;
    }
    renderAll();
    alignDistToLoadedProgram();
  }

  /** El programa puede no estar en memoria si se abrió Requerimiento o se recargó. Cargarlo y alinear el %. */
  function alignDistToLoadedProgram() {
    try {
      if (typeof w.flushFertiProgramIfDirty === 'function') w.flushFertiProgramIfDirty();
      if (w.fertiProgramInitialized !== true && typeof w.loadFertirriegoProgram === 'function') {
        w.loadFertirriegoProgram();
      }
    } catch (eLoad) {}
    try {
      if (typeof w.fertiAdoptDistributionFromProgram === 'function') {
        w.fertiAdoptDistributionFromProgram({ auto: true });
      }
    } catch (e6) {}
  }

  w.fertiDistRefreshChart = refreshDistCharts;
  w.fertiDistMount = mount;
  w.fertiDistSyncTimeUnit = function (unit) {
    var next = unit === 'mes' ? 'mes' : 'semana';
    if (axis === next) {
      if (hostEl() && hostEl().dataset.ready === '1') syncAxisUi();
      return;
    }
    setAxis(next, { silent: true });
  };
  w.fertiDistGetAxis = function () {
    return axis === 'mes' ? 'mes' : 'semana';
  };
  w.fertiDistAdoptFromProgram = adoptFromProgram;
  w.fertiDistDrivesProgram = function () {
    return !!distDrivesProgram || w._fertiDistDrivesProgram === true;
  };
  w.fertiDistApplyProgramNutrientSplit = function (splits) {
    if (distProgramSync || !splits || typeof splits !== 'object') return;
    var changed = false;
    distProgramSync = true;
    try {
      markProgramDrivesDist();
      NUTS.forEach(function (n) {
        var arr = splits[n.id];
        if (!Array.isArray(arr) || arr.length !== stages.length) return;
        pct[n.id] = arr.map(function (x) { return round1(parseFloat(x) || 0); });
        changed = true;
      });
      if (changed) {
        ensurePct();
        if (hostEl() && hostEl().dataset.ready === '1') {
          renderAll();
        } else {
          scheduleDistChartRefresh();
        }
        scheduleSave();
      }
    } finally {
      distProgramSync = false;
    }
  };
  w.fertiDistExportState = function () {
    if (!mounted || !hostEl() || hostEl().dataset.ready !== '1') return null;
    return JSON.parse(JSON.stringify(snapshotState()));
  };
  w.fertiDistSetWaterByStage = function (arr) {
    ensurePct();
    var n = stages.length;
    if (!n) return;
    var next = [];
    var i;
    for (i = 0; i < n; i++) next[i] = Math.max(0, Number(arr && arr[i]) || 0);
    waterDepthByStageM3ha = next;
    scheduleSave();
  };
  w.fertiDistGetStoredState = function () {
    var pid = projectId();
    var uid = userId();
    if (!pid || !uid) return null;
    try {
      var raw = localStorage.getItem('np_extraccion_etapa_' + uid + '_' + pid);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {}
    return null;
  };
  w.fertiDistSyncFromRequirement = function (realRequirement) {
    applyTotals(realRequirement || {});
    if (!hostEl() || !hostEl().dataset.ready) {
      mount(realRequirement);
      return;
    }
    renderAll();
    alignDistToLoadedProgram();
    scheduleSave();
  };

  function rebuildPresentation() {
    var host = hostEl();
    if (!host || host.dataset.ready !== '1') return;
    destroyDistCharts();
    host.innerHTML = shellHtml();
    bind();
    renderAll();
  }
  w.addEventListener('np:prefs-changed', rebuildPresentation);
  w.addEventListener('np:ferti-credits-changed', function (event) {
    if (event && event.detail) externalCredits = event.detail;
    if (!hostEl() || hostEl().dataset.ready !== '1') return;
    refreshKgCells();
  });
  if (!w._npFertiDistTableChartBound) {
    w._npFertiDistTableChartBound = true;
    document.addEventListener('click', function (ev) {
      var host = hostEl();
      if (!host || host.dataset.ready !== '1') return;
      var addBtn = ev.target.closest && ev.target.closest('#fertiDistAddStage');
      if (addBtn && host.contains(addBtn)) {
        ev.preventDefault();
        addDistStage();
        return;
      }
      var rm = ev.target.closest && ev.target.closest('.ferti-dist-rm');
      if (rm && host.contains(rm)) {
        ev.preventDefault();
        removeDistStage(rm.getAttribute('data-ri'));
      }
    });
    document.addEventListener('keydown', function (ev) {
      var el = ev.target;
      if (ev.key === 'Escape') closeAssistMenu();
      if (!el || !el.classList || !el.classList.contains('ferti-dist-pct')) return;
      if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
      ev.preventDefault();
      nudgePctInput(el, ev.key === 'ArrowUp' ? 1 : -1, pctNudgeDelta(ev));
    }, true);
    document.addEventListener('mousedown', function (ev) {
      var menu = document.getElementById('fertiDistNutMenu');
      if (!menu || menu.hidden) return;
      if (menu.contains(ev.target)) return;
      if (ev.target && ev.target.closest && ev.target.closest('.ferti-dist-nut-menu-btn')) return;
      closeAssistMenu();
    });
    w.addEventListener('scroll', function () { if (assistNutId) closeAssistMenu(); }, true);
    w.addEventListener('resize', function () { if (assistNutId) closeAssistMenu(); });
  }
})(window);
