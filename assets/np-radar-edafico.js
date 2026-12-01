/**
 * Radar Edáfico — pestaña Dashboard (SoilGrids / ISRIC).
 * Depende de: getNutriPlantApiBase, getSupabaseClient, projectStorage / currentProject.
 */
(function () {
  'use strict';

  var DEPTHS = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];
  var ATTR =
    'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.';

  function t(key, fallback, params) {
    try {
      if (window.npI18n && typeof window.npI18n.t === 'function') {
        var out = window.npI18n.t(key, fallback);
        if (out) {
          if (params && typeof out === 'string') {
            Object.keys(params).forEach(function (k) {
              out = out.split('{' + k + '}').join(String(params[k]));
            });
          }
          return out;
        }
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
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">' +
      '<button type="button" id="edaficoBtnGenerate" class="btn btn-primary" style="font-size:13px;">' +
      t('radar.edafico_btn_generate', '🟫 Consultar / actualizar suelo') +
      '</button>' +
      '<label style="display:flex;flex-direction:column;gap:3px;font-size:12px;color:#5c4030;font-weight:700;">' +
      '<span>' +
      t('radar.edafico_depth', 'Profundidad') +
      '</span>' +
      '<select id="edaficoDepthSelect" style="border:1px solid #d6c7b0;border-radius:8px;padding:6px 8px;font-size:13px;font-weight:600;color:#5c4030;background:#fff;">' +
      DEPTHS.map(function (d) {
        return '<option value="' + d + '">' + d + '</option>';
      }).join('') +
      '</select>' +
      '</label>' +
      '</div>' +
      '<div id="edaficoStatusHint" style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:8px;"></div>' +
      '<div id="edaficoLiveBanner" hidden style="display:none;margin:0 0 10px;padding:8px 10px;border-radius:8px;border:1px solid #f0d9a8;background:#fffbeb;color:#92400e;font-size:12px;line-height:1.45;font-weight:600;"></div>' +
      '<div style="font-size:11px;color:#5c4030;line-height:1.45;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.75);border:1px dashed #c4a882;">' +
      ATTR +
      '</div>' +
      '</div>' +
      '<div id="edaficoMeta" style="margin-top:12px;font-size:12px;color:#475569;"></div>' +
      '<div id="edaficoCards" style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;"></div>' +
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
        ? V.renderUsdaTriangleSvg(sand, silt, clay)
        : '';
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_texture_title', 'Caracterización textural') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:#44403c;">' +
      '<div><strong>Arena</strong> ' +
      fmt(sand) +
      '%</div>' +
      '<div><strong>Limo</strong> ' +
      fmt(silt) +
      '%</div>' +
      '<div><strong>Arcilla</strong> ' +
      fmt(clay) +
      '%</div>' +
      '<div><strong>USDA</strong> ' +
      classUsda +
      normNote +
      '</div></div>' +
      '<div style="margin-top:10px;height:12px;border-radius:999px;overflow:hidden;display:flex;background:#f5f5f4;">' +
      bar(sand, '#eab308') +
      bar(silt, '#a8a29e') +
      bar(clay, '#a16207') +
      '</div>' +
      '<div style="font-size:10px;color:#a8a29e;margin-top:6px;">Amarillo arena · gris limo · café arcilla · punto azul = suelo estimado</div>' +
      triangle +
      '<div style="font-size:11px;color:#78716c;margin-top:8px;line-height:1.45;">' +
      t(
        'radar.edafico_texture_note',
        'Triángulo USDA (12 clases) con la misma geometría de «Agua en suelo y textura». Valores SoilGrids originales en tarjetas; el triángulo usa fracciones normalizadas a 100%.'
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
      derived =
        '<div style="margin-top:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;font-size:12px;">' +
        metric('CC estimada', fmt(hyd.cc_vol_pct) + ' % vol.') +
        metric('PMP estimado', fmt(hyd.pmp_vol_pct) + ' % vol.') +
        metric('Agua útil', fmt(hyd.au_vol_pct) + ' % vol.') +
        metric('Lámina CC', fmt(hyd.lamina_cc_mm, 1) + ' mm') +
        metric('Lámina PMP', fmt(hyd.lamina_pmp_mm, 1) + ' mm') +
        metric('Lámina útil', fmt(hyd.lamina_au_mm, 1) + ' mm') +
        metric('Vol. CC', fmt(hyd.m3_ha_cc, 1) + ' m³/ha') +
        metric('Vol. útil', fmt(hyd.m3_ha_au, 1) + ' m³/ha') +
        metric('Útil humedecido', (m3Wet != null ? fmt(m3Wet, 1) : '—') + ' m³') +
        '</div>' +
        '<div style="margin-top:8px;font-size:11px;color:#78716c;line-height:1.45;">' +
        'Derivados NutriPlant PRO (CC − PMP). PMP = 1500 kPa. Sin corrección extra por fragmentos gruesos (evita doble conteo; wv SoilGrids se trata como % volumétrico del suelo). ' +
        'Capacidad potencial — no es humedad actual ni riego inmediato.' +
        '</div>';
    }
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px;margin-bottom:8px;">' +
      '<div style="font-weight:700;color:#5c4030;">' +
      t('radar.edafico_water_title', 'Caracterización y almacenamiento hídrico') +
      '</div>' +
      '<label style="font-size:12px;color:#5c4030;font-weight:600;">CC de referencia ' +
      '<select id="edaficoCcRef" style="margin-left:6px;border:1px solid #d6c7b0;border-radius:8px;padding:5px 8px;">' +
      '<option value="33"' +
      (waterCcRef() === '33' ? ' selected' : '') +
      '>33 kPa</option>' +
      '<option value="10"' +
      (waterCcRef() === '10' ? ' selected' : '') +
      '>10 kPa</option>' +
      '</select></label></div>' +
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

  function rootControls() {
    return {
      rootCm: Number((document.getElementById('edaficoRootCm') || {}).value) || 60,
      wetPct: Number((document.getElementById('edaficoWetPct') || {}).value) || 100,
      depletePct: Number((document.getElementById('edaficoDepletePct') || {}).value) || 50,
      ccRef: waterCcRef()
    };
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
          L.depth +
          '</td><td style="padding:4px 6px;text-align:right;">' +
          fmt(L.used_cm, 1) +
          '</td><td style="padding:4px 6px;text-align:right;">' +
          fmt(L.lamina_au_mm, 1) +
          '</td></tr>'
        );
      })
      .join('');
    var easyLo = root.lamina_au_mm * 0.4;
    var easyHi = root.lamina_au_mm * 0.6;
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_root_title', 'Almacenamiento hídrico en zona radicular') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px;font-size:12px;color:#5c4030;">' +
      '<label>Prof. radicular (cm)<br><input id="edaficoRootCm" type="number" min="5" max="200" step="5" value="' +
      ctrl.rootCm +
      '" style="width:90px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;"></label>' +
      '<label>Superficie (ha)<br><input id="edaficoAreaHa" type="number" step="0.01" value="' +
      fmt(cache.area_ha, 2) +
      '" disabled style="width:100px;border:1px solid #e7ddd0;border-radius:8px;padding:6px;background:#fafaf9;"></label>' +
      '<label>Sup. humedecida (%)<br><input id="edaficoWetPct" type="number" min="1" max="100" step="1" value="' +
      ctrl.wetPct +
      '" style="width:90px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;"></label>' +
      '<label>Agotamiento permisible (% AU)<br><input id="edaficoDepletePct" type="number" min="5" max="95" step="5" value="' +
      ctrl.depletePct +
      '" style="width:90px;border:1px solid #d6c7b0;border-radius:8px;padding:6px;"></label>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:12px;">' +
      metric('Agua a CC', fmt(root.lamina_cc_mm, 1) + ' mm · ' + fmt(root.m3_ha_cc, 1) + ' m³/ha') +
      metric('Agua a PMP', fmt(root.lamina_pmp_mm, 1) + ' mm · ' + fmt(root.m3_ha_pmp, 1) + ' m³/ha') +
      metric('Agua útil total', fmt(root.lamina_au_mm, 1) + ' mm · ' + fmt(root.m3_ha_au, 1) + ' m³/ha') +
      metric(
        'Fácilmente aprovechable',
        fmt(root.lamina_easy_mm, 1) + ' mm · ' + fmt(root.m3_ha_easy, 1) + ' m³/ha'
      ) +
      metric('Útil en proyecto (humedecido)', fmt(root.m3_project_au, 1) + ' m³') +
      metric('Fácil en proyecto (humedecido)', fmt(root.m3_project_easy, 1) + ' m³') +
      '</div>' +
      '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;font-size:12px;color:#166534;">' +
      'Zona objetivo ilustrativa 40–60% del AU (editable vía agotamiento): ~' +
      fmt(easyLo, 1) +
      '–' +
      fmt(easyHi, 1) +
      ' mm. No es recomendación universal.' +
      '</div>' +
      '<div style="overflow:auto;margin-top:10px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr>' +
      '<th style="text-align:left;padding:4px 6px;">Estrato</th><th style="text-align:right;padding:4px 6px;">Usado (cm)</th><th style="text-align:right;padding:4px 6px;">AU (mm)</th>' +
      '</tr></thead><tbody>' +
      layerRows +
      '</tbody></table></div>' +
      '<div style="margin-top:8px;font-size:11px;color:#78716c;line-height:1.45;">' +
      root.note +
      ' Suma ponderada por espesor real de cada estrato (no promedio simple).</div></div>';

    ['edaficoRootCm', 'edaficoWetPct', 'edaficoDepletePct'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el._edaficoBound) {
        el._edaficoBound = true;
        el.addEventListener('change', function () {
          renderAll(window.__nutriplantRadarEdaficoCache || null);
        });
        el.addEventListener('input', function () {
          /* debounce ligero vía change principal; input solo para root live */
          if (id === 'edaficoRootCm') renderRootZone(window.__nutriplantRadarEdaficoCache || null);
        });
      }
    });
  }

  function profileVarKey() {
    var el = document.getElementById('edaficoProfileVar');
    return (el && el.value) || 'phh2o';
  }

  function renderProfile(cache) {
    var wrap = document.getElementById('edaficoProfile');
    if (!wrap) return;
    if (!cache || !cache.by_depth) {
      wrap.innerHTML = '';
      return;
    }
    var V = viz();
    var key = profileVarKey();
    var labels = {
      phh2o: 'pH',
      cec: 'CIC',
      soc: 'Carbono orgánico',
      om: 'MO estimada',
      nitrogen: 'Nitrógeno total',
      cn: 'C/N',
      sand: 'Arena',
      silt: 'Limo',
      clay: 'Arcilla',
      bdod: 'Densidad aparente',
      cfvo: 'Fragmentos gruesos',
      cc33: 'CC 33 kPa',
      cc10: 'CC 10 kPa',
      pmp: 'PMP 1500 kPa',
      au33: 'Agua útil (33–1500)',
      au10: 'Agua útil (10–1500)'
    };
    var opts = Object.keys(labels)
      .map(function (k) {
        return '<option value="' + k + '"' + (k === key ? ' selected' : '') + '>' + labels[k] + '</option>';
      })
      .join('');

    var totalMm = 2000;
    var strata = DEPTHS.map(function (d) {
      var mm = (V && V.DEPTH_MM[d]) || 100;
      var v = V ? V.propValueAtDepth(cache, d, key) : null;
      var q = V ? V.propQuantilesAtDepth(cache, d, key) : null;
      return { depth: d, mm: mm, v: v, q: q, hPct: (mm / totalMm) * 100 };
    });
    var finite = strata.filter(function (x) {
      return x.v != null;
    });
    var min = 0;
    var max = 1;
    if (finite.length) {
      min = Math.min.apply(
        null,
        finite.map(function (x) {
          return x.v;
        })
      );
      max = Math.max.apply(
        null,
        finite.map(function (x) {
          return x.v;
        })
      );
      var pad = Math.max(0.15 * (max - min || 1), Math.abs(max) * 0.05 || 0.2);
      min -= pad;
      max += pad;
    }

    var soilCol =
      '<div style="width:56px;border-radius:8px;overflow:hidden;border:1px solid #d6c7b0;background:linear-gradient(180deg,#c4a574,#8b5e3c,#5c4030);">' +
      strata
        .map(function (s, idx) {
          return (
            '<div title="' +
            s.depth +
            '" style="height:' +
            Math.max(18, s.hPct * 2.2) +
            'px;border-bottom:1px solid rgba(255,255,255,0.25);opacity:' +
            (0.55 + idx * 0.07) +
            ';"></div>'
          );
        })
        .join('') +
      '</div>';

    var bars = strata
      .map(function (x) {
        var pct = x.v == null || max === min ? 0 : ((x.v - min) / (max - min)) * 100;
        var qtxt =
          x.q && x.q.q05 != null && x.q.q95 != null
            ? 'Q05–Q95: ' + fmt(x.q.q05) + ' – ' + fmt(x.q.q95)
            : '';
        return (
          '<div style="display:flex;align-items:center;gap:8px;margin:3px 0;min-height:' +
          Math.max(18, x.hPct * 2.2) +
          'px;">' +
          '<div style="width:72px;font-size:11px;color:#78716c;">' +
          x.depth +
          '</div>' +
          '<div style="flex:1;background:#f5f5f4;border-radius:6px;height:14px;overflow:hidden;">' +
          '<div style="width:' +
          (x.v == null ? 0 : Math.max(3, pct)) +
          '%;height:100%;background:linear-gradient(90deg,#78716c,#57534e);"></div></div>' +
          '<div style="width:110px;text-align:right;font-size:11px;color:#44403c;"><strong>' +
          (x.v == null ? '—' : fmt(x.v)) +
          '</strong><div style="color:#a8a29e;font-size:10px;">' +
          qtxt +
          '</div></div></div>'
        );
      })
      .join('');

    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
      '<div style="font-weight:700;color:#5c4030;">' +
      t('radar.edafico_profile_title', 'Perfil vertical del suelo') +
      '</div>' +
      '<label style="font-size:12px;font-weight:600;color:#5c4030;">Variable ' +
      '<select id="edaficoProfileVar" style="margin-left:6px;border:1px solid #d6c7b0;border-radius:8px;padding:5px 8px;">' +
      opts +
      '</select></label></div>' +
      '<div style="display:flex;gap:12px;align-items:stretch;">' +
      soilCol +
      '<div style="flex:1;">' +
      bars +
      '</div></div>' +
      '<div style="font-size:11px;color:#78716c;margin-top:8px;">Estratos a escala de espesor real (0–200 cm). Escala gráfica relativa a la variable elegida (sin exagerar diferencias pequeñas).</div></div>';

    var sel = document.getElementById('edaficoProfileVar');
    if (sel && !sel._edaficoBound) {
      sel._edaficoBound = true;
      sel.addEventListener('change', function () {
        renderProfile(window.__nutriplantRadarEdaficoCache || null);
      });
    }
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
      return;
    }
    var pix = cache.pixels_intersecting != null ? cache.pixels_intersecting : cache.pixels_approx;
    var areaHa = Number(cache.area_ha) || 0;
    var pixAreaHa = ((cache.resolution_m || 250) * (cache.resolution_m || 250)) / 10000;
    var coverPct =
      pix != null && areaHa > 0 && pixAreaHa > 0
        ? Math.min(100, (Number(pix) * pixAreaHa * 100) / areaHa)
        : null;
    wrap.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;">' +
      '<span><strong>Fuente:</strong> ' +
      (cache.source || 'SoilGrids') +
      '</span>' +
      '<span><strong>Método:</strong> ' +
      (cache.method || 'WCS') +
      '</span>' +
      '<span><strong>Consulta:</strong> ' +
      (cache.queried_at ? String(cache.queried_at).replace('T', ' ').slice(0, 19) : '—') +
      '</span>' +
      '<span><strong>Área:</strong> ' +
      fmt(cache.area_ha, 2) +
      ' ha</span>' +
      '<span><strong>Píxeles usados:</strong> ' +
      (pix != null ? pix : '—') +
      '</span>' +
      '<span><strong>Cobertura est.:</strong> ' +
      (coverPct != null ? fmt(coverPct, 0) + '%' : '—') +
      '</span>' +
      '<span><strong>Resolución:</strong> ~' +
      (cache.resolution_m || 250) +
      ' m</span>' +
      (extra ? '<span style="color:#a16207;">' + extra + '</span>' : '') +
      '</div>' +
      '<div style="margin-top:6px;font-size:11px;color:#78716c;">Agregación = mediana de píxeles WCS que intersectan el polígono (o vecinos válidos si el predio cae en hueco Homolosine). NoData oficial −32768.</div>';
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
    var depth = selectedDepth();
    renderMeta(cache, opts && opts.extra);
    renderCards(cache, depth);
    renderTexture(cache, depth);
    renderWater(cache, depth);
    renderRootZone(cache);
    renderProfile(cache);
    renderNotes(cache);
  }

  async function callApi(action, force) {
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
      body: JSON.stringify({
        action: action,
        project_id: projectId,
        force: !!force
      })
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
      });
    }
    refreshStatus();
  }

  window.createRadarEdaficoHTML = createRadarEdaficoHTML;
  window.initRadarEdafico = initRadarEdafico;
  window.refreshRadarEdaficoStatus = refreshStatus;
})();
