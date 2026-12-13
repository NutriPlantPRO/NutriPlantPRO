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
    var v = parseFloat(el.value);
    return Number.isFinite(v) ? v : fb;
  }

  function syncFromDom() {
    state.system = document.querySelector('input[name="wsSystem"]:checked')
      ? document.querySelector('input[name="wsSystem"]:checked').value
      : 'drip';
    state.soil.ccPct = readNum('wsCc', state.soil.ccPct);
    state.soil.pmpPct = readNum('wsPmp', state.soil.pmpPct);
    state.soil.thetaPct = readNum('wsTheta', state.soil.thetaPct);
    state.soil.zObjCm = readNum('wsZobj', state.soil.zObjCm);
    state.soil.zRootCm = readNum('wsZroot', state.soil.zRootCm);
    state.soil.ksCmh = readNum('wsKs', state.soil.ksCmh);
    state.soil.efficiencyPct = readNum('wsEff', state.soil.efficiencyPct);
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
      state.drip.spacingCm = readNum('wsSpacing', state.drip.spacingCm);
      state.drip.timeH = readNum('wsTime', state.drip.timeH);
    } else {
      var mq = $('wsMicroQ');
      if (mq && mq.value === 'custom') {
        state.micro.qLh = readNum('wsMicroQCustom', state.micro.qLh);
      } else if (mq) {
        state.micro.qLh = parseFloat(mq.value) || state.micro.qLh;
      }
      state.micro.diameterM = readNum('wsDiam', state.micro.diameterM);
      state.micro.angleDeg = readNum('wsAngle', state.micro.angleDeg);
      state.micro.infilMmh = readNum('wsInfil', state.micro.infilMmh);
      state.micro.timeH = readNum('wsTime', state.micro.timeH);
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
      sl.value = String(round2(t));
    }
    if (lab) lab.textContent = round2(t).toFixed(2) + ' h · ' + fmtHm(t);
  }

  function buildInput() {
    syncFromDom();
    var base = {
      system: state.system,
      ccPct: state.soil.ccPct,
      pmpPct: state.soil.pmpPct,
      thetaPct: state.soil.thetaPct,
      zObjCm: state.soil.zObjCm,
      zRootCm: state.soil.zRootCm,
      moistureMode: state.soil.moistureMode,
      awFraction: state.soil.awFraction,
      efficiencyPct: state.soil.efficiencyPct,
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
      '<circle cx="' +
        (cx + 18) +
        '" cy="' +
        (cy - 10) +
        '" r="7" fill="#86efac" stroke="#166534" stroke-width="1"/>'
    );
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
    var padT = result.system === 'micro' ? 56 : 40;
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
    var tickStep = maxZ <= 50 ? 10 : maxZ <= 100 ? 20 : 50;

    function yOf(cm) {
      return padT + (Math.min(cm, maxZ) / maxZ) * plotH;
    }
    function xMid() {
      return padL + plotW / 2;
    }

    var soilTop = padT;
    var soilBot = padT + plotH;
    var parts = [];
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
      (result.qLh != null ? (result.qLh % 1 === 0 ? result.qLh.toFixed(0) : round2(result.qLh)) : '—') +
      ' L/h';
    /* Caudal siempre arriba, fuera de la zona del emisor */
    parts.push(
      '<text x="' +
        xMid() +
        '" y="16" text-anchor="middle" font-size="14" font-weight="800" fill="#1e40af">' +
        qLabel +
        '</text>'
    );

    if (result.system === 'drip') {
      /* Fuente puntual: bulbo ovoide (estrecho en superficie, máximo ~45% Z, punta redondeada) */
      var widthCm = result.widthCm || 0;
      var depthCm = depth || 0;
      var emitters = state.emittersView;
      var spacingCm = result.spacingCm || 40;
      var scaleX =
        plotW /
        Math.max(
          widthCm * (emitters === 3 ? 2.4 : 1.55),
          spacingCm * (emitters === 3 ? 2.5 : 1.3),
          50
        );
      var halfWpx = (widthCm / 2) * scaleX;
      var depthPx = (Math.min(depthCm, maxZ) / maxZ) * plotH;
      /* cuello en superficie ~28% del diámetro máximo (aspecto real de gotero) */
      var neck = halfWpx * 0.28;
      var widestY = soilTop + depthPx * 0.42;

      function dripBulbPath(cx) {
        if (depthCm <= 0 || widthCm <= 0) return '';
        var top = soilTop;
        var bot = soilTop + depthPx;
        var L = cx - halfWpx;
        var R = cx + halfWpx;
        var nL = cx - neck;
        var nR = cx + neck;
        /* Ovoide: cuello → vientre → fondo redondeado (sin punta en V) */
        var belly = top + depthPx * 0.78;
        var tipR = Math.max(halfWpx * 0.42, 8);
        return (
          'M' +
          nL +
          ',' +
          top +
          ' C' +
          (cx - halfWpx * 0.5) +
          ',' +
          (top + depthPx * 0.1) +
          ' ' +
          L +
          ',' +
          (top + depthPx * 0.25) +
          ' ' +
          L +
          ',' +
          widestY +
          ' C' +
          L +
          ',' +
          belly +
          ' ' +
          (cx - tipR) +
          ',' +
          bot +
          ' ' +
          cx +
          ',' +
          bot +
          ' C' +
          (cx + tipR) +
          ',' +
          bot +
          ' ' +
          R +
          ',' +
          belly +
          ' ' +
          R +
          ',' +
          widestY +
          ' C' +
          R +
          ',' +
          (top + depthPx * 0.25) +
          ' ' +
          (cx + halfWpx * 0.5) +
          ',' +
          (top + depthPx * 0.1) +
          ' ' +
          nR +
          ',' +
          top +
          ' Z'
        );
      }

      var centers = [xMid()];
      if (emitters === 3) {
        var gapPx = spacingCm * scaleX;
        centers = [xMid() - gapPx, xMid(), xMid() + gapPx];
      }
      centers.forEach(function (cx, idx) {
        var d = dripBulbPath(cx);
        if (!d) return;
        parts.push(
          '<defs><linearGradient id="wsBulb' +
            idx +
            '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#93c5fd" stop-opacity="0.75"/>' +
            '<stop offset="55%" stop-color="#3b82f6" stop-opacity="0.62"/>' +
            '<stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.5"/>' +
            '</linearGradient></defs>'
        );
        parts.push(
          '<path d="' +
            d +
            '" fill="url(#wsBulb' +
            idx +
            ')" stroke="#bfdbfe" stroke-width="1.6"/>'
        );
        /* gotero (fuente puntual) */
        parts.push(
          '<rect x="' +
            (cx - 5) +
            '" y="' +
            (soilTop - 10) +
            '" width="10" height="8" rx="2" fill="#334155"/>'
        );
        parts.push(
          '<circle cx="' + cx + '" cy="' + (soilTop - 1) + '" r="3.2" fill="#0ea5e9"/>'
        );
      });

      if (depthCm > 0 && widthCm > 0 && emitters === 1) {
        var cx0 = xMid();
        /* flecha diámetro en la zona más ancha (según modelo + Ks) */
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
          '<polygon points="' +
            (cx0 - halfWpx) +
            ',' +
            widestY +
            ' ' +
            (cx0 - halfWpx + 6) +
            ',' +
            (widestY - 4) +
            ' ' +
            (cx0 - halfWpx + 6) +
            ',' +
            (widestY + 4) +
            '" fill="#fff"/>'
        );
        parts.push(
          '<polygon points="' +
            (cx0 + halfWpx) +
            ',' +
            widestY +
            ' ' +
            (cx0 + halfWpx - 6) +
            ',' +
            (widestY - 4) +
            ' ' +
            (cx0 + halfWpx - 6) +
            ',' +
            (widestY + 4) +
            '" fill="#fff"/>'
        );
        parts.push(
          '<text x="' +
            cx0 +
            '" y="' +
            (widestY - 6) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">Ø ' +
            round1(widthCm) +
            ' cm</text>'
        );
        parts.push(
          '<line x1="' +
            (cx0 + halfWpx + 10) +
            '" y1="' +
            soilTop +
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
            round1(depthCm) +
            ' cm</text>'
        );
      }
      /* Leyenda fuera del cuadro de suelo */
      parts.push(
        '<text x="' +
          xMid() +
          '" y="' +
          (H - 8) +
          '" text-anchor="middle" font-size="10" fill="#64748b">Fuente puntual · Ø según V, Ks y caudal</text>'
      );
    } else {
      /* Fuente superficial: más ancho en superficie, U / semi-elipse hacia abajo */
      var diamM = result.diameterM || 0;
      var diamCm = diamM * 100;
      var depthDraw = Math.min(Math.max(depth, 0), maxZ);
      var dPx = (depthDraw / maxZ) * plotH;
      /* el Ø superficial manda el ancho; escala H vs V puede diferir → se indica */
      var halfSurf =
        plotW *
        0.42 *
        Math.min(1, diamCm / Math.max(zObj * 4, diamCm * 0.85, 80));
      if (halfSurf < 36) halfSurf = 36;
      if (halfSurf > plotW * 0.46) halfSurf = plotW * 0.46;
      var cxM = xMid();

      /* microaspersor debajo del caudal (no tapa el L/h) */
      var headY = soilTop - 18;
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

      if (depthDraw > 0) {
        var botY = soilTop + Math.max(dPx, 4);
        /* U / semi-elipse: máximo en superficie, punta redondeada abajo */
        var microPath =
          'M' +
          (cxM - halfSurf) +
          ',' +
          soilTop +
          ' L' +
          (cxM + halfSurf) +
          ',' +
          soilTop +
          ' C' +
          (cxM + halfSurf) +
          ',' +
          (soilTop + dPx * 0.55) +
          ' ' +
          (cxM + halfSurf * 0.45) +
          ',' +
          botY +
          ' ' +
          cxM +
          ',' +
          botY +
          ' C' +
          (cxM - halfSurf * 0.45) +
          ',' +
          botY +
          ' ' +
          (cxM - halfSurf) +
          ',' +
          (soilTop + dPx * 0.55) +
          ' ' +
          (cxM - halfSurf) +
          ',' +
          soilTop +
          ' Z';
        parts.push(
          '<defs><linearGradient id="wsMicroFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#93c5fd" stop-opacity="0.7"/>' +
            '<stop offset="100%" stop-color="#2563eb" stop-opacity="0.45"/>' +
            '</linearGradient></defs>'
        );
        parts.push(
          '<path d="' +
            microPath +
            '" fill="url(#wsMicroFill)" stroke="#bfdbfe" stroke-width="1.6"/>'
        );
        if (result.rootExcessCm > 0.05) {
          var yRootM = yOf(zRoot);
          if (botY > yRootM + 1) {
            parts.push(
              '<path d="M' +
                (cxM - halfSurf * 0.92) +
                ',' +
                yRootM +
                ' L' +
                (cxM + halfSurf * 0.92) +
                ',' +
                yRootM +
                ' L' +
                (cxM + halfSurf * 0.35) +
                ',' +
                botY +
                ' L' +
                (cxM - halfSurf * 0.35) +
                ',' +
                botY +
                ' Z" fill="rgba(249,115,22,0.35)"/>'
            );
          }
        }
        /* Flecha Ø en superficie; etiqueta con fondo oscuro (legible, sin tapar leyenda) */
        parts.push(
          '<line x1="' +
            (cxM - halfSurf) +
            '" y1="' +
            (soilTop + 1) +
            '" x2="' +
            (cxM + halfSurf) +
            '" y2="' +
            (soilTop + 1) +
            '" stroke="#fff" stroke-width="1.4"/>'
        );
        var diamLab = 'Ø mojado ' + round2(diamM) + ' m';
        parts.push(
          '<rect x="' +
            (cxM - 58) +
            '" y="' +
            (soilTop + 6) +
            '" width="116" height="15" rx="4" fill="#0f172a" fill-opacity="0.88"/>'
        );
        parts.push(
          '<text x="' +
            cxM +
            '" y="' +
            (soilTop + 17) +
            '" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">' +
            diamLab +
            '</text>'
        );
        parts.push(
          '<line x1="' +
            (cxM + halfSurf + 8) +
            '" y1="' +
            soilTop +
            '" x2="' +
            (cxM + halfSurf + 8) +
            '" y2="' +
            botY +
            '" stroke="#e2e8f0" stroke-width="1.2"/>'
        );
        parts.push(
          '<text x="' +
            (cxM + halfSurf + 12) +
            '" y="' +
            (soilTop + dPx * 0.55) +
            '" font-size="10" fill="#e2e8f0">Z eq. ' +
            round1(depth) +
            ' cm</text>'
        );
        if (depth > maxZ + 0.5) {
          parts.push(
            '<text x="' +
              cxM +
              '" y="' +
              (soilBot - 8) +
              '" text-anchor="middle" font-size="10" font-weight="700" fill="#fdba74">Profundidad calculada supera la escala visible</text>'
          );
        }
      }
      /* Leyenda metodológica solo debajo del cuadro de suelo */
      parts.push(
        '<text x="' +
          xMid() +
          '" y="' +
          (soilBot + 16) +
          '" text-anchor="middle" font-size="10" fill="#64748b">Fuente superficial · Ø ficha · Z según suelo (Δθ)</text>'
      );
    }

    /* exceso goteo bajo raíz */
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
          '" fill="rgba(249,115,22,0.25)"/>'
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
          Math.round(tick) +
          ' cm</text>'
      );
    }

    /* línea objetivo */
    var yObj = yOf(zObj);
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
        '" width="92" height="16" rx="4" fill="#0f172a"/>'
    );
    parts.push(
      '<text x="' +
        (padL + 10) +
        '" y="' +
        (yObj + 2) +
        '" font-size="10" font-weight="700" fill="#fef08c">Objetivo: ' +
        round1(zObj) +
        ' cm</text>'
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

    if (depthTitle) depthTitle.textContent = result.depthLabel || 'Profundidad';
    if (widthTitle) widthTitle.textContent = result.widthLabel || 'Ancho';

    if (depthEl) {
      depthEl.textContent =
        result.depthCm == null ? 'N/A' : round1(result.depthCm) + ' cm';
    }
    if (timeEl) {
      timeEl.textContent =
        result.timeToTargetH == null ? '—' : fmtHm(result.timeToTargetH);
    }
    if (volEl) volEl.textContent = round1(result.volumeL) + ' L';
    if (progEl) {
      progEl.textContent =
        result.depthCm == null ? '—' : Math.round(result.progressPct) + ' %';
    }
    if (widthEl) {
      if (result.system === 'micro') {
        widthEl.textContent =
          'Diámetro mojado (ficha/medición): ' +
          round2(result.diameterM) +
          ' m · profundidad eq. según suelo (Δθ)';
      } else {
        widthEl.textContent =
          'Diámetro estimado del bulbo: ' +
          round1(result.widthCm || 0) +
          ' cm (modelo con V, Ks del suelo y caudal)';
      }
    }
    if (bar) bar.style.width = (result.barPct || 0) + '%';
    if (barLab) {
      if (result.remainingCm != null && result.remainingCm > 0.05) {
        barLab.textContent =
          'Faltan ' + round1(result.remainingCm) + ' cm para el objetivo';
      } else if (result.depthCm == null) {
        barLab.textContent = 'Profundidad equivalente no aplicable (sin déficit)';
      } else if (result.progressPct >= 100) {
        barLab.textContent = 'Objetivo alcanzado o superado según el modelo';
      } else {
        barLab.textContent = 'En avance hacia el objetivo';
      }
    }
    if (msg) {
      msg.innerHTML = (result.messages || [])
        .map(function (m) {
          return '<li>' + m + '</li>';
        })
        .join('');
    }
    if (badge) {
      if (result.experimental) {
        badge.hidden = false;
        badge.textContent = 'Estimación experimental: requiere validación en campo.';
      } else if (result.system === 'drip') {
        badge.hidden = false;
        badge.textContent =
          'Estimación empírica (Schwartzman–Zur). No es el frente húmedo medido en campo.';
      } else {
        badge.hidden = false;
        badge.textContent =
          'Profundidad equivalente de reposición (modelo volumétrico simplificado).';
      }
    }

    var contEl = $('wsContinuity');
    if (contEl) {
      if (result.system === 'drip' && result.continuity && result.continuity.index != null) {
        contEl.hidden = false;
        contEl.textContent =
          'Continuidad geométrica: índice ' +
          round2(result.continuity.index) +
          (result.continuity.overlapCm > 0
            ? ' · traslape ~' + round1(result.continuity.overlapCm) + ' cm'
            : ' · hueco ~' + round1(result.continuity.gapCm) + ' cm') +
          '. Criterio geométrico preliminar.';
      } else {
        contEl.hidden = true;
      }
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

  function updateKsBand() {
    var el = $('wsKsBand');
    if (!el) return;
    var band = C.ksBandForTexture(state.soil.texture);
    el.textContent =
      'Ks referencia' +
      (state.soil.texture ? ' (' + state.soil.texture + ')' : '') +
      ': ' +
      band.mid +
      ' cm/h · banda orientativa ' +
      band.lo +
      '–' +
      band.hi +
      ' cm/h. ' +
      band.note;
  }

  function suggestKsFromTexture() {
    var tex = state.soil.texture;
    if (!tex) {
      var texMain = $('textureClassMain');
      if (texMain && texMain.textContent) {
        var m = texMain.textContent.match(/:\s*(.+)$/);
        if (m) tex = m[1].trim();
      }
    }
    if (!tex) {
      alert('Estima primero la textura en la pestaña Triángulo de textura (o importa datos).');
      return;
    }
    state.soil.texture = tex;
    var sug = C.suggestKsCmh(tex);
    state.soil.ksCmh = sug;
    state.soil.ksIllustrative = true;
    if ($('wsKs')) $('wsKs').value = String(sug);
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
      state.soil.zObjCm = req.depthCm;
      if ($('wsZobj')) $('wsZobj').value = String(req.depthCm);
      if ($('wsZobjRange')) $('wsZobjRange').value = String(clampRange(req.depthCm));
    }
    state.soil.imported = true;
    var tag = $('wsOrigin');
    if (tag) tag.textContent = 'Origen: lámina / puente suelo (' + (req.source || 'import') + ')';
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
    if (state.lastOptimize) renderOptimize(state.lastOptimize);
    var foot = $('wsFootMeta');
    if (foot) {
      foot.textContent =
        'CC: ' +
        round1(result.ccPct) +
        '% · Humedad inicial: ' +
        round1(result.thetaPct) +
        '% · Ks ilustrativa: ' +
        round2(state.soil.ksCmh) +
        ' cm/h. Geometría esquemática. Goteo: modelo empírico experimental. Microaspersión: balance volumétrico simplificado.';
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
    if (btn) btn.textContent = 'Reproducir';
  }

  function togglePlay() {
    if (state.playing) {
      stopPlay();
      return;
    }
    state.playing = true;
    var btn = $('wsPlay');
    if (btn) btn.textContent = 'Pausar';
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
    if (r.timeToTargetH == null || !Number.isFinite(r.timeToTargetH)) {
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
    var depth = parseFloat(($('depth') && $('depth').value) || '');
    var sand = parseFloat(($('pctSand') && $('pctSand').value) || '');
    var silt = parseFloat(($('pctSilt') && $('pctSilt').value) || '');
    var clay = parseFloat(($('pctClay') && $('pctClay').value) || '');

    if (state.soil.dirty && state.soil.imported) {
      if (
        !w.confirm(
          'Ya editaste valores en el simulador. ¿Importar de nuevo desde Agua en suelo y textura?'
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
      state.soil.zObjCm = depth;
      state.soil.zRootCm = depth;
      if ($('wsZobj')) $('wsZobj').value = String(depth);
      if ($('wsZobjRange')) $('wsZobjRange').value = String(Math.round(depth / 5) * 5);
      if ($('wsZroot')) $('wsZroot').value = String(depth);
    }
    state.soil.sand = Number.isFinite(sand) ? sand : null;
    state.soil.silt = Number.isFinite(silt) ? silt : null;
    state.soil.clay = Number.isFinite(clay) ? clay : null;

    var texMain = $('textureClassMain');
    if (texMain && texMain.textContent) {
      var m = texMain.textContent.match(/:\s*(.+)$/);
      if (m) {
        state.soil.texture = m[1].trim();
        var sug = C.suggestKsCmh(state.soil.texture);
        if (state.soil.ksIllustrative) {
          state.soil.ksCmh = sug;
          if ($('wsKs')) $('wsKs').value = String(sug);
        }
      }
    }

    state.soil.imported = true;
    state.soil.dirty = false;
    var tag = $('wsOrigin');
    if (tag) tag.textContent = 'Origen: importado de Agua en suelo y textura';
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

    document.querySelectorAll('input[name="wsSystem"]').forEach(function (el) {
      el.addEventListener('change', function () {
        stopPlay();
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
        if (id === 'wsZobj') {
          var v = parseFloat(el.value);
          if (Number.isFinite(v) && $('wsZobjRange')) {
            $('wsZobjRange').value = String(clampRange(v));
          }
        }
        refresh();
      });
    });

    document.querySelectorAll('input[name="wsMoistMode"]').forEach(function (el) {
      el.addEventListener('change', refresh);
    });
    document.querySelectorAll('input[name="wsEmitters"]').forEach(function (el) {
      el.addEventListener('change', refresh);
    });

    var zr = $('wsZobjRange');
    if (zr) {
      zr.addEventListener('input', function () {
        if ($('wsZobj')) $('wsZobj').value = zr.value;
        markDirty();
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
        updateSystemPanels();
        refresh();
      });
    }
    var mq = $('wsMicroQ');
    if (mq) {
      mq.addEventListener('change', function () {
        updateSystemPanels();
        refresh();
      });
    }

    var imp = $('wsImport');
    if (imp) imp.addEventListener('click', importFromSoilTabs);
    var impL = $('wsImportLamina');
    if (impL) impL.addEventListener('click', importLamina);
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
    if (tmax) tmax.addEventListener('input', refresh);
    var reqc = $('wsReqCont');
    if (reqc) reqc.addEventListener('change', refresh);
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
    v = Math.round(v / 5) * 5;
    return Math.min(100, Math.max(5, v));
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
    if ($('wsZobj')) $('wsZobj').value = String(state.soil.zObjCm);
    if ($('wsZobjRange')) $('wsZobjRange').value = String(clampRange(state.soil.zObjCm));
    if ($('wsZroot')) $('wsZroot').value = String(state.soil.zRootCm);
    if ($('wsKs')) $('wsKs').value = String(state.soil.ksCmh);
    if ($('wsEff')) $('wsEff').value = String(state.soil.efficiencyPct);
    if ($('wsTmax')) $('wsTmax').value = state.tMaxH != null ? String(state.tMaxH) : '';
    if ($('wsReqCont')) $('wsReqCont').checked = !!state.requireContinuity;
    setTimeH(currentTimeH());
    if ($('wsSpacing')) $('wsSpacing').value = String(state.drip.spacingCm);
    if ($('wsDiam')) $('wsDiam').value = String(state.micro.diameterM);
    if ($('wsAngle')) $('wsAngle').value = String(state.micro.angleDeg);
    if ($('wsInfil')) $('wsInfil').value = String(state.micro.infilMmh);
    fillDripPresets();
    fillMicroPresets();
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
        ? 'Origen: importado (editado)'
        : 'Origen: importado de Agua en suelo y textura';
    }
    refresh();
  }

  function init() {
    if (!$('panel3')) return;
    bind();
    setTimeH(currentTimeH());
    refresh();
  }

  w.NpWettingSimUI = {
    init: init,
    refresh: refresh,
    snapshot: snapshot,
    applySnapshot: applySnapshot,
    importFromSoilTabs: importFromSoilTabs
  };
})(typeof window !== 'undefined' ? window : globalThis);
