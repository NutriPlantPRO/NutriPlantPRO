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
      '<button type="button" id="edaficoBtnRefreshStatus" class="radar-status-btn" style="font-size:12px;">' +
      t('radar.edafico_btn_status', '🔄 Estado') +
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
      '<div style="font-size:11px;color:#5c4030;line-height:1.45;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.75);border:1px dashed #c4a882;">' +
      ATTR +
      '</div>' +
      '</div>' +
      '<div id="edaficoMeta" style="margin-top:12px;font-size:12px;color:#475569;"></div>' +
      '<div id="edaficoCards" style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;"></div>' +
      '<div id="edaficoTexture" style="margin-top:14px;"></div>' +
      '<div id="edaficoWater" style="margin-top:14px;"></div>' +
      '<div id="edaficoProfile" style="margin-top:14px;"></div>' +
      '<div id="edaficoNotes" style="margin-top:14px;"></div>' +
      '</div>'
    );
  }

  function setHint(msg, isError) {
    var el = document.getElementById('edaficoStatusHint');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#b91c1c' : '#475569';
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
    var order = ['phh2o', 'cec', 'soc', 'nitrogen', 'bdod', 'cfvo', 'sand', 'silt', 'clay'];
    var html = '';
    order.forEach(function (key) {
      var prop = p[key];
      if (!prop) return;
      html += cardHtml(prop.label || key, fmt(prop.q50), prop.unit || '', qRange(prop));
    });
    wrap.innerHTML = html || '<div style="color:#78716c;">Sin propiedades para esta profundidad.</div>';
  }

  function renderTexture(cache, depth) {
    var wrap = document.getElementById('edaficoTexture');
    if (!wrap) return;
    var der = cache && cache.by_depth && cache.by_depth[depth] && cache.by_depth[depth].derived;
    var tex = der && der.texture;
    if (!tex) {
      wrap.innerHTML = '';
      return;
    }
    var normNote = tex.fractions_normalized
      ? ' <span style="color:#a16207;">(fracciones normalizadas a 100%)</span>'
      : '';
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_texture_title', 'Caracterización textural') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:#44403c;">' +
      '<div><strong>Arena</strong> ' +
      fmt(tex.sand) +
      '%</div>' +
      '<div><strong>Limo</strong> ' +
      fmt(tex.silt) +
      '%</div>' +
      '<div><strong>Arcilla</strong> ' +
      fmt(tex.clay) +
      '%</div>' +
      '<div><strong>USDA</strong> ' +
      (tex.class_usda || '—') +
      normNote +
      '</div>' +
      '</div>' +
      '<div style="margin-top:10px;height:12px;border-radius:999px;overflow:hidden;display:flex;background:#f5f5f4;">' +
      bar(tex.sand, '#eab308') +
      bar(tex.silt, '#a8a29e') +
      bar(tex.clay, '#a16207') +
      '</div>' +
      '<div style="font-size:10px;color:#a8a29e;margin-top:6px;">Amarillo arena · gris limo · café arcilla</div>' +
      '</div>';
  }

  function bar(pct, color) {
    var w = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    return '<span style="display:block;width:' + w + '%;background:' + color + ';height:100%;"></span>';
  }

  function renderWater(cache, depth) {
    var wrap = document.getElementById('edaficoWater');
    if (!wrap) return;
    var block = cache && cache.by_depth && cache.by_depth[depth];
    var p = block && block.properties;
    var w = block && block.derived && block.derived.water;
    if (!p && !w) {
      wrap.innerHTML = '';
      return;
    }
    var rows = '';
    ['wv0010', 'wv0033', 'wv1500'].forEach(function (k) {
      if (!p || !p[k]) return;
      rows +=
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #f5f5f4;">' +
        '<span>' +
        (p[k].label || k) +
        '</span><strong>' +
        fmt(p[k].q50) +
        ' ' +
        (p[k].unit || '') +
        '</strong></div>';
    });
    var derived = '';
    if (w) {
      derived =
        '<div style="margin-top:10px;padding:8px 10px;background:#fafaf9;border-radius:8px;font-size:12px;color:#44403c;">' +
        '<div style="font-weight:700;margin-bottom:4px;">Derivados NutriPlant PRO</div>' +
        '<div>Agua pot. disp. 10–1500 kPa: <strong>' +
        fmt(w.awc_10_1500_vol_pct) +
        '%</strong> · lámina ~ <strong>' +
        fmt(w.lamina_awc_10_1500_mm, 1) +
        ' mm</strong></div>' +
        '<div>Agua pot. disp. 33–1500 kPa: <strong>' +
        fmt(w.awc_33_1500_vol_pct) +
        '%</strong> · lámina ~ <strong>' +
        fmt(w.lamina_awc_33_1500_mm, 1) +
        ' mm</strong></div>' +
        '</div>';
    }
    if (!rows && !derived) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_water_title', 'Propiedades hídricas') +
      '</div>' +
      rows +
      derived +
      '</div>';
  }

  function renderProfile(cache) {
    var wrap = document.getElementById('edaficoProfile');
    if (!wrap) return;
    if (!cache || !cache.by_depth) {
      wrap.innerHTML = '';
      return;
    }
    var propKey = 'phh2o';
    var vals = DEPTHS.map(function (d) {
      var block = cache.by_depth[d];
      var v = block && block.properties && block.properties[propKey] && block.properties[propKey].q50;
      return { depth: d, v: Number.isFinite(v) ? v : null };
    });
    var finite = vals.filter(function (x) {
      return x.v != null;
    });
    if (!finite.length) {
      wrap.innerHTML = '';
      return;
    }
    var min = Math.min.apply(
      null,
      finite.map(function (x) {
        return x.v;
      })
    );
    var max = Math.max.apply(
      null,
      finite.map(function (x) {
        return x.v;
      })
    );
    if (max - min < 0.2) {
      min -= 0.5;
      max += 0.5;
    }
    var bars = vals
      .map(function (x) {
        var pct = x.v == null ? 0 : ((x.v - min) / (max - min)) * 100;
        return (
          '<div style="display:flex;align-items:center;gap:8px;margin:4px 0;">' +
          '<div style="width:72px;font-size:11px;color:#78716c;">' +
          x.depth +
          '</div>' +
          '<div style="flex:1;background:#f5f5f4;border-radius:6px;height:16px;overflow:hidden;">' +
          '<div style="width:' +
          (x.v == null ? 0 : Math.max(4, pct)) +
          '%;height:100%;background:linear-gradient(90deg,#a8a29e,#78716c);"></div>' +
          '</div>' +
          '<div style="width:48px;text-align:right;font-size:12px;font-weight:700;color:#44403c;">' +
          (x.v == null ? '—' : fmt(x.v)) +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    // Tabla compacta multi-propiedad
    var keys = ['phh2o', 'cec', 'soc', 'clay', 'sand', 'bdod'];
    var head =
      '<tr><th style="text-align:left;padding:4px 6px;">Prof.</th>' +
      keys
        .map(function (k) {
          var sample =
            cache.by_depth['0-5cm'] &&
            cache.by_depth['0-5cm'].properties &&
            cache.by_depth['0-5cm'].properties[k];
          return '<th style="padding:4px 6px;">' + (sample ? sample.label : k) + '</th>';
        })
        .join('') +
      '</tr>';
    var body = DEPTHS.map(function (d) {
      var props = (cache.by_depth[d] && cache.by_depth[d].properties) || {};
      return (
        '<tr>' +
        '<td style="padding:4px 6px;font-weight:600;">' +
        d +
        '</td>' +
        keys
          .map(function (k) {
            return (
              '<td style="padding:4px 6px;text-align:right;">' +
              (props[k] ? fmt(props[k].q50) : '—') +
              '</td>'
            );
          })
          .join('') +
        '</tr>'
      );
    }).join('');

    wrap.innerHTML =
      '<div style="background:#fff;border:1px solid #e7ddd0;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#5c4030;margin-bottom:8px;">' +
      t('radar.edafico_profile_title', 'Perfil vertical (pH Q50 y tabla)') +
      '</div>' +
      bars +
      '<div style="overflow:auto;margin-top:12px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;color:#44403c;">' +
      '<thead style="background:#fafaf9;">' +
      head +
      '</thead><tbody>' +
      body +
      '</tbody></table></div></div>';
  }

  function renderNotes(cache) {
    var wrap = document.getElementById('edaficoNotes');
    if (!wrap) return;
    var notes = (cache && cache.interpretations) || [];
    if (!notes.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML =
      '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;">' +
      '<div style="font-weight:700;color:#92400e;margin-bottom:6px;">' +
      t('radar.edafico_notes_title', 'Interpretación orientativa') +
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
      '</div>' +
      '</div>';
  }

  function renderMeta(cache, extra) {
    var wrap = document.getElementById('edaficoMeta');
    if (!wrap) return;
    if (!cache) {
      wrap.innerHTML = extra || '';
      return;
    }
    wrap.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;">' +
      '<span><strong>Fuente:</strong> ' +
      (cache.source || 'SoilGrids') +
      '</span>' +
      '<span><strong>Consulta:</strong> ' +
      (cache.queried_at ? String(cache.queried_at).replace('T', ' ').slice(0, 19) : '—') +
      '</span>' +
      '<span><strong>Área:</strong> ' +
      fmt(cache.area_ha, 2) +
      ' ha</span>' +
      '<span><strong>Puntos:</strong> ' +
      (cache.sample_points_ok || cache.pixels_approx || '—') +
      '</span>' +
      '<span><strong>Resolución:</strong> ~' +
      (cache.resolution_m || 250) +
      ' m</span>' +
      (extra ? '<span style="color:#a16207;">' + extra + '</span>' : '') +
      '</div>';
  }

  function renderAll(cache, opts) {
    window.__nutriplantRadarEdaficoCache = cache || null;
    var depthSel = document.getElementById('edaficoDepthSelect');
    var depth = (depthSel && depthSel.value) || '0-5cm';
    renderMeta(cache, opts && opts.extra);
    renderCards(cache, depth);
    renderTexture(cache, depth);
    renderWater(cache, depth);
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

  async function refreshStatus() {
    setHint(t('radar.edafico_loading_status', 'Revisando estado…'));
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
      } else {
        renderAll(null);
        setHint(t('radar.edafico_ready', 'Predio listo. Pulsa consultar para obtener SoilGrids.'));
      }
    } catch (e) {
      setHint(String(e.message || e), true);
    }
  }

  async function generate(force) {
    var btn = document.getElementById('edaficoBtnGenerate');
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('radar.edafico_busy', 'Consultando SoilGrids…');
    }
    setHint(t('radar.edafico_querying', 'Consultando SoilGrids (ISRIC). Puede tardar unos segundos…'));
    try {
      var data = await callApi(force ? 'refresh' : 'generate', force);
      if (!data) return;
      renderAll(data.cache, {
        extra: data.from_cache
          ? data.provider_error
            ? 'Proveedor no disponible — caché previa'
            : 'Desde caché'
          : data.saved
            ? 'Guardado en el proyecto'
            : 'Consultado'
      });
      setHint(
        data.from_cache && data.provider_error
          ? t('radar.edafico_kept_cache', 'SoilGrids no respondió; se conservaron datos previos.')
          : data.from_cache
            ? t('radar.edafico_from_cache', 'Sin cambios de polígono: se reutilizó la consulta guardada.')
            : data.enrich_pending
              ? t(
                  'radar.edafico_ok_partial',
                  'Listo (0–30 cm). Completando perfil 0–200 cm en segundo plano; pulsa Estado en unos segundos.'
                )
              : t('radar.edafico_ok', 'Caracterización edáfica lista.')
      );
      if (data.enrich_pending) {
        setTimeout(function () {
          refreshStatus();
        }, 8000);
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
    var st = document.getElementById('edaficoBtnRefreshStatus');
    var depth = document.getElementById('edaficoDepthSelect');
    if (gen) {
      gen.addEventListener('click', function () {
        generate(true);
      });
    }
    if (st) {
      st.addEventListener('click', function () {
        refreshStatus();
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
