/**
 * Radar Edáfico — visualización y derivados NutriPlant PRO (cliente).
 * Triángulo USDA (misma geometría que agua-disponible-textura-suelo-free.html).
 * Cálculos hídricos locales sobre caché SoilGrids; no consulta al proveedor.
 */
(function (global) {
  'use strict';

  var VAN_BEMMELEN = 1.724;

  var DEPTH_MM = {
    '0-5cm': 50,
    '5-15cm': 100,
    '15-30cm': 150,
    '30-60cm': 300,
    '60-100cm': 400,
    '100-200cm': 1000
  };

  var DEPTH_TOP_CM = {
    '0-5cm': 0,
    '5-15cm': 5,
    '15-30cm': 15,
    '30-60cm': 30,
    '60-100cm': 60,
    '100-200cm': 100
  };

  var DEPTH_BOT_CM = {
    '0-5cm': 5,
    '5-15cm': 15,
    '15-30cm': 30,
    '30-60cm': 60,
    '60-100cm': 100,
    '100-200cm': 200
  };

  var BL = { x: 70, y: 420 };
  var BR = { x: 470, y: 420 };
  var TP = { x: 270, y: 70 };

  var USDA_PTS_CSS = [
    [0.55, 0, 0.45],
    [0.6, 0.4, 0],
    [0.35, 0, 0.65],
    [0.35, 0.2, 0.45],
    [0.4, 0.15, 0.45],
    [0.4, 0.4, 0.2],
    [0.4, 0.6, 0],
    [0.2, 0, 0.8],
    [0.2, 0.275, 0.525],
    [0.275, 0.275, 0.45],
    [0.275, 0.5, 0.225],
    [0.275, 0.525, 0.2],
    [0.275, 0.725, 0],
    [0.15, 0, 0.85],
    [0.1, 0, 0.9],
    [0.075, 0.4, 0.525],
    [0.075, 0.5, 0.425],
    [0.125, 0.8, 0.075],
    [0.125, 0.875, 0],
    [0, 0.15, 0.85],
    [0, 0.3, 0.7],
    [0, 0.5, 0.5],
    [0, 0.8, 0.2],
    [1, 0, 0],
    [0, 0, 1],
    [0, 1, 0]
  ];

  var USDA_REGIONS = [
    { key: 'Cl', label: 'Arcilla', labelEn: 'Clay', ix: [23, 0, 4, 5, 1], fill: '#ebb0b0', fz: 8 },
    { key: 'SiCl', label: 'Arcilloso limoso', labelEn: 'Silty clay', ix: [1, 5, 6], fill: '#d9cee8', fz: 9 },
    { key: 'SaCl', label: 'Arcilloso arenoso', labelEn: 'Sandy clay', ix: [0, 2, 3, 4], fill: '#6f7a82', fz: 8 },
    { key: 'ClLo', label: 'Franco arcilloso', labelEn: 'Clay loam', ix: [4, 3, 9, 10, 11, 5], fill: '#d4a068', fz: 8 },
    { key: 'SiClLo', label: 'Franco arcilloso limoso', labelEn: 'Silty clay loam', ix: [5, 11, 12, 6], fill: '#a8cce4', fz: 8 },
    { key: 'SaClLo', label: 'Franco arcillo arenoso', labelEn: 'Sandy clay loam', ix: [2, 7, 8, 9, 3], fill: '#a8b8cc', fz: 8 },
    { key: 'Lo', label: 'Franco', labelEn: 'Loam', ix: [9, 8, 15, 16, 10], fill: '#e6ddc8', fz: 8 },
    { key: 'SiLo', label: 'Franco limoso', labelEn: 'Silt loam', ix: [10, 16, 21, 22, 17, 18, 12, 11], fill: '#bfe4bc', fz: 8 },
    { key: 'SaLo', label: 'Franco arenoso', labelEn: 'Sandy loam', ix: [7, 13, 20, 21, 16, 15, 8], fill: '#d4cce8', fz: 8 },
    { key: 'Si', label: 'Limo', labelEn: 'Silt', ix: [17, 22, 25, 18], fill: '#f7f4c8', fz: 8 },
    { key: 'LoSa', label: 'Arena franca', labelEn: 'Loamy sand', ix: [13, 14, 19, 20], fill: '#e4d4a8', fz: 8 },
    { key: 'Sa', label: 'Arena', labelEn: 'Sand', ix: [14, 24, 19], fill: '#f2a848', fz: 9 }
  ];

  function round4(n) {
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 10000) / 10000;
  }

  function xyBar(sand, silt, clay) {
    var ns = sand / 100;
    var ni = silt / 100;
    var nc = clay / 100;
    return { x: ns * BL.x + ni * BR.x + nc * TP.x, y: ns * BL.y + ni * BR.y + nc * TP.y };
  }

  function cssXY(row) {
    return xyBar(row[2] * 100, row[1] * 100, row[0] * 100);
  }

  function polyPath(ix) {
    var d = '';
    for (var i = 0; i < ix.length; i++) {
      var p = cssXY(USDA_PTS_CSS[ix[i]]);
      d += (i ? ' L ' : 'M ') + p.x + ',' + p.y;
    }
    return d + ' Z';
  }

  function polyCentroid(ix) {
    var v = ix.map(function (j) {
      return cssXY(USDA_PTS_CSS[j]);
    });
    var a = 0;
    var cx = 0;
    var cy = 0;
    var n = v.length;
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n;
      var cross = v[i].x * v[j].y - v[j].x * v[i].y;
      a += cross;
      cx += (v[i].x + v[j].x) * cross;
      cy += (v[i].y + v[j].y) * cross;
    }
    a *= 0.5;
    if (Math.abs(a) < 1e-9) return { x: v[0].x, y: v[0].y };
    return { x: cx / (6 * a), y: cy / (6 * a) };
  }

  function pointInPoly(pt, verts) {
    var x = pt.x;
    var y = pt.y;
    var ins = false;
    for (var i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      var xi = verts[i].x;
      var yi = verts[i].y;
      var xj = verts[j].x;
      var yj = verts[j].y;
      var inter = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (inter) ins = !ins;
    }
    return ins;
  }

  function classifyUSDA(sand, silt, clay) {
    if (![sand, silt, clay].every(function (v) {
      return Number.isFinite(v);
    }))
      return null;
    var sum = sand + silt + clay;
    if (sum <= 0) return null;
    var s = (sand / sum) * 100;
    var si = (silt / sum) * 100;
    var c = (clay / sum) * 100;
    var pt = xyBar(s, si, c);
    for (var r = 0; r < USDA_REGIONS.length; r++) {
      var reg = USDA_REGIONS[r];
      var verts = reg.ix.map(function (j) {
        return cssXY(USDA_PTS_CSS[j]);
      });
      if (pointInPoly(pt, verts)) return reg.label;
    }
    var best = USDA_REGIONS[0].label;
    var bd = Infinity;
    for (var k = 0; k < USDA_REGIONS.length; k++) {
      var cen = polyCentroid(USDA_REGIONS[k].ix);
      var d = (cen.x - pt.x) * (cen.x - pt.x) + (cen.y - pt.y) * (cen.y - pt.y);
      if (d < bd) {
        bd = d;
        best = USDA_REGIONS[k].label;
      }
    }
    return best;
  }

  function renderUsdaTriangleSvg(sand, silt, clay, opts) {
    var o = opts || {};
    var sum = sand + silt + clay;
    if (!(sum > 0)) return '';
    var sN = (sand / sum) * 100;
    var siN = (silt / sum) * 100;
    var cN = (clay / sum) * 100;
    var pt = xyBar(sN, siN, cN);
    var className = classifyUSDA(sN, siN, cN);
    var regions = '';
    for (var i = 0; i < USDA_REGIONS.length; i++) {
      var reg = USDA_REGIONS[i];
      var active = reg.label === className;
      var cen = polyCentroid(reg.ix);
      regions +=
        '<path d="' +
        polyPath(reg.ix) +
        '" fill="' +
        reg.fill +
        '" fill-opacity="' +
        (active ? '0.95' : '0.55') +
        '" stroke="' +
        (active ? '#5c4030' : '#8a7a68') +
        '" stroke-width="' +
        (active ? '2.2' : '0.7') +
        '"/>';
      regions +=
        '<text x="' +
        cen.x +
        '" y="' +
        cen.y +
        '" text-anchor="middle" dominant-baseline="middle" font-size="' +
        (active ? reg.fz + 1 : reg.fz) +
        '" fill="#3f3a34" font-weight="' +
        (active ? '700' : '500') +
        '" opacity="' +
        (active ? '1' : '0.75') +
        '">' +
        (o.en ? reg.labelEn : reg.label) +
        '</text>';
    }
    var outline =
      '<path d="M ' +
      BL.x +
      ',' +
      BL.y +
      ' L ' +
      BR.x +
      ',' +
      BR.y +
      ' L ' +
      TP.x +
      ',' +
      TP.y +
      ' Z" fill="none" stroke="#5c4030" stroke-width="1.4"/>';
    var labels =
      '<text x="' +
      BL.x +
      '" y="' +
      (BL.y + 22) +
      '" text-anchor="middle" font-size="11" fill="#5c4030" font-weight="700">Arena</text>' +
      '<text x="' +
      BR.x +
      '" y="' +
      (BR.y + 22) +
      '" text-anchor="middle" font-size="11" fill="#5c4030" font-weight="700">Limo</text>' +
      '<text x="' +
      TP.x +
      '" y="' +
      (TP.y - 12) +
      '" text-anchor="middle" font-size="11" fill="#5c4030" font-weight="700">Arcilla</text>';
    var marker =
      '<circle cx="' +
      pt.x +
      '" cy="' +
      pt.y +
      '" r="7" fill="#1d4ed8" stroke="#fff" stroke-width="2"/>' +
      '<circle cx="' +
      pt.x +
      '" cy="' +
      pt.y +
      '" r="2.5" fill="#fff"/>';

    return (
      '<div class="edafico-usda-wrap" style="max-width:520px;margin:10px auto 0;">' +
      '<svg viewBox="40 40 480 420" width="100%" height="auto" role="img" aria-label="Triángulo textural USDA">' +
      regions +
      outline +
      labels +
      marker +
      '</svg>' +
      '<div style="text-align:center;font-size:12px;color:#44403c;margin-top:6px;">' +
      '<strong>' +
      (className || '—') +
      '</strong> · Arena ' +
      sN.toFixed(1) +
      '% · Limo ' +
      siN.toFixed(1) +
      '% · Arcilla ' +
      cN.toFixed(1) +
      '%' +
      '</div></div>'
    );
  }

  function omFromSoc(socPct) {
    if (!Number.isFinite(socPct)) return null;
    return round4(socPct * VAN_BEMMELEN);
  }

  function cnRatio(socPct, nPct) {
    if (!Number.isFinite(socPct) || !Number.isFinite(nPct) || nPct <= 0) return null;
    return round4(socPct / nPct);
  }

  /**
   * SoilGrids wv* ≈ % volumétrico del suelo (producto publicado).
   * No se aplica corrección extra por cfvo para evitar doble conteo.
   */
  function layerHydraulics(props, depthKey, ccRef) {
    if (!props) return null;
    var ccKey = ccRef === '10' || ccRef === 10 || ccRef === 'wv0010' ? 'wv0010' : 'wv0033';
    var cc = props[ccKey] && Number(props[ccKey].q50);
    var pmp = props.wv1500 && Number(props.wv1500.q50);
    if (!Number.isFinite(cc) || !Number.isFinite(pmp)) return null;
    var au = Math.max(0, cc - pmp);
    var thickMm = DEPTH_MM[depthKey] || 0;
    var lamCc = (cc / 100) * thickMm;
    var lamPmp = (pmp / 100) * thickMm;
    var lamAu = (au / 100) * thickMm;
    return {
      depth: depthKey,
      thickness_mm: thickMm,
      cc_vol_pct: round4(cc),
      pmp_vol_pct: round4(pmp),
      au_vol_pct: round4(au),
      lamina_cc_mm: round4(lamCc),
      lamina_pmp_mm: round4(lamPmp),
      lamina_au_mm: round4(lamAu),
      m3_ha_cc: round4(lamCc * 10),
      m3_ha_au: round4(lamAu * 10),
      cc_ref: ccKey,
      cfvo_correction_applied: false
    };
  }

  function rootZoneStorage(cache, opts) {
    var o = opts || {};
    var rootCm = Math.max(1, Math.min(200, Number(o.rootCm) || 60));
    var areaHa = Math.max(0, Number(o.areaHa) || (cache && cache.area_ha) || 0);
    var wetFrac = Math.max(1, Math.min(100, Number(o.wetPct) || 100)) / 100;
    var deplete = Math.max(5, Math.min(95, Number(o.depletePct) || 50)) / 100;
    var ccRef = o.ccRef === '10' ? '10' : '33';
    var depths = Object.keys(DEPTH_MM);
    var layers = [];
    var sumCc = 0;
    var sumPmp = 0;
    var sumAu = 0;

    for (var i = 0; i < depths.length; i++) {
      var d = depths[i];
      var top = DEPTH_TOP_CM[d];
      var bot = DEPTH_BOT_CM[d];
      if (rootCm <= top) continue;
      var usedBot = Math.min(rootCm, bot);
      var usedCm = usedBot - top;
      if (usedCm <= 0) continue;
      var fullMm = DEPTH_MM[d];
      var usedMm = usedCm * 10;
      var frac = usedMm / fullMm;
      var block = cache && cache.by_depth && cache.by_depth[d];
      var hyd = layerHydraulics(block && block.properties, d, ccRef);
      if (!hyd) continue;
      var lamCc = hyd.lamina_cc_mm * frac;
      var lamPmp = hyd.lamina_pmp_mm * frac;
      var lamAu = hyd.lamina_au_mm * frac;
      sumCc += lamCc;
      sumPmp += lamPmp;
      sumAu += lamAu;
      layers.push({
        depth: d,
        used_cm: round4(usedCm),
        lamina_cc_mm: round4(lamCc),
        lamina_pmp_mm: round4(lamPmp),
        lamina_au_mm: round4(lamAu)
      });
    }

    var easy = sumAu * deplete;
    return {
      root_cm: rootCm,
      area_ha: round4(areaHa),
      wet_frac: wetFrac,
      deplete_frac: deplete,
      cc_ref: ccRef,
      layers: layers,
      lamina_cc_mm: round4(sumCc),
      lamina_pmp_mm: round4(sumPmp),
      lamina_au_mm: round4(sumAu),
      lamina_easy_mm: round4(easy),
      m3_ha_cc: round4(sumCc * 10),
      m3_ha_pmp: round4(sumPmp * 10),
      m3_ha_au: round4(sumAu * 10),
      m3_ha_easy: round4(easy * 10),
      m3_project_cc: round4(sumCc * 10 * areaHa * wetFrac),
      m3_project_au: round4(sumAu * 10 * areaHa * wetFrac),
      m3_project_easy: round4(easy * 10 * areaHa * wetFrac),
      note:
        'Capacidades potenciales de almacenamiento (SoilGrids + NutriPlant). No representan humedad actual ni dosis de riego inmediata.'
    };
  }

  function buildClientInterpretations(cache, depth, root) {
    var notes = [];
    var block = cache && cache.by_depth && cache.by_depth[depth];
    var p = (block && block.properties) || {};
    var tex = block && block.derived && block.derived.texture;
    var ph = p.phh2o && p.phh2o.q50;
    var cec = p.cec && p.cec.q50;
    var soc = p.soc && p.soc.q50;
    var n = p.nitrogen && p.nitrogen.q50;
    var om = omFromSoc(soc);
    var cn = cnRatio(soc, n);

    notes.push(
      'Los valores SoilGrids son predictivos (~250 m). Los indicadores MO, C/N, agua útil y láminas son derivados NutriPlant PRO.'
    );

    if (Number.isFinite(ph)) {
      if (ph < 5.5) notes.push('Reacción ácida estimada (pH ' + ph + '): posible limitante para algunos cultivos; confirmar en laboratorio.');
      else if (ph > 7.8)
        notes.push('Reacción alcalina estimada (pH ' + ph + '): vigilar micronutrientes; confirmar en laboratorio.');
      else notes.push('Reacción del suelo estimada en rango moderado (pH ' + ph + ').');
    }
    if (Number.isFinite(cec)) {
      if (cec < 10) notes.push('CIC estimada baja (' + cec + ' cmol(+)/kg): menor reserva de bases.');
      else if (cec > 25) notes.push('CIC estimada alta (' + cec + ' cmol(+)/kg): buena retención de nutrientes a pH 7 (estimación).');
      else notes.push('CIC estimada intermedia (' + cec + ' cmol(+)/kg).');
    }
    if (Number.isFinite(om)) {
      notes.push(
        'MO estimada (Van Bemmelen ×1.724): ~' +
          om +
          '%. Es un rango orientativo; en frutales y con el tiempo el estado del suelo puede cambiar. No equivale a un análisis de MO de laboratorio.'
      );
    }
    if (Number.isFinite(cn)) {
      if (cn > 20) notes.push('Relación C/N estimada alta (~' + cn + '): mineralización de N potencialmente más lenta.');
      else if (cn < 10) notes.push('Relación C/N estimada baja (~' + cn + ').');
      else notes.push('Relación C/N estimada ~' + cn + '.');
    }
    if (tex && tex.class_usda) notes.push('Clase textural USDA estimada: ' + tex.class_usda + '.');

    // Cambio textural con profundidad
    var classes = [];
    Object.keys(DEPTH_MM).forEach(function (d) {
      var t2 = cache.by_depth[d] && cache.by_depth[d].derived && cache.by_depth[d].derived.texture;
      if (t2 && t2.class_usda) classes.push(t2.class_usda);
    });
    var uniq = classes.filter(function (v, i, a) {
      return a.indexOf(v) === i;
    });
    if (uniq.length > 1) {
      notes.push('La textura estimada cambia con la profundidad (' + uniq.join(' → ') + '). Revisar zona radicular efectiva.');
    }

    if (root && Number.isFinite(root.lamina_au_mm)) {
      notes.push(
        'Almacenamiento útil estimado en ' +
          root.root_cm +
          ' cm de profundidad radicular: ~' +
          root.lamina_au_mm +
          ' mm (~' +
          root.m3_ha_au +
          ' m³/ha). Referencia potencial, no humedad actual.'
      );
    }

    notes.push(
      'No diagnosticar compactación, drenaje, disponibilidad nutrimental ni fertilización solo con estas estimaciones. Preferir laboratorio y criterio local.'
    );
    return notes;
  }

  function propValueAtDepth(cache, depth, key) {
    var block = cache && cache.by_depth && cache.by_depth[depth];
    var props = (block && block.properties) || {};
    if (key === 'om') {
      var soc = props.soc && props.soc.q50;
      return omFromSoc(soc);
    }
    if (key === 'cn') {
      return cnRatio(props.soc && props.soc.q50, props.nitrogen && props.nitrogen.q50);
    }
    if (key === 'cc10') return props.wv0010 && props.wv0010.q50;
    if (key === 'cc33') return props.wv0033 && props.wv0033.q50;
    if (key === 'pmp') return props.wv1500 && props.wv1500.q50;
    if (key === 'au10') {
      var a = props.wv0010 && props.wv0010.q50;
      var b = props.wv1500 && props.wv1500.q50;
      return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, a - b) : null;
    }
    if (key === 'au33') {
      var a2 = props.wv0033 && props.wv0033.q50;
      var b2 = props.wv1500 && props.wv1500.q50;
      return Number.isFinite(a2) && Number.isFinite(b2) ? Math.max(0, a2 - b2) : null;
    }
    return props[key] && props[key].q50;
  }

  function propQuantilesAtDepth(cache, depth, key) {
    var block = cache && cache.by_depth && cache.by_depth[depth];
    var props = (block && block.properties) || {};
    var map = {
      om: 'soc',
      cn: null,
      cc10: 'wv0010',
      cc33: 'wv0033',
      pmp: 'wv1500',
      au10: null,
      au33: null
    };
    var src = map[key] != null ? map[key] : key;
    if (!src || !props[src]) return null;
    if (key === 'om') {
      return {
        q05: omFromSoc(props.soc.q05),
        q50: omFromSoc(props.soc.q50),
        q95: omFromSoc(props.soc.q95)
      };
    }
    return { q05: props[src].q05, q50: props[src].q50, q95: props[src].q95 };
  }

  function fmtN(n, digits) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    var d = digits != null ? digits : 2;
    return Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: 0 });
  }

  /**
   * HTML estático para reporte PDF / Admin (misma info que Dashboard, sin controles).
   * opts: { depth, rootCm, wetPct, depletePct, ccRef, escapeHtml }
   */
  function renderStaticReportHTML(cache, opts) {
    if (!cache || !cache.by_depth) return '';
    var o = opts || {};
    var esc =
      typeof o.escapeHtml === 'function'
        ? o.escapeHtml
        : function (s) {
            return String(s == null ? '' : s)
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;');
          };
    var depth = o.depth || '0-5cm';
    if (!cache.by_depth[depth]) {
      var keys = Object.keys(cache.by_depth);
      depth = keys[0] || depth;
    }
    var block = cache.by_depth[depth] || {};
    var props = block.properties || {};
    var tex = (block.derived && block.derived.texture) || {};
    var sand = tex.sand != null ? tex.sand : props.sand && props.sand.q50;
    var silt = tex.silt != null ? tex.silt : props.silt && props.silt.q50;
    var clay = tex.clay != null ? tex.clay : props.clay && props.clay.q50;
    var om = omFromSoc(props.soc && props.soc.q50);
    var cn = cnRatio(props.soc && props.soc.q50, props.nitrogen && props.nitrogen.q50);
    var hyd = layerHydraulics(props, depth, o.ccRef === '10' ? '10' : '33');
    var root = rootZoneStorage(cache, {
      rootCm: o.rootCm || 60,
      areaHa: cache.area_ha,
      wetPct: o.wetPct != null ? o.wetPct : 100,
      depletePct: o.depletePct != null ? o.depletePct : 50,
      ccRef: o.ccRef === '10' ? '10' : '33'
    });
    var notes = buildClientInterpretations(cache, depth, root);

    function card(label, value, unit, sub) {
      return (
        '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:10px;padding:10px 12px;">' +
        '<div style="font-size:11px;color:#78716c;font-weight:600;">' +
        esc(label) +
        '</div>' +
        '<div style="font-size:18px;font-weight:700;color:#44403c;line-height:1.15;margin-top:2px;">' +
        esc(value) +
        (unit
          ? ' <span style="font-size:11px;font-weight:600;color:#78716c;">' + esc(unit) + '</span>'
          : '') +
        '</div>' +
        (sub ? '<div style="font-size:10px;color:#a8a29e;margin-top:4px;">' + esc(sub) + '</div>' : '') +
        '</div>'
      );
    }

    function qSub(p) {
      if (!p || p.q05 == null || p.q95 == null) return '';
      return 'Q05–Q95: ' + fmtN(p.q05) + ' – ' + fmtN(p.q95);
    }

    var cards = '';
    [
      ['pH en agua', props.phh2o, 'pH'],
      ['CIC a pH 7', props.cec, 'cmol(+)/kg'],
      ['Carbono orgánico', props.soc, '%'],
      ['MO estimada', om != null ? { q50: om } : null, '%', 'NutriPlant · SOC × 1.724'],
      ['Nitrógeno total', props.nitrogen, '%'],
      ['C/N', cn != null ? { q50: cn } : null, '', 'NutriPlant · SOC / N'],
      ['Densidad aparente', props.bdod, 'g/cm³'],
      ['Fragmentos gruesos', props.cfvo, '% vol.'],
      ['Arena', props.sand, '%'],
      ['Limo', props.silt, '%'],
      ['Arcilla', props.clay, '%']
    ].forEach(function (row) {
      var p = row[1];
      if (!p || p.q50 == null) return;
      cards += card(row[0], fmtN(p.q50, row[0] === 'C/N' ? 1 : 2), row[2] || '', row[3] || qSub(p));
    });

    var triangle =
      Number.isFinite(sand) && Number.isFinite(silt) && Number.isFinite(clay)
        ? renderUsdaTriangleSvg(sand, silt, clay)
        : '';

    var depthKeys = ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'];
    var thC = 'text-align:center;padding:6px 8px;font-weight:700;white-space:nowrap;';
    var tdC = 'text-align:center;padding:6px 8px;';
    var totalMm = 2000;
    var soilCol =
      '<div style="width:40px;flex-shrink:0;border-radius:8px;overflow:hidden;border:1px solid #d6c7b0;background:linear-gradient(180deg,#c4a574,#8b5e3c,#5c4030);">' +
      depthKeys
        .map(function (d, idx) {
          var mm = DEPTH_MM[d] || 100;
          return (
            '<div title="' +
            d +
            '" style="height:' +
            Math.max(12, (mm / totalMm) * 100 * 1.2) +
            'px;border-bottom:1px solid rgba(255,255,255,0.25);opacity:' +
            (0.55 + idx * 0.07) +
            ';"></div>'
          );
        })
        .join('') +
      '</div>';
    var tableHead =
      '<tr>' +
      '<th style="' +
      thC +
      '">Prof.</th>' +
      '<th style="' +
      thC +
      '">pH en agua</th>' +
      '<th style="' +
      thC +
      '">CIC a pH 7</th>' +
      '<th style="' +
      thC +
      '">Carbono orgánico</th>' +
      '<th style="' +
      thC +
      '">MO est.</th>' +
      '<th style="' +
      thC +
      '">C/N</th>' +
      '<th style="' +
      thC +
      '">Arcilla</th>' +
      '<th style="' +
      thC +
      '">Arena</th>' +
      '<th style="' +
      thC +
      '">Densidad aparente</th>' +
      '<th style="' +
      thC +
      '">AU%*</th></tr>';
    var tableBody = depthKeys
      .map(function (d) {
        var pr = (cache.by_depth[d] && cache.by_depth[d].properties) || {};
        var h = layerHydraulics(pr, d, o.ccRef === '10' ? '10' : '33');
        var omD = omFromSoc(pr.soc && pr.soc.q50);
        var cnD = cnRatio(pr.soc && pr.soc.q50, pr.nitrogen && pr.nitrogen.q50);
        return (
          '<tr style="border-top:1px solid #f0ebe4;">' +
          '<td style="' +
          tdC +
          'font-weight:700;color:#5c4030;">' +
          d +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.phh2o && pr.phh2o.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.cec && pr.cec.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.soc && pr.soc.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(omD) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(cnD, 1) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.clay && pr.clay.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.sand && pr.sand.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(pr.bdod && pr.bdod.q50) +
          '</td>' +
          '<td style="' +
          tdC +
          '">' +
          fmtN(h && h.au_vol_pct) +
          '</td></tr>'
        );
      })
      .join('');
    var profileBlock =
      '<div style="margin-top:12px;background:#fff;border:1px solid #e7ddd0;border-radius:10px;padding:10px 12px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;font-size:13px;">Perfil vertical del suelo</div>' +
      '<div style="display:flex;gap:12px;align-items:stretch;">' +
      soilCol +
      '<div style="flex:1;min-width:0;overflow:auto;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:11px;color:#44403c;"><thead style="background:#fafaf9;">' +
      tableHead +
      '</thead><tbody>' +
      tableBody +
      '</tbody></table></div></div>' +
      '<div style="font-size:10px;color:#78716c;margin-top:6px;line-height:1.4;">Columna izquierda = espesor real (0–200 cm). Tabla = Q50; *AU = CC−PMP (NutriPlant). Sin gráfica de barras.</div></div>';

    var waterBlock = '';
    if (hyd) {
      waterBlock =
        '<div style="margin-top:12px;padding:10px;border:1px solid #e7ddd0;border-radius:10px;background:#fafaf9;">' +
        '<div style="font-weight:700;color:#5c4030;margin-bottom:6px;">Hídrica @ ' +
        esc(depth) +
        ' (CC ' +
        (o.ccRef === '10' ? '10' : '33') +
        ' kPa · PMP 1500 kPa)</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;font-size:12px;">' +
        card('CC', fmtN(hyd.cc_vol_pct), '% vol.') +
        card('PMP', fmtN(hyd.pmp_vol_pct), '% vol.') +
        card('Agua útil', fmtN(hyd.au_vol_pct), '% vol.') +
        card('Lámina útil', fmtN(hyd.lamina_au_mm, 1), 'mm') +
        card('Vol. útil', fmtN(hyd.m3_ha_au, 1), 'm³/ha') +
        '</div></div>';
    }

    var rootBlock =
      '<div style="margin-top:12px;padding:10px;border:1px solid #bbf7d0;border-radius:10px;background:#f0fdf4;">' +
      '<div style="font-weight:700;color:#166534;margin-bottom:6px;">Zona radicular (' +
      fmtN(root.root_cm, 0) +
      ' cm · humedecido ' +
      fmtN(root.wet_frac * 100, 0) +
      '% · agot. ' +
      fmtN(root.deplete_frac * 100, 0) +
      '%)</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;font-size:12px;">' +
      card('AU total', fmtN(root.lamina_au_mm, 1), 'mm') +
      card('AU / ha', fmtN(root.m3_ha_au, 1), 'm³/ha') +
      card('Fácilmente aprove.', fmtN(root.lamina_easy_mm, 1), 'mm') +
      card('AU proyecto hum.', fmtN(root.m3_project_au, 1), 'm³') +
      '</div>' +
      '<div style="margin-top:6px;font-size:11px;color:#166534;">' +
      esc(root.note) +
      '</div></div>';

    var pix = cache.pixels_intersecting != null ? cache.pixels_intersecting : cache.pixels_approx;
    var meta =
      '<div style="display:flex;flex-wrap:wrap;gap:8px 14px;font-size:12px;color:#475569;margin-bottom:10px;">' +
      '<span><strong>Fuente:</strong> ' +
      esc(cache.source || 'SoilGrids – ISRIC') +
      '</span>' +
      '<span><strong>Método:</strong> ' +
      esc(cache.method || 'WCS') +
      '</span>' +
      '<span><strong>Área:</strong> ' +
      fmtN(cache.area_ha, 2) +
      ' ha</span>' +
      '<span><strong>Píxeles:</strong> ' +
      (pix != null ? pix : '—') +
      '</span>' +
      '<span><strong>~</strong>' +
      (cache.resolution_m || 250) +
      ' m</span>' +
      (cache.queried_at
        ? '<span><strong>Consulta:</strong> ' + esc(String(cache.queried_at).replace('T', ' ').slice(0, 19)) + '</span>'
        : '') +
      '</div>';

    return (
      '<div class="report-edafico-block" style="margin-top:12px;border:1px solid #d6c7b0;background:#faf6f1;border-radius:10px;padding:12px;">' +
      '<div style="font-size:14px;font-weight:800;color:#5c4030;margin-bottom:6px;">🟫 Radar Edáfico — suelo estimado del predio</div>' +
      meta +
      '<div style="font-size:11px;color:#78716c;margin-bottom:8px;">Vista @ profundidad <strong>' +
      esc(depth) +
      '</strong>. *AU = CC−PMP (derivado NutriPlant). Orientativo; no sustituye laboratorio.</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;">' +
      cards +
      '</div>' +
      '<div style="margin-top:12px;background:#fff;border:1px solid #e7ddd0;border-radius:10px;padding:10px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:6px;">Textura USDA' +
      (tex.class_usda ? ' · ' + esc(tex.class_usda) : '') +
      '</div>' +
      triangle +
      '</div>' +
      waterBlock +
      rootBlock +
      profileBlock +
      (notes.length
        ? '<div style="margin-top:12px;padding:10px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;"><div style="font-weight:700;color:#92400e;margin-bottom:4px;">Interpretación orientativa</div><ul style="margin:0;padding-left:18px;font-size:11px;color:#78350f;line-height:1.45;">' +
          notes
            .map(function (n) {
              return '<li>' + esc(n) + '</li>';
            })
            .join('') +
          '</ul></div>'
        : '') +
      '<div style="margin-top:10px;font-size:10px;color:#78716c;line-height:1.4;">' +
      esc(
        cache.attribution ||
          'Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Orientativo; no sustituye laboratorio.'
      ) +
      '</div></div>'
    );
  }

  global.NpEdaficoViz = {
    VAN_BEMMELEN: VAN_BEMMELEN,
    DEPTH_MM: DEPTH_MM,
    DEPTH_TOP_CM: DEPTH_TOP_CM,
    DEPTH_BOT_CM: DEPTH_BOT_CM,
    omFromSoc: omFromSoc,
    cnRatio: cnRatio,
    classifyUSDA: classifyUSDA,
    renderUsdaTriangleSvg: renderUsdaTriangleSvg,
    layerHydraulics: layerHydraulics,
    rootZoneStorage: rootZoneStorage,
    buildClientInterpretations: buildClientInterpretations,
    propValueAtDepth: propValueAtDepth,
    propQuantilesAtDepth: propQuantilesAtDepth,
    renderStaticReportHTML: renderStaticReportHTML
  };
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
