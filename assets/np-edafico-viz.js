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

  function textureLabelTwoLines(label) {
    var p = String(label || '')
      .trim()
      .split(/\s+/);
    if (p.length <= 1) return { a: label || '', b: null };
    return { a: p[0], b: p.slice(1).join(' ') };
  }

  function lineConstClayPct(clay, col, sw) {
    var pL = xyBar(100 - clay, 0, clay);
    var pR = xyBar(0, 100 - clay, clay);
    return (
      '<line x1="' +
      pL.x +
      '" y1="' +
      pL.y +
      '" x2="' +
      pR.x +
      '" y2="' +
      pR.y +
      '" stroke="' +
      col +
      '" stroke-width="' +
      sw +
      '"/>'
    );
  }

  function lineConstSandPct(sand, col, sw) {
    var pLeft = xyBar(sand, 0, 100 - sand);
    var pBot = xyBar(sand, 100 - sand, 0);
    return (
      '<line x1="' +
      pLeft.x +
      '" y1="' +
      pLeft.y +
      '" x2="' +
      pBot.x +
      '" y2="' +
      pBot.y +
      '" stroke="' +
      col +
      '" stroke-width="' +
      sw +
      '"/>'
    );
  }

  function lineConstSiltPct(silt, col, sw) {
    var pBot = xyBar(100 - silt, silt, 0);
    var pRight = xyBar(0, silt, 100 - silt);
    return (
      '<line x1="' +
      pBot.x +
      '" y1="' +
      pBot.y +
      '" x2="' +
      pRight.x +
      '" y2="' +
      pRight.y +
      '" stroke="' +
      col +
      '" stroke-width="' +
      sw +
      '"/>'
    );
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
    var clipId = 'edaficoTriClip' + String(Math.floor(Math.random() * 1e9));
    var triPath =
      'M ' + BL.x + ',' + BL.y + ' L ' + BR.x + ',' + BR.y + ' L ' + TP.x + ',' + TP.y + ' Z';

    var regions = '';
    for (var i = 0; i < USDA_REGIONS.length; i++) {
      var reg = USDA_REGIONS[i];
      var active = reg.label === className;
      regions +=
        '<path d="' +
        polyPath(reg.ix) +
        '" fill="' +
        reg.fill +
        '" fill-opacity="' +
        (active ? '0.95' : '0.55') +
        '" stroke="' +
        (active ? '#5c4030' : 'rgba(15,23,42,0.12)') +
        '" stroke-width="' +
        (active ? '2.2' : '0.6') +
        '"/>';
    }

    var grid = '';
    for (var k = 1; k < 10; k++) {
      grid += lineConstClayPct(k * 10, '#94a3b8', 0.45);
      grid += lineConstSandPct(k * 10, '#94a3b8', 0.45);
      grid += lineConstSiltPct(k * 10, '#94a3b8', 0.45);
    }

    var classLabels = '';
    for (var j = 0; j < USDA_REGIONS.length; j++) {
      var R = USDA_REGIONS[j];
      var activeLbl = R.label === className;
      var cen = polyCentroid(R.ix);
      var fs = activeLbl ? R.fz + 1 : R.fz;
      var ln = textureLabelTwoLines(o.en ? R.labelEn : R.label);
      var st =
        'paint-order: stroke; stroke:rgba(248,250,252,0.92);stroke-width:2.2';
      var fw = activeLbl ? '800' : '700';
      var op = activeLbl ? '1' : '0.78';
      if (ln.b) {
        var y1 = cen.y - fs * 0.48;
        var gap = fs * 1.12;
        classLabels +=
          '<text text-anchor="middle" fill="#1e293b" opacity="' +
          op +
          '" font-size="' +
          fs +
          '" font-weight="' +
          fw +
          '" style="' +
          st +
          '">' +
          '<tspan x="' +
          cen.x.toFixed(1) +
          '" y="' +
          y1.toFixed(1) +
          '">' +
          ln.a +
          '</tspan>' +
          '<tspan x="' +
          cen.x.toFixed(1) +
          '" dy="' +
          gap.toFixed(1) +
          '">' +
          ln.b +
          '</tspan></text>';
      } else {
        classLabels +=
          '<text x="' +
          cen.x.toFixed(1) +
          '" y="' +
          cen.y.toFixed(1) +
          '" text-anchor="middle" dominant-baseline="middle" fill="#1e293b" opacity="' +
          op +
          '" font-size="' +
          fs +
          '" font-weight="' +
          fw +
          '" style="' +
          st +
          '">' +
          ln.a +
          '</text>';
      }
    }

    var ticks = '';
    function tickLbl(ptxy, pct, tangentDeg, ax) {
      var off = ax === 'bot' ? { x: 0, y: 16 } : ax === 'left' ? { x: -10, y: -4 } : { x: 10, y: -4 };
      return (
        '<text transform="translate(' +
        (ptxy.x + off.x) +
        ',' +
        (ptxy.y + off.y) +
        ') rotate(' +
        tangentDeg +
        ')" text-anchor="middle" font-size="8" fill="#64748b">' +
        pct +
        '</text>'
      );
    }
    for (var b = 0; b <= 100; b += 10) {
      var pb = xyBar(b, 100 - b, 0);
      ticks +=
        '<line x1="' +
        pb.x +
        '" y1="' +
        pb.y +
        '" x2="' +
        pb.x +
        '" y2="' +
        (pb.y + 10) +
        '" stroke="#94a3b8" stroke-width="0.8"/>';
      if (b > 0 && b < 100) ticks += tickLbl(pb, b, 0, 'bot');
    }
    for (var r = 0; r <= 100; r += 10) {
      var pr = xyBar(0, r, 100 - r);
      ticks +=
        '<line x1="' +
        pr.x +
        '" y1="' +
        pr.y +
        '" x2="' +
        (pr.x + 9) +
        '" y2="' +
        (pr.y - 5) +
        '" stroke="#94a3b8" stroke-width="0.8"/>';
      if (r > 0 && r < 100) ticks += tickLbl(pr, r, 60, 'right');
    }
    for (var le = 0; le <= 100; le += 10) {
      var pl = xyBar(100 - le, 0, le);
      ticks +=
        '<line x1="' +
        pl.x +
        '" y1="' +
        pl.y +
        '" x2="' +
        (pl.x - 9) +
        '" y2="' +
        (pl.y - 5) +
        '" stroke="#94a3b8" stroke-width="0.8"/>';
      if (le > 0 && le < 100) ticks += tickLbl(pl, le, -60, 'left');
    }

    var colSand = '#2563eb';
    var colSilt = '#16a34a';
    var colClay = '#ca8a04';
    var axisNames =
      '<text x="270" y="468" text-anchor="middle" font-size="12" font-weight="800" fill="' +
      colSand +
      '">' +
      (o.en ? 'Sand (%)' : 'Arena (%)') +
      '</text>' +
      '<text transform="translate(128,274) rotate(-60)" text-anchor="middle" font-size="12" font-weight="800" fill="' +
      colClay +
      '">' +
      (o.en ? 'Clay (%)' : 'Arcilla (%)') +
      '</text>' +
      '<text transform="translate(422,274) rotate(60)" text-anchor="middle" font-size="12" font-weight="800" fill="' +
      colSilt +
      '">' +
      (o.en ? 'Silt (%)' : 'Limo (%)') +
      '</text>';

    var propLines =
      lineConstClayPct(cN, colClay, 2.4) +
      lineConstSandPct(sN, colSand, 2.4) +
      lineConstSiltPct(siN, colSilt, 2.4);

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

    var depthBadge = o.depth
      ? '<div style="display:inline-block;margin:0 0 8px;padding:4px 10px;border-radius:999px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:800;">Profundidad: ' +
        String(o.depth) +
        '</div>'
      : '';

    return (
      '<div class="edafico-usda-wrap" style="max-width:560px;margin:10px auto 0;text-align:center;">' +
      depthBadge +
      '<svg viewBox="-40 -30 620 520" width="100%" height="auto" role="img" aria-label="Triángulo textural USDA">' +
      '<defs><clipPath id="' +
      clipId +
      '"><path d="' +
      triPath +
      '"/></clipPath></defs>' +
      '<g clip-path="url(#' +
      clipId +
      ')">' +
      regions +
      '</g>' +
      '<g clip-path="url(#' +
      clipId +
      ')" stroke="#94a3b8" stroke-width="0.45" opacity="0.55">' +
      grid +
      '</g>' +
      '<g clip-path="url(#' +
      clipId +
      ')" pointer-events="none">' +
      classLabels +
      '</g>' +
      '<path d="' +
      triPath +
      '" fill="none" stroke="#5c4030" stroke-width="1.8"/>' +
      '<g font-size="9" fill="#475569" font-weight="600">' +
      ticks +
      '</g>' +
      axisNames +
      '<g clip-path="url(#' +
      clipId +
      ')" stroke-linecap="round" stroke-linejoin="round">' +
      propLines +
      '</g>' +
      marker +
      '</svg>' +
      '<div style="font-size:11px;color:#78716c;margin-top:2px;"><span style="color:#2563eb;font-weight:700;">Azul = arena</span> · <span style="color:#16a34a;font-weight:700;">verde = limo</span> · <span style="color:#ca8a04;font-weight:700;">ámbar = arcilla</span> (líneas de proporción)</div>' +
      '<div style="text-align:center;font-size:12px;color:#44403c;margin-top:4px;">' +
      '<strong>' +
      (className || '—') +
      '</strong> · Arena ' +
      sN.toFixed(1) +
      '% · Limo ' +
      siN.toFixed(1) +
      '% · Arcilla ' +
      cN.toFixed(1) +
      '%' +
      (o.depth ? ' · <strong>@ ' + String(o.depth) + '</strong>' : '') +
      '</div></div>'
    );
  }

  function computeObjectiveZone(cc, pmp) {
    var aw = Math.max(0, Number(cc) - Number(pmp));
    if (!(aw >= 0.05)) return null;
    return {
      awPctVol: Math.round(aw * 10) / 10,
      lowPctVol: Math.round((pmp + 0.4 * aw) * 10) / 10,
      highPctVol: Math.round((pmp + 0.6 * aw) * 10) / 10
    };
  }

  /**
   * Barra volumétrica CC/PMP/AU + zona objetivo 40–60% (misma idea que
   * agua-disponible-textura-suelo-free.html). Sin humedad actual: capacidad potencial.
   * Anti-amontonamiento: si la banda es estrecha, fusiona etiquetas.
   */
  function renderWaterCapacityBarSvg(ccIn, pmpIn, opts) {
    var o = opts || {};
    if (!Number.isFinite(ccIn) || !Number.isFinite(pmpIn)) return '';
    var en = !!o.en;
    function L(es, eng) {
      return en ? eng : es;
    }
    var oC = Math.max(0, Number(ccIn));
    var oP = Math.max(0, Number(pmpIn));
    var inverted = oP > oC + 0.001;
    var cc = inverted ? oP : oC;
    var pmp = inverted ? oC : oP;
    var ad = Math.max(0, cc - pmp);
    var objZone = computeObjectiveZone(oC, oP);
    var depthCm = Number(o.depthCm) || 0;
    var fc = L('CC', 'FC');
    var pwp = L('PMP', 'PWP');
    var title = o.title || L('Proporción de agua por estado (capacidad potencial)', 'Water proportion by state (potential capacity)');

    var rawMax = Math.max(cc + 10, pmp + 8, 38);
    var maxScale = Math.min(62, Math.max(32, Math.ceil(rawMax / 5) * 5));
    if (maxScale < cc + 5) maxScale = Math.ceil((cc + 5) / 5) * 5;

    function barSeg(v) {
      return Math.max(0, Math.min(1, v / maxScale));
    }

    var W = 640;
    var padL = 48;
    var padR = 24;
    var barX = padL;
    var barY = inverted ? 78 : 62;
    var barW = W - padL - padR;
    var barH = 38;
    var uid = 'edafBar' + String(Math.floor(Math.random() * 1e9));

    var pxP = Math.max(pmp > 0 ? 3 : 0, Math.round(barSeg(pmp) * barW));
    var pxA = Math.max(ad > 0 ? 3 : 0, Math.round(barSeg(ad) * barW));
    var pxRm = Math.max(0, barW - pxP - pxA);
    var xGreen0 = barX + pxP;
    var xGreen1 = xGreen0 + pxA;

    var objHasBand = false;
    var xObjLo = 0;
    var xObjHi = 0;
    var objBandW = 0;
    if (objZone && pxA > 0) {
      xObjLo = Math.max(xGreen0, Math.min(barX + Math.round(barSeg(objZone.lowPctVol) * barW), xGreen1));
      xObjHi = Math.max(xGreen0, Math.min(barX + Math.round(barSeg(objZone.highPctVol) * barW), xGreen1));
      objBandW = xObjHi - xObjLo;
      objHasBand = objBandW >= 3;
    }

    var tickMarkY2 = barY + barH + 10;
    var tickNumY = barY + barH + 22;
    var objBracketBot = objHasBand ? tickNumY + 10 : tickNumY;
    var objTitleY = objHasBand ? objBracketBot + 14 : tickNumY;
    // Si la banda es estrecha, un solo renglón con rango (evita 8.4% encima de 9.6%).
    var objNarrow = objHasBand && objBandW < 56;
    var objPctY = objHasBand ? objTitleY + (objNarrow ? 0 : 12) : tickNumY;
    var statsY = objHasBand ? (objNarrow ? objTitleY + 16 : objPctY + 18) : tickNumY + 14;
    var legY = statsY + 42;
    var H = legY + 58;

    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="auto" role="img" aria-label="Barra hídrica CC PMP">');
    parts.push('<defs>');
    parts.push(
      '<pattern id="' +
        uid +
        'Air" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(35)"><path d="M0,0 L0,8" stroke="#cbd5e1" stroke-width="1"/></pattern>'
    );
    parts.push(
      '<clipPath id="' +
        uid +
        'Clip"><rect x="' +
        barX +
        '" y="' +
        barY +
        '" width="' +
        barW +
        '" height="' +
        barH +
        '" rx="10"/></clipPath>'
    );
    parts.push('</defs>');
    parts.push('<rect width="' + W + '" height="' + H + '" fill="#fafafa" rx="8"/>');

    parts.push(
      '<text x="' +
        W / 2 +
        '" y="22" text-anchor="middle" font-size="12" font-weight="800" fill="#1e40af">' +
        title +
        '</text>'
    );
    parts.push(
      '<text x="' +
        W / 2 +
        '" y="38" text-anchor="middle" font-size="10" fill="#64748b">' +
        (inverted
          ? L('PMP > CC en los datos · barra reordenada solo visualmente.', 'PWP > FC in the data · bar reordered for display only.')
          : L(
              'Referencia de capacidad (SoilGrids + NutriPlant). No es humedad actual.',
              'Capacity reference (SoilGrids + NutriPlant). Not current moisture.'
            )) +
        '</text>'
    );

    parts.push(
      '<text x="' +
        barX +
        '" y="' +
        (barY - 10) +
        '" font-size="10" fill="#334155"><tspan font-weight="700">' +
        L('Proporción por estado', 'Proportion by state') +
        '</tspan><tspan fill="#64748b"> · ' +
        L('% vol. de referencia (0–', 'ref. vol. % (0–') +
        maxScale +
        ')</tspan></text>'
    );

    parts.push('<g clip-path="url(#' + uid + 'Clip)">');
    parts.push('<rect x="' + barX + '" y="' + barY + '" width="' + barW + '" height="' + barH + '" fill="#f8fafc"/>');
    if (pxP > 0) {
      parts.push(
        '<rect x="' + barX + '" y="' + barY + '" width="' + pxP + '" height="' + barH + '" fill="#172554"/>'
      );
    }
    if (pxA > 0) {
      parts.push(
        '<rect x="' +
          xGreen0 +
          '" y="' +
          barY +
          '" width="' +
          pxA +
          '" height="' +
          barH +
          '" fill="#15803d"/>'
      );
    }
    if (pxRm > 0) {
      parts.push(
        '<rect x="' +
          (barX + pxP + pxA) +
          '" y="' +
          barY +
          '" width="' +
          pxRm +
          '" height="' +
          barH +
          '" fill="url(#' +
          uid +
          'Air)" opacity="0.85"/>'
      );
    }
    parts.push('</g>');
    parts.push(
      '<rect x="' +
        barX +
        '" y="' +
        barY +
        '" width="' +
        barW +
        '" height="' +
        barH +
        '" rx="10" fill="none" stroke="#64748b" stroke-width="2"/>'
    );

    if (objHasBand) {
      parts.push(
        '<rect x="' +
          xObjLo +
          '" y="' +
          barY +
          '" width="' +
          Math.max(2, objBandW) +
          '" height="' +
          barH +
          '" fill="rgba(124,58,237,0.38)"/>'
      );
      parts.push(
        '<line x1="' +
          xObjLo +
          '" y1="' +
          barY +
          '" x2="' +
          xObjLo +
          '" y2="' +
          (barY + barH) +
          '" stroke="#7c3aed" stroke-width="2" stroke-dasharray="4 3"/>'
      );
      parts.push(
        '<line x1="' +
          xObjHi +
          '" y1="' +
          barY +
          '" x2="' +
          xObjHi +
          '" y2="' +
          (barY + barH) +
          '" stroke="#7c3aed" stroke-width="2" stroke-dasharray="4 3"/>'
      );
      var brTop = barY + barH + 4;
      parts.push(
        '<path d="M' +
          xObjLo +
          ',' +
          brTop +
          ' L' +
          xObjLo +
          ',' +
          objBracketBot +
          ' M' +
          (xObjLo - 5) +
          ',' +
          (objBracketBot - 3) +
          ' L' +
          xObjLo +
          ',' +
          objBracketBot +
          ' L' +
          (xObjLo + 5) +
          ',' +
          (objBracketBot - 3) +
          ' M' +
          xObjHi +
          ',' +
          brTop +
          ' L' +
          xObjHi +
          ',' +
          objBracketBot +
          ' M' +
          (xObjHi - 5) +
          ',' +
          (objBracketBot - 3) +
          ' L' +
          xObjHi +
          ',' +
          objBracketBot +
          ' L' +
          (xObjHi + 5) +
          ',' +
          (objBracketBot - 3) +
          '" fill="none" stroke="#7c3aed" stroke-width="1.75" stroke-linecap="round"/>'
      );
      parts.push(
        '<line x1="' +
          xObjLo +
          '" y1="' +
          objBracketBot +
          '" x2="' +
          xObjHi +
          '" y2="' +
          objBracketBot +
          '" stroke="#7c3aed" stroke-width="1.5"/>'
      );

      var objMidX = xObjLo + objBandW / 2;
      if (objNarrow) {
        parts.push(
          '<text x="' +
            objMidX +
            '" y="' +
            objTitleY +
            '" text-anchor="middle" font-size="9" font-weight="700" fill="#6d28d9">' +
            L('Objetivo 40–60% agua útil (AU)', 'Target 40–60% available water (AW)') +
            ' · ' +
            objZone.lowPctVol +
            '–' +
            objZone.highPctVol +
            '%</text>'
        );
      } else {
        parts.push(
          '<text x="' +
            objMidX +
            '" y="' +
            objTitleY +
            '" text-anchor="middle" font-size="9" font-weight="700" fill="#6d28d9">' +
            L('Objetivo riego · 40–60% agua útil (AU)', 'Irrigation target · 40–60% available water (AW)') +
            '</text>'
        );
        parts.push(
          '<text x="' +
            xObjLo +
            '" y="' +
            objPctY +
            '" text-anchor="middle" font-size="8" fill="#7c3aed">' +
            objZone.lowPctVol +
            '%</text>'
        );
        parts.push(
          '<text x="' +
            xObjHi +
            '" y="' +
            objPctY +
            '" text-anchor="middle" font-size="8" fill="#7c3aed">' +
            objZone.highPctVol +
            '%</text>'
        );
      }
    }

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var gx = barX + f * barW;
      parts.push(
        '<line x1="' +
          gx +
          '" y1="' +
          (barY + barH + 4) +
          '" x2="' +
          gx +
          '" y2="' +
          tickMarkY2 +
          '" stroke="#64748b" stroke-width="1.5"/>'
      );
      parts.push(
        '<text x="' +
          gx +
          '" y="' +
          tickNumY +
          '" text-anchor="middle" font-size="10" fill="#475569">' +
          Math.round(maxScale * f) +
          '</text>'
      );
    });

    // Etiquetas internas solo si caben; si no, se omiten (la leyenda/abajo basta).
    function midLabel(xLeft, pw, txt) {
      if (pw < 42 || !txt) return;
      parts.push(
        '<text x="' +
          (xLeft + pw / 2) +
          '" y="' +
          (barY + barH / 2 + 4) +
          '" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" style="paint-order: stroke; stroke:rgba(15,23,42,0.35);stroke-width:3">' +
          txt +
          '</text>'
      );
    }
    midLabel(barX, pxP, pxP >= 48 ? Math.round(oP) + '% ' + pwp : '');
    midLabel(xGreen0, pxA, pxA >= 56 ? '~' + Math.round(ad) + '% ' + L('agua útil', 'AW') : '');

    var depthNote =
      depthCm > 0
        ? L(' · perfil ', ' · profile ') + (Math.round(depthCm * 10) / 10) + ' cm'
        : '';
    parts.push('<g font-size="10">');
    parts.push(
      '<text x="' +
        barX +
        '" y="' +
        statsY +
        '" fill="#172554"><tspan font-weight="700">' +
        pwp +
        ':</tspan> ' +
        oP.toFixed(1) +
        '% vol.</text>'
    );
    parts.push(
      '<text x="' +
        barX +
        '" y="' +
        (statsY + 13) +
        '" fill="#15803d"><tspan font-weight="700">' +
        fc +
        ':</tspan> ' +
        oC.toFixed(1) +
        '% vol.</text>'
    );
    parts.push(
      '<text x="' +
        barX +
        '" y="' +
        (statsY + 26) +
        '" fill="#0f766e"><tspan font-weight="700">' +
        L('Potencial útil (CC−PMP):', 'Available potential (FC−PWP):') +
        '</tspan> ' +
        ad.toFixed(1) +
        '% vol.' +
        depthNote +
        '</text>'
    );
    parts.push('</g>');

    parts.push(
      '<rect x="' +
        barX +
        '" y="' +
        legY +
        '" width="' +
        barW +
        '" height="48" rx="8" fill="#fff" stroke="#94a3b8"/>'
    );
    parts.push(
      '<circle cx="' +
        (barX + 14) +
        '" cy="' +
        (legY + 14) +
        '" r="5" fill="#172554"/><text x="' +
        (barX + 24) +
        '" y="' +
        (legY + 17) +
        '" font-size="9" fill="#334155"><tspan font-weight="700">' +
        L('Oscuro:', 'Dark:') +
        '</tspan> ' +
        L('agua muy retenida (PMP).', 'tightly held water (PWP).') +
        '</text>'
    );
    parts.push(
      '<circle cx="' +
        (barX + 14) +
        '" cy="' +
        (legY + 30) +
        '" r="5" fill="#15803d"/><text x="' +
        (barX + 24) +
        '" y="' +
        (legY + 33) +
        '" font-size="9" fill="#334155"><tspan font-weight="700">' +
        L('Verde:', 'Green:') +
        '</tspan> ' +
        L('potencial útil CC−PMP = agua útil (AU).', 'available potential FC−PWP = available water (AW).') +
        '</text>'
    );
    parts.push(
      '<rect x="' +
        (barX + 250) +
        '" y="' +
        (legY + 9) +
        '" width="12" height="10" rx="2" fill="rgba(124,58,237,0.55)" stroke="#7c3aed"/><text x="' +
        (barX + 268) +
        '" y="' +
        (legY + 17) +
        '" font-size="9" fill="#334155"><tspan font-weight="700">' +
        L('Violeta:', 'Violet:') +
        '</tspan> ' +
        L('objetivo riego 40–60% del agua útil (AU).', 'irrigation target 40–60% of available water (AW).') +
        '</text>'
    );
    parts.push(
      '<text x="' +
        (barX + 268) +
        '" y="' +
        (legY + 33) +
        '" font-size="9" fill="#64748b">' +
        L('Rayado: resto de la escala (aire / referencia).', 'Hatched: remainder of scale (air / reference).') +
        '</text>'
    );
    parts.push('</svg>');
    return (
      '<div class="edafico-water-bar" style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fafafa;">' +
      parts.join('') +
      '<div style="padding:6px 12px 10px;font-size:11px;color:#475569;line-height:1.4;border-top:1px solid #e2e8f0;background:#fff;">' +
      (en
        ? '<strong>AW</strong> = Available water (FC − PWP). <strong>FC</strong> = field capacity · <strong>PWP</strong> = permanent wilting point.'
        : '<strong>AU</strong> = Agua útil (CC − PMP). <strong>CC</strong> = capacidad de campo · <strong>PMP</strong> = punto de marchitez permanente.') +
      '</div></div>'
    );
  }

  /** Anillo ≈ buffer de maxM m hacia AFUERA del borde (misma forma del predio, no círculo en el centro). */
  function computeSamplingBufferRing(ring, maxM) {
    if (!Array.isArray(ring) || ring.length < 3) return [];
    var cx = 0;
    var cy = 0;
    ring.forEach(function (p) {
      cx += p.lng;
      cy += p.lat;
    });
    cx /= ring.length;
    cy /= ring.length;
    var cosLat = Math.max(1e-6, Math.cos((cy * Math.PI) / 180));
    return ring.map(function (p) {
      var dLat = p.lat - cy;
      var dLng = (p.lng - cx) * cosLat;
      var distM = Math.sqrt(dLat * dLat + dLng * dLng) * 111320;
      if (!(distM > 1)) {
        return { lat: p.lat + maxM / 111320, lng: p.lng };
      }
      var factor = (distM + maxM) / distM;
      return {
        lat: cy + dLat * factor,
        lng: cx + (p.lng - cx) * factor
      };
    });
  }

  function buildSamplingSvgInner(sampling, sizeOpts) {
    var so = sizeOpts || {};
    var en = !!so.en;
    var ring = sampling.polygon_ring;
    var pixels = Array.isArray(sampling.pixels) ? sampling.pixels : [];
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    var W = so.W || 420;
    var H = so.H || 280;
    var pad = so.pad != null ? so.pad : 18;
    var dotR = so.dotR != null ? so.dotR : 4.5;
    var vertR = so.vertR != null ? so.vertR : Math.max(2.2, dotR * 0.55);

    var minLat = Infinity;
    var maxLat = -Infinity;
    var minLng = Infinity;
    var maxLng = -Infinity;
    function expand(lat, lng) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
    ring.forEach(function (p) {
      expand(p.lat, p.lng);
    });
    pixels.forEach(function (p) {
      expand(p.lat, p.lng);
    });

    var bufferRing = computeSamplingBufferRing(ring, maxM);
    bufferRing.forEach(function (p) {
      expand(p.lat, p.lng);
    });

    var midLat = (minLat + maxLat) / 2;
    var padLat = (maxM * 0.15) / 111320;
    var padLng = (maxM * 0.15) / Math.max(1e-6, 111320 * Math.cos((midLat * Math.PI) / 180));
    minLat -= padLat;
    maxLat += padLat;
    minLng -= padLng;
    maxLng += padLng;
    function sx(lng) {
      return pad + ((lng - minLng) / Math.max(1e-12, maxLng - minLng)) * (W - 2 * pad);
    }
    function sy(lat) {
      return pad + ((maxLat - lat) / Math.max(1e-12, maxLat - minLat)) * (H - 2 * pad);
    }

    var poly =
      ring
        .map(function (p, i) {
          return (i ? 'L' : 'M') + sx(p.lng).toFixed(1) + ',' + sy(p.lat).toFixed(1);
        })
        .join(' ') + ' Z';
    var bufferPoly =
      bufferRing
        .map(function (p, i) {
          return (i ? 'L' : 'M') + sx(p.lng).toFixed(1) + ',' + sy(p.lat).toFixed(1);
        })
        .join(' ') + ' Z';

    // Vértices como en Radar (handles blancos / trazo azul).
    var verts = ring
      .map(function (p) {
        return (
          '<circle cx="' +
          sx(p.lng).toFixed(1) +
          '" cy="' +
          sy(p.lat).toFixed(1) +
          '" r="' +
          vertR +
          '" fill="#ffffff" stroke="#2563eb" stroke-width="1.6"/>'
        );
      })
      .join('');

    var dots = pixels
      .map(function (p) {
        var ext = p.role === 'exterior';
        return (
          '<circle cx="' +
          sx(p.lng).toFixed(1) +
          '" cy="' +
          sy(p.lat).toFixed(1) +
          '" r="' +
          (ext ? dotR + 0.5 : dotR) +
          '" fill="' +
          (ext ? '#ea580c' : '#15803d') +
          '" stroke="#fff" stroke-width="1.2"><title>' +
          (ext ? 'Exterior' : 'Interior') +
          ' · ' +
          (p.distance_m != null ? p.distance_m + ' m' : '') +
          ' · ' +
          Number(p.lat).toFixed(5) +
          ', ' +
          Number(p.lng).toFixed(5) +
          '</title></circle>'
        );
      })
      .join('');

    var radiusLbl = en
      ? 'Search band: ' + maxM + ' m outside edge'
      : 'Franja de búsqueda: ' + maxM + ' m fuera del borde';
    var badgeW = Math.max(150, radiusLbl.length * 6.1 + 12);
    var badgeX = Math.max(6, W - pad - badgeW);
    var badgeY = 8;

    return (
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" width="100%" height="' +
      H +
      '" style="display:block;width:100%;height:auto;background:' +
      (so.lightBg ? '#f8fafc' : '#0f172a') +
      ';border-radius:8px;border:1px solid ' +
      (so.lightBg ? '#e2e8f0' : '#1e293b') +
      ';" role="img" aria-label="' +
      (en
        ? 'Field sampling map, ' + maxM + ' m band outside the edge'
        : 'Mapa de muestreo del predio, franja ' + maxM + ' m fuera del borde') +
      '">' +
      '<path d="' +
      bufferPoly +
      '" fill="rgba(37,99,235,' +
      (so.lightBg ? '0.06' : '0.12') +
      ')" stroke="' +
      (so.lightBg ? '#2563eb' : '#93c5fd') +
      '" stroke-width="1.8" stroke-dasharray="6 5" opacity="0.95"/>' +
      '<path d="' +
      poly +
      '" fill="rgba(37,99,235,' +
      (so.lightBg ? '0.14' : '0.28') +
      ')" stroke="#2563eb" stroke-width="2.4"/>' +
      verts +
      dots +
      '<rect x="' +
      badgeX.toFixed(1) +
      '" y="' +
      badgeY +
      '" width="' +
      badgeW.toFixed(1) +
      '" height="18" rx="5" fill="' +
      (so.lightBg ? '#eff6ff' : 'rgba(15,23,42,0.72)') +
      '" stroke="' +
      (so.lightBg ? '#93c5fd' : '#60a5fa') +
      '" stroke-width="1"/>' +
      '<text x="' +
      (badgeX + 6).toFixed(1) +
      '" y="' +
      (badgeY + 13) +
      '" fill="' +
      (so.lightBg ? '#1d4ed8' : '#bfdbfe') +
      '" font-size="10" font-weight="700" font-family="system-ui,sans-serif">' +
      radiusLbl +
      '</text>' +
      '</svg>'
    );
  }

  function samplingWarnHtml(sampling, en) {
    var mode = sampling.mode || 'interior';
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    if (mode === 'exterior_fallback') {
      return (
        '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:700;line-height:1.4;">' +
        (en
          ? 'Warning: values from external pixels (≤' +
            maxM +
            ' m). Dist. ' +
            (sampling.distance_min_m != null ? sampling.distance_min_m : '—') +
            '–' +
            (sampling.distance_max_m != null ? sampling.distance_max_m : '—') +
            ' m · ' +
            (sampling.pixels_exterior_used || 0) +
            ' px outside.'
          : 'Aviso: datos de píxeles externos (≤' +
            maxM +
            ' m). Dist. ' +
            (sampling.distance_min_m != null ? sampling.distance_min_m : '—') +
            '–' +
            (sampling.distance_max_m != null ? sampling.distance_max_m : '—') +
            ' m · ' +
            (sampling.pixels_exterior_used || 0) +
            ' px fuera.') +
        '</div>'
      );
    }
    if (mode === 'unavailable') {
      var why = en ? sampling.reason_en || sampling.reason : sampling.reason || sampling.reason_en;
      return (
        '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:12px;font-weight:700;line-height:1.45;">' +
        (en
          ? 'Not available within ' + maxM + ' m (georeferencing / Homolosine / NoData).'
          : 'No disponible dentro de ' + maxM + ' m (georreferenciación / Homolosine / NoData).') +
        (why ? '<div style="margin-top:4px;font-weight:600;opacity:0.92;">' + why + '</div>' : '') +
        '</div>'
      );
    }
    return '';
  }

  /**
   * Minimapa del predio + píxeles SoilGrids.
   * Por defecto: tarjeta mini (dashboard) + Abrir lightbox.
   * opts.static = true → misma tarjeta compacta sin Abrir (PDF / Admin reporte).
   * opts.full = true → mapa grande (fallback lightbox sin Google Maps).
   */
  function renderSamplingMinimapSvg(sampling, opts) {
    var o = opts || {};
    var en = !!o.en;
    if (!sampling || !Array.isArray(sampling.polygon_ring) || sampling.polygon_ring.length < 3) {
      return '';
    }
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    var nIn = sampling.pixels_interior != null ? sampling.pixels_interior : 0;
    var nOut = sampling.pixels_exterior_used != null ? sampling.pixels_exterior_used : 0;
    var whatMapFull =
      en
        ? 'Blue outline = same field polygon as Radar. White dots = vertices. Green/orange = SoilGrids pixels (inside / outside). Light-blue dashed = ' +
          maxM +
          ' m search band outside the edge (same shape, not a center circle). Aggregation = median of interior pixels; if none, exterior ones within that band.'
        : 'Trazo azul = mismo polígono del predio que en Radar. Blancos = vértices. Verde/naranja = píxeles SoilGrids (dentro / fuera). Azul claro punteado = franja de ' +
          maxM +
          ' m fuera del borde (misma forma, no círculo en el centro). Agregación = mediana de interiores; si no hay, externos dentro de esa franja.';
    var whatMapMini =
      en
        ? 'Dashed blue = ' + maxM + ' m outside edge'
        : 'Azul punteado = ' + maxM + ' m fuera del borde';

    if (o.full) {
      var fullSvg = buildSamplingSvgInner(sampling, { en: en, W: 520, H: 340, pad: 20, dotR: 5 });
      return (
        '<div class="edafico-sampling-map" style="margin-top:10px;background:#fff;border:1px solid #bfdbfe;border-radius:12px;padding:10px 12px;">' +
        '<div style="font-weight:700;color:#1e3a8a;font-size:13px;margin-bottom:4px;">' +
        (en ? 'Sampling map (SoilGrids pixels)' : 'Mapa de muestreo (píxeles SoilGrids)') +
        '</div>' +
        '<div style="font-size:11px;color:#64748b;margin-bottom:8px;line-height:1.4;">' +
        whatMapFull +
        '</div>' +
        fullSvg +
        samplingWarnHtml(sampling, en) +
        '</div>'
      );
    }

    var isStatic = !!o.static;
    var thumb = buildSamplingSvgInner(sampling, {
      en: en,
      W: isStatic ? 220 : 228,
      H: isStatic ? 140 : 150,
      pad: 10,
      dotR: 3.4,
      lightBg: isStatic
    });
    var statusLbl =
      sampling.mode === 'exterior_fallback'
        ? en
          ? 'External pixels'
          : 'Píxeles externos'
        : sampling.mode === 'unavailable'
          ? en
            ? 'Unavailable'
            : 'No disponible'
          : en
            ? nIn + ' interior px'
            : nIn + ' px interiores';

    var openBtn = isStatic
      ? ''
      : '<button type="button" id="edaficoSamplingOpenBtn" style="border:none;border-radius:999px;padding:4px 10px;background:#2563eb;color:#fff;font-size:11px;font-weight:800;cursor:pointer;flex-shrink:0;">' +
        (en ? 'Open' : 'Abrir') +
        '</button>';
    var mapBlock = isStatic
      ? '<div style="display:block;width:100%;">' + thumb + '</div>'
      : '<button type="button" id="edaficoSamplingOpen" style="display:block;width:100%;padding:0;border:none;background:transparent;cursor:pointer;text-align:left;" title="' +
        (en ? 'Open large map' : 'Abrir mapa grande') +
        '">' +
        thumb +
        '</button>';

    return (
      '<div class="edafico-sampling-mini" style="height:100%;">' +
      '<div style="height:100%;background:#fff;border:1px solid #bfdbfe;border-radius:12px;padding:8px;box-shadow:0 4px 14px rgba(37,99,235,0.10);box-sizing:border-box;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">' +
      '<div style="font-weight:800;color:#1e3a8a;font-size:12px;">' +
      (en ? '📍 Sampling map' : '📍 Mapa de muestreo') +
      '</div>' +
      openBtn +
      '</div>' +
      '<div style="font-size:10px;color:#64748b;line-height:1.3;margin-bottom:6px;">' +
      whatMapMini +
      '</div>' +
      mapBlock +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;">' +
      '<span style="font-size:10px;color:#64748b;font-weight:600;">' +
      statusLbl +
      (nOut ? ' · ' + nOut + (en ? ' out' : ' ext') : '') +
      '</span>' +
      '<span style="font-size:9px;color:#94a3b8;">' +
      '<span style="color:#15803d;font-weight:700;">●</span> ' +
      (en ? 'In' : 'Int') +
      ' · <span style="color:#ea580c;font-weight:700;">●</span> ' +
      (en ? 'Out' : 'Ext') +
      '</span></div></div></div>'
    );
  }

  function destroySamplingLightboxMap(overlay) {
    if (!overlay) return;
    try {
      if (overlay._npSamplingMapOverlays) {
        overlay._npSamplingMapOverlays.forEach(function (ov) {
          try {
            if (ov && ov.setMap) ov.setMap(null);
          } catch (eClr) {}
        });
      }
    } catch (e1) {}
    try {
      if (overlay._npSamplingLeaflet && overlay._npSamplingLeaflet.remove) {
        overlay._npSamplingLeaflet.remove();
      }
    } catch (eL) {}
    overlay._npSamplingMapOverlays = null;
    overlay._npSamplingMap = null;
    overlay._npSamplingLeaflet = null;
  }

  function samplingLightboxLegendHtml(en, maxM) {
    return (
      '<div style="font-weight:800;color:#1e3a8a;font-size:15px;margin-bottom:4px;">' +
      (en ? 'Sampling map (satellite)' : 'Mapa de muestreo (satélite)') +
      '</div>' +
      '<div style="font-size:12px;color:#64748b;margin-bottom:10px;line-height:1.4;">' +
      (en
        ? 'Same blue field outline as Radar. Dashed band = ' +
          maxM +
          ' m outside the edge. Green/orange = SoilGrids pixels (in/out).'
        : 'Mismo trazo azul del predio que en Radar. Franja punteada = ' +
          maxM +
          ' m fuera del borde. Verde/naranja = píxeles SoilGrids (int/ext).') +
      '</div>'
    );
  }

  /** Mapa satélite (mismo estilo de trazo que Radar) + franja 500 m + píxeles. */
  function mountSamplingGoogleMap(el, sampling, en) {
    if (!el || typeof google === 'undefined' || !google.maps || !google.maps.Map) return null;
    var ring = sampling.polygon_ring;
    if (!Array.isArray(ring) || ring.length < 3) return null;
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    var bufferRing = computeSamplingBufferRing(ring, maxM);
    var pixels = Array.isArray(sampling.pixels) ? sampling.pixels : [];
    var path = ring.map(function (p) {
      return { lat: Number(p.lat), lng: Number(p.lng) };
    });
    var bufPath = bufferRing.map(function (p) {
      return { lat: Number(p.lat), lng: Number(p.lng) };
    });
    var map = new google.maps.Map(el, {
      mapTypeId: google.maps.MapTypeId.SATELLITE,
      streetViewControl: false,
      fullscreenControl: true,
      mapTypeControl: true,
      zoomControl: true,
      gestureHandling: 'greedy'
    });
    var overlays = [];
    var fieldPoly = new google.maps.Polygon({
      paths: path,
      strokeColor: '#2563eb',
      strokeOpacity: 0.95,
      strokeWeight: 3,
      fillColor: '#2563eb',
      fillOpacity: 0.22,
      map: map,
      clickable: false,
      zIndex: 2
    });
    overlays.push(fieldPoly);
    var bufFill = new google.maps.Polygon({
      paths: bufPath,
      strokeOpacity: 0,
      fillColor: '#38bdf8',
      fillOpacity: 0.12,
      map: map,
      clickable: false,
      zIndex: 1
    });
    overlays.push(bufFill);
    var dashLine = new google.maps.Polyline({
      path: bufPath.concat([bufPath[0]]),
      strokeOpacity: 0,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 1,
            strokeColor: '#93c5fd',
            strokeWeight: 2,
            scale: 3
          },
          offset: '0',
          repeat: '14px'
        }
      ],
      map: map,
      clickable: false,
      zIndex: 3
    });
    overlays.push(dashLine);
    path.forEach(function (pt) {
      var h = new google.maps.Marker({
        position: pt,
        map: map,
        clickable: false,
        zIndex: 4,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 4.5,
          fillColor: '#ffffff',
          fillOpacity: 1,
          strokeColor: '#2563eb',
          strokeWeight: 2
        }
      });
      overlays.push(h);
    });
    pixels.forEach(function (p) {
      var ext = p.role === 'exterior';
      var m = new google.maps.Marker({
        position: { lat: Number(p.lat), lng: Number(p.lng) },
        map: map,
        title:
          (ext ? (en ? 'Exterior' : 'Exterior') : en ? 'Interior' : 'Interior') +
          (p.distance_m != null ? ' · ' + p.distance_m + ' m' : ''),
        zIndex: 5,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: ext ? 6 : 5.5,
          fillColor: ext ? '#ea580c' : '#15803d',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 1.5
        }
      });
      overlays.push(m);
    });
    var bounds = new google.maps.LatLngBounds();
    bufPath.forEach(function (pt) {
      bounds.extend(pt);
    });
    path.forEach(function (pt) {
      bounds.extend(pt);
    });
    map.fitBounds(bounds, 48);
    map._npOverlays = overlays;
    return map;
  }

  /** Fallback Admin (Leaflet + Esri World Imagery) cuando no hay Google Maps. */
  function mountSamplingLeafletMap(el, sampling, en) {
    if (!el || typeof L === 'undefined' || !L.map) return null;
    var ring = sampling.polygon_ring;
    if (!Array.isArray(ring) || ring.length < 3) return null;
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    var bufferRing = computeSamplingBufferRing(ring, maxM);
    var pixels = Array.isArray(sampling.pixels) ? sampling.pixels : [];
    var latlngs = ring.map(function (p) {
      return [Number(p.lat), Number(p.lng)];
    });
    var bufLatlngs = bufferRing.map(function (p) {
      return [Number(p.lat), Number(p.lng)];
    });
    var map = L.map(el, { zoomControl: true, attributionControl: true });
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles © Esri',
        maxZoom: 19
      }
    ).addTo(map);
    L.polygon(bufLatlngs, {
      color: '#93c5fd',
      weight: 2,
      dashArray: '6 5',
      fillColor: '#38bdf8',
      fillOpacity: 0.12
    }).addTo(map);
    L.polygon(latlngs, {
      color: '#2563eb',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 0.22
    }).addTo(map);
    latlngs.forEach(function (ll) {
      L.circleMarker(ll, {
        radius: 4,
        color: '#2563eb',
        weight: 2,
        fillColor: '#ffffff',
        fillOpacity: 1
      }).addTo(map);
    });
    pixels.forEach(function (p) {
      var ext = p.role === 'exterior';
      L.circleMarker([Number(p.lat), Number(p.lng)], {
        radius: ext ? 6 : 5.5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: ext ? '#ea580c' : '#15803d',
        fillOpacity: 1
      })
        .bindTooltip(
          (ext ? (en ? 'Exterior' : 'Exterior') : en ? 'Interior' : 'Interior') +
            (p.distance_m != null ? ' · ' + p.distance_m + ' m' : ''),
          { direction: 'top' }
        )
        .addTo(map);
    });
    try {
      map.fitBounds(L.latLngBounds(bufLatlngs.concat(latlngs)), { padding: [36, 36] });
    } catch (eFit) {
      map.setView(latlngs[0], 15);
    }
    setTimeout(function () {
      try {
        map.invalidateSize();
      } catch (eInv) {}
    }, 80);
    return map;
  }

  function bindSamplingMinimapOpen(rootEl, sampling, opts) {
    var o = opts || {};
    var en = !!o.en;
    if (!sampling || !rootEl || typeof document === 'undefined') return;
    function openMap() {
      openEdaficoSamplingLightbox(sampling, { en: en });
    }
    var scope = rootEl.querySelector ? rootEl : document;
    var thumb = scope.querySelector('#edaficoSamplingOpen');
    var btn = scope.querySelector('#edaficoSamplingOpenBtn');
    if (thumb) thumb.addEventListener('click', openMap);
    if (btn) btn.addEventListener('click', openMap);
  }

  function openEdaficoSamplingLightbox(sampling, opts) {
    var o = opts || {};
    var en = !!o.en;
    if (!sampling || typeof document === 'undefined') return;
    var overlay = document.getElementById('edaficoSamplingLightbox');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'edaficoSamplingLightbox';
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.9);display:none;align-items:center;justify-content:center;padding:10px;';
      overlay.innerHTML =
        '<button type="button" id="edaficoSamplingLbClose" style="position:absolute;top:10px;right:10px;z-index:2;display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#fff;border:none;border-radius:999px;padding:9px 16px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.35);">✕ ' +
        (en ? 'Close' : 'Cerrar') +
        '</button>' +
        '<div id="edaficoSamplingLbBody" style="margin:0;max-width:min(96vw,980px);max-height:94vh;width:100%;overflow:auto;background:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 20px 60px rgba(0,0,0,0.45);"></div>';
      document.body.appendChild(overlay);
      function closeLb() {
        destroySamplingLightboxMap(overlay);
        overlay.style.display = 'none';
      }
      overlay.addEventListener('click', function (ev) {
        if (ev.target === overlay) closeLb();
      });
      var closeBtn = overlay.querySelector('#edaficoSamplingLbClose');
      if (closeBtn) closeBtn.addEventListener('click', closeLb);
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && overlay.style.display !== 'none') closeLb();
      });
      overlay._npCloseSamplingLb = closeLb;
    }
    var closeBtn2 = overlay.querySelector('#edaficoSamplingLbClose');
    if (closeBtn2) closeBtn2.textContent = '✕ ' + (en ? 'Close' : 'Cerrar');
    destroySamplingLightboxMap(overlay);
    var body = overlay.querySelector('#edaficoSamplingLbBody');
    var maxM = sampling.max_search_m != null ? sampling.max_search_m : 500;
    if (body) {
      var hasRing = Array.isArray(sampling.polygon_ring) && sampling.polygon_ring.length >= 3;
      var canGmap =
        hasRing && typeof google !== 'undefined' && google.maps && google.maps.Map;
      var canLeaflet = hasRing && typeof L !== 'undefined' && L.map;

      function fillSvgFallback() {
        body.innerHTML = renderSamplingMinimapSvg(sampling, { en: en, full: true });
      }

      function mountInteractive() {
        body.innerHTML =
          samplingLightboxLegendHtml(en, maxM) +
          '<div id="edaficoSamplingGmap" style="width:100%;height:min(68vh,560px);min-height:320px;border-radius:12px;overflow:hidden;border:1px solid #cbd5e1;background:#0f172a;"></div>' +
          samplingWarnHtml(sampling, en);
        var mapEl = body.querySelector('#edaficoSamplingGmap');
        if (typeof google !== 'undefined' && google.maps && google.maps.Map) {
          var gmap = mountSamplingGoogleMap(mapEl, sampling, en);
          if (gmap) {
            overlay._npSamplingMap = gmap;
            overlay._npSamplingMapOverlays = gmap._npOverlays || null;
            setTimeout(function () {
              try {
                google.maps.event.trigger(gmap, 'resize');
              } catch (eR) {}
            }, 80);
            return true;
          }
        }
        if (typeof L !== 'undefined' && L.map) {
          var lmap = mountSamplingLeafletMap(mapEl, sampling, en);
          if (lmap) {
            overlay._npSamplingLeaflet = lmap;
            return true;
          }
        }
        return false;
      }

      if (canGmap || canLeaflet) {
        overlay.style.display = 'flex';
        if (mountInteractive()) return;
      } else if (
        hasRing &&
        typeof ensureAdminLeafletLoaded === 'function'
      ) {
        body.innerHTML =
          samplingLightboxLegendHtml(en, maxM) +
          '<div style="padding:28px;text-align:center;color:#64748b;font-size:13px;">' +
          (en ? 'Loading satellite map…' : 'Cargando mapa satélite…') +
          '</div>' +
          samplingWarnHtml(sampling, en);
        overlay.style.display = 'flex';
        ensureAdminLeafletLoaded()
          .then(function () {
            destroySamplingLightboxMap(overlay);
            if (!mountInteractive()) fillSvgFallback();
          })
          .catch(function () {
            fillSvgFallback();
          });
        return;
      }
      fillSvgFallback();
    }
    overlay.style.display = 'flex';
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

    var reportEn = o.lang === 'en';
    var triangle =
      Number.isFinite(sand) && Number.isFinite(silt) && Number.isFinite(clay)
        ? renderUsdaTriangleSvg(sand, silt, clay, { depth: depth, en: reportEn })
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
      '">Limo</th>' +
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
          fmtN(pr.silt && pr.silt.q50) +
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
      '<div style="font-size:10px;color:#78716c;margin-top:6px;line-height:1.4;">Columna izquierda = espesor real (0–200 cm). Tabla = Q50; *AU = CC−PMP (NutriPlant). Sin gráfica de barras.</div>' +
      '<div style="font-size:10px;color:#78716c;margin-top:4px;line-height:1.4;">' +
      (reportEn
        ? '* Sand, silt, and clay may not add up to 100. The triangle adjusts them to classify texture.'
        : '* Arena, limo y arcilla pueden no sumar 100. El triángulo las ajusta para clasificar.') +
      '</div></div>';

    var waterBlock = '';
    if (hyd) {
      waterBlock =
        '<div style="margin-top:12px;padding:10px;border:1px solid #e7ddd0;border-radius:10px;background:#fafaf9;">' +
        '<div style="font-weight:700;color:#5c4030;margin-bottom:4px;">Hídrica @ ' +
        esc(depth) +
        ' (CC ' +
        (o.ccRef === '10' ? '10' : '33') +
        ' kPa · PMP 1500 kPa)</div>' +
        '<div style="font-size:11px;color:#78716c;margin-bottom:6px;line-height:1.4;">33 kPa ≈ CC típica; 10 kPa ≈ CC más drenada (suelos gruesos). AU = CC − PMP.</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;font-size:12px;">' +
        card('CC', fmtN(hyd.cc_vol_pct), '% vol.') +
        card('PMP', fmtN(hyd.pmp_vol_pct), '% vol.') +
        card('Agua útil', fmtN(hyd.au_vol_pct), '% vol.') +
        card('Lámina útil', fmtN(hyd.lamina_au_mm, 1), 'mm') +
        card('Vol. útil', fmtN(hyd.m3_ha_au, 1), 'm³/ha') +
        '</div>' +
        renderWaterCapacityBarSvg(hyd.cc_vol_pct, hyd.pmp_vol_pct, {
          depthCm: (DEPTH_MM[depth] || 0) / 10,
          en: reportEn,
          title: reportEn ? 'Water bar for layer ' + depth : 'Barra hídrica del estrato ' + depth
        }) +
        '</div>';
    }

    var rootThickMm = (root.root_cm || 60) * 10;
    var rootCcEff =
      rootThickMm > 0 && root.lamina_cc_mm != null ? (root.lamina_cc_mm / rootThickMm) * 100 : null;
    var rootPmpEff =
      rootThickMm > 0 && root.lamina_pmp_mm != null ? (root.lamina_pmp_mm / rootThickMm) * 100 : null;
    var rootBar =
      Number.isFinite(rootCcEff) && Number.isFinite(rootPmpEff)
        ? renderWaterCapacityBarSvg(rootCcEff, rootPmpEff, {
            depthCm: root.root_cm,
            en: reportEn,
            title: reportEn
              ? 'Water bar · root zone 0–' + fmtN(root.root_cm, 0) + ' cm'
              : 'Barra hídrica · zona radicular 0–' + fmtN(root.root_cm, 0) + ' cm'
          })
        : '';

    var rootBlock =
      '<div style="margin-top:12px;padding:10px;border:1px solid #bbf7d0;border-radius:10px;background:#f0fdf4;">' +
      '<div style="font-weight:700;color:#166534;margin-bottom:4px;">Zona radicular 0–' +
      fmtN(root.root_cm, 0) +
      ' cm · superficie considerada ' +
      fmtN(root.wet_frac * 100, 0) +
      '% · agot. ' +
      fmtN(root.deplete_frac * 100, 0) +
      '%</div>' +
      '<div style="font-size:11px;color:#166534;margin-bottom:6px;line-height:1.4;">Alcance raíz editable: suma estratos desde superficie hasta ' +
      fmtN(root.root_cm, 0) +
      ' cm (no un solo estrato). «Superficie de suelo considerada» = franja / % del área (criterio NutriPlant).</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;font-size:12px;">' +
      card('AU total', fmtN(root.lamina_au_mm, 1), 'mm') +
      card('AU / ha', fmtN(root.m3_ha_au, 1), 'm³/ha') +
      card('Fácilmente aprove.', fmtN(root.lamina_easy_mm, 1), 'mm') +
      card('AU × sup. considerada', fmtN(root.m3_project_au, 1), 'm³') +
      '</div>' +
      rootBar +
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
      '<div style="font-size:14px;font-weight:800;color:#5c4030;margin-bottom:6px;">' +
      (reportEn
        ? '🟫 Soil Radar — estimated field soil'
        : '🟫 Radar Edáfico — suelo estimado del predio') +
      '</div>' +
      meta +
      '<div style="font-size:11px;color:#78716c;margin-bottom:8px;">Vista @ profundidad <strong>' +
      esc(depth) +
      '</strong>. *AU = CC−PMP (derivado NutriPlant). Orientativo; no sustituye laboratorio.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:stretch;margin-bottom:4px;">' +
      '<div style="flex:1 1 260px;min-width:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;align-content:start;">' +
      cards +
      '</div>' +
      (cache.sampling
        ? '<div class="report-keep-together" style="flex:0 1 240px;width:min(240px,100%);">' +
          renderSamplingMinimapSvg(cache.sampling, {
            en: reportEn,
            static: !(opts && opts.interactive)
          }) +
          '</div>'
        : '') +
      '</div>' +
      '<div style="margin-top:12px;background:#fff;border:1px solid #e7ddd0;border-radius:10px;padding:10px;">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
      '<div style="font-weight:700;color:#5c4030;">Textura USDA' +
      (tex.class_usda ? ' · ' + esc(tex.class_usda) : '') +
      '</div>' +
      '<div style="padding:4px 10px;border-radius:999px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12px;font-weight:800;">Profundidad: ' +
      esc(depth) +
      '</div></div>' +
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
    computeObjectiveZone: computeObjectiveZone,
    renderWaterCapacityBarSvg: renderWaterCapacityBarSvg,
    renderSamplingMinimapSvg: renderSamplingMinimapSvg,
    openEdaficoSamplingLightbox: openEdaficoSamplingLightbox,
    bindSamplingMinimapOpen: bindSamplingMinimapOpen,
    layerHydraulics: layerHydraulics,
    rootZoneStorage: rootZoneStorage,
    buildClientInterpretations: buildClientInterpretations,
    propValueAtDepth: propValueAtDepth,
    propQuantilesAtDepth: propQuantilesAtDepth,
    renderStaticReportHTML: renderStaticReportHTML
  };
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
