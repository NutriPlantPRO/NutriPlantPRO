/**
 * Radar Edáfico — pestaña Dashboard (SoilGrids / ISRIC).
 * Depende de: getNutriPlantApiBase, getSupabaseClient, projectStorage / currentProject.
 */
(function () {
  'use strict';

  var DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];
  var ATTR_ES =
    'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.';
  var ATTR_EN =
    'Predictive soil characterization based on SoilGrids – ISRIC, CC BY 4.0. Processed by NutriPlant PRO. Indicative results; does not replace a laboratory soil analysis.';

  function prefs() {
    var p = window.NpPrefs && typeof window.NpPrefs.get === 'function' ? window.NpPrefs.get() : null;
    var lang =
      (window.NpI18n && typeof window.NpI18n.getLanguage === 'function' && window.NpI18n.getLanguage()) ||
      (p && p.language) ||
      'es';
    return {
      language: lang === 'en' ? 'en' : 'es',
      unit_system: p && p.unit_system === 'us_customary' ? 'us_customary' : 'metric',
      locale: (p && p.locale) || (lang === 'en' ? 'en-US' : 'es-MX')
    };
  }

  function isEn() {
    return prefs().language === 'en';
  }

  function isUs() {
    return prefs().unit_system === 'us_customary';
  }

  function t(key, fallback, params) {
    try {
      if (window.NpI18n && typeof window.NpI18n.t === 'function') {
        var out = window.NpI18n.t(key, params);
        if (out && out !== key) return out;
      }
    } catch (e) {}
    var s = fallback != null ? String(fallback) : key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(params[k]));
      });
    }
    return s;
  }

  function convertQty(value, fromUnit, toUnit) {
    if (!Number.isFinite(Number(value))) return null;
    if (fromUnit === toUnit) return Number(value);
    try {
      if (window.NpUnits && typeof window.NpUnits.convert === 'function') {
        return window.NpUnits.convert(Number(value), fromUnit, toUnit);
      }
    } catch (e) {}
    return Number(value);
  }

  /** Formatea magnitud canónica agronómica según preferencia de unidades. */
  function q(value, kind, digits) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    var d = digits != null ? digits : 1;
    var us = isUs();
    var map = {
      water_depth: { from: 'mm', to: us ? 'in' : 'mm' },
      depth: { from: 'cm', to: us ? 'in' : 'cm' },
      area: { from: 'ha', to: us ? 'acre' : 'ha' },
      volume: { from: 'm3', to: us ? 'US gal' : 'm3' },
      volume_area: { from: 'm3/ha', to: us ? 'US gal/acre' : 'm3/ha' }
    };
    var m = map[kind];
    if (!m) return fmt(value, d);
    var v = convertQty(value, m.from, m.to);
    if (v == null) return '—';
    var sym =
      window.NpUnits && window.NpUnits.units && window.NpUnits.units[m.to]
        ? window.NpUnits.units[m.to].symbol
        : m.to;
    return fmt(v, d) + ' ' + sym;
  }

  function depthLabel(key) {
    var m = String(key || '').match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)cm$/i);
    if (!m) return key || '—';
    if (!isUs()) return key;
    var a = convertQty(Number(m[1]), 'cm', 'in');
    var b = convertQty(Number(m[2]), 'cm', 'in');
    return fmt(a, 1) + '–' + fmt(b, 1) + ' in';
  }

  function unitLabel(kind) {
    if (kind === 'depth') return isUs() ? 'in' : 'cm';
    if (kind === 'area') return isUs() ? 'acre' : 'ha';
    if (kind === 'water_depth') return isUs() ? 'in' : 'mm';
    return '';
  }

  function attribution() {
    return isEn() ? ATTR_EN : ATTR_ES;
  }

  function apiUrl(path) {
    var base = typeof window.getNutriPlantApiBase === 'function' ? window.getNutriPlantApiBase() : '';
    return (base || '').replace(/\/$/, '') + path;
  }

  async function getToken() {
    if (typeof window.np_getRadarAccessToken === 'function') {
      return window.np_getRadarAccessToken();
    }
    if (typeof window.getSupabaseClient !== 'function') return null;
    var client = window.getSupabaseClient();
    if (!client) return null;
    var sess = await client.auth.getSession();
    return (sess && sess.data && sess.data.session && sess.data.session.access_token) || null;
  }

  function currentProjectId() {
    try {
      if (typeof currentProject !== 'undefined' && currentProject && currentProject.id) return String(currentProject.id);
    } catch (e) {}
    try {
      if (window.projectManager && window.projectManager.currentProject && window.projectManager.currentProject.id) {
        return String(window.projectManager.currentProject.id);
      }
    } catch (e2) {}
    return null;
  }

  function fmt(n, digits) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    var d = digits != null ? digits : 2;
    return Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: 0 });
  }

  function createRadarEdaficoHTML() {
    return (
      '' +
      '<div class="radar-edafico-panel" style="padding:4px 2px;">' +
      '<div style="background:linear-gradient(135deg,#faf6f1,#f5efe6);border:1px solid #d6c7b0;border-radius:12px;padding:14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">' +
      '<div style="font-weight:700;color:#5c4030;font-size:15px;" data-i18n="radar.edafico_title">' +
      t('radar.edafico_title', '🟫 Radar Edáfico — suelo estimado del predio') +
      '</div>' +
      '</div>' +
      '<div style="font-size:12px;color:#334155;line-height:1.5;margin-bottom:10px;">' +
      t(
        'radar.edafico_intro',
        'Caracterización digital del suelo con SoilGrids (ISRIC) sobre el mismo polígono del Radar del cultivo. Resolución ~250 m.'
      ) +
      '</div>' +
      '<div style="display:grid;grid-template-columns:auto auto;gap:4px 8px;align-items:center;justify-content:start;margin-bottom:10px;">' +
      '<div aria-hidden="true"></div>' +
      '<div style="font-size:12px;color:#5c4030;font-weight:700;line-height:1.2;">' +
      t('radar.edafico_depth', 'Profundidad') +
      '</div>' +
      '<button type="button" id="edaficoBtnGenerate" class="btn btn-primary" style="font-size:13px;">' +
      t('radar.edafico_btn_generate', '🟫 Consultar / actualizar suelo') +
      '</button>' +
      '<select id="edaficoDepthSelect" aria-label="' +
      t('radar.edafico_depth', 'Profundidad') +
      '" style="border:1px solid #d6c7b0;border-radius:8px;padding:6px 8px;font-size:13px;font-weight:600;color:#5c4030;background:#fff;align-self:center;height:fit-content;">' +
      DEPTHS.map(function (d) {
        return '<option value="' + d + '">' + depthLabel(d) + '</option>';
      }).join('') +
      '</select>' +
      '</div>' +
      '<div id="edaficoStatusHint" style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:8px;"></div>' +
      '<div id="edaficoLiveBanner" hidden style="display:none;margin:0 0 10px;padding:8px 10px;border-radius:8px;border:1px solid #f0d9a8;background:#fffbeb;color:#92400e;font-size:12px;line-height:1.45;font-weight:600;"></div>' +
      '<div id="edaficoAttrNote" style="font-size:11px;color:#5c4030;line-height:1.45;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.75);border:1px dashed #c4a882;">' +
      attribution() +
      '</div>' +
      '</div>' +
      '<div id="edaficoMeta" style="margin-top:12px;font-size:12px;color:#475569;"></div>' +
      '<div id="edaficoResultsRow" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:12px;align-items:stretch;">' +
      '<div id="edaficoCards" style="flex:1 1 280px;min-width:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;align-content:start;"></div>' +
      '<div id="edaficoSampling" style="flex:0 1 260px;width:min(260px,100%);margin:0;"></div>' +
      '</div>' +
      '<div id="edaficoTexture" style="margin-top:14px;"></div>' +
      '<div id="edaficoWater" style="margin-top:14px;"></div>' +
      '<div id="edaficoRootZone" style="margin-top:14px;" data-edafico-future="clima,balance,lamina,nmin,lab"></div>' +
      '<div id="edaficoProfile" style="margin-top:14px;"></div>' +
      '<div id="edaficoNotes" style="margin-top:14px;"></div>' +
      '</div>'
    );
  }

  function viz() {
    return window.NpEdaficoViz || null;
  }

  function selectedDepth() {
    var sel = document.getElementById('edaficoDepthSelect');
    return (sel && sel.value) || '0-5cm';
  }

  function setHint(msg, isError) {
    var el = document.getElementById('edaficoStatusHint');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#b91c1c' : '#475569';
  }

  /** Leyenda visible mientras el perfil completo aún no llega (agua / cuantiles / 0–200 cm). */
  function setLiveBanner(visible, text) {
    var el = document.getElementById('edaficoLiveBanner');
    if (!el) return;
    if (!visible) {
      el.hidden = true;
      el.style.display = 'none';
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.style.display = 'block';
    el.textContent =
      text ||
      t(
        'radar.edafico_live_banner',
        'Actualizando perfil completo (más profundidades, rangos Q05–Q95 e hídricas)… esto se completa solo.'
      );
  }

  function cardHtml(title, value, unit, sub) {
    return (
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:10px;padding:10px 12px;">' +
      '<div style="font-size:11px;color:#78716c;font-weight:600;margin-bottom:4px;">' +
      title +
      '</div>' +
      '<div style="font-size:20px;font-weight:700;color:#44403c;line-height:1.1;">' +
      value +
      (unit
        ? ' <span style="font-size:12px;font-weight:600;color:#78716c;">' + unit + '</span>'
        : '') +
      '</div>' +
      (sub ? '<div style="font-size:10px;color:#a8a29e;margin-top:4px;">' + sub + '</div>' : '') +
      '</div>'
    );
  }

  function qRange(prop) {
    if (!prop) return '';
    if (prop.q05 != null && prop.q95 != null) {
      return 'Q05–Q95: ' + fmt(prop.q05) + ' – ' + fmt(prop.q95);
    }
    return '';
  }

  function renderCards(cache, depth) {
    var wrap = document.getElementById('edaficoCards');
    if (!wrap) return;
    var block = cache && cache.by_depth && cache.by_depth[depth];
    if (!block || !block.properties) {
      wrap.innerHTML =
        '<div style="grid-column:1/-1;color:#78716c;font-size:13px;">' +
        t('radar.edafico_empty', 'Aún no hay datos. Pulsa «Consultar / actualizar suelo».') +
        '</div>';
      return;
    }
    var p = block.properties;
    var V = viz();
    var order = ['phh2o', 'cec', 'soc', 'om', 'nitrogen', 'cn', 'bdod', 'cfvo', 'sand', 'silt', 'clay'];
    var html = '';
    order.forEach(function (key) {
      if (key === 'om') {
        var om = V && V.omFromSoc(p.soc && p.soc.q50);
        if (om == null) return;
        html += cardHtml(
          t('radar.edafico_om', 'Materia orgánica est.'),
          fmt(om),
          '%',
          t(
            'radar.edafico_om_legend',
            'Derivado NutriPlant (SOC × 1.724). Rango estimado; en frutales puede cambiar con el tiempo.'
          )
        );
        return;
      }
      if (key === 'cn') {
        var cn = V && V.cnRatio(p.soc && p.soc.q50, p.nitrogen && p.nitrogen.q50);
        if (cn == null) return;
        html += cardHtml(
          t('radar.edafico_cn', 'Relación C/N'),
          fmt(cn, 1),
          '',
          t('radar.edafico_cn_legend', 'Derivado NutriPlant: SOC / N total (estimados).')
        );
        return;
      }
      var prop = p[key];
      if (!prop) return;
      html += cardHtml(prop.label || key, fmt(prop.q50), prop.unit || '', qRange(prop));
    });
    wrap.innerHTML = html || '<div style="color:#78716c;">Sin propiedades para esta profundidad.</div>';
  }

  function bar(pct, color) {
    var w = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    return '<span style="display:block;width:' + w + '%;background:' + color + ';height:100%;"></span>';
  }

  function renderTexture(cache, depth) {
    var wrap = document.getElementById('edaficoTexture');
    if (!wrap) return;
    var der = cache && cache.by_depth && cache.by_depth[depth] && cache.by_depth[depth].derived;
    var tex = der && der.texture;
    var props = cache && cache.by_depth && cache.by_depth[depth] && cache.by_depth[depth].properties;
    if (!tex && !(props && props.sand)) {
      wrap.innerHTML = '';
      return;
    }
    var sand = tex && tex.sand != null ? tex.sand : props.sand && props.sand.q50;
    var silt = tex && tex.silt != null ? tex.silt : props.silt && props.silt.q50;
    var clay = tex && tex.clay != null ? tex.clay : props.clay && props.clay.q50;
    var V = viz();
    var classUsda =
      (tex && tex.class_usda) || (V && V.classifyUSDA(sand, silt, clay)) || '—';
    var normNote = tex && tex.fractions_normalized
      ? ' <span style="color:#a16207;">(fracciones normalizadas a 100% para el triángulo)</span>'
      : '';
    var triangle =
      V && Number.isFinite(sand) && Number.isFinite(silt) && Number.isFinite(clay)
        ? V.renderUsdaTriangleSvg(sand, silt, clay, { depth: depthLabel(depth), en: isEn() })
        : '';
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
      '<div style="font-weight:700;color:#5c4030;">' +
      t('radar.edafico_texture_title', 'Caracterización textural') +
      '</div>' +
      '<div style="padding:4px 10px;border-radius:999px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:800;">' +
      t('radar.edafico_texture_depth', 'Profundidad') +
      ': ' +
      depthLabel(depth || '—') +
      '</div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:#44403c;">' +
      '<div><strong style="color:#2563eb;">' +
      (isEn() ? 'Sand' : 'Arena') +
      '</strong> ' +
      fmt(sand) +
      '%</div>' +
      '<div><strong style="color:#16a34a;">' +
      (isEn() ? 'Silt' : 'Limo') +
      '</strong> ' +
      fmt(silt) +
      '%</div>' +
      '<div><strong style="color:#ca8a04;">' +
      (isEn() ? 'Clay' : 'Arcilla') +
      '</strong> ' +
      fmt(clay) +
      '%</div>' +
      '<div><strong>USDA</strong> ' +
      classUsda +
      normNote +
      '</div></div>' +
      '<div style="margin-top:10px;height:12px;border-radius:999px;overflow:hidden;display:flex;background:#f5f5f4;">' +
      bar(sand, '#2563eb') +
      bar(silt, '#16a34a') +
      bar(clay, '#ca8a04') +
      '</div>' +
      '<div style="font-size:10px;color:#78716c;margin-top:6px;"><span style="color:#2563eb;font-weight:700;">Azul arena</span> · <span style="color:#16a34a;font-weight:700;">verde limo</span> · <span style="color:#ca8a04;font-weight:700;">ámbar arcilla</span> · punto = suelo @ ' +
      depthLabel(depth || '—') +
      '</div>' +
      triangle +
      '<div style="font-size:11px;color:#78716c;margin-top:8px;line-height:1.45;">' +
      t(
        'radar.edafico_texture_note',
        'Triángulo USDA (12 clases) como en «Agua en suelo y textura»: rejilla 10%, líneas de la proporción estimada y etiquetas en 2 renglones. Valores SoilGrids en tarjetas; el triángulo usa fracciones normalizadas a 100%. Cambia con el selector de profundidad arriba.'
      ) +
      '</div></div>';
  }

  function waterCcRef() {
    var el = document.getElementById('edaficoCcRef');
    return el && el.value === '10' ? '10' : '33';
  }

  function renderWater(cache, depth) {
    var wrap = document.getElementById('edaficoWater');
    if (!wrap) return;
    var block = cache && cache.by_depth && cache.by_depth[depth];
    var p = block && block.properties;
    var V = viz();
    if (!p || (!p.wv0010 && !p.wv0033 && !p.wv1500)) {
      wrap.innerHTML =
        cache && cache.enrich_pending
          ? '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px;font-size:12px;color:#92400e;">Completando propiedades hídricas…</div>'
          : '';
      return;
    }
    var hyd = V && V.layerHydraulics(p, depth, waterCcRef());
    var areaHa = Number(cache.area_ha) || 0;
    var wetPct = Number((document.getElementById('edaficoWetPct') || {}).value);
    if (!Number.isFinite(wetPct)) wetPct = 100;
    var wetFrac = Math.max(0.01, Math.min(1, wetPct / 100));
    var rows = '';
    ['wv0010', 'wv0033', 'wv1500'].forEach(function (k) {
      if (!p[k]) return;
      rows +=
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #f5f5f4;font-size:13px;">' +
        '<span>' +
        (p[k].label || k) +
        ' <em style="color:#a8a29e;font-style:normal;font-size:11px;">SoilGrids</em></span><strong>' +
        fmt(p[k].q50) +
        ' ' +
        (p[k].unit || '') +
        '</strong></div>';
    });
    var derived = '';
    if (hyd) {
      var m3Wet = hyd.m3_ha_au != null ? roundLocal(hyd.m3_ha_au * areaHa * wetFrac) : null;
      var fc = t('radar.edafico_fc', 'CC');
      var pwp = t('radar.edafico_pwp', 'PMP');
      var layerBar =
        V && typeof V.renderWaterCapacityBarSvg === 'function'
          ? V.renderWaterCapacityBarSvg(hyd.cc_vol_pct, hyd.pmp_vol_pct, {
              depthCm: (V.DEPTH_MM[depth] || 0) / 10,
              en: isEn(),
              title: t('radar.edafico_bar_layer_title', 'Barra hídrica del estrato {depth}', {
                depth: depthLabel(depth || '')
              })
            })
          : '';
      derived =
        '<div style="margin-top:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;font-size:12px;">' +
        metric(fc, fmt(hyd.cc_vol_pct) + ' % vol.') +
        metric(pwp, fmt(hyd.pmp_vol_pct) + ' % vol.') +
        metric(t('radar.edafico_water_au', 'Agua útil'), fmt(hyd.au_vol_pct) + ' % vol.') +
        metric(fc + ' · ' + unitLabel('water_depth'), q(hyd.lamina_cc_mm, 'water_depth', 1)) +
        metric(pwp + ' · ' + unitLabel('water_depth'), q(hyd.lamina_pmp_mm, 'water_depth', 1)) +
        metric('AU · ' + unitLabel('water_depth'), q(hyd.lamina_au_mm, 'water_depth', 1)) +
        metric(fc + ' / ' + unitLabel('area'), q(hyd.m3_ha_cc, 'volume_area', 1)) +
        metric('AU / ' + unitLabel('area'), q(hyd.m3_ha_au, 'volume_area', 1)) +
        metric(
          t('radar.edafico_water_au_reach', 'Útil × superficie considerada'),
          m3Wet != null ? q(m3Wet, 'volume', 1) : '—'
        ) +
        '</div>' +
        layerBar +
        '<div style="margin-top:8px;font-size:11px;color:#78716c;line-height:1.45;">' +
        (isEn()
          ? 'NutriPlant PRO derived (FC − PWP). PWP = 1500 kPa. No extra coarse-fragment correction (SoilGrids wv treated as volumetric % of soil). Potential capacity — not current moisture.'
          : 'Derivados NutriPlant PRO (CC − PMP). PMP = 1500 kPa. Sin corrección extra por fragmentos gruesos. Capacidad potencial — no es humedad actual.') +
        '</div>';
    }
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px;margin-bottom:6px;">' +
      '<div style="font-weight:700;color:#5c4030;">' +
      t('radar.edafico_water_title', 'Caracterización y almacenamiento hídrico') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
      '<div style="padding:4px 10px;border-radius:999px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:800;">' +
      t('radar.edafico_layer_badge', 'Estrato: {depth}', { depth: depthLabel(depth || '—') }) +
      '</div>' +
      '<label style="font-size:12px;color:#5c4030;font-weight:600;">' +
      t('radar.edafico_cc_ref', 'CC de referencia') +
      ' ' +
      '<select id="edaficoCcRef" style="margin-left:6px;border:1px solid #d6c7b0;border-radius:8px;padding:5px 8px;">' +
      '<option value="33"' +
      (waterCcRef() === '33' ? ' selected' : '') +
      '>33 kPa</option>' +
      '<option value="10"' +
      (waterCcRef() === '10' ? ' selected' : '') +
      '>10 kPa</option>' +
      '</select></label></div></div>' +
      '<div style="font-size:11px;color:#78716c;line-height:1.45;margin-bottom:8px;">' +
      t(
        'radar.edafico_water_kpa_note',
        'kPa = tensión del agua en el suelo. 33 kPa ≈ CC típica; 10 kPa ≈ CC más drenada. PMP fijo a 1500 kPa. Agua útil = CC − PMP. Solo este estrato.'
      ) +
      '</div>' +
      rows +
      derived +
      '</div>';
    var ccSel = document.getElementById('edaficoCcRef');
    if (ccSel && !ccSel._edaficoBound) {
      ccSel._edaficoBound = true;
      ccSel.addEventListener('change', function () {
        renderAll(window.__nutriplantRadarEdaficoCache || null);
      });
    }
  }

  function metric(label, value) {
    return (
      '<div style="background:#fafaf9;border:1px solid #f0ebe4;border-radius:8px;padding:8px 10px;">' +
      '<div style="font-size:10px;color:#78716c;font-weight:600;">' +
      label +
      '</div>' +
      '<div style="font-size:14px;font-weight:700;color:#44403c;margin-top:2px;">' +
      value +
      '</div></div>'
    );
  }

  function roundLocal(n) {
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 100) / 100;
  }

  function rootDepthChoices(currentCm) {
    var choices = [];
    for (var cm = 5; cm <= 200; cm += 5) choices.push(cm);
    var cur = Math.round(Number(currentCm));
    if (Number.isFinite(cur) && cur >= 5 && cur <= 200 && choices.indexOf(cur) < 0) {
      choices.push(cur);
      choices.sort(function (a, b) {
        return a - b;
      });
    }
    return choices;
  }

  function rootDepthSelectHtml(currentCm) {
    var cur = Math.round(Number(currentCm));
    if (!Number.isFinite(cur)) cur = 60;
    return (
      '<select id="edaficoRootCm" aria-label="' +
      t('radar.edafico_root_depth', 'Prof. radicular ({unit})', { unit: unitLabel('depth') }) +
      '" style="min-width:110px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;background:#fff;color:#5c4030;font-weight:600;">' +
      rootDepthChoices(cur)
        .map(function (cm) {
          var label = isUs() ? fmt(convertQty(cm, 'cm', 'in'), 1) + ' in' : cm + ' cm';
          return (
            '<option value="' +
            cm +
            '"' +
            (cm === cur ? ' selected' : '') +
            '>' +
            label +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }

  function rootControls() {
    var rootEl = document.getElementById('edaficoRootCm');
    var raw = rootEl ? Number(rootEl.value) : NaN;
    var rootCm;
    if (Number.isFinite(raw)) {
      rootCm = raw;
    } else if (Number.isFinite(window.__edaficoRootCmCanon)) {
      rootCm = window.__edaficoRootCmCanon;
    } else {
      rootCm = 60;
    }
    rootCm = Math.max(5, Math.min(200, rootCm));
    window.__edaficoRootCmCanon = rootCm;
    var wetRaw = Number((document.getElementById('edaficoWetPct') || {}).value);
    var depleteRaw = Number((document.getElementById('edaficoDepletePct') || {}).value);
    return {
      rootCm: rootCm,
      wetPct: Number.isFinite(wetRaw) ? wetRaw : Number(window.__edaficoWetPct) || 100,
      depletePct: Number.isFinite(depleteRaw) ? depleteRaw : Number(window.__edaficoDepletePct) || 50,
      ccRef: waterCcRef()
    };
  }

  function applyEdaficoPrefs(prefs) {
    if (!prefs || typeof prefs !== 'object') return;
    var root = Math.round(Number(prefs.root_cm));
    var wet = Math.round(Number(prefs.wet_pct));
    var deplete = Math.round(Number(prefs.deplete_pct));
    if (Number.isFinite(root)) window.__edaficoRootCmCanon = Math.max(5, Math.min(200, root));
    if (Number.isFinite(wet)) window.__edaficoWetPct = Math.max(1, Math.min(100, wet));
    if (Number.isFinite(deplete)) window.__edaficoDepletePct = Math.max(5, Math.min(95, deplete));
  }

  function saveEdaficoPrefs() {
    var ctrl = rootControls();
    window.__edaficoWetPct = ctrl.wetPct;
    window.__edaficoDepletePct = ctrl.depletePct;
    callApi('save_prefs', false, {
      root_cm: ctrl.rootCm,
      wet_pct: ctrl.wetPct,
      deplete_pct: ctrl.depletePct
    }).catch(function () {});
  }

  function refreshDepthOptions() {
    var sel = document.getElementById('edaficoDepthSelect');
    if (!sel) return;
    var cur = sel.value;
    Array.prototype.forEach.call(sel.options, function (opt) {
      opt.textContent = depthLabel(opt.value);
    });
    if (cur) sel.value = cur;
    var attr = document.getElementById('edaficoAttrNote');
    if (attr) attr.textContent = attribution();
  }

  function renderRootZone(cache) {
    var wrap = document.getElementById('edaficoRootZone');
    if (!wrap) return;
    var V = viz();
    if (!cache || !cache.by_depth || !V) {
      wrap.innerHTML = '';
      return;
    }
    var hasWater = DEPTHS.some(function (d) {
      var p = cache.by_depth[d] && cache.by_depth[d].properties;
      return p && (p.wv0010 || p.wv0033) && p.wv1500;
    });
    if (!hasWater) {
      wrap.innerHTML = '';
      return;
    }
    var ctrl = rootControls();
    var root = V.rootZoneStorage(cache, {
      rootCm: ctrl.rootCm,
      areaHa: cache.area_ha,
      wetPct: ctrl.wetPct,
      depletePct: ctrl.depletePct,
      ccRef: ctrl.ccRef
    });
    var layerRows = (root.layers || [])
      .map(function (L) {
        return (
          '<tr><td style="padding:4px 6px;">' +
          depthLabel(L.depth) +
          '</td><td style="padding:4px 6px;text-align:right;">' +
          q(L.used_cm, 'depth', 1) +
          '</td><td style="padding:4px 6px;text-align:right;">' +
          q(L.lamina_au_mm, 'water_depth', 1) +
          '</td></tr>'
        );
      })
      .join('');
    var easyLo = root.lamina_au_mm * 0.4;
    var easyHi = root.lamina_au_mm * 0.6;
    var depthDisp = q(ctrl.rootCm, 'depth', 1);
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
      '<div style="font-weight:700;color:#5c4030;">' +
      t('radar.edafico_root_title', 'Almacenamiento hídrico en zona radicular') +
      '</div>' +
      '<div style="padding:4px 10px;border-radius:999px;background:#ecfdf5;border:1px solid #86efac;color:#166534;font-size:12px;font-weight:800;">' +
      t('radar.edafico_root_badge', 'Alcance raíz: 0–{depth}', { depth: depthDisp }) +
      '</div></div>' +
      '<div style="font-size:11px;color:#78716c;line-height:1.45;margin-bottom:8px;">' +
      t('radar.edafico_root_note', 'Variable clave: Prof. radicular (editable). Suma estratos SoilGrids desde la superficie hasta esa profundidad. No es el selector de estrato de arriba. Misma CC de referencia ({kpa} kPa).', {
        kpa: ctrl.ccRef === '10' ? '10' : '33'
      }) +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px;font-size:12px;color:#5c4030;">' +
      '<label>' +
      t('radar.edafico_root_depth', 'Prof. radicular ({unit})', { unit: unitLabel('depth') }) +
      '<br>' +
      rootDepthSelectHtml(ctrl.rootCm) +
      '</label>' +
      '<label>' +
      t('radar.edafico_area', 'Superficie ({unit})', { unit: unitLabel('area') }) +
      '<br><input id="edaficoAreaHa" type="number" step="0.01" value="' +
      fmt(isUs() ? convertQty(cache.area_ha, 'ha', 'acre') : cache.area_ha, 2) +
      '" disabled style="width:100px;border:1px solid #e7ddd0;border-radius:8px;padding:6px;background:#fafaf9;"></label>' +
      '<label title="' +
      (isEn()
        ? 'Fraction of crop area with active roots / irrigated strip.'
        : 'Fracción del área del cultivo con raíces activas o franja.') +
      '">' +
      t('radar.edafico_reach', 'Superficie de suelo considerada (%)') +
      '<br><input id="edaficoWetPct" type="number" min="1" max="100" step="1" value="' +
      ctrl.wetPct +
      '" style="width:110px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;"></label>' +
      '<label>' +
      t('radar.edafico_deplete', 'Agotamiento permisible (% agua útil · AU)') +
      '<br><input id="edaficoDepletePct" type="number" min="5" max="95" step="5" value="' +
      ctrl.depletePct +
      '" style="width:90px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;"></label>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:12px;">' +
      metric(
        t('radar.edafico_water_cc', 'Agua a CC'),
        q(root.lamina_cc_mm, 'water_depth', 1) + ' · ' + q(root.m3_ha_cc, 'volume_area', 1)
      ) +
      metric(
        t('radar.edafico_water_pmp', 'Agua a PMP'),
        q(root.lamina_pmp_mm, 'water_depth', 1) + ' · ' + q(root.m3_ha_pmp, 'volume_area', 1)
      ) +
      metric(
        t('radar.edafico_water_au', 'Agua útil total'),
        q(root.lamina_au_mm, 'water_depth', 1) + ' · ' + q(root.m3_ha_au, 'volume_area', 1)
      ) +
      metric(
        t('radar.edafico_water_easy', 'Fácilmente aprovechable'),
        q(root.lamina_easy_mm, 'water_depth', 1) + ' · ' + q(root.m3_ha_easy, 'volume_area', 1)
      ) +
      metric(t('radar.edafico_water_proj_au', 'Útil en proyecto (sup. considerada)'), q(root.m3_project_au, 'volume', 1)) +
      metric(
        t('radar.edafico_water_proj_easy', 'Fácil en proyecto (sup. considerada)'),
        q(root.m3_project_easy, 'volume', 1)
      ) +
      '</div>' +
      (function () {
        var thickMm = ctrl.rootCm * 10;
        if (!(thickMm > 0) || !V || typeof V.renderWaterCapacityBarSvg !== 'function') return '';
        var ccEff = (root.lamina_cc_mm / thickMm) * 100;
        var pmpEff = (root.lamina_pmp_mm / thickMm) * 100;
        return V.renderWaterCapacityBarSvg(ccEff, pmpEff, {
          depthCm: ctrl.rootCm,
          en: isEn(),
          title: t('radar.edafico_bar_root_title', 'Barra hídrica · zona radicular 0–{depth} (promedio ponderado)', {
            depth: depthDisp
          })
        });
      })() +
      '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;font-size:12px;color:#166534;">' +
      t('radar.edafico_obj_zone', 'Zona objetivo ilustrativa 40–60% del AU: ~{lo}–{hi}. No es recomendación universal.', {
        lo: q(easyLo, 'water_depth', 1),
        hi: q(easyHi, 'water_depth', 1)
      }) +
      '</div>' +
      '<div style="overflow:auto;margin-top:10px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr>' +
      '<th style="text-align:left;padding:4px 6px;">' +
      t('radar.edafico_stratum', 'Estrato') +
      '</th><th style="text-align:right;padding:4px 6px;">' +
      t('radar.edafico_used', 'Usado ({unit})', { unit: unitLabel('depth') }) +
      '</th><th style="text-align:right;padding:4px 6px;">' +
      t('radar.edafico_au', 'AU ({unit})', { unit: unitLabel('water_depth') }) +
      '</th>' +
      '</tr></thead><tbody>' +
      layerRows +
      '</tbody></table></div>' +
      '<div style="margin-top:8px;font-size:11px;color:#78716c;line-height:1.45;">' +
      (isEn()
        ? 'Potential storage capacities (SoilGrids + NutriPlant). Not current moisture. Thickness-weighted sum of layers (not a simple average).'
        : root.note + ' Suma ponderada por espesor real de cada estrato (no promedio simple).') +
      '</div></div>';

    ['edaficoRootCm', 'edaficoWetPct', 'edaficoDepletePct'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el._edaficoBound) {
        el._edaficoBound = true;
        el.addEventListener('change', function () {
          saveEdaficoPrefs();
          renderAll(window.__nutriplantRadarEdaficoCache || null);
        });
        el.addEventListener('input', function () {
          /* debounce ligero vía change principal; input solo para root live */
          if (id === 'edaficoRootCm') renderRootZone(window.__nutriplantRadarEdaficoCache || null);
        });
      }
    });
  }

  function renderProfile(cache) {
    var wrap = document.getElementById('edaficoProfile');
    if (!wrap) return;
    if (!cache || !cache.by_depth) {
      wrap.innerHTML = '';
      return;
    }
    var V = viz();
    var totalMm = 2000;
    var strata = DEPTHS.map(function (d) {
      var mm = (V && V.DEPTH_MM[d]) || 100;
      return { depth: d, mm: mm, hPct: (mm / totalMm) * 100 };
    });

    // Columna del perfil: solo escala de espesores (sin barras de valores).
    var soilCol =
      '<div style="width:48px;flex-shrink:0;border-radius:8px;overflow:hidden;border:1px solid #d6c7b0;background:linear-gradient(180deg,#c4a574,#8b5e3c,#5c4030);">' +
      strata
        .map(function (s, idx) {
          return (
            '<div title="' +
            s.depth +
            ' (' +
            s.mm +
            ' mm)" style="height:' +
            Math.max(14, s.hPct * 1.35) +
            'px;border-bottom:1px solid rgba(255,255,255,0.25);opacity:' +
            (0.55 + idx * 0.07) +
            ';"></div>'
          );
        })
        .join('') +
      '</div>';

    var cols = [
      { key: 'phh2o', label: 'pH en agua' },
      { key: 'cec', label: 'CIC a pH 7' },
      { key: 'soc', label: 'Carbono orgánico' },
      { key: 'om', label: 'MO est.' },
      { key: 'cn', label: 'C/N' },
      { key: 'clay', label: 'Arcilla' },
      { key: 'silt', label: 'Limo' },
      { key: 'sand', label: 'Arena' },
      { key: 'bdod', label: 'Densidad aparente' }
    ];

    var th =
      '<th style="text-align:center;padding:6px 8px;font-weight:700;">Prof.</th>' +
      cols
        .map(function (c) {
          return (
            '<th style="text-align:center;padding:6px 8px;font-weight:700;white-space:nowrap;">' +
            c.label +
            '</th>'
          );
        })
        .join('');

    var body = DEPTHS.map(function (d) {
      var cells = cols
        .map(function (c) {
          var v = V ? V.propValueAtDepth(cache, d, c.key) : null;
          return (
            '<td style="text-align:center;padding:6px 8px;">' + (v == null ? '—' : fmt(v)) + '</td>'
          );
        })
        .join('');
      return (
        '<tr style="border-top:1px solid #f0ebe4;">' +
        '<td style="text-align:center;padding:6px 8px;font-weight:700;color:#5c4030;">' +
        d +
        '</td>' +
        cells +
        '</tr>'
      );
    }).join('');

    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_profile_title', 'Perfil vertical del suelo') +
      '</div>' +
      '<div style="display:flex;gap:12px;align-items:stretch;">' +
      soilCol +
      '<div style="flex:1;min-width:0;overflow:auto;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;color:#44403c;">' +
      '<thead style="background:#fafaf9;"><tr>' +
      th +
      '</tr></thead><tbody>' +
      body +
      '</tbody></table></div></div>' +
      '<div style="font-size:11px;color:#78716c;margin-top:8px;line-height:1.45;">' +
      'Columna izquierda = espesor real (0–200 cm). Tabla = Q50 por profundidad (MO y C/N derivados NutriPlant).' +
      '</div>' +
      '<div style="font-size:11px;color:#78716c;margin-top:4px;line-height:1.45;">' +
      t(
        'radar.edafico_profile_texture_note',
        '* Arena, limo y arcilla pueden no sumar 100. El triángulo las ajusta para clasificar.'
      ) +
      '</div></div>';
  }

  function renderNotes(cache) {
    var wrap = document.getElementById('edaficoNotes');
    if (!wrap) return;
    var V = viz();
    var depth = selectedDepth();
    var root = null;
    if (V && cache) {
      var ctrl = rootControls();
      root = V.rootZoneStorage(cache, {
        rootCm: ctrl.rootCm,
        areaHa: cache.area_ha,
        wetPct: ctrl.wetPct,
        depletePct: ctrl.depletePct,
        ccRef: ctrl.ccRef
      });
    }
    var notes =
      (V && cache && V.buildClientInterpretations(cache, depth, root)) ||
      (cache && cache.interpretations) ||
      [];
    if (!notes.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML =
      '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#92400e;margin-bottom:6px;">' +
      t('radar.edafico_notes_title', 'Interpretación agronómica orientativa') +
      '</div>' +
      '<ul style="margin:0;padding-left:18px;font-size:12px;color:#78350f;line-height:1.5;">' +
      notes
        .map(function (n) {
          return '<li>' + String(n) + '</li>';
        })
        .join('') +
      '</ul>' +
      '<div style="margin-top:8px;font-size:11px;color:#a16207;">' +
      (cache.note_uncertainty || '') +
      ' SoilGrids = predictivo; NutriPlant = derivados. No sustituye laboratorio.</div></div>';
  }

  function renderMeta(cache, extra) {
    var wrap = document.getElementById('edaficoMeta');
    if (!wrap) return;
    if (!cache) {
      wrap.innerHTML = extra || '';
      renderSampling(null);
      return;
    }
    var pix = cache.pixels_intersecting != null ? cache.pixels_intersecting : cache.pixels_approx;
    var areaHa = Number(cache.area_ha) || 0;
    var pixAreaHa = ((cache.resolution_m || 250) * (cache.resolution_m || 250)) / 10000;
    var coverPct =
      pix != null && areaHa > 0 && pixAreaHa > 0
        ? Math.min(100, (Number(pix) * pixAreaHa * 100) / areaHa)
        : null;
    var samp = cache.sampling || null;
    var sampBadge = '';
    if (samp && samp.mode === 'exterior_fallback') {
      sampBadge =
        '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:700;line-height:1.45;">' +
        (isEn()
          ? 'External pixels used (≤' +
            (samp.max_search_m || 500) +
            ' m): ' +
            (samp.pixels_exterior_used || 0) +
            ' px · distance ' +
            (samp.distance_min_m != null ? samp.distance_min_m : '—') +
            '–' +
            (samp.distance_max_m != null ? samp.distance_max_m : '—') +
            ' m to polygon edge.'
          : 'Píxeles externos (≤' +
            (samp.max_search_m || 500) +
            ' m): ' +
            (samp.pixels_exterior_used || 0) +
            ' px · dist. ' +
            (samp.distance_min_m != null ? samp.distance_min_m : '—') +
            '–' +
            (samp.distance_max_m != null ? samp.distance_max_m : '—') +
            ' m al borde del predio.') +
        '</div>';
    } else if (samp && samp.mode === 'unavailable') {
      sampBadge =
        '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:12px;font-weight:700;line-height:1.45;">' +
        (isEn()
          ? 'Not available: no usable SoilGrids pixels inside the field or within ' +
            (samp.max_search_m || 500) +
            ' m of the edge. Often due to WCS→EPSG:4326 georeferencing / Homolosine gaps, official NoData (−32768), or non-usable 0 fill. Search is not extended beyond ' +
            (samp.max_search_m || 500) +
            ' m.'
          : 'No disponible: no hay píxeles SoilGrids usables dentro del predio ni a ≤' +
            (samp.max_search_m || 500) +
            ' m del borde. Suele ser por georreferenciación WCS→EPSG:4326 / huecos Homolosine, NoData oficial (−32768) o relleno 0 no usable. No buscamos más allá de ' +
            (samp.max_search_m || 500) +
            ' m.') +
        (function () {
          var why = isEn() ? samp.reason_en || samp.reason : samp.reason || samp.reason_en;
          return why
            ? '<div style="margin-top:4px;font-weight:600;opacity:0.92;">' + why + '</div>'
            : '';
        })() +
        '</div>';
    } else if (samp && samp.mode === 'interior') {
      sampBadge =
        '<div style="margin-top:8px;padding:6px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-size:11px;font-weight:600;">' +
        (isEn()
          ? 'Sampling: ' + (samp.pixels_interior || pix || 0) + ' interior pixel(s).'
          : 'Muestreo: ' + (samp.pixels_interior || pix || 0) + ' píxel(es) interior(es).') +
        '</div>';
    }
    wrap.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;">' +
      '<span><strong>' +
      (isEn() ? 'Source' : 'Fuente') +
      ':</strong> ' +
      (cache.source || 'SoilGrids') +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Method' : 'Método') +
      ':</strong> ' +
      (cache.method || 'WCS') +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Queried' : 'Consulta') +
      ':</strong> ' +
      (cache.queried_at ? String(cache.queried_at).replace('T', ' ').slice(0, 19) : '—') +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Area' : 'Área') +
      ':</strong> ' +
      q(cache.area_ha, 'area', 2) +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Pixels used' : 'Píxeles usados') +
      ':</strong> ' +
      (pix != null ? pix : '—') +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Est. cover' : 'Cobertura est.') +
      ':</strong> ' +
      (coverPct != null ? fmt(coverPct, 0) + '%' : '—') +
      '</span>' +
      '<span><strong>' +
      (isEn() ? 'Resolution' : 'Resolución') +
      ':</strong> ~' +
      (cache.resolution_m || 250) +
      ' m</span>' +
      (extra ? '<span style="color:#a16207;">' + extra + '</span>' : '') +
      '</div>' +
      sampBadge +
      '<div style="margin-top:6px;font-size:11px;color:#78716c;">' +
      (isEn()
        ? 'Aggregation = median of interior WCS pixels; if none, exterior ≤500 m from the edge. Official NoData −32768; zeros preferred against Homolosine fill.'
        : 'Agregación = mediana de píxeles interiores; si no hay, externos ≤500 m del borde. NoData oficial −32768; se prefieren ≠0 frente a relleno Homolosine.') +
      '</div>';
    renderSampling(cache);
  }

  function renderSampling(cache) {
    var wrap = document.getElementById('edaficoSampling');
    if (!wrap) return;
    var V = viz();
    var samp = cache && cache.sampling;
    if (!samp || !V || typeof V.renderSamplingMinimapSvg !== 'function') {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = V.renderSamplingMinimapSvg(samp, { en: isEn() });
    window.__edaficoSamplingCache = samp;
    function openMap() {
      if (V.openEdaficoSamplingLightbox) {
        V.openEdaficoSamplingLightbox(window.__edaficoSamplingCache || samp, { en: isEn() });
      }
    }
    var thumb = document.getElementById('edaficoSamplingOpen');
    var btn = document.getElementById('edaficoSamplingOpenBtn');
    if (thumb) thumb.addEventListener('click', openMap);
    if (btn) btn.addEventListener('click', openMap);
  }

  function renderAll(cache, opts) {
    window.__nutriplantRadarEdaficoCache = cache || null;
    try {
      if (typeof currentProject !== 'undefined' && currentProject && cache && cache.by_depth) {
        currentProject.radarEdafico = cache;
      }
    } catch (eSync) {
      /* ignore */
    }
    refreshDepthOptions();
    var depth = selectedDepth();
    renderMeta(cache, opts && opts.extra);
    renderCards(cache, depth);
    renderTexture(cache, depth);
    renderWater(cache, depth);
    renderRootZone(cache);
    renderProfile(cache);
    renderNotes(cache);
  }

  async function callApi(action, force, extra) {
    var projectId = currentProjectId();
    if (!projectId) {
      setHint(t('radar.edafico_no_project', 'Abre un proyecto sincronizado en la nube.'), true);
      return null;
    }
    var token = await getToken();
    if (!token) {
      setHint(t('radar.edafico_no_auth', 'Inicia sesión para consultar Radar Edáfico.'), true);
      return null;
    }
    var res = await fetch(apiUrl('/api/radar-edafico'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(
        Object.assign(
          {
            action: action,
            project_id: projectId,
            force: !!force
          },
          extra || {}
        )
      )
    });
    var data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok || data.ok === false) {
      var msg = data.message || data.error || 'Error ' + res.status;
      var err = new Error(msg);
      err.code = data.code;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  var enrichPollTimer = null;
  var enrichPollGen = 0;

  function cacheLooksEnriched(cache) {
    if (!cache || !cache.by_depth) return false;
    if (cache.enrich_pending === false) return true;
    if (cache.enriched_at) return true;
    var method = String(cache.method || '');
    if (/enriched|wcs_polygon_pixels$/.test(method) && method.indexOf('fast') < 0) return true;
    var top = cache.by_depth['0-5cm'] || cache.by_depth[Object.keys(cache.by_depth)[0]];
    var props = (top && top.properties) || {};
    if (props.wv0010 && props.wv0010.q50 != null) return true;
    if (props.phh2o && props.phh2o.q05 != null && props.phh2o.q95 != null) return true;
    var depthKeys = Object.keys(cache.by_depth);
    return depthKeys.length >= 6;
  }

  function stopEnrichPoll() {
    if (enrichPollTimer) {
      clearTimeout(enrichPollTimer);
      enrichPollTimer = null;
    }
  }

  /** Tras la consulta rápida, refresca solo hasta que el background guarde el perfil completo. */
  function startEnrichPoll() {
    stopEnrichPoll();
    var myGen = ++enrichPollGen;
    var attempt = 0;
    var maxAttempts = 24; // ~2 min (5 s × 24)
    setLiveBanner(
      true,
      t(
        'radar.edafico_live_banner',
        'Actualizando perfil completo (más profundidades, rangos Q05–Q95 e hídricas)… esto se completa solo.'
      )
    );

    function tick() {
      if (myGen !== enrichPollGen) return;
      attempt += 1;
      setLiveBanner(
        true,
        t(
          'radar.edafico_live_banner_progress',
          'Actualizando perfil completo… ({n}/{max}). Los datos de arriba ya están guardados.',
          { n: String(attempt), max: String(maxAttempts) }
        )
      );
      setHint(
        t(
          'radar.edafico_enriching',
          'Completando caracterización en segundo plano…',
          { n: String(attempt), max: String(maxAttempts) }
        )
      );
      callApi('status', false)
        .then(function (data) {
          if (myGen !== enrichPollGen) return;
          if (data && data.cache) {
            renderAll(data.cache, {
              extra: cacheLooksEnriched(data.cache)
                ? 'Perfil completo guardado'
                : 'Completando perfil…'
            });
            if (cacheLooksEnriched(data.cache)) {
              stopEnrichPoll();
              setLiveBanner(false);
              setHint(t('radar.edafico_ok_full', 'Caracterización completa.'));
              return;
            }
          }
          if (attempt >= maxAttempts) {
            stopEnrichPoll();
            setLiveBanner(
              true,
              t(
                'radar.edafico_live_banner_slow',
                'La vista rápida ya está lista. El perfil completo sigue procesándose; puedes seguir trabajando y volver a esta pestaña.'
              )
            );
            setHint(
              t(
                'radar.edafico_enrich_timeout',
                'La consulta rápida ya está guardada. El perfil completo puede tardar un poco más; vuelve a abrir esta pestaña o pulsa Consultar más tarde.'
              )
            );
            return;
          }
          enrichPollTimer = setTimeout(tick, 5000);
        })
        .catch(function () {
          if (myGen !== enrichPollGen) return;
          if (attempt >= maxAttempts) {
            stopEnrichPoll();
            setLiveBanner(false);
            return;
          }
          enrichPollTimer = setTimeout(tick, 5000);
        });
    }

    enrichPollTimer = setTimeout(tick, 4000);
  }

  async function refreshStatus(opts) {
    var silent = opts && opts.silent;
    if (!silent) setHint(t('radar.edafico_loading_status', 'Cargando caracterización…'));
    try {
      var data = await callApi('status', false);
      if (!data) return;
      applyEdaficoPrefs(data.prefs);
      if (!data.has_polygon) {
        setHint(
          t('radar.edafico_need_polygon', 'Guarda el polígono en «Radar del cultivo» para poder consultar el suelo.'),
          true
        );
        renderAll(null);
        return;
      }
      if (data.cache) {
        renderAll(data.cache, {
          extra: data.cache_stale ? 'Polígono cambió: conviene actualizar.' : 'Caché del proyecto'
        });
        setHint(
          data.cache_stale
            ? t('radar.edafico_stale', 'Hay datos guardados, pero el polígono cambió. Actualiza la consulta.')
            : t('radar.edafico_cached', 'Mostrando caracterización guardada del predio.')
        );
        if (data.cache.enrich_pending && !cacheLooksEnriched(data.cache)) {
          startEnrichPoll();
        } else {
          setLiveBanner(false);
        }
      } else {
        renderAll(null);
        setHint(t('radar.edafico_ready', 'Predio listo. Pulsa consultar para obtener SoilGrids.'));
      }
    } catch (e) {
      if (!silent) setHint(String(e.message || e), true);
    }
  }

  async function generate(force) {
    stopEnrichPoll();
    var btn = document.getElementById('edaficoBtnGenerate');
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('radar.edafico_busy', 'Consultando SoilGrids…');
    }
    setHint(t('radar.edafico_querying', 'Consultando SoilGrids…'));
    try {
      var data = await callApi(force ? 'refresh' : 'generate', force);
      if (!data) return;
      renderAll(data.cache, {
        extra: data.from_cache
          ? data.provider_error
            ? 'Consulta parcial — caché previa'
            : 'Desde caché'
          : data.saved
            ? 'Datos preliminares guardados'
            : 'Consultado'
      });
      setHint(
        data.from_cache && data.provider_error
          ? t('radar.edafico_kept_cache', 'Consulta parcial o error de conexión; se conservaron datos previos.')
          : data.from_cache
            ? t('radar.edafico_from_cache', 'Sin cambios de polígono: se reutilizó la consulta guardada.')
            : data.enrich_pending
              ? t('radar.edafico_ok_partial', 'Datos preliminares disponibles. Completando propiedades y profundidades…')
              : t('radar.edafico_ok', 'Caracterización completa.')
      );
      if (data.enrich_pending) {
        startEnrichPoll();
      } else {
        setLiveBanner(false);
      }
    } catch (e) {
      var raw = String(e.message || e);
      if (/504|timeout|tardó|timed out/i.test(raw)) {
        setHint(
          t(
            'radar.edafico_timeout',
            'SoilGrids WCS tardó demasiado. Es el proveedor externo: espera 1–2 min e intenta de nuevo.'
          ),
          true
        );
      } else if (/502|fetch failed|SoilGrids red/i.test(raw)) {
        setHint(
          t(
            'radar.edafico_gateway',
            'No se pudo conectar con SoilGrids (502). Redeploy de la función o reintenta en 1–2 min.'
          ),
          true
        );
      } else {
        setHint(raw, true);
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('radar.edafico_btn_generate', '🟫 Consultar / actualizar suelo');
      }
    }
  }

  function initRadarEdafico() {
    var panel = document.querySelector('.radar-edafico-panel');
    if (!panel) return;
    if (panel.dataset.edaficoBound === '1') {
      refreshStatus();
      return;
    }
    panel.dataset.edaficoBound = '1';

    var gen = document.getElementById('edaficoBtnGenerate');
    var depth = document.getElementById('edaficoDepthSelect');
    if (gen) {
      gen.addEventListener('click', function () {
        generate(true);
      });
    }
    if (depth) {
      depth.addEventListener('change', function () {
        renderAll(window.__nutriplantRadarEdaficoCache || null);
        if (typeof window.np_renderRadarCropSummary === 'function') window.np_renderRadarCropSummary();
      });
    }
    if (!window.__edaficoPrefsBound) {
      window.__edaficoPrefsBound = true;
      window.addEventListener('np:prefs-changed', function () {
        var shellTitle = panel.querySelector('[data-i18n="radar.edafico_title"]');
        if (shellTitle) shellTitle.textContent = t('radar.edafico_title', shellTitle.textContent);
        var shellIntro = panel.querySelector('[data-i18n="radar.edafico_intro"]');
        if (shellIntro) shellIntro.textContent = t('radar.edafico_intro', shellIntro.textContent);
        if (gen) gen.textContent = t('radar.edafico_btn_generate', gen.textContent);
        renderAll(window.__nutriplantRadarEdaficoCache || null);
      });
    }
    refreshStatus();
  }

  window.createRadarEdaficoHTML = createRadarEdaficoHTML;
  window.initRadarEdafico = initRadarEdafico;
  window.refreshRadarEdaficoStatus = refreshStatus;
})();
