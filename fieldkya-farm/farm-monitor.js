/**
 * FieldKYA Farm — Monitoreo: hallazgos, umbrales, análisis, decisiones.
 */
(function (global) {
  'use strict';

  var KIND_LABEL = {
    incidence: 'Incidencia',
    population: 'Población',
    trap: 'Trampas',
    severity: 'Severidad',
    sensor: 'Sensor / foliar-hídrico',
    custom: 'Otro'
  };

  var DECISION_LABEL = {
    observe: 'Seguir observando',
    resample: 'Volver a muestrear',
    intervene: 'Intervenir'
  };

  function num(v) {
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function round4(n) {
    return Math.round(n * 10000) / 10000;
  }

  /** Calcula result_value / result_unit a partir de campos crudos. */
  function computeFindingResult(row) {
    row = row || {};
    var kind = row.indicator_kind || 'custom';
    var out = { result_value: null, result_unit: row.result_unit || '', sample_size_note: '' };

    if (kind === 'incidence') {
      var aff = num(row.affected_n);
      var rev = num(row.reviewed_n);
      if (aff != null && rev != null && rev > 0) {
        out.result_value = round4((aff / rev) * 100);
        out.result_unit = '%';
        out.sample_size_note =
          aff +
          ' de ' +
          rev +
          (row.unit_type ? ' ' + row.unit_type : '') +
          ' = ' +
          out.result_value +
          '%';
      }
      return out;
    }

    if (kind === 'population') {
      var ind = num(row.individuals_n);
      var revP = num(row.reviewed_n);
      if (ind != null && revP != null && revP > 0) {
        out.result_value = round4(ind / revP);
        out.result_unit = row.result_unit || 'ind/unidad';
        out.sample_size_note = ind + ' en ' + revP + ' = ' + out.result_value + ' ' + out.result_unit;
      }
      return out;
    }

    if (kind === 'trap') {
      var detail = row.trap_detail;
      if (typeof detail === 'string') {
        try {
          detail = JSON.parse(detail);
        } catch (e) {
          detail = [];
        }
      }
      if (Array.isArray(detail) && detail.length) {
        var capSum = 0;
        var daySum = 0;
        var trapN = 0;
        detail.forEach(function (t) {
          var c = num(t.captures);
          var d = num(t.days);
          if (c != null && d != null && d > 0) {
            capSum += c;
            daySum += d;
            trapN += 1;
          }
        });
        if (trapN && daySum > 0) {
          out.result_value = round4(capSum / daySum);
          out.result_unit = 'capt/trampa/día';
          out.sample_size_note =
            capSum + ' capturas · ' + trapN + ' trampas · ' + daySum + ' días-trampa';
        }
        return out;
      }
      var caps = num(row.trap_captures);
      var traps = num(row.trap_count);
      var days = num(row.exposure_days);
      if (caps != null && traps != null && days != null && traps > 0 && days > 0) {
        out.result_value = round4(caps / (traps * days));
        out.result_unit = 'capt/trampa/día';
        out.sample_size_note =
          caps + ' en ' + traps + ' trampas × ' + days + ' días = ' + out.result_value;
      }
      return out;
    }

    if (kind === 'severity') {
      var sev = num(row.severity_value);
      if (sev != null) {
        out.result_value = sev;
        out.result_unit = row.severity_scale ? 'escala' : '%';
        out.sample_size_note =
          'Severidad ' + sev + (row.severity_scale ? ' (' + row.severity_scale + ')' : '%');
      }
      return out;
    }

    if (kind === 'sensor' || kind === 'custom') {
      var sv = num(row.sensor_value);
      if (sv != null) {
        out.result_value = sv;
        out.result_unit = row.sensor_unit || row.result_unit || '';
        out.sample_size_note =
          sv +
          (out.result_unit ? ' ' + out.result_unit : '') +
          (row.sensor_method ? ' · ' + row.sensor_method : '');
      } else if (num(row.result_value) != null) {
        out.result_value = num(row.result_value);
        out.result_unit = row.result_unit || '';
      }
      return out;
    }

    return out;
  }

  /**
   * Agrega hallazgos comparables sumando numeradores/denominadores
   * (incidencia/población), no promediando %.
   */
  function aggregateFindings(list) {
    var aff = 0;
    var rev = 0;
    var ind = 0;
    var hasInc = false;
    var hasPop = false;
    (list || []).forEach(function (f) {
      if (f.indicator_kind === 'incidence') {
        var a = num(f.affected_n);
        var r = num(f.reviewed_n);
        if (a != null && r != null && r > 0) {
          aff += a;
          rev += r;
          hasInc = true;
        }
      }
      if (f.indicator_kind === 'population') {
        var i = num(f.individuals_n);
        var r2 = num(f.reviewed_n);
        if (i != null && r2 != null && r2 > 0) {
          ind += i;
          rev += r2;
          hasPop = true;
        }
      }
    });
    if (hasInc && rev > 0) {
      return {
        result_value: round4((aff / rev) * 100),
        result_unit: '%',
        note: aff + '/' + rev + ' = ' + round4((aff / rev) * 100) + '%'
      };
    }
    if (hasPop && rev > 0) {
      return {
        result_value: round4(ind / rev),
        result_unit: 'ind/unidad',
        note: ind + '/' + rev
      };
    }
    var vals = (list || [])
      .map(function (f) {
        return num(f.result_value);
      })
      .filter(function (v) {
        return v != null;
      });
    if (!vals.length) return null;
    var sum = vals.reduce(function (a, b) {
      return a + b;
    }, 0);
    return {
      result_value: round4(sum / vals.length),
      result_unit: (list[0] && list[0].result_unit) || '',
      note: 'media de ' + vals.length + ' puntos'
    };
  }

  function matchThreshold(finding, thresholds, opts) {
    opts = opts || {};
    var list = (thresholds || []).slice();
    var problem = String(finding.problem || '').trim().toLowerCase();
    var kind = finding.indicator_kind || '';
    var indId = finding.indicator_id || '';
    var unitId = opts.unitId || null;
    var crop = String(opts.crop || '').trim().toLowerCase();
    var method = String(
      finding.sensor_method || finding.unit_type || opts.method || ''
    )
      .trim()
      .toLowerCase();

    var scored = list
      .map(function (t) {
        var score = 0;
        if (indId && t.indicator_id === indId) score += 8;
        else if (kind && t.indicator_kind === kind) score += 4;
        else return null;
        if (problem && String(t.problem || '').trim().toLowerCase() === problem) score += 6;
        else if (problem && String(t.problem || '').trim()) return null;
        if (crop && String(t.crop || '').trim().toLowerCase() === crop) score += 3;
        if (unitId && t.unit_id === unitId) score += 2;
        else if (t.unit_id && unitId && t.unit_id !== unitId) return null;
        if (method && String(t.method_label || '').trim().toLowerCase() === method) score += 2;
        return { t: t, score: score };
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return b.score - a.score;
      });
    return scored.length ? scored[0].t : null;
  }

  function evaluateThresholdStatus(resultValue, thr) {
    if (resultValue == null || !thr || thr.value == null) return 'none';
    var v = Number(resultValue);
    var cond = thr.condition || 'gt';
    var tv = Number(thr.value);
    var tmax = thr.value_max != null ? Number(thr.value_max) : null;
    var eps = 1e-9;
    if (cond === 'gt') {
      /* Alerta solo si supera el umbral. Exacto = en el umbral (sin alerta). */
      if (Math.abs(v - tv) <= eps) return 'at';
      return v > tv + eps ? 'above' : 'below';
    }
    if (cond === 'gte') {
      if (Math.abs(v - tv) <= eps) return 'at';
      return v > tv + eps ? 'above' : 'below';
    }
    if (cond === 'lt') {
      if (Math.abs(v - tv) <= eps) return 'at';
      return v < tv - eps ? 'above' : 'below';
    }
    if (cond === 'lte') {
      if (Math.abs(v - tv) <= eps) return 'at';
      return v < tv - eps ? 'above' : 'below';
    }
    if (cond === 'outside_range' && tmax != null) {
      if (v < tv - eps || v > tmax + eps) return 'outside';
      if (Math.abs(v - tv) <= eps || Math.abs(v - tmax) <= eps) return 'at';
      return 'below';
    }
    return 'none';
  }

  function applyThresholdSnapshot(finding, thr) {
    var calc = computeFindingResult(finding);
    finding.result_value = calc.result_value;
    finding.result_unit = calc.result_unit || finding.result_unit || '';
    finding.sample_size_note = calc.sample_size_note || finding.sample_size_note || '';
    if (!thr) {
      finding.threshold_id = null;
      finding.threshold_value = null;
      finding.threshold_value_max = null;
      finding.threshold_unit = '';
      finding.threshold_condition = '';
      finding.threshold_source = '';
      finding.alert_level = null;
      finding.action_level = null;
      finding.threshold_status = 'none';
      return finding;
    }
    finding.threshold_id = thr.id || null;
    finding.threshold_value = thr.value != null ? Number(thr.value) : null;
    finding.threshold_value_max = thr.value_max != null ? Number(thr.value_max) : null;
    finding.threshold_unit = thr.unit_label || '';
    finding.threshold_condition = thr.condition || 'gt';
    finding.threshold_source = thr.source || '';
    finding.alert_level = thr.alert_value != null ? Number(thr.alert_value) : null;
    finding.action_level = thr.action_value != null ? Number(thr.action_value) : null;
    finding.threshold_status = evaluateThresholdStatus(finding.result_value, thr);
    return finding;
  }

  function statusLabel(st) {
    if (st === 'above') return 'Sobre umbral';
    if (st === 'outside') return 'Fuera de rango';
    if (st === 'at') return 'En el umbral';
    if (st === 'below') return 'Bajo umbral';
    return 'Sin umbral configurado';
  }

  function fmtResult(f) {
    if (!f || f.result_value == null) return '—';
    var n = Number(f.result_value);
    var s = isNaN(n) ? String(f.result_value) : n.toLocaleString('es-MX', { maximumFractionDigits: 3 });
    return s + (f.result_unit ? ' ' + f.result_unit : '');
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function indicatorOptionsHtml(indicators, selectedId) {
    return (
      '<option value="">— Indicador —</option>' +
      (indicators || [])
        .map(function (ind) {
          return (
            '<option value="' +
            escapeHtml(ind.id) +
            '" data-kind="' +
            escapeHtml(ind.kind) +
            '" data-unit="' +
            escapeHtml(ind.unit_label || '') +
            '" data-method="' +
            escapeHtml(ind.method_label || '') +
            '"' +
            (selectedId === ind.id ? ' selected' : '') +
            '>' +
            escapeHtml(ind.name) +
            '</option>'
          );
        })
        .join('') +
      '<option value="__custom__">＋ Otro indicador…</option>'
    );
  }

  function fieldsForKind(kind, row, idx) {
    row = row || {};
    var p = 'data-fkf-find="' + idx + '"';
    if (kind === 'incidence') {
      return (
        '<div class="fkf-find-fields">' +
        '<label>Afectadas <input type="number" min="0" step="1" ' +
        p +
        ' data-k="affected_n" value="' +
        escapeHtml(row.affected_n != null ? row.affected_n : '') +
        '"></label>' +
        '<label>Revisadas <input type="number" min="0" step="1" ' +
        p +
        ' data-k="reviewed_n" value="' +
        escapeHtml(row.reviewed_n != null ? row.reviewed_n : '') +
        '"></label>' +
        '<label>Unidad <select ' +
        p +
        ' data-k="unit_type">' +
        ['plantas', 'hojas', 'frutos']
          .map(function (u) {
            return (
              '<option value="' +
              u +
              '"' +
              (row.unit_type === u ? ' selected' : '') +
              '>' +
              u +
              '</option>'
            );
          })
          .join('') +
        '</select></label></div>'
      );
    }
    if (kind === 'population') {
      return (
        '<div class="fkf-find-fields">' +
        '<label>Individuos <input type="number" min="0" step="0.01" ' +
        p +
        ' data-k="individuals_n" value="' +
        escapeHtml(row.individuals_n != null ? row.individuals_n : '') +
        '"></label>' +
        '<label>Unidades revisadas <input type="number" min="0" step="1" ' +
        p +
        ' data-k="reviewed_n" value="' +
        escapeHtml(row.reviewed_n != null ? row.reviewed_n : '') +
        '"></label></div>'
      );
    }
    if (kind === 'trap') {
      return (
        '<div class="fkf-find-fields">' +
        '<label>Capturas <input type="number" min="0" step="1" ' +
        p +
        ' data-k="trap_captures" value="' +
        escapeHtml(row.trap_captures != null ? row.trap_captures : '') +
        '"></label>' +
        '<label>Trampas <input type="number" min="0" step="1" ' +
        p +
        ' data-k="trap_count" value="' +
        escapeHtml(row.trap_count != null ? row.trap_count : '') +
        '"></label>' +
        '<label>Días exposición <input type="number" min="0" step="0.1" ' +
        p +
        ' data-k="exposure_days" value="' +
        escapeHtml(row.exposure_days != null ? row.exposure_days : '') +
        '"></label></div>'
      );
    }
    if (kind === 'severity') {
      return (
        '<div class="fkf-find-fields">' +
        '<label>Valor <input type="number" min="0" step="0.01" ' +
        p +
        ' data-k="severity_value" value="' +
        escapeHtml(row.severity_value != null ? row.severity_value : '') +
        '"></label>' +
        '<label>Escala (opcional) <input type="text" maxlength="40" ' +
        p +
        ' data-k="severity_scale" value="' +
        escapeHtml(row.severity_scale || '') +
        '" placeholder="% o 0–5"></label></div>'
      );
    }
    return (
      '<div class="fkf-find-fields">' +
      '<label>Valor <input type="number" step="0.01" ' +
      p +
      ' data-k="sensor_value" value="' +
      escapeHtml(row.sensor_value != null ? row.sensor_value : row.result_value != null ? row.result_value : '') +
      '"></label>' +
      '<label>Unidad <input type="text" maxlength="40" ' +
      p +
      ' data-k="sensor_unit" value="' +
      escapeHtml(row.sensor_unit || row.result_unit || '') +
      '"></label>' +
      '<label>Método <input type="text" maxlength="80" ' +
      p +
      ' data-k="sensor_method" value="' +
      escapeHtml(row.sensor_method || '') +
      '"></label></div>'
    );
  }

  function findingRowHtml(row, idx, indicators, thrHint) {
    row = row || {};
    var kind = row.indicator_kind || 'incidence';
    var calc = computeFindingResult(row);
    return (
      '<div class="fkf-find-row" data-fkf-find-row="' +
      idx +
      '"' +
      (row.id ? ' data-find-id="' + escapeHtml(row.id) + '"' : '') +
      '>' +
      (row.id
        ? '<input type="hidden" data-fkf-find="' +
          idx +
          '" data-k="id" value="' +
          escapeHtml(row.id) +
          '">'
        : '') +
      '<div class="fkf-find-row__top">' +
      '<input type="text" class="fkf-find-problem" data-fkf-find="' +
      idx +
      '" data-k="problem" maxlength="160" placeholder="Problema (trips, mildiu…)" value="' +
      escapeHtml(row.problem || '') +
      '">' +
      '<input type="text" class="fkf-find-sector" data-fkf-find="' +
      idx +
      '" data-k="sector" maxlength="120" placeholder="Sector / punto" value="' +
      escapeHtml(row.sector || '') +
      '">' +
      '<select class="fkf-find-ind" data-fkf-find="' +
      idx +
      '" data-k="indicator_id">' +
      indicatorOptionsHtml(indicators, row.indicator_id) +
      '</select>' +
      '<button type="button" class="fk-btn fk-btn--ghost fk-btn--tiny" data-fkf-find-del="' +
      idx +
      '">Quitar</button>' +
      '</div>' +
      '<input type="hidden" data-fkf-find="' +
      idx +
      '" data-k="indicator_kind" value="' +
      escapeHtml(kind) +
      '">' +
      fieldsForKind(kind, row, idx) +
      '<div class="fkf-find-row__foot">' +
      '<span class="fkf-find-result">' +
      escapeHtml(calc.sample_size_note || (calc.result_value != null ? fmtResult(calc) : 'Completa mediciones')) +
      '</span>' +
      '<span class="fkf-find-thr">' +
      escapeHtml(thrHint || statusLabel(row.threshold_status || 'none')) +
      '</span>' +
      '</div>' +
      '<input type="text" class="fkf-find-notes" data-fkf-find="' +
      idx +
      '" data-k="notes" maxlength="240" placeholder="Notas del hallazgo" value="' +
      escapeHtml(row.notes || '') +
      '">' +
      '</div>'
    );
  }

  function readFindingsFromDom(root) {
    root = root || document.getElementById('fkfFindingsList');
    if (!root) return [];
    var rows = [];
    root.querySelectorAll('[data-fkf-find-row]').forEach(function (el, idx) {
      var row = { sort_order: idx, trap_detail: [] };
      var sid = el.getAttribute('data-find-id');
      if (sid) row.id = sid;
      el.querySelectorAll('[data-fkf-find][data-k]').forEach(function (inp) {
        var k = inp.getAttribute('data-k');
        var v = inp.value;
        if (k === 'id') {
          if (v) row.id = v;
          return;
        }
        if (
          [
            'affected_n',
            'reviewed_n',
            'individuals_n',
            'trap_captures',
            'trap_count',
            'exposure_days',
            'severity_value',
            'sensor_value',
            'result_value'
          ].indexOf(k) >= 0
        ) {
          row[k] = v === '' ? null : Number(v);
        } else {
          row[k] = v;
        }
      });
      if (row.indicator_id === '__custom__') row.indicator_id = null;
      var calc = computeFindingResult(row);
      row.result_value = calc.result_value;
      row.result_unit = calc.result_unit;
      row.sample_size_note = calc.sample_size_note;
      rows.push(row);
    });
    return rows;
  }

  function svgChart(points, thrLine, opts) {
    opts = opts || {};
    var w = opts.width || 640;
    var h = opts.height || 220;
    var pad = { l: 44, r: 16, t: 16, b: 36 };
    var valid = (points || []).filter(function (p) {
      return p && p.y != null && !isNaN(Number(p.y));
    });
    if (!valid.length) {
      return (
        '<svg class="fkf-mon-chart" viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" role="img"><text x="50%" y="50%" text-anchor="middle" fill="#94a3b8" font-size="13">Sin lecturas en el filtro</text></svg>'
      );
    }
    var ys = valid.map(function (p) {
      return Number(p.y);
    });
    if (thrLine != null && !isNaN(Number(thrLine))) ys.push(Number(thrLine));
    var ymin = Math.min.apply(null, ys);
    var ymax = Math.max.apply(null, ys);
    if (ymin === ymax) {
      ymin -= 1;
      ymax += 1;
    }
    var span = ymax - ymin;
    ymin -= span * 0.08;
    ymax += span * 0.08;
    function xAt(i, n) {
      if (n <= 1) return pad.l + (w - pad.l - pad.r) / 2;
      return pad.l + (i * (w - pad.l - pad.r)) / (n - 1);
    }
    function yAt(v) {
      return pad.t + ((ymax - v) / (ymax - ymin)) * (h - pad.t - pad.b);
    }
    var path = '';
    valid.forEach(function (p, i) {
      var x = xAt(i, valid.length);
      var y = yAt(Number(p.y));
      path += (i ? ' L ' : 'M ') + x + ' ' + y;
    });
    var dots = valid
      .map(function (p, i) {
        var x = xAt(i, valid.length);
        var y = yAt(Number(p.y));
        return (
          '<circle class="fkf-mon-chart__dot" cx="' +
          x +
          '" cy="' +
          y +
          '" r="5" data-fkf-mon-pt="' +
          escapeHtml(p.id || i) +
          '"><title>' +
          escapeHtml((p.label || '') + ' · ' + p.y) +
          '</title></circle>'
        );
      })
      .join('');
    var thrSvg = '';
    if (thrLine != null && !isNaN(Number(thrLine))) {
      var ty = yAt(Number(thrLine));
      thrSvg =
        '<line class="fkf-mon-chart__thr" x1="' +
        pad.l +
        '" y1="' +
        ty +
        '" x2="' +
        (w - pad.r) +
        '" y2="' +
        ty +
        '" />' +
        '<text x="' +
        (w - pad.r) +
        '" y="' +
        (ty - 4) +
        '" text-anchor="end" font-size="11" fill="#c2410c">Umbral ' +
        escapeHtml(String(thrLine)) +
        '</text>';
    }
    var labels = valid
      .map(function (p, i) {
        if (valid.length > 8 && i % 2) return '';
        return (
          '<text x="' +
          xAt(i, valid.length) +
          '" y="' +
          (h - 10) +
          '" text-anchor="middle" font-size="10" fill="#64748b">' +
          escapeHtml(String(p.label || '').slice(5) || '') +
          '</text>'
        );
      })
      .join('');
    return (
      '<svg class="fkf-mon-chart" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" role="img">' +
      thrSvg +
      '<path class="fkf-mon-chart__line" d="' +
      path +
      '" fill="none" />' +
      dots +
      labels +
      '</svg>'
    );
  }

  function analysisHeadline(curr, prev, thr) {
    if (!curr || curr.result_value == null) return 'Sin lectura en el filtro.';
    var parts = [fmtResult(curr)];
    if (prev && prev.result_value != null) {
      var d = round4(Number(curr.result_value) - Number(prev.result_value));
      if (d > 0) parts.push('subió ' + d + ' desde la última visita');
      else if (d < 0) parts.push('bajó ' + Math.abs(d) + ' desde la última visita');
      else parts.push('sin cambio vs la última visita');
    }
    if (thr && thr.value != null && curr.result_value != null) {
      var dist = round4(Number(curr.result_value) - Number(thr.value));
      if ((thr.condition || 'gt') === 'gt' || (thr.condition || 'gt') === 'gte') {
        if (dist > 0) parts.push(dist + ' puntos por encima del umbral');
        else parts.push(Math.abs(dist) + ' puntos bajo el umbral');
      }
    } else if (!thr) {
      parts.push('Sin umbral configurado');
    }
    return parts.join(' · ');
  }

  function exportFindingsCsv(rows) {
    var header = [
      'fecha',
      'lote',
      'problema',
      'sector',
      'indicador',
      'kind',
      'afectadas',
      'revisadas',
      'individuos',
      'resultado',
      'unidad',
      'muestra',
      'umbral',
      'estado_umbral',
      'notas'
    ];
    var lines = [header.join(',')];
    (rows || []).forEach(function (r) {
      lines.push(
        [
          r.activity_date || '',
          r.unit_title || '',
          r.problem || '',
          r.sector || '',
          r.indicator_name || '',
          r.indicator_kind || '',
          r.affected_n != null ? r.affected_n : '',
          r.reviewed_n != null ? r.reviewed_n : '',
          r.individuals_n != null ? r.individuals_n : '',
          r.result_value != null ? r.result_value : '',
          r.result_unit || '',
          r.sample_size_note || '',
          r.threshold_value != null ? r.threshold_value : '',
          r.threshold_status || '',
          (r.notes || '').replace(/,/g, ';')
        ].join(',')
      );
    });
    return lines.join('\n');
  }

  global.FieldKYAFarmMonitor = {
    KIND_LABEL: KIND_LABEL,
    DECISION_LABEL: DECISION_LABEL,
    computeFindingResult: computeFindingResult,
    aggregateFindings: aggregateFindings,
    matchThreshold: matchThreshold,
    evaluateThresholdStatus: evaluateThresholdStatus,
    applyThresholdSnapshot: applyThresholdSnapshot,
    statusLabel: statusLabel,
    fmtResult: fmtResult,
    findingRowHtml: findingRowHtml,
    fieldsForKind: fieldsForKind,
    readFindingsFromDom: readFindingsFromDom,
    indicatorOptionsHtml: indicatorOptionsHtml,
    svgChart: svgChart,
    analysisHeadline: analysisHeadline,
    exportFindingsCsv: exportFindingsCsv
  };
})(window);
