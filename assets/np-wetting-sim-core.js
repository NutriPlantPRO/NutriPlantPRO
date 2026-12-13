/**
 * NutriPlant PRO — núcleo matemático del Simulador de humedecimiento.
 * Separado de la UI. Unidades SI internas documentadas.
 */
(function (w) {
  'use strict';

  var ULTRA_LOW_MAX_LH = 0.38;
  /* Rango orientativo de calibración empírica; fuera → badge experimental */
  var DRIP_Q_CALIB_MIN_LH = 0.5;
  var DRIP_Q_CALIB_MAX_LH = 8;

  function finite(n, fallback) {
    var x = Number(n);
    return Number.isFinite(x) ? x : fallback;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  /** % volumétrico → fracción 0–1 */
  function pctToFrac(pct) {
    return finite(pct, 0) / 100;
  }

  function litersToM3(L) {
    return finite(L, 0) / 1000;
  }

  function m3ToLiters(m3) {
    return finite(m3, 0) * 1000;
  }

  /** L/h → m³/s */
  function lhToM3s(qLh) {
    return finite(qLh, 0) / 3600000;
  }

  /** cm/h → m/s */
  function cmhToMs(ksCmh) {
    return finite(ksCmh, 0) / 360000;
  }

  function mToCm(m) {
    return finite(m, 0) * 100;
  }

  function cmToM(cm) {
    return finite(cm, 0) / 100;
  }

  function hoursToHm(h) {
    var x = Math.max(0, finite(h, 0));
    var hh = Math.floor(x);
    var mm = Math.round((x - hh) * 60);
    if (mm === 60) {
      hh += 1;
      mm = 0;
    }
    return { h: hh, m: mm, label: hh + ' h ' + (mm < 10 ? '0' : '') + mm + ' min' };
  }

  function availableWaterPct(ccPct, pmpPct) {
    return Math.max(0, finite(ccPct, 0) - finite(pmpPct, 0));
  }

  function targetThetaPct(ccPct, pmpPct, mode, awFraction) {
    if (mode === 'custom') {
      var f = clamp(finite(awFraction, 0.6), 0, 1);
      return finite(pmpPct, 0) + f * availableWaterPct(ccPct, pmpPct);
    }
    return finite(ccPct, 0);
  }

  function deficitFrac(thetaObjPct, thetaActPct) {
    return Math.max(0, pctToFrac(thetaObjPct) - pctToFrac(thetaActPct));
  }

  /** Lámina neta mm = Δθ × Zcm × 10 */
  function netDepthMm(deltaThetaFrac, zObjCm) {
    return Math.max(0, deltaThetaFrac * finite(zObjCm, 0) * 10);
  }

  /**
   * Schwartzman–Zur (formulación publicada):
   * W = 1.82 × V^0.22 × (Ks/Q)^−0.17
   * Z = 2.54 × V^0.63 × (Ks/Q)^0.45
   * V m³, Ks y Q m/s → W,Z m
   */
  function dripBulbFromVolume(opts) {
    var V_L = Math.max(0, finite(opts.volumeL, 0));
    var qLh = finite(opts.qLh, 0);
    var ksCmh = finite(opts.ksCmh, 0);
    if (V_L <= 0 || qLh <= 0 || ksCmh <= 0) {
      return {
        volumeL: V_L,
        widthM: 0,
        depthM: 0,
        widthCm: 0,
        depthCm: 0,
        experimental: isExperimentalDrip(qLh),
        ok: false
      };
    }
    var V = litersToM3(V_L);
    var Q = lhToM3s(qLh);
    var Ks = cmhToMs(ksCmh);
    var ratio = Ks / Q;
    if (!(ratio > 0) || !Number.isFinite(ratio)) {
      return {
        volumeL: V_L,
        widthM: 0,
        depthM: 0,
        widthCm: 0,
        depthCm: 0,
        experimental: isExperimentalDrip(qLh),
        ok: false
      };
    }
    var W = 1.82 * Math.pow(V, 0.22) * Math.pow(ratio, -0.17);
    var Z = 2.54 * Math.pow(V, 0.63) * Math.pow(ratio, 0.45);
    return {
      volumeL: V_L,
      widthM: W,
      depthM: Z,
      widthCm: mToCm(W),
      depthCm: mToCm(Z),
      experimental: isExperimentalDrip(qLh),
      ok: Number.isFinite(W) && Number.isFinite(Z) && W >= 0 && Z >= 0
    };
  }

  function dripBulbFromTime(opts) {
    var qLh = finite(opts.qLh, 0);
    var tH = Math.max(0, finite(opts.timeH, 0));
    return dripBulbFromVolume({
      volumeL: qLh * tH,
      qLh: qLh,
      ksCmh: opts.ksCmh
    });
  }

  /** V desde Z objetivo (m); despeje de Z = 2.54 V^0.63 (Ks/Q)^0.45 */
  function dripVolumeForDepth(opts) {
    var zObjCm = finite(opts.zObjCm, 0);
    var qLh = finite(opts.qLh, 0);
    var ksCmh = finite(opts.ksCmh, 0);
    if (zObjCm <= 0 || qLh <= 0 || ksCmh <= 0) {
      return { volumeL: 0, timeH: 0, ok: false };
    }
    var Z = cmToM(zObjCm);
    var Q = lhToM3s(qLh);
    var Ks = cmhToMs(ksCmh);
    var ratio = Ks / Q;
    var denom = 2.54 * Math.pow(ratio, 0.45);
    if (!(denom > 0)) return { volumeL: 0, timeH: 0, ok: false };
    var V = Math.pow(Z / denom, 1 / 0.63);
    var volumeL = m3ToLiters(V);
    return {
      volumeL: volumeL,
      timeH: volumeL / qLh,
      ok: Number.isFinite(volumeL) && volumeL >= 0
    };
  }

  function isExperimentalDrip(qLh) {
    var q = finite(qLh, 0);
    if (q <= 0) return true;
    if (q <= ULTRA_LOW_MAX_LH) return true;
    if (q < DRIP_Q_CALIB_MIN_LH || q > DRIP_Q_CALIB_MAX_LH) return true;
    return false;
  }

  /** Semielipsoide: (2π/3)(W/2)² Z  [m³ suelo] */
  function bulbGeometricVolumeM3(widthM, depthM) {
    var W = finite(widthM, 0);
    var Z = finite(depthM, 0);
    if (W <= 0 || Z <= 0) return 0;
    return (2 * Math.PI / 3) * Math.pow(W / 2, 2) * Z;
  }

  function continuityIndex(widthCm, spacingCm) {
    var w = finite(widthCm, 0);
    var s = finite(spacingCm, 0);
    if (s <= 0) return { index: null, overlapCm: 0, gapCm: 0 };
    var idx = w / s;
    return {
      index: idx,
      overlapCm: Math.max(0, w - s),
      gapCm: Math.max(0, s - w)
    };
  }

  function wettedAreaM2(diameterM, angleDeg) {
    var D = finite(diameterM, 0);
    var ang = clamp(finite(angleDeg, 360), 0.0001, 360);
    if (D <= 0) return 0;
    return Math.PI * Math.pow(D / 2, 2) * (ang / 360);
  }

  function microIntensityMmh(qLh, areaM2) {
    var a = finite(areaM2, 0);
    if (a <= 0) return 0;
    return finite(qLh, 0) / a;
  }

  /**
   * Profundidad equivalente (cm) = V(L) / (A × Δθ × 10)
   * Si Δθ = 0 → no aplicable (null).
   */
  function microEquivalentDepthCm(opts) {
    var V_L = Math.max(0, finite(opts.volumeL, 0));
    var area = finite(opts.areaM2, 0);
    var dTheta = finite(opts.deltaThetaFrac, 0);
    if (dTheta <= 0) return { depthCm: null, na: true, volumeL: V_L };
    if (area <= 0) return { depthCm: 0, na: false, volumeL: V_L };
    return {
      depthCm: V_L / (area * dTheta * 10),
      na: false,
      volumeL: V_L
    };
  }

  function microTimeForDepth(opts) {
    var zObjCm = finite(opts.zObjCm, 0);
    var area = finite(opts.areaM2, 0);
    var dTheta = finite(opts.deltaThetaFrac, 0);
    var qLh = finite(opts.qLh, 0);
    var eff = clamp(finite(opts.efficiencyPct, 100), 0.0001, 100) / 100;
    if (dTheta <= 0) return { timeH: 0, volumeL: 0, na: true, ok: true };
    if (zObjCm <= 0 || area <= 0 || qLh <= 0) return { timeH: 0, volumeL: 0, na: false, ok: false };
    var netMm = netDepthMm(dTheta, zObjCm);
    var intensity = microIntensityMmh(qLh, area) * eff;
    if (!(intensity > 0)) return { timeH: 0, volumeL: 0, na: false, ok: false };
    var timeH = netMm / intensity;
    return {
      timeH: timeH,
      volumeL: qLh * timeH,
      netMm: netMm,
      intensityMmh: intensity,
      na: false,
      ok: Number.isFinite(timeH)
    };
  }

  function infiltrationStatus(intensityMmh, basicInfilMmh, nearMargin) {
    var I = finite(intensityMmh, 0);
    var B = finite(basicInfilMmh, NaN);
    var margin = finite(nearMargin, 0.85);
    if (!Number.isFinite(B) || B <= 0) {
      return { code: 'unavailable', label: 'Evaluación de infiltración no disponible.' };
    }
    if (I > B) {
      return {
        code: 'over',
        label: 'Intensidad superior a la infiltración básica. Posible acumulación superficial y escurrimiento.'
      };
    }
    if (I >= B * margin) {
      return { code: 'near', label: 'Cercano al límite (criterio orientativo).' };
    }
    return { code: 'ok', label: 'Compatible en promedio.' };
  }

  function progressPct(depthCm, zObjCm) {
    var z = finite(zObjCm, 0);
    if (z <= 0) return 0;
    var d = finite(depthCm, 0);
    if (d < 0) d = 0;
    return (d / z) * 100;
  }

  function rootExcessCm(depthCm, rootMaxCm) {
    return Math.max(0, finite(depthCm, 0) - finite(rootMaxCm, 0));
  }

  function advanceState(pct, depthCm, rootMaxCm) {
    var p = finite(pct, 0);
    var excess = rootExcessCm(depthCm, rootMaxCm);
    if (excess > 0.05) return 'root_exceeded';
    if (p >= 100.5) return 'exceeded';
    if (p >= 99.5) return 'reached';
    if (p >= 85) return 'near';
    return 'advancing';
  }

  var DRIP_PRESETS = [
    { group: 'Ultrabajo', values: [0.26, 0.3, 0.34, 0.38] },
    { group: 'Bajo', values: [0.5, 0.6, 0.76, 1] },
    { group: 'Medio', values: [1.2, 1.6, 2] },
    { group: 'Alto', values: [2.5, 3, 4] },
    { group: 'Muy alto', values: [6, 8] }
  ];

  var MICRO_PRESETS = [20, 25, 30, 35, 40, 45, 50, 60, 65, 70, 80, 90, 100, 120];

  /**
   * Tabla Ks ilustrativa por textura (cm/h) — referencia orientativa documentada.
   * NO es ROSETTA ni pedotransferencia calibrada; banda = incertidumbre orientativa.
   */
  var KS_BY_TEXTURE_CMH = {
    Arena: 5,
    'Arena franca': 3.5,
    'Franco arenoso': 2.5,
    Franco: 1.2,
    'Franco limoso': 0.8,
    Limo: 0.6,
    'Franco arcilloso': 0.5,
    'Franco arcilloso limoso': 0.4,
    'Franco arcilloso arenoso': 0.7,
    'Arcilloso limoso': 0.3,
    'Arcilloso arenoso': 0.45,
    Arcilla: 0.25
  };

  /** Bandas orientativas (cm/h) alrededor de la referencia por textura */
  var KS_BAND_BY_TEXTURE_CMH = {
    Arena: { lo: 2.5, hi: 12, mid: 5 },
    'Arena franca': { lo: 1.5, hi: 7, mid: 3.5 },
    'Franco arenoso': { lo: 1.0, hi: 5, mid: 2.5 },
    Franco: { lo: 0.5, hi: 2.5, mid: 1.2 },
    'Franco limoso': { lo: 0.3, hi: 1.5, mid: 0.8 },
    Limo: { lo: 0.2, hi: 1.2, mid: 0.6 },
    'Franco arcilloso': { lo: 0.2, hi: 1.0, mid: 0.5 },
    'Franco arcilloso limoso': { lo: 0.15, hi: 0.8, mid: 0.4 },
    'Franco arcilloso arenoso': { lo: 0.25, hi: 1.4, mid: 0.7 },
    'Arcilloso limoso': { lo: 0.1, hi: 0.6, mid: 0.3 },
    'Arcilloso arenoso': { lo: 0.15, hi: 0.9, mid: 0.45 },
    Arcilla: { lo: 0.05, hi: 0.5, mid: 0.25 }
  };

  function suggestKsCmh(textureLabel) {
    if (!textureLabel) return 0.5;
    return KS_BY_TEXTURE_CMH[textureLabel] != null ? KS_BY_TEXTURE_CMH[textureLabel] : 0.5;
  }

  function ksBandForTexture(textureLabel) {
    var b = textureLabel && KS_BAND_BY_TEXTURE_CMH[textureLabel];
    if (!b) {
      return {
        lo: 0.2,
        hi: 2,
        mid: 0.5,
        source: 'tabla_referencia_nutriplant',
        note: 'Tabla de referencia documentada (no ROSETTA). Validar en campo.'
      };
    }
    return {
      lo: b.lo,
      hi: b.hi,
      mid: b.mid,
      source: 'tabla_referencia_nutriplant',
      note: 'Tabla de referencia documentada por clase textural (no ROSETTA). Validar en campo.'
    };
  }

  function allDripPresetQs() {
    var out = [];
    DRIP_PRESETS.forEach(function (g) {
      g.values.forEach(function (v) {
        out.push(v);
      });
    });
    return out;
  }

  /**
   * Evalúa caudales compatibles con criterios del usuario.
   * No fuerza un “ganador”: clasifica y explica motivos.
   */
  function evaluateCompatibleFlows(opts) {
    opts = opts || {};
    var system = opts.system === 'micro' ? 'micro' : 'drip';
    var zObj = finite(opts.zObjCm, 30);
    var zRoot = finite(opts.zRootCm, zObj);
    var tMax = opts.tMaxH != null && Number.isFinite(Number(opts.tMaxH)) ? Number(opts.tMaxH) : null;
    var spacing = finite(opts.spacingCm, 40);
    var wantContinuity = !!opts.requireContinuity;
    var qs =
      opts.flows && opts.flows.length
        ? opts.flows.slice()
        : system === 'drip'
          ? allDripPresetQs()
          : MICRO_PRESETS.slice();

    var rows = qs.map(function (q) {
      var input = Object.assign({}, opts, { system: system, qLh: q, timeH: 0 });
      /* tiempo al objetivo geométrico / equivalente */
      var probe = simulate(
        Object.assign({}, input, {
          timeH: 0.01
        })
      );
      var tTarget = null;
      if (system === 'drip') {
        var inv = dripVolumeForDepth({
          zObjCm: zObj,
          qLh: q,
          ksCmh: finite(opts.ksCmh, 0.5)
        });
        tTarget = inv.ok ? inv.timeH : null;
      } else {
        var area = wettedAreaM2(finite(opts.diameterM, 3.48), finite(opts.angleDeg, 360));
        var dTheta = deficitFrac(
          targetThetaPct(
            finite(opts.ccPct, 42),
            finite(opts.pmpPct, 25),
            opts.moistureMode === 'custom' ? 'custom' : 'cc',
            finite(opts.awFraction, 0.6)
          ),
          finite(opts.thetaPct, 31)
        );
        var invM = microTimeForDepth({
          zObjCm: zObj,
          areaM2: area,
          deltaThetaFrac: dTheta,
          qLh: q,
          efficiencyPct: finite(opts.efficiencyPct, 100)
        });
        tTarget = invM.na ? 0 : invM.ok ? invM.timeH : null;
      }

      var simAtTarget =
        tTarget != null
          ? simulate(Object.assign({}, input, { timeH: Math.max(tTarget, 0) }))
          : null;

      var reasons = [];
      var code = 'ok';

      if (tTarget == null || !Number.isFinite(tTarget)) {
        code = 'insufficient';
        reasons.push('No se pudo calcular tiempo al objetivo con los datos actuales.');
      } else {
        if (tMax != null && tTarget > tMax + 1e-6) {
          code = 'fail';
          reasons.push(
            'Tiempo al objetivo (' +
              hoursToHm(tTarget).label +
              ') supera el máximo disponible (' +
              hoursToHm(tMax).label +
              ').'
          );
        }
        if (simAtTarget && simAtTarget.rootExcessCm > 0.5) {
          if (code === 'ok') code = 'partial';
          reasons.push(
            'Al alcanzar el objetivo, el modelo supera la zona radicular (~' +
              (Math.round(simAtTarget.rootExcessCm * 10) / 10) +
              ' cm).'
          );
        }
        if (system === 'drip' && simAtTarget) {
          var cont = continuityIndex(simAtTarget.widthCm, spacing);
          if (wantContinuity && cont.index != null && cont.index < 1) {
            if (code === 'ok') code = 'partial';
            reasons.push(
              'Sin continuidad geométrica (índice ' +
                (Math.round(cont.index * 100) / 100) +
                ').'
            );
          }
          if (isExperimentalDrip(q)) {
            if (code === 'ok') code = 'experimental';
            reasons.push('Caudal fuera del rango típico de calibración empírica.');
          }
        }
        if (system === 'micro' && simAtTarget && simAtTarget.infiltration) {
          if (simAtTarget.infiltration.code === 'over') {
            if (code === 'ok') code = 'partial';
            reasons.push(simAtTarget.infiltration.label);
          } else if (simAtTarget.infiltration.code === 'unavailable') {
            if (code === 'ok') code = 'partial';
            reasons.push('Sin infiltración básica: evaluación incompleta.');
          }
        }
        if (!reasons.length) {
          reasons.push('Cumple los criterios introducidos según el modelo.');
        }
      }

      return {
        qLh: q,
        timeToTargetH: tTarget,
        depthAtTargetCm: simAtTarget ? simAtTarget.depthCm : null,
        widthAtTargetCm: simAtTarget ? simAtTarget.widthCm : null,
        volumeToTargetL: simAtTarget ? simAtTarget.volumeToTargetL : null,
        continuityIndex:
          simAtTarget && simAtTarget.continuity ? simAtTarget.continuity.index : null,
        experimental: system === 'drip' ? isExperimentalDrip(q) : false,
        code: code,
        reasons: reasons
      };
    });

    var summary = {
      ok: 0,
      partial: 0,
      fail: 0,
      experimental: 0,
      insufficient: 0
    };
    rows.forEach(function (r) {
      if (summary[r.code] != null) summary[r.code] += 1;
    });

    return {
      system: system,
      criteria: {
        zObjCm: zObj,
        zRootCm: zRoot,
        tMaxH: tMax,
        requireContinuity: wantContinuity,
        spacingCm: spacing
      },
      rows: rows,
      summary: summary,
      anyOk: summary.ok > 0
    };
  }

  /**
   * Lee requerimiento desde persistencia de Lámina + puente de suelo.
   * No vuelve a sumar déficit si ya viene el volumen integrado.
   */
  function readLaminaRequirement(deps) {
    deps = deps || {};
    var persistLoad = deps.persistLoad;
    var bridgeRead = deps.bridgeRead;
    var lamina = typeof persistLoad === 'function' ? persistLoad('lamina_riego') : null;
    var bridge = typeof bridgeRead === 'function' ? bridgeRead() : null;

    var out = {
      ok: false,
      source: null,
      cropAreaHa: null,
      irrigatedAreaHa: null,
      rootReachPct: null,
      netMm: null,
      netM3Franja: null,
      note: ''
    };

    if (lamina && typeof lamina === 'object') {
      var crop = Number(lamina['irr-crop-area']);
      var irrA = Number(lamina['irr-area']);
      var reach = Number(lamina['irr-root-reach']);
      if (Number.isFinite(crop) && crop > 0) out.cropAreaHa = crop;
      if (Number.isFinite(irrA) && irrA > 0) out.irrigatedAreaHa = irrA;
      if (Number.isFinite(reach) && reach > 0) out.rootReachPct = reach;
      out.source = 'lamina_riego';
    }

    if (bridge && typeof bridge === 'object') {
      if (bridge.lamMmFranja != null && Number.isFinite(Number(bridge.lamMmFranja))) {
        out.netMm = Number(bridge.lamMmFranja);
      }
      if (bridge.lamM3Franja != null && Number.isFinite(Number(bridge.lamM3Franja))) {
        out.netM3Franja = Number(bridge.lamM3Franja);
      } else if (bridge.irrigationRefM3 != null && Number.isFinite(Number(bridge.irrigationRefM3))) {
        out.netM3Franja = Number(bridge.irrigationRefM3);
      }
      if (bridge.depthCm != null && Number.isFinite(Number(bridge.depthCm))) {
        out.depthCm = Number(bridge.depthCm);
      }
      if (bridge.cc != null) out.ccPct = Number(bridge.cc);
      if (bridge.pmp != null) out.pmpPct = Number(bridge.pmp);
      if (bridge.thetaVol != null) out.thetaPct = Number(bridge.thetaVol);
      out.source = out.source ? out.source + '+soil_bridge' : 'soil_bridge';
    }

    out.ok = !!(out.netMm != null || out.netM3Franja != null || out.cropAreaHa != null);
    out.note = out.ok
      ? 'Requerimiento importado. No se vuelve a sumar el déficit si el volumen ya viene del balance/almacén.'
      : 'No hay datos de Lámina de riego ni del puente de suelo en este navegador. Abre esas herramientas, calcula y vuelve a importar.';
    return out;
  }

  /**
   * Simulación completa de un escenario.
   */
  function simulate(input) {
    var system = input.system === 'micro' ? 'micro' : 'drip';
    var cc = finite(input.ccPct, 42);
    var pmp = finite(input.pmpPct, 25);
    var theta = finite(input.thetaPct, 31);
    var zObj = finite(input.zObjCm, 30);
    var zRoot = finite(input.zRootCm, zObj);
    var modeH = input.moistureMode === 'custom' ? 'custom' : 'cc';
    var awFrac = finite(input.awFraction, 0.6);
    var thetaObj = targetThetaPct(cc, pmp, modeH, awFrac);
    var dTheta = deficitFrac(thetaObj, theta);
    var timeH = Math.max(0, finite(input.timeH, 0));
    var eff = clamp(finite(input.efficiencyPct, 100), 0.0001, 100);

    var out = {
      system: system,
      ccPct: cc,
      pmpPct: pmp,
      thetaPct: theta,
      thetaObjPct: thetaObj,
      deltaThetaFrac: dTheta,
      zObjCm: zObj,
      zRootCm: zRoot,
      timeH: timeH,
      netDepthMm: netDepthMm(dTheta, zObj),
      messages: []
    };

    if (system === 'drip') {
      var q = finite(input.qLh, 2);
      var ks = finite(input.ksCmh, 0.5);
      var spacing = finite(input.spacingCm, 30);
      var vol = q * timeH;
      var bulb = dripBulbFromVolume({ volumeL: vol, qLh: q, ksCmh: ks });
      var inv = dripVolumeForDepth({ zObjCm: zObj, qLh: q, ksCmh: ks });
      var cont = continuityIndex(bulb.widthCm, spacing);
      var depth = bulb.depthCm;
      var prog = progressPct(depth, zObj);
      out.qLh = q;
      out.ksCmh = ks;
      out.spacingCm = spacing;
      out.volumeL = vol;
      out.depthCm = depth;
      out.widthCm = bulb.widthCm;
      out.geomVolM3 = bulbGeometricVolumeM3(bulb.widthM, bulb.depthM);
      out.timeToTargetH = inv.ok ? inv.timeH : null;
      out.volumeToTargetL = inv.ok ? inv.volumeL : null;
      out.continuity = cont;
      out.progressPct = prog;
      out.barPct = Math.min(100, prog);
      out.state = advanceState(prog, depth, zRoot);
      out.rootExcessCm = rootExcessCm(depth, zRoot);
      out.experimental = bulb.experimental;
      out.remainingCm = Math.max(0, zObj - depth);
      out.depthLabel = 'Profundidad empírica estimada';
      out.widthLabel = 'Diámetro estimado';
      if (bulb.experimental) {
        out.messages.push('Estimación experimental: requiere validación en campo.');
      }
      out.messages.push(
        'Estimación empírica (Schwartzman–Zur). No es el frente húmedo medido en campo.'
      );
      if (cont.index != null && cont.index > 1) {
        out.messages.push(
          'El diámetro máximo estimado del bulbo supera la separación entre goteros (criterio geométrico preliminar).'
        );
      }
      if (dTheta <= 0) {
        out.messages.push(
          'Sin déficit de reposición (humedad actual ≥ objetivo). El tiempo geométrico al objetivo sigue calculándose aparte.'
        );
      }
    } else {
      var qm = finite(input.qLh, 65);
      var diam = finite(input.diameterM, 3.48);
      var ang = finite(input.angleDeg, 360);
      var area = wettedAreaM2(diam, ang);
      var volM = qm * timeH;
      var intensity = microIntensityMmh(qm, area);
      var intensityNet = intensity * (eff / 100);
      var eq = microEquivalentDepthCm({
        volumeL: volM * (eff / 100),
        areaM2: area,
        deltaThetaFrac: dTheta
      });
      /* Con η=100% en pruebas: V aplicado = q×t; Z = V/(A·Δθ·10) */
      var eqGross = microEquivalentDepthCm({
        volumeL: volM,
        areaM2: area,
        deltaThetaFrac: dTheta
      });
      var depthM =
        eqGross.na || eqGross.depthCm == null ? null : eqGross.depthCm;
      var invM = microTimeForDepth({
        zObjCm: zObj,
        areaM2: area,
        deltaThetaFrac: dTheta,
        qLh: qm,
        efficiencyPct: eff
      });
      var infil = infiltrationStatus(intensity, finite(input.infilMmh, NaN), 0.85);
      var progM = depthM == null ? 0 : progressPct(depthM, zObj);
      out.qLh = qm;
      out.diameterM = diam;
      out.angleDeg = ang;
      out.areaM2 = area;
      out.volumeL = volM;
      out.intensityMmh = intensity;
      out.intensityNetMmh = intensityNet;
      out.depthCm = depthM;
      out.widthCm = diam * 100;
      out.timeToTargetH = invM.na ? 0 : invM.ok ? invM.timeH : null;
      out.volumeToTargetL = invM.na ? 0 : invM.ok ? invM.volumeL : null;
      out.progressPct = progM;
      out.barPct = Math.min(100, progM);
      out.state = depthM == null ? 'na' : advanceState(progM, depthM, zRoot);
      out.rootExcessCm = depthM == null ? 0 : rootExcessCm(depthM, zRoot);
      out.remainingCm = depthM == null ? null : Math.max(0, zObj - depthM);
      out.infiltration = infil;
      out.deficitNa = !!eqGross.na;
      out.depthLabel = 'Profundidad equivalente';
      out.widthLabel = 'Diámetro superficial';
      out.messages.push(
        'Profundidad equivalente de reposición (modelo volumétrico simplificado).'
      );
      out.messages.push(infil.label);
      if (eqGross.na) {
        out.messages.push(
          'Sin déficit volumétrico: la profundidad equivalente por reposición no aplica.'
        );
      }
    }

    if (out.remainingCm != null && out.remainingCm > 0.05 && out.depthCm != null) {
      out.messages.push(
        'Faltan ' +
          (Math.round(out.remainingCm * 10) / 10) +
          ' cm para el objetivo.'
      );
    }
    if (out.rootExcessCm > 0.05) {
      out.messages.push(
        'Posible humedecimiento por debajo de la zona radicular (~' +
          (Math.round(out.rootExcessCm * 10) / 10) +
          ' cm).'
      );
    }

    return out;
  }

  w.NpWettingSimCore = {
    pctToFrac: pctToFrac,
    litersToM3: litersToM3,
    m3ToLiters: m3ToLiters,
    lhToM3s: lhToM3s,
    cmhToMs: cmhToMs,
    mToCm: mToCm,
    cmToM: cmToM,
    hoursToHm: hoursToHm,
    availableWaterPct: availableWaterPct,
    targetThetaPct: targetThetaPct,
    deficitFrac: deficitFrac,
    netDepthMm: netDepthMm,
    dripBulbFromVolume: dripBulbFromVolume,
    dripBulbFromTime: dripBulbFromTime,
    dripVolumeForDepth: dripVolumeForDepth,
    isExperimentalDrip: isExperimentalDrip,
    bulbGeometricVolumeM3: bulbGeometricVolumeM3,
    continuityIndex: continuityIndex,
    wettedAreaM2: wettedAreaM2,
    microIntensityMmh: microIntensityMmh,
    microEquivalentDepthCm: microEquivalentDepthCm,
    microTimeForDepth: microTimeForDepth,
    infiltrationStatus: infiltrationStatus,
    progressPct: progressPct,
    rootExcessCm: rootExcessCm,
    advanceState: advanceState,
    simulate: simulate,
    suggestKsCmh: suggestKsCmh,
    ksBandForTexture: ksBandForTexture,
    allDripPresetQs: allDripPresetQs,
    evaluateCompatibleFlows: evaluateCompatibleFlows,
    readLaminaRequirement: readLaminaRequirement,
    DRIP_PRESETS: DRIP_PRESETS,
    MICRO_PRESETS: MICRO_PRESETS,
    KS_BY_TEXTURE_CMH: KS_BY_TEXTURE_CMH,
    KS_BAND_BY_TEXTURE_CMH: KS_BAND_BY_TEXTURE_CMH
  };
})(typeof window !== 'undefined' ? window : globalThis);
