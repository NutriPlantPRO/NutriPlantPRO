/**
 * NutriPlant PRO — UI del Simulador de humedecimiento (pestaña 3).
 */
(function (w) {
  'use strict';

  var C = w.NpWettingSimCore;
  if (!C) {
    console.warn('[NpWettingSimUI] falta NpWettingSimCore');
    return;
  }

  var state = {
    system: 'drip',
    drip: { qLh: 2, spacingCm: 40, timeH: 3 },
    micro: { qLh: 65, diameterM: 3.48, angleDeg: 360, infilMmh: 15.5, timeH: 3 },
    soil: {
      ccPct: 42,
      pmpPct: 25,
      thetaPct: 31,
      zObjCm: 35,
      zRootCm: 35,
      ksCmh: 0.5,
      ksIllustrative: true,
      sand: null,
      silt: null,
      clay: null,
      texture: null,
      moistureMode: 'cc',
      awFraction: 0.6,
      efficiencyPct: 100,
      imported: false,
      dirty: false
    },
    emittersView: 1,
    microView: 'side',
    tMaxH: null,
    requireContinuity: false,
    playing: false,
    playSpeed: 2,
    playTimer: null,
    compareQs: [0.26, 0.76, 2],
    lastOptimize: null,
    optimizeStale: false,
    laminaImport: null
  };

  var SCENARIO_KEY = 'nutriplant_wetting_scenario_v1';

  function $(id) {
    return document.getElementById(id);
  }

  function round1(n) {
    return Math.round(Number(n) * 10) / 10;
  }

  function round2(n) {
    return Math.round(Number(n) * 100) / 100;
  }

  function fmtHm(h) {
    if (h == null || !Number.isFinite(h)) return '—';
    return C.hoursToHm(h).label;
  }

  function readNum(id, fb) {
    var el = $(id);
    if (!el) return fb;
    if (el.value === '' || el.value == null) return fb;
    var v = parseFloat(el.value);
    return Number.isFinite(v) ? v : fb;
  }

  /** Lectura que distingue vacío / inválido / número (sin reutilizar el valor previo en silencio). */
  function readField(id) {
    var el = $(id);
    if (!el) return { missing: true, invalid: false, value: null, raw: '' };
    var raw = el.value;
    if (raw === '' || raw == null) {
      return { missing: true, invalid: false, value: null, raw: raw };
    }
    var v = parseFloat(raw);
    if (!Number.isFinite(v)) {
      return { missing: false, invalid: true, value: null, raw: raw };
    }
    return { missing: false, invalid: false, value: v, raw: raw };
  }

  function invalidateOptimize(reason) {
    if (!state.lastOptimize && !state.optimizeStale) return;
    state.optimizeStale = true;
    state.lastOptimize = null;
    var host = $('wsOptimizeOut');
    if (!host) return;
    host.hidden = false;
    host.innerHTML =
      '<h3 class="ws-h3">' +
      t('Evaluar caudales compatibles', 'Evaluate compatible flows') +
      '</h3><p class="hint">' +
      t(
        'Resultados anteriores ocultos: cambió una entrada relevante' +
          (reason ? ' (' + reason + ')' : '') +
          '. Vuelve a pulsar «Evaluar caudales compatibles».',
        'Previous results cleared: a relevant input changed' +
          (reason ? ' (' + reason + ')' : '') +
          '. Press «Evaluate compatible flows» again.'
      ) +
      '</p>';
  }

  function ui() {
    return w.NpWaterClimateUI;
  }
  function isEn() {
    return !!(ui() && ui().prefs && ui().prefs().language === 'en');
  }
  function isUs() {
    return !!(ui() && ui().prefs && ui().prefs().unit_system === 'us_customary');
  }
  function t(es, en) {
    return ui() && typeof ui().t === 'function' ? ui().t(es, en) : es;
  }
  function readDepthCm(id, fb) {
    if (ui() && typeof ui().read === 'function') {
      var v = ui().read(id, 'depth');
      if (v != null && Number.isFinite(v)) return v;
    }
    return readNum(id, fb);
  }
  function writeDepthCm(id, cm) {
    if (ui() && typeof ui().write === 'function') ui().write(id, cm, 'depth');
    else if ($(id)) $(id).value = String(cm);
  }
  function readSpacingM(id, fb) {
    if (ui() && typeof ui().read === 'function') {
      var v = ui().read(id, 'spacing');
      if (v != null && Number.isFinite(v)) return v;
    }
    return readNum(id, fb);
  }
  function writeSpacingM(id, m) {
    if (ui() && typeof ui().write === 'function') ui().write(id, m, 'spacing');
    else if ($(id)) $(id).value = String(m);
  }
  /* Ks: canónico cm/h; US muestra in/h */
  function readKsCmh(fb) {
    var v = readNum('wsKs', fb);
    return isUs() ? v * 2.54 : v;
  }
  function writeKsCmh(cmh) {
    var el = $('wsKs');
    if (!el || !Number.isFinite(Number(cmh))) return;
    el.value = String(round2(isUs() ? Number(cmh) / 2.54 : Number(cmh)));
  }
  /* Infiltración: canónico mm/h; US muestra in/h */
  function readInfilMmh(fb) {
    var v = readNum('wsInfil', fb);
    return isUs() ? v * 25.4 : v;
  }
  function writeInfilMmh(mmh) {
    var el = $('wsInfil');
    if (!el || !Number.isFinite(Number(mmh))) return;
    el.value = String(round2(isUs() ? Number(mmh) / 25.4 : Number(mmh)));
  }
  function fmtDepth(cm, digits) {
    if (cm == null || !Number.isFinite(Number(cm))) return '—';
    if (ui() && typeof ui().resultFromSI === 'function') {
      return ui().resultFromSI(cm, 'depth', digits == null ? 1 : digits);
    }
    return round1(cm) + ' cm';
  }
  function fmtLenM(m, digits) {
    if (m == null || !Number.isFinite(Number(m))) return '—';
    if (ui() && typeof ui().resultFromSI === 'function') {
      return ui().resultFromSI(m, 'spacing', digits == null ? 2 : digits);
    }
    return round2(m) + ' m';
  }
  function fmtVolL(L) {
    if (!Number.isFinite(Number(L))) return '—';
    if (isUs()) return round1(Number(L) * 0.264172052) + ' gal';
    return round1(L) + ' L';
  }
  function fmtFlowLh(q) {
    if (!Number.isFinite(Number(q))) return '—';
    if (isUs()) return round2(Number(q) * 0.264172052) + ' gph';
    return q % 1 === 0 ? q.toFixed(0) + ' L/h' : round2(q) + ' L/h';
  }
  function fmtKs(cmh) {
    if (!Number.isFinite(Number(cmh))) return '—';
    return isUs() ? round2(Number(cmh) / 2.54) + ' in/h' : round2(cmh) + ' cm/h';
  }
  function depthTickLabel(cm) {
    if (isUs()) return round1(Number(cm) / 2.54) + ' in';
    return Math.round(cm) + ' cm';
  }
  function applyWsChrome() {
    var ksLab = $('wsKsLab');
    if (ksLab) {
      ksLab.textContent =
        t('Ks ilustrativa', 'Illustrative Ks') + ' (' + (isUs() ? 'in/h' : 'cm/h') + ')';
    }
    var infilLab = $('wsInfilLab');
    if (infilLab) {
      infilLab.textContent =
        t('Infiltración básica', 'Basic infiltration') + ' (' + (isUs() ? 'in/h' : 'mm/h') + ')';
    }
    var zLab = $('wsZobjRangeLab');
    var zrEl = $('wsZobjRange');
    if (zLab && zrEl) {
      zLab.textContent = isUs()
        ? t('Slider objetivo', 'Target slider') +
          ' (~' +
          round1(parseFloat(zrEl.min) / 2.54) +
          '–' +
          round1(parseFloat(zrEl.max) / 2.54) +
          ' in)'
        : t('Slider objetivo', 'Target slider') +
          ' (' +
          Math.round(parseFloat(zrEl.min)) +
          '–' +
          Math.round(parseFloat(zrEl.max)) +
          ' cm)';
    }
    fillTextureSelect();
    if (ui() && typeof ui().refreshUnitLabels === 'function') ui().refreshUnitLabels();
  }

  function syncZobjControls(cm) {
    if (!Number.isFinite(cm) || cm <= 0) return;
    state.soil.zObjCm = cm;
    writeDepthCm('wsZobj', cm);
    var zr = $('wsZobjRange');
    if (!zr) return;
    var max = Math.max(100, Math.ceil(cm));
    if (parseFloat(zr.max) < max) zr.max = String(max);
    if (parseFloat(zr.min) > cm) zr.min = String(Math.max(1, Math.floor(cm)));
    zr.value = String(cm);
    var zLab = $('wsZobjRangeLab');
    if (zLab) {
      zLab.textContent = isUs()
        ? t('Slider objetivo', 'Target slider') +
          ' (~' +
          round1(parseFloat(zr.min) / 2.54) +
          '–' +
          round1(parseFloat(zr.max) / 2.54) +
          ' in)'
        : t('Slider objetivo', 'Target slider') +
          ' (' +
          Math.round(parseFloat(zr.min)) +
          '–' +
          Math.round(parseFloat(zr.max)) +
          ' cm)';
    }
  }

  function syncFromDom() {
    var prevSystem = state.system;
    state.system = document.querySelector('input[name="wsSystem"]:checked')
      ? document.querySelector('input[name="wsSystem"]:checked').value
      : 'drip';

    var ccF = readField('wsCc');
    var pmpF = readField('wsPmp');
    var thF = readField('wsTheta');
    var effF = readField('wsEff');
    state._fieldFlags = {
      ccMissing: ccF.missing,
      pmpMissing: pmpF.missing,
      thetaMissing: thF.missing,
      effMissing: effF.missing,
      ccInvalid: ccF.invalid,
      pmpInvalid: pmpF.invalid,
      thetaInvalid: thF.invalid,
      effInvalid: effF.invalid
    };
    if (!ccF.missing && !ccF.invalid) state.soil.ccPct = ccF.value;
    if (!pmpF.missing && !pmpF.invalid) state.soil.pmpPct = pmpF.value;
    if (!thF.missing && !thF.invalid) state.soil.thetaPct = thF.value;
    if (!effF.missing && !effF.invalid) state.soil.efficiencyPct = effF.value;

    var texSel = $('wsTexture');
    if (texSel) {
      state.soil.texture = texSel.value ? texSel.value : null;
    }
    state.soil.zObjCm = readDepthCm('wsZobj', state.soil.zObjCm);
    state.soil.zRootCm = readDepthCm('wsZroot', state.soil.zRootCm);
    var ksEl = $('wsKs');
    if (ksEl && ksEl.value !== '') state.soil.ksCmh = readKsCmh(state.soil.ksCmh);
    var mm = document.querySelector('input[name="wsMoistMode"]:checked');
    state.soil.moistureMode = mm && mm.value === 'custom' ? 'custom' : 'cc';
    state.soil.awFraction = readNum('wsAwFrac', 60) / 100;

    if (state.system === 'drip') {
      var qSel = $('wsDripQ');
      if (qSel && qSel.value === 'custom') {
        state.drip.qLh = readNum('wsDripQCustom', state.drip.qLh);
      } else if (qSel) {
        state.drip.qLh = parseFloat(qSel.value) || state.drip.qLh;
      }
      state.drip.spacingCm = readDepthCm('wsSpacing', state.drip.spacingCm);
      /* Tiempo efectivo único: el estado manda; el deslizador solo si el usuario lo movió */
      var tEl = $('wsTime');
      if (tEl && document.activeElement === tEl) {
        state.drip.timeH = readNum('wsTime', state.drip.timeH);
      }
    } else {
      var mq = $('wsMicroQ');
      if (mq && mq.value === 'custom') {
        state.micro.qLh = readNum('wsMicroQCustom', state.micro.qLh);
      } else if (mq) {
        state.micro.qLh = parseFloat(mq.value) || state.micro.qLh;
      }
      state.micro.diameterM = readSpacingM('wsDiam', state.micro.diameterM);
      state.micro.angleDeg = readNum('wsAngle', state.micro.angleDeg);
      var infilEl = $('wsInfil');
      if (infilEl && infilEl.value === '') {
        state.micro.infilMmh = NaN;
      } else if (infilEl) {
        state.micro.infilMmh = readInfilMmh(state.micro.infilMmh);
      }
      var tElM = $('wsTime');
      if (tElM && document.activeElement === tElM) {
        state.micro.timeH = readNum('wsTime', state.micro.timeH);
      }
      var mv = document.querySelector('input[name="wsMicroView"]:checked');
      state.microView = mv && mv.value === 'top' ? 'top' : 'side';
    }
    var ev = document.querySelector('input[name="wsEmitters"]:checked');
    state.emittersView = ev && ev.value === '3' ? 3 : 1;
    var tmaxEl = $('wsTmax');
    if (tmaxEl && tmaxEl.value !== '') {
      var tm = parseFloat(tmaxEl.value);
      state.tMaxH = Number.isFinite(tm) && tm >= 0 ? tm : null;
    } else {
      state.tMaxH = null;
    }
    var rc = $('wsReqCont');
    state.requireContinuity = !!(rc && rc.checked);
    if (prevSystem && prevSystem !== state.system) {
      invalidateOptimize(t('cambio de sistema', 'system change'));
    }
  }

  function currentTimeH() {
    return state.system === 'drip' ? state.drip.timeH : state.micro.timeH;
  }

  function setTimeH(t) {
    t = Math.max(0, Number(t) || 0);
    if (state.system === 'drip') state.drip.timeH = t;
    else state.micro.timeH = t;
    var sl = $('wsTime');
    var lab = $('wsTimeLab');
    if (sl) {
      var max = parseFloat(sl.max) || 12;
      if (t > max) {
        sl.max = String(Math.ceil(t * 2) / 2 + 1);
      }
      /* step 0.05 redondeaba 11.27 → 11.25; usar 0.01 para alinear con el cálculo */
      sl.step = '0.01';
      sl.value = String(round2(t));
    }
    if (lab) lab.textContent = round2(t).toFixed(2) + ' h · ' + fmtHm(t);
  }

  function buildInput() {
    syncFromDom();
    var flags = state._fieldFlags || {};
    var base = {
      system: state.system,
      ccPct: flags.ccMissing ? null : state.soil.ccPct,
      pmpPct: flags.pmpMissing ? null : state.soil.pmpPct,
      thetaPct: flags.thetaMissing ? null : state.soil.thetaPct,
      zObjCm: state.soil.zObjCm,
      zRootCm: state.soil.zRootCm,
      moistureMode: state.soil.moistureMode,
      awFraction: state.soil.awFraction,
      efficiencyPct: flags.effMissing ? null : state.soil.efficiencyPct,
      timeH: currentTimeH(),
      ksCmh: state.soil.ksCmh
    };
    if (state.system === 'drip') {
      base.qLh = state.drip.qLh;
      base.spacingCm = state.drip.spacingCm;
    } else {
      base.qLh = state.micro.qLh;
      base.diameterM = state.micro.diameterM;
      base.angleDeg = state.micro.angleDeg;
      base.infilMmh = state.micro.infilMmh;
    }
    return base;
  }

  function drawMicroTop(svg, result) {
    var W = 360;
    var H = 320;
    var cx = W / 2;
    var cy = H / 2;
    var diamM = result.diameterM || 0;
    var ang = result.angleDeg || 360;
    var maxM = Math.max(diamM * 1.15, 1);
    var scale = Math.min(W, H) * 0.38 / (maxM / 2);
    var r = (diamM / 2) * scale;
    var parts = [];
    parts.push(
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#f8fafc" rx="12"/>'
    );
    parts.push(
      '<text x="' +
        cx +
        '" y="22" text-anchor="middle" font-size="12" font-weight="700" fill="#1e40af">Vista superior · cobertura esquemática</text>'
    );
    /* marco plantación ilustrativo */
    var box = Math.max(r * 2.2, 80);
    parts.push(
      '<rect x="' +
        (cx - box / 2) +
        '" y="' +
        (cy - box / 2) +
        '" width="' +
        box +
        '" height="' +
        box +
        '" fill="none" stroke="#cbd5e1" stroke-dasharray="4 3"/>'
    );
    if (ang >= 359.5) {
      parts.push(
        '<circle cx="' +
          cx +
          '" cy="' +
          cy +
          '" r="' +
          r +
          '" fill="rgba(59,130,246,0.35)" stroke="#3b82f6" stroke-width="2"/>'
      );
    } else {
      var start = -Math.PI / 2;
      var end = start + (ang / 360) * 2 * Math.PI;
      var x1 = cx + r * Math.cos(start);
      var y1 = cy + r * Math.sin(start);
      var x2 = cx + r * Math.cos(end);
      var y2 = cy + r * Math.sin(end);
      var large = ang > 180 ? 1 : 0;
      parts.push(
        '<path d="M' +
          cx +
          ',' +
          cy +
          ' L' +
          x1 +
          ',' +
          y1 +
          ' A' +
          r +
          ',' +
          r +
          ' 0 ' +
          large +
          ' 1 ' +
          x2 +
          ',' +
          y2 +
          ' Z" fill="rgba(59,130,246,0.35)" stroke="#3b82f6" stroke-width="2"/>'
      );
    }
    parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="5" fill="#475569"/>');
    parts.push(
      '<text x="' +
        cx +
        '" y="' +
        (H - 18) +
        '" text-anchor="middle" font-size="11" fill="#475569">Ø ' +
        round2(diamM) +
        ' m · ' +
        Math.round(ang) +
        '° · área ~' +
        round2(result.areaM2 || 0) +
        ' m²</text>'
    );
    parts.push(
      '<text x="' +
        cx +
        '" y="' +
        (H - 4) +
        '" text-anchor="middle" font-size="10" fill="#94a3b8">Escala esquemática (no sustituye plano de campo)</text>'
    );
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = parts.join('');
  }

  function drawProfile(svg, result) {
    if (!svg || !result) return;
    if (result.system === 'micro' && state.microView === 'top') {
      drawMicroTop(svg, result);
      return;
    }
    var W = 360;
    var H = 340;
    var padL = 52;
    var padR = 48;
    /* Más aire arriba (caudal/emisor) y abajo (leyenda fuera del suelo) */
    var padT =
      result.system === 'micro' ? 56 : state.emittersView === 3 ? 52 : 40;
    var padB = result.system === 'micro' ? 36 : 28;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var zObj = result.zObjCm || 30;
    var zRoot = result.zRootCm || zObj;
    var depth = result.depthCm == null ? 0 : Number(result.depthCm);
    if (!Number.isFinite(depth) || depth < 0) depth = 0;
    /*
     * Escala anclada al objetivo (como el prototipo): el perfil no se “abre”
     * a metros enteros cuando Z eq. crece mucho con Δθ chico. Si la profundidad
     * calculada supera el marco, se amplía un poco y se marca.
     */
    var focus = Math.max(zObj, zRoot, 20);
    var maxZ = focus * 1.25;
    if (depth > maxZ) {
      maxZ = Math.min(depth * 1.12, focus * 2.5);
      if (depth > maxZ) maxZ = depth * 1.08;
    }
    if (maxZ < 25) maxZ = 25;
    if (maxZ > 200) maxZ = 200;

    var yOf = function (cm) {
      return padT + (Math.min(cm, maxZ) / maxZ) * plotH;
    };
    function xMid() {
      return padL + plotW / 2;
    }

    var soilTop = padT;
    var soilBot = padT + plotH;
    var parts = [];
    /* Clip: todo el agua queda DENTRO del rectángulo de suelo */
    parts.push(
      '<defs><clipPath id="wsSoilClip"><rect x="' +
        padL +
        '" y="' +
        soilTop +
        '" width="' +
        plotW +
        '" height="' +
        plotH +
        '"/></clipPath></defs>'
    );
    parts.push(
      '<rect x="0" y="0" width="' +
        W +
        '" height="' +
        H +
        '" fill="#f8fafc" rx="12"/>'
    );
    parts.push(
      '<rect x="' +
        padL +
        '" y="' +
        soilTop +
        '" width="' +
        plotW +
        '" height="' +
        plotH +
        '" fill="#6b4423" rx="4"/>'
    );
    parts.push(
      '<rect x="' +
        padL +
        '" y="' +
        soilTop +
        '" width="' +
        plotW +
        '" height="6" fill="#5a3a1e"/>'
    );

    var qLabel =
      result.system === 'micro'
        ? t('Microaspersión', 'Micro-sprinkler') +
          ' · ' +
          (result.qLh != null ? fmtFlowLh(result.qLh) : '—')
        : result.qLh != null
          ? fmtFlowLh(result.qLh)
          : '—';
    /* Caudal siempre arriba, fuera de la zona del emisor */
    parts.push(
      '<text x="' +
        xMid() +
        '" y="16" text-anchor="middle" font-size="13" font-weight="800" fill="#1e40af">' +
        qLabel +
        '</text>'
    );

    if (result.system === 'drip') {
      /*
       * Contorno esquemático ajustado a W y Z del modelo.
       * Misma escala física en X e Y (px/cm); encuadre autoajustado con barra de escala.
       */
      var widthCm = result.widthCm || 0;
      var depthCm = depth || 0;
      var emitters = state.emittersView;
      var spacingCm = result.spacingCm || 40;
      var aspect = depthCm > 0 ? widthCm / depthCm : null;
      /* Forma geométrica (no etiqueta textural): usa W/Z */
      var shapeT =
        aspect == null
          ? 0.5
          : Math.max(0, Math.min(1, (aspect - 0.55) / 3.2));

      /* Encuadre: caben 1 o 3 bulbos sin recortar exteriores */
      var halfSpanCm =
        emitters === 3
          ? spacingCm + widthCm / 2 + Math.max(6, widthCm * 0.08)
          : widthCm / 2 + Math.max(8, widthCm * 0.12);
      if (!(halfSpanCm > 0)) halfSpanCm = 25;
      var spanCm = halfSpanCm * 2;
      var pxPerCmY = plotH / maxZ;
      var pxPerCmX = plotW / spanCm;
      var pxPerCm = Math.min(pxPerCmX, pxPerCmY);
      /* Si X limita, ampliar maxZ visual para conservar escala igual (encuadre estable) */
      if (pxPerCm < pxPerCmY - 1e-9) {
        maxZ = plotH / pxPerCm;
        if (maxZ > 400) maxZ = 400;
        yOf = function (cm) {
          return padT + (Math.min(cm, maxZ) / maxZ) * plotH;
        };
      }

      var halfWpx = (widthCm / 2) * pxPerCm;
      var depthPx = Math.min(depthCm, maxZ) * pxPerCm;
      var widestFrac = 0.38 - shapeT * 0.12;
      var tipFrac = 0.48 + (1 - shapeT) * 0.08;
      var widestY = soilTop + depthPx * widestFrac;

      function dripBulbPath(cx) {
        if (depthCm <= 0 || widthCm <= 0 || depthPx < 2) return '';
        var top = soilTop + 1;
        var bot = soilTop + depthPx;
        var L = cx - halfWpx;
        var R = cx + halfWpx;
        var tipR = Math.max(halfWpx * tipFrac, 4);
        var soft = Math.max(depthPx * 0.16, 4);
        var openX = halfWpx * (0.7 + shapeT * 0.22);
        return (
          'M' +
          cx +
          ',' +
          top +
          ' C' +
          (cx + openX * 0.55) +
          ',' +
          (top + depthPx * 0.03) +
          ' ' +
          R +
          ',' +
          (widestY - soft) +
          ' ' +
          R +
          ',' +
          widestY +
          ' C' +
          R +
          ',' +
          (widestY + soft) +
          ' ' +
          (cx + tipR) +
          ',' +
          bot +
          ' ' +
          cx +
          ',' +
          bot +
          ' C' +
          (cx - tipR) +
          ',' +
          bot +
          ' ' +
          L +
          ',' +
          (widestY + soft) +
          ' ' +
          L +
          ',' +
          widestY +
          ' C' +
          L +
          ',' +
          (widestY - soft) +
          ' ' +
          (cx - openX * 0.55) +
          ',' +
          (top + depthPx * 0.03) +
          ' ' +
          cx +
          ',' +
          top +
          ' Z'
        );
      }

      var centers = [xMid()];
      if (emitters === 3) {
        var gapPx = spacingCm * pxPerCm;
        centers = [xMid() - gapPx, xMid(), xMid() + gapPx];
      }

      parts.push('<g clip-path="url(#wsSoilClip)">');
      centers.forEach(function (cx) {
        var d = dripBulbPath(cx);
        if (!d) return;
        parts.push(
          '<path d="' +
            d +
            '" fill="#38bdf8" fill-opacity="0.78" stroke="#bae6fd" stroke-width="1.4"/>'
        );
      });

      if (depthCm > 0 && widthCm > 0 && emitters === 1) {
        var cx0 = xMid();
        parts.push(
          '<line x1="' +
            (cx0 - halfWpx) +
            '" y1="' +
            widestY +
            '" x2="' +
            (cx0 + halfWpx) +
            '" y2="' +
            widestY +
            '" stroke="#fff" stroke-width="1.4"/>'
        );
        parts.push(
          '<text x="' +
            cx0 +
            '" y="' +
            (widestY - 6) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">Ø ' +
            fmtDepth(widthCm) +
            '</text>'
        );
        parts.push(
          '<line x1="' +
            (cx0 + halfWpx + 10) +
            '" y1="' +
            (soilTop + 1) +
            '" x2="' +
            (cx0 + halfWpx + 10) +
            '" y2="' +
            (soilTop + depthPx) +
            '" stroke="#e2e8f0" stroke-width="1.2"/>'
        );
        parts.push(
          '<text x="' +
            (cx0 + halfWpx + 14) +
            '" y="' +
            (soilTop + depthPx * 0.55) +
            '" font-size="10" fill="#e2e8f0">' +
            fmtDepth(depthCm) +
            '</text>'
        );
      }
      parts.push('</g>');

      centers.forEach(function (cx) {
        parts.push(
          '<rect x="' +
            (cx - 5) +
            '" y="' +
            (soilTop - 10) +
            '" width="10" height="8" rx="2" fill="#334155"/>'
        );
        parts.push(
          '<circle cx="' +
            cx +
            '" cy="' +
            soilTop +
            '" r="3" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1"/>'
        );
      });

      if (emitters === 3 && centers.length === 3) {
        var ySp = soilTop - 22;
        var xA = centers[0];
        var xB = centers[1];
        parts.push(
          '<line x1="' +
            xA +
            '" y1="' +
            ySp +
            '" x2="' +
            xB +
            '" y2="' +
            ySp +
            '" stroke="#64748b" stroke-width="1.2"/>'
        );
        parts.push(
          '<text x="' +
            (xA + xB) / 2 +
            '" y="' +
            (ySp - 4) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#334155">' +
            fmtDepth(spacingCm) +
            '</text>'
        );
      }

      /* Barra de escala horizontal (misma px/cm que el eje Y) */
      var scaleBarCm = maxZ <= 40 ? 10 : maxZ <= 80 ? 20 : 50;
      var scaleBarPx = scaleBarCm * pxPerCm;
      var sbX = padL + 8;
      var sbY = soilBot - 10;
      parts.push(
        '<line x1="' +
          sbX +
          '" y1="' +
          sbY +
          '" x2="' +
          (sbX + scaleBarPx) +
          '" y2="' +
          sbY +
          '" stroke="#f8fafc" stroke-width="2"/>'
      );
      parts.push(
        '<text x="' +
          sbX +
          '" y="' +
          (sbY - 4) +
          '" font-size="9" fill="#e2e8f0">' +
          scaleBarCm +
          ' cm · ' +
          t('escala X=Y', 'scale X=Y') +
          '</text>'
      );

      var shapeHint = '';
      var wzTxt = '';
      if (depthCm > 0 && widthCm > 0 && aspect != null) {
        shapeHint =
          aspect > 1.15
            ? t('más ancho que profundo', 'wider than deep')
            : aspect < 0.85
              ? t('más profundo que ancho', 'deeper than wide')
              : t('proporción similar', 'similar proportion');
        wzTxt = ' · W/Z ' + round2(aspect);
      }
      var texBit = state.soil.texture
        ? ' · ' + t('Textura', 'Texture') + ': ' + textureDisplay(state.soil.texture)
        : '';
      parts.push(
        '<text x="' +
          xMid() +
          '" y="' +
          (H - 8) +
          '" text-anchor="middle" font-size="10" fill="#64748b">' +
          t('Fuente puntual', 'Point source') +
          (shapeHint ? ' · ' + shapeHint : '') +
          wzTxt +
          texBit +
          '</text>'
      );
    } else {
      /* Fuente superficial: emisor + spray ahora; zona húmeda se pinta al final (encima del suelo) */
      var diamM = result.diameterM || 0;
      var diamCm = diamM * 100;
      var depthDraw = Math.min(Math.max(depth, 0), maxZ);
      var dPx = (depthDraw / maxZ) * plotH;
      var halfSurf =
        plotW *
        0.42 *
        Math.min(1, diamCm / Math.max(zObj * 4, diamCm * 0.85, 80));
      if (halfSurf < 36) halfSurf = 36;
      if (halfSurf > plotW * 0.46) halfSurf = plotW * 0.46;
      var cxM = xMid();
      var headY = soilTop - 18;
      /* Guardar para overlay final (no queda “detrás” del suelo/grid) */
      state._microOverlay = {
        cxM: cxM,
        halfSurf: halfSurf,
        depthDraw: depthDraw,
        dPx: dPx,
        diamM: diamM,
        depth: depth,
        timeH: result.timeH || 0,
        deficitNa: !!result.deficitNa,
        notCalculable: !!result.notCalculable || !!result.balanceBlocked,
        rootExcessCm: result.rootExcessCm || 0
      };

      parts.push(
        '<line x1="' +
          cxM +
          '" y1="' +
          headY +
          '" x2="' +
          cxM +
          '" y2="' +
          (soilTop - 2) +
          '" stroke="#64748b" stroke-width="2.5"/>'
      );
      parts.push(
        '<line x1="' +
          (cxM - 9) +
          '" y1="' +
          headY +
          '" x2="' +
          (cxM + 9) +
          '" y2="' +
          headY +
          '" stroke="#475569" stroke-width="2.5" stroke-linecap="round"/>'
      );
      parts.push(
        '<path d="M' +
          (cxM - halfSurf * 0.7) +
          ',' +
          (soilTop - 1) +
          ' Q' +
          cxM +
          ',' +
          (headY - 6) +
          ' ' +
          (cxM + halfSurf * 0.7) +
          ',' +
          (soilTop - 1) +
          '" fill="none" stroke="#60a5fa" stroke-width="1.3" stroke-dasharray="4 3"/>'
      );
      parts.push(
        '<path d="M' +
          (cxM - halfSurf * 0.42) +
          ',' +
          (soilTop - 1) +
          ' Q' +
          cxM +
          ',' +
          (headY + 2) +
          ' ' +
          (cxM + halfSurf * 0.42) +
          ',' +
          (soilTop - 1) +
          '" fill="none" stroke="#93c5fd" stroke-width="1.1" stroke-dasharray="3 2"/>'
      );
      /* Leyenda: ancho = Ø de ficha (no corte de sector); Zeq = balance neto */
      parts.push(
        '<text x="' +
          xMid() +
          '" y="' +
          (soilBot + 16) +
          '" text-anchor="middle" font-size="10" fill="#64748b">' +
          t(
            'Lateral: ancho = Ø de ficha · Zeq con agua neta · no es frente hidráulico',
            'Side view: width = datasheet Ø · Zeq from net water · not a hydraulic front'
          ) +
          '</text>'
      );
    }

    var tickStep = maxZ <= 50 ? 10 : maxZ <= 100 ? 20 : maxZ <= 200 ? 50 : 100;

    /* exceso goteo bajo raíz (dentro del suelo) */
    if (result.system === 'drip' && result.rootExcessCm > 0.05 && depth > zRoot) {
      var yR = yOf(zRoot);
      var yD = yOf(depth);
      parts.push(
        '<rect x="' +
          padL +
          '" y="' +
          yR +
          '" width="' +
          plotW +
          '" height="' +
          Math.max(0, yD - yR) +
          '" fill="rgba(249,115,22,0.25)" clip-path="url(#wsSoilClip)"/>'
      );
    }

    /* grid + escala (pasos según marco visible) */
    for (var tick = 0; tick <= maxZ + 0.01; tick += tickStep) {
      var yy = yOf(tick);
      parts.push(
        '<line x1="' +
          padL +
          '" y1="' +
          yy +
          '" x2="' +
          (padL + plotW) +
          '" y2="' +
          yy +
          '" stroke="rgba(255,255,255,0.15)" stroke-dasharray="3 3"/>'
      );
      parts.push(
        '<text x="' +
          (padL + plotW + 6) +
          '" y="' +
          (yy + 3) +
          '" font-size="10" fill="#64748b">' +
          depthTickLabel(tick) +
          '</text>'
      );
    }

    /* línea objetivo */
    var yObj = yOf(zObj);
    var objLab = t('Objetivo', 'Target') + ': ' + fmtDepth(zObj);
    parts.push(
      '<line x1="' +
        padL +
        '" y1="' +
        yObj +
        '" x2="' +
        (padL + plotW) +
        '" y2="' +
        yObj +
        '" stroke="#eab308" stroke-width="2" stroke-dasharray="6 4"/>'
    );
    parts.push(
      '<rect x="' +
        (padL + 4) +
        '" y="' +
        (yObj - 10) +
        '" width="' +
        Math.min(plotW - 8, Math.max(92, objLab.length * 6.2)) +
        '" height="16" rx="4" fill="#0f172a"/>'
    );
    parts.push(
      '<text x="' +
        (padL + 10) +
        '" y="' +
        (yObj + 2) +
        '" font-size="10" font-weight="700" fill="#fef08c">' +
        objLab +
        '</text>'
    );

    if (Math.abs(zRoot - zObj) > 0.5) {
      var yRt = yOf(zRoot);
      parts.push(
        '<line x1="' +
          padL +
          '" y1="' +
          yRt +
          '" x2="' +
          (padL + plotW) +
          '" y2="' +
          yRt +
          '" stroke="#fb923c" stroke-width="1.5" stroke-dasharray="4 3"/>'
      );
    }

    /* Micro: zona ancha, fondo relativamente plano, bordes redondeados (no U puntiaguda) */
    if (result.system === 'micro' && state._microOverlay) {
      var mo = state._microOverlay;
      state._microOverlay = null;
      var cxO = mo.cxM;
      var hs = Math.min(mo.halfSurf * 1.08, plotW * 0.46);
      parts.push('<g clip-path="url(#wsSoilClip)">');
      if (mo.depthDraw > 0) {
        var topMO = soilTop + 1;
        var botYO = soilTop + Math.max(mo.dPx, 10);
        var dMicro = Math.max(botYO - topMO, 10);
        /*
         * Ejemplo (img 2): cuenco continuo tipo semi-elipse.
         * Nuestra (img 1) tenía base recta + codos → se veía cajón.
         */
        var microPath =
          'M' +
          (cxO - hs) +
          ',' +
          topMO +
          ' L' +
          (cxO + hs) +
          ',' +
          topMO +
          ' C' +
          (cxO + hs) +
          ',' +
          (topMO + dMicro * 0.58) +
          ' ' +
          (cxO + hs * 0.7) +
          ',' +
          botYO +
          ' ' +
          cxO +
          ',' +
          botYO +
          ' C' +
          (cxO - hs * 0.7) +
          ',' +
          botYO +
          ' ' +
          (cxO - hs) +
          ',' +
          (topMO + dMicro * 0.58) +
          ' ' +
          (cxO - hs) +
          ',' +
          topMO +
          ' Z';
        parts.push(
          '<path d="' +
            microPath +
            '" fill="#7dd3fc" fill-opacity="0.78" stroke="#e0f2fe" stroke-width="1.5"/>'
        );
        if (mo.rootExcessCm > 0.05) {
          var yRootO = yOf(zRoot);
          if (botYO > yRootO + 1) {
            parts.push(
              '<path d="M' +
                (cxO - hs * 0.9) +
                ',' +
                yRootO +
                ' L' +
                (cxO + hs * 0.9) +
                ',' +
                yRootO +
                ' C' +
                (cxO + hs * 0.65) +
                ',' +
                ((yRootO + botYO) / 2) +
                ' ' +
                (cxO + hs * 0.4) +
                ',' +
                botYO +
                ' ' +
                cxO +
                ',' +
                botYO +
                ' C' +
                (cxO - hs * 0.4) +
                ',' +
                botYO +
                ' ' +
                (cxO - hs * 0.65) +
                ',' +
                ((yRootO + botYO) / 2) +
                ' ' +
                (cxO - hs * 0.9) +
                ',' +
                yRootO +
                ' Z" fill="rgba(249,115,22,0.32)"/>'
            );
          }
        }
        /* Ø arriba, dentro de la zona */
        parts.push(
          '<rect x="' +
            (cxO - 42) +
            '" y="' +
            (topMO + 5) +
            '" width="84" height="15" rx="4" fill="#0f172a" fill-opacity="0.88"/>'
        );
        parts.push(
          '<text x="' +
            cxO +
            '" y="' +
            (topMO + 16) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">Ø ' +
            fmtLenM(mo.diamM) +
            '</text>'
        );
        /* Profundidad equivalente centrada en el azul (como el ejemplo) */
        var zMidY = topMO + dMicro * 0.55;
        var zLab =
          fmtDepth(mo.depth) +
          ' ' +
          t('de profundidad equivalente', 'equivalent depth');
        var zLabW = Math.min(hs * 1.6, Math.max(130, zLab.length * 5.4));
        parts.push(
          '<rect x="' +
            (cxO - zLabW / 2) +
            '" y="' +
            (zMidY - 10) +
            '" width="' +
            zLabW +
            '" height="18" rx="5" fill="#0f172a" fill-opacity="0.55"/>'
        );
        parts.push(
          '<text x="' +
            cxO +
            '" y="' +
            (zMidY + 3) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">' +
            zLab +
            '</text>'
        );
        if (mo.depth > maxZ + 0.5) {
          parts.push(
            '<text x="' +
              cxO +
              '" y="' +
              (soilBot - 8) +
              '" text-anchor="middle" font-size="10" font-weight="700" fill="#fdba74">' +
              t(
                'Profundidad calculada supera la escala visible',
                'Calculated depth exceeds the visible scale'
              ) +
              '</text>'
          );
        }
      }
      parts.push('</g>');

      /* Aviso vacío: fuera del clip de agua, pero dentro del rectángulo de suelo */
      if (!(mo.depthDraw > 0)) {
        var emptyLines;
        if (mo.notCalculable) {
          emptyLines = isEn()
            ? ['Not calculable', 'Fix CC, PWP or moisture']
            : ['No calculable', 'Corrija CC, PMP o humedad'];
        } else if (mo.deficitNa) {
          emptyLines = isEn()
            ? ['No deficit (moisture ≥ target)', 'Z eq. not applicable']
            : ['Sin déficit (humedad ≥ objetivo)', 'Z eq. no aplica'];
        } else if (mo.timeH > 0.001) {
          emptyLines = isEn()
            ? ['Wetted zone not calculable', 'with current inputs']
            : ['Zona humedecida no calculable', 'con los datos actuales'];
        } else {
          emptyLines = isEn()
            ? ['Increase irrigation time', 'to see the wetted zone']
            : ['Sube el tiempo de riego', 'para ver la zona humedecida'];
        }
        var boxPad = 14;
        var boxW = Math.max(120, plotW - boxPad * 2);
        var boxX = padL + (plotW - boxW) / 2;
        var lineH = 13;
        var boxH = 14 + emptyLines.length * lineH;
        var boxY = soilTop + plotH * 0.36;
        parts.push(
          '<rect x="' +
            boxX +
            '" y="' +
            boxY +
            '" width="' +
            boxW +
            '" height="' +
            boxH +
            '" rx="8" fill="#0f172a" fill-opacity="0.88"/>'
        );
        emptyLines.forEach(function (line, i) {
          parts.push(
            '<text x="' +
              xMid() +
              '" y="' +
              (boxY + 16 + i * lineH) +
              '" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">' +
              line +
              '</text>'
          );
        });
      }
    }

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = parts.join('');
  }

  function updateKPIs(result) {
    var depthEl = $('wsKpiDepth');
    var timeEl = $('wsKpiTime');
    var volEl = $('wsKpiVol');
    var progEl = $('wsKpiProg');
    var widthEl = $('wsWidthOut');
    var bar = $('wsBarFill');
    var barLab = $('wsBarLab');
    var msg = $('wsMsg');
    var badge = $('wsBadge');
    var depthTitle = $('wsKpiDepthTitle');
    var widthTitle = $('wsWidthTitle');

    if (depthTitle) {
      depthTitle.textContent =
        result.system === 'micro'
          ? t('Profundidad equivalente', 'Equivalent depth')
          : t('Profundidad estimada', 'Estimated depth');
    }
    if (widthTitle) {
      widthTitle.textContent =
        result.system === 'micro'
          ? t('Diámetro superficial', 'Surface diameter')
          : t('Diámetro estimado', 'Estimated diameter');
    }

    var blocked = !!(result.notCalculable || result.balanceBlocked);
    if (depthEl) {
      depthEl.textContent = blocked
        ? t('No calculable', 'Not calculable')
        : result.depthCm == null
          ? 'N/A'
          : fmtDepth(result.depthCm);
    }
    if (timeEl) {
      timeEl.textContent = blocked
        ? t('No calculable', 'Not calculable')
        : result.timeToTargetH == null
          ? '—'
          : fmtHm(result.timeToTargetH);
    }
    if (volEl) {
      if (result.system === 'micro') {
        volEl.textContent =
          fmtVolL(result.volumeGrossL != null ? result.volumeGrossL : result.volumeL) +
          ' ' +
          t('bruto', 'gross') +
          (result.volumeNetL != null
            ? ' · ' + fmtVolL(result.volumeNetL) + ' ' + t('neto', 'net')
            : '');
      } else {
        volEl.textContent = fmtVolL(result.volumeL);
      }
    }
    if (progEl) {
      progEl.textContent = blocked
        ? '—'
        : result.depthCm == null
          ? '—'
          : Math.round(result.progressPct) + ' %';
    }
    var simBtn = $('wsSimTarget');
    if (simBtn) {
      var canJump =
        !blocked &&
        result.timeToTargetH != null &&
        Number.isFinite(result.timeToTargetH) &&
        result.timeToTargetH > 0;
      simBtn.disabled = !canJump;
      simBtn.setAttribute('aria-disabled', canJump ? 'false' : 'true');
      simBtn.title = canJump
        ? ''
        : t(
            'No calculable o sin reposición requerida con los datos actuales.',
            'Not calculable or no refill required with current inputs.'
          );
    }
    if (widthEl) {
      if (result.system === 'micro') {
        widthEl.textContent =
          t('Diámetro mojado (ficha/medición):', 'Wetted diameter (datasheet/measured):') +
          ' ' +
          fmtLenM(result.diameterM) +
          ' · A ≈ ' +
          (result.areaM2 != null ? round2(result.areaM2) + ' m²' : '—') +
          (result.laminaNetMm != null
            ? ' · ' + t('lámina neta', 'net depth') + ' ≈ ' + round2(result.laminaNetMm) + ' mm'
            : '') +
          ' · ' +
          t('Zeq con agua neta (Δθ)', 'Zeq from net water (Δθ)');
      } else {
        widthEl.textContent =
          t('Diámetro estimado del bulbo:', 'Estimated bulb diameter:') +
          ' ' +
          fmtDepth(result.widthCm || 0) +
          ' ' +
          t('(modelo con V, Ks del suelo y caudal)', '(model with V, soil Ks and flow)');
      }
    }
    if (bar) bar.style.width = blocked ? '0%' : (result.barPct || 0) + '%';
    if (barLab) {
      if (blocked) {
        barLab.textContent = t(
          'Reposición no calculable (dato faltante o inválido)',
          'Refill not calculable (missing or invalid data)'
        );
      } else if (result.remainingCm != null && result.remainingCm > 0.05) {
        barLab.textContent =
          t('Faltan', 'Remaining') +
          ' ' +
          fmtDepth(result.remainingCm) +
          ' ' +
          t('para el objetivo', 'to target');
      } else if (result.deficitNa || (result.depthCm == null && result.noDeficit)) {
        barLab.textContent = t(
          'Profundidad equivalente no aplicable (sin déficit)',
          'Equivalent depth not applicable (no deficit)'
        );
      } else if (result.depthCm == null) {
        barLab.textContent = t(
          'Profundidad equivalente no aplicable',
          'Equivalent depth not applicable'
        );
      } else if (result.progressPct >= 100) {
        barLab.textContent = t(
          'Objetivo alcanzado o superado según el modelo',
          'Target reached or exceeded per model'
        );
      } else {
        barLab.textContent = t('En avance hacia el objetivo', 'Progressing toward target');
      }
    }
    if (msg) {
      msg.innerHTML = (result.messages || [])
        .map(function (m) {
          return '<li>' + (ui() && ui().translateString ? ui().translateString(m) : m) + '</li>';
        })
        .join('');
    }
    if (badge) {
      if (result.experimental) {
        badge.hidden = false;
        badge.textContent = t(
          'Estimación experimental: requiere validación en campo.',
          'Experimental estimate: field validation required.'
        );
      } else if (result.system === 'drip') {
        badge.hidden = false;
        badge.textContent = t(
          'Estimación empírica (Schwartzman–Zur). No es el frente húmedo medido en campo.',
          'Empirical estimate (Schwartzman–Zur). Not a field-measured wetting front.'
        );
      } else {
        badge.hidden = false;
        badge.textContent = t(
          'Profundidad equivalente de reposición (modelo volumétrico simplificado).',
          'Equivalent refill depth (simplified volumetric model).'
        );
      }
    }

    var contEl = $('wsContinuity');
    if (contEl) {
      if (result.system === 'drip' && result.continuity && result.continuity.index != null) {
        contEl.hidden = false;
        var st = result.continuity.status;
        var stLab =
          st === 'overlap'
            ? t('traslape máximo estimado', 'estimated max overlap') +
              ' ' +
              fmtDepth(result.continuity.overlapCm)
            : st === 'gap'
              ? t('brecha máxima estimada', 'estimated max gap') +
                ' ' +
                fmtDepth(result.continuity.gapCm)
              : t('contacto (W ≈ S)', 'contact (W ≈ S)');
        contEl.textContent =
          t('Índice W/S', 'W/S index') +
          ' ' +
          round2(result.continuity.index) +
          ' · ' +
          stLab +
          '. ' +
          t(
            'Clasificación en el diámetro máximo del perfil; no confirma continuidad a una profundidad radicular específica.',
            'Classification at max profile diameter; does not confirm continuity at a rooting depth.'
          );
      } else {
        contEl.hidden = true;
      }
    }
    var legend = $('wsVizLegend');
    if (legend) {
      legend.textContent =
        t('Leyenda', 'Legend') +
        ': ' +
        t('línea amarilla = objetivo', 'yellow line = target') +
        ' · ' +
        t('naranja = límite radicular', 'orange = root limit') +
        ' · ' +
        t('sombreado naranja = exceso equivalente de reposición', 'orange shade = equivalent refill excess');
    }
  }

  function updateSystemPanels() {
    var dripBox = $('wsDripFields');
    var microBox = $('wsMicroFields');
    var emitBox = $('wsEmittersBox');
    if (dripBox) dripBox.hidden = state.system !== 'drip';
    if (microBox) microBox.hidden = state.system !== 'micro';
    if (emitBox) emitBox.hidden = state.system !== 'drip';
    var customD = $('wsDripQCustomWrap');
    var customM = $('wsMicroQCustomWrap');
    var dq = $('wsDripQ');
    var mq = $('wsMicroQ');
    if (customD) customD.hidden = !(dq && dq.value === 'custom');
    if (customM) customM.hidden = !(mq && mq.value === 'custom');
    var awWrap = $('wsAwFracWrap');
    var mode = document.querySelector('input[name="wsMoistMode"]:checked');
    if (awWrap) awWrap.hidden = !(mode && mode.value === 'custom');
  }

  function renderCompare(result) {
    var host = $('wsCompare');
    if (!host) return;
    host.hidden = false;
    if (state.system === 'drip') {
      var qs = state.compareQs.slice(0, 3);
      var rows = qs
        .map(function (q) {
          var r = C.simulate({
            system: 'drip',
            qLh: q,
            timeH: currentTimeH(),
            ksCmh: state.soil.ksCmh,
            spacingCm: state.drip.spacingCm,
            ccPct: state.soil.ccPct,
            pmpPct: state.soil.pmpPct,
            thetaPct: state.soil.thetaPct,
            zObjCm: state.soil.zObjCm,
            zRootCm: state.soil.zRootCm,
            moistureMode: state.soil.moistureMode,
            awFraction: state.soil.awFraction,
            efficiencyPct: state.soil.efficiencyPct
          });
          return (
            '<tr><td>' +
            q +
            ' L/h</td><td>' +
            round1(r.volumeL) +
            ' L</td><td>' +
            round1(r.depthCm) +
            ' cm</td><td>' +
            round1(r.widthCm) +
            ' cm</td><td>' +
            (r.continuity && r.continuity.index != null
              ? round2(r.continuity.index)
              : '—') +
            '</td></tr>'
          );
        })
        .join('');
      host.innerHTML =
        '<h3 class="ws-h3">Compara diferentes caudales (igual tiempo)</h3>' +
        '<p class="hint">Base: mismo tiempo de riego (' +
        round2(currentTimeH()) +
        ' h) y mismo suelo. Cambiar caudal a tiempo fijo ≠ a volumen fijo.</p>' +
        '<div class="ws-compare-table-wrap"><table class="ws-table"><thead><tr><th>Caudal</th><th>Volumen</th><th>Profundidad</th><th>Diámetro</th><th>Continuidad</th></tr></thead><tbody>' +
        rows +
        '</tbody></table></div>';
      return;
    }
    /* micro compare */
    var mqs = [40, 65, 100];
    var mrows = mqs
      .map(function (q) {
        var r = C.simulate({
          system: 'micro',
          qLh: q,
          timeH: currentTimeH(),
          diameterM: state.micro.diameterM,
          angleDeg: state.micro.angleDeg,
          infilMmh: state.micro.infilMmh,
          ccPct: state.soil.ccPct,
          pmpPct: state.soil.pmpPct,
          thetaPct: state.soil.thetaPct,
          zObjCm: state.soil.zObjCm,
          zRootCm: state.soil.zRootCm,
          moistureMode: state.soil.moistureMode,
          awFraction: state.soil.awFraction,
          efficiencyPct: state.soil.efficiencyPct
        });
        return (
          '<tr><td>' +
          q +
          ' L/h</td><td>' +
          round2(r.intensityMmh) +
          ' mm/h</td><td>' +
          (r.depthCm == null ? 'N/A' : round1(r.depthCm) + ' cm') +
          '</td><td>' +
          (r.timeToTargetH == null ? '—' : fmtHm(r.timeToTargetH)) +
          '</td><td>' +
          (r.infiltration ? r.infiltration.code : '—') +
          '</td></tr>'
        );
      })
      .join('');
    host.innerHTML =
      '<h3 class="ws-h3">Compara caudales de microaspersión (igual tiempo · mismo Ø)</h3>' +
      '<p class="hint">El diámetro de mojado no cambia solo por el caudal: aquí se mantiene el Ø indicado. Base: ' +
      round2(currentTimeH()) +
      ' h.</p>' +
      '<div class="ws-compare-table-wrap"><table class="ws-table"><thead><tr><th>Caudal</th><th>Intensidad</th><th>Z eq.</th><th>t objetivo</th><th>Infiltración</th></tr></thead><tbody>' +
      mrows +
      '</tbody></table></div>';
  }

  function codeBadge(code) {
    var map = {
      ok: ['Cumple', 'ws-opt-ok'],
      partial: ['Parcial', 'ws-opt-partial'],
      fail: ['No cumple', 'ws-opt-fail'],
      experimental: ['Experimental', 'ws-opt-experimental'],
      insufficient: ['Info insuf.', 'ws-opt-insufficient']
    };
    var m = map[code] || ['?', 'ws-opt-insufficient'];
    return '<span class="ws-opt-code ' + m[1] + '">' + m[0] + '</span>';
  }

  function renderOptimize(evalOut) {
    var host = $('wsOptimizeOut');
    if (!host) return;
    if (!evalOut) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    state.lastOptimize = evalOut;
    var rows = evalOut.rows
      .map(function (r) {
        return (
          '<tr><td>' +
          r.qLh +
          ' L/h</td><td>' +
          codeBadge(r.code) +
          '</td><td>' +
          (r.timeToTargetH == null ? '—' : fmtHm(r.timeToTargetH)) +
          '</td><td>' +
          (r.volumeToTargetL == null ? '—' : round1(r.volumeToTargetL) + ' L') +
          '</td><td style="font-size:11px;color:#475569;">' +
          (r.reasons || []).join(' ') +
          '</td></tr>'
        );
      })
      .join('');
    var s = evalOut.summary;
    host.innerHTML =
      '<h3 class="ws-h3">Evaluar caudales compatibles</h3>' +
      '<p class="hint">Clasificación según objetivo, tiempo máximo' +
      (evalOut.criteria.tMaxH != null ? ' (' + fmtHm(evalOut.criteria.tMaxH) + ')' : ' (no indicado)') +
      (evalOut.criteria.requireContinuity ? ', continuidad exigida' : '') +
      '. No se fuerza un caudal ganador.</p>' +
      '<p class="hint">Resumen: cumple ' +
      s.ok +
      ' · parcial ' +
      s.partial +
      ' · no cumple ' +
      s.fail +
      ' · experimental ' +
      s.experimental +
      ' · info insuf. ' +
      s.insufficient +
      (s.ok === 0 ? ' · <strong>Ninguno cumple todos los criterios.</strong>' : '') +
      '</p>' +
      '<div class="ws-compare-table-wrap"><table class="ws-table"><thead><tr><th>Caudal</th><th>Estado</th><th>t objetivo</th><th>Volumen</th><th>Motivos</th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div>';
  }

  function runOptimize() {
    syncFromDom();
    state.optimizeStale = false;
    var evalOut = C.evaluateCompatibleFlows({
      system: state.system,
      zObjCm: state.soil.zObjCm,
      zRootCm: state.soil.zRootCm,
      tMaxH: state.tMaxH,
      requireContinuity: state.requireContinuity,
      spacingCm: state.drip.spacingCm,
      ksCmh: state.soil.ksCmh,
      ccPct: state.soil.ccPct,
      pmpPct: state.soil.pmpPct,
      thetaPct: state.soil.thetaPct,
      moistureMode: state.soil.moistureMode,
      awFraction: state.soil.awFraction,
      efficiencyPct: state.soil.efficiencyPct,
      diameterM: state.micro.diameterM,
      angleDeg: state.micro.angleDeg,
      infilMmh: state.micro.infilMmh
    });
    renderOptimize(evalOut);
  }

  var TEXTURE_LABEL_EN = {
    Arena: 'Sand',
    'Arena franca': 'Loamy sand',
    'Franco arenoso': 'Sandy loam',
    Franco: 'Loam',
    'Franco limoso': 'Silt loam',
    Limo: 'Silt',
    'Franco arcilloso': 'Clay loam',
    'Franco arcilloso limoso': 'Silty clay loam',
    'Franco arcilloso arenoso': 'Sandy clay loam',
    'Arcilloso limoso': 'Silty clay',
    'Arcilloso arenoso': 'Sandy clay',
    Arcilla: 'Clay'
  };

  function textureDisplay(es) {
    if (!es) return '';
    return isEn() ? TEXTURE_LABEL_EN[es] || es : es;
  }

  function fillTextureSelect() {
    var sel = $('wsTexture');
    if (!sel) return;
    var cur = state.soil.texture || '';
    sel.innerHTML = '';
    var opt0 = document.createElement('option');
    opt0.value = '';
    opt0.textContent = t('— Elegir textura —', '— Choose texture —');
    sel.appendChild(opt0);
    Object.keys(C.KS_BY_TEXTURE_CMH || {}).forEach(function (key) {
      var o = document.createElement('option');
      o.value = key;
      o.textContent = textureDisplay(key);
      sel.appendChild(o);
    });
    sel.value = cur && C.KS_BY_TEXTURE_CMH[cur] != null ? cur : '';
  }

  function syncTextureSelect() {
    var sel = $('wsTexture');
    if (!sel) return;
    var v = state.soil.texture || '';
    if (v && C.KS_BY_TEXTURE_CMH[v] == null) v = '';
    sel.value = v;
  }

  function updateKsBand() {
    var el = $('wsKsBand');
    if (!el) return;
    var band = C.ksBandForTexture(state.soil.texture);
    var note = ui() && ui().translateString ? ui().translateString(band.note) : band.note;
    var texLab = state.soil.texture ? ' (' + textureDisplay(state.soil.texture) + ')' : '';
    el.textContent =
      t('Ks referencia', 'Reference Ks') +
      texLab +
      ': ' +
      fmtKs(band.mid) +
      ' · ' +
      t('banda orientativa', 'indicative band') +
      ' ' +
      fmtKs(band.lo) +
      '–' +
      fmtKs(band.hi) +
      '. ' +
      note;
  }

  function suggestKsFromTexture() {
    syncFromDom();
    var tex = state.soil.texture;
    if (!tex) {
      var texMain = $('textureClassMain');
      if (texMain && texMain.textContent) {
        var m = texMain.textContent.match(/:\s*(.+)$/);
        if (m) tex = m[1].trim();
      }
    }
    if (!tex) {
      alert(
        t(
          'Elige una textura en este panel o estímalo en el triángulo (pestaña 2).',
          'Choose a texture in this panel or estimate it in the triangle (tab 2).'
        )
      );
      return;
    }
    state.soil.texture = tex;
    syncTextureSelect();
    var sug = C.suggestKsCmh(tex);
    state.soil.ksCmh = sug;
    state.soil.ksIllustrative = true;
    writeKsCmh(sug);
    updateKsBand();
    markDirty();
    refresh();
  }

  function importLamina() {
    var req = C.readLaminaRequirement({
      persistLoad: function (id) {
        return w.NpFreePersist && w.NpFreePersist.load ? w.NpFreePersist.load(id) : null;
      },
      bridgeRead: function () {
        if (w.NpSoilWaterBridge && typeof w.NpSoilWaterBridge.refresh === 'function') {
          return w.NpSoilWaterBridge.refresh();
        }
        if (w.NpSoilWaterBridge && typeof w.NpSoilWaterBridge.read === 'function') {
          return w.NpSoilWaterBridge.read();
        }
        return null;
      }
    });
    state.laminaImport = req;
    var note = $('wsLaminaNote');
    if (note) {
      note.hidden = false;
      note.textContent = req.note;
      if (req.ok) {
        var bits = [];
        if (req.netMm != null) bits.push('Lámina neta franja ≈ ' + round1(req.netMm) + ' mm');
        if (req.netM3Franja != null) bits.push('Volumen ≈ ' + Math.round(req.netM3Franja) + ' m³');
        if (req.cropAreaHa != null) bits.push('Cultivo ' + round2(req.cropAreaHa) + ' ha');
        if (req.irrigatedAreaHa != null) bits.push('Franja ' + round2(req.irrigatedAreaHa) + ' ha');
        note.textContent =
          (bits.length ? bits.join(' · ') + '. ' : '') + req.note;
      }
    }
    if (!req.ok) {
      alert(req.note);
      return;
    }
    if (req.ccPct != null && Number.isFinite(req.ccPct) && $('wsCc')) {
      state.soil.ccPct = req.ccPct;
      $('wsCc').value = String(req.ccPct);
    }
    if (req.pmpPct != null && Number.isFinite(req.pmpPct) && $('wsPmp')) {
      state.soil.pmpPct = req.pmpPct;
      $('wsPmp').value = String(req.pmpPct);
    }
    if (req.thetaPct != null && Number.isFinite(req.thetaPct) && $('wsTheta')) {
      state.soil.thetaPct = req.thetaPct;
      $('wsTheta').value = String(req.thetaPct);
    }
    if (req.depthCm != null && Number.isFinite(req.depthCm) && req.depthCm > 0) {
      syncZobjControls(req.depthCm);
    }
    state.soil.imported = true;
    var tag = $('wsOrigin');
    if (tag) {
      tag.textContent =
        t('Origen: lámina / puente suelo', 'Source: irrigation / soil bridge') +
        ' (' +
        (req.source || 'import') +
        ')';
    }
    refresh();
  }

  function saveScenario() {
    syncFromDom();
    var payload = {
      savedAt: new Date().toISOString(),
      snap: snapshot()
    };
    try {
      w.localStorage.setItem(SCENARIO_KEY, JSON.stringify(payload));
      alert('Escenario guardado en este navegador.');
    } catch (e) {
      alert('No se pudo guardar (almacenamiento no disponible).');
    }
  }

  function loadScenario() {
    try {
      var raw = w.localStorage.getItem(SCENARIO_KEY);
      if (!raw) {
        alert('No hay escenario guardado en este navegador.');
        return;
      }
      var payload = JSON.parse(raw);
      if (payload && payload.snap) applySnapshot(payload.snap);
      alert('Escenario cargado' + (payload.savedAt ? ' (' + payload.savedAt + ')' : '') + '.');
    } catch (e) {
      alert('No se pudo cargar el escenario.');
    }
  }

  function refresh() {
    var result = C.simulate(buildInput());
    updateSystemPanels();
    updateKsBand();
    drawProfile($('wsSvg'), result);
    updateKPIs(result);
    renderCompare(result);
    if (state.optimizeStale) {
      invalidateOptimize();
    } else if (state.lastOptimize) {
      renderOptimize(state.lastOptimize);
    }
    applyWsChrome();
    var foot = $('wsFootMeta');
    if (foot) {
      var ccFoot =
        result.ccPct == null || !Number.isFinite(Number(result.ccPct))
          ? '—'
          : round1(result.ccPct) + '%';
      var thFoot =
        result.thetaPct == null || !Number.isFinite(Number(result.thetaPct))
          ? '—'
          : round1(result.thetaPct) + '%';
      foot.textContent =
        (isEn() ? 'FC' : 'CC') +
        ': ' +
        ccFoot +
        ' · ' +
        t('Humedad inicial', 'Initial moisture') +
        ': ' +
        thFoot +
        ' · ' +
        t('Ks ilustrativa', 'Illustrative Ks') +
        ': ' +
        fmtKs(state.soil.ksCmh) +
        '. ' +
        t(
          'Geometría esquemática. Goteo: modelo empírico experimental. Microaspersión: balance volumétrico simplificado.',
          'Schematic geometry. Drip: experimental empirical model. Micro-sprinkler: simplified volumetric balance.'
        );
    }
    return result;
  }

  function stopPlay() {
    state.playing = false;
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    var btn = $('wsPlay');
    if (btn) btn.textContent = t('Reproducir', 'Play');
  }

  function togglePlay() {
    if (state.playing) {
      stopPlay();
      return;
    }
    state.playing = true;
    var btn = $('wsPlay');
    if (btn) btn.textContent = t('Pausar', 'Pause');
    state.playTimer = setInterval(function () {
      var t = currentTimeH() + 0.05 * state.playSpeed;
      var sl = $('wsTime');
      var max = sl ? parseFloat(sl.max) || 12 : 12;
      if (t >= max) {
        setTimeH(max);
        refresh();
        stopPlay();
        return;
      }
      setTimeH(t);
      refresh();
    }, 100);
  }

  function simulateToTarget() {
    var input = buildInput();
    var r = C.simulate(input);
    if (
      r.notCalculable ||
      r.balanceBlocked ||
      r.timeToTargetH == null ||
      !Number.isFinite(r.timeToTargetH) ||
      r.timeToTargetH <= 0
    ) {
      refresh();
      return;
    }
    setTimeH(r.timeToTargetH);
    refresh();
  }

  function markDirty() {
    state.soil.dirty = true;
    var tag = $('wsOrigin');
    if (tag && state.soil.imported) tag.textContent = 'Origen: importado (editado)';
  }

  function importFromSoilTabs() {
    var cc = parseFloat(($('cc') && $('cc').value) || '');
    var pmp = parseFloat(($('pmp') && $('pmp').value) || '');
    var theta = parseFloat(($('thetaVol') && $('thetaVol').value) || '');
    var depth =
      ui() && typeof ui().read === 'function'
        ? ui().read('depth', 'depth')
        : parseFloat(($('depth') && $('depth').value) || '');
    var sand = parseFloat(($('pctSand') && $('pctSand').value) || '');
    var silt = parseFloat(($('pctSilt') && $('pctSilt').value) || '');
    var clay = parseFloat(($('pctClay') && $('pctClay').value) || '');

    if (state.soil.dirty && state.soil.imported) {
      if (
        !w.confirm(
          t(
            'Ya editaste valores en el simulador. ¿Importar de nuevo desde Agua en suelo y textura?',
            'You already edited simulator values. Import again from Soil water and texture?'
          )
        )
      ) {
        return;
      }
    }

    if (Number.isFinite(cc)) {
      state.soil.ccPct = cc;
      if ($('wsCc')) $('wsCc').value = String(cc);
    }
    if (Number.isFinite(pmp)) {
      state.soil.pmpPct = pmp;
      if ($('wsPmp')) $('wsPmp').value = String(pmp);
    }
    if (Number.isFinite(theta)) {
      state.soil.thetaPct = theta;
      if ($('wsTheta')) $('wsTheta').value = String(theta);
    }
    if (Number.isFinite(depth) && depth > 0) {
      state.soil.zRootCm = depth;
      writeDepthCm('wsZroot', depth);
      syncZobjControls(depth);
    }
    state.soil.sand = Number.isFinite(sand) ? sand : null;
    state.soil.silt = Number.isFinite(silt) ? silt : null;
    state.soil.clay = Number.isFinite(clay) ? clay : null;

    var texMain = $('textureClassMain');
    if (texMain && texMain.textContent) {
      var m = texMain.textContent.match(/:\s*(.+)$/);
      if (m) {
        state.soil.texture = m[1].trim();
        syncTextureSelect();
        var sug = C.suggestKsCmh(state.soil.texture);
        if (state.soil.ksIllustrative) {
          state.soil.ksCmh = sug;
          writeKsCmh(sug);
        }
      }
    }

    state.soil.imported = true;
    state.soil.dirty = false;
    var tag = $('wsOrigin');
    if (tag) {
      tag.textContent = t(
        'Origen: importado de Agua en suelo y textura',
        'Source: imported from Soil water and texture'
      );
    }
    refresh();
  }

  function fillDripPresets() {
    var sel = $('wsDripQ');
    if (!sel) return;
    sel.innerHTML = '';
    C.DRIP_PRESETS.forEach(function (g) {
      var og = document.createElement('optgroup');
      og.label = g.group;
      g.values.forEach(function (v) {
        var o = document.createElement('option');
        o.value = String(v);
        o.textContent = v + ' L/h';
        if (v === state.drip.qLh) o.selected = true;
        og.appendChild(o);
      });
      sel.appendChild(og);
    });
    var oc = document.createElement('option');
    oc.value = 'custom';
    oc.textContent = 'Personalizado…';
    sel.appendChild(oc);
    var match = false;
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.value !== 'custom' && Math.abs(parseFloat(o.value) - state.drip.qLh) < 1e-6) {
        o.selected = true;
        match = true;
      }
    });
    if (!match) {
      sel.value = 'custom';
      if ($('wsDripQCustom')) $('wsDripQCustom').value = String(state.drip.qLh);
    }
  }

  function fillMicroPresets() {
    var sel = $('wsMicroQ');
    if (!sel) return;
    sel.innerHTML = '';
    C.MICRO_PRESETS.forEach(function (v) {
      var o = document.createElement('option');
      o.value = String(v);
      o.textContent = v + ' L/h';
      sel.appendChild(o);
    });
    var oc = document.createElement('option');
    oc.value = 'custom';
    oc.textContent = 'Personalizado…';
    sel.appendChild(oc);
    var match = false;
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.value !== 'custom' && Math.abs(parseFloat(o.value) - state.micro.qLh) < 1e-6) {
        o.selected = true;
        match = true;
      }
    });
    if (!match) {
      sel.value = 'custom';
      if ($('wsMicroQCustom')) $('wsMicroQCustom').value = String(state.micro.qLh);
    }
  }

  function bind() {
    fillDripPresets();
    fillMicroPresets();
    fillTextureSelect();

    document.querySelectorAll('input[name="wsSystem"]').forEach(function (el) {
      el.addEventListener('change', function () {
        stopPlay();
        state.system = el.value === 'micro' ? 'micro' : 'drip';
        invalidateOptimize(t('cambio de sistema', 'system change'));
        setTimeH(currentTimeH());
        refresh();
      });
    });

    [
      'wsCc',
      'wsPmp',
      'wsTheta',
      'wsZobj',
      'wsZroot',
      'wsKs',
      'wsEff',
      'wsAwFrac',
      'wsSpacing',
      'wsDiam',
      'wsAngle',
      'wsInfil',
      'wsDripQCustom',
      'wsMicroQCustom'
    ].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () {
        markDirty();
        invalidateOptimize(id);
        if (id === 'wsZobj') {
          var v = readDepthCm('wsZobj', NaN);
          if (Number.isFinite(v)) syncZobjControls(v);
        }
        refresh();
      });
    });

    document.querySelectorAll('input[name="wsMoistMode"]').forEach(function (el) {
      el.addEventListener('change', function () {
        invalidateOptimize('moistureMode');
        refresh();
      });
    });
    document.querySelectorAll('input[name="wsEmitters"]').forEach(function (el) {
      el.addEventListener('change', refresh);
    });

    var zr = $('wsZobjRange');
    if (zr) {
      zr.addEventListener('input', function () {
        var cm = parseFloat(zr.value);
        if (Number.isFinite(cm)) {
          state.soil.zObjCm = cm;
          writeDepthCm('wsZobj', cm);
        }
        markDirty();
        invalidateOptimize('wsZobjRange');
        refresh();
      });
    }

    var time = $('wsTime');
    if (time) {
      time.addEventListener('input', function () {
        setTimeH(parseFloat(time.value) || 0);
        refresh();
      });
    }

    var dq = $('wsDripQ');
    if (dq) {
      dq.addEventListener('change', function () {
        invalidateOptimize('wsDripQ');
        updateSystemPanels();
        refresh();
      });
    }
    var mq = $('wsMicroQ');
    if (mq) {
      mq.addEventListener('change', function () {
        invalidateOptimize('wsMicroQ');
        updateSystemPanels();
        refresh();
      });
    }

    var imp = $('wsImport');
    if (imp) imp.addEventListener('click', importFromSoilTabs);
    var impL = $('wsImportLamina');
    if (impL) impL.addEventListener('click', importLamina);
    var texEl = $('wsTexture');
    if (texEl) {
      texEl.addEventListener('change', function () {
        state.soil.texture = texEl.value || null;
        if (state.soil.texture && state.soil.ksIllustrative) {
          var sug = C.suggestKsCmh(state.soil.texture);
          state.soil.ksCmh = sug;
          writeKsCmh(sug);
        }
        markDirty();
        updateKsBand();
        refresh();
      });
    }
    var sugKs = $('wsSuggestKs');
    if (sugKs) sugKs.addEventListener('click', suggestKsFromTexture);
    var opt = $('wsOptimize');
    if (opt) opt.addEventListener('click', runOptimize);
    var saveSc = $('wsSaveScenario');
    if (saveSc) saveSc.addEventListener('click', saveScenario);
    var loadSc = $('wsLoadScenario');
    if (loadSc) loadSc.addEventListener('click', loadScenario);
    document.querySelectorAll('input[name="wsMicroView"]').forEach(function (el) {
      el.addEventListener('change', refresh);
    });
    var tmax = $('wsTmax');
    if (tmax) {
      tmax.addEventListener('input', function () {
        invalidateOptimize('wsTmax');
        refresh();
      });
    }
    var reqc = $('wsReqCont');
    if (reqc) {
      reqc.addEventListener('change', function () {
        invalidateOptimize('wsReqCont');
        refresh();
      });
    }
    var tgt = $('wsSimTarget');
    if (tgt) tgt.addEventListener('click', simulateToTarget);
    var play = $('wsPlay');
    if (play) play.addEventListener('click', togglePlay);
    var reset = $('wsReset');
    if (reset) {
      reset.addEventListener('click', function () {
        stopPlay();
        setTimeH(0);
        refresh();
      });
    }
    var spd = $('wsSpeed');
    if (spd) {
      spd.addEventListener('change', function () {
        state.playSpeed = parseFloat(spd.value) || 1;
      });
    }

    var details = $('wsMethod');
    if (details) {
      /* noop — native details */
    }
  }

  function clampRange(v) {
    /* Sin redondeo a múltiplos de 5: mantiene sync campo ↔ deslizador */
    return Math.min(200, Math.max(1, Number(v) || 1));
  }

  function snapshot() {
    syncFromDom();
    return {
      system: state.system,
      drip: state.drip,
      micro: state.micro,
      soil: state.soil,
      emittersView: state.emittersView,
      microView: state.microView,
      tMaxH: state.tMaxH,
      requireContinuity: state.requireContinuity,
      compareQs: state.compareQs
    };
  }

  function applySnapshot(d) {
    if (!d) return;
    if (d.system) state.system = d.system;
    if (d.drip) Object.assign(state.drip, d.drip);
    if (d.micro) Object.assign(state.micro, d.micro);
    if (d.soil) Object.assign(state.soil, d.soil);
    if (d.emittersView) state.emittersView = d.emittersView;
    if (d.microView) state.microView = d.microView;
    if (d.tMaxH !== undefined) state.tMaxH = d.tMaxH;
    if (d.requireContinuity != null) state.requireContinuity = !!d.requireContinuity;
    if (d.compareQs) state.compareQs = d.compareQs;

    var radio = document.querySelector(
      'input[name="wsSystem"][value="' + state.system + '"]'
    );
    if (radio) radio.checked = true;
    if ($('wsCc')) $('wsCc').value = String(state.soil.ccPct);
    if ($('wsPmp')) $('wsPmp').value = String(state.soil.pmpPct);
    if ($('wsTheta')) $('wsTheta').value = String(state.soil.thetaPct);
    syncZobjControls(state.soil.zObjCm);
    writeDepthCm('wsZroot', state.soil.zRootCm);
    writeKsCmh(state.soil.ksCmh);
    syncTextureSelect();
    if ($('wsEff')) $('wsEff').value = String(state.soil.efficiencyPct);
    if ($('wsTmax')) $('wsTmax').value = state.tMaxH != null ? String(state.tMaxH) : '';
    if ($('wsReqCont')) $('wsReqCont').checked = !!state.requireContinuity;
    setTimeH(currentTimeH());
    writeDepthCm('wsSpacing', state.drip.spacingCm);
    writeSpacingM('wsDiam', state.micro.diameterM);
    if ($('wsAngle')) $('wsAngle').value = String(state.micro.angleDeg);
    writeInfilMmh(state.micro.infilMmh);
    fillDripPresets();
    fillMicroPresets();
    fillTextureSelect();
    var ev = document.querySelector(
      'input[name="wsEmitters"][value="' + state.emittersView + '"]'
    );
    if (ev) ev.checked = true;
    var mv = document.querySelector(
      'input[name="wsMicroView"][value="' + (state.microView || 'side') + '"]'
    );
    if (mv) mv.checked = true;
    var tag = $('wsOrigin');
    if (tag && state.soil.imported) {
      tag.textContent = state.soil.dirty
        ? t('Origen: importado (editado)', 'Source: imported (edited)')
        : t(
            'Origen: importado de Agua en suelo y textura',
            'Source: imported from Soil water and texture'
          );
    }
    refresh();
  }

  function onPrefsChanged() {
    if (!$('panel3')) return;
    writeKsCmh(state.soil.ksCmh);
    writeInfilMmh(state.micro.infilMmh);
    writeDepthCm('wsZobj', state.soil.zObjCm);
    writeDepthCm('wsZroot', state.soil.zRootCm);
    writeDepthCm('wsSpacing', state.drip.spacingCm);
    writeSpacingM('wsDiam', state.micro.diameterM);
    applyWsChrome();
    if (ui() && typeof ui().applyLanguage === 'function') {
      ui().applyLanguage($('panel3'));
    }
    refresh();
  }

  function init() {
    if (!$('panel3')) return;
    bind();
    writeKsCmh(state.soil.ksCmh);
    writeInfilMmh(state.micro.infilMmh);
    setTimeH(currentTimeH());
    applyWsChrome();
    refresh();
    if (w.addEventListener) {
      w.addEventListener('np:prefs-changed', function () {
        onPrefsChanged();
      });
    }
  }

  w.NpWettingSimUI = {
    init: init,
    refresh: refresh,
    snapshot: snapshot,
    applySnapshot: applySnapshot,
    importFromSoilTabs: importFromSoilTabs,
    onPrefsChanged: onPrefsChanged
  };
})(typeof window !== 'undefined' ? window : globalThis);
