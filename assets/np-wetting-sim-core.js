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

  /** V desde Z objetivo (m); despeje de Z = 2.54 V^0.63 (Ks/Q)^0.45 — solo geometría SZ */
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

  /**
   * Tiempo/volumen de reposición en goteo: la humedad SÍ entra aquí.
   * 1) Forma del bulbo a Zobjetivo con Schwartzman–Zur (W geométrico).
   * 2) Volumen de suelo del semielipsoide × Δθ = agua neta a reponer.
   * 3) Vbruto = Vneto / η → t = Vbruto / Q.
   * W y Z dibujados con el V aplicado siguen siendo solo SZ (no dependen de θ).
   */
  function dripRefillForDepth(opts) {
    var zObjCm = finite(opts.zObjCm, 0);
    var qLh = finite(opts.qLh, 0);
    var ksCmh = finite(opts.ksCmh, 0);
    var dTheta = finite(opts.deltaThetaFrac, NaN);
    var eff = clamp(finite(opts.efficiencyPct, 100), 0.0001, 100) / 100;
    var geom = dripVolumeForDepth({ zObjCm: zObjCm, qLh: qLh, ksCmh: ksCmh });
    if (!geom.ok) {
      return {
        volumeL: 0,
        volumeNetL: 0,
        timeH: 0,
        timeGeomH: null,
        volumeGeomL: null,
        ok: false,
        na: false
      };
    }
    if (!(dTheta > 0)) {
      return {
        volumeL: 0,
        volumeNetL: 0,
        timeH: 0,
        timeGeomH: geom.timeH,
        volumeGeomL: geom.volumeL,
        widthCm: null,
        soilM3: null,
        ok: true,
        na: true
      };
    }
    var bulbAtZ = dripBulbFromVolume({
      volumeL: geom.volumeL,
      qLh: qLh,
      ksCmh: ksCmh
    });
    var soilM3 = bulbGeometricVolumeM3(bulbAtZ.widthM, cmToM(zObjCm));
    var waterNetM3 = soilM3 * dTheta;
    var volumeNetL = m3ToLiters(waterNetM3);
    var volumeGrossL = volumeNetL / eff;
    var timeH = qLh > 0 ? volumeGrossL / qLh : 0;
    return {
      volumeL: volumeGrossL,
      volumeNetL: volumeNetL,
      timeH: timeH,
      timeGeomH: geom.timeH,
      volumeGeomL: geom.volumeL,
      widthCm: bulbAtZ.widthCm,
      soilM3: soilM3,
      ok: Number.isFinite(timeH) && timeH >= 0,
      na: false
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
    if (s <= 0) return { index: null, overlapCm: 0, gapCm: 0, status: null };
    var idx = w / s;
    var overlapCm = Math.max(0, w - s);
    var gapCm = Math.max(0, s - w);
    var status = 'contact';
    if (overlapCm > 0) status = 'overlap';
    else if (gapCm > 0) status = 'gap';
    return {
      index: idx,
      overlapCm: overlapCm,
      gapCm: gapCm,
      status: status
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
    if (basicInfilMmh === '' || basicInfilMmh == null || !Number.isFinite(B)) {
      return {
        code: 'missing',
        label: 'Infiltración básica sin dato: evaluación incompleta.'
      };
    }
    if (B <= 0) {
      return {
        code: 'unavailable',
        label: 'Infiltración básica no usable (≤ 0). Evaluación incompleta.'
      };
    }
    if (I > B) {
      return {
        code: 'over',
        label:
          'Intensidad bruta media superior a la infiltración básica. Posible acumulación o escurrimiento; la reposición calculada queda condicionada a ese supuesto.'
      };
    }
    if (I >= B * margin) {
      return { code: 'near', label: 'Cercano al límite de infiltración (criterio orientativo).' };
    }
    return { code: 'ok', label: 'Infiltración compatible en promedio (intensidad bruta ≤ básica).' };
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
      /* Misma fuente que KPIs: simulate() (respeta humedad vacía / CC≤PMP). */
      var probe = simulate(Object.assign({}, input, { timeH: 0 }));
      var tTarget = null;
      var reasons = [];
      var code = 'ok';

      if (system === 'micro' && (probe.balanceBlocked || probe.notCalculable)) {
        code = 'insufficient';
        reasons.push(
          'Reposición no calculable (CC, PMP o humedad faltante/inválida). No se clasifica ningún caudal como Cumple.'
        );
        return {
          qLh: q,
          timeToTargetH: null,
          depthAtTargetCm: null,
          widthAtTargetCm: null,
          volumeToTargetL: null,
          continuityIndex: null,
          experimental: false,
          code: code,
          reasons: reasons
        };
      }

      if (system === 'drip' && (probe.balanceBlocked || probe.notCalculable)) {
        code = 'insufficient';
        reasons.push(
          'Reposición no calculable (CC, PMP o humedad faltante/inválida). No se clasifica ningún caudal como Cumple.'
        );
        return {
          qLh: q,
          timeToTargetH: null,
          depthAtTargetCm: null,
          widthAtTargetCm: null,
          volumeToTargetL: null,
          continuityIndex: null,
          experimental: system === 'drip' ? isExperimentalDrip(q) : false,
          code: code,
          reasons: reasons
        };
      }

      if (system === 'drip') {
        if (probe.noDeficit) {
          tTarget = 0;
        } else {
          tTarget =
            probe.timeToTargetH != null && Number.isFinite(probe.timeToTargetH)
              ? probe.timeToTargetH
              : null;
          var refillRow = dripRefillForDepth({
            zObjCm: zObj,
            qLh: q,
            ksCmh: finite(opts.ksCmh, 0.5),
            deltaThetaFrac: finite(probe.deltaThetaFrac, 0),
            efficiencyPct: finite(opts.efficiencyPct, 100)
          });
          if (refillRow.ok && !refillRow.na) tTarget = refillRow.timeH;
          else if (refillRow.na) tTarget = 0;
        }
      } else if (probe.noDeficit) {
        tTarget = 0;
      } else {
        tTarget =
          probe.timeToTargetH != null && Number.isFinite(probe.timeToTargetH)
            ? probe.timeToTargetH
            : null;
        /* Recalcular con este caudal (probe usó q del map vía input) */
        var invM = microTimeForDepth({
          zObjCm: zObj,
          areaM2: finite(probe.areaM2, wettedAreaM2(finite(opts.diameterM, 3.48), finite(opts.angleDeg, 360))),
          deltaThetaFrac: finite(probe.deltaThetaFrac, 0),
          qLh: q,
          efficiencyPct: finite(opts.efficiencyPct, 100)
        });
        if (!invM.na && invM.ok) tTarget = invM.timeH;
        else if (invM.na) tTarget = 0;
        else tTarget = null;
      }

      var simAtTarget =
        tTarget != null
          ? simulate(Object.assign({}, input, { timeH: Math.max(tTarget, 0) }))
          : null;

      if (tTarget == null || !Number.isFinite(tTarget)) {
        code = 'insufficient';
        reasons.push('No se pudo calcular tiempo al objetivo con los datos actuales.');
      } else if (
        tTarget === 0 &&
        (probe.noDeficit || (simAtTarget && simAtTarget.noDeficit))
      ) {
        code = 'insufficient';
        reasons.push(
          'Sin déficit de reposición: no aplica evaluar caudales para un objetivo de humedecimiento.'
        );
        tTarget = 0;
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
            code = 'fail';
            reasons.push(
              'Sin continuidad geométrica (índice ' +
                cont.index.toFixed(4).replace(/\.?0+$/, '') +
                '; ' +
                (cont.status === 'gap' ? 'brecha' : cont.status === 'overlap' ? 'traslape' : 'contacto') +
                '). Al exigir continuidad, este caudal no cumple.'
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
          } else if (
            simAtTarget.infiltration.code === 'unavailable' ||
            simAtTarget.infiltration.code === 'missing'
          ) {
            if (code === 'ok') code = 'partial';
            reasons.push(simAtTarget.infiltration.label);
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
   * Microaspersión: un solo balance neto (Vneto = Vbruto×η) para Zeq, avance,
   * comparador, optimizador e inversa «Simular tiempo objetivo».
   */
  function simulate(input) {
    var system = input.system === 'micro' ? 'micro' : 'drip';
    var validation = [];
    var ccRaw = input.ccPct;
    var pmpRaw = input.pmpPct;
    var thetaRaw = input.thetaPct;
    var effRaw = input.efficiencyPct;
    /* Number(null)===0: no usar finite() sobre null/vacío o el balance cree Δθ con 0 %. */
    var ccMissing = ccRaw === '' || ccRaw == null || !Number.isFinite(Number(ccRaw));
    var pmpMissing = pmpRaw === '' || pmpRaw == null || !Number.isFinite(Number(pmpRaw));
    var thetaMissing =
      thetaRaw === '' || thetaRaw == null || !Number.isFinite(Number(thetaRaw));
    var cc = ccMissing ? null : Number(ccRaw);
    var pmp = pmpMissing ? null : Number(pmpRaw);
    var theta = thetaMissing ? null : Number(thetaRaw);
    var zObj = finite(input.zObjCm, 30);
    var zRoot = finite(input.zRootCm, zObj);
    var modeH = input.moistureMode === 'custom' ? 'custom' : 'cc';
    var awFrac = finite(input.awFraction, 0.6);
    var effNum = Number(effRaw);
    var effMissing = effRaw === '' || effRaw == null || !Number.isFinite(effNum);
    var effInvalid = !effMissing && (effNum <= 0 || effNum > 100);
    var eff = clamp(effMissing ? 100 : effNum, 0.0001, 100);

    if (ccMissing) validation.push({ code: 'missing', field: 'cc', msg: 'CC sin dato.' });
    if (pmpMissing) validation.push({ code: 'missing', field: 'pmp', msg: 'PMP sin dato.' });
    if (thetaMissing) {
      validation.push({
        code: 'missing',
        field: 'theta',
        msg: 'Humedad actual sin dato: no se calcula la reposición.'
      });
    }
    var ccPmpInvalid = !ccMissing && !pmpMissing && !(cc > pmp);
    if (ccPmpInvalid) {
      validation.push({
        code: 'invalid',
        field: 'cc_pmp',
        msg: 'Dato inválido: CC debe ser mayor que PMP.'
      });
    }
    if (effMissing) {
      validation.push({
        code: 'missing',
        field: 'efficiency',
        msg: 'Eficiencia sin dato; se usa 100 % de referencia.'
      });
    } else if (effInvalid) {
      validation.push({
        code: 'invalid',
        field: 'efficiency',
        msg: 'Eficiencia fuera de rango (1–100 %).'
      });
    }

    /* Balance de reposición solo con CC, PMP y humedad válidos */
    var balanceBlocked = ccMissing || pmpMissing || thetaMissing || ccPmpInvalid;
    var thetaObj = balanceBlocked ? null : targetThetaPct(cc, pmp, modeH, awFrac);
    var dTheta = balanceBlocked ? null : deficitFrac(thetaObj, theta);
    var noDeficit = !balanceBlocked && dTheta != null && dTheta <= 0;
    var timeH = Math.max(0, finite(input.timeH, 0));

    var out = {
      system: system,
      ccPct: cc,
      pmpPct: pmp,
      thetaPct: theta,
      thetaObjPct: thetaObj,
      deltaThetaFrac: dTheta == null ? 0 : dTheta,
      zObjCm: zObj,
      zRootCm: zRoot,
      timeH: timeH,
      efficiencyPct: eff,
      netDepthMm: noDeficit || balanceBlocked ? null : netDepthMm(dTheta, zObj),
      validation: validation,
      balanceBlocked: balanceBlocked,
      noDeficit: noDeficit,
      calculable: !balanceBlocked,
      messages: []
    };

    validation.forEach(function (v) {
      out.messages.push(v.msg);
    });
    if (balanceBlocked) {
      out.messages.push(
        'Reposición no calculable con los datos actuales (corrija o complete CC, PMP y humedad).'
      );
    }

    if (system === 'drip') {
      var q = finite(input.qLh, 2);
      var ks = finite(input.ksCmh, 0.5);
      var spacing = finite(input.spacingCm, 30);
      if (!(q > 0)) {
        out.messages.push('Caudal de goteo debe ser positivo.');
      }
      if (!(ks > 0)) {
        out.messages.push('Ks inválida o faltante para el modelo geométrico de goteo.');
      }
      if (!(spacing > 0)) {
        out.messages.push('Separación entre goteros inválida.');
      }
      var vol = q * timeH;
      var bulb = dripBulbFromVolume({ volumeL: vol, qLh: q, ksCmh: ks });
      var invGeom = dripVolumeForDepth({ zObjCm: zObj, qLh: q, ksCmh: ks });
      var refill = dripRefillForDepth({
        zObjCm: zObj,
        qLh: q,
        ksCmh: ks,
        deltaThetaFrac: balanceBlocked ? NaN : dTheta,
        efficiencyPct: eff
      });
      var cont = continuityIndex(bulb.widthCm, spacing);
      var depth = bulb.depthCm;
      /* Avance: con balance válido usa reposición (V neto / V objetivo); si no, solo geometría Z */
      var prog;
      var remainingCm;
      if (!balanceBlocked && !noDeficit && refill.ok && !refill.na && refill.volumeNetL > 0) {
        var volNetApplied = vol * (eff / 100);
        prog = (volNetApplied / refill.volumeNetL) * 100;
        remainingCm = Math.max(0, zObj * (1 - Math.min(1, volNetApplied / refill.volumeNetL)));
      } else {
        prog = progressPct(depth, zObj);
        remainingCm = Math.max(0, zObj - depth);
      }
      out.qLh = q;
      out.ksCmh = ks;
      out.spacingCm = spacing;
      out.volumeL = vol;
      out.volumeGrossL = vol;
      out.volumeNetL = vol * (eff / 100);
      out.depthCm = depth;
      out.widthCm = bulb.widthCm;
      out.aspectWZ = depth > 0 ? bulb.widthCm / depth : null;
      out.geomVolM3 = bulbGeometricVolumeM3(bulb.widthM, bulb.depthM);
      out.timeToTargetGeomH = invGeom.ok ? invGeom.timeH : null;
      out.volumeToTargetGeomL = invGeom.ok ? invGeom.volumeL : null;
      if (balanceBlocked) {
        out.timeToTargetH = null;
        out.volumeToTargetL = null;
        out.notCalculable = true;
      } else if (noDeficit) {
        out.timeToTargetH = 0;
        out.volumeToTargetL = 0;
        out.notCalculable = false;
      } else if (refill.ok && !refill.na) {
        out.timeToTargetH = refill.timeH;
        out.volumeToTargetL = refill.volumeL;
        out.volumeToTargetNetL = refill.volumeNetL;
        out.notCalculable = false;
      } else {
        out.timeToTargetH = invGeom.ok ? invGeom.timeH : null;
        out.volumeToTargetL = invGeom.ok ? invGeom.volumeL : null;
        out.notCalculable = false;
      }
      out.continuity = cont;
      out.progressPct = prog;
      out.barPct = Math.min(100, prog);
      out.state = advanceState(prog, depth, zRoot);
      out.rootExcessCm = rootExcessCm(depth, zRoot);
      out.experimental = bulb.experimental;
      out.remainingCm = remainingCm;
      out.depthLabel = 'Profundidad empírica estimada';
      out.widthLabel = 'Diámetro estimado';
      out.modelVarsNote =
        'Goteo: W y Z con Schwartzman–Zur (V=Q×t, Q, Ks). El tiempo al objetivo usa además Δθ (CC/PMP/humedad) sobre el volumen de suelo del bulbo a Zobjetivo.';
      if (bulb.experimental) {
        out.messages.push('Estimación experimental: requiere validación en campo.');
      }
      out.messages.push(
        'Estimación empírica (Schwartzman–Zur). No es el frente húmedo medido en campo.'
      );
      out.messages.push(out.modelVarsNote);
      if (!balanceBlocked && !noDeficit && refill.ok && !refill.na) {
        out.messages.push(
          'Tiempo de reposición con humedad inicial: Δθ ≈ ' +
            (Math.round(dTheta * 10000) / 100) +
            ' p.p. · t geométrico solo SZ ≈ ' +
            (refill.timeGeomH != null ? hoursToHm(refill.timeGeomH).label : '—') +
            '.'
        );
      }
      if (cont.index != null) {
        if (cont.status === 'overlap') {
          out.messages.push(
            'Traslape máximo estimado en el perfil ≈ ' +
              (Math.round(cont.overlapCm * 100) / 100) +
              ' cm (índice W/S ≈ ' +
              (Math.round(cont.index * 100) / 100) +
              '). Criterio geométrico preliminar; no confirma continuidad a una profundidad radicular específica.'
          );
        } else if (cont.status === 'gap') {
          out.messages.push(
            'Brecha máxima estimada ≈ ' +
              (Math.round(cont.gapCm * 100) / 100) +
              ' cm (índice W/S ≈ ' +
              (Math.round(cont.index * 100) / 100) +
              ').'
          );
        } else {
          out.messages.push('Contacto geométrico estimado (W ≈ S) en el diámetro máximo del perfil.');
        }
      }
      if (noDeficit) {
        out.messages.push(
          'Sin déficit de reposición (humedad actual ≥ objetivo). Tiempo de reposición = 0; el bulbo geométrico (SZ) sigue dependiendo solo de V, Q y Ks.'
        );
      }
      if (balanceBlocked) {
        out.messages.push(
          'Tiempo de reposición no calculable hasta corregir CC, PMP y humedad. W/Z geométricos sí se estiman con el volumen aplicado.'
        );
      }
    } else {
      var qm = finite(input.qLh, 65);
      var diam = finite(input.diameterM, 3.48);
      var ang = finite(input.angleDeg, 360);
      if (!(qm > 0)) out.messages.push('Caudal de microaspersión debe ser positivo.');
      if (!(diam > 0)) out.messages.push('Diámetro mojado debe ser positivo.');
      var area = wettedAreaM2(diam, ang);
      var volGross = qm * timeH;
      var volNet = volGross * (eff / 100);
      var intensity = microIntensityMmh(qm, area);
      var intensityNet = intensity * (eff / 100);
      var laminaNetMm = area > 0 ? volNet / area : 0;
      var laminaGrossMm = area > 0 ? volGross / area : 0;
      var infilIn = input.infilMmh;
      var infil = infiltrationStatus(intensity, infilIn, 0.85);
      out.qLh = qm;
      out.diameterM = diam;
      out.angleDeg = ang;
      out.areaM2 = area;
      out.volumeL = volGross;
      out.volumeGrossL = volGross;
      out.volumeNetL = volNet;
      out.laminaNetMm = laminaNetMm;
      out.laminaGrossMm = laminaGrossMm;
      out.intensityMmh = intensity;
      out.intensityNetMmh = intensityNet;
      out.widthCm = diam * 100;
      out.infiltration = infil;
      out.depthLabel = 'Profundidad equivalente (neto)';
      out.widthLabel = 'Diámetro superficial (ficha)';
      out.modelVarsNote =
        'Microaspersión (balance): Q, t, Ø, ángulo, η y Δθ (CC/PMP o % AU y humedad). Ks no entra en Zeq; infiltración solo compara intensidad bruta.';

      if (balanceBlocked) {
        out.depthCm = null;
        out.timeToTargetH = null;
        out.volumeToTargetL = null;
        out.progressPct = 0;
        out.barPct = 0;
        out.state = 'invalid';
        out.rootExcessCm = 0;
        out.remainingCm = null;
        out.deficitNa = false;
        out.notCalculable = true;
        out.messages.push(out.modelVarsNote);
        out.messages.push(infil.label);
        out.messages.push(
          'Profundidad equivalente y tiempo objetivo: no calculables hasta corregir los datos.'
        );
      } else if (noDeficit) {
        out.depthCm = null;
        out.timeToTargetH = 0;
        out.volumeToTargetL = 0;
        out.progressPct = 0;
        out.barPct = 0;
        out.state = 'na';
        out.rootExcessCm = 0;
        out.remainingCm = null;
        out.deficitNa = true;
        out.notCalculable = false;
        out.messages.push(
          'Profundidad equivalente de reposición con agua neta (Vbruto×η). Modelo volumétrico simplificado.'
        );
        out.messages.push(out.modelVarsNote);
        out.messages.push(infil.label);
        out.messages.push(
          'Sin déficit volumétrico: no hay reposición requerida (tiempo objetivo 0; profundidad equivalente no aplicable).'
        );
      } else {
        /* Balance único: Zeq y tObj usan V neto (η). */
        var eq = microEquivalentDepthCm({
          volumeL: volNet,
          areaM2: area,
          deltaThetaFrac: dTheta
        });
        var depthM = eq.na || eq.depthCm == null ? null : eq.depthCm;
        var invM = microTimeForDepth({
          zObjCm: zObj,
          areaM2: area,
          deltaThetaFrac: dTheta,
          qLh: qm,
          efficiencyPct: eff
        });
        var progM = depthM == null ? 0 : progressPct(depthM, zObj);
        out.depthCm = depthM;
        out.timeToTargetH = invM.ok ? invM.timeH : null;
        out.volumeToTargetL = invM.ok ? invM.volumeL : null;
        out.progressPct = progM;
        out.barPct = Math.min(100, progM);
        out.state = depthM == null ? 'na' : advanceState(progM, depthM, zRoot);
        out.rootExcessCm = depthM == null ? 0 : rootExcessCm(depthM, zRoot);
        out.remainingCm = depthM == null ? null : Math.max(0, zObj - depthM);
        out.deficitNa = !!eq.na;
        out.notCalculable = false;
        out.messages.push(
          'Profundidad equivalente de reposición con agua neta (Vbruto×η). Modelo volumétrico simplificado.'
        );
        out.messages.push(out.modelVarsNote);
        out.messages.push(infil.label);
        if (dTheta > 0 && dTheta < 0.005) {
          out.messages.push(
            'Déficit muy pequeño (Δθ ≈ ' +
              (Math.round(dTheta * 10000) / 100) +
              ' p.p.): el resultado es muy sensible. Lámina neta ≈ ' +
              (Math.round(laminaNetMm * 100) / 100) +
              ' mm. El valor matemático se conserva aunque el perfil visual se recorte a la escala.'
          );
        }
        if (infil.code === 'over') {
          out.messages.push(
            'Reposición condicionada: no se descuenta una segunda pérdida por infiltración; solo se avisa el riesgo de escurrimiento.'
          );
        }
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
        'Exceso equivalente de reposición bajo la zona radicular (~' +
          (Math.round(out.rootExcessCm * 10) / 10) +
          ' cm) para el déficit supuesto. No es un frente húmedo medido.'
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
    dripRefillForDepth: dripRefillForDepth,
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
