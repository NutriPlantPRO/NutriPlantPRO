/**
 * AirCI — F0 gate + F1 GeoTIFF (visor Leaflet + subida Supabase Storage).
 */
(function () {
  'use strict';

  var META_KEY = 'airci_site_meta_v1';
  var FLIGHT_KEY = 'airci_flight_local_v1';
  var FLIGHT_BY_SITE_KEY = 'airci_flight_by_site_v1';
  var SITE_ID_KEY = 'airci_site_id_v1';
  var CATALOG_KEY = 'airci_projects_catalog_v1';
  var META_BY_SITE_KEY = 'airci_meta_by_site_v1';
  var CANOPY_BY_SITE_KEY = 'airci_canopy_by_site_v1';
  var CANOPY_HISTORY_KEY = 'airci_canopy_history_v1';
  var CANOPY_HISTORY_MAX = 5;
  /** UI limpia: detección la hace Cursor en Mac; no calibración 10 ni selector ChatGPT. */
  var CURSOR_FIRST_UI = true;
  /** Stand-by de conteo/filtros por copa: foco en cobertura foliar de cultivo. */
  var COVERAGE_FOCUS_UI = false;
  var PREDIO_BY_SITE_KEY = 'airci_predio_by_site_v1';

  function setCoverageFocusMode(on) {
    COVERAGE_FOCUS_UI = !!on;
    var app = document.getElementById('aciApp');
    if (app) app.classList.toggle('aci-coverage-focus', COVERAGE_FOCUS_UI);
    // Capas / filtros de ruido por árbol
    document
      .querySelectorAll(
        '#aciLayerBar [data-layer="copas"], #aciLayerBar [data-layer="semaforo"], #aciLayerBar [data-layer="numeros"], #aciLayerBar [data-paint-mode]'
      )
      .forEach(function (btn) {
        if (COVERAGE_FOCUS_UI) {
          btn.hidden = true;
          btn.classList.remove('is-active');
          btn.disabled = true;
        } else {
          btn.hidden = false;
        }
      });
    ['aciLegend', 'aciDeltaLegend', 'aciPhenoLegend', 'aciColorLegend', 'aciResultEdit'].forEach(
      function (id) {
        var el = document.getElementById(id);
        if (el) el.hidden = COVERAGE_FOCUS_UI ? true : el.hidden;
        if (COVERAGE_FOCUS_UI && el) el.hidden = true;
      }
    );
    // Paneles de semáforo / feno / historial / detalle por árbol
    [
      'aciSemCompareTitle',
      'aciSemModeHint',
      'aciSemStatsTable',
      'aciSemBreakdown',
      'aciPhenoPanel',
      'aciDeltaFilter',
      'aciTablePanel'
    ].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var block = el.closest('.aci-orchard-block') || el.closest('.aci-history-block') || el;
      if (id === 'aciTablePanel') {
        el.hidden = COVERAGE_FOCUS_UI;
        return;
      }
      if (block && block !== el) {
        if (COVERAGE_FOCUS_UI) block.setAttribute('hidden', '');
        else block.removeAttribute('hidden');
      } else {
        el.hidden = COVERAGE_FOCUS_UI;
      }
    });
    // Historial F4 + bloque semáforo del resumen
    var histPanel = document.getElementById('aciHistoryPanel');
    if (histPanel) histPanel.hidden = COVERAGE_FOCUS_UI;
    var semBlock = document.querySelector('.aci-orchard-block--sem');
    if (semBlock) {
      if (COVERAGE_FOCUS_UI) semBlock.setAttribute('hidden', '');
      else semBlock.removeAttribute('hidden');
    }
    var phenoBlock = document.querySelector('.aci-orchard-block--pheno');
    if (phenoBlock) {
      if (COVERAGE_FOCUS_UI) phenoBlock.setAttribute('hidden', '');
      else phenoBlock.removeAttribute('hidden');
    }
    var lead = document.querySelector('.aci-orchard-lead');
    if (lead) {
      if (COVERAGE_FOCUS_UI) {
        lead.dataset.prevHtml = lead.dataset.prevHtml || lead.innerHTML;
        lead.innerHTML =
          'Modo <strong>cobertura foliar</strong>: % de dosel sobre el predio, m² de cultivo y m³. ' +
          'Conteo de copas, semáforo y filtros por árbol en stand-by.';
      } else if (lead.dataset.prevHtml) {
        lead.innerHTML = lead.dataset.prevHtml;
      }
    }
    var statsTitle = document.getElementById('aciOrchardStatsTitle');
    if (statsTitle) {
      statsTitle.textContent = COVERAGE_FOCUS_UI
        ? 'Indicadores de cobertura foliar'
        : 'Indicadores del predio';
    }
    var banner = document.getElementById('aciCoverageFocusBanner');
    if (!banner) {
      var layerBar = document.getElementById('aciLayerBar');
      if (layerBar && layerBar.parentNode) {
        banner = document.createElement('p');
        banner.id = 'aciCoverageFocusBanner';
        banner.className = 'aci-coverage-focus-banner';
        banner.setAttribute('role', 'status');
        layerBar.parentNode.insertBefore(banner, layerBar);
      }
    }
    if (banner) {
      banner.hidden = !COVERAGE_FOCUS_UI;
      banner.textContent = COVERAGE_FOCUS_UI
        ? 'Foco: cobertura foliar del cultivo · copas/conteo en stand-by'
        : '';
    }
  }

  function setAnalyzeButtonVisible(visible) {
    var analyze = document.getElementById('aciAnalyzeBtn');
    var detectWrap = document.getElementById('aciDetectModeWrap');
    if (CURSOR_FIRST_UI) {
      if (analyze) {
        analyze.hidden = true;
        analyze.setAttribute('aria-hidden', 'true');
      }
      if (detectWrap) {
        detectWrap.hidden = true;
        detectWrap.setAttribute('aria-hidden', 'true');
      }
      return;
    }
    if (analyze) {
      analyze.hidden = !visible;
      analyze.setAttribute('aria-hidden', visible ? 'false' : 'true');
    }
  }
  var TREE_COLLAPSE_KEY = 'airci_tree_collapse_v1';
  var BASEMAP_KEY = 'airci_basemap_v1';
  /** Misma API Key que NutriPlant (map.js) — Google Maps como fondo AirCI */
  var GOOGLE_MAPS_KEY = 'AIzaSyBWjzVfDemtQqq0Cy-Tr0VaHinV2bdlN1k';
  var OWNER_EMAIL = 'admin@nutriplantpro.com';
  var SESSION_MAX_MS = 12 * 60 * 60 * 1000;
  var API = '/api/airci-ortho';
  var API_AI = '/api/airci-canopy-ai';
  var API_PRO = '/api/airci-canopy-detect';
  var API_RADAR = '/api/airci-radar';
  var DETECT_MODEL_KEY = 'airci_detect_model_v2';
  var PREVIEW_WARN_BYTES = 80 * 1024 * 1024;
  /** Margen al encuadrar orto/copas: espacio libre para arrastrar arriba/abajo/lados. */
  var MAP_FIT_PADDING = [110, 110];
  var MAP_FIT_PADDING_TREE = [72, 72];

  var gateEl = document.getElementById('aciGate');
  var appEl = document.getElementById('aciApp');
  var errEl = document.getElementById('aciGateError');
  var pinForm = document.getElementById('aciPinForm');
  var pinInput = document.getElementById('aciPinInput');
  var saveHint = document.getElementById('aciSaveHint');
  var saveTimer = null;
  var cloudSyncTimer = null;

  var map = null;
  var rasterLayer = null;
  var basemapLayer = null;
  var activeBasemap = 'sat';
  var googleMapsPromise = null;
  var lastBounds = null;
  var currentGeoraster = null;
  var canopyResult = null;
  var canopyOutlineLayer = null;
  var canopyFillLayer = null;
  var coverageLayer = null;
  var coverageGapsLayer = null;
  var canopyLabelLayer = null;
  var activeLayer = 'ortho'; // compat: última capa tocada
  var layerOn = {
    ortho: true,
    cobertura: false,
    huecos: false,
    copas: false,
    semaforo: false,
    numeros: false
  };
  var activeSemFilter = 'all';
  /** Filtrar por cambio vs vuelo anterior */
  var activeDeltaFilter = 'all';
  /** sem | delta | pheno | color */
  var paintMode = 'sem';
  /** dom | flor | brote | veg | atyp */
  var phenoPaintKey = 'dom';
  /** Filtrar por dominante fenológico */
  var activePhenoFilter = 'all';
  var treeLayersById = {};
  var orthoLoadInFlight = false;
  var professionalLayer = null;
  var professionalRenderer = null;
  var professionalResultId = null;
  var professionalStats = null;
  var professionalFittedResultId = null;
  var professionalPollTimer = null;
  var professionalViewportTimer = null;
  var professionalViewportRequestId = 0;
  var activeProfessionalJobId = null;
  var PROFESSIONAL_TABLE_PAGE = 400;
  var professionalTableOffset = 0;
  var professionalTableTotal = 0;
  var professionalTableRequestId = 0;
  var professionalTableResultId = null;
  var professionalSemCounts = null;
  var calibrationSamples = [];
  var calibrationActive = false;
  var calibrationReady = false;
  var calibrationLayer = null;
  var calibrationVertexLayer = null;
  var calibrationCandidates = null;
  var calibrationSelectedIndex = -1;
  var calibrationAddPoint = false;
  var professionalEditMode = false;
  var professionalAddMode = false;
  var professionalSelectedTree = null;
  var browserSelectedTree = null;
  var professionalEditLayer = null;
  var predioRing = [];
  var predioClosed = false;
  var predioDrawing = false;
  var predioLayer = null;
  var predioVertexLayer = null;
  var radarLayers = { ndvi: null, ndmi: null, ndre: null, rgb: null };
  var radarActiveKey = null;
  var radarBusy = false;
  var radarMeta = null;


  function showError(msg) {
    if (!errEl) return;
    errEl.textContent = msg || '';
    errEl.classList.toggle('is-visible', !!msg);
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function peekSiteId() {
    try {
      var id = localStorage.getItem(SITE_ID_KEY);
      if (id && /^[0-9a-f-]{36}$/i.test(id)) return id;
    } catch (e) {}
    return null;
  }

  function getSiteId() {
    try {
      var id = peekSiteId();
      if (id) return id;
      id = uuid();
      localStorage.setItem(SITE_ID_KEY, id);
      return id;
    } catch (e) {
      return uuid();
    }
  }

  /** Análisis vacío sin agrícola/predio: no debe inventar carpetas "Sin agrícola". */
  function isGhostProjectMeta(meta) {
    meta = meta || {};
    var title = String(meta.title || '').trim();
    var agricola = String(meta.agricola || '').trim();
    var predio = String(meta.predio || '').trim();
    var cultivo = String(meta.cultivo || '').trim();
    return !agricola && !predio && !cultivo && (!title || /^nuevo análisis$/i.test(title));
  }

  function hasAdminSession() {
    try {
      if (localStorage.getItem('admin_logged_in') !== 'true') return false;
      var user = String(localStorage.getItem('admin_username') || '').trim().toLowerCase();
      if (user && user !== OWNER_EMAIL) return false;
      var ts = parseInt(localStorage.getItem('admin_session_timestamp') || '0', 10);
      if (ts && Date.now() - ts > SESSION_MAX_MS) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function formatBytes(n) {
    if (n == null || !Number.isFinite(n)) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function setMapStatus(text, kind) {
    var el = document.getElementById('aciMapStatus');
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = '';
      el.classList.remove('is-error', 'is-ok');
      return;
    }
    el.hidden = false;
    el.textContent = text;
    el.classList.toggle('is-error', kind === 'error');
    el.classList.toggle('is-ok', kind === 'ok');
  }

  function updateMetrics(info) {
    info = info || {};
    var fileEl = document.getElementById('aciMetricFile');
    var cloudEl = document.getElementById('aciMetricCloud');
    var treesEl = document.getElementById('aciMetricTrees');
    var treesSub = document.getElementById('aciMetricTreesSub');
    var coverEl = document.getElementById('aciMetricCover');
    var coverSub = document.getElementById('aciMetricCoverSub');
    var bareEl = document.getElementById('aciMetricBare');
    var bareSub = document.getElementById('aciMetricBareSub');
    var meanEl = document.getElementById('aciMetricMean');
    var densEl = document.getElementById('aciMetricDensity');
    var densSub = document.getElementById('aciMetricDensitySub');
    var haEl = document.getElementById('aciMetricHa');
    var haSub = document.getElementById('aciMetricHaSub');
    if (fileEl) {
      fileEl.textContent = info.filename
        ? String(info.filename).slice(0, 22)
        : info.cloud
          ? String(info.cloud).slice(0, 18)
          : '—';
    }
    if (cloudEl) {
      cloudEl.textContent = info.cloud_sub || info.crs || (info.byte_size ? formatBytes(info.byte_size) : 'nube');
    }
    if (treesEl && info.treeCount != null) {
      treesEl.textContent = COVERAGE_FOCUS_UI ? '—' : String(info.treeCount);
    }
    if (treesSub) {
      treesSub.textContent = COVERAGE_FOCUS_UI ? 'stand-by' : 'copas detectadas';
    }
    var treesMetric = treesEl && treesEl.closest ? treesEl.closest('.aci-metric') : null;
    var densMetric = densEl && densEl.closest ? densEl.closest('.aci-metric') : null;
    var meanMetric = meanEl && meanEl.closest ? meanEl.closest('.aci-metric') : null;
    if (treesMetric) treesMetric.hidden = !!COVERAGE_FOCUS_UI;
    if (densMetric) densMetric.hidden = !!COVERAGE_FOCUS_UI;
    if (meanMetric) meanMetric.hidden = !!COVERAGE_FOCUS_UI;
    if (coverSub && COVERAGE_FOCUS_UI) {
      /* labels handled below */
    }
    var coverMetricLabel = coverEl && coverEl.parentElement && coverEl.parentElement.querySelector('small');
    if (coverMetricLabel) {
      coverMetricLabel.textContent = COVERAGE_FOCUS_UI ? 'Cobertura foliar' : 'Cobertura total';
    }
    var bareMetricLabel = bareEl && bareEl.parentElement && bareEl.parentElement.querySelector('small');
    if (bareMetricLabel) {
      bareMetricLabel.textContent = COVERAGE_FOCUS_UI ? 'Sin cobertura foliar' : 'Sin cobertura';
    }
    if (coverEl && info.coverPct != null) {
      coverEl.textContent = Number(info.coverPct).toFixed(1) + '%';
      if (coverSub) {
        var m2 =
          info.cultivationSurfaceM2 != null
            ? Number(info.cultivationSurfaceM2)
            : info.canopyAreaM2 != null
              ? Number(info.canopyAreaM2)
              : null;
        var vol =
          info.canopyVolumeM3 != null && Number.isFinite(Number(info.canopyVolumeM3))
            ? Number(info.canopyVolumeM3)
            : null;
        if (m2 != null && Number.isFinite(m2) && vol != null) {
          coverSub.textContent =
            m2.toLocaleString('es-MX', { maximumFractionDigits: 0 }) +
            ' m² · ~' +
            vol.toLocaleString('es-MX', { maximumFractionDigits: 0 }) +
            ' m³';
        } else if (m2 != null && Number.isFinite(m2)) {
          coverSub.textContent =
            m2.toLocaleString('es-MX', { maximumFractionDigits: 0 }) + ' m² cultivo';
        } else {
          coverSub.textContent = 'superficie de cultivo';
        }
      }
    }
    if (bareEl) {
      if (info.barePct != null && Number.isFinite(Number(info.barePct))) {
        bareEl.textContent = Number(info.barePct).toFixed(1) + '%';
      } else if (info.coverPct != null && Number.isFinite(Number(info.coverPct))) {
        bareEl.textContent = Math.max(0, 100 - Number(info.coverPct)).toFixed(1) + '%';
      }
      if (bareSub) {
        bareSub.textContent =
          info.bareAreaM2 != null && Number.isFinite(Number(info.bareAreaM2))
            ? Number(info.bareAreaM2).toLocaleString('es-MX', {
                maximumFractionDigits: 0
              }) + ' m² libres'
            : 'suelo / espacio libre';
      }
    }
    if (meanEl && info.meanArea != null) {
      var meanSub = document.getElementById('aciMetricMeanSub');
      if (info.meanAreaM2 != null && Number.isFinite(info.meanAreaM2)) {
        meanEl.textContent = info.meanAreaM2.toFixed(2) + ' m²';
        if (meanSub) meanSub.textContent = 'copa media del lote';
      } else {
        meanEl.textContent = Math.round(info.meanArea).toLocaleString('es-MX');
        if (meanSub) meanSub.textContent = 'píxeles de copa';
      }
    }
    if (haEl) {
      if (info.orthoAreaHa != null && Number.isFinite(Number(info.orthoAreaHa))) {
        haEl.textContent = Number(info.orthoAreaHa).toFixed(2) + ' ha';
        if (haSub) {
          haSub.textContent =
            info.gsdCm != null
              ? 'GSD ' + Number(info.gsdCm).toFixed(1) + ' cm/px'
              : 'orto georreferenciado';
        }
      } else if (info.hasScale === false || info.treeCount != null) {
        haEl.textContent = '—';
        if (haSub) haSub.textContent = 'sin escala geo';
      }
    }
    if (densEl) {
      var refDens = null;
      if (info.targetTreesPerHa != null && Number.isFinite(Number(info.targetTreesPerHa))) {
        refDens = Number(info.targetTreesPerHa);
      } else {
        try {
          var metaDens = Number(collectMeta().densidad_ha);
          if (Number.isFinite(metaDens) && metaDens >= 50 && metaDens <= 5000) refDens = metaDens;
        } catch (eDens) {}
      }
      var detDens =
        info.treesPerHa != null && Number.isFinite(Number(info.treesPerHa))
          ? Number(info.treesPerHa)
          : null;
      // La dens. del productor manda; la de detección es solo estimado (puede faltar copas).
      if (refDens != null) {
        densEl.textContent = Math.round(refDens).toLocaleString('es-MX');
        if (densSub) {
          densSub.textContent =
            detDens != null
              ? 'ref. huerta · det. ~' + Math.round(detDens).toLocaleString('es-MX')
              : 'referencia del predio';
        }
      } else if (detDens != null) {
        densEl.textContent = Math.round(detDens).toLocaleString('es-MX');
        if (densSub) densSub.textContent = 'solo detección (pon dens. ref.)';
      } else if (info.treeCount != null) {
        densEl.textContent = '—';
        if (densSub) densSub.textContent = 'pon dens. ref. arriba';
      }
    }
  }

  /** Completa stats viejos (sin máx/mín/CV / geo) a partir de las copas. */
  function enrichStatsFromTrees(stats, trees) {
    stats = stats && typeof stats === 'object' ? Object.assign({}, stats) : {};
    trees = Array.isArray(trees) ? trees : [];
    var areas = trees
      .map(function (t) {
        return Number(t.areaPx);
      })
      .filter(function (n) {
        return Number.isFinite(n) && n > 0;
      });
    if (!areas.length && stats.count == null) return stats;

    if (areas.length) {
      var minA = Math.min.apply(null, areas);
      var maxA = Math.max.apply(null, areas);
      var mean = Number(stats.meanArea);
      if (!Number.isFinite(mean) || mean <= 0) {
        var sum = 0;
        areas.forEach(function (a) {
          sum += a;
        });
        mean = sum / areas.length;
        stats.meanArea = mean;
      }
      var std = Number(stats.stdArea);
      if (!Number.isFinite(std) || std < 0) {
        var v = 0;
        areas.forEach(function (a) {
          var d = a - mean;
          v += d * d;
        });
        std = Math.sqrt(v / areas.length);
        stats.stdArea = std;
      }
      if (stats.minArea == null) stats.minArea = minA;
      if (stats.maxArea == null) stats.maxArea = maxA;
      if (stats.cvPct == null && mean > 0) stats.cvPct = (std / mean) * 100;
      if (stats.maxVsMeanPct == null && mean > 0) {
        stats.maxVsMeanPct = ((maxA - mean) / mean) * 100;
      }
      if (stats.minVsMeanPct == null && mean > 0) {
        stats.minVsMeanPct = ((minA - mean) / mean) * 100;
      }
      if (stats.maxMinRatio == null && minA > 0) stats.maxMinRatio = maxA / minA;
    }
    if (stats.coverPct != null && stats.barePct == null) {
      stats.barePct = Math.max(0, 100 - Number(stats.coverPct));
    }
    if (stats.count == null) stats.count = trees.length;

    var gsd = Number(stats.gsdM);
    var hasScale =
      stats.hasScale === true || (Number.isFinite(gsd) && gsd > 0);
    if (stats.hasScale == null) stats.hasScale = hasScale;
    if (hasScale && Number.isFinite(gsd) && gsd > 0) {
      if (stats.gsdCm == null) stats.gsdCm = gsd * 100;
      var totalPx = Number(stats.totalPixels);
      if (!Number.isFinite(totalPx) || totalPx <= 0) {
        var w = Number(stats.width);
        var h = Number(stats.height);
        if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
          totalPx = w * h;
          stats.totalPixels = totalPx;
        }
      }
      var retained = Number(stats.vegPixels);
      if (!Number.isFinite(retained) || retained < 0) {
        retained = 0;
        trees.forEach(function (t) {
          retained += Number(t.areaPx) || 0;
        });
        stats.vegPixels = retained;
      }
      if (stats.orthoAreaM2 == null && totalPx > 0) {
        stats.orthoAreaM2 = totalPx * gsd * gsd;
      }
      if (stats.orthoAreaHa == null && stats.orthoAreaM2 != null) {
        stats.orthoAreaHa = stats.orthoAreaM2 / 10000;
      }
      if (stats.canopyAreaM2 == null) {
        stats.canopyAreaM2 = retained * gsd * gsd;
      }
      if (stats.bareAreaM2 == null && stats.orthoAreaM2 != null) {
        stats.bareAreaM2 = Math.max(0, stats.orthoAreaM2 - stats.canopyAreaM2);
      }
      if (
        stats.treesPerHa == null &&
        stats.orthoAreaHa != null &&
        stats.orthoAreaHa > 0 &&
        stats.count
      ) {
        stats.treesPerHa = stats.count / stats.orthoAreaHa;
      }
      if (stats.meanAreaM2 == null && stats.meanArea != null) {
        stats.meanAreaM2 = Number(stats.meanArea) * gsd * gsd;
      }
      if (stats.minAreaM2 == null && stats.minArea != null) {
        stats.minAreaM2 = Number(stats.minArea) * gsd * gsd;
      }
      if (stats.maxAreaM2 == null && stats.maxArea != null) {
        stats.maxAreaM2 = Number(stats.maxArea) * gsd * gsd;
      }
    }
    return stats;
  }

  function fmtHa(v) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    return Number(v).toFixed(2) + ' ha';
  }

  function fmtM2(v) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    var n = Number(v);
    if (n >= 1000) {
      return n.toLocaleString('es-MX', { maximumFractionDigits: 0 }) + ' m²';
    }
    return n.toFixed(1) + ' m²';
  }

  function syncScaleBadge(hasScale, gsdCm) {
    var badge = document.getElementById('aciScaleBadge');
    if (!badge) return;
    badge.hidden = false;
    if (hasScale) {
      badge.className = 'aci-scale-badge aci-scale-badge--ok';
      badge.textContent =
        'Escala OK' +
        (gsdCm != null && Number.isFinite(Number(gsdCm))
          ? ' · GSD ' + Number(gsdCm).toFixed(1) + ' cm/px'
          : '');
      badge.title = 'GeoTIFF georreferenciado: ha, m² y densidad son fiables';
    } else {
      badge.className = 'aci-scale-badge aci-scale-badge--warn';
      badge.textContent = 'Solo píxeles';
      badge.title =
        'Sube un GeoTIFF georreferenciado (WebODM) para ha, m² y árboles/ha';
    }
  }

  function areaLabel(px, m2) {
    if (m2 != null && Number.isFinite(Number(m2))) {
      return Number(m2).toFixed(2) + ' m²';
    }
    if (px == null || !Number.isFinite(Number(px))) return '—';
    return Math.round(Number(px)).toLocaleString('es-MX') + ' px';
  }

  function renderAnalysisSummary(result) {
    var panel = document.getElementById('aciSummaryPanel');
    var list = document.getElementById('aciSummaryList');
    if (!panel || !list) return;
    var professionalCount =
      result &&
      result.source === 'professional' &&
      result.stats &&
      Number(result.stats.count);
    var hasCoverageStats =
      !!(result && result.stats && result.stats.coverPct != null) ||
      !!(result && result.coverage && result.coverage.coverPct != null) ||
      !!(
        result &&
        result.coverage &&
        result.coverage.polygons &&
        result.coverage.polygons.length
      );
    if (
      !result ||
      ((!result.trees || !result.trees.length) &&
        !(Number.isFinite(professionalCount) && professionalCount > 0) &&
        !hasCoverageStats)
    ) {
      list.innerHTML = '';
      var brEmpty = document.getElementById('aciSemBreakdown');
      if (brEmpty) brEmpty.innerHTML = '';
      var semBodyEmpty = document.getElementById('aciSemStatsBody');
      if (semBodyEmpty) semBodyEmpty.innerHTML = '';
      var badgeHide = document.getElementById('aciScaleBadge');
      if (badgeHide) badgeHide.hidden = true;
      panel.hidden = true;
      return;
    }
    var s = enrichStatsFromTrees(result.stats || {}, result.trees || []);
    if (result.coverage && typeof result.coverage === 'object') {
      if (s.coverPct == null && result.coverage.coverPct != null) {
        s.coverPct = result.coverage.coverPct;
      }
      if (s.barePct == null && result.coverage.barePct != null) {
        s.barePct = result.coverage.barePct;
      }
      if (s.cultivationSurfaceM2 == null && result.coverage.cultivationSurfaceM2 != null) {
        s.cultivationSurfaceM2 = result.coverage.cultivationSurfaceM2;
        s.canopyAreaM2 = result.coverage.cultivationSurfaceM2;
      }
      if (s.canopyVolumeM3 == null && result.coverage.canopyVolumeM3 != null) {
        s.canopyVolumeM3 = result.coverage.canopyVolumeM3;
      }
      if (s.meanCanopyHeightM == null && result.coverage.meanCanopyHeightM != null) {
        s.meanCanopyHeightM = result.coverage.meanCanopyHeightM;
      }
    }
    var cover = s.coverPct != null ? Number(s.coverPct) : null;
    var bare =
      s.barePct != null
        ? Number(s.barePct)
        : cover != null
          ? Math.max(0, 100 - cover)
          : null;
    var hasScale = !!s.hasScale || s.predioAreaHa != null || s.cultivationSurfaceM2 != null;
    syncScaleBadge(hasScale, s.gsdCm);

    var coverM2 =
      s.cultivationSurfaceM2 != null
        ? Number(s.cultivationSurfaceM2)
        : s.canopyAreaM2 != null
          ? Number(s.canopyAreaM2)
          : null;
    var coverValue =
      cover != null
        ? cover.toFixed(1) + '%' + (coverM2 != null ? ' · ' + fmtM2(coverM2) : '')
        : '—';
    var bareValue =
      bare != null
        ? bare.toFixed(1) +
          '%' +
          (hasScale && s.bareAreaM2 != null ? ' · ' + fmtM2(s.bareAreaM2) : '')
        : '—';
    var volNote =
      coverM2 != null
        ? Number(coverM2).toLocaleString('es-MX', { maximumFractionDigits: 0 }) +
          ' m² de dosel foliar' +
          (s.canopyVolumeM3 != null
            ? ' · ~' +
              Number(s.canopyVolumeM3).toLocaleString('es-MX', {
                maximumFractionDigits: 0
              }) +
              ' m³ (alt. ' +
              (s.meanCanopyHeightM != null ? Number(s.meanCanopyHeightM) : 4) +
              ' m)'
            : '')
        : 'Dosel foliar ÷ predio (no calle entre hileras)';

    var rows;
    if (
      COVERAGE_FOCUS_UI ||
      (hasCoverageStats && !(result.trees && result.trees.length))
    ) {
      rows = [
        {
          label: 'Cobertura foliar',
          value: coverValue,
          note: volNote,
          cls: 'aci-sum--accent'
        },
        {
          label: 'Sin cobertura foliar',
          value: bareValue,
          note: 'Calle / huecos / suelo dentro del predio (100% − foliar)',
          cls: 'aci-sum--warn'
        },
        {
          label: 'Área del predio',
          value:
            s.predioAreaHa != null
              ? fmtHa(s.predioAreaHa)
              : hasScale
                ? fmtHa(s.orthoAreaHa)
                : '—',
          note: 'Denominador del % (predio dibujado)',
          cls: 'aci-sum--accent'
        },
        {
          label: 'Huecos locales (claros)',
          value: (function () {
            var list = (result.coverage && result.coverage.gaps) || [];
            var n =
              list.length ||
              (s.gapsCount != null ? Number(s.gapsCount) : null);
            var tm =
              result.coverage && result.coverage.gapsTotalM2 != null
                ? Number(result.coverage.gapsTotalM2)
                : s.gapsTotalM2 != null
                  ? Number(s.gapsTotalM2)
                  : null;
            if (n == null || n === 0) return '—';
            return (
              n +
              ' claros' +
              (tm != null
                ? ' · ' +
                  tm.toLocaleString('es-MX', { maximumFractionDigits: 0 }) +
                  ' m²'
                : '')
            );
          })(),
          note:
            'Claros concretos dentro de la masa de cultivo (capa Huecos). No incluye calle entre hileras.',
          cls: 'aci-sum--warn'
        },
        {
          label: 'Mayores huecos',
          value: (function () {
            var gaps = (result.coverage && result.coverage.gaps) || [];
            if (!gaps.length && s.gapsTopM2 && s.gapsTopM2.length) {
              gaps = s.gapsTopM2.map(function (a, i) {
                return { id: 'hueco-' + (i + 1), areaM2: a };
              });
            }
            if (!gaps.length) return '—';
            return gaps
              .slice(0, 5)
              .map(function (g) {
                return (
                  Math.round(Number(g.areaM2 || 0)).toLocaleString('es-MX') + ' m²'
                );
              })
              .join(' · ');
          })(),
          note: 'Los 5 claros más grandes — activa capa «Huecos / sin dosel» para verlos en mapa',
          cls: 'aci-sum--warn'
        },
        {
          label: 'Método',
          value: String(s.coverageMethod || (result.coverage && result.coverage.method) || 'dosel'),
          note: 'Unión de contornos de copa (DF+SAM). Conteo de árboles en stand-by.'
        },
        {
          label: 'GSD',
          value:
            s.gsdCm != null
              ? Number(s.gsdCm).toFixed(1) + ' cm/px'
              : '—',
          note: 'Resolución del ortomosaico'
        }
      ];
    } else {
      rows = [
      {
        label: 'Copas en mapa',
        value: String(s.count != null ? s.count : (result.trees && result.trees.length) || 0),
        note: 'Inventario dibujado (estimado). El KPI es el contorno, no empatar densidad.',
        cls: ''
      },
      {
        label: 'Superficie analizada',
        value: hasScale ? fmtHa(s.orthoAreaHa) : '—',
        note: hasScale
          ? 'Área del ortomosaico (ancho × alto × GSD²)'
          : 'Requiere GeoTIFF georreferenciado (WebODM)',
        cls: hasScale ? 'aci-sum--accent' : 'aci-sum--warn'
      },
      {
        label: 'Cobertura (franjas / dosel)',
        value: coverValue,
        note: volNote,
        cls: 'aci-sum--accent'
      },
      {
        label: 'Superficie sin cobertura',
        value: bareValue,
        note: 'Calles / huecos / suelo (100% − cobertura)',
        cls: 'aci-sum--warn'
      },
      {
        label: 'Densidad (productor)',
        value: (function () {
          var ref =
            s.targetTreesPerHa != null
              ? Number(s.targetTreesPerHa)
              : Number((collectMeta() || {}).densidad_ha);
          if (Number.isFinite(ref) && ref >= 50) {
            return Math.round(ref).toLocaleString('es-MX') + ' /ha';
          }
          return '—';
        })(),
        note: 'Lo que dijo el productor. No se compara ni se fuerza contra la detección.'
      },
      {
        label: 'GSD',
        value:
          hasScale && s.gsdCm != null
            ? Number(s.gsdCm).toFixed(1) + ' cm/px'
            : 'sin georreferencia usable',
        note: hasScale
          ? 'Tamaño de un píxel en el terreno'
          : 'Sube TIFF geo para ha, m² y densidad'
      },
      {
        label: 'Confianza media detección',
        value:
          s.meanConfidence != null && Number.isFinite(Number(s.meanConfidence))
            ? Math.round(Number(s.meanConfidence)) + '%'
            : '—',
        note: 'Promedio 0–100 (forma, ExG, tamaño, borde)',
        cls: 'aci-sum--accent'
      },
      {
        label: 'Candidatos excluidos',
        value:
          s.excludedTotal != null
            ? String(s.excludedTotal) +
              (s.candidatesRaw != null ? ' / ' + s.candidatesRaw + ' raw' : '')
            : '—',
        note: [
          s.excludedShape ? 'forma ' + s.excludedShape : null,
          s.excludedGiant ? 'gigantes ' + s.excludedGiant : null,
          s.excludedOutlier ? 'outliers ' + s.excludedOutlier : null,
          s.excludedLowConf ? 'baja conf. ' + s.excludedLowConf : null
        ]
          .filter(Boolean)
          .join(' · ') || 'Pasto/borde/outliers filtrados',
        cls: s.excludedTotal ? 'aci-sum--warn' : ''
      },
      {
        label: 'Área promedio de copa',
        value: areaLabel(s.meanArea, s.meanAreaM2),
        note: 'Promedio del tamaño de copa en el lote'
      },
      {
        label: 'Copa máxima',
        value: areaLabel(s.maxArea, s.maxAreaM2),
        note:
          s.maxVsMeanPct != null && Number.isFinite(Number(s.maxVsMeanPct))
            ? (Number(s.maxVsMeanPct) >= 0 ? '+' : '') +
              Number(s.maxVsMeanPct).toFixed(1) +
              '% vs promedio'
            : 'La más grande del predio'
      },
      {
        label: 'Copa mínima',
        value: areaLabel(s.minArea, s.minAreaM2),
        note:
          s.minVsMeanPct != null && Number.isFinite(Number(s.minVsMeanPct))
            ? (Number(s.minVsMeanPct) >= 0 ? '+' : '') +
              Number(s.minVsMeanPct).toFixed(1) +
              '% vs promedio'
            : 'La más chica del predio'
      },
      {
        label: 'Desviación estándar',
        value:
          s.stdArea != null && Number.isFinite(Number(s.stdArea))
            ? hasScale && s.gsdM
              ? fmtM2(Number(s.stdArea) * s.gsdM * s.gsdM) +
                ' · ' +
                Math.round(Number(s.stdArea)).toLocaleString('es-MX') +
                ' px'
              : Math.round(Number(s.stdArea)).toLocaleString('es-MX') + ' px'
            : '—',
        note: 'Dispersión de tamaños alrededor del promedio'
      },
      {
        label: 'Coeficiente de variación',
        value:
          s.cvPct != null && Number.isFinite(Number(s.cvPct))
            ? Number(s.cvPct).toFixed(1) + '%'
            : '—',
        note: 'Qué tan pareja está la huerta (más bajo = más uniforme)'
      },
      {
        label: 'Copa mayor ÷ copa menor',
        value:
          s.maxMinRatio != null && Number.isFinite(Number(s.maxMinRatio))
            ? Number(s.maxMinRatio).toFixed(1) + '×'
            : '—',
        note: 'Cuántas veces cabe la mínima en la máxima'
      }
    ];
    }

    var match = s.match || (result.stats && result.stats.match);
    if (!COVERAGE_FOCUS_UI && match && match.hasHistory) {
      rows.push({
        label: 'Match vs vuelo anterior',
        value:
          match.matched +
          ' emparejados · ' +
          match.neu +
          ' nuevos · ' +
          match.missing +
          ' faltantes',
        note: match.useGeo
          ? 'ID estable por proximidad GPS'
          : 'ID estable por proximidad en coords de imagen',
        cls: 'aci-sum--accent'
      });
      if (match.meanDeltaPct != null) {
        rows.push({
          label: 'Δ área media vs anterior',
          value:
            (match.meanDeltaPct >= 0 ? '+' : '') +
            match.meanDeltaPct.toFixed(1) +
            '%',
          note:
            'Creció ' +
            (match.grown || 0) +
            ' · redujo ' +
            (match.shrunk || 0) +
            ' · estable ' +
            (match.flat || 0),
          cls: match.meanDeltaPct < -5 ? 'aci-sum--warn' : 'aci-sum--accent'
        });
      }
    }

    if (!COVERAGE_FOCUS_UI && s.hasPhenology) {
      var pmeta =
        window.AirCICanopy && AirCICanopy.PHENO_META
          ? AirCICanopy.PHENO_META
          : {};
      var dlab =
        s.dominantOrchard && pmeta[s.dominantOrchard]
          ? pmeta[s.dominantOrchard].label
          : s.dominantOrchard || '—';
      rows.push({
        label: 'Fenología dominante (lote)',
        value: dlab,
        note:
          'Media flor ' +
          (s.meanFlorPct != null ? s.meanFlorPct.toFixed(1) : '—') +
          '% · brote ' +
          (s.meanBrotePct != null ? s.meanBrotePct.toFixed(1) : '—') +
          '% · veg ' +
          (s.meanVegPct != null ? s.meanVegPct.toFixed(1) : '—') +
          '%',
        cls: 'aci-sum--accent'
      });
      rows.push({
        label: 'Coloración atípica (media)',
        value:
          s.meanAtypicalPct != null ? s.meanAtypicalPct.toFixed(1) + '%' : '—',
        note: 'Métrica paralela — no implica deficiencia ni enfermedad',
        cls: 'aci-sum--warn'
      });
    }

    if (!COVERAGE_FOCUS_UI && s.hasColorScore) {
      rows.push({
        label: 'AirCI Color Score (GLI)',
        value:
          'P10 ' +
          (s.gliP10 != null ? Number(s.gliP10).toFixed(2) : '—') +
          ' · P50 ' +
          (s.gliP50 != null ? Number(s.gliP50).toFixed(2) : '—') +
          ' · P90 ' +
          (s.gliP90 != null ? Number(s.gliP90).toFixed(2) : '—'),
        note:
          'Verdor 0–100 vs predio (no es salud). 0–20 bronce · 41–60 promedio · 81–100 intenso',
        cls: 'aci-sum--accent'
      });
    }

    if (!COVERAGE_FOCUS_UI && s.rowCount) {
      rows.splice(1, 0, {
        label: 'Surcos detectados',
        value: String(s.rowCount),
        note: 'Filas de plantación estimadas en el orto'
      });
    }
    list.innerHTML = rows
      .map(function (r) {
        return (
          '<tr' +
          (r.cls ? ' class="' + r.cls + '"' : '') +
          '><td>' +
          r.label +
          '</td><td><strong>' +
          r.value +
          '</strong></td><td>' +
          (r.note || '') +
          '</td></tr>'
        );
      })
      .join('');
    if (COVERAGE_FOCUS_UI) {
      var brCov = document.getElementById('aciSemBreakdown');
      if (brCov) brCov.innerHTML = '';
      var semBodyCov = document.getElementById('aciSemStatsBody');
      if (semBodyCov) semBodyCov.innerHTML = '';
    } else if (result.source === 'professional' && professionalSemCounts) {
      renderSemBreakdownFromCounts(professionalSemCounts);
    } else if (result.source !== 'professional') {
      renderSemBreakdown(result.trees || []);
    }
    renderHistoryPanel(result);
    renderPhenoPanel(result);
    panel.hidden = false;

    var treeDetail = document.getElementById('aciTreeDetail');
    if (treeDetail) {
      // Huertas grandes: el detalle por árbol queda cerrado; el foco es el predio
      var treeN =
        result.source === 'professional'
          ? Number(s.count || professionalTableTotal || (result.trees && result.trees.length) || 0)
          : (result.trees && result.trees.length) || 0;
      if (treeN > 250) treeDetail.open = false;
      else if (treeN <= 80) treeDetail.open = true;
    }
  }

  function clearCanopyLayers() {
    treeLayersById = {};
    clearTimeout(professionalPollTimer);
    clearTimeout(professionalViewportTimer);
    activeProfessionalJobId = null;
    setProfessionalUi(null);
    if (professionalLayer && map) {
      try {
        map.removeLayer(professionalLayer);
      } catch (e0) {}
    }
    professionalLayer = null;
    professionalResultId = null;
    professionalStats = null;
    professionalFittedResultId = null;
    professionalViewportRequestId++;
    professionalTableOffset = 0;
    professionalTableTotal = 0;
    professionalTableRequestId++;
    professionalTableResultId = null;
    professionalSemCounts = null;
    setProfessionalPager(null);
    if (canopyOutlineLayer && map) {
      try {
        map.removeLayer(canopyOutlineLayer);
      } catch (e) {}
    }
    if (canopyFillLayer && map) {
      try {
        map.removeLayer(canopyFillLayer);
      } catch (e) {}
    }
    if (canopyLabelLayer && map) {
      try {
        map.removeLayer(canopyLabelLayer);
      } catch (e2) {}
    }
    canopyOutlineLayer = null;
    canopyFillLayer = null;
    canopyLabelLayer = null;
    canopyResult = null;
    activeSemFilter = 'all';
    activeDeltaFilter = 'all';
    paintMode = 'sem';
    phenoPaintKey = 'dom';
    activePhenoFilter = 'all';
    var histPanel = document.getElementById('aciHistoryPanel');
    if (histPanel) histPanel.hidden = true;
    var phenoPanel = document.getElementById('aciPhenoPanel');
    if (phenoPanel) phenoPanel.hidden = true;
    var deltaLeg = document.getElementById('aciDeltaLegend');
    if (deltaLeg) deltaLeg.hidden = true;
    var phenoLeg = document.getElementById('aciPhenoLegend');
    if (phenoLeg) phenoLeg.hidden = true;
    var colorLeg = document.getElementById('aciColorLegend');
    if (colorLeg) colorLeg.hidden = true;
    var legend = document.getElementById('aciLegend');
    var tablePanel = document.getElementById('aciTablePanel');
    var summaryPanel = document.getElementById('aciSummaryPanel');
    if (legend) legend.hidden = true;
    if (tablePanel) tablePanel.hidden = true;
    if (summaryPanel) summaryPanel.hidden = true;
    var summaryList = document.getElementById('aciSummaryList');
    if (summaryList) summaryList.innerHTML = '';
    var semBreak = document.getElementById('aciSemBreakdown');
    if (semBreak) semBreak.innerHTML = '';
    var semStats = document.getElementById('aciSemStatsBody');
    if (semStats) semStats.innerHTML = '';
    var bareEl = document.getElementById('aciMetricBare');
    if (bareEl) bareEl.textContent = '—';
    document.querySelectorAll(
      '#aciLayerBar [data-layer="copas"], #aciLayerBar [data-layer="semaforo"], #aciLayerBar [data-layer="numeros"], #aciLayerBar [data-paint-mode]'
    ).forEach(function (btn) {
      btn.disabled = true;
      btn.classList.remove('is-active');
    });
    var orthoBtn = document.querySelector('#aciLayerBar [data-layer="ortho"]');
    if (orthoBtn) orthoBtn.classList.add('is-active');
    layerOn = { ortho: true, cobertura: false, copas: false, semaforo: false, numeros: false };
    activeLayer = 'ortho';
    paintMode = 'sem';
    syncPaintModeUi();
  }

  function syncLayerChips() {
    document.querySelectorAll('#aciLayerBar [data-layer]').forEach(function (btn) {
      var key = btn.getAttribute('data-layer');
      btn.classList.toggle('is-active', !!layerOn[key]);
    });
  }

  function applyLayerVisibility() {
    // Ortomosaico: si está off, se oculta; si on, opaco encima del fondo
    if (rasterLayer && map) {
      if (layerOn.ortho) {
        if (!map.hasLayer(rasterLayer)) rasterLayer.addTo(map);
        if (rasterLayer.setOpacity) rasterLayer.setOpacity(1);
      } else if (map.hasLayer(rasterLayer)) {
        map.removeLayer(rasterLayer);
      }
    }
    if (coverageLayer && map) {
      if (layerOn.cobertura) {
        if (!map.hasLayer(coverageLayer)) coverageLayer.addTo(map);
      } else if (map.hasLayer(coverageLayer)) {
        map.removeLayer(coverageLayer);
      }
    }
    if (coverageGapsLayer && map) {
      if (layerOn.huecos) {
        if (!map.hasLayer(coverageGapsLayer)) coverageGapsLayer.addTo(map);
      } else if (map.hasLayer(coverageGapsLayer)) {
        map.removeLayer(coverageGapsLayer);
      }
    }
    if (canopyOutlineLayer && map) {
      if (layerOn.copas) {
        if (!map.hasLayer(canopyOutlineLayer)) canopyOutlineLayer.addTo(map);
      } else if (map.hasLayer(canopyOutlineLayer)) {
        map.removeLayer(canopyOutlineLayer);
      }
    }
    if (canopyFillLayer && map) {
      if (layerOn.semaforo) {
        if (!map.hasLayer(canopyFillLayer)) canopyFillLayer.addTo(map);
      } else if (map.hasLayer(canopyFillLayer)) {
        map.removeLayer(canopyFillLayer);
      }
    }
    // Números solo si su capa está seleccionada
    if (canopyLabelLayer && map) {
      if (layerOn.numeros) {
        if (!map.hasLayer(canopyLabelLayer)) canopyLabelLayer.addTo(map);
        Object.keys(treeLayersById).forEach(function (id) {
          var entry = treeLayersById[id];
          if (!entry || !entry.labelEl) return;
          entry.labelEl.classList.add('aci-tree-label--strong');
          entry.labelEl.classList.remove('aci-tree-label--soft');
        });
      } else if (map.hasLayer(canopyLabelLayer)) {
        map.removeLayer(canopyLabelLayer);
      }
    }
    // Capas satélite: una a la vez (chip activo)
    if (radarActiveKey && radarLayers[radarActiveKey] && map) {
      var satLayer = radarLayers[radarActiveKey];
      if (!map.hasLayer(satLayer)) satLayer.addTo(map);
    }
    bringOverlaysFront();
    var legend = document.getElementById('aciLegend');
    if (legend) legend.hidden = paintMode !== 'sem' || !layerOn.semaforo;
    var deltaLeg = document.getElementById('aciDeltaLegend');
    if (deltaLeg) deltaLeg.hidden = paintMode !== 'delta' || !layerOn.semaforo;
    var phenoLeg = document.getElementById('aciPhenoLegend');
    if (phenoLeg) phenoLeg.hidden = paintMode !== 'pheno' || !layerOn.semaforo;
    var colorLeg = document.getElementById('aciColorLegend');
    if (colorLeg) colorLeg.hidden = paintMode !== 'color' || !layerOn.semaforo;
    syncLayerChips();
  }

  /** Multi-selección: enciende/apaga una capa. Orto no se apaga si es la única activa. */
  function toggleLayer(mode) {
    mode = mode || 'ortho';
    if (!Object.prototype.hasOwnProperty.call(layerOn, mode)) return;
    var next = !layerOn[mode];
    if (!next && mode === 'ortho') {
      var otherOn =
        layerOn.cobertura ||
        layerOn.huecos ||
        layerOn.copas ||
        layerOn.semaforo ||
        layerOn.numeros;
      if (!otherOn) {
        // dejar al menos el orto visible
        next = true;
      }
    }
    layerOn[mode] = next;
    activeLayer = mode;
    applyLayerVisibility();
  }

  /** Enciende capas concretas (sin apagar las demás) — útil tras detectar/restaurar */
  function enableLayers(keys) {
    (keys || []).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(layerOn, k)) layerOn[k] = true;
    });
    if (keys && keys.length) activeLayer = keys[keys.length - 1];
    applyLayerVisibility();
  }

  function setLayerMode(mode) {
    // Compat: activar esa capa (multi), no exclusividad
    toggleLayer(mode);
  }

  function fmtNum(v, digits) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    return Number(v).toLocaleString('es-MX', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  /** % cobertura de una copa vs área total del orto (puede ser muy chico). */
  function fmtCoverPct(v) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    var n = Number(v);
    if (n >= 1) return n.toFixed(2) + '%';
    if (n >= 0.01) return n.toFixed(3) + '%';
    return n.toFixed(4) + '%';
  }

  function treeCoverPct(t) {
    if (!t) return null;
    if (t.coverPct != null && Number.isFinite(Number(t.coverPct))) return Number(t.coverPct);
    var stats = canopyResult && canopyResult.stats;
    var totalPx =
      stats && stats.width && stats.height ? Number(stats.width) * Number(stats.height) : 0;
    if (totalPx > 0 && t.areaPx != null) return (Number(t.areaPx) / totalPx) * 100;
    return null;
  }

  function getAllTrees() {
    return canopyResult && Array.isArray(canopyResult.trees) ? canopyResult.trees : [];
  }

  function treeActiveSem(t) {
    return t && t.sem ? t.sem : null;
  }

  function treesMatchingSem(key) {
    var all = getAllTrees();
    if (!key || key === 'all') return filterByPheno(filterByDelta(all));
    return filterByPheno(
      filterByDelta(
        all.filter(function (t) {
          var sem = treeActiveSem(t);
          return sem && sem.key === key;
        })
      )
    );
  }

  function treeDeltaKey(t) {
    if (!t) return 'new';
    if (t.matchStatus === 'new' || t.deltaAreaPct == null) return 'new';
    var p = Number(t.deltaAreaPct);
    if (p > 5) return 'up';
    if (p < -5) return 'down';
    return 'flat';
  }

  function filterByDelta(trees) {
    if (!activeDeltaFilter || activeDeltaFilter === 'all') return trees;
    return trees.filter(function (t) {
      return treeDeltaKey(t) === activeDeltaFilter;
    });
  }

  function treePaintSem(t) {
    if (!t) return null;
    if (paintMode === 'delta' && t.semDelta) return t.semDelta;
    if (paintMode === 'color' && t.semColor) return t.semColor;
    if (paintMode === 'pheno') {
      if (phenoPaintKey === 'dom' && t.semPheno) return t.semPheno;
      if (
        window.AirCICanopy &&
        AirCICanopy.phenoSemForPct &&
        phenoPaintKey !== 'dom'
      ) {
        var pct =
          phenoPaintKey === 'flor'
            ? t.florPct
            : phenoPaintKey === 'brote'
              ? t.brotePct
              : phenoPaintKey === 'veg'
                ? t.vegPct
                : t.atypicalPct;
        if (phenoPaintKey === 'atyp') {
          return AirCICanopy.phenoSemForPct(pct, 'other');
        }
        return AirCICanopy.phenoSemForPct(pct, phenoPaintKey);
      }
      if (t.semPheno) return t.semPheno;
    }
    return treeActiveSem(t);
  }

  function treePhenoKey(t) {
    return (t && t.phenoDominant) || 'other';
  }

  function filterByPheno(trees) {
    if (!activePhenoFilter || activePhenoFilter === 'all') return trees;
    return trees.filter(function (t) {
      return treePhenoKey(t) === activePhenoFilter;
    });
  }

  function syncSemLegend() {
    var counts = { rojo: 0, amarillo: 0, verde: 0, azul: 0 };
    if (canopyResult && canopyResult.source === 'professional' && professionalSemCounts) {
      counts = Object.assign(counts, professionalSemCounts);
    } else {
      getAllTrees().forEach(function (t) {
        var sem = treeActiveSem(t);
        var k = sem && sem.key;
        if (k && counts[k] != null) counts[k]++;
      });
    }
    Object.keys(counts).forEach(function (k) {
      document.querySelectorAll('[data-sem-count="' + k + '"]').forEach(function (el) {
        el.textContent = counts[k] ? '(' + Number(counts[k]).toLocaleString('es-MX') + ')' : '(0)';
      });
    });
    document.querySelectorAll('[data-sem]').forEach(function (btn) {
      var k = btn.getAttribute('data-sem');
      btn.classList.toggle('is-active', k === activeSemFilter);
      if (k !== 'all') {
        btn.disabled = !counts[k];
        btn.classList.toggle('is-empty', !counts[k]);
      } else {
        btn.disabled = false;
        btn.classList.remove('is-empty');
      }
    });
  }

  function buildSemBreakdown(trees) {
    var meta = {
      rojo: { label: 'Muy bajo', hint: 'Z < −1.5' },
      amarillo: { label: 'Por debajo', hint: '−1.5 ≤ Z < −0.5' },
      verde: { label: 'Promedio', hint: '−0.5 ≤ Z ≤ +0.5' },
      azul: { label: 'Por encima', hint: 'Z > +0.5' }
    };
    var keys = ['rojo', 'amarillo', 'verde', 'azul'];
    var stats =
      canopyResult && canopyResult.stats
        ? enrichStatsFromTrees(canopyResult.stats, trees)
        : {};
    var gsd = Number(stats.gsdM);
    var hasScale = !!stats.hasScale && Number.isFinite(gsd) && gsd > 0;
    var out = {};
    keys.forEach(function (k) {
      out[k] = {
        key: k,
        label: meta[k].label,
        hint: meta[k].hint,
        count: 0,
        areaPx: 0,
        areaM2: 0,
        coverPct: 0,
        meanArea: 0,
        meanAreaM2: null,
        pctTrees: 0,
        hasScale: hasScale
      };
    });
    var n = trees.length || 0;
    trees.forEach(function (t) {
      var sem = treeActiveSem(t);
      var k = sem && sem.key;
      if (!k || !out[k]) return;
      out[k].count += 1;
      var px = Number(t.areaPx) || 0;
      out[k].areaPx += px;
      if (t.areaM2 != null && Number.isFinite(Number(t.areaM2))) {
        out[k].areaM2 += Number(t.areaM2);
      } else if (hasScale) {
        out[k].areaM2 += px * gsd * gsd;
      }
      var c = treeCoverPct(t);
      if (c != null) out[k].coverPct += c;
    });
    keys.forEach(function (k) {
      var row = out[k];
      row.pctTrees = n > 0 ? (row.count / n) * 100 : 0;
      row.meanArea = row.count > 0 ? row.areaPx / row.count : 0;
      row.meanAreaM2 = hasScale && row.count > 0 ? row.areaM2 / row.count : null;
      if (!hasScale) row.areaM2 = null;
    });
    return out;
  }

  function paintSemBreakdown(br) {
    var wrap = document.getElementById('aciSemBreakdown');
    var semBody = document.getElementById('aciSemStatsBody');
    var m2Head = document.getElementById('aciSemM2Head');
    if (!wrap && !semBody) return;
    var keys = ['rojo', 'amarillo', 'verde', 'azul'];
    var hasScale = !!(br.rojo && br.rojo.hasScale);
    if (m2Head) m2Head.hidden = !hasScale;
    if (semBody) {
      semBody.innerHTML = keys
        .map(function (k) {
          var r = br[k];
          var meanCell = r.count
            ? r.meanAreaM2 != null
              ? Number(r.meanAreaM2).toFixed(2) + ' m²'
              : r.meanArea
                ? Math.round(r.meanArea).toLocaleString('es-MX') + ' px'
                : '—'
            : '—';
          var m2Cell = hasScale
            ? '<td>' + (r.count && r.areaM2 != null ? fmtM2(r.areaM2) : '—') + '</td>'
            : '';
          return (
            '<tr class="aci-sem-row aci-sem-row--' +
            k +
            (activeSemFilter === k ? ' is-active' : '') +
            '" data-sem="' +
            k +
            '"' +
            (r.count ? '' : ' data-empty="1"') +
            ' title="Filtrar: ' +
            r.label +
            '">' +
            '<td><strong>' +
            r.label +
            '</strong><div class="aci-sem-row-hint">' +
            r.hint +
            '</div></td>' +
            '<td>' +
            Number(r.count || 0).toLocaleString('es-MX') +
            '</td>' +
            '<td>' +
            (r.count ? r.pctTrees.toFixed(1) + '%' : '—') +
            '</td>' +
            '<td>' +
            (r.count && r.coverPct != null ? Number(r.coverPct).toFixed(2) + '%' : '—') +
            '</td>' +
            m2Cell +
            '<td>' +
            meanCell +
            '</td>' +
            '</tr>'
          );
        })
        .join('');
    }
    if (wrap) {
      wrap.innerHTML = keys
        .map(function (k) {
          var r = br[k];
          var metaLine = r.count
            ? r.pctTrees.toFixed(0) +
              '% del predio' +
              (r.coverPct != null ? ' · cob. ' + Number(r.coverPct).toFixed(2) + '%' : '') +
              (r.areaM2 != null ? ' · ' + fmtM2(r.areaM2) : '')
            : r.hint + ' · sin copas';
          return (
            '<button type="button" class="aci-sem-card aci-sem-card--' +
            k +
            (activeSemFilter === k ? ' is-active' : '') +
            '" data-sem="' +
            k +
            '"' +
            (r.count ? '' : ' disabled') +
            ' title="Filtrar tabla y mapa: ' +
            r.label +
            '">' +
            '<div class="aci-sem-card-top">' +
            '<span class="aci-sem-card-name">' +
            r.label +
            '</span>' +
            '<span class="aci-sem-card-count">' +
            Number(r.count || 0).toLocaleString('es-MX') +
            '</span>' +
            '</div>' +
            '<div class="aci-sem-card-meta">' +
            metaLine +
            '</div>' +
            '</button>'
          );
        })
        .join('');
    }
  }

  function renderSemBreakdown(trees) {
    var wrap = document.getElementById('aciSemBreakdown');
    var semBody = document.getElementById('aciSemStatsBody');
    if (!wrap && !semBody) return;
    if (!trees || !trees.length) {
      if (wrap) wrap.innerHTML = '';
      if (semBody) semBody.innerHTML = '';
      return;
    }
    paintSemBreakdown(buildSemBreakdown(trees));
  }

  function renderSemBreakdownFromCounts(counts) {
    var meta = {
      rojo: { label: 'Muy bajo', hint: 'Z < −1.5' },
      amarillo: { label: 'Por debajo', hint: '−1.5 ≤ Z < −0.5' },
      verde: { label: 'Promedio', hint: '−0.5 ≤ Z ≤ +0.5' },
      azul: { label: 'Por encima', hint: 'Z > +0.5' }
    };
    var keys = ['rojo', 'amarillo', 'verde', 'azul'];
    var total = keys.reduce(function (sum, key) {
      return sum + (Number(counts && counts[key]) || 0);
    }, 0);
    var gsd = professionalStats && Number(professionalStats.gsdM);
    var hasScale = !!(professionalStats && professionalStats.hasScale && Number.isFinite(gsd) && gsd > 0);
    var meanArea = professionalStats && Number(professionalStats.meanArea);
    var meanAreaM2 = professionalStats && Number(professionalStats.meanAreaM2);
    var br = {};
    keys.forEach(function (key) {
      var count = Number(counts && counts[key]) || 0;
      br[key] = {
        key: key,
        label: meta[key].label,
        hint: meta[key].hint,
        count: count,
        areaPx: null,
        areaM2: null,
        coverPct: null,
        meanArea: count && Number.isFinite(meanArea) ? meanArea : 0,
        meanAreaM2: count && Number.isFinite(meanAreaM2) ? meanAreaM2 : null,
        pctTrees: total > 0 ? (count / total) * 100 : 0,
        hasScale: hasScale
      };
    });
    paintSemBreakdown(br);
  }

  function applySemFilterStyles() {
    Object.keys(treeLayersById).forEach(function (id) {
      var entry = treeLayersById[id];
      if (!entry || !entry.tree) return;
      var sem = treePaintSem(entry.tree) || entry.tree.sem || {
        key: 'verde',
        color: '#16a34a',
        fill: '#22c55e99'
      };
      var semMatch =
        activeSemFilter === 'all' ||
        (treeActiveSem(entry.tree) && treeActiveSem(entry.tree).key === activeSemFilter);
      var deltaMatch =
        activeDeltaFilter === 'all' || treeDeltaKey(entry.tree) === activeDeltaFilter;
      var phenoMatch =
        activePhenoFilter === 'all' || treePhenoKey(entry.tree) === activePhenoFilter;
      var match = semMatch && deltaMatch && phenoMatch;
      if (entry.fill && entry.fill.setStyle) {
        entry.fill.setStyle({
          color: sem.color,
          fillColor: sem.fill,
          weight: match
            ? activeSemFilter === 'all' &&
              activeDeltaFilter === 'all' &&
              activePhenoFilter === 'all'
              ? 1.5
              : 2.5
            : 1,
          fillOpacity: match
            ? activeSemFilter === 'all' &&
              activeDeltaFilter === 'all' &&
              activePhenoFilter === 'all'
              ? 0.72
              : 0.88
            : 0.08,
          opacity: match ? 1 : 0.2
        });
      }
      if (entry.outline && entry.outline.setStyle) {
        entry.outline.setStyle({
          color: '#22c55e',
          weight: match ? 2 : 1,
          fillOpacity: match ? 0.06 : 0.01,
          opacity: match ? 1 : 0.15
        });
      }
      if (entry.label) {
        if (match) {
          if (entry.label.getElement) {
            var el = entry.label.getElement();
            if (el) el.style.display = '';
          }
          if (entry.label.setOpacity) entry.label.setOpacity(1);
        } else {
          if (entry.label.getElement) {
            var el2 = entry.label.getElement();
            if (el2) el2.style.display = 'none';
          }
          if (entry.label.setOpacity) entry.label.setOpacity(0);
        }
      }
      if (entry.labelEl && sem && sem.color) {
        entry.labelEl.style.background = sem.color;
        entry.labelEl.className =
          'aci-tree-label aci-tree-label--strong aci-tree-label--' +
          (sem.key || 'verde');
      }
    });
  }

  function fitSemFilterBounds(trees) {
    if (!map || !trees || !trees.length) return;
    var bounds = null;
    trees.forEach(function (t) {
      var entry = treeLayersById[t.id];
      var layer = entry && (entry.fill || entry.outline);
      if (!layer || !layer.getBounds) return;
      var b = layer.getBounds();
      if (!b || !b.isValid || !b.isValid()) return;
      bounds = bounds ? bounds.extend(b) : L.latLngBounds(b.getSouthWest(), b.getNorthEast());
    });
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds, { maxZoom: 20, padding: MAP_FIT_PADDING });
    }
  }

  function setSemFilter(key) {
    if (!key) key = 'all';
    // segundo clic en el mismo filtro → vuelve a Todos
    if (key !== 'all' && key === activeSemFilter) key = 'all';
    activeSemFilter = key;
    syncSemLegend();
    applySemFilterStyles();
    if (canopyResult && canopyResult.source === 'professional' && professionalResultId) {
      loadProfessionalTablePage(0);
      syncDeltaFilterUi();
      var proCount =
        activeSemFilter === 'all'
          ? Number(
              (professionalStats && professionalStats.count) ||
                professionalTableTotal ||
                0
            )
          : professionalSemCounts && professionalSemCounts[activeSemFilter] != null
            ? Number(professionalSemCounts[activeSemFilter])
            : null;
      if (activeSemFilter !== 'all') {
        var treeDetailPro = document.getElementById('aciTreeDetail');
        if (treeDetailPro) treeDetailPro.open = true;
        setMapStatus(
          proCount != null
            ? proCount.toLocaleString('es-MX') + ' copas · filtro sem «' + activeSemFilter + '»'
            : 'Filtro sem «' + activeSemFilter + '»',
          'ok'
        );
      } else {
        setMapStatus(
          (proCount || 0).toLocaleString('es-MX') + ' copas · mostrando todas',
          'ok'
        );
      }
      return;
    }
    renderSemBreakdown(getAllTrees());
    var filtered = treesMatchingSem(activeSemFilter);
    renderCanopyTable(filtered);
    syncDeltaFilterUi();
    if (activeSemFilter !== 'all' || activeDeltaFilter !== 'all') {
      enableLayers(['semaforo']);
      fitSemFilterBounds(filtered);
      var treeDetail = document.getElementById('aciTreeDetail');
      if (treeDetail) treeDetail.open = true;
      var parts = [];
      if (activeSemFilter !== 'all') parts.push('sem «' + activeSemFilter + '»');
      if (activeDeltaFilter !== 'all') parts.push('Δ «' + activeDeltaFilter + '»');
      setMapStatus(
        filtered.length
          ? filtered.length + ' copas · filtro ' + parts.join(' · ')
          : 'Sin copas en ese filtro',
        filtered.length ? 'ok' : 'error'
      );
    } else if (canopyResult) {
      setMapStatus(getAllTrees().length + ' copas · mostrando todas', 'ok');
    }
  }

  function setDeltaFilter(key) {
    if (!key) key = 'all';
    if (key !== 'all' && key === activeDeltaFilter) key = 'all';
    activeDeltaFilter = key;
    syncDeltaFilterUi();
    applySemFilterStyles();
    var filtered = treesMatchingSem(activeSemFilter);
    renderCanopyTable(filtered);
    if (activeDeltaFilter !== 'all') {
      enableLayers(['semaforo']);
      if (paintMode !== 'delta') {
        setPaintMode('delta');
      }
      fitSemFilterBounds(filtered);
      var treeDetail = document.getElementById('aciTreeDetail');
      if (treeDetail) treeDetail.open = true;
    }
    setMapStatus(
      filtered.length
        ? filtered.length + ' copas' + (activeDeltaFilter !== 'all' ? ' · Δ ' + activeDeltaFilter : '')
        : 'Sin copas en ese filtro Δ',
      filtered.length ? 'ok' : 'error'
    );
  }

  function setPaintMode(mode, phenoKey) {
    if (mode !== 'delta' && mode !== 'pheno' && mode !== 'color') mode = 'sem';
    paintMode = mode;
    if (phenoKey) phenoPaintKey = phenoKey;
    syncPaintModeUi();
    if (paintMode !== 'sem') enableLayers(['semaforo']);
    applySemFilterStyles();
    if (paintMode === 'color') {
      setMapStatus(
        'Capa Color Score (GLI 0–100 vs predio) · no interpreta salud',
        'ok'
      );
    }
  }

  function setPaintByDelta(on) {
    setPaintMode(on ? 'delta' : 'sem');
  }

  function syncPaintModeUi() {
    document.querySelectorAll('[data-paint-mode]').forEach(function (btn) {
      var m = btn.getAttribute('data-paint-mode');
      var pk = btn.getAttribute('data-pheno-key');
      var active =
        m === paintMode &&
        (m !== 'pheno' || !pk || pk === phenoPaintKey);
      btn.classList.toggle('is-active', active);
    });
    // legacy delta buttons
    document.querySelectorAll('[data-paint-delta]').forEach(function (btn) {
      var v = btn.getAttribute('data-paint-delta');
      btn.classList.toggle('is-active', (v === '1') === (paintMode === 'delta'));
    });
    var legend = document.getElementById('aciLegend');
    var deltaLeg = document.getElementById('aciDeltaLegend');
    var phenoLeg = document.getElementById('aciPhenoLegend');
    var colorLeg = document.getElementById('aciColorLegend');
    if (legend) legend.hidden = paintMode !== 'sem' || !layerOn.semaforo;
    if (deltaLeg) deltaLeg.hidden = paintMode !== 'delta' || !layerOn.semaforo;
    if (phenoLeg) phenoLeg.hidden = paintMode !== 'pheno' || !layerOn.semaforo;
    if (colorLeg) colorLeg.hidden = paintMode !== 'color' || !layerOn.semaforo;
  }

  function syncPaintDeltaUi() {
    syncPaintModeUi();
  }

  function setPhenoFilter(key) {
    if (!key) key = 'all';
    if (key !== 'all' && key === activePhenoFilter) key = 'all';
    activePhenoFilter = key;
    syncPhenoFilterUi();
    applySemFilterStyles();
    var filtered = treesMatchingSem(activeSemFilter);
    renderCanopyTable(filtered);
    if (activePhenoFilter !== 'all') {
      enableLayers(['semaforo']);
      if (paintMode !== 'pheno') setPaintMode('pheno', 'dom');
      fitSemFilterBounds(filtered);
      var treeDetail = document.getElementById('aciTreeDetail');
      if (treeDetail) treeDetail.open = true;
    }
    setMapStatus(
      filtered.length
        ? filtered.length +
            ' copas' +
            (activePhenoFilter !== 'all' ? ' · feno «' + activePhenoFilter + '»' : '')
        : 'Sin copas en ese filtro fenológico',
      filtered.length ? 'ok' : 'error'
    );
  }

  function syncPhenoFilterUi() {
    var has =
      canopyResult &&
      canopyResult.stats &&
      canopyResult.stats.hasPhenology;
    var counts = { flor: 0, brote: 0, veg: 0, other: 0 };
    getAllTrees().forEach(function (t) {
      var k = treePhenoKey(t);
      if (counts[k] != null) counts[k]++;
    });
    document.querySelectorAll('[data-pheno]').forEach(function (btn) {
      var k = btn.getAttribute('data-pheno');
      btn.classList.toggle('is-active', k === activePhenoFilter);
      if (k !== 'all') {
        var n = counts[k] || 0;
        btn.disabled = !has || !n;
        var em = btn.querySelector('em');
        if (em) em.textContent = n ? '(' + n + ')' : '(0)';
      } else {
        btn.disabled = !has;
      }
    });
  }

  function renderPhenoPanel(result) {
    var panel = document.getElementById('aciPhenoPanel');
    if (!panel) return;
    var s = result && result.stats;
    if (!s || !s.hasPhenology) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    function setTxt(id, v) {
      var el = document.getElementById(id);
      if (el) el.textContent = v;
    }
    var meta =
      window.AirCICanopy && AirCICanopy.PHENO_META
        ? AirCICanopy.PHENO_META
        : {};
    var dom = s.dominantOrchard;
    setTxt(
      'aciPhenoDom',
      dom && meta[dom] ? meta[dom].label : dom || '—'
    );
    setTxt(
      'aciPhenoFlor',
      s.meanFlorPct != null ? s.meanFlorPct.toFixed(1) + '%' : '—'
    );
    setTxt(
      'aciPhenoBrote',
      s.meanBrotePct != null ? s.meanBrotePct.toFixed(1) + '%' : '—'
    );
    setTxt(
      'aciPhenoVeg',
      s.meanVegPct != null ? s.meanVegPct.toFixed(1) + '%' : '—'
    );
    setTxt(
      'aciPhenoOther',
      s.meanOtherPct != null ? s.meanOtherPct.toFixed(1) + '%' : '—'
    );
    setTxt(
      'aciPhenoAtyp',
      s.meanAtypicalPct != null ? s.meanAtypicalPct.toFixed(1) + '%' : '—'
    );
    setTxt(
      'aciPhenoConf',
      s.meanPhenoConfidence != null
        ? Math.round(s.meanPhenoConfidence) + '%'
        : '—'
    );
    var dc = s.dominantCounts || {};
    setTxt(
      'aciPhenoNote',
      'Dominantes: flor ' +
        (dc.flor || 0) +
        ' · brote ' +
        (dc.brote || 0) +
        ' · veg ' +
        (dc.veg || 0) +
        ' · otro ' +
        (dc.other || 0) +
        ' · flor+brote+veg+otro = 100% por árbol'
    );
    syncPhenoFilterUi();
    syncPaintModeUi();
  }

  function syncDeltaFilterUi() {
    var m = canopyResult && canopyResult.stats && canopyResult.stats.match;
    var counts = { up: 0, down: 0, flat: 0, new: 0 };
    getAllTrees().forEach(function (t) {
      var k = treeDeltaKey(t);
      if (counts[k] != null) counts[k]++;
    });
    document.querySelectorAll('[data-delta]').forEach(function (btn) {
      var k = btn.getAttribute('data-delta');
      btn.classList.toggle('is-active', k === activeDeltaFilter);
      if (k !== 'all') {
        var n = counts[k] || 0;
        btn.disabled = !m || !m.hasHistory || !n;
        var em = btn.querySelector('em');
        if (em) em.textContent = n ? '(' + n + ')' : '(0)';
      } else {
        btn.disabled = !m || !m.hasHistory;
      }
    });
  }

  function renderHistoryPanel(result) {
    var panel = document.getElementById('aciHistoryPanel');
    if (!panel) return;
    var m = result && result.stats && result.stats.match;
    if (!m || !m.hasHistory) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    var matchedEl = document.getElementById('aciHistMatched');
    var newEl = document.getElementById('aciHistNew');
    var missEl = document.getElementById('aciHistMissing');
    var meanEl = document.getElementById('aciHistMeanDelta');
    var noteEl = document.getElementById('aciHistNote');
    if (matchedEl) matchedEl.textContent = String(m.matched);
    if (newEl) newEl.textContent = String(m.neu);
    if (missEl) missEl.textContent = String(m.missing);
    if (meanEl) {
      meanEl.textContent =
        m.meanDeltaPct != null
          ? (m.meanDeltaPct >= 0 ? '+' : '') + m.meanDeltaPct.toFixed(1) + '%'
          : '—';
    }
    if (noteEl) {
      noteEl.textContent =
        'Match por proximidad del centro' +
        (m.useGeo ? ' (GPS, radio ≤ ' + Number(m.maxDist).toFixed(1) + ' m)' : ' (coords imagen)') +
        ' · crecieron ' +
        (m.grown || 0) +
        ' · redujeron ' +
        (m.shrunk || 0) +
        ' · estables ' +
        (m.flat || 0);
    }
    syncDeltaFilterUi();
    syncPaintDeltaUi();
  }

  var TABLE_ROW_CAP = 400;

  function setProfessionalPager(info) {
    var pager = document.getElementById('aciProfessionalPager');
    var text = document.getElementById('aciProfessionalPagerText');
    var prev = document.getElementById('aciProfessionalPrev');
    var next = document.getElementById('aciProfessionalNext');
    if (!pager) return;
    if (!info || !info.total) {
      pager.hidden = true;
      pager.classList.add('np-hide');
      if (text) text.textContent = '';
      return;
    }
    var offset = Math.max(0, Number(info.offset) || 0);
    var pageSize = Math.max(1, Number(info.pageSize) || PROFESSIONAL_TABLE_PAGE);
    var total = Math.max(0, Number(info.total) || 0);
    var from = total ? offset + 1 : 0;
    var to = Math.min(offset + pageSize, total);
    var page = Math.floor(offset / pageSize) + 1;
    var pages = Math.max(1, Math.ceil(total / pageSize));
    pager.hidden = false;
    pager.classList.remove('np-hide');
    if (text) {
      text.textContent =
        from.toLocaleString('es-MX') +
        '–' +
        to.toLocaleString('es-MX') +
        ' de ' +
        total.toLocaleString('es-MX') +
        ' · página ' +
        page +
        '/' +
        pages;
    }
    if (prev) prev.disabled = offset <= 0;
    if (next) next.disabled = offset + pageSize >= total;
  }

  function renderCanopyTable(trees, pageInfo) {
    var tbody = document.getElementById('aciTableBody');
    var panel = document.getElementById('aciTablePanel');
    var sub = document.getElementById('aciTableSub');
    var capNote = document.getElementById('aciTableCapNote');
    if (!tbody || !panel) return;
    tbody.innerHTML = '';
    trees = Array.isArray(trees) ? trees : [];
    var paged = !!(pageInfo && pageInfo.paged);
    var total = paged
      ? Math.max(0, Number(pageInfo.total) || 0)
      : trees.length;
    var capped = false;
    var shown = trees;
    // Con miles de filas el navegador se traba: mostrar tope y empujar al filtro / resumen del predio
    if (!paged && total > TABLE_ROW_CAP) {
      shown = trees.slice(0, TABLE_ROW_CAP);
      capped = true;
    }
    if (capNote) {
      if (paged && total > shown.length) {
        capNote.hidden = false;
        capNote.classList.remove('np-hide');
        capNote.textContent =
          'Resultado completo guardado: ' +
          total.toLocaleString('es-MX') +
          ' copas. La tabla muestra ' +
          PROFESSIONAL_TABLE_PAGE.toLocaleString('es-MX') +
          ' por página para no trabar el navegador. Usa Anterior/Siguiente para recorrerlas todas.';
      } else if (capped) {
        capNote.hidden = false;
        capNote.classList.remove('np-hide');
        capNote.textContent =
          'Mostrando ' +
          shown.length.toLocaleString('es-MX') +
          ' de ' +
          total.toLocaleString('es-MX') +
          ' copas. En huertas grandes usa el resumen del predio y filtra por semáforo (rojo/amarillo/…) para revisar casos.' +
          (activeSemFilter === 'all'
            ? ' Tip: elige un color del semáforo para acotar la lista.'
            : '');
      } else {
        capNote.hidden = true;
        capNote.classList.add('np-hide');
        capNote.textContent = '';
      }
    }
    if (paged) {
      setProfessionalPager({
        offset: pageInfo.offset,
        pageSize: pageInfo.pageSize || PROFESSIONAL_TABLE_PAGE,
        total: total
      });
    } else {
      setProfessionalPager(null);
    }
    shown.forEach(function (t) {
      var tr = document.createElement('tr');
      tr.dataset.treeId = String(t.id);
      var pct = t.pctVsMean != null ? Number(t.pctVsMean) : 0;
      var z = t.z != null ? Number(t.z) : 0;
      var perc = t.percentile != null ? Number(t.percentile) : null;
      var cover = treeCoverPct(t);
      var conf =
        t.confidence != null && Number.isFinite(Number(t.confidence))
          ? Math.round(Number(t.confidence))
          : null;
      var sem = t.sem || { key: 'verde', label: '—' };
      var confCls =
        conf == null
          ? ''
          : conf >= 70
            ? 'aci-conf--hi'
            : conf >= 50
              ? 'aci-conf--mid'
              : 'aci-conf--lo';
      tr.innerHTML =
        '<td>' +
        t.id +
        '</td><td>' +
        (t.stableId != null ? t.stableId : '—') +
        '</td><td>' +
        (t.row != null ? t.row : '—') +
        '</td><td>' +
        (t.pos != null ? t.pos : '—') +
        '</td><td>' +
        Number(t.areaPx || 0).toLocaleString('es-MX') +
        '</td><td>' +
        fmtNum(t.areaM2, 2) +
        '</td><td>' +
        fmtNum(t.diameterM, 2) +
        '</td><td title="% de esta copa sobre el área total del ortomosaico">' +
        fmtCoverPct(cover) +
        '</td><td>' +
        (pct >= 0 ? '+' : '') +
        pct.toFixed(1) +
        '%</td><td>' +
        (perc != null && Number.isFinite(perc) ? Math.round(perc) : '—') +
        '</td><td title="Desvío estándar vs promedio del predio (z-score)">' +
        z.toFixed(2) +
        '</td><td class="' +
        confCls +
        '" title="Confianza de detección">' +
        (conf != null ? conf : '—') +
        '</td><td><span class="aci-badge-sem ' +
        sem.key +
        '">' +
        sem.label +
        '</span></td><td title="Cambio de área vs vuelo anterior">' +
        (t.deltaAreaM2 != null
          ? fmtNum(t.deltaAreaM2, 2)
          : t.deltaAreaPx != null
            ? Math.round(t.deltaAreaPx).toLocaleString('es-MX') + ' px'
            : '—') +
        '</td><td title="Δ % área vs vuelo anterior">' +
        (t.deltaAreaPct != null
          ? (t.deltaAreaPct >= 0 ? '+' : '') + Number(t.deltaAreaPct).toFixed(1) + '%'
          : t.matchStatus === 'new'
            ? 'nuevo'
            : '—') +
        '</td><td>' +
        (t.phenoDominant
          ? '<span class="aci-badge-pheno aci-badge-pheno--' +
            t.phenoDominant +
            '">' +
            (t.semPheno && t.semPheno.label
              ? t.semPheno.label
              : t.phenoDominant) +
            '</span>'
          : '—') +
        '</td><td>' +
        fmtNum(t.florPct, 1) +
        '</td><td>' +
        fmtNum(t.brotePct, 1) +
        '</td><td>' +
        fmtNum(t.vegPct, 1) +
        '</td><td>' +
        fmtNum(t.otherPct, 1) +
        '</td><td title="AirCI Color Score (GLI vs predio)">' +
        (t.colorScore != null && Number.isFinite(Number(t.colorScore))
          ? Number(t.colorScore).toFixed(0)
          : '—') +
        '</td><td>' +
        (t.semColor
          ? '<span class="aci-badge-sem" style="border-color:' +
            t.semColor.color +
            ';color:' +
            t.semColor.color +
            '">' +
            t.semColor.label +
            '</span>'
          : '—') +
        '</td><td title="Mediana GLI de la copa">' +
        (t.gliMedian != null && Number.isFinite(Number(t.gliMedian))
          ? Number(t.gliMedian).toFixed(3)
          : '—') +
        '</td><td title="Coloración atípica (paralela; no diagnóstico)">' +
        fmtNum(t.atypicalPct, 1) +
        '</td>';
      tr.addEventListener('click', function () {
        tbody.querySelectorAll('tr').forEach(function (r) {
          r.classList.remove('is-active');
        });
        tr.classList.add('is-active');
        highlightTree(t.id);
      });
      tbody.appendChild(tr);
    });
    panel.hidden = false;
    if (sub) {
      var hasScale =
        (pageInfo && pageInfo.hasScale) ||
        getAllTrees().some(function (t) {
          return t.areaM2 != null && Number.isFinite(Number(t.areaM2));
        });
      var filterNote =
        activeSemFilter && activeSemFilter !== 'all'
          ? ' · filtro: ' + activeSemFilter
          : '';
      if (paged) {
        var from = total ? (Number(pageInfo.offset) || 0) + 1 : 0;
        var to = Math.min(
          (Number(pageInfo.offset) || 0) + shown.length,
          total
        );
        sub.textContent =
          'Profesional · ' +
          from.toLocaleString('es-MX') +
          '–' +
          to.toLocaleString('es-MX') +
          ' de ' +
          total.toLocaleString('es-MX') +
          ' copas' +
          filterNote +
          (hasScale ? '' : ' · sin escala m²');
      } else {
        sub.textContent =
          (capped
            ? shown.length.toLocaleString('es-MX') +
              ' de ' +
              total.toLocaleString('es-MX')
            : String(total)) +
          ' copas' +
          filterNote +
          ' · detalle opcional' +
          (hasScale ? '' : ' · sin escala m²');
      }
    }
  }

  function highlightTree(id) {
    var entry = treeLayersById[id];
    if (!entry || !map) return;
    var layer = null;
    if (layerOn.semaforo && entry.fill) layer = entry.fill;
    else if (layerOn.copas && entry.outline) layer = entry.outline;
    else layer = entry.fill || entry.outline;
    if (layer && layer.getBounds) {
      map.fitBounds(layer.getBounds(), { maxZoom: 20, padding: MAP_FIT_PADDING_TREE });
    }
    if (layer && layer.setStyle) {
      layer.setStyle({ weight: 4, color: '#0f172a', opacity: 1, fillOpacity: 0.9 });
      setTimeout(function () {
        applySemFilterStyles();
      }, 900);
    }
  }

  function drawCanopies(result) {
    if (!map || typeof L === 'undefined') return;
    // limpiar capas previas sin resetear UI completa a mitad
    if (canopyOutlineLayer && map) {
      try {
        map.removeLayer(canopyOutlineLayer);
      } catch (e) {}
    }
    if (canopyFillLayer && map) {
      try {
        map.removeLayer(canopyFillLayer);
      } catch (e) {}
    }
    if (canopyLabelLayer && map) {
      try {
        map.removeLayer(canopyLabelLayer);
      } catch (e2) {}
    }
    canopyResult = result;
    canopyOutlineLayer = L.layerGroup();
    canopyFillLayer = L.layerGroup();
    canopyLabelLayer = L.layerGroup();
    treeLayersById = {};

    result.trees.forEach(function (t) {
      if (!t.latlngs || t.latlngs.length < 3) return;
      var activeSem = treePaintSem(t) || t.sem || {
        key: 'verde',
        label: '—',
        color: '#16a34a',
        fill: '#22c55e99'
      };
      var isCalib = !!t.isManual;
      var outline = L.polygon(t.latlngs, {
        color: isCalib ? '#f59e0b' : '#22c55e',
        weight: isCalib ? 3 : 2,
        dashArray: isCalib ? '6 4' : null,
        fillColor: isCalib ? '#f59e0b' : '#22c55e',
        fillOpacity: 0.06
      });
      var fill = L.polygon(t.latlngs, {
        color: isCalib ? '#b45309' : activeSem.color,
        weight: isCalib ? 2.2 : 1.5,
        dashArray: isCalib ? '5 3' : null,
        fillColor: isCalib ? '#f59e0bcc' : activeSem.fill,
        fillOpacity: isCalib ? 0.55 : 0.72
      });
      var center = t.center;
      if (!center || center.length < 2) {
        var b0 = outline.getBounds();
        center = [b0.getCenter().lat, b0.getCenter().lng];
      }
      var labelHtml =
        '<div class="aci-tree-label aci-tree-label--soft aci-tree-label--' +
        (isCalib ? 'calib' : activeSem.key || 'verde') +
        '" style="background:' +
        (isCalib ? '#b45309' : activeSem.color || '#0f172a') +
        '" title="' +
        (isCalib ? 'Calibración · ' : '') +
        'ID ' +
        t.id +
        (t.row != null ? ' · Surco ' + t.row + ' · Pos ' + t.pos : '') +
        (activeSem.label ? ' · ' + activeSem.label : '') +
        '">' +
        (isCalib ? 'C' : t.id) +
        '</div>';
      var label = L.marker(center, {
        interactive: true,
        keyboard: false,
        zIndexOffset: 600,
        icon: L.divIcon({
          className: 'aci-tree-label-wrap',
          html: labelHtml,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      });
      var tip =
        '#' +
        t.id +
        (t.row != null ? ' · S' + t.row + '-P' + t.pos : '') +
        ' · ' +
        t.areaPx +
        ' px' +
        (t.areaM2 != null ? ' · ' + Number(t.areaM2).toFixed(2) + ' m²' : '');
      outline.bindTooltip(tip);
      fill.bindTooltip(
        '#' +
          t.id +
          (t.row != null ? ' · S' + t.row + '-P' + t.pos : '') +
          ' · ' +
          activeSem.label +
          ' · ' +
          (t.pctVsMean >= 0 ? '+' : '') +
          t.pctVsMean.toFixed(0) +
          '%'
      );
      label.bindTooltip(tip);
      outline.on('click', function () {
        if (professionalEditMode && !professionalResultId) openBrowserTreeEditor(t);
        else highlightTree(t.id);
      });
      fill.on('click', function () {
        if (professionalEditMode && !professionalResultId) openBrowserTreeEditor(t);
        else highlightTree(t.id);
      });
      label.on('click', function () {
        if (professionalEditMode && !professionalResultId) openBrowserTreeEditor(t);
        else highlightTree(t.id);
      });
      canopyOutlineLayer.addLayer(outline);
      canopyFillLayer.addLayer(fill);
      canopyLabelLayer.addLayer(label);
      var labelEl = null;
      try {
        labelEl = label.getElement() && label.getElement().querySelector('.aci-tree-label');
      } catch (e3) {}
      treeLayersById[t.id] = {
        outline: outline,
        fill: fill,
        label: label,
        labelEl: labelEl,
        tree: t
      };
    });

    // Enlazar elementos DOM de labels tras añadir al mapa (si aún no)
    setTimeout(function () {
      Object.keys(treeLayersById).forEach(function (id) {
        var entry = treeLayersById[id];
        if (!entry || !entry.label) return;
        try {
          var root = entry.label.getElement();
          entry.labelEl = root && root.querySelector('.aci-tree-label');
          if (entry.labelEl) {
            entry.labelEl.classList.add('aci-tree-label--strong');
            entry.labelEl.classList.remove('aci-tree-label--soft');
          }
        } catch (e4) {}
      });
      applySemFilterStyles();
      applyLayerVisibility();
    }, 0);

    document
      .querySelectorAll(
        '#aciLayerBar [data-layer="copas"], #aciLayerBar [data-layer="semaforo"], #aciLayerBar [data-layer="numeros"], #aciLayerBar [data-paint-mode]'
      )
      .forEach(function (btn) {
        btn.disabled = false;
      });
    activeSemFilter = 'all';
    activeDeltaFilter = 'all';
    activePhenoFilter = 'all';
    syncSemLegend();
    syncDeltaFilterUi();
    syncPhenoFilterUi();
    applySemFilterStyles();
    renderCanopyTable(result.trees);
    renderAnalysisSummary(result);
    var barePct =
      result.stats.barePct != null
        ? result.stats.barePct
        : result.stats.coverPct != null
          ? Math.max(0, 100 - Number(result.stats.coverPct))
          : null;
    var st = enrichStatsFromTrees(result.stats || {}, result.trees);
    updateMetrics({
      treeCount: st.count,
      coverPct: st.coverPct,
      barePct: barePct,
      targetTreesPerHa: st.targetTreesPerHa,
      meanArea: st.meanArea,
      meanAreaM2: st.meanAreaM2,
      hasScale: st.hasScale,
      orthoAreaHa: st.orthoAreaHa,
      canopyAreaM2: st.canopyAreaM2,
      bareAreaM2: st.bareAreaM2,
      treesPerHa: st.treesPerHa,
      gsdCm: st.gsdCm,
      filename: document.getElementById('aciMetricFile') && document.getElementById('aciMetricFile').textContent
    });
    var rowN = result.stats && result.stats.rowCount ? result.stats.rowCount : null;
    layerOn.ortho = true;
    layerOn.semaforo = true;
    layerOn.numeros = true;
    layerOn.copas = false;
    activeLayer = 'numeros';
    applyLayerVisibility();
    if (rowN) {
      setMapStatus(
        result.stats.count + ' copas · ' + rowN + ' surcos · ID por surco y línea',
        'ok'
      );
    }
  }

  function getLastFlightId() {
    try {
      var raw = localStorage.getItem(FLIGHT_KEY);
      if (!raw) return null;
      var f = JSON.parse(raw);
      if (!f || !f.flight_id) return null;
      if (f.site_id && f.site_id !== getSiteId()) return null;
      return f.flight_id;
    } catch (e) {
      return null;
    }
  }

  function slimTreeForHistory(t) {
    return {
      id: t.id,
      stableId: t.stableId != null ? t.stableId : String(t.id),
      areaPx: t.areaPx,
      areaM2: t.areaM2 != null ? t.areaM2 : null,
      center: t.center,
      row: t.row,
      pos: t.pos
    };
  }

  function slimStatsForHistory(stats) {
    stats = stats || {};
    return {
      count: stats.count,
      coverPct: stats.coverPct,
      meanArea: stats.meanArea,
      meanAreaM2: stats.meanAreaM2,
      hasScale: stats.hasScale,
      gsdM: stats.gsdM,
      gsdCm: stats.gsdCm,
      match: stats.match || null
    };
  }

  function loadCanopyHistory(siteId) {
    try {
      var raw = localStorage.getItem(CANOPY_HISTORY_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      var list = mapObj && mapObj[siteId] ? mapObj[siteId] : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function saveCanopyHistoryList(siteId, list) {
    try {
      var raw = localStorage.getItem(CANOPY_HISTORY_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      if (!mapObj || typeof mapObj !== 'object') mapObj = {};
      mapObj[siteId] = (list || []).slice(0, CANOPY_HISTORY_MAX);
      localStorage.setItem(CANOPY_HISTORY_KEY, JSON.stringify(mapObj));
    } catch (e) {}
  }

  function pushCanopyHistory(siteId, payload) {
    if (!payload || !Array.isArray(payload.trees) || !payload.trees.length) return;
    var list = loadCanopyHistory(siteId);
    var entry = {
      flight_id: payload.flight_id || getLastFlightId() || null,
      saved_at: payload.saved_at || Date.now(),
      stats: slimStatsForHistory(payload.stats),
      trees: payload.trees.slice(0, 2000).map(slimTreeForHistory)
    };
    // Evitar duplicar el mismo snapshot reciente
    if (list.length && list[0].saved_at && entry.saved_at - list[0].saved_at < 2000) {
      return;
    }
    list.unshift(entry);
    saveCanopyHistoryList(siteId, list);
  }

  function getPreviousTreesForMatch(siteId) {
    var cur = loadCanopyLocal(siteId);
    if (cur && Array.isArray(cur.trees) && cur.trees.length) {
      return { trees: cur.trees, stats: cur.stats || {}, source: 'current' };
    }
    var hist = loadCanopyHistory(siteId);
    if (hist.length && hist[0].trees && hist[0].trees.length) {
      return { trees: hist[0].trees, stats: hist[0].stats || {}, source: 'history' };
    }
    return null;
  }

  function applyFlightMatch(result, prevBundle) {
    if (!result || !Array.isArray(result.trees)) return null;
    if (
      !prevBundle ||
      !Array.isArray(prevBundle.trees) ||
      !prevBundle.trees.length ||
      !window.AirCICanopy ||
      typeof AirCICanopy.matchTreesAcrossFlights !== 'function'
    ) {
      result.trees.forEach(function (t) {
        if (t.stableId == null) t.stableId = String(t.id);
        if (!t.matchStatus) t.matchStatus = 'new';
        if (!t.semDelta) {
          t.semDelta =
            AirCICanopy.deltaSemClass ? AirCICanopy.deltaSemClass(null) : null;
        }
      });
      result.stats = result.stats || {};
      result.stats.match = { hasHistory: false, matched: 0, neu: result.trees.length, missing: 0 };
      return result.stats.match;
    }
    var match = AirCICanopy.matchTreesAcrossFlights(result.trees, prevBundle.trees, {
      gsdM: result.stats && result.stats.gsdM
    });
    result.stats = result.stats || {};
    result.stats.match = match;
    return match;
  }

  function saveCanopyLocal(siteId, payload) {
    try {
      var raw = localStorage.getItem(CANOPY_BY_SITE_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      if (!mapObj || typeof mapObj !== 'object') mapObj = {};
      mapObj[siteId] = {
        stats: payload.stats,
        trees: payload.trees,
        coverage: payload.coverage || null,
        flight_id: payload.flight_id || getLastFlightId() || null,
        saved_at: Date.now()
      };
      localStorage.setItem(CANOPY_BY_SITE_KEY, JSON.stringify(mapObj));
    } catch (e) {}
  }

  function loadCanopyLocal(siteId) {
    try {
      var raw = localStorage.getItem(CANOPY_BY_SITE_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      return mapObj && mapObj[siteId] ? mapObj[siteId] : null;
    } catch (e) {
      return null;
    }
  }

  async function persistCanopyResult(result) {
    var siteId = getSiteId();
    var prev = loadCanopyLocal(siteId);
    if (prev && Array.isArray(prev.trees) && prev.trees.length) {
      pushCanopyHistory(siteId, prev);
    }
    var flightId = getLastFlightId();
    saveCanopyLocal(siteId, {
      stats: result.stats,
      trees: result.trees,
      coverage: result.coverage || null,
      flight_id: flightId
    });
    var r = await apiOrtho({
      action: 'save_canopy',
      site_id: siteId,
      flight_id: flightId,
      stats: result.stats,
      trees: result.trees || []
    });
    if (r.ok) {
      var nTrees = (result.trees && result.trees.length) || Number(result.stats.count) || 0;
      var coverTxt = Number(result.stats.coverPct || 0).toFixed(1) + '%';
      var statusPersist;
      if (COVERAGE_FOCUS_UI || (!nTrees && result.coverage)) {
        statusPersist =
          'Cobertura foliar ' +
          coverTxt +
          (result.stats.cultivationSurfaceM2 != null
            ? ' · ' +
              Math.round(Number(result.stats.cultivationSurfaceM2)).toLocaleString('es-MX') +
              ' m²'
            : '');
      } else {
        statusPersist =
          (nTrees ? nTrees + ' copas · cobertura ' : 'Cobertura ') +
          coverTxt +
          (result.stats.match && result.stats.match.hasHistory
            ? ' · match ' + result.stats.match.matched
            : '');
      }
      setMapStatus(statusPersist, 'ok');
      return true;
    }
    setMapStatus(
      r.setup
        ? 'Copas en local. Ejecuta ' + r.setup + ' en Supabase.'
        : 'Copas en local. Nube: ' + (r.error || 'error'),
      'error'
    );
    return false;
  }

  /** Guarda criterio de análisis (predio + enriquece cultivo) */
  async function persistDetectProfile(detectParams, opts) {
    opts = opts || {};
    var meta = collectMeta();
    var criteria = opts.criteria || {
      shape: 'copa_compacta_redondeada',
      exclude: ['pasto', 'sombra', 'gente', 'vehiculo', 'cajas'],
      notes: (detectParams && detectParams.notes) || ''
    };
    var r = await apiOrtho({
      action: 'save_detect_profile',
      site_id: getSiteId(),
      flight_id: getLastFlightId(),
      cultivo: meta.cultivo || '',
      crop_label: meta.cultivo || '',
      detect_params: detectParams || {},
      criteria: criteria,
      source: opts.source || 'ai_calib',
      crop_hint: (detectParams && detectParams.crop_hint) || opts.crop_hint || '',
      notes: opts.notes || (detectParams && detectParams.notes) || ''
    });
    if (!r.ok && r.setup) {
      console.warn('AirCI perfil: ejecuta', r.setup);
    }
    return r;
  }

  async function loadDetectProfileForSite(siteId) {
    try {
      var r = await apiOrtho({
        action: 'load_detect_profile',
        site_id: siteId,
        cultivo: (collectMeta().cultivo || '').trim()
      });
      if (r.ok && r.profile && r.profile.detect_params) {
        return {
          level: r.level,
          params: r.profile.detect_params,
          criteria: r.profile.criteria || {},
          source: r.profile.source,
          crop_hint: r.profile.crop_hint || ''
        };
      }
    } catch (e) {}
    return null;
  }

  async function restoreCanopyForSite(siteId) {
    function finalizeRestore(trees, stats, statusMsg, coverage) {
      var result = {
        trees: trees || [],
        stats: stats || {
          count: (trees && trees.length) || 0,
          coverPct: 0,
          meanArea: 0,
          stdArea: 1,
          threshold: 0
        },
        coverage: coverage || null
      };
      if (coverage && coverage.polygons && coverage.polygons.length) {
        // Restaurar en modo cobertura foliar (sin ruido de copas)
        if (canopyOutlineLayer && map) {
          try {
            map.removeLayer(canopyOutlineLayer);
          } catch (eR1) {}
        }
        if (canopyFillLayer && map) {
          try {
            map.removeLayer(canopyFillLayer);
          } catch (eR2) {}
        }
        if (canopyLabelLayer && map) {
          try {
            map.removeLayer(canopyLabelLayer);
          } catch (eR3) {}
        }
        canopyOutlineLayer = null;
        canopyFillLayer = null;
        canopyLabelLayer = null;
        treeLayersById = {};
        layerOn.copas = false;
        layerOn.semaforo = false;
        layerOn.numeros = false;
        canopyResult = {
          trees: [],
          treesStandby: result.trees,
          stats: result.stats,
          coverage: coverage,
          source: 'cursor_local'
        };
        setCoverageFocusMode(true);
        drawCoverage(coverage);
        enableLayers(['cobertura', 'huecos']);
        updateMetrics({
          treeCount: 0,
          coverPct: result.stats.coverPct != null ? result.stats.coverPct : coverage.coverPct,
          barePct: result.stats.barePct != null ? result.stats.barePct : coverage.barePct,
          canopyAreaM2: result.stats.canopyAreaM2 || result.stats.cultivationSurfaceM2,
          cultivationSurfaceM2: result.stats.cultivationSurfaceM2,
          canopyVolumeM3: result.stats.canopyVolumeM3,
          bareAreaM2: result.stats.bareAreaM2,
          orthoAreaHa: result.stats.predioAreaHa || result.stats.orthoAreaHa,
          hasScale: result.stats.hasScale || result.stats.predioAreaHa != null,
          gsdCm: result.stats.gsdCm
        });
        renderAnalysisSummary(canopyResult);
        showMapPane(true);
        var covPct =
          result.stats.coverPct != null
            ? Number(result.stats.coverPct).toFixed(1) + '%'
            : coverage.coverPct != null
              ? Number(coverage.coverPct).toFixed(1) + '%'
              : null;
        var gapN = (coverage.gaps && coverage.gaps.length) || 0;
        setMapStatus(
          (covPct
            ? 'Cobertura foliar restaurada · ' + covPct
            : 'Cobertura foliar restaurada') +
            (gapN ? ' · ' + gapN + ' huecos locales' : ''),
          'ok'
        );
        applyLayerVisibility();
        return true;
      }
      if (!result.trees.length) {
        return false;
      }
      setCoverageFocusMode(false);
      if (!(result.stats.match && result.stats.match.hasHistory)) {
        var hist = loadCanopyHistory(siteId);
        if (hist.length && hist[0].trees && hist[0].trees.length) {
          applyFlightMatch(result, hist[0]);
        } else {
          applyFlightMatch(result, null);
        }
      } else if (window.AirCICanopy && AirCICanopy.deltaSemClass) {
        result.trees.forEach(function (t) {
          if (!t.semDelta) t.semDelta = AirCICanopy.deltaSemClass(t.deltaAreaPct);
          if (t.stableId == null) t.stableId = String(t.id);
          if (!t.semPheno && t.phenoDominant && AirCICanopy.phenoSemForDominant) {
            t.semPheno = AirCICanopy.phenoSemForDominant(t.phenoDominant);
          }
        });
        if (
          !result.stats.hasPhenology &&
          window.AirCICanopy.summarizePhenology
        ) {
          var ps = AirCICanopy.summarizePhenology(result.trees);
          Object.keys(ps).forEach(function (k) {
            result.stats[k] = ps[k];
          });
        }
      }
      drawCanopies(result);
      showMapPane(true);
      setMapStatus(statusMsg, 'ok');
      return true;
    }
    try {
      var r = await apiOrtho({ action: 'load_canopy', site_id: siteId });
      if (r.ok && r.result) {
        var remoteTrees = Array.isArray(r.result.trees) ? r.result.trees : [];
        var remoteCov = r.result.coverage || null;
        var hasRemoteCov =
          !!(remoteCov && remoteCov.polygons && remoteCov.polygons.length);
        if (remoteTrees.length || hasRemoteCov) {
          return finalizeRestore(
            remoteTrees,
            r.result.stats,
            hasRemoteCov
              ? 'Cobertura foliar restaurada (nube)'
              : remoteTrees.length + ' copas restauradas desde Supabase',
            remoteCov
          );
        }
      }
    } catch (e) {}
    var local = loadCanopyLocal(siteId);
    if (local) {
      var localTrees = Array.isArray(local.trees) ? local.trees : [];
      var localCov = local.coverage || null;
      var hasLocalCov =
        !!(localCov && localCov.polygons && localCov.polygons.length);
      if (localTrees.length || hasLocalCov) {
        return finalizeRestore(
          localTrees,
          local.stats,
          hasLocalCov
            ? 'Cobertura foliar restaurada (local)'
            : localTrees.length + ' copas restauradas (local)',
          localCov
        );
      }
    }
    return false;
  }

  function getDetectModel() {
    var el = document.getElementById('aciDetectModel');
    var v = el ? String(el.value || 'cloud-pro') : 'cloud-pro';
    if (v === 'cloud-pro') return 'cloud-pro';
    if (v === 'exg') return 'exg';
    if (
      v === 'gpt-5.6-luna' ||
      v === 'gpt-5.6-terra' ||
      v === 'gpt-5.6-sol'
    ) {
      return v;
    }
    return 'cloud-pro';
  }

  function persistDetectModelChoice() {
    try {
      localStorage.setItem(DETECT_MODEL_KEY, getDetectModel());
    } catch (e) {}
  }

  function loadDetectModelChoice() {
    var el = document.getElementById('aciDetectModel');
    if (!el) return;
    try {
      var v = localStorage.getItem(DETECT_MODEL_KEY);
      if (v) el.value = v;
    } catch (e) {}
  }

  async function apiCanopyAi(body) {
    var token = await getAccessToken();
    if (!token) {
      return {
        ok: false,
        error: 'Sin sesión Supabase. Entra de nuevo desde login.html con tu admin.'
      };
    }
    var res = await fetch(API_AI, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(body)
    });
    var data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: (data && data.error) || 'Error IA ' + res.status
      };
    }
    return data;
  }

  async function apiProfessional(body) {
    var token = await getAccessToken();
    if (!token) {
      return {
        ok: false,
        error: 'Sin sesión Supabase. Entra de nuevo desde login.html con tu admin.'
      };
    }
    var res = await fetch(API_PRO, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(body)
    });
    var data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: (data && data.error) || 'Error AirCI Professional ' + res.status,
        setup: data && data.setup,
        job: data && data.job
      };
    }
    return data;
  }

  function fmtUsd4(n) {
    var v = Number(n);
    if (!Number.isFinite(v)) v = 0;
    return '$' + v.toFixed(4);
  }

  function renderAiUsageBar(usage) {
    var bar = document.getElementById('aciAiUsageBar');
    if (!bar) return;
    if (CURSOR_FIRST_UI || !usage) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    var elMR = document.getElementById('aciAiUsageMonthReq');
    var elMU = document.getElementById('aciAiUsageMonthUsd');
    var elTR = document.getElementById('aciAiUsageTotalReq');
    var elTU = document.getElementById('aciAiUsageTotalUsd');
    var elBy = document.getElementById('aciAiUsageByModel');
    if (elMR) elMR.textContent = String(usage.month_requests || 0);
    if (elMU) elMU.textContent = fmtUsd4(usage.month_usd_est);
    if (elTR) elTR.textContent = String(usage.total_requests || 0);
    if (elTU) elTU.textContent = fmtUsd4(usage.total_usd_est);
    if (elBy) {
      var monthMap = usage.month_by_model || {};
      var parts = [];
      ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol'].forEach(function (k) {
        var b = monthMap[k];
        if (!b || !(Number(b.requests) > 0)) return;
        var lab = b.label || k.replace('gpt-5.6-', '');
        parts.push(
          lab +
            ' ' +
            b.requests +
            '× (' +
            fmtUsd4(b.usd) +
            ')'
        );
      });
      elBy.textContent = parts.length ? '· ' + parts.join(' · ') : '';
    }
  }

  async function refreshAiUsageBar() {
    try {
      var r = await apiCanopyAi({ action: 'usage' });
      if (r.ok && r.usage) {
        renderAiUsageBar(r.usage);
        return r.usage;
      }
      if (r.setup) {
        var bar = document.getElementById('aciAiUsageBar');
        if (bar) {
          bar.hidden = false;
          bar.innerHTML =
            'Para ver uso/costo IA ejecuta <strong>' +
            r.setup +
            '</strong> en Supabase.';
        }
      }
    } catch (e) {}
    return null;
  }

  /** USD estimado por consulta (igual que airci-canopy-ai.js). */
  var AI_USD = {
    'gpt-5.6-luna': 0.006,
    'gpt-5.6-terra': 0.012,
    'gpt-5.6-sol': 0.022,
    'gpt-4o-mini': 0.008
  };

  /** Tope de consultas IA por análisis (rejilla). */
  function maxAiBatchesForModel(model) {
    if (/sol/i.test(model)) return 8; // ~$0.18
    if (/terra/i.test(model)) return 10; // ~$0.12
    return 12; // Luna ~$0.072
  }

  /**
   * Rejilla de recortes sobre TODO el orto (no solo 2 ventanas).
   * Cada tile se baja a outSize×outSize JPEG para que la IA vea árboles, no “mancha verde”.
   */
  function makeDetectionTiles(georaster, outSize, opts) {
    outSize = outSize || 512;
    opts = opts || {};
    if (!georaster || !window.AirCICanopy) return [];
    var bands = AirCICanopy.getBandArrays(georaster);
    if (!bands) return [];
    var w = georaster.width;
    var h = georaster.height;
    var maxR = bands.maxs[0];
    var maxG = bands.maxs[1] != null ? bands.maxs[1] : bands.maxs[0];
    var maxB = bands.maxs[2] != null ? bands.maxs[2] : bands.maxs[0];

    var maxTiles = opts.maxTiles != null ? opts.maxTiles : 24;
    var overviewOnly = !!opts.overviewOnly;

    var origins = [];
    var tileW;
    var tileH;

    if (overviewOnly || Math.max(w, h) < 900) {
      // Predio chico o calibración: 2 ventanas amplias
      tileW = Math.max(96, Math.floor(w * 0.55));
      tileH = Math.max(96, Math.floor(h * 0.55));
      origins = [
        {
          id: 'tile1',
          x0: Math.max(0, Math.floor(w * 0.02)),
          y0: Math.max(0, Math.floor(h * 0.05))
        },
        {
          id: 'tile2',
          x0: Math.max(0, Math.min(w - tileW, Math.floor(w * 0.43))),
          y0: Math.max(0, Math.min(h - tileH, Math.floor(h * 0.35)))
        }
      ];
    } else {
      // Rejilla: cada celda ~árboles visibles (no comprimir 30 ha en una foto)
      var shortSide = Math.min(w, h);
      var longSide = Math.max(w, h);
      // Lado del tile en px fuente: ~28–42% del lado corto, acotado
      tileW = Math.max(160, Math.min(900, Math.floor(shortSide * 0.34)));
      tileH = tileW;
      var overlap = 0.18;
      var stepX = Math.max(64, Math.floor(tileW * (1 - overlap)));
      var stepY = Math.max(64, Math.floor(tileH * (1 - overlap)));

      // Estimar cuántas celdas caben; si exceden maxTiles, agrandar paso
      function countGrid(sx, sy, tw, th) {
        var nx = Math.max(1, Math.ceil((w - tw) / sx) + 1);
        var ny = Math.max(1, Math.ceil((h - th) / sy) + 1);
        return { nx: nx, ny: ny, n: nx * ny };
      }
      var grid = countGrid(stepX, stepY, tileW, tileH);
      var guard = 0;
      while (grid.n > maxTiles && guard < 12) {
        stepX = Math.floor(stepX * 1.18);
        stepY = Math.floor(stepY * 1.18);
        tileW = Math.min(Math.floor(tileW * 1.12), Math.floor(w * 0.55));
        tileH = Math.min(Math.floor(tileH * 1.12), Math.floor(h * 0.55));
        stepX = Math.max(64, Math.floor(tileW * (1 - overlap)));
        stepY = Math.max(64, Math.floor(tileH * (1 - overlap)));
        grid = countGrid(stepX, stepY, tileW, tileH);
        guard++;
      }

      var ti = 0;
      for (var row = 0; row < grid.ny; row++) {
        for (var col = 0; col < grid.nx; col++) {
          if (ti >= maxTiles) break;
          var x0 = Math.min(Math.max(0, col * stepX), Math.max(0, w - tileW));
          var y0 = Math.min(Math.max(0, row * stepY), Math.max(0, h - tileH));
          // Evitar duplicados exactos en el borde
          var id = 't' + row + '_' + col;
          var dup = origins.some(function (o) {
            return o.x0 === x0 && o.y0 === y0;
          });
          if (dup) continue;
          origins.push({ id: id, x0: x0, y0: y0 });
          ti++;
        }
        if (ti >= maxTiles) break;
      }
      // Si el predio es muy alargado y quedaron pocos, forzar al menos esquinas + centro
      if (origins.length < 2 && longSide > shortSide * 1.4) {
        origins = [
          { id: 'tile1', x0: 0, y0: 0 },
          {
            id: 'tile2',
            x0: Math.max(0, w - tileW),
            y0: Math.max(0, h - tileH)
          }
        ];
      }
    }

    var out = [];
    origins.forEach(function (o) {
      var x0 = o.x0;
      var y0 = o.y0;
      var tw = tileW;
      var th = tileH;
      var x1 = Math.min(w - 1, x0 + tw - 1);
      var y1 = Math.min(h - 1, y0 + th - 1);
      var cw = x1 - x0 + 1;
      var ch = y1 - y0 + 1;
      if (cw < 32 || ch < 32) return;
      var canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var img = ctx.createImageData(outSize, outSize);
      var i = 0;
      for (var py = 0; py < outSize; py++) {
        for (var px = 0; px < outSize; px++) {
          var sx = x0 + ((px + 0.5) / outSize) * cw;
          var sy = y0 + ((py + 0.5) / outSize) * ch;
          var ix = Math.max(0, Math.min(w - 1, sx | 0));
          var iy = Math.max(0, Math.min(h - 1, sy | 0));
          var idx = iy * w + ix;
          img.data[i++] = AirCICanopy.bandScale(bands.r[idx], maxR);
          img.data[i++] = AirCICanopy.bandScale(bands.g[idx], maxG);
          img.data[i++] = AirCICanopy.bandScale(bands.b[idx], maxB);
          img.data[i++] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      out.push({
        id: o.id,
        x0: x0,
        y0: y0,
        cw: cw,
        ch: ch,
        outSize: outSize,
        imageBase64: canvas.toDataURL('image/jpeg', 0.78)
      });
    });
    return out;
  }

  function makeCalibrationTiles(georaster, outSize) {
    return makeDetectionTiles(georaster, outSize || 448, { overviewOnly: true, maxTiles: 2 }).map(
      function (t) {
        return { id: t.id, imageBase64: t.imageBase64 };
      }
    );
  }

  function plantsToSeeds(plants, tiles) {
    var byId = Object.create(null);
    tiles.forEach(function (t) {
      byId[t.id] = t;
    });
    var seeds = [];
    (plants || []).forEach(function (p) {
      var tile = byId[p.image_id] || byId[String(p.image_id)];
      if (!tile && tiles.length === 1) tile = tiles[0];
      if (!tile) return;
      var cx = Number(p.cx);
      var cy = Number(p.cy);
      var rn = Number(p.r);
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
      // Acepta 0–1 o 0–100 por si el modelo se confunde
      if (cx > 1.5 || cy > 1.5) {
        cx = cx / 100;
        cy = cy / 100;
        if (rn > 1.5) rn = rn / 100;
      }
      cx = Math.max(0, Math.min(1, cx));
      cy = Math.max(0, Math.min(1, cy));
      var x = Math.round(tile.x0 + cx * tile.cw);
      var y = Math.round(tile.y0 + cy * tile.ch);
      var rPx = Math.max(
        4,
        Math.round((Number.isFinite(rn) && rn > 0 ? rn : 0.06) * Math.min(tile.cw, tile.ch))
      );
      seeds.push({
        x: x,
        y: y,
        v: Math.round(180 + 70 * (Number(p.conf) || 0.85)),
        rPx: rPx,
        fromVision: true
      });
    });
    return seeds;
  }

  /** Dedup semillas de tiles solapados (misma planta vista 2 veces). */
  function dedupeVisionSeeds(seeds, minDistPx) {
    minDistPx = minDistPx || 10;
    if (!seeds || seeds.length < 2) return seeds || [];
    var sorted = seeds.slice().sort(function (a, b) {
      return (b.v || 0) - (a.v || 0);
    });
    var kept = [];
    sorted.forEach(function (s) {
      var hit = kept.some(function (k) {
        var dx = k.x - s.x;
        var dy = k.y - s.y;
        return dx * dx + dy * dy < minDistPx * minDistPx;
      });
      if (!hit) kept.push(s);
    });
    return kept;
  }

  /** Visión: rejilla de fotos → marca árboles (como ojo humano), no ExG. */
  async function detectPlantsWithAi(model) {
    var maxBatches = maxAiBatchesForModel(model);
    var maxTiles = maxBatches * 2;
    var tiles = makeDetectionTiles(currentGeoraster, 512, { maxTiles: maxTiles });
    if (!tiles.length) {
      throw new Error('No se pudieron generar recortes para visión');
    }
    var usdEach = AI_USD[model] != null ? AI_USD[model] : 0.01;
    var estTotal = usdEach * Math.ceil(tiles.length / 2);
    var short = model.replace('gpt-5.6-', '');
    setMapStatus(
      'IA ' +
        short +
        ' · ' +
        tiles.length +
        ' fotos del predio (rejilla) · est. ~' +
        fmtUsd4(estTotal) +
        '…',
      'ok'
    );

    var allPlants = [];
    var totalUsd = 0;
    var batches = Math.ceil(tiles.length / 2);
    var lastLabel = short;
    var lastSetup = null;

    for (var b = 0; b < batches; b++) {
      var slice = tiles.slice(b * 2, b * 2 + 2);
      setMapStatus(
        'IA ' +
          short +
          ' · lote ' +
          (b + 1) +
          '/' +
          batches +
          ' · buscando árboles (no pasto/gente/autos)…',
        'ok'
      );
      var r = await apiCanopyAi({
        action: 'detect_plants',
        model: model,
        images: slice.map(function (t) {
          return { id: t.id, imageBase64: t.imageBase64 };
        }),
        site_id: getSiteId()
      });
      if (!r.ok) {
        if (b === 0) throw new Error(r.error || 'Fallo detección visión');
        setMapStatus(
          'Lote ' + (b + 1) + ' falló (' + (r.error || 'error') + ') · sigo con lo ya marcado…',
          'error'
        );
        continue;
      }
      var plants = Array.isArray(r.plants)
        ? r.plants
        : r.detection && Array.isArray(r.detection.plants)
          ? r.detection.plants
          : [];
      allPlants = allPlants.concat(plants);
      if (r.cost && r.cost.usd_est != null) totalUsd += Number(r.cost.usd_est) || 0;
      if (r.cost && r.cost.label) lastLabel = r.cost.label;
      if (r.cost && r.cost.setup) lastSetup = r.cost.setup;
    }

    var seeds = dedupeVisionSeeds(plantsToSeeds(allPlants, tiles), 12);
    refreshAiUsageBar();
    setMapStatus(
      'Visión ' +
        lastLabel +
        ' · ' +
        seeds.length +
        ' árboles en ' +
        tiles.length +
        ' fotos · ~' +
        fmtUsd4(totalUsd) +
        (lastSetup ? ' · ejecuta ' + lastSetup : ''),
      lastSetup ? 'error' : seeds.length ? 'ok' : 'error'
    );
    return {
      seeds: seeds,
      notes: '',
      cost: { usd_est: totalUsd, label: lastLabel, setup: lastSetup },
      tileCount: tiles.length,
      batchCount: batches
    };
  }

  async function calibrateDetectionWithAi(model) {
    var tiles = makeCalibrationTiles(currentGeoraster, 448);
    if (!tiles.length) {
      throw new Error('No se pudieron generar recortes para calibrar');
    }
    setMapStatus(
      'IA ' + model.replace('gpt-5.6-', '') + ' · calibrando con ' + tiles.length + ' fotos…',
      'ok'
    );
    var r = await apiCanopyAi({
      action: 'calibrate',
      model: model,
      images: tiles,
      site_id: getSiteId()
    });
    if (!r.ok || !r.calibration) {
      throw new Error(r.error || 'Fallo calibración IA');
    }
    if (r.cost && r.cost.usd_est != null) {
      setMapStatus(
        'Calibrado ' +
          (r.cost.label || model) +
          ' · esta consulta ~' +
          fmtUsd4(r.cost.usd_est) +
          (r.cost.setup ? ' · ejecuta ' + r.cost.setup + ' para guardar uso' : ''),
        r.cost.setup ? 'error' : 'ok'
      );
    }
    refreshAiUsageBar();
    return r.calibration;
  }

  var detectRunId = 0;

  function setAnalyzeBusy(busy) {
    var btn = document.getElementById('aciAnalyzeBtn');
    if (!btn) return;
    btn.disabled = !!busy;
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
    btn.textContent = busy ? 'Analizando…' : 'Analizar';
  }

  function setProfessionalUi(job) {
    var box = document.getElementById('aciProfessionalStatus');
    var bar = document.getElementById('aciProfessionalProgressBar');
    var label = document.getElementById('aciProfessionalProgressLabel');
    var cost = document.getElementById('aciProfessionalCost');
    if (!box) return;
    if (!job) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var progress = Math.max(0, Math.min(100, Number(job.progress) || 0));
    if (bar) bar.style.width = progress + '%';
    if (label) {
      label.textContent =
        (job.phase || (job.status === 'done' ? 'Terminado' : 'Procesando')) +
        ' · ' +
        Math.round(progress) +
        '%';
    }
    if (cost) {
      var value = job.actual_usd != null ? job.actual_usd : job.estimated_usd;
      cost.textContent =
        (job.actual_usd != null ? 'Costo técnico aprox. ' : 'Presupuesto estimado ') +
        fmtUsd4(value || 0);
    }
    box.classList.toggle('is-error', job.status === 'error');
    box.classList.toggle('is-done', job.status === 'done');
  }

  function professionalColor(key) {
    if (key === 'rojo') return '#dc2626';
    if (key === 'amarillo') return '#d97706';
    if (key === 'azul') return '#2563eb';
    return '#16a34a';
  }

  function professionalSem(key) {
    var labels = {
      rojo: 'Muy bajo',
      amarillo: 'Por debajo',
      verde: 'Promedio',
      azul: 'Por encima'
    };
    var normalized = labels[key] ? key : 'verde';
    var color = professionalColor(normalized);
    return {
      key: normalized,
      label: labels[normalized],
      color: color,
      fill: color + '99'
    };
  }

  function professionalTreesForUi(trees) {
    return (Array.isArray(trees) ? trees : []).map(function (tree) {
      var metrics = tree.metrics_json && typeof tree.metrics_json === 'object' ? tree.metrics_json : {};
      var polygon = Array.isArray(tree.polygon_json) ? tree.polygon_json : [];
      var areaPx = Number(tree.area_px);
      var meanArea = professionalStats && Number(professionalStats.meanArea);
      return {
        id: tree.tree_index,
        dbId: tree.id,
        stableId: tree.stable_id || tree.tree_index,
        row: tree.row_no,
        pos: tree.position_no,
        areaPx: Number.isFinite(areaPx) ? areaPx : 0,
        areaM2: tree.area_m2,
        diameterM: tree.diameter_m,
        confidence: tree.confidence,
        colorScore: tree.color_score,
        center: [Number(tree.center_lat), Number(tree.center_lng)],
        latlngs: polygon,
        sem: professionalSem(tree.sem_key),
        z: metrics.z,
        isManual: !!tree.is_manual,
        pctVsMean:
          Number.isFinite(areaPx) && Number.isFinite(meanArea) && meanArea > 0
            ? ((areaPx - meanArea) / meanArea) * 100
            : null,
        source: 'professional'
      };
    });
  }

  function buildProfessionalStats(resultStats, resultMeta, totalTrees) {
    var result = resultMeta || {};
    var stats = Object.assign({}, resultStats || {});
    stats.count = Number(stats.count || result.tree_count || totalTrees) || 0;
    stats.width = stats.width || stats.widthPx;
    stats.height = stats.height || stats.heightPx;
    stats.hasScale = stats.gsdM != null;
    stats.hasPhenology = false;
    stats.hasColorScore = false;
    var width = Number(stats.width);
    var height = Number(stats.height);
    var gsd = Number(stats.gsdM);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      stats.totalPixels = width * height;
    }
    if (Number.isFinite(gsd) && gsd > 0 && Number.isFinite(Number(stats.totalPixels))) {
      stats.orthoAreaM2 = Number(stats.totalPixels) * gsd * gsd;
      stats.orthoAreaHa = stats.orthoAreaM2 / 10000;
      if (stats.coverPct != null) {
        stats.canopyAreaM2 = stats.orthoAreaM2 * (Number(stats.coverPct) / 100);
        stats.bareAreaM2 = Math.max(0, stats.orthoAreaM2 - stats.canopyAreaM2);
      }
      if (stats.meanArea != null && stats.meanAreaM2 == null) {
        stats.meanAreaM2 = Number(stats.meanArea) * gsd * gsd;
      }
      if (
        stats.treesPerHa == null &&
        stats.orthoAreaHa != null &&
        stats.orthoAreaHa > 0 &&
        stats.count
      ) {
        stats.treesPerHa = stats.count / stats.orthoAreaHa;
      }
      if (stats.gsdCm == null) stats.gsdCm = gsd * 100;
    }
    if (stats.coverPct != null && stats.barePct == null) {
      stats.barePct = Math.max(0, 100 - Number(stats.coverPct));
    }
    return stats;
  }

  function syncProfessionalSummaryUi(resultStats, resultMeta) {
    var stats = buildProfessionalStats(resultStats, resultMeta, professionalTableTotal);
    professionalStats = stats;
    canopyResult = {
      trees: (canopyResult && canopyResult.trees) || [],
      stats: stats,
      source: 'professional'
    };
    renderAnalysisSummary(canopyResult);
    updateMetrics({
      treeCount: stats.count,
      coverPct: stats.coverPct,
      barePct: stats.barePct,
      meanArea: stats.meanArea,
      meanAreaM2: stats.meanAreaM2,
      hasScale: stats.hasScale,
      orthoAreaHa: stats.orthoAreaHa,
      canopyAreaM2: stats.canopyAreaM2,
      bareAreaM2: stats.bareAreaM2,
      treesPerHa: stats.treesPerHa,
      gsdCm: stats.gsdCm
    });
    document
      .querySelectorAll('#aciLayerBar [data-layer="copas"], #aciLayerBar [data-layer="semaforo"], #aciLayerBar [data-layer="numeros"]')
      .forEach(function (button) {
        button.disabled = true;
        button.title = 'Las copas profesionales se muestran directamente en el mapa.';
      });
    document
      .querySelectorAll('[data-paint-mode="pheno"], [data-paint-mode="color"]')
      .forEach(function (button) {
        button.disabled = true;
        button.title = 'Este análisis profesional aún no calcula este indicador.';
      });
  }

  async function loadProfessionalSemCounts(resultId) {
    if (!resultId) return;
    var keys = ['rojo', 'amarillo', 'verde', 'azul'];
    var counts = { rojo: 0, amarillo: 0, verde: 0, azul: 0 };
    await Promise.all(
      keys.map(function (key) {
        return apiProfessional({
          action: 'trees',
          result_id: resultId,
          sem_key: key,
          limit: 1,
          offset: 0
        }).then(function (response) {
          if (response && response.ok) counts[key] = Number(response.total) || 0;
        });
      })
    );
    if (professionalResultId !== resultId) return;
    professionalSemCounts = counts;
    renderSemBreakdownFromCounts(counts);
    syncSemLegend();
  }

  function calibrationCentroid(points) {
    var lat = 0;
    var lng = 0;
    (points || []).forEach(function (point) {
      lat += Number(point[0]) || 0;
      lng += Number(point[1]) || 0;
    });
    var n = Math.max(1, (points || []).length);
    return [lat / n, lng / n];
  }

  function calibrationPolygonMetrics(points) {
    if (!Array.isArray(points) || points.length < 3) {
      return { areaM2: null, diameterM: null, center: [0, 0] };
    }
    var center = calibrationCentroid(points);
    var latScale = 111320;
    var lngScale = 111320 * Math.max(0.1, Math.cos((center[0] * Math.PI) / 180));
    var twiceArea = 0;
    for (var i = 0; i < points.length; i++) {
      var a = points[i];
      var b = points[(i + 1) % points.length];
      var ax = (Number(a[1]) - center[1]) * lngScale;
      var ay = (Number(a[0]) - center[0]) * latScale;
      var bx = (Number(b[1]) - center[1]) * lngScale;
      var by = (Number(b[0]) - center[0]) * latScale;
      twiceArea += ax * by - bx * ay;
    }
    var areaM2 = Math.abs(twiceArea / 2);
    return {
      areaM2: areaM2,
      diameterM: areaM2 > 0 ? 2 * Math.sqrt(areaM2 / Math.PI) : null,
      center: center
    };
  }

  function calibrationPayload() {
    var samples = calibrationSamples.map(function (sample) {
      var metrics = calibrationPolygonMetrics(sample.latlngs);
      return {
        polygon_json: sample.latlngs,
        center_lat: metrics.center[0],
        center_lng: metrics.center[1],
        area_m2: metrics.areaM2,
        diameter_m: metrics.diameterM
      };
    });
    var diameters = samples
      .map(function (sample) { return Number(sample.diameter_m) || 0; })
      .filter(function (value) { return value > 0; })
      .sort(function (a, b) { return a - b; });
    var spacing = [];
    samples.forEach(function (sample, index) {
      var best = Infinity;
      samples.forEach(function (other, otherIndex) {
        if (index === otherIndex) return;
        var distance = window.AirCICanopy && AirCICanopy.haversineM
          ? AirCICanopy.haversineM(sample.center_lat, sample.center_lng, other.center_lat, other.center_lng)
          : Infinity;
        if (distance < best) best = distance;
      });
      if (Number.isFinite(best)) spacing.push(best);
    });
    spacing.sort(function (a, b) { return a - b; });
    var middle = function (values) {
      if (!values.length) return null;
      return values[Math.floor(values.length / 2)];
    };
    return {
      samples: samples,
      profile: {
        min_canopy_m: diameters.length ? Math.max(0.3, diameters[0] * 0.72) : null,
        max_canopy_m: diameters.length ? diameters[diameters.length - 1] * 1.35 : null,
        expected_spacing_m: middle(spacing)
      }
    };
  }

  function calibrationDetectorContext() {
    var payload = calibrationPayload();
    var diameters = (payload.samples || [])
      .map(function (sample) {
        return Number(sample.diameter_m);
      })
      .filter(function (value) {
        return Number.isFinite(value) && value > 0;
      })
      .sort(function (a, b) {
        return a - b;
      });
    var mid = diameters.length ? diameters[Math.floor(diameters.length / 2)] : null;
    return {
      typical_spacing_m: payload.profile.expected_spacing_m || null,
      plant_context: {
        typical_canopy_diam_m: mid,
        canopy_shape: 'round',
        crown_vs_alley: 'darker',
        alley_type: 'grass',
        shadows_useful: true,
        notes:
          'Criterio de las 10 copas: copa más oscura/texturizada que la calle; sombra útil; no solo verde.'
      }
    };
  }

  /** Tras el análisis: conserva detecciones AirCI y añade las 10 como copia de referencia. */
  function mergeCalibrationAnchorsIntoResult(result) {
    if (!result || !Array.isArray(result.trees) || calibrationSamples.length !== 10) {
      return result;
    }
    var payload = calibrationPayload();
    var spacing = Number(payload.profile && payload.profile.expected_spacing_m) || 0;
    var meta = collectMeta();
    var density = Number(meta.densidad_ha);
    if (Number.isFinite(density) && density >= 20 && density <= 5000) {
      spacing = Math.sqrt(10000 / density) || spacing;
    }
    var matchM = spacing > 0 ? Math.max(1.2, spacing * 0.45) : 3;
    var anchors = (payload.samples || []).map(function (sample, index) {
      return {
        id: 'calib-' + (index + 1),
        stableId: 'calib-' + (index + 1),
        latlngs: sample.polygon_json,
        center: [sample.center_lat, sample.center_lng],
        areaM2: sample.area_m2,
        diameterM: sample.diameter_m,
        areaPx: null,
        confidence: 100,
        isManual: true,
        sem: { key: 'verde', label: 'Verde', color: '#16a34a', fill: '#16a34a99' },
        source: 'calibration',
        calibrationReference: true,
        excludeFromInventory: false
      };
    });
    var paired = 0;
    result.trees.forEach(function (tree) {
      var center = tree.center || [];
      var lat = Number(center[0]);
      var lng = Number(center[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      for (var i = 0; i < anchors.length; i++) {
        var anchor = anchors[i];
        if (anchor.pairedAuto) continue;
        var dist =
          window.AirCICanopy && AirCICanopy.haversineM
            ? AirCICanopy.haversineM(lat, lng, anchor.center[0], anchor.center[1])
            : Infinity;
        if (dist < matchM) {
          anchor.pairedAuto = true;
          anchor.excludeFromInventory = true;
          tree.pairedCalibrationIndex = i;
          paired += 1;
          break;
        }
      }
    });
    var kept = result.trees.slice();
    var maxId = kept.reduce(function (max, tree) {
      return Math.max(max, Number(tree.id) || 0);
    }, 0);
    anchors.forEach(function (anchor, index) {
      if (anchor.id == null || String(anchor.id).indexOf('calib-') === 0) {
        anchor.id = maxId + index + 1;
      }
      kept.push(anchor);
    });
    var inventoryCount = kept.filter(function (tree) {
      return !tree.excludeFromInventory;
    }).length;
    result.trees = kept;
    result.stats = result.stats || {};
    result.stats.count = inventoryCount;
    result.stats.resultTrees = kept.length;
    result.stats.calibrationAnchors = anchors.length;
    result.stats.calibrationPaired = paired;
    result.stats.calibrationReplaced = 0;
    result.stats.calibrated = true;
    return result;
  }

  function clearCalibrationLayers() {
    if (calibrationLayer && map) map.removeLayer(calibrationLayer);
    if (calibrationVertexLayer && map) map.removeLayer(calibrationVertexLayer);
    calibrationLayer = null;
    calibrationVertexLayer = null;
  }

  function ensureCalibrationPanes() {
    if (!map || typeof L === 'undefined') return;
    if (!map.getPane('airciCalibration')) {
      var polyPane = map.createPane('airciCalibration');
      polyPane.style.zIndex = '660';
      // none: el pane no tapa el mapa; polígonos/vértices activan pointer-events.
      polyPane.style.pointerEvents = 'none';
    }
    if (!map.getPane('airciCalibrationVerts')) {
      var vertPane = map.createPane('airciCalibrationVerts');
      // Encima del polígono para poder arrastrar puntos sin pelear con el relleno.
      vertPane.style.zIndex = '675';
      vertPane.style.pointerEvents = 'none';
    }
  }

  function renderCalibrationSamples() {
    clearCalibrationLayers();
    if (!map || typeof L === 'undefined') return;
    ensureCalibrationPanes();
    calibrationLayer = L.layerGroup({ pane: 'airciCalibration' }).addTo(map);
    calibrationVertexLayer = L.layerGroup({ pane: 'airciCalibrationVerts' }).addTo(map);
    calibrationSamples.forEach(function (sample, sampleIndex) {
      var selected = sampleIndex === calibrationSelectedIndex;
      var polygon = L.polygon(sample.latlngs, {
        pane: 'airciCalibration',
        color: selected ? '#1d4ed8' : '#0ea5e9',
        weight: selected ? 3 : 2,
        fillColor: '#38bdf8',
        // Con selección, menos relleno para no “comerse” los puntos visualmente.
        fillOpacity: selected ? 0.12 : 0.22,
        interactive: true,
        bubblingMouseEvents: false
      });
      polygon.bindTooltip('Muestra ' + (sampleIndex + 1) + ' · clic para editar');
      polygon.on('click', function (event) {
        L.DomEvent.stopPropagation(event);
        if (calibrationAddPoint && selected) {
          sample.latlngs.push([event.latlng.lat, event.latlng.lng]);
          calibrationAddPoint = false;
          calibrationReady = false;
          renderCalibrationSamples();
          syncCalibrationUi();
          setMapStatus('Punto añadido a la copa ' + (sampleIndex + 1) + '.', 'ok');
          return;
        }
        calibrationSelectedIndex = sampleIndex;
        calibrationAddPoint = false;
        renderCalibrationSamples();
        syncCalibrationUi();
      });
      if (selected) {
        polygon.on('dblclick', function (event) {
          L.DomEvent.stopPropagation(event);
          L.DomEvent.preventDefault(event);
          sample.latlngs.push([event.latlng.lat, event.latlng.lng]);
          calibrationAddPoint = false;
          calibrationReady = false;
          renderCalibrationSamples();
          syncCalibrationUi();
          setMapStatus('Punto añadido a la copa ' + (sampleIndex + 1) + '.', 'ok');
        });
      }
      calibrationLayer.addLayer(polygon);
      if (!selected) return;
      var center = calibrationCentroid(sample.latlngs);
      var moveMarker = L.marker(center, {
        pane: 'airciCalibrationVerts',
        draggable: true,
        keyboard: false,
        zIndexOffset: 2000,
        icon: L.divIcon({
          className: 'aci-calibration-move',
          html: '<i>↕</i>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        })
      });
      moveMarker.bindTooltip('Arrastra para mover toda la copa');
      var moveStart = null;
      moveMarker.on('dragstart', function () {
        var origin = calibrationCentroid(sample.latlngs);
        moveStart = { lat: origin[0], lng: origin[1] };
      });
      moveMarker.on('drag', function (event) {
        if (!moveStart) return;
        var latlng = event.target.getLatLng();
        var dLat = latlng.lat - moveStart.lat;
        var dLng = latlng.lng - moveStart.lng;
        polygon.setLatLngs(
          sample.latlngs.map(function (point) {
            return [point[0] + dLat, point[1] + dLng];
          })
        );
      });
      moveMarker.on('dragend', function (event) {
        if (!moveStart) return;
        var latlng = event.target.getLatLng();
        var dLat = latlng.lat - moveStart.lat;
        var dLng = latlng.lng - moveStart.lng;
        sample.latlngs = sample.latlngs.map(function (point) {
          return [point[0] + dLat, point[1] + dLng];
        });
        moveStart = null;
        calibrationReady = false;
        renderCalibrationSamples();
        syncCalibrationUi();
      });
      calibrationVertexLayer.addLayer(moveMarker);
      sample.latlngs.forEach(function (point, pointIndex) {
        var marker = L.marker(point, {
          pane: 'airciCalibrationVerts',
          draggable: true,
          keyboard: false,
          zIndexOffset: 1800 + pointIndex,
          icon: L.divIcon({
            className: 'aci-calibration-vertex',
            html: '<i></i>',
            iconSize: [22, 22],
            iconAnchor: [11, 11]
          })
        });
        marker.on('drag', function (event) {
          var latlng = event.target.getLatLng();
          sample.latlngs[pointIndex] = [latlng.lat, latlng.lng];
          polygon.setLatLngs(sample.latlngs);
        });
        marker.on('dragend', function () {
          calibrationReady = false;
          renderCalibrationSamples();
          syncCalibrationUi();
        });
        marker.on('contextmenu', function () {
          if (sample.latlngs.length <= 3) return;
          sample.latlngs.splice(pointIndex, 1);
          calibrationReady = false;
          renderCalibrationSamples();
          syncCalibrationUi();
        });
        calibrationVertexLayer.addLayer(marker);
      });
    });
    bringOverlaysFront();
  }

  function syncCalibrationUi() {
    var box = document.getElementById('aciCalibration');
    var count = document.getElementById('aciCalibrationCount');
    var hint = document.getElementById('aciCalibrationHint');
    var start = document.getElementById('aciCalibrationStart');
    var addPoint = document.getElementById('aciCalibrationAddPoint');
    var reset = document.getElementById('aciCalibrationReset');
    var confirm = document.getElementById('aciCalibrationConfirm');
    var analyze = document.getElementById('aciAnalyzeBtn');
    var detectWrap = document.getElementById('aciDetectModeWrap');
    var aiBar = document.getElementById('aciAiUsageBar');
    if (CURSOR_FIRST_UI) {
      if (box) box.hidden = true;
      if (detectWrap) detectWrap.hidden = true;
      if (analyze) analyze.hidden = true;
      if (aiBar) aiBar.hidden = true;
      var fit = document.getElementById('aciFitBounds');
      if (fit) fit.hidden = !map || !lastBounds;
      return;
    }
    if (!box) return;
    var visible = !!currentGeoraster;
    box.hidden = !visible;
    if (!visible) {
      if (analyze) {
        analyze.disabled = true;
        analyze.title = 'Carga una vista previa para seleccionar las 10 copas de calibración';
      }
      return;
    }
    if (count) count.textContent = calibrationSamples.length + ' / 10';
    box.classList.toggle('is-active', calibrationActive);
    box.classList.toggle('is-ready', calibrationReady);
    if (hint) {
      hint.textContent = calibrationReady
        ? 'Calibración confirmada: estas 10 copas se guardan en el resultado y definen tamaño/espaciado del análisis.'
        : calibrationActive
          ? 'Haz clic en el centro de cada árbol. Se crea una copa de 6 puntos; ajusta, añade puntos o arrastra ↕ para moverla.'
          : 'Selecciona 10 árboles representativos. Cada uno se conserva como referencia real tras Analizar (no solo desbloquea el botón).';
    }
    if (start) {
      start.hidden = calibrationActive || calibrationReady;
      start.disabled = !currentGeoraster;
    }
    if (addPoint) {
      addPoint.hidden = !calibrationActive || calibrationSelectedIndex < 0;
      addPoint.classList.toggle('is-active', calibrationAddPoint);
      addPoint.textContent = calibrationAddPoint
        ? 'Clic en mapa / copa…'
        : 'Añadir punto';
      addPoint.title = calibrationAddPoint
        ? 'Modo activo: haz clic en el borde de la copa seleccionada para añadir el vértice'
        : 'Añade un vértice a la copa seleccionada (luego clic en el mapa)';
    }
    if (reset) reset.hidden = !calibrationActive && !calibrationReady;
    if (confirm) {
      confirm.hidden = calibrationSamples.length !== 10 || calibrationReady;
      confirm.disabled = calibrationSamples.length !== 10;
    }
    if (analyze) {
      analyze.disabled = !calibrationReady;
      analyze.title = calibrationReady
        ? 'Analiza el predio con las 10 copas calibradas'
        : 'Primero selecciona y confirma 10 copas de calibración';
    }
  }

  function buildCalibrationCandidates() {
    if (calibrationCandidates || !currentGeoraster || !window.AirCICanopy) return;
    setMapStatus('Preparando candidatos de copa para la calibración…', 'ok');
    var detected = AirCICanopy.analyzeCanopies(currentGeoraster, { profile: 'ai' });
    calibrationCandidates = (detected && detected.trees) || [];
  }

  function fallbackCalibrationRing(latlng) {
    var meters = 3;
    var latDelta = meters / 111320;
    var lngDelta = meters / (111320 * Math.max(0.1, Math.cos((latlng.lat * Math.PI) / 180)));
    return [
      [latlng.lat - latDelta, latlng.lng],
      [latlng.lat - latDelta * 0.55, latlng.lng + lngDelta * 0.92],
      [latlng.lat + latDelta * 0.55, latlng.lng + lngDelta * 0.92],
      [latlng.lat + latDelta, latlng.lng],
      [latlng.lat + latDelta * 0.55, latlng.lng - lngDelta * 0.92],
      [latlng.lat - latDelta * 0.55, latlng.lng - lngDelta * 0.92]
    ];
  }

  function addCalibrationSample(latlng) {
    if (!calibrationActive || calibrationSamples.length >= 10) return;
    // El usuario elige el árbol: no se reutiliza una copa detectada automáticamente.
    // El hexágono ligero solo sirve como punto de partida para el ajuste manual.
    var ring = fallbackCalibrationRing(latlng);
    calibrationSamples.push({ latlngs: ring });
    calibrationSelectedIndex = calibrationSamples.length - 1;
    calibrationReady = false;
    renderCalibrationSamples();
    syncCalibrationUi();
    setMapStatus('Copa ' + calibrationSamples.length + '/10 creada. Ajusta sus 6 puntos o arrastra ↕ para moverla.', 'ok');
  }

  async function confirmCalibration() {
    if (calibrationSamples.length !== 10) return;
    var flightId = getLastFlightId();
    if (!flightId) {
      setMapStatus('Espera a que el GeoTIFF termine de guardarse en la nube.', 'error');
      return;
    }
    var payload = calibrationPayload();
    var response = await apiProfessional({
      action: 'calibration_save',
      site_id: getSiteId(),
      flight_id: flightId,
      calibration: payload
    });
    if (!response.ok) {
      setMapStatus(response.error || 'No se pudo guardar la calibración.', 'error');
      return;
    }
    calibrationActive = false;
    calibrationReady = true;
    calibrationAddPoint = false;
    renderCalibrationSamples();
    syncCalibrationUi();
    setMapStatus('10 copas calibradas y guardadas. Ya puedes analizar el predio.', 'ok');
  }

  function resetCalibration() {
    calibrationSamples = [];
    calibrationCandidates = null;
    calibrationSelectedIndex = -1;
    calibrationReady = false;
    calibrationAddPoint = false;
    calibrationActive = true;
    clearCalibrationLayers();
    syncCalibrationUi();
  }

  function syncProfessionalEditUi() {
    var tools = document.getElementById('aciResultEdit');
    var toggle = document.getElementById('aciResultEditToggle');
    var add = document.getElementById('aciResultAddTree');
    var remove = document.getElementById('aciResultDeleteTree');
    var hasBrowserResult =
      !professionalResultId && canopyResult && Array.isArray(canopyResult.trees) && canopyResult.trees.length;
    if (tools) tools.hidden = !professionalResultId && !hasBrowserResult;
    if (toggle) {
      toggle.classList.toggle('is-active', professionalEditMode);
      toggle.textContent = professionalEditMode ? 'Terminar edición' : 'Editar perímetros';
    }
    if (add) {
      add.classList.toggle('is-active', professionalAddMode);
      add.textContent = professionalAddMode ? 'Clic en mapa para añadir' : 'Añadir copa faltante';
    }
    if (remove) remove.disabled = !professionalSelectedTree && !browserSelectedTree;
  }

  function ensureAirciEditPane() {
    if (!map || typeof L === 'undefined') return 'airciEdit';
    if (!map.getPane('airciEdit')) {
      // Por encima de airciProfessional (650) y markerPane (600): si no, los vértices
      // quedan debajo del canvas de copas y no reciben clics tras Analizar.
      var pane = map.createPane('airciEdit');
      pane.style.zIndex = '670';
      pane.style.pointerEvents = 'none';
    }
    return 'airciEdit';
  }

  function professionalTreeLayerKey(tree) {
    if (!tree) return '';
    if (tree.id != null) return String(tree.id);
    if (tree.tree_index != null) return String(tree.tree_index);
    return '';
  }

  function setProfessionalTreeDimmed(tree, dimmed) {
    var key = professionalTreeLayerKey(tree);
    var entry = key && treeLayersById[key];
    if (!entry || !entry.outline || !entry.outline.setStyle) return;
    if (dimmed) {
      entry.outline.setStyle({ opacity: 0, fillOpacity: 0, weight: 0 });
      return;
    }
    var color = professionalColor((entry.tree && entry.tree.sem_key) || (tree && tree.sem_key));
    entry.outline.setStyle({
      color: color,
      fillColor: color,
      weight: 1.2,
      opacity: 1,
      fillOpacity: 0.38
    });
  }

  function clearProfessionalEditLayer() {
    if (professionalSelectedTree) setProfessionalTreeDimmed(professionalSelectedTree, false);
    if (professionalEditLayer && map) map.removeLayer(professionalEditLayer);
    professionalEditLayer = null;
  }

  function normalizeEditableTree(tree) {
    if (!tree) return null;
    var ring =
      Array.isArray(tree.latlngs) && tree.latlngs.length >= 3
        ? tree.latlngs
        : Array.isArray(tree.polygon_json)
          ? tree.polygon_json
          : null;
    if (!ring || ring.length < 3) return null;
    tree.latlngs = ring.map(function (point) {
      return [Number(point[0]), Number(point[1])];
    });
    if (tree.id == null && tree.tree_index != null) tree.id = tree.tree_index;
    return tree;
  }

  /**
   * Editor fácil con muchos puntos: la IA conserva el detalle;
   * tú mueves la copa entera arrastrando el relleno o ↕,
   * y solo tocas vértices si quieres afinar la forma.
   */
  function mountCanopyShapeEditor(tree, handlers) {
    handlers = handlers || {};
    var editPane = ensureAirciEditPane();
    professionalEditLayer = L.layerGroup({ pane: editPane }).addTo(map);
    var dense = tree.latlngs.length > 12;
    var editable = L.polygon(tree.latlngs, {
      pane: editPane,
      color: '#1d4ed8',
      weight: dense ? 2.5 : 3,
      fillColor: '#3b82f6',
      fillOpacity: 0.22,
      bubblingMouseEvents: false,
      className: 'aci-canopy-edit-poly'
    }).addTo(professionalEditLayer);
    editable.bindTooltip(
      dense
        ? tree.latlngs.length +
            ' puntos · arrastra la copa para moverla · zoom para afinar vértices'
        : 'Arrastra la copa o ↕ para moverla · puntos para afinar',
      { sticky: true }
    );

    function shiftRing(dLat, dLng) {
      if (!dLat && !dLng) return;
      tree.latlngs = tree.latlngs.map(function (point) {
        return [point[0] + dLat, point[1] + dLng];
      });
      editable.setLatLngs(tree.latlngs);
    }

    function commitMove(message, opts) {
      if (opts && opts.redraw) redrawHandles();
      if (typeof handlers.onCommit === 'function') handlers.onCommit(message || 'Copa actualizada.');
    }

    // Arrastrar toda la copa desde el relleno (lo más fácil con muchos puntos)
    var bodyDrag = null;
    var moveDragActive = false;
    editable.on('mousedown', function (event) {
      if (!event.originalEvent || event.originalEvent.button !== 0) return;
      if (moveDragActive) return;
      L.DomEvent.stopPropagation(event);
      L.DomEvent.preventDefault(event);
      if (map.dragging && map.dragging.enabled()) map.dragging.disable();
      bodyDrag = {
        lat: event.latlng.lat,
        lng: event.latlng.lng,
        moved: false
      };
    });
    function onBodyMove(event) {
      if (!bodyDrag || moveDragActive) return;
      var dLat = event.latlng.lat - bodyDrag.lat;
      var dLng = event.latlng.lng - bodyDrag.lng;
      if (!dLat && !dLng) return;
      bodyDrag.moved = true;
      bodyDrag.lat = event.latlng.lat;
      bodyDrag.lng = event.latlng.lng;
      shiftRing(dLat, dLng);
      if (moveMarker) moveMarker.setLatLng(calibrationCentroid(tree.latlngs));
    }
    function onBodyUp() {
      if (!bodyDrag) return;
      var moved = bodyDrag.moved;
      bodyDrag = null;
      if (map.dragging) map.dragging.enable();
      if (moved) {
        // Reponer vértices en la posición nueva; si no, queda la «sombra» en el sitio viejo.
        commitMove('Copa movida y guardada.', { redraw: true });
      }
    }
    map.on('mousemove', onBodyMove);
    map.on('mouseup', onBodyUp);
    editable.on('remove', function () {
      map.off('mousemove', onBodyMove);
      map.off('mouseup', onBodyUp);
      if (map.dragging) map.dragging.enable();
    });

    editable.on('dblclick', function (event) {
      L.DomEvent.stopPropagation(event);
      tree.latlngs.push([event.latlng.lat, event.latlng.lng]);
      commitMove('Punto añadido y guardado.', { redraw: true });
    });

    var moveMarker = null;
    var vertexMarkers = [];

    function redrawHandles() {
      if (moveMarker && professionalEditLayer) professionalEditLayer.removeLayer(moveMarker);
      vertexMarkers.forEach(function (marker) {
        if (professionalEditLayer) professionalEditLayer.removeLayer(marker);
      });
      vertexMarkers = [];
      var center = calibrationCentroid(tree.latlngs);
      moveMarker = L.marker(center, {
        pane: editPane,
        draggable: true,
        keyboard: false,
        zIndexOffset: 1200,
        icon: L.divIcon({
          className: 'aci-calibration-move',
          html: '<i>↕</i>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        })
      }).addTo(professionalEditLayer);
      moveMarker.bindTooltip('Arrastra para mover toda la copa');
      var moveStart = null;
      moveMarker.on('dragstart', function () {
        moveDragActive = true;
        bodyDrag = null;
        var origin = calibrationCentroid(tree.latlngs);
        moveStart = { lat: origin[0], lng: origin[1] };
        if (map.dragging) map.dragging.disable();
      });
      moveMarker.on('drag', function (event) {
        if (!moveStart) return;
        var at = event.target.getLatLng();
        // Incremental: actualiza latlngs de verdad (no solo preview), evita snap-back.
        var dLat = at.lat - moveStart.lat;
        var dLng = at.lng - moveStart.lng;
        if (!dLat && !dLng) return;
        moveStart = { lat: at.lat, lng: at.lng };
        shiftRing(dLat, dLng);
      });
      moveMarker.on('dragend', function () {
        moveStart = null;
        moveDragActive = false;
        if (map.dragging) map.dragging.enable();
        commitMove('Copa movida y guardada.', { redraw: true });
      });

      // Con muchos puntos: vértices un poco más chicos, pero siempre arrastrables.
      var size = dense ? 10 : 12;
      var cls = dense ? 'aci-calibration-vertex aci-calibration-vertex--dense' : 'aci-calibration-vertex';
      tree.latlngs.forEach(function (point, pointIndex) {
        var marker = L.marker(point, {
          pane: editPane,
          draggable: true,
          keyboard: false,
          icon: L.divIcon({
            className: cls,
            html: '<i></i>',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2]
          })
        }).addTo(professionalEditLayer);
        marker.on('drag', function (event) {
          var at = event.target.getLatLng();
          tree.latlngs[pointIndex] = [at.lat, at.lng];
          editable.setLatLngs(tree.latlngs);
        });
        marker.on('dragend', function () {
          commitMove('Perímetro actualizado.');
        });
        marker.on('contextmenu', function (event) {
          L.DomEvent.preventDefault(event);
          if (tree.latlngs.length <= 3) return;
          tree.latlngs.splice(pointIndex, 1);
          commitMove('Punto eliminado.', { redraw: true });
        });
        vertexMarkers.push(marker);
      });
    }

    redrawHandles();
    if (professionalEditLayer && professionalEditLayer.bringToFront) professionalEditLayer.bringToFront();
    setMapStatus(
      dense
        ? 'Copa con ' +
            tree.latlngs.length +
            ' puntos (detalle IA). Arrastra el relleno o ↕ para moverla; puntos azules para afinar el perímetro.'
        : 'Arrastra la copa o ↕ para moverla. Puntos azules para afinar la forma.',
      'ok'
    );
    return editable;
  }

  async function saveProfessionalTree(tree, operation) {
    var metrics = calibrationPolygonMetrics(tree.latlngs);
    var response = await apiProfessional({
      action: 'tree_edit',
      result_id: professionalResultId,
      operation: operation,
      tree_index: tree.id,
      tree: {
        polygon_json: tree.latlngs,
        center_lat: metrics.center[0],
        center_lng: metrics.center[1],
        area_m2: metrics.areaM2,
        diameter_m: metrics.diameterM,
        area_px: tree.areaPx
      }
    });
    if (response.ok && response.stats) {
      professionalStats = response.stats;
      loadProfessionalSemCounts(professionalResultId);
    }
    return response;
  }

  function openProfessionalTreeEditor(tree) {
    clearProfessionalEditLayer();
    tree = normalizeEditableTree(tree);
    if (!professionalEditMode || !tree || !map || typeof L === 'undefined') return;
    professionalSelectedTree = tree;
    browserSelectedTree = null;
    setProfessionalTreeDimmed(tree, true);
    mountCanopyShapeEditor(tree, {
      onCommit: async function (message) {
        var response = await saveProfessionalTree(tree, 'update');
        if (!response.ok) {
          setMapStatus(response.error || 'No se pudo guardar el perímetro.', 'error');
          return;
        }
        setMapStatus(message || 'Perímetro actualizado.', 'ok');
        var metrics = calibrationPolygonMetrics(tree.latlngs);
        var entry = treeLayersById[professionalTreeLayerKey(tree)];
        if (entry) {
          entry.tree = Object.assign({}, entry.tree || {}, {
            polygon_json: tree.latlngs.slice(),
            center_lat: metrics.center[0],
            center_lng: metrics.center[1],
            area_m2: metrics.areaM2,
            diameter_m: metrics.diameterM,
            area_px: tree.areaPx
          });
          if (entry.outline && entry.outline.setLatLngs) {
            entry.outline.setLatLngs(tree.latlngs);
          }
          // Sigue oculta bajo el editor mientras editas
          setProfessionalTreeDimmed(tree, true);
        }
        if (response.stats) {
          professionalStats = response.stats;
          syncProfessionalSummaryUi(response.stats, {});
        }
      }
    });
    syncProfessionalEditUi();
  }

  async function addProfessionalTreeAt(latlng) {
    var ring = fallbackCalibrationRing(latlng);
    var tree = { id: null, latlngs: ring, areaPx: null };
    var response = await saveProfessionalTree(tree, 'add');
    if (!response.ok) {
      setMapStatus(response.error || 'No se pudo añadir la copa.', 'error');
      return;
    }
    professionalAddMode = false;
    setMapStatus('Copa añadida. Selecciónala para ajustar su perímetro.', 'ok');
    syncProfessionalEditUi();
    loadProfessionalViewport(professionalResultId, professionalStats || {});
  }

  async function deleteSelectedProfessionalTree() {
    if (!professionalSelectedTree || !professionalResultId) return;
    var response = await apiProfessional({
      action: 'tree_edit',
      result_id: professionalResultId,
      operation: 'delete',
      tree_index: professionalSelectedTree.id
    });
    if (!response.ok) {
      setMapStatus(response.error || 'No se pudo borrar la copa.', 'error');
      return;
    }
    if (response.stats) {
      professionalStats = response.stats;
      loadProfessionalSemCounts(professionalResultId);
    }
    professionalSelectedTree = null;
    clearProfessionalEditLayer();
    syncProfessionalEditUi();
    setMapStatus('Copa eliminada del resultado.', 'ok');
    loadProfessionalViewport(professionalResultId, professionalStats || {});
  }

  function recalculateBrowserResult() {
    if (!canopyResult || !Array.isArray(canopyResult.trees)) return;
    var trees = canopyResult.trees;
    var gsd = Number(canopyResult.stats && canopyResult.stats.gsdM);
    var areas = [];
    trees.forEach(function (tree) {
      var metrics = calibrationPolygonMetrics(tree.latlngs);
      tree.center = metrics.center;
      tree.areaM2 = metrics.areaM2;
      if (Number.isFinite(gsd) && gsd > 0 && metrics.areaM2 != null) {
        tree.areaPx = metrics.areaM2 / (gsd * gsd);
      }
      if (Number.isFinite(Number(tree.areaPx))) areas.push(Number(tree.areaPx));
    });
    var sum = areas.reduce(function (total, value) { return total + value; }, 0);
    var mean = areas.length ? sum / areas.length : 0;
    var variance = areas.length
      ? areas.reduce(function (total, value) { return total + Math.pow(value - mean, 2); }, 0) / areas.length
      : 0;
    var std = Math.sqrt(variance);
    trees.forEach(function (tree) {
      var z = std > 1e-9 ? (Number(tree.areaPx) - mean) / std : 0;
      if (window.AirCICanopy && AirCICanopy.semaforoClass) tree.sem = AirCICanopy.semaforoClass(z);
    });
    canopyResult.stats = canopyResult.stats || {};
    canopyResult.stats.count = trees.length;
    canopyResult.stats.meanArea = mean;
    canopyResult.stats.stdArea = std;
    var totalPixels = Number(canopyResult.stats.totalPixels) ||
      Number(canopyResult.stats.widthPx) * Number(canopyResult.stats.heightPx);
    if (Number.isFinite(totalPixels) && totalPixels > 0) {
      canopyResult.stats.coverPct = Math.min(100, (100 * sum) / totalPixels);
    }
  }

  async function persistBrowserEdit() {
    recalculateBrowserResult();
    var siteId = getSiteId();
    var flightId = getLastFlightId();
    saveCanopyLocal(siteId, { stats: canopyResult.stats, trees: canopyResult.trees, flight_id: flightId });
    var response = await apiOrtho({
      action: 'save_canopy',
      site_id: siteId,
      flight_id: flightId,
      stats: canopyResult.stats,
      trees: canopyResult.trees
    });
    if (!response.ok) {
      setMapStatus(response.error || 'La corrección quedó local; no se pudo guardar en la nube.', 'error');
      return false;
    }
    return true;
  }

  async function refreshBrowserEdit(message) {
    if (!(await persistBrowserEdit())) return;
    browserSelectedTree = null;
    clearProfessionalEditLayer();
    drawCanopies(canopyResult);
    syncProfessionalEditUi();
    setMapStatus(message, 'ok');
  }

  function openBrowserTreeEditor(tree) {
    clearProfessionalEditLayer();
    tree = normalizeEditableTree(tree);
    if (!professionalEditMode || !tree || !map || typeof L === 'undefined') return;
    browserSelectedTree = tree;
    professionalSelectedTree = null;
    mountCanopyShapeEditor(tree, {
      onCommit: function (message) {
        refreshBrowserEdit(message || 'Corrección guardada.');
      }
    });
    syncProfessionalEditUi();
  }

  function addBrowserTreeAt(latlng) {
    if (!canopyResult || !Array.isArray(canopyResult.trees)) return;
    var maxId = canopyResult.trees.reduce(function (max, tree) {
      return Math.max(max, Number(tree.id) || 0);
    }, 0);
    canopyResult.trees.push({
      id: maxId + 1,
      stableId: 'manual-' + Date.now(),
      latlngs: fallbackCalibrationRing(latlng),
      center: [latlng.lat, latlng.lng],
      areaPx: null,
      areaM2: null
    });
    professionalAddMode = false;
    refreshBrowserEdit('Copa añadida y guardada. Selecciónala para ajustarla.');
  }

  function deleteSelectedBrowserTree() {
    if (!browserSelectedTree || !canopyResult || !Array.isArray(canopyResult.trees)) return;
    canopyResult.trees = canopyResult.trees.filter(function (tree) {
      return tree !== browserSelectedTree;
    });
    refreshBrowserEdit('Copa eliminada y corrección guardada.');
  }

  async function loadProfessionalTablePage(offset) {
    if (!professionalResultId) return;
    var requestId = ++professionalTableRequestId;
    var pageOffset = Math.max(0, Number(offset) || 0);
    var payload = {
      action: 'trees',
      result_id: professionalResultId,
      limit: PROFESSIONAL_TABLE_PAGE,
      offset: pageOffset
    };
    if (activeSemFilter && activeSemFilter !== 'all') {
      payload.sem_key = activeSemFilter;
    }
    var response = await apiProfessional(payload);
    if (
      !response.ok ||
      requestId !== professionalTableRequestId ||
      professionalResultId !== payload.result_id
    ) {
      if (!response.ok) {
        setMapStatus(response.error || 'No se pudo cargar la tabla de árboles', 'error');
      }
      return;
    }
    var trees = professionalTreesForUi(response.trees);
    professionalTableOffset = Number(response.offset) || pageOffset;
    professionalTableTotal = Number(response.total) || trees.length;
    canopyResult = {
      trees: trees,
      stats: (canopyResult && canopyResult.stats) || professionalStats || {},
      source: 'professional'
    };
    trees.forEach(function (tree) {
      var layerEntry = treeLayersById[String(tree.id)];
      if (layerEntry) layerEntry.tree = tree;
    });
    renderCanopyTable(trees, {
      paged: true,
      offset: professionalTableOffset,
      pageSize: PROFESSIONAL_TABLE_PAGE,
      total: professionalTableTotal,
      hasScale: !!(professionalStats && professionalStats.hasScale)
    });
    var treeDetail = document.getElementById('aciTreeDetail');
    if (treeDetail && professionalTableTotal > 250) treeDetail.open = false;
    else if (treeDetail && professionalTableTotal <= 80) treeDetail.open = true;
  }

  async function loadProfessionalViewport(resultId, stats) {
    if (!map || !resultId) return;
    var requestId = ++professionalViewportRequestId;
    showMapPane(true);
    professionalResultId = resultId;
    professionalStats = stats || professionalStats || {};
    syncProfessionalEditUi();
    var treeBbox = professionalStats && professionalStats.treeBbox;
    if (
      professionalFittedResultId !== resultId &&
      Array.isArray(treeBbox) &&
      treeBbox.length === 4 &&
      treeBbox.every(function (value) {
        return Number.isFinite(Number(value));
      })
    ) {
      map.fitBounds(
        [
          [Number(treeBbox[1]), Number(treeBbox[0])],
          [Number(treeBbox[3]), Number(treeBbox[2])]
        ],
        { padding: MAP_FIT_PADDING }
      );
      professionalFittedResultId = resultId;
    }
    var bounds = map.getBounds && map.getBounds();
    var bbox =
      bounds && bounds.isValid && bounds.isValid()
        ? [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
        : null;
    var response = await apiProfessional({
      action: 'trees',
      result_id: resultId,
      bbox: bbox,
      limit: 1000,
      offset: 0
    });
    if (
      !response.ok ||
      professionalResultId !== resultId ||
      requestId !== professionalViewportRequestId
    ) {
      if (!response.ok) setMapStatus(response.error || 'No se pudieron cargar las copas', 'error');
      return;
    }
    if (professionalLayer && map) {
      try {
        map.removeLayer(professionalLayer);
      } catch (e) {}
    }
    if (!professionalRenderer && typeof L !== 'undefined' && L.canvas) {
      professionalRenderer = L.canvas({ padding: 0.5, pane: 'airciProfessional' });
    }
    professionalLayer = L.layerGroup();
    treeLayersById = {};
    (response.trees || []).forEach(function (tree) {
      var color = professionalColor(tree.sem_key);
      var polygon = Array.isArray(tree.polygon_json) ? tree.polygon_json : null;
      var layer;
      if (polygon && polygon.length >= 3) {
        layer = L.polygon(polygon, {
          renderer: professionalRenderer || undefined,
          pane: 'airciProfessional',
          color: color,
          weight: 1.2,
          fillColor: color,
          fillOpacity: 0.38
        });
      } else {
        layer = L.circleMarker([tree.center_lat, tree.center_lng], {
          renderer: professionalRenderer || undefined,
          pane: 'airciProfessional',
          radius: 4,
          color: color,
          fillColor: color,
          fillOpacity: 0.7
        });
      }
      layer.bindTooltip(
        '#' +
          tree.tree_index +
          (tree.area_m2 != null ? ' · ' + Number(tree.area_m2).toFixed(2) + ' m²' : '') +
          (tree.confidence != null ? ' · conf. ' + Math.round(tree.confidence) + '%' : '')
      );
      layer.on('click', function () {
        if (professionalEditMode) {
          openProfessionalTreeEditor(tree);
          return;
        }
        highlightTree(tree.tree_index);
      });
      treeLayersById[String(tree.tree_index)] = {
        outline: layer,
        fill: layer,
        tree: tree
      };
      professionalLayer.addLayer(layer);
    });
    professionalLayer.addTo(map);
    bringOverlaysFront();
    if (professionalLayer.bringToFront) professionalLayer.bringToFront();
    syncProfessionalEditUi();

    var resultStats = Object.assign({}, response.result && response.result.stats_json, stats || {});
    professionalStats = resultStats;
    syncProfessionalSummaryUi(resultStats, response.result || {});
    if (professionalTableResultId !== resultId) {
      professionalTableResultId = resultId;
      activeSemFilter = 'all';
      activeDeltaFilter = 'all';
      activePhenoFilter = 'all';
      loadProfessionalSemCounts(resultId);
      loadProfessionalTablePage(0);
    }
    document.getElementById('aciMapSub').textContent =
      'AirCI Professional · ' +
      (Number(resultStats.count || (response.result && response.result.tree_count)) || 0).toLocaleString(
        'es-MX'
      ) +
      ' árboles · detector ' +
      ((response.result && response.result.detector_version) || 'cloud');
    setMapStatus(
      (response.trees || []).length +
        ' copas visibles en el mapa' +
        (response.has_more ? ' · acerca el mapa para ver más en esta zona' : '') +
        ' · tabla con las ' +
        (
          Number(resultStats.count || (response.result && response.result.tree_count)) || 0
        ).toLocaleString('es-MX') +
        ' guardadas',
      'ok'
    );
  }

  async function pollProfessionalJob(jobId) {
    clearTimeout(professionalPollTimer);
    if (!jobId) return;
    activeProfessionalJobId = jobId;
    var response = await apiProfessional({ action: 'status', job_id: jobId });
    if (!response.ok || !response.job) {
      setAnalyzeBusy(false);
      setMapStatus(
        (response.setup ? 'Ejecuta ' + response.setup + ' · ' : '') +
          (response.error || 'No se pudo consultar el análisis'),
        'error'
      );
      return;
    }
    var job = response.job;
    setProfessionalUi(job);
    if (job.status === 'done') {
      activeProfessionalJobId = null;
      setAnalyzeBusy(false);
      var doneStats = job.stats || {};
      var detectedN = Number(doneStats.count) || 0;
      var expectedN = doneStats.expectedTrees != null ? Number(doneStats.expectedTrees) : null;
      var missingN = doneStats.missingCount != null ? Number(doneStats.missingCount) : null;
      var anchorsN = doneStats.calibrationAnchors != null ? Number(doneStats.calibrationAnchors) : null;
      var ratioMsg = '';
      var statusKind = 'ok';
      if (expectedN != null && expectedN > 0) {
        var deltaPct = (Math.abs(detectedN - expectedN) / expectedN) * 100;
        ratioMsg = ' · ' + detectedN + '/' + expectedN + ' esp.';
        if (deltaPct > 15) {
          statusKind = 'error';
          ratioMsg += ' · revisa densidad o las 10';
        }
      } else {
        ratioMsg = ' · ' + detectedN + ' árboles';
      }
      if (anchorsN != null) ratioMsg += ' · ' + anchorsN + ' anclas';
      if (missingN != null && Number.isFinite(missingN)) ratioMsg += ' · ' + missingN + ' huecos';
      setMapStatus(
        'grid_v1 listo' + ratioMsg + ' · costo ' + fmtUsd4(job.actual_usd || 0),
        statusKind
      );
      await loadProfessionalViewport(job.result_id, job.stats || {});
      return;
    }
    if (job.status === 'error' || job.status === 'cancelled') {
      activeProfessionalJobId = null;
      setAnalyzeBusy(false);
      setMapStatus(job.error || 'El análisis profesional no terminó.', 'error');
      return;
    }
    setAnalyzeBusy(true);
    setMapStatus(
      'AirCI Professional · ' + (job.phase || 'Procesando') + ' · ' + job.progress + '%',
      'ok'
    );
    professionalPollTimer = setTimeout(function () {
      pollProfessionalJob(jobId);
    }, 3000);
  }

  async function startProfessionalDetection() {
    var flightId = getLastFlightId();
    if (!flightId) {
      setMapStatus('Guarda primero el GeoTIFF en la nube y vuelve a Analizar.', 'error');
      return;
    }
    if (!calibrationReady || calibrationSamples.length !== 10) {
      setMapStatus('Primero selecciona, ajusta y confirma las 10 copas de calibración.', 'error');
      syncCalibrationUi();
      return;
    }
    var gsdM = estimateOrthoGsdM(currentGeoraster, lastBounds);
    if (!(Number.isFinite(gsdM) && gsdM > 0)) {
      setMapStatus(
        'NO_GSD: el mapa no pudo medir la escala. Vuelve a cargar el GeoTIFF y confirma las 10 copas.',
        'error'
      );
      return;
    }
    setAnalyzeBusy(true);
    setMapStatus(
      'Creando análisis profesional · GSD ' + (gsdM * 100).toFixed(1) + ' cm/px…',
      'ok'
    );
    var meta = collectMeta();
    var density = Number(meta.densidad_ha);
    var spacingFromDensity =
      Number.isFinite(density) && density >= 20 && density <= 5000
        ? Math.sqrt(10000 / density)
        : 0;
    var calibration = calibrationPayload();
    // Densidad del predio manda para saber cuántas/dónde buscar; las 10 copas fijan Ø y anclas.
    var spacing =
      spacingFromDensity ||
      Number(calibration.profile.expected_spacing_m) ||
      0;
    var response = await apiProfessional({
      action: 'enqueue',
      site_id: getSiteId(),
      flight_id: flightId,
      options: {
        detector_mode: 'grid_v1',
        gsd_m: gsdM,
        expected_spacing_m: spacing,
        min_canopy_m: calibration.profile.min_canopy_m || 1,
        max_canopy_m: calibration.profile.max_canopy_m || 12,
        target_trees_per_ha:
          Number.isFinite(density) && density >= 20 && density <= 5000 ? density : 0,
        calibration: calibration,
        cost_cap_usd: 1
      }
    });
    if (!response.ok || !response.job) {
      setAnalyzeBusy(false);
      setMapStatus(
        (response.setup ? 'Ejecuta ' + response.setup + ' en Supabase. ' : '') +
          (response.error || 'No se pudo iniciar AirCI Professional'),
        'error'
      );
      return;
    }
    setProfessionalUi(response.job);
    pollProfessionalJob(response.job.id);
  }

  async function resumeProfessionalJobForFlight() {
    var flightId = getLastFlightId();
    if (!flightId || activeProfessionalJobId) return false;
    var response = await apiProfessional({ action: 'status', flight_id: flightId });
    if (!response.ok || !response.job) return false;
    setProfessionalUi(response.job);
    if (response.job.status === 'queued' || response.job.status === 'processing') {
      pollProfessionalJob(response.job.id);
    } else if (response.job.status === 'done' && response.job.result_id) {
      loadProfessionalViewport(response.job.result_id, response.job.stats || {});
    }
    return true;
  }

  function runCanopyDetection() {
    var model = getDetectModel();
    if (!calibrationReady || calibrationSamples.length !== 10) {
      setMapStatus('Primero selecciona, ajusta y confirma las 10 copas de calibración.', 'error');
      syncCalibrationUi();
      return;
    }
    if (model === 'cloud-pro') {
      persistDetectModelChoice();
      startProfessionalDetection();
      return;
    }
    if (!currentGeoraster) {
      setMapStatus('Primero sube un GeoTIFF', 'error');
      return;
    }
    if (!window.AirCICanopy) {
      setMapStatus('Falta airci-canopy.js', 'error');
      return;
    }
    var useAi = model !== 'exg';
    persistDetectModelChoice();
    var runId = ++detectRunId;
    setMapStatus(
      useAi
        ? 'IA ' + model.replace('gpt-5.6-', '') + ' · visión de plantas (RGB)…'
        : 'Detectando copas (local)…'
    );
    setAnalyzeBusy(true);
    setTimeout(async function () {
      try {
        if (runId !== detectRunId) return;
        var siteId = getSiteId();
        var prevBundle = getPreviousTreesForMatch(siteId);
        var savedProf = await loadDetectProfileForSite(siteId);
        if (runId !== detectRunId) return;
        // Las 10 copas del vuelo mandan: sus tamaños y espaciamiento guían tanto
        // el detector local como la visión IA, no son solamente un desbloqueo.
        var calib = calibrationDetectorContext();
        var calibSource = '10_copas';
        var visionSeeds = null;

        if (useAi) {
          var vision = await detectPlantsWithAi(model);
          if (runId !== detectRunId) return;
          visionSeeds = vision.seeds || [];
          calibSource = 'ai_vision';
          if (!visionSeeds.length) {
            setMapStatus(
              'Visión no marcó plantas en los recortes · reintentando con criterio local…',
              'error'
            );
          } else {
            setMapStatus(
              'Visión: ' +
                visionSeeds.length +
                ' plantas · ajustando copas…',
              'ok'
            );
          }
        } else if (savedProf && savedProf.params) {
          // El perfil previo conserva parámetros de color; las 10 copas actuales
          // sustituyen su tamaño y espaciamiento para este vuelo concreto.
          calib = Object.assign({}, savedProf.params, calib, {
            plant_context: Object.assign(
              {},
              savedProf.params.plant_context || {},
              calib.plant_context
            )
          });
          calibSource = '10_copas + ' + (savedProf.level === 'site' ? 'predio' : 'cultivo');
          setMapStatus(
            'Usando las 10 copas ajustadas + criterio guardado (' +
              (savedProf.level === 'site' ? 'predio' : 'cultivo') +
              ')' +
              (savedProf.crop_hint ? ' · ' + savedProf.crop_hint : '') +
              '…',
            'ok'
          );
        }

        var metaNow = collectMeta();
        var densHa = Number(metaNow.densidad_ha);
        var result = window.AirCICanopy.analyzeCanopies(currentGeoraster, {
          profile: 'ai',
          calibration: calib,
          targetTreesPerHa:
            Number.isFinite(densHa) && densHa >= 50 && densHa <= 2500 ? densHa : undefined,
          visionSeeds: visionSeeds && visionSeeds.length ? visionSeeds : undefined,
          visionOnly: !!(visionSeeds && visionSeeds.length)
        });
        if (runId !== detectRunId) return;
        result = mergeCalibrationAnchorsIntoResult(result);
        if (useAi || calib) {
          result.stats.aiModel = useAi ? model : calibSource;
          result.stats.aiCalibrated = true;
          result.stats.aiVision = !!useAi;
          result.stats.detectSource = calibSource;
          result.stats.cropHint =
            (calib && calib.crop_hint) || (savedProf && savedProf.crop_hint) || '';
        }
        applyFlightMatch(result, prevBundle);
        drawCanopies(result);
        // Liberar botón YA: persistir no debe dejar Analizar muerto
        setAnalyzeBusy(false);
        document.getElementById('aciMapSub').textContent =
          'Copas · ' +
          (useAi ? 'visión IA ' + model.replace('gpt-5.6-', '') : 'local') +
          (result.stats.targetTreesPerHa != null
            ? ' · dens. ' + Math.round(result.stats.targetTreesPerHa) + '/ha'
            : '') +
          (result.stats.expectedCanopyDiamM != null
            ? ' · Ø~' + result.stats.expectedCanopyDiamM.toFixed(1) + ' m'
            : '') +
          (result.stats.spacingM != null
            ? ' · esp. ' + result.stats.spacingM.toFixed(1) + ' m'
            : '') +
          (result.stats.meanConfidence != null
            ? ' · conf. ' + Math.round(result.stats.meanConfidence) + '%'
            : '') +
          (result.stats.cropHint ? ' · ' + result.stats.cropHint : '') +
          (result.stats.match && result.stats.match.hasHistory
            ? ' · match ' + result.stats.match.matched + '/' + result.stats.count
            : '');
        if (!result.stats.count) {
          setMapStatus(
            useAi
              ? 'Visión respondió pero 0 copas en mapa · prueba Local o vuelve a Analizar'
              : '0 copas detectadas · revisa el orto o densidad del predio',
            'error'
          );
        } else {
          setMapStatus(
            result.stats.count +
              ' plantas' +
              (result.stats.expectedTrees != null
                ? ' (ref ~' + result.stats.expectedTrees + ')'
                : '') +
              (useAi
                ? ' · visión ' + model.replace('gpt-5.6-', '')
                : calib
                  ? ' · criterio guardado'
                  : ' · local') +
              (result.stats.truncated ? ' · tope ' + result.stats.maxTrees : ''),
            'ok'
          );
        }
        setActiveTab('analisis');
        saveCurrentMetaToSiteStore();
        refreshProjectsUi();
        await persistCanopyResult(result);
      } catch (e) {
        console.error(e);
        setMapStatus('Error analizando: ' + (e.message || e), 'error');
      } finally {
        if (runId === detectRunId) setAnalyzeBusy(false);
      }
    }, 40);
  }

  function showApp() {
    if (gateEl) gateEl.hidden = true;
    if (appEl) appEl.hidden = false;
    loadMeta();
    updateOpenBanner();
    initMapOnce();
    restoreFlightHint();
    refreshProjectsUi();
    // Si ya hay TIFF en Storage, ir a Análisis y recuperarlo (no pedir re-subir).
    setActiveTab(hasCloudFlightHint() ? 'analisis' : 'proyectos');
    refreshAiUsageBar();
    refreshStorageUsage(false);
  }

  var storageUsageInFlight = false;
  var storageUsageLastFetch = 0;
  var storageUsageRpcMissing = false;
  var STORAGE_CACHE_KEY = 'airci_storage_usage_v1';
  var STORAGE_QUOTA_GB = 100;
  var STORAGE_AUTO_MS = 10 * 60 * 1000;
  var STORAGE_MIN_REFRESH_MS = 45000;

  function storageFmtSize(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
    return (n / 1073741824).toFixed(2) + ' GB';
  }

  function storagePillLine(bytes, quotaGb) {
    var used = Number(bytes) || 0;
    var q = Number(quotaGb) || STORAGE_QUOTA_GB;
    var usedStr =
      used >= 1073741824
        ? (used / 1073741824).toFixed(2) + ' GB'
        : used >= 1048576
          ? (used / 1048576).toFixed(0) + ' MB'
          : storageFmtSize(used);
    return usedStr + ' / ' + q + ' GB';
  }

  function readStorageCache() {
    try {
      var raw = localStorage.getItem(STORAGE_CACHE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.data || !o.fetchedAt) return null;
      return o;
    } catch (e) {
      return null;
    }
  }

  function writeStorageCache(data) {
    try {
      localStorage.setItem(
        STORAGE_CACHE_KEY,
        JSON.stringify({ data: data || {}, fetchedAt: Date.now() })
      );
    } catch (e) {}
  }

  function setStorageTip(btn, text) {
    if (!btn) return;
    var tip = String(text || '').trim();
    if (tip) btn.setAttribute('data-np-tip', tip);
    else btn.removeAttribute('data-np-tip');
    btn.removeAttribute('title');
  }

  function hideAciStorageFloatTip() {
    var tip = document.getElementById('aciStorageFloatTip');
    if (!tip) return;
    tip.hidden = true;
    tip.classList.remove('is-visible', 'is-above');
  }

  function ensureAciStorageFloatTip() {
    var tip = document.getElementById('aciStorageFloatTip');
    if (tip) return tip;
    tip = document.createElement('div');
    tip.id = 'aciStorageFloatTip';
    tip.className = 'aci-storage-float-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    document.body.appendChild(tip);
    return tip;
  }

  function placeAciStorageFloatTip(btn) {
    if (!btn) return;
    var text = String(btn.getAttribute('data-np-tip') || '').trim();
    if (!text) {
      hideAciStorageFloatTip();
      return;
    }
    btn.removeAttribute('title');
    var tip = ensureAciStorageFloatTip();
    tip.textContent = text;
    tip.hidden = false;
    tip.classList.add('is-visible');
    tip.classList.remove('is-above');
    tip.style.left = '0px';
    tip.style.top = '0px';
    var r = btn.getBoundingClientRect();
    var tw = tip.offsetWidth || 0;
    var th = tip.offsetHeight || 0;
    var gap = 8;
    var left = r.left + r.width / 2 - tw / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
    var top = r.bottom + gap;
    if (top + th > window.innerHeight - 8 && r.top - gap - th > 8) {
      top = r.top - gap - th;
      tip.classList.add('is-above');
    }
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
  }

  function renderStorageUsage(data, errMsg, meta) {
    var btn = document.getElementById('aciStorageBtn');
    var num = document.getElementById('aciStorageNum');
    var sub = document.getElementById('aciStorageSub');
    if (!btn || !num || !sub) return;
    meta = meta || {};
    if (errMsg || !data) {
      btn.setAttribute('data-state', storageUsageRpcMissing ? 'warn' : 'idle');
      num.textContent = '— / ' + STORAGE_QUOTA_GB + ' GB';
      sub.textContent = 'Supabase';
      var hint = errMsg || 'No se pudo leer el uso de archivos.';
      if (storageUsageRpcMissing) {
        hint += ' Ejecuta supabase-plan-pro-storage-usage.sql en Supabase.';
      }
      setStorageTip(btn, hint);
      return;
    }
    var total = Number(data.total_bytes) || 0;
    var quotaGb = Number(data.quota_gb) || STORAGE_QUOTA_GB;
    var quotaBytes = quotaGb * 1073741824;
    var freeBytes = Math.max(0, quotaBytes - total);
    var pct = quotaGb > 0 ? (total / quotaBytes) * 100 : 0;
    var airciBytes = 0;
    var otherBuckets = [];
    (data.buckets || []).forEach(function (b) {
      if (!b || !b.bucket_id) return;
      if (b.bucket_id === 'airci-orthos') {
        airciBytes = Number(b.bytes) || 0;
      } else {
        otherBuckets.push(b);
      }
    });
    num.textContent = storagePillLine(total, quotaGb);
    sub.textContent = 'AirCI ' + storageFmtSize(airciBytes);
    btn.setAttribute('data-state', pct >= 92 ? 'warn' : meta.fromCache ? 'cached' : 'idle');
    var lines = [
      'NutriPlant PRO · almacenamiento total en Supabase',
      'Usado: ' + storageFmtSize(total) + ' · Disponible: ~' + storageFmtSize(freeBytes),
      'Cuota: ' + quotaGb + ' GB',
      meta.fromCache
        ? 'Última lectura en caché · toca para actualizar'
        : 'Lectura en vivo · se refresca cada ~10 min',
      '',
      'Por bucket:',
      '• airci-orthos (AirCI): ' + storageFmtSize(airciBytes)
    ];
    otherBuckets.forEach(function (b) {
      lines.push('• ' + b.bucket_id + ': ' + storageFmtSize(b.bytes));
    });
    setStorageTip(btn, lines.join('\n'));
    btn.setAttribute(
      'aria-label',
      storagePillLine(total, quotaGb) + ' · AirCI ' + storageFmtSize(airciBytes)
    );
  }

  async function refreshStorageUsage(force) {
    var cached = readStorageCache();
    var now = Date.now();
    if (!force && cached && cached.data && now - cached.fetchedAt < STORAGE_AUTO_MS) {
      renderStorageUsage(cached.data, null, { fromCache: true });
      return;
    }
    if (force && storageUsageLastFetch && now - storageUsageLastFetch < STORAGE_MIN_REFRESH_MS) {
      if (cached && cached.data) renderStorageUsage(cached.data, null, { fromCache: true });
      return;
    }
    if (storageUsageInFlight) return;
    var client =
      typeof window.getSupabaseClient === 'function' ? window.getSupabaseClient() : null;
    if (!client) {
      renderStorageUsage(null, 'Supabase no disponible. Entra desde login admin.');
      return;
    }
    storageUsageInFlight = true;
    var btn = document.getElementById('aciStorageBtn');
    var num = document.getElementById('aciStorageNum');
    if (force && btn) btn.setAttribute('data-state', 'loading');
    if (force && num && (!cached || !cached.data)) num.textContent = '…';
    try {
      var res = await client.rpc('plan_pro_storage_usage');
      if (res.error) {
        if (/plan_pro_storage_usage|not exist|does not exist|42883/i.test(res.error.message || '')) {
          storageUsageRpcMissing = true;
        }
        if (cached && cached.data) {
          renderStorageUsage(cached.data, null, { fromCache: true });
        } else {
          renderStorageUsage(null, res.error.message || 'Error al leer almacenamiento.');
        }
        return;
      }
      storageUsageLastFetch = Date.now();
      writeStorageCache(res.data || {});
      renderStorageUsage(res.data || {}, null, { fromCache: false });
    } catch (e) {
      if (cached && cached.data) {
        renderStorageUsage(cached.data, null, { fromCache: true });
      } else {
        renderStorageUsage(null, (e && e.message) || String(e));
      }
    } finally {
      storageUsageInFlight = false;
    }
  }

  function setActiveTab(tab) {
    tab = tab || 'proyectos';
    document.querySelectorAll('.aci-tab').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-tab') === tab);
    });
    var proy = document.getElementById('aciTabProyectos');
    var anal = document.getElementById('aciTabAnalisis');
    if (proy) proy.hidden = tab !== 'proyectos';
    if (anal) anal.hidden = tab !== 'analisis';
    if (tab === 'analisis') {
      setTimeout(function () {
        if (map) {
          map.invalidateSize();
          if (lastBounds) map.fitBounds(lastBounds, { padding: MAP_FIT_PADDING });
        }
      }, 80);
      // Si no hay TIFF en memoria pero el análisis existe, recargar de la nube
      if (!currentGeoraster && !rasterLayer && !orthoLoadInFlight) {
        var sid = getSiteId();
        if (sid) {
          setMapStatus('Recuperando ortomosaico de este análisis…', 'ok');
          orthoLoadInFlight = true;
          loadOrthoAndCanopyForSite(sid)
            .catch(function (e) {
              console.error(e);
              showMapPane(false);
              setMapStatus(
                'No se pudo recuperar el GeoTIFF. Usa Subir GeoTIFF de nuevo.',
                'error'
              );
            })
            .then(function () {
              orthoLoadInFlight = false;
            });
        }
      }
    }
    if (tab === 'proyectos') refreshProjectsUi();
  }

  function readCatalog() {
    try {
      var raw = localStorage.getItem(CATALOG_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeCatalog(list) {
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(list || []));
    } catch (e) {}
  }

  function readMetaBySite() {
    try {
      var raw = localStorage.getItem(META_BY_SITE_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function writeMetaBySite(mapObj) {
    try {
      localStorage.setItem(META_BY_SITE_KEY, JSON.stringify(mapObj || {}));
    } catch (e) {}
  }

  function catalogTs(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    var parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function formatCatalogDate(value) {
    var ms = catalogTs(value);
    if (ms == null) return '—';
    try {
      return new Date(ms).toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '—';
    }
  }

  function upsertCatalogEntry(site) {
    if (!site || !site.id) return;
    var list = readCatalog();
    var now = Date.now();
    var createdIn = catalogTs(site.created_at);
    var updatedIn = catalogTs(site.updated_at);
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === site.id) {
        var next = Object.assign({}, list[i], site);
        next.created_at = createdIn || list[i].created_at || now;
        next.updated_at = updatedIn != null ? updatedIn : now;
        list[i] = next;
        found = true;
        break;
      }
    }
    if (!found) {
      list.unshift(
        Object.assign({}, site, {
          created_at: createdIn || now,
          updated_at: updatedIn != null ? updatedIn : now
        })
      );
    }
    writeCatalog(list);
  }

  function sortLabelKeys(keys, emptyLabel) {
    return (keys || []).slice().sort(function (a, b) {
      if (a === emptyLabel) return 1;
      if (b === emptyLabel) return -1;
      return String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });
    });
  }

  function purgeSitesLocal(siteIds) {
    var ids = (siteIds || []).filter(Boolean);
    if (!ids.length) return;
    var idSet = Object.create(null);
    ids.forEach(function (id) {
      idSet[id] = true;
    });

    writeCatalog(
      readCatalog().filter(function (s) {
        return !idSet[s.id];
      })
    );

    var metaMap = readMetaBySite();
    ids.forEach(function (id) {
      delete metaMap[id];
    });
    writeMetaBySite(metaMap);

    try {
      var rawF = localStorage.getItem(FLIGHT_BY_SITE_KEY);
      var byF = rawF ? JSON.parse(rawF) : {};
      if (byF && typeof byF === 'object') {
        ids.forEach(function (id) {
          delete byF[id];
        });
        localStorage.setItem(FLIGHT_BY_SITE_KEY, JSON.stringify(byF));
      }
    } catch (e) {}

    try {
      var rawC = localStorage.getItem(CANOPY_BY_SITE_KEY);
      var byC = rawC ? JSON.parse(rawC) : {};
      if (byC && typeof byC === 'object') {
        ids.forEach(function (id) {
          delete byC[id];
        });
        localStorage.setItem(CANOPY_BY_SITE_KEY, JSON.stringify(byC));
      }
    } catch (e2) {}

    var current = getSiteId();
    if (idSet[current]) {
      try {
        localStorage.removeItem(FLIGHT_KEY);
        localStorage.removeItem(META_KEY);
      } catch (e3) {}
      currentGeoraster = null;
      calibrationSamples = [];
      calibrationReady = false;
      calibrationActive = false;
      clearCalibrationLayers();
      syncCalibrationUi();
      clearCanopyLayers();
      if (rasterLayer && map) {
        try {
          map.removeLayer(rasterLayer);
        } catch (e4) {}
        rasterLayer = null;
      }
      lastBounds = null;
      showMapPane(false);
      setAnalyzeButtonVisible(false);
      updateMetrics({ filename: '—', cloud: '—', cloud_sub: '—' });
      var treesEl = document.getElementById('aciMetricTrees');
      var coverEl = document.getElementById('aciMetricCover');
      var meanEl = document.getElementById('aciMetricMean');
      if (treesEl) treesEl.textContent = '—';
      if (coverEl) coverEl.textContent = '—';
      if (meanEl) meanEl.textContent = '—';

      var remaining = readCatalog();
      if (remaining.length) {
        try {
          localStorage.setItem(SITE_ID_KEY, remaining[0].id);
        } catch (e5) {}
        loadMeta();
        updateOpenBanner();
      } else {
        // Sin proyectos: lista vacía. No inventar "Sin agrícola / Sin predio".
        try {
          localStorage.removeItem(SITE_ID_KEY);
          localStorage.removeItem(META_KEY);
          localStorage.removeItem(FLIGHT_KEY);
        } catch (e6) {}
        var blank = defaultMeta();
        document.querySelectorAll('[data-meta]').forEach(function (el) {
          var key = el.getAttribute('data-meta');
          if (!key) return;
          el.value = blank[key] || '';
        });
        updateOpenBanner();
      }
    }
  }

  async function deleteSiteWithConfirm(siteId, title) {
    if (!siteId) return;
    var label = title || siteId.slice(0, 8);
    var ok = window.confirm(
      '¿Borrar el análisis «' +
        label +
        '»?\n\nSe eliminará:\n• datos del predio\n• GeoTIFF en la nube\n• copas / semáforo guardados\n\nEsta acción no se puede deshacer.'
    );
    if (!ok) return;

    var hint = document.getElementById('aciProjectsHint');
    if (hint) {
      hint.textContent = 'Borrando análisis…';
      hint.classList.remove('is-ok');
    }

    var cloudOk = false;
    try {
      var r = await apiOrtho({ action: 'delete_site', site_id: siteId });
      cloudOk = !!(r && r.ok);
      if (!cloudOk && r && !r.missing) {
        var cont = window.confirm(
          'No se pudo borrar en la nube: ' +
            (r.error || 'error') +
            '\n\n¿Borrar solo de este navegador?'
        );
        if (!cont) {
          if (hint) hint.textContent = 'Borrado cancelado';
          return;
        }
      }
    } catch (e) {
      var cont2 = window.confirm(
        'Error de red al borrar en la nube.\n\n¿Borrar solo de este navegador?'
      );
      if (!cont2) return;
    }

    purgeSitesLocal([siteId]);
    await refreshProjectsUi();
    if (cloudOk) refreshStorageUsage(true);
    if (hint) {
      hint.textContent = cloudOk
        ? 'Análisis borrado (nube + local)'
        : 'Análisis borrado en este navegador';
      hint.classList.add('is-ok');
    }
  }

  async function deleteAgricolaWithConfirm(agName, count) {
    var label = agName || 'Sin agrícola';
    var n = Number(count) || 0;
    var ok = window.confirm(
      '¿Borrar el agrícola «' +
        label +
        '» y sus ' +
        n +
        ' análisis?\n\nSe eliminará todo lo de este agrícola:\n• análisis\n• GeoTIFF en la nube\n• copas / datos\n\nEsta acción no se puede deshacer.'
    );
    if (!ok) return;

    var hint = document.getElementById('aciProjectsHint');
    if (hint) {
      hint.textContent = 'Borrando agrícola…';
      hint.classList.remove('is-ok');
    }

    var localIds = readCatalog()
      .filter(function (s) {
        var a = (s.agricola || '').trim() || 'Sin agrícola';
        return a === label;
      })
      .map(function (s) {
        return s.id;
      });

    var cloudIds = [];
    var cloudOk = false;
    try {
      var r = await apiOrtho({ action: 'delete_agricola', agricola: label });
      cloudOk = !!(r && (r.ok || r.count === 0));
      if (r && Array.isArray(r.deleted)) cloudIds = r.deleted;
      if (!cloudOk && r && r.errors && r.errors.length) {
        var cont = window.confirm(
          'Algunos no se borraron en la nube.\n\n¿Borrar de todas formas en este navegador los análisis de «' +
            label +
            '»?'
        );
        if (!cont) {
          if (hint) hint.textContent = 'Borrado cancelado';
          return;
        }
      }
    } catch (e) {
      var cont2 = window.confirm(
        'Error de red al borrar en la nube.\n\n¿Borrar solo de este navegador el agrícola «' +
          label +
          '»?'
      );
      if (!cont2) return;
    }

    var allIds = localIds.slice();
    cloudIds.forEach(function (id) {
      if (allIds.indexOf(id) < 0) allIds.push(id);
    });
    purgeSitesLocal(allIds);
    setAgricolaCollapsed(label, false);
    await refreshProjectsUi();
    if (cloudOk) refreshStorageUsage(true);
    if (hint) {
      hint.textContent =
        'Agrícola «' +
        label +
        '» borrado' +
        (cloudOk ? ' (nube + local)' : ' (local)') +
        ' · ' +
        allIds.length +
        ' análisis';
      hint.classList.add('is-ok');
    }
  }

  function updateOpenBanner() {
    var meta = collectMeta();
    var titleEl = document.getElementById('aciOpenTitle');
    var pathEl = document.getElementById('aciOpenPath');
    var title = (meta.title || '').trim() || 'Análisis sin título';
    var agricola = (meta.agricola || '').trim();
    var predio = (meta.predio || '').trim();
    if (titleEl) titleEl.textContent = title;
    if (pathEl) {
      var parts = [];
      if (agricola) parts.push(agricola);
      if (predio) parts.push(predio);
      parts.push(title);
      var path = parts.join(' → ');
      var idShort = getSiteId().slice(0, 8);
      pathEl.textContent = path + (idShort ? ' · id ' + idShort : '');
    }
  }

  function buildProjectsTree(sites) {
    var tree = Object.create(null);
    (sites || []).forEach(function (s) {
      var ag = (s.agricola || '').trim() || 'Sin agrícola';
      var pr = (s.predio || '').trim() || 'Sin predio';
      if (!tree[ag]) tree[ag] = Object.create(null);
      if (!tree[ag][pr]) tree[ag][pr] = [];
      tree[ag][pr].push(s);
    });
    return tree;
  }

  function readTreeCollapse() {
    try {
      var raw = localStorage.getItem(TREE_COLLAPSE_KEY);
      var o = raw ? JSON.parse(raw) : null;
      if (!o || typeof o !== 'object') return { ag: {}, pr: {} };
      if (!o.ag || typeof o.ag !== 'object') o.ag = {};
      if (!o.pr || typeof o.pr !== 'object') o.pr = {};
      return o;
    } catch (e) {
      return { ag: {}, pr: {} };
    }
  }

  function writeTreeCollapse(state) {
    try {
      localStorage.setItem(TREE_COLLAPSE_KEY, JSON.stringify(state || { ag: {}, pr: {} }));
    } catch (e) {}
  }

  function predioCollapseKey(ag, pr) {
    return String(ag) + '\u0001' + String(pr);
  }

  function isAgricolaCollapsed(ag) {
    return !!readTreeCollapse().ag[ag];
  }

  function isPredioCollapsed(ag, pr) {
    return !!readTreeCollapse().pr[predioCollapseKey(ag, pr)];
  }

  function setAgricolaCollapsed(ag, collapsed) {
    var st = readTreeCollapse();
    if (collapsed) st.ag[ag] = true;
    else delete st.ag[ag];
    writeTreeCollapse(st);
  }

  function setPredioCollapsed(ag, pr, collapsed) {
    var st = readTreeCollapse();
    var k = predioCollapseKey(ag, pr);
    if (collapsed) st.pr[k] = true;
    else delete st.pr[k];
    writeTreeCollapse(st);
  }

  function renderProjectsTree(sites) {
    var root = document.getElementById('aciProjectsTree');
    var hint = document.getElementById('aciProjectsHint');
    if (!root) return;
    root.innerHTML = '';
    var currentId = getSiteId();
    if (!sites || !sites.length) {
      root.innerHTML =
        '<div class="aci-projects-empty">Aún no hay proyectos AirCI.<br>Pulsa <strong>＋ Nuevo análisis</strong> para crear el primero.</div>';
      if (hint) {
        hint.textContent = 'Solo AirCI · no ligado a NutriPlant PRO';
        hint.classList.add('is-ok');
      }
      return;
    }
    if (hint) {
      hint.textContent =
        sites.length + ' análisis · clic en agrícola/predio para minimizar · se guarda solo';
      hint.classList.add('is-ok');
    }
    var tree = buildProjectsTree(sites);
    sortLabelKeys(Object.keys(tree), 'Sin agrícola').forEach(function (ag) {
      var folder = document.createElement('div');
      var agCollapsed = isAgricolaCollapsed(ag);
      folder.className = 'aci-folder' + (agCollapsed ? ' is-collapsed' : '');
      folder.dataset.agricola = ag;
      var branches = tree[ag];
      var count = 0;
      Object.keys(branches).forEach(function (k) {
        count += branches[k].length;
      });
      var head = document.createElement('div');
      head.className = 'aci-folder__head';
      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'aci-folder__name';
      toggle.setAttribute('data-toggle-ag', ag);
      toggle.setAttribute('aria-expanded', agCollapsed ? 'false' : 'true');
      toggle.innerHTML =
        '<span class="aci-fold-chevron" aria-hidden="true"></span>' +
        '<span class="aci-fold-label">📁 ' +
        escapeHtml(ag) +
        '<small>' +
        count +
        ' análisis</small></span>';
      var delAg = document.createElement('button');
      delAg.type = 'button';
      delAg.className = 'aci-btn aci-btn--danger aci-btn--sm';
      delAg.setAttribute('data-delete-ag', ag);
      delAg.setAttribute('data-delete-ag-count', String(count));
      delAg.title = 'Borrar agrícola y todos sus análisis';
      delAg.textContent = 'Borrar';
      head.appendChild(toggle);
      head.appendChild(delAg);
      folder.appendChild(head);

      var body = document.createElement('div');
      body.className = 'aci-folder__body';
      sortLabelKeys(Object.keys(branches), 'Sin predio').forEach(function (pr) {
        var branch = document.createElement('div');
        var prCollapsed = isPredioCollapsed(ag, pr);
        branch.className = 'aci-branch' + (prCollapsed ? ' is-collapsed' : '');
        branch.dataset.predio = pr;
        var bHead = document.createElement('button');
        bHead.type = 'button';
        bHead.className = 'aci-branch__name';
        bHead.setAttribute('data-toggle-pr', pr);
        bHead.setAttribute('data-toggle-ag-parent', ag);
        bHead.setAttribute('aria-expanded', prCollapsed ? 'false' : 'true');
        bHead.innerHTML =
          '<span class="aci-fold-chevron aci-fold-chevron--sm" aria-hidden="true"></span>' +
          '<span>🌿 ' +
          escapeHtml(pr) +
          ' <em>(' +
          branches[pr].length +
          ')</em></span>';
        branch.appendChild(bHead);

        var bBody = document.createElement('div');
        bBody.className = 'aci-branch__body';
        branches[pr]
          .slice()
          .sort(function (a, b) {
            var ta = String((a && a.title) || '').trim() || 'Sin título';
            var tb = String((b && b.title) || '').trim() || 'Sin título';
            return ta.localeCompare(tb, 'es', { sensitivity: 'base' });
          })
          .forEach(function (s) {
            var row = document.createElement('div');
            row.className = 'aci-project-row' + (s.id === currentId ? ' is-current' : '');
            var title = (s.title || '').trim() || 'Sin título';
            var cult = (s.cultivo || '').trim();
            row.innerHTML =
              '<div class="aci-project-row__info"><strong>' +
              escapeHtml(title) +
              '</strong><span>' +
              (cult ? escapeHtml(cult) + ' · ' : '') +
              'id ' +
              String(s.id).slice(0, 8) +
              (s.id === currentId ? ' · abierto' : '') +
              '</span><em class="aci-project-row__dates">Creado: ' +
              escapeHtml(formatCatalogDate(s.created_at)) +
              ' · Editado: ' +
              escapeHtml(formatCatalogDate(s.updated_at || s.created_at)) +
              '</em></div>' +
              '<div class="aci-project-row__btns">' +
              '<button type="button" class="aci-btn aci-btn--enter aci-btn--sm" data-open-site="' +
              escapeHtml(s.id) +
              '">Abrir</button>' +
              '<button type="button" class="aci-btn aci-btn--danger aci-btn--sm" data-delete-site="' +
              escapeHtml(s.id) +
              '" data-delete-title="' +
              escapeHtml(title) +
              '">Borrar</button>' +
              '</div>';
            bBody.appendChild(row);
          });
        branch.appendChild(bBody);
        body.appendChild(branch);
      });
      folder.appendChild(body);
      root.appendChild(folder);
    });
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function refreshProjectsUi() {
    var hint = document.getElementById('aciProjectsHint');
    if (hint) {
      hint.textContent = 'Actualizando lista…';
      hint.classList.remove('is-ok');
    }
    // 1) local catalog
    var local = readCatalog();
    // 2) merge current open site only if already listed or has real data
    var curId = peekSiteId();
    if (curId) {
      var curMeta = collectMeta();
      var alreadyListed = local.some(function (s) {
        return s && s.id === curId;
      });
      if (alreadyListed || !isGhostProjectMeta(curMeta)) {
        upsertCatalogEntry(Object.assign({ id: curId }, curMeta));
      }
      local = readCatalog();
    }

    // 3) try cloud
    var cloudSites = null;
    try {
      var r = await apiOrtho({ action: 'list_sites' });
      if (r.ok && Array.isArray(r.sites)) {
        cloudSites = r.sites;
        cloudSites.forEach(function (s) {
          // No reinyectar fantasmas vacíos de la nube en la lista de proyectos
          if (
            isGhostProjectMeta({
              title: s.title,
              agricola: s.agricola,
              predio: s.predio,
              cultivo: s.cultivo
            })
          ) {
            return;
          }
          upsertCatalogEntry({
            id: s.id,
            title: s.title,
            agricola: s.agricola,
            predio: s.predio,
            cultivo: s.cultivo,
            variedad: s.variedad,
            edad: s.edad,
            nota: s.nota,
            created_at: s.created_at || null,
            updated_at: s.updated_at || s.created_at || null
          });
        });
        local = readCatalog();
      } else if (r.setup && hint) {
        hint.textContent = 'Lista local · para nube ejecuta ' + r.setup;
      }
    } catch (e) {}

    // Quitar fantasmas vacíos viejos; conservar solo el abierto si acabas de
    // pulsar ＋ Nuevo análisis (aún sin agrícola/predio).
    local = local.filter(function (s) {
      if (!isGhostProjectMeta(s)) return true;
      return !!(curId && s.id === curId);
    });
    writeCatalog(local);

    renderProjectsTree(local);
    if (hint && (!hint.textContent || hint.textContent.indexOf('Actualizando') === 0)) {
      hint.textContent =
        local.length +
        ' análisis' +
        (cloudSites ? ' (local + nube)' : ' (local)') +
        ' · solo AirCI';
      hint.classList.add('is-ok');
    }
  }

  function saveCurrentMetaToSiteStore() {
    var id = getSiteId();
    var meta = collectMeta();
    var mapObj = readMetaBySite();
    mapObj[id] = meta;
    writeMetaBySite(mapObj);
    upsertCatalogEntry(Object.assign({ id: id }, meta));
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (e) {}
    updateOpenBanner();
  }

  function openSite(siteId) {
    if (!siteId) return;
    saveCurrentMetaToSiteStore();
    try {
      localStorage.setItem(SITE_ID_KEY, siteId);
    } catch (e) {}
    var mapObj = readMetaBySite();
    var meta = mapObj[siteId] || defaultMeta();
    var cat = readCatalog().filter(function (s) {
      return s.id === siteId;
    })[0];
    if (cat) {
      Object.keys(defaultMeta()).forEach(function (k) {
        if (!meta[k] && cat[k]) meta[k] = cat[k];
      });
    }
    document.querySelectorAll('[data-meta]').forEach(function (el) {
      var key = el.getAttribute('data-meta');
      if (!key) return;
      el.value = meta[key] || '';
    });
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (e) {}

    currentGeoraster = null;
    clearCanopyLayers();
    if (rasterLayer && map) {
      try {
        map.removeLayer(rasterLayer);
      } catch (e) {}
      rasterLayer = null;
    }
    lastBounds = null;

    updateOpenBanner();
    setActiveTab('analisis');
    refreshProjectsUi();
    // setActiveTab dispara loadOrthoAndCanopyForSite si no hay mapa en memoria
  }

  async function loadOrthoAndCanopyForSite(siteId) {
    var orthoOk = await loadOrthoFromCloud(siteId);
    // Cursor-first: mostrar orto + restaurar cobertura/copas; nunca auto-Analizar ChatGPT.
    if (CURSOR_FIRST_UI) {
      var canopyOkCursor = await restoreCanopyForSite(siteId);
      if (orthoOk && canopyOkCursor) {
        setMapStatus('Ortomosaico + resultado restaurados desde la nube', 'ok');
        return;
      }
      if (orthoOk) {
        refreshNamedLayersButton();
        setMapStatus(
          'Ortomosaico listo desde la nube · Importar Cursor o Capas nube',
          'ok'
        );
        return;
      }
      if (canopyOkCursor) {
        setMapStatus(
          'Resultado restaurado. Si no ves el mapa, espera o revisa Storage.',
          'ok'
        );
        return;
      }
      showMapPane(false);
      setAnalyzeButtonVisible(false);
      setMapStatus('Este análisis aún no tiene GeoTIFF en la nube. Súbelo aquí.', 'ok');
      return;
    }
    if (getDetectModel() === 'cloud-pro') {
      var hasProfessional = await resumeProfessionalJobForFlight();
      if (!hasProfessional && orthoOk) {
        setMapStatus(
          'GeoTIFF listo · pulsa Analizar para procesar el predio completo',
          'ok'
        );
      }
      return;
    }
    var canopyOk = await restoreCanopyForSite(siteId);
    if (orthoOk && canopyOk) {
      setMapStatus('Ortomosaico + copas restaurados desde la nube', 'ok');
      enableLayers(['ortho', 'semaforo', 'numeros']);
      return;
    }
    if (orthoOk && !canopyOk) {
      setMapStatus('Ortomosaico restaurado. Analizando…', 'ok');
      runCanopyDetection();
      return;
    }
    if (!orthoOk && canopyOk) {
      setMapStatus(
        'Copas restauradas (sin TIFF en mapa). Sube de nuevo el GeoTIFF para ver el fondo.',
        'ok'
      );
      return;
    }
    showMapPane(false);
    setAnalyzeButtonVisible(false);
    setMapStatus('Este análisis aún no tiene GeoTIFF en la nube. Súbelo aquí.', 'ok');
  }

  async function loadOrthoFromCloud(siteId) {
    var path = null;
    var filename = 'ortho.tif';
    var flightId = null;
    var byteSize = null;

    // 1) API flights
    try {
      var list = await apiOrtho({ action: 'list_flights', site_id: siteId });
      if (list.ok && list.flights && list.flights.length) {
        var f = list.flights[0];
        path = f.storage_path;
        filename = f.filename || filename;
        flightId = f.id;
        byteSize = f.byte_size;
      }
    } catch (e) {}

    // 2) local map por site
    if (!path) {
      try {
        var raw = localStorage.getItem(FLIGHT_BY_SITE_KEY);
        var by = raw ? JSON.parse(raw) : {};
        var local = by && by[siteId];
        if (local && local.path) {
          path = local.path;
          filename = local.filename || filename;
          flightId = local.flight_id || null;
          byteSize = local.byte_size || null;
        }
      } catch (e2) {}
    }

    if (!path) return false;

    saveFlightLocal(
      { filename: filename, byte_size: byteSize },
      path,
      flightId
    );
    setAnalyzeButtonVisible(true);
    // Solo el modo Professional legacy evita bajar TIFF enorme al browser.
    // Cursor-first SIEMPRE muestra el orto (aunque pese ~90 MB).
    if (
      !CURSOR_FIRST_UI &&
      getDetectModel() === 'cloud-pro' &&
      Number(byteSize) > PREVIEW_WARN_BYTES
    ) {
      showMapPane(false);
      updateMetrics({
        filename: filename,
        byte_size: byteSize,
        cloud: 'En nube',
        cloud_sub: 'listo para worker'
      });
      setMapStatus(
        'GeoTIFF grande en nube · no se descarga al navegador; AirCI Professional lo procesa por tiles',
        'ok'
      );
      return true;
    }

    setMapStatus(
      Number(byteSize) > PREVIEW_WARN_BYTES
        ? 'Descargando GeoTIFF desde la nube (' + formatBytes(byteSize) + ')…'
        : 'Descargando GeoTIFF desde Storage…',
      'ok'
    );
    var signed = await apiOrtho({ action: 'signed_url', path: path, ttl_sec: 3600 });
    if (!signed.ok || !signed.url) {
      setMapStatus(signed.error || 'No hay URL firmada del TIFF', 'error');
      return false;
    }

    var res = await fetch(signed.url);
    if (!res.ok) {
      setMapStatus('Error descargando TIFF (' + res.status + ')', 'error');
      return false;
    }
    var buf = await res.arrayBuffer();
    await renderGeotiffFromArrayBuffer(buf, {
      filename: filename,
      byte_size: byteSize || buf.byteLength,
      cloud: 'En nube',
      cloud_sub: 'airci-orthos',
      skipAutoDetect: true
    });
    saveFlightLocal(
      { filename: filename, byte_size: byteSize || buf.byteLength },
      path,
      flightId
    );
    return true;
  }

  function createNewProject() {
    saveCurrentMetaToSiteStore();
    var id = uuid();
    try {
      localStorage.setItem(SITE_ID_KEY, id);
    } catch (e) {}
    var meta = defaultMeta();
    meta.title = 'Nuevo análisis';
    meta.agricola = '';
    meta.predio = '';
    document.querySelectorAll('[data-meta]').forEach(function (el) {
      var key = el.getAttribute('data-meta');
      if (!key) return;
      el.value = meta[key] || '';
    });
    saveCurrentMetaToSiteStore();
    currentGeoraster = null;
    clearCanopyLayers();
    if (rasterLayer && map) {
      try {
        map.removeLayer(rasterLayer);
      } catch (e) {}
      rasterLayer = null;
    }
    showMapPane(false);
    setAnalyzeButtonVisible(false);
    updateOpenBanner();
    setActiveTab('analisis');
    refreshProjectsUi();
    upsertSiteCloud().catch(function () {});
    setMapStatus('Nuevo análisis creado. Completa datos y sube el GeoTIFF.', 'ok');
  }

  function showGate(message) {
    if (gateEl) gateEl.hidden = false;
    if (appEl) appEl.hidden = true;
    if (message) showError(message);
    if (pinInput) {
      pinInput.value = '';
      setTimeout(function () {
        pinInput.focus();
      }, 60);
    }
  }

  function defaultMeta() {
    return {
      title: '',
      agricola: '',
      predio: '',
      cultivo: '',
      variedad: '',
      edad: '',
      densidad_ha: '',
      nota: ''
    };
  }

  function loadMeta() {
    var data = defaultMeta();
    try {
      var raw = localStorage.getItem(META_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.keys(data).forEach(function (k) {
            if (parsed[k] != null) data[k] = String(parsed[k]);
          });
        }
      }
    } catch (e) {}
    document.querySelectorAll('[data-meta]').forEach(function (el) {
      var key = el.getAttribute('data-meta');
      if (!key) return;
      el.value = data[key] || '';
    });
  }

  function collectMeta() {
    var data = defaultMeta();
    document.querySelectorAll('[data-meta]').forEach(function (el) {
      var key = el.getAttribute('data-meta');
      if (!key) return;
      data[key] = String(el.value || '').trim();
    });
    return data;
  }

  function persistMetaLocal() {
    try {
      saveCurrentMetaToSiteStore();
      if (saveHint) {
        saveHint.textContent = 'Guardado en este dispositivo';
        saveHint.classList.add('is-ok');
      }
    } catch (e) {
      if (saveHint) {
        saveHint.textContent = 'No se pudo guardar local';
        saveHint.classList.remove('is-ok');
      }
    }
  }

  function scheduleSave() {
    if (saveHint) {
      saveHint.textContent = 'Guardando…';
      saveHint.classList.remove('is-ok');
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      persistMetaLocal();
      scheduleCloudMeta();
    }, 350);
  }

  function scheduleCloudMeta() {
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(function () {
      upsertSiteCloud().catch(function () {});
    }, 900);
  }

  async function getAccessToken() {
    try {
      var client =
        typeof window.getSupabaseClient === 'function' ? window.getSupabaseClient() : null;
      if (!client) return null;
      var res = await client.auth.getSession();
      return (res && res.data && res.data.session && res.data.session.access_token) || null;
    } catch (e) {
      return null;
    }
  }

  async function apiOrtho(body) {
    var token = await getAccessToken();
    if (!token) {
      return { ok: false, error: 'Sin sesión Supabase. Entra de nuevo desde login.html con tu admin.' };
    }
    var res = await fetch(API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(body)
    });
    var data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: (data && data.error) || 'Error API ' + res.status,
        setup: data && data.setup
      };
    }
    return data;
  }

  async function upsertSiteCloud() {
    var meta = collectMeta();
    var payload = Object.assign({}, meta);
    // densida_ha es parámetro local de detección (aún no hay columna en airci_sites)
    delete payload.densidad_ha;
    var r = await apiOrtho(
      Object.assign({ action: 'upsert_site', site_id: getSiteId() }, payload)
    );
    if (r.ok && saveHint) {
      saveHint.textContent = 'Guardado local + nube';
      saveHint.classList.add('is-ok');
    } else if (r.setup && saveHint) {
      saveHint.textContent = 'Local OK · ejecuta ' + r.setup + ' en Supabase para nube';
      saveHint.classList.remove('is-ok');
    }
    return r;
  }

  function ensureGoogleMaps() {
    if (googleMapsPromise) return googleMapsPromise;
    googleMapsPromise = new Promise(function (resolve) {
      if (window.google && google.maps) {
        resolve(true);
        return;
      }
      if (!GOOGLE_MAPS_KEY) {
        resolve(false);
        return;
      }
      var existing = document.querySelector('script[data-aci-gmaps="1"]');
      if (existing) {
        var tries = 0;
        var t = setInterval(function () {
          tries++;
          if (window.google && google.maps) {
            clearInterval(t);
            resolve(true);
          } else if (tries > 80) {
            clearInterval(t);
            resolve(false);
          }
        }, 100);
        return;
      }
      var s = document.createElement('script');
      s.setAttribute('data-aci-gmaps', '1');
      s.async = true;
      s.src =
        'https://maps.googleapis.com/maps/api/js?key=' +
        encodeURIComponent(GOOGLE_MAPS_KEY) +
        '&language=es&region=MX';
      s.onload = function () {
        resolve(!!(window.google && google.maps));
      };
      s.onerror = function () {
        resolve(false);
      };
      document.head.appendChild(s);
    });
    return googleMapsPromise;
  }

  function canUseGoogleBasemap() {
    return !!(
      window.google &&
      google.maps &&
      L.gridLayer &&
      typeof L.gridLayer.googleMutant === 'function'
    );
  }

  function fallbackBasemapDefs() {
    return {
      osm: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        opts: { maxZoom: 22, attribution: '&copy; OpenStreetMap' }
      },
      sat: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        opts: {
          maxZoom: 22,
          attribution: 'Tiles &copy; Esri'
        }
      },
      relief: {
        url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        opts: {
          maxZoom: 17,
          attribution: '&copy; OpenTopoMap'
        }
      }
    };
  }

  function createBasemapLayer(mode) {
    if (canUseGoogleBasemap()) {
      var gType = mode === 'sat' ? 'hybrid' : mode === 'relief' ? 'terrain' : 'roadmap';
      return L.gridLayer.googleMutant({
        type: gType,
        maxZoom: 22
      });
    }
    var def = fallbackBasemapDefs()[mode];
    if (!def) return null;
    return L.tileLayer(def.url, def.opts);
  }

  function bringOverlaysFront() {
    // Fondo Google atrás; ortomosaico; radar sat; copas/predio al frente
    if (basemapLayer && map && map.hasLayer(basemapLayer) && basemapLayer.bringToBack) {
      basemapLayer.bringToBack();
    }
    if (rasterLayer && map && map.hasLayer(rasterLayer)) {
      if (rasterLayer.setOpacity) rasterLayer.setOpacity(1);
      if (rasterLayer.bringToFront) rasterLayer.bringToFront();
    }
    if (radarActiveKey && radarLayers[radarActiveKey] && map && map.hasLayer(radarLayers[radarActiveKey])) {
      if (radarLayers[radarActiveKey].bringToFront) radarLayers[radarActiveKey].bringToFront();
    }
    if (predioLayer && map && map.hasLayer(predioLayer) && predioLayer.bringToFront) {
      predioLayer.bringToFront();
    }
    if (predioVertexLayer && map && map.hasLayer(predioVertexLayer) && predioVertexLayer.bringToFront) {
      predioVertexLayer.bringToFront();
    }
    if (coverageLayer && map && map.hasLayer(coverageLayer) && coverageLayer.bringToFront) {
      coverageLayer.bringToFront();
    }
    if (
      coverageGapsLayer &&
      map &&
      map.hasLayer(coverageGapsLayer) &&
      coverageGapsLayer.bringToFront
    ) {
      coverageGapsLayer.bringToFront();
    }
    if (canopyOutlineLayer && map && map.hasLayer(canopyOutlineLayer) && canopyOutlineLayer.bringToFront) {
      canopyOutlineLayer.bringToFront();
    }
    if (canopyFillLayer && map && map.hasLayer(canopyFillLayer) && canopyFillLayer.bringToFront) {
      canopyFillLayer.bringToFront();
    }
    if (canopyLabelLayer && map && map.hasLayer(canopyLabelLayer) && canopyLabelLayer.bringToFront) {
      canopyLabelLayer.bringToFront();
    }
    if (professionalLayer && map && map.hasLayer(professionalLayer) && professionalLayer.bringToFront) {
      professionalLayer.bringToFront();
    }
    if (calibrationLayer && map && map.hasLayer(calibrationLayer) && calibrationLayer.bringToFront) {
      calibrationLayer.bringToFront();
    }
    if (calibrationVertexLayer && map && map.hasLayer(calibrationVertexLayer) && calibrationVertexLayer.bringToFront) {
      calibrationVertexLayer.bringToFront();
    }
    if (map.getPane('airciCalibrationVerts')) {
      map.getPane('airciCalibrationVerts').style.zIndex = '675';
      map.getPane('airciCalibrationVerts').style.pointerEvents = 'none';
    }
    if (professionalEditLayer && map && map.hasLayer(professionalEditLayer) && professionalEditLayer.bringToFront) {
      professionalEditLayer.bringToFront();
    }
  }

  function loadPredioForSite(siteId) {
    try {
      var raw = localStorage.getItem(PREDIO_BY_SITE_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      var entry = mapObj && siteId && mapObj[siteId] ? mapObj[siteId] : null;
      if (!entry || !Array.isArray(entry.ring) || entry.ring.length < 3) {
        predioRing = [];
        predioClosed = false;
        // Si no hay local, intenta nube
        restorePredioFromCloud(siteId);
        return;
      }
      predioRing = entry.ring.map(function (p) {
        return [Number(p[0]), Number(p[1])];
      });
      predioClosed = !!entry.closed;
      // Predio viejo solo en el navegador → súbelo a la nube para ChatGPT
      if (predioClosed && predioRing.length >= 3) {
        persistPredioToCloud();
      }
    } catch (e) {
      predioRing = [];
      predioClosed = false;
    }
  }

  async function restorePredioFromCloud(siteId) {
    if (!siteId) return;
    try {
      var r = await apiOrtho({ action: 'load_predio', site_id: siteId });
      if (!r || !r.ok || !r.geojson) return;
      var geo = r.geojson;
      var geom =
        geo.type === 'Feature'
          ? geo.geometry
          : geo.type === 'FeatureCollection' && geo.features && geo.features[0]
            ? geo.features[0].geometry
            : geo;
      if (!geom || geom.type !== 'Polygon' || !geom.coordinates || !geom.coordinates[0]) return;
      var ring = geom.coordinates[0].map(function (c) {
        return [Number(c[1]), Number(c[0])];
      });
      if (ring.length < 3) return;
      predioRing = ring;
      predioClosed = true;
      try {
        var raw = localStorage.getItem(PREDIO_BY_SITE_KEY);
        var mapObj = raw ? JSON.parse(raw) : {};
        if (!mapObj || typeof mapObj !== 'object') mapObj = {};
        mapObj[siteId] = { ring: predioRing, closed: true, updated_at: Date.now() };
        localStorage.setItem(PREDIO_BY_SITE_KEY, JSON.stringify(mapObj));
      } catch (e2) {}
      renderPredio();
      syncPredioUi();
    } catch (e) {}
  }

  function savePredioLocal() {
    try {
      var siteId = getSiteId();
      var raw = localStorage.getItem(PREDIO_BY_SITE_KEY);
      var mapObj = raw ? JSON.parse(raw) : {};
      if (!mapObj || typeof mapObj !== 'object') mapObj = {};
      if (!predioRing.length) {
        delete mapObj[siteId];
      } else {
        mapObj[siteId] = {
          ring: predioRing,
          closed: !!predioClosed,
          updated_at: Date.now()
        };
      }
      localStorage.setItem(PREDIO_BY_SITE_KEY, JSON.stringify(mapObj));
    } catch (e) {}
    if (predioClosed && predioRing.length >= 3) {
      persistPredioToCloud();
    }
  }

  function predioRingToGeoJson(ring) {
    if (!ring || ring.length < 3) return null;
    var coords = ring.map(function (p) {
      return [Number(p[1]), Number(p[0])];
    });
    if (coords[0][0] !== coords[coords.length - 1][0] || coords[0][1] !== coords[coords.length - 1][1]) {
      coords = coords.concat([coords[0]]);
    }
    return {
      type: 'Feature',
      properties: { kind: 'predio' },
      geometry: { type: 'Polygon', coordinates: [coords] }
    };
  }

  async function persistPredioToCloud() {
    var siteId = getSiteId();
    var geo = predioRingToGeoJson(predioRing);
    if (!siteId || !geo || !predioClosed || predioRing.length < 3) return;
    try {
      var r = await apiOrtho({ action: 'save_predio', site_id: siteId, geojson: geo });
      if (r && r.ok) {
        setMapStatus('Predio también guardado en la nube (para ChatGPT)', 'ok');
      } else if (r && r.setup) {
        setMapStatus(
          'Predio solo en este equipo. Ejecuta ' + r.setup + ' en Supabase para subirlo.',
          'error'
        );
      } else if (r && r.error) {
        console.warn('AirCI predio nube:', r.error);
      }
    } catch (e) {
      console.warn('AirCI predio nube', e);
    }
  }

  async function refreshNamedLayersButton() {
    var btn = document.getElementById('aciNamedLayersBtn');
    if (!btn) return;
    var siteId = getSiteId();
    // Siempre visible con mapa/site (junto a Radar), aunque aún no haya capas.
    var show = !!(siteId && (currentGeoraster || rasterLayer || predioClosed));
    btn.hidden = !show;
    if (!show) return;
    btn.textContent = 'Capas nube';
    btn.title = 'Capas de ChatGPT / Cursor guardadas en la nube';
    btn._layers = [];
    try {
      var r = await apiOrtho({ action: 'list_layers', site_id: siteId });
      if (r && r.ok && r.layers && r.layers.length) {
        btn.textContent = 'Capas nube (' + r.layers.length + ')';
        btn._layers = r.layers;
      } else if (r && r.setup) {
        btn.title = 'Primero ejecuta ' + r.setup + ' en Supabase SQL Editor';
      } else if (r && r.ok) {
        btn.title = 'Aún no hay capas. ChatGPT las crea con airci_save_layer.';
      } else if (r && r.error) {
        btn.title = 'Error listando capas: ' + r.error;
      }
    } catch (e) {
      btn.title = 'No pude listar capas (recarga o revisa deploy).';
    }
  }

  function geometryJsonToLatLngRings(geometry) {
    var rings = [];
    if (!geometry || typeof geometry !== 'object') return rings;
    function pushPoly(coords) {
      if (!coords || !coords[0] || !coords[0].length) return;
      var ring = coords[0].map(function (c) {
        return [Number(c[1]), Number(c[0])];
      });
      if (ring.length >= 3) rings.push(ring);
    }
    if (geometry.type === 'FeatureCollection') {
      (geometry.features || []).forEach(function (f) {
        if (!f || !f.geometry) return;
        if (f.geometry.type === 'Polygon') pushPoly(f.geometry.coordinates);
        if (f.geometry.type === 'MultiPolygon') {
          (f.geometry.coordinates || []).forEach(pushPoly);
        }
      });
    } else if (geometry.type === 'Feature' && geometry.geometry) {
      return geometryJsonToLatLngRings(geometry.geometry);
    } else if (geometry.type === 'Polygon') {
      pushPoly(geometry.coordinates);
    } else if (geometry.type === 'MultiPolygon') {
      (geometry.coordinates || []).forEach(pushPoly);
    } else if (Array.isArray(geometry.polygons)) {
      geometry.polygons.forEach(function (p) {
        var ll = p.latlngs || p;
        if (ll && ll.length >= 3) rings.push(ll);
      });
    }
    return rings;
  }

  async function loadNamedLayerById(layerId) {
    if (!layerId) return;
    setMapStatus('Cargando capa de la nube…', 'ok');
    var r = await apiOrtho({ action: 'get_layer', layer_id: layerId });
    if (!r || !r.ok || !r.layer) {
      setMapStatus((r && r.error) || 'No pude cargar la capa', 'error');
      return;
    }
    var layer = r.layer;
    if (String(layer.coords_space || 'wgs84') === 'image') {
      setMapStatus(
        'Capa "' +
          layer.name +
          '" está en coords de imagen; aún no se dibuja sobre el mapa georreferenciado.',
        'error'
      );
      return;
    }
    var rings = geometryJsonToLatLngRings(layer.geometry_json);
    if (!rings.length) {
      setMapStatus('La capa no trae polígonos WGS84 dibujables', 'error');
      return;
    }
    drawCoverage({
      polygons: rings.map(function (latlngs) {
        return { latlngs: latlngs };
      }),
      coverPct: layer.cover_pct
    });
    enableLayers(['cobertura']);
    updateMetrics({
      coverPct: layer.cover_pct,
      barePct:
        layer.cover_pct != null ? Math.max(0, 100 - Number(layer.cover_pct)) : null,
      treeCount: layer.kind === 'crowns' ? rings.length : 0
    });
    setMapStatus(
      'Capa nube · ' +
        layer.name +
        (layer.cover_pct != null ? ' · ' + Number(layer.cover_pct).toFixed(1) + '%' : ''),
      'ok'
    );
  }

  function predioAreaHa(ring) {
    if (!ring || ring.length < 3) return null;
    // Shoelace en metros locales
    var lat0 = 0;
    var lng0 = 0;
    ring.forEach(function (p) {
      lat0 += p[0];
      lng0 += p[1];
    });
    lat0 /= ring.length;
    lng0 /= ring.length;
    var mLat = 111320.0;
    var mLng = 111320.0 * Math.cos((lat0 * Math.PI) / 180);
    var pts = ring.map(function (p) {
      return [(p[1] - lng0) * mLng, (p[0] - lat0) * mLat];
    });
    var area = 0;
    for (var i = 0; i < pts.length; i++) {
      var j = (i + 1) % pts.length;
      area += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
    }
    return Math.abs(area) / 2 / 10000;
  }

  /** Ray casting: ¿[lat,lng] dentro del predio dibujado? */
  function pointInPredioRing(lat, lng, ring) {
    ring = ring || predioRing;
    if (!ring || ring.length < 3) return true;
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][0];
      var xi = ring[i][1];
      var yj = ring[j][0];
      var xj = ring[j][1];
      var intersect =
        yi > lat !== yj > lat &&
        lng < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function coveragePolyCentroid(poly) {
    var ring = poly && (poly.latlngs || poly);
    if (!ring || ring.length < 3) return null;
    var lat = 0;
    var lng = 0;
    var n = 0;
    for (var i = 0; i < ring.length; i++) {
      if (!ring[i] || ring[i].length < 2) continue;
      lat += Number(ring[i][0]);
      lng += Number(ring[i][1]);
      n += 1;
    }
    if (!n) return null;
    return [lat / n, lng / n];
  }

  /**
   * Quita blobs fuera del predio naranja y recalcula % / m² / m³.
   * Así cortina / fuera de huerta no cuentan aunque el JSON viejo los traiga.
   */
  function filterCoverageToPredio(coverage) {
    if (!coverage || !coverage.polygons || !coverage.polygons.length) return coverage;
    if (!predioClosed || !predioRing || predioRing.length < 3) return coverage;
    var kept = [];
    var totalM2 = 0;
    coverage.polygons.forEach(function (p) {
      var c = coveragePolyCentroid(p);
      if (!c) return;
      if (!pointInPredioRing(c[0], c[1], predioRing)) return;
      kept.push(p);
      if (p.areaM2 != null && Number.isFinite(Number(p.areaM2))) {
        totalM2 += Number(p.areaM2);
      }
    });
    // Conservar gaps del JSON: son claros internos; no vaciarlos si el naranja
    // difiere un poco del predio con el que se calcularon.
    var gapsKept = coverage.gaps || [];
    if (kept.length === coverage.polygons.length) {
      return Object.assign({}, coverage, { gaps: gapsKept });
    }
    var ha = predioAreaHa(predioRing);
    var predioM2 = ha != null ? ha * 10000 : null;
    var height =
      coverage.meanCanopyHeightM != null ? Number(coverage.meanCanopyHeightM) : 4;
    var coverPct =
      predioM2 && predioM2 > 0 ? Math.min(100, (100 * totalM2) / predioM2) : coverage.coverPct;
    var barePct = coverPct != null ? Math.max(0, 100 - coverPct) : coverage.barePct;
    return Object.assign({}, coverage, {
      polygons: kept,
      gaps: gapsKept,
      gapsCount: gapsKept.length,
      gapsTotalM2: Math.round(
        gapsKept.reduce(function (acc, g) {
          return acc + (Number(g.areaM2) || 0);
        }, 0) * 10
      ) / 10,
      coverPct: coverPct != null ? Math.round(coverPct * 1000) / 1000 : coverage.coverPct,
      barePct: barePct != null ? Math.round(barePct * 1000) / 1000 : coverage.barePct,
      cultivationSurfaceM2: Math.round(totalM2 * 10) / 10,
      canopyVolumeM3: Math.round(totalM2 * height * 10) / 10,
      clippedToPredio: true,
      polygonsDropped: coverage.polygons.length - kept.length
    });
  }

  function syncPredioUi() {
    var status = document.getElementById('aciPredioStatus');
    var drawBtn = document.getElementById('aciPredioDrawBtn');
    var closeBtn = document.getElementById('aciPredioCloseBtn');
    var clearBtn = document.getElementById('aciPredioClearBtn');
    var exportBtn = document.getElementById('aciPredioExportBtn');
    var n = predioRing.length;
    var ha = predioClosed ? predioAreaHa(predioRing) : null;
    if (status) {
      status.hidden = false;
      status.classList.toggle('is-drawing', !!predioDrawing);
      status.classList.toggle('is-ready', !!predioClosed && n >= 3);
      if (predioDrawing) {
        status.textContent =
          'Marcando predio · ' +
          n +
          ' punto' +
          (n === 1 ? '' : 's') +
          (n >= 3 ? ' · pulsa Cerrar predio' : ' · clic en el mapa');
      } else if (predioClosed && n >= 3) {
        status.textContent =
          'Predio listo · ' +
          n +
          ' vértices' +
          (ha != null ? ' · ~' + ha.toFixed(2) + ' ha' : '') +
          ' · Descargar predio para Cursor';
      } else if (n > 0) {
        status.textContent = 'Predio incompleto · ' + n + ' puntos';
      } else {
        status.textContent = 'Predio: sin marcar (recomendado para el análisis)';
      }
    }
    if (drawBtn) {
      drawBtn.textContent = predioDrawing ? 'Cancelar marcado' : predioClosed ? 'Editar predio' : 'Marcar predio';
      drawBtn.classList.toggle('is-active', !!predioDrawing);
    }
    if (closeBtn) closeBtn.hidden = !(predioDrawing && n >= 3);
    if (clearBtn) clearBtn.hidden = n < 1;
    if (exportBtn) exportBtn.hidden = !(predioClosed && n >= 3);
    var radarBtn = document.getElementById('aciRadarBtn');
    if (radarBtn) {
      radarBtn.hidden = !(predioClosed && n >= 3);
      radarBtn.disabled = !!radarBusy || !(predioClosed && n >= 3);
      radarBtn.textContent = radarBusy ? 'Radar…' : 'Radar satélite';
    }
    var namedBtn = document.getElementById('aciNamedLayersBtn');
    if (namedBtn) {
      namedBtn.hidden = !(predioClosed && n >= 3) && !currentGeoraster && !rasterLayer;
      if (!namedBtn.hidden) refreshNamedLayersButton();
    }
  }

  function clearRadarOverlays() {
    Object.keys(radarLayers).forEach(function (key) {
      var layer = radarLayers[key];
      if (layer && map) {
        try {
          map.removeLayer(layer);
        } catch (e) {}
      }
      radarLayers[key] = null;
    });
    radarActiveKey = null;
    document.querySelectorAll('#aciLayerBar [data-sat]').forEach(function (btn) {
      btn.disabled = true;
      btn.classList.remove('is-active');
    });
    var metaEl = document.getElementById('aciRadarMeta');
    if (metaEl) {
      metaEl.hidden = true;
      metaEl.textContent = '';
      metaEl.classList.remove('is-busy', 'is-error');
    }
  }

  function setRadarMeta(text, kind) {
    var metaEl = document.getElementById('aciRadarMeta');
    if (!metaEl) return;
    metaEl.hidden = !text;
    metaEl.textContent = text || '';
    metaEl.classList.toggle('is-busy', kind === 'busy');
    metaEl.classList.toggle('is-error', kind === 'error');
  }

  function showRadarSatLayer(key) {
    if (!map || !radarLayers[key]) return;
    Object.keys(radarLayers).forEach(function (k) {
      var layer = radarLayers[k];
      if (!layer) return;
      if (k === key) {
        if (!map.hasLayer(layer)) layer.addTo(map);
        if (layer.setOpacity) layer.setOpacity(0.78);
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
    radarActiveKey = key;
    document.querySelectorAll('#aciLayerBar [data-sat]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-sat') === key);
    });
    bringOverlaysFront();
  }

  function applyRadarResult(payload) {
    if (!map || !payload || !payload.layers || !payload.bbox) {
      throw new Error('Respuesta Radar incompleta');
    }
    clearRadarOverlays();
    var b = payload.bbox;
    var bounds = L.latLngBounds(
      [Number(b.south), Number(b.west)],
      [Number(b.north), Number(b.east)]
    );
    ['ndvi', 'ndmi', 'ndre', 'rgb'].forEach(function (key) {
      var url = payload.layers[key];
      if (!url) return;
      radarLayers[key] = L.imageOverlay(url, bounds, {
        opacity: 0.78,
        interactive: false,
        zIndex: 450
      });
      var chip = document.querySelector('#aciLayerBar [data-sat="' + key + '"]');
      if (chip) chip.disabled = false;
    });
    radarMeta = payload.meta || null;
    var m = radarMeta || {};
    var bits = [];
    if (m.date_start || m.date_end) {
      bits.push('fecha ' + (m.date_start || '?') + (m.date_end && m.date_end !== m.date_start ? ' → ' + m.date_end : ''));
    }
    if (m.ndvi_mean != null) bits.push('NDVI medio ' + Number(m.ndvi_mean).toFixed(3));
    if (m.ndmi_mean != null) bits.push('NDMI ' + Number(m.ndmi_mean).toFixed(3));
    if (m.coverage && m.coverage.valid_pct != null) {
      bits.push('cobertura útil ' + Number(m.coverage.valid_pct).toFixed(0) + '%');
    }
    setRadarMeta(
      'Radar satélite listo' + (bits.length ? ' · ' + bits.join(' · ') : '') + ' · usa las capas NDVI/NDMI/NDRE/RGB sat',
      'ok'
    );
    showRadarSatLayer('ndvi');
  }

  async function pollAirciRadarJob(jobId, token) {
    var started = Date.now();
    var maxMs = 5 * 60 * 1000;
    while (Date.now() - started < maxMs) {
      await new Promise(function (r) {
        setTimeout(r, 3000);
      });
      var res = await fetch(API_RADAR, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify({ action: 'status', job_id: jobId })
      });
      var data = await res.json().catch(function () {
        return {};
      });
      if (data && data.status === 'done' && data.ok && data.layers) {
        return data;
      }
      if (data && (data.status === 'error' || (res.ok && data.ok === false && data.status === 'error'))) {
        throw new Error((data && (data.message || data.error)) || 'Radar falló en background');
      }
      if (!res.ok && res.status !== 200) {
        throw new Error((data && (data.message || data.error)) || 'Error Radar HTTP ' + res.status);
      }
      var msg = (data && data.message) || 'Generando capas satélite…';
      setRadarMeta(msg + ' · ' + Math.round((Date.now() - started) / 1000) + 's', 'busy');
      setMapStatus('Radar satélite · ' + msg, 'ok');
    }
    throw new Error('Radar tardó demasiado (>5 min). Revisa Netlify logs o reintenta.');
  }

  async function runAirciRadar() {
    if (radarBusy) return;
    if (!predioClosed || predioRing.length < 3) {
      setMapStatus('Cierra el predio antes de pedir el Radar satélite.', 'error');
      return;
    }
    var token = await getAccessToken();
    if (!token) {
      setMapStatus('Sin sesión Supabase. Entra de nuevo como admin.', 'error');
      return;
    }
    radarBusy = true;
    syncPredioUi();
    setRadarMeta(
      'Encolando Sentinel (igual que el Radar del dashboard)… 1–3 min.',
      'busy'
    );
    setMapStatus('Radar satélite · en cola…', 'ok');
    try {
      var res = await fetch(API_RADAR, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify({
          polygon: predioRing,
          max_dim: 768
        })
      });
      var data = await res.json().catch(function () {
        return {};
      });
      if (!res.ok || !data.ok) {
        throw new Error(
          (data && (data.message || data.error)) || 'Error Radar HTTP ' + res.status
        );
      }
      // Async (dashboard-style): poll until background finishes.
      if (data.async && data.job_id) {
        setRadarMeta('Radar en background · generando capas…', 'busy');
        data = await pollAirciRadarJob(String(data.job_id), token);
      }
      if (!data.bbox || !data.layers) {
        throw new Error('Respuesta Radar incompleta (sin capas/bbox)');
      }
      applyRadarResult(data);
      setMapStatus('Radar listo · capa NDVI sat activa (cambia con los chips).', 'ok');
    } catch (err) {
      setRadarMeta(
        'Radar falló: ' + ((err && err.message) || 'error'),
        'error'
      );
      setMapStatus('Radar satélite: ' + ((err && err.message) || 'error'), 'error');
    } finally {
      radarBusy = false;
      syncPredioUi();
    }
  }

  function clearPredioLayers() {
    if (predioLayer && map) {
      try {
        map.removeLayer(predioLayer);
      } catch (e) {}
    }
    if (predioVertexLayer && map) {
      try {
        map.removeLayer(predioVertexLayer);
      } catch (e2) {}
    }
    predioLayer = null;
    predioVertexLayer = null;
  }

  function renderPredio() {
    if (!map || typeof L === 'undefined') {
      syncPredioUi();
      return;
    }
    clearPredioLayers();
    if (!predioRing.length) {
      syncPredioUi();
      return;
    }
    if (!map.getPane('airciPredio')) {
      var pane = map.createPane('airciPredio');
      pane.style.zIndex = '620';
    }
    predioLayer = L.layerGroup({ pane: 'airciPredio' }).addTo(map);
    predioVertexLayer = L.layerGroup({ pane: 'airciPredio' }).addTo(map);
    if (predioRing.length >= 2) {
      var line = L.polyline(predioRing, {
        color: '#ea580c',
        weight: 3,
        dashArray: predioClosed ? null : '8 6',
        opacity: 0.95
      });
      predioLayer.addLayer(line);
    }
    if (predioClosed && predioRing.length >= 3) {
      var poly = L.polygon(predioRing, {
        color: '#c2410c',
        weight: 2.5,
        fillColor: '#fb923c',
        fillOpacity: 0.12
      });
      poly.bindTooltip('Contorno del predio');
      predioLayer.addLayer(poly);
    }
    predioRing.forEach(function (pt, idx) {
      var marker = L.marker(pt, {
        draggable: true,
        keyboard: false,
        zIndexOffset: 700,
        icon: L.divIcon({
          className: 'aci-predio-vertex',
          html: '<span class="aci-predio-vertex__dot"></span>',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        })
      });
      marker.on('drag', function (ev) {
        predioRing[idx] = [ev.latlng.lat, ev.latlng.lng];
      });
      marker.on('dragend', function () {
        savePredioLocal();
        renderPredio();
        setMapStatus('Vértice del predio actualizado.', 'ok');
      });
      marker.on('dblclick', function (ev) {
        if (ev && ev.originalEvent) L.DomEvent.stop(ev.originalEvent);
        if (predioRing.length <= 3 && predioClosed) return;
        if (predioRing.length <= 1) return;
        predioRing.splice(idx, 1);
        if (predioRing.length < 3) predioClosed = false;
        savePredioLocal();
        renderPredio();
        setMapStatus('Punto del predio eliminado.', 'ok');
      });
      predioVertexLayer.addLayer(marker);
    });
    syncPredioUi();
  }

  function startPredioDrawing() {
    if (predioDrawing) {
      predioDrawing = false;
      syncPredioUi();
      setMapStatus('Marcado de predio cancelado.', 'ok');
      return;
    }
    if (!map) {
      setMapStatus('Sube el GeoTIFF primero para ver el mapa.', 'error');
      return;
    }
    predioDrawing = true;
    if (!predioClosed) {
      // keep existing points if editing incomplete
    } else {
      // editing closed: keep ring, allow adding via... for simplicity reset to redraw
      // User asked to mark - if already closed, "Editar" keeps vertices draggable; drawing adds points at end
    }
    syncPredioUi();
    setMapStatus('Clic en el mapa para marcar el contorno del predio (orilla del lote).', 'ok');
  }

  function closePredioPolygon() {
    if (predioRing.length < 3) {
      setMapStatus('Necesitas al menos 3 puntos para cerrar el predio.', 'error');
      return;
    }
    predioClosed = true;
    predioDrawing = false;
    savePredioLocal();
    renderPredio();
    var ha = predioAreaHa(predioRing);
    setMapStatus(
      'Predio cerrado' + (ha != null ? ' · ~' + ha.toFixed(2) + ' ha' : '') + '. Ya puedes Descargar predio.',
      'ok'
    );
  }

  function clearPredioPolygon() {
    predioRing = [];
    predioClosed = false;
    predioDrawing = false;
    savePredioLocal();
    clearPredioLayers();
    clearRadarOverlays();
    syncPredioUi();
    setMapStatus('Predio borrado.', 'ok');
  }

  function exportPredioGeoJson() {
    if (!predioClosed || predioRing.length < 3) {
      setMapStatus('Cierra el predio antes de descargar.', 'error');
      return;
    }
    var coords = predioRing.map(function (p) {
      return [p[1], p[0]];
    });
    if (coords.length && (coords[0][0] !== coords[coords.length - 1][0] || coords[0][1] !== coords[coords.length - 1][1])) {
      coords.push(coords[0].slice());
    }
    var ha = predioAreaHa(predioRing);
    var payload = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            kind: 'airci_predio',
            site_id: getSiteId(),
            area_ha: ha != null ? Math.round(ha * 1000) / 1000 : null,
            vertex_count: predioRing.length,
            exported_at: new Date().toISOString()
          },
          geometry: { type: 'Polygon', coordinates: [coords] }
        }
      ]
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/geo+json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'airci-predio.geojson';
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 1500);
    setMapStatus('Descargado airci-predio.geojson · guárdalo en la carpeta del campo para Cursor.', 'ok');
  }

  function initMapOnce() {
    if (map || typeof L === 'undefined') return;
    var mapEl = document.getElementById('aciMap');
    if (!mapEl) return;
    map = L.map(mapEl, { zoomControl: true, attributionControl: true });
    if (!map.getPane('airciProfessional')) {
      var professionalPane = map.createPane('airciProfessional');
      professionalPane.style.zIndex = '650';
      // Solo las copas dibujadas capturan clic (clase leaflet-interactive).
      professionalPane.style.pointerEvents = 'none';
    }
    ensureAirciEditPane();
    if (map.getPane('airciCalibration')) {
      map.getPane('airciCalibration').style.pointerEvents = 'none';
    }
    if (map.getPane('airciEdit')) {
      map.getPane('airciEdit').style.pointerEvents = 'none';
    }
    map.setView([23.6, -102.5], 5);
    try {
      var saved = localStorage.getItem(BASEMAP_KEY);
      if (saved === 'osm' || saved === 'sat' || saved === 'relief' || saved === 'off') {
        activeBasemap = saved;
      }
    } catch (e) {}
    syncBasemapChips();
    // Cargar Google Maps (API NutriPlant) y aplicar fondo
    ensureGoogleMaps().then(function () {
      setBasemap(activeBasemap);
    });
    // Mientras carga, poner fallback inmediato
    if (activeBasemap !== 'off') setBasemap(activeBasemap);
    map.on('moveend', function () {
      if (!professionalResultId) return;
      // No recargar el viewport a mitad de edición: destruye handles / pierde el perímetro activo.
      if (professionalEditMode && professionalEditLayer) return;
      clearTimeout(professionalViewportTimer);
      professionalViewportTimer = setTimeout(function () {
        loadProfessionalViewport(professionalResultId, professionalStats || {});
      }, 280);
    });
    map.on('click', function (event) {
      if (predioDrawing) {
        predioRing.push([event.latlng.lat, event.latlng.lng]);
        predioClosed = false;
        savePredioLocal();
        renderPredio();
        setMapStatus(
          'Punto ' +
            predioRing.length +
            ' del predio' +
            (predioRing.length >= 3 ? ' · ya puedes Cerrar predio' : ''),
          'ok'
        );
        return;
      }
      if (calibrationActive) {
        if (calibrationAddPoint && calibrationSelectedIndex >= 0) {
          calibrationSamples[calibrationSelectedIndex].latlngs.push([event.latlng.lat, event.latlng.lng]);
          calibrationAddPoint = false;
          calibrationReady = false;
          renderCalibrationSamples();
          syncCalibrationUi();
          return;
        }
        addCalibrationSample(event.latlng);
        return;
      }
      if (professionalAddMode) {
        if (professionalResultId) addProfessionalTreeAt(event.latlng);
        else addBrowserTreeAt(event.latlng);
      }
    });
    loadPredioForSite(peekSiteId() || getSiteId());
    renderPredio();
  }

  function syncBasemapChips() {
    document.querySelectorAll('#aciBasemapBar [data-basemap]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-basemap') === activeBasemap);
    });
  }

  function setBasemap(mode) {
    mode = mode || 'sat';
    if (mode !== 'osm' && mode !== 'sat' && mode !== 'relief' && mode !== 'off') mode = 'sat';
    activeBasemap = mode;
    try {
      localStorage.setItem(BASEMAP_KEY, mode);
    } catch (e) {}
    syncBasemapChips();
    if (!map || typeof L === 'undefined') return;

    if (basemapLayer) {
      try {
        map.removeLayer(basemapLayer);
      } catch (e2) {}
      basemapLayer = null;
    }

    var mapEl = document.getElementById('aciMap');
    if (mode === 'off') {
      if (mapEl) mapEl.classList.add('aci-map--no-basemap');
      return;
    }
    if (mapEl) mapEl.classList.remove('aci-map--no-basemap');

    // Si aún no está Google, intentar cargarlo y reaplicar
    if (!canUseGoogleBasemap()) {
      var layer = createBasemapLayer(mode);
      if (layer) {
        basemapLayer = layer;
        basemapLayer.addTo(map);
        if (basemapLayer.bringToBack) basemapLayer.bringToBack();
        bringOverlaysFront();
      }
      ensureGoogleMaps().then(function (ok) {
        if (ok && activeBasemap === mode && canUseGoogleBasemap()) {
          setBasemap(mode);
        }
      });
      return;
    }

    try {
      basemapLayer = createBasemapLayer(mode);
      if (!basemapLayer) return;
      basemapLayer.addTo(map);
      if (basemapLayer.bringToBack) basemapLayer.bringToBack();
      bringOverlaysFront();
    } catch (e3) {
      console.warn('AirCI basemap Google falló, usando tiles de respaldo', e3);
      var fb = fallbackBasemapDefs()[mode];
      if (fb) {
        basemapLayer = L.tileLayer(fb.url, fb.opts).addTo(map);
        if (basemapLayer.bringToBack) basemapLayer.bringToBack();
        bringOverlaysFront();
      }
    }
  }

  function showMapPane(show) {
    var ph = document.getElementById('aciMapPlaceholder');
    var mapEl = document.getElementById('aciMap');
    var wrap = document.getElementById('aciMapWrap');
    var fitBtn = document.getElementById('aciFitBounds');
    if (ph) {
      ph.hidden = !!show;
      ph.style.display = show ? 'none' : '';
    }
    if (mapEl) {
      mapEl.hidden = !show;
      mapEl.style.display = show ? 'block' : 'none';
    }
    if (wrap) wrap.classList.toggle('is-loaded', !!show);
    if (fitBtn) fitBtn.hidden = !show;
    if (show && map) {
      setTimeout(function () {
        map.invalidateSize();
        if (lastBounds) map.fitBounds(lastBounds, { padding: MAP_FIT_PADDING });
      }, 80);
    }
  }

  function clamp255(v) {
    if (v == null || Number.isNaN(v)) return 0;
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  function colorFnForGeoraster(georaster) {
    var maxes = georaster.maxs || [];
    var noData = georaster.noDataValue;
    var scale = function (v, i) {
      var mx = maxes[i] != null ? maxes[i] : 255;
      if (mx > 255) return clamp255((Number(v) / mx) * 255);
      return clamp255(v);
    };
    return function (values) {
      if (!values || values[0] == null || Number.isNaN(values[0])) return null;
      // Alpha / nodata de WebODM: fuera del predio → transparente (como Ortofoto ahí).
      if (values.length >= 4) {
        var a = Number(values[3]);
        if (!Number.isFinite(a) || a <= 0) return null;
      }
      if (noData != null && Number(values[0]) === Number(noData)) return null;
      var r0 = Number(values[0]);
      var g0 = values.length > 1 ? Number(values[1]) : r0;
      var b0 = values.length > 2 ? Number(values[2]) : r0;
      // Relleno negro del GeoTIFF (no es suelo del lote; el suelo real es marrón).
      if (
        values.length >= 3 &&
        r0 === 0 &&
        g0 === 0 &&
        b0 === 0
      ) {
        return null;
      }
      if (values.length >= 3) {
        return 'rgb(' + scale(values[0], 0) + ',' + scale(values[1], 1) + ',' + scale(values[2], 2) + ')';
      }
      var g = scale(values[0], 0);
      return 'rgb(' + g + ',' + g + ',' + g + ')';
    };
  }

  function estimateOrthoGsdM(georaster, bounds) {
    if (!georaster) return null;
    var proj = georaster.projection != null ? String(georaster.projection) : '';
    var pw = Math.abs(Number(georaster.pixelWidth));
    var ph = Math.abs(Number(georaster.pixelHeight));
    var projected =
      proj &&
      proj !== '4326' &&
      proj !== 'EPSG:4326' &&
      Number.isFinite(pw) &&
      pw > 0 &&
      pw <= 2;
    if (projected) {
      if (Number.isFinite(ph) && ph > 0) return (pw + ph) / 2;
      return pw;
    }
    // CRS geográfico o sin proyección usable: metros desde el bbox del mapa.
    if (!bounds || !bounds.isValid || !bounds.isValid()) return null;
    var w = Number(georaster.width);
    var h = Number(georaster.height);
    if (!(w > 0 && h > 0)) return null;
    var west = bounds.getWest();
    var east = bounds.getEast();
    var south = bounds.getSouth();
    var north = bounds.getNorth();
    var midLat = (south + north) / 2;
    var midLng = (west + east) / 2;
    var hv =
      window.AirCICanopy && typeof AirCICanopy.haversineM === 'function'
        ? AirCICanopy.haversineM
        : null;
    if (!hv) return null;
    var widthM = hv(midLat, west, midLat, east);
    var heightM = hv(south, midLng, north, midLng);
    var gsd = (widthM / w + heightM / h) / 2;
    if (!Number.isFinite(gsd) || gsd <= 0 || gsd > 2) return null;
    return gsd;
  }

  async function renderGeotiffFromArrayBuffer(arrayBuffer, meta) {
    meta = meta || {};
    if (typeof parseGeoraster !== 'function' || typeof GeoRasterLayer === 'undefined') {
      throw new Error('Faltan librerías georaster en el navegador.');
    }
    initMapOnce();
    setMapStatus('Leyendo GeoTIFF…');
    var georaster = await parseGeoraster(arrayBuffer);
    currentGeoraster = georaster;
    calibrationSamples = [];
    calibrationCandidates = null;
    calibrationSelectedIndex = -1;
    calibrationActive = false;
    calibrationReady = false;
    calibrationAddPoint = false;
    clearCalibrationLayers();
    clearCanopyLayers();
    if (rasterLayer && map) {
      try {
        map.removeLayer(rasterLayer);
      } catch (e) {}
      rasterLayer = null;
    }
    rasterLayer = new GeoRasterLayer({
      georaster: georaster,
      opacity: 1,
      resolution: 256,
      pixelValuesToColorFn: colorFnForGeoraster(georaster)
    });
    rasterLayer.addTo(map);
    if (basemapLayer && basemapLayer.bringToBack) basemapLayer.bringToBack();
    if (rasterLayer.bringToFront) rasterLayer.bringToFront();
    bringOverlaysFront();
    lastBounds = rasterLayer.getBounds();
    showMapPane(true);
    map.fitBounds(lastBounds, { padding: MAP_FIT_PADDING });

    setAnalyzeButtonVisible(true);
    syncCalibrationUi();
    loadPredioForSite(getSiteId());
    renderPredio();

    var info = {
      filename: meta.filename,
      byte_size: meta.byte_size,
      width_px: georaster.width,
      height_px: georaster.height,
      bands: georaster.numberOfRasters || (georaster.rasters && georaster.rasters.length) || null,
      crs: georaster.projection != null ? String(georaster.projection) : null,
      gsd_m: null,
      cloud: meta.cloud || 'Vista local',
      cloud_sub: meta.cloud_sub || 'pendiente de nube'
    };
    try {
      if (lastBounds && lastBounds.isValid && lastBounds.isValid()) {
        info.bbox_json = [
          lastBounds.getWest(),
          lastBounds.getSouth(),
          lastBounds.getEast(),
          lastBounds.getNorth()
        ];
      }
    } catch (e) {}
    // GSD en metros: UTM/proyectado usa pixelWidth; 4326 usa bounds→haversine.
    info.gsd_m = estimateOrthoGsdM(georaster, lastBounds);

    updateMetrics(info);
    setMapStatus(
      info.filename +
        ' · ' +
        info.width_px +
        '×' +
        info.height_px +
        (info.bands ? ' · ' + info.bands + ' bandas' : ''),
      'ok'
    );
    document.getElementById('aciMapSub').textContent =
      'Ortomosaico cargado' + (info.crs ? ' · proyección ' + info.crs : '');

    setMapStatus(
      'Ortomosaico listo · selecciona, ajusta y confirma las 10 copas antes de analizar',
      'ok'
    );

    return info;
  }

  function saveFlightLocal(info, path, flightId) {
    var siteId = getSiteId();
    var entry = {
      site_id: siteId,
      flight_id: flightId || null,
      path: path || null,
      filename: info.filename,
      byte_size: info.byte_size,
      width_px: info.width_px,
      height_px: info.height_px,
      bands: info.bands,
      crs: info.crs,
      gsd_m: info.gsd_m,
      bbox_json: info.bbox_json || null,
      updated_at: Date.now()
    };
    try {
      localStorage.setItem(FLIGHT_KEY, JSON.stringify(entry));
    } catch (e) {}
    try {
      var raw = localStorage.getItem(FLIGHT_BY_SITE_KEY);
      var by = raw ? JSON.parse(raw) : {};
      if (!by || typeof by !== 'object') by = {};
      by[siteId] = entry;
      localStorage.setItem(FLIGHT_BY_SITE_KEY, JSON.stringify(by));
    } catch (e2) {}
  }

  function restoreFlightHint() {
    try {
      var raw = localStorage.getItem(FLIGHT_KEY);
      if (!raw) return;
      var f = JSON.parse(raw);
      if (!f || !f.filename) return;
      updateMetrics({
        filename: f.filename,
        byte_size: f.byte_size,
        cloud: f.path ? 'En nube' : 'Solo local',
        cloud_sub: f.path ? 'airci-orthos' : 'solo este equipo'
      });
      var sub = document.getElementById('aciMapSub');
      if (!sub) return;
      if (f.path) {
        sub.textContent =
          'En nube: ' + f.filename + ' — se abre solo al entrar a Análisis';
      } else {
        sub.textContent =
          'Último TIFF: ' + f.filename + ' — vuelve a subir para ver mapa';
      }
    } catch (e) {}
  }

  function hasCloudFlightHint() {
    try {
      var raw = localStorage.getItem(FLIGHT_KEY);
      if (!raw) return false;
      var f = JSON.parse(raw);
      return !!(f && f.path);
    } catch (e) {
      return false;
    }
  }

  async function uploadToCloud(file, info) {
    var meta = collectMeta();
    var siteId = getSiteId();
    var flightId = uuid();

    setMapStatus('Preparando subida a Supabase…');
    updateMetrics(
      Object.assign({}, info, { cloud: 'Subiendo…', cloud_sub: 'prepare' })
    );

    var prep = await apiOrtho({
      action: 'prepare',
      site_id: siteId,
      flight_id: flightId,
      filename: file.name,
      byte_size: file.size,
      title: meta.title,
      agricola: meta.agricola,
      predio: meta.predio,
      cultivo: meta.cultivo,
      variedad: meta.variedad,
      edad: meta.edad,
      nota: meta.nota
    });
    // densida_ha se guarda en meta local del predio; no se manda a airci_sites aún

    if (!prep.ok) {
      var msg = prep.error || 'No se pudo preparar la subida';
      if (prep.setup) msg += ' · Ejecuta ' + prep.setup + ' en Supabase SQL Editor';
      setMapStatus(msg, 'error');
      updateMetrics(Object.assign({}, info, { cloud: 'Sin nube', cloud_sub: 'SQL / sesión' }));
      saveFlightLocal(info, null, null);
      return { ok: false, error: msg };
    }

    setMapStatus(
      'Subiendo archivo de ' +
        formatBytes(file.size) +
        ' a Storage… 0% (el tamaño no cambia; espera el %)',
      'ok'
    );
    var put;
    try {
      put = await new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open('PUT', prep.upload_url);
        xhr.setRequestHeader('Content-Type', file.type || 'image/tiff');
        xhr.setRequestHeader('x-upsert', 'true');
        xhr.upload.onprogress = function (ev) {
          if (!ev.lengthComputable || !ev.total) return;
          var pct = Math.max(0, Math.min(99, Math.round((100 * ev.loaded) / ev.total)));
          setMapStatus(
            'Subiendo a Storage… ' +
              pct +
              '% de ' +
              formatBytes(file.size) +
              ' (' +
              formatBytes(ev.loaded) +
              ')',
            'ok'
          );
          updateMetrics(
            Object.assign({}, info, {
              cloud: 'Subiendo ' + pct + '%',
              cloud_sub: formatBytes(ev.loaded) + ' / ' + formatBytes(file.size)
            })
          );
        };
        xhr.onload = function () {
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            text: function () {
              return Promise.resolve(String(xhr.responseText || ''));
            }
          });
        };
        xhr.onerror = function () {
          reject(new Error('Red interrumpida al subir a Storage'));
        };
        xhr.ontimeout = function () {
          reject(new Error('Tiempo agotado al subir a Storage'));
        };
        // 10 min para ortos grandes
        xhr.timeout = 600000;
        xhr.send(file);
      });
    } catch (upErr) {
      var errNet =
        'Fallo al subir: ' + ((upErr && upErr.message) || 'error de red');
      setMapStatus(errNet, 'error');
      updateMetrics(Object.assign({}, info, { cloud: 'Error', cloud_sub: 'upload' }));
      return { ok: false, error: errNet };
    }
    if (!put.ok) {
      var t = await put.text().catch(function () {
        return '';
      });
      var errUp = 'Fallo al subir (' + put.status + ')' + (t ? ': ' + t.slice(0, 120) : '');
      setMapStatus(errUp, 'error');
      updateMetrics(Object.assign({}, info, { cloud: 'Error', cloud_sub: 'upload' }));
      return { ok: false, error: errUp };
    }

    setMapStatus('Registrando vuelo…');
    var fin = await apiOrtho({
      action: 'finalize',
      site_id: prep.site_id,
      flight_id: prep.flight_id,
      path: prep.path,
      filename: file.name,
      content_type: file.type || 'image/tiff',
      byte_size: file.size,
      width_px: info.width_px,
      height_px: info.height_px,
      bands: info.bands,
      crs: info.crs,
      gsd_m: info.gsd_m,
      bbox_json: info.bbox_json || null
    });

    if (!fin.ok) {
      setMapStatus(fin.error || 'Subido al Storage pero falló el registro', 'error');
      saveFlightLocal(info, prep.path, prep.flight_id);
      updateMetrics(Object.assign({}, info, { cloud: 'Archivo OK', cloud_sub: 'falta fila SQL?' }));
      return { ok: false, error: fin.error };
    }

    try {
      localStorage.setItem(SITE_ID_KEY, prep.site_id);
    } catch (e) {}
    saveFlightLocal(info, prep.path, prep.flight_id);
    updateMetrics(Object.assign({}, info, { cloud: 'En nube', cloud_sub: 'airci-orthos' }));
    setMapStatus(
      CURSOR_FIRST_UI
        ? 'GeoTIFF en el mapa y guardado en la nube · Importar Cursor cuando quieras'
        : getDetectModel() === 'cloud-pro'
          ? 'GeoTIFF guardado · pulsa Analizar para iniciar AirCI Professional'
          : 'GeoTIFF en el mapa y guardado en Supabase Storage',
      'ok'
    );
    refreshStorageUsage(true);
    return { ok: true, path: prep.path, flight_id: prep.flight_id };
  }

  async function handleTiffFile(file) {
    if (!file) return;
    var name = String(file.name || '').toLowerCase();
    if (!/\.tiff?$/.test(name) && file.type && file.type.indexOf('tif') === -1) {
      setMapStatus('Elige un archivo .tif o .tiff', 'error');
      return;
    }

    if (file.size > PREVIEW_WARN_BYTES && getDetectModel() === 'cloud-pro') {
      // Antes: solo subía a la nube y el mapa quedaba vacío → parecía “trabado” en 89 MB.
      // Ahora: intenta vista local primero; la subida a Storage sigue en paralelo/después.
      setMapStatus(
        'Archivo grande (' +
          formatBytes(file.size) +
          ') · cargando vista local; la nube puede tardar y el % sí avanza.',
        'ok'
      );
      try {
        var bufPro = await file.arrayBuffer();
        var infoPro = await renderGeotiffFromArrayBuffer(bufPro, {
          filename: file.name,
          byte_size: file.size,
          cloud: 'Vista local',
          cloud_sub: 'luego nube…'
        });
        setAnalyzeButtonVisible(true);
        var uploadedPro = await uploadToCloud(file, infoPro);
        if (uploadedPro && uploadedPro.ok) setAnalyzeButtonVisible(true);
      } catch (ePro) {
        console.error(ePro);
        // Fallback: solo nube (sin mapa local)
        currentGeoraster = null;
        clearCanopyLayers();
        if (rasterLayer && map) {
          try {
            map.removeLayer(rasterLayer);
          } catch (e0) {}
          rasterLayer = null;
        }
        lastBounds = null;
        showMapPane(false);
        var minimalInfo = {
          filename: file.name,
          byte_size: file.size,
          cloud: 'Vista en nube',
          cloud_sub: 'subiendo…'
        };
        updateMetrics(minimalInfo);
        setMapStatus(
          'Sin vista local (memoria). Subiendo a Storage… mira el % abajo.',
          'ok'
        );
        var uploaded = await uploadToCloud(file, minimalInfo);
        if (uploaded && uploaded.ok) {
          setAnalyzeButtonVisible(true);
        }
      }
      return;
    }

    if (file.size > PREVIEW_WARN_BYTES) {
      setMapStatus(
        'Archivo grande (' +
          formatBytes(file.size) +
          '). El visor local puede fallar por memoria; usa Profesional para procesarlo por tiles.',
        'error'
      );
    }

    try {
      var buf = await file.arrayBuffer();
      var info = await renderGeotiffFromArrayBuffer(buf, {
        filename: file.name,
        byte_size: file.size,
        cloud: 'Vista local',
        cloud_sub: 'subiendo…'
      });
      await uploadToCloud(file, info);
    } catch (e) {
      console.error(e);
      setMapStatus(
        'No se pudo leer el GeoTIFF: ' + (e && e.message ? e.message : String(e)),
        'error'
      );
    }
  }

  async function verifyAirciPin(pinApi, pin) {
    var primary = pinApi.SCOPE_AIRCI || 'airci';
    var r = await pinApi.verifyPin(primary, pin);
    if (r && r.ok) return { ok: true, scope: primary };

    // Solo si el servidor aún no conoce scope airci (deploy pendiente), prueba admin / plan_pro
    var err = String((r && r.error) || '');
    var needFallback =
      /scope|inválid|invalido|not_configured|no configurado|503|400/i.test(err) ||
      !(await pinApi.isRequired(primary));

    if (!needFallback) return r || { ok: false, error: 'PIN incorrecto.' };

    var alts = [pinApi.SCOPE_ADMIN || 'admin', pinApi.SCOPE_PLAN_PRO || 'plan_pro'];
    for (var i = 0; i < alts.length; i++) {
      var scope = alts[i];
      var rr = await pinApi.verifyPin(scope, pin);
      if (rr && rr.ok) return { ok: true, scope: scope };
      r = rr || r;
    }
    return r || { ok: false, error: 'PIN incorrecto.' };
  }

  async function ensureAccess() {
    if (!hasAdminSession()) {
      showGate('Entra primero desde el login como admin y elige AirCI.');
      if (pinForm) pinForm.style.display = 'none';
      return;
    }

    var pinApi = window.nutriplantAccessPin;
    if (!pinApi) {
      showApp();
      return;
    }

    var scope = pinApi.SCOPE_AIRCI || 'airci';
    var lock = pinApi.getClientLockout(scope);
    if (lock.locked) {
      showGate(
        'PIN bloqueado en este dispositivo. Espera ' +
          Math.ceil(lock.remainingMs / 60000) +
          ' min.'
      );
      return;
    }

    // Si ya tienes PIN válido de AirCI, admin o Plan PRO en esta sesión, entra
    var requiredAirci = await pinApi.isRequired(scope);
    var requiredAdmin = await pinApi.isRequired(pinApi.SCOPE_ADMIN || 'admin');
    var requiredPlan = await pinApi.isRequired(pinApi.SCOPE_PLAN_PRO || 'plan_pro');
    if (!requiredAirci && !requiredAdmin && !requiredPlan) {
      showApp();
      return;
    }

    if (
      (await pinApi.hasValidAccess(scope)) ||
      (await pinApi.hasValidAccess(pinApi.SCOPE_ADMIN || 'admin')) ||
      (await pinApi.hasValidAccess(pinApi.SCOPE_PLAN_PRO || 'plan_pro'))
    ) {
      showApp();
      return;
    }

    showGate('');
  }

  if (pinInput) {
    pinInput.addEventListener('input', function () {
      this.value = String(this.value || '').replace(/\D/g, '').slice(0, 4);
    });
  }

  if (pinForm) {
    pinForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var pinApi = window.nutriplantAccessPin;
      var pin = (pinInput && pinInput.value) || '';
      var btn = document.getElementById('aciPinSubmit');
      if (!hasAdminSession()) {
        showError('Sesión admin no válida. Vuelve al login y elige AirCI.');
        return;
      }
      if (!pinApi) {
        showApp();
        return;
      }
      if (btn) btn.disabled = true;
      showError('');
      var r = await verifyAirciPin(pinApi, pin);
      if (btn) btn.disabled = false;
      if (!r.ok) {
        showError(r.error || 'PIN incorrecto.');
        return;
      }
      showApp();
    });
  }

  document.querySelectorAll('[data-meta]').forEach(function (el) {
    el.addEventListener('input', function () {
      scheduleSave();
    });
    el.addEventListener('change', function () {
      scheduleSave();
    });
  });

  loadDetectModelChoice();
  setAnalyzeButtonVisible(false);
  syncCalibrationUi();
  var detectModelEl = document.getElementById('aciDetectModel');
  if (detectModelEl) {
    detectModelEl.addEventListener('change', function () {
      persistDetectModelChoice();
      syncCalibrationUi();
      if (getDetectModel() === 'cloud-pro') resumeProfessionalJobForFlight();
    });
  }

  var deltaFilterEl = document.getElementById('aciDeltaFilter');
  if (deltaFilterEl) {
    deltaFilterEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-delta]') : null;
      if (!btn || btn.disabled) return;
      setDeltaFilter(btn.getAttribute('data-delta'));
    });
  }

  document.querySelectorAll('[data-paint-delta]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setPaintByDelta(btn.getAttribute('data-paint-delta') === '1');
    });
  });

  document.querySelectorAll('[data-paint-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      var mode = btn.getAttribute('data-paint-mode');
      var pk = btn.getAttribute('data-pheno-key');
      setPaintMode(mode, pk || undefined);
    });
  });

  var phenoFilterEl = document.getElementById('aciPhenoFilter');
  if (phenoFilterEl) {
    phenoFilterEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-pheno]') : null;
      if (!btn || btn.disabled) return;
      setPhenoFilter(btn.getAttribute('data-pheno'));
    });
  }

  var tiffInput = document.getElementById('aciTiffInput');
  if (tiffInput) {
    tiffInput.addEventListener('change', function () {
      var f = tiffInput.files && tiffInput.files[0];
      handleTiffFile(f);
      tiffInput.value = '';
    });
  }

  function normalizeCursorImportTrees(trees) {
    return (Array.isArray(trees) ? trees : [])
      .map(function (t, i) {
        if (!t || typeof t !== 'object') return null;
        // Formato UI ya listo (run_local.py)
        if (Array.isArray(t.latlngs) && t.latlngs.length >= 3) {
          var sem = t.sem || professionalSem((t.sem && t.sem.key) || t.sem_key || 'verde');
          return {
            id: t.id != null ? t.id : i + 1,
            stableId: t.stableId || t.stable_id || t.id || i + 1,
            areaPx: Number(t.areaPx != null ? t.areaPx : t.area_px) || 0,
            areaM2: t.areaM2 != null ? t.areaM2 : t.area_m2,
            diameterM: t.diameterM != null ? t.diameterM : t.diameter_m,
            confidence: t.confidence,
            center: Array.isArray(t.center)
              ? t.center
              : [Number(t.center_lat), Number(t.center_lng)],
            latlngs: t.latlngs,
            sem: sem,
            z: t.z,
            isManual: !!t.isManual || !!t.is_manual,
            pctVsMean: t.pctVsMean != null ? t.pctVsMean : null,
            source: 'cursor_local'
          };
        }
        // Formato crudo del detector
        var ring = Array.isArray(t.polygon_json) ? t.polygon_json : [];
        if (ring.length < 3) return null;
        return {
          id: t.tree_index != null ? t.tree_index : i + 1,
          stableId: t.stable_id || t.tree_index || i + 1,
          areaPx: Number(t.area_px) || 0,
          areaM2: t.area_m2,
          diameterM: t.diameter_m,
          confidence: t.confidence,
          center: [Number(t.center_lat), Number(t.center_lng)],
          latlngs: ring,
          sem: professionalSem(t.sem_key || 'verde'),
          z: t.metrics_json && t.metrics_json.z,
          isManual: !!t.is_manual,
          pctVsMean: null,
          source: 'cursor_local'
        };
      })
      .filter(Boolean);
  }

  function drawCoverageGaps(coverage) {
    if (!map || typeof L === 'undefined') return;
    if (coverageGapsLayer && map) {
      try {
        map.removeLayer(coverageGapsLayer);
      } catch (eGap) {}
    }
    coverageGapsLayer = L.layerGroup();
    var gaps = (coverage && coverage.gaps) || [];
    var drawn = 0;
    gaps.forEach(function (g) {
      var ring = g && (g.latlngs || g);
      if (!ring || ring.length < 3) return;
      // Preferir center del JSON; si cae fuera del naranja, igual dibujar
      // (el hueco es interior al dosel; no lo apagues por un predio un poco distinto)
      var m2 = g.areaM2 != null ? Math.round(Number(g.areaM2)) : null;
      var poly = L.polygon(ring, {
        color: '#b45309',
        weight: 1.5,
        fillColor: '#f59e0b',
        fillOpacity: 0.38,
        interactive: true
      });
      if (m2 != null) {
        poly.bindTooltip(
          'Hueco · ' + m2.toLocaleString('es-MX') + ' m² sin dosel',
          { sticky: true, direction: 'top' }
        );
      }
      coverageGapsLayer.addLayer(poly);
      drawn += 1;
    });
    var gapBtn = document.querySelector('#aciLayerBar [data-layer="huecos"]');
    if (gapBtn) {
      var n =
        drawn ||
        gaps.length ||
        (coverage && coverage.gapsCount) ||
        0;
      gapBtn.disabled = !n;
      gapBtn.removeAttribute('aria-disabled');
      if (!n) gapBtn.setAttribute('aria-disabled', 'true');
      gapBtn.title = n
        ? n + ' claros locales sin dosel (faltantes en hilera). Clic para ver.'
        : 'Sin huecos locales en este JSON';
    }
    return drawn;
  }

  function drawCoverage(coverage) {
    if (!map || typeof L === 'undefined') return;
    if (coverageLayer && map) {
      try {
        map.removeLayer(coverageLayer);
      } catch (eCov) {}
    }
    coverageLayer = L.layerGroup();
    var clipped = filterCoverageToPredio(coverage);
    var polys = (clipped && clipped.polygons) || [];
    polys.forEach(function (p) {
      var ring = p && (p.latlngs || p);
      if (!ring || ring.length < 3) return;
      // Doble chequeo: no pintar centroide fuera del predio naranja
      var c = coveragePolyCentroid(p);
      if (
        c &&
        predioClosed &&
        predioRing.length >= 3 &&
        !pointInPredioRing(c[0], c[1], predioRing)
      ) {
        return;
      }
      coverageLayer.addLayer(
        L.polygon(ring, {
          color: '#166534',
          weight: 1,
          fillColor: '#22c55e',
          fillOpacity: 0.28,
          interactive: false
        })
      );
    });
    var covBtn = document.querySelector('#aciLayerBar [data-layer="cobertura"]');
    if (covBtn) {
      covBtn.disabled = false;
      covBtn.title = 'Franjas / dosel delineado → % cobertura y superficie de cultivo';
    }
    // Huecos van con la cobertura clipada (conserva gaps del JSON)
    drawCoverageGaps(clipped || coverage);
  }

  function applyCursorImportPayload(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('JSON vacío o inválido');
    }
    var coverage =
      payload.coverage && typeof payload.coverage === 'object' ? payload.coverage : null;
    if (coverage) {
      coverage = filterCoverageToPredio(coverage);
    }
    var trees = normalizeCursorImportTrees(
      payload.trees && payload.trees.length ? payload.trees : payload.trees_raw
    );
    if (!trees.length && !(coverage && coverage.polygons && coverage.polygons.length)) {
      throw new Error('El JSON no trae cobertura ni copas');
    }
    var stats = Object.assign({}, payload.stats || {});
    if (coverage) {
      if (coverage.coverPct != null) stats.coverPct = coverage.coverPct;
      if (coverage.barePct != null) stats.barePct = coverage.barePct;
      if (coverage.cultivationSurfaceM2 != null) {
        stats.cultivationSurfaceM2 = coverage.cultivationSurfaceM2;
        stats.canopyAreaM2 = coverage.cultivationSurfaceM2;
      }
      if (coverage.canopyVolumeM3 != null) stats.canopyVolumeM3 = coverage.canopyVolumeM3;
      if (coverage.meanCanopyHeightM != null) {
        stats.meanCanopyHeightM = coverage.meanCanopyHeightM;
      }
      if (predioClosed && predioRing.length >= 3) {
        var pha = predioAreaHa(predioRing);
        if (pha != null) {
          stats.predioAreaHa = pha;
          stats.hasScale = true;
          if (stats.coverPct != null) {
            stats.bareAreaM2 =
              (pha * 10000 * Math.max(0, 100 - Number(stats.coverPct))) / 100;
          }
        }
      }
    }
    stats.count = Number(stats.count != null ? stats.count : trees.length) || trees.length;
    stats.source = 'cursor_local';
    stats.hasScale = stats.gsdM != null || stats.hasScale;
    if (stats.gsdM != null && stats.gsdCm == null) stats.gsdCm = Number(stats.gsdM) * 100;
    if (stats.coverPct != null && stats.barePct == null) {
      stats.barePct = Math.max(0, 100 - Number(stats.coverPct));
    }
    if (
      stats.predioAreaHa != null &&
      stats.coverPct != null &&
      stats.canopyAreaM2 == null &&
      stats.cultivationSurfaceM2 == null
    ) {
      stats.canopyAreaM2 = (Number(stats.predioAreaHa) * 10000 * Number(stats.coverPct)) / 100;
      stats.cultivationSurfaceM2 = stats.canopyAreaM2;
    }
    if (stats.cultivationSurfaceM2 != null && stats.canopyAreaM2 == null) {
      stats.canopyAreaM2 = stats.cultivationSurfaceM2;
    }
    if (stats.predioAreaHa != null && stats.barePct != null && stats.bareAreaM2 == null) {
      stats.bareAreaM2 = (Number(stats.predioAreaHa) * 10000 * Number(stats.barePct)) / 100;
    }
    // Completar % vs media si faltó
    var meanArea = Number(stats.meanArea) || 0;
    if (meanArea > 0) {
      trees.forEach(function (t) {
        if (t.pctVsMean == null && t.areaPx != null) {
          t.pctVsMean = ((Number(t.areaPx) - meanArea) / meanArea) * 100;
        }
      });
    }
    var result = {
      trees: trees,
      stats: trees.length ? enrichStatsFromTrees(stats, trees) : stats,
      source: 'cursor_local',
      coverage: coverage
    };
    professionalResultId = null;
    professionalStats = result.stats;
    // Foco cobertura foliar: si hay polígonos de cobertura, el panel es de dosel
    // (aunque el JSON aún traiga copas de apoyo). Conteo / semáforo en stand-by.
    // Si hay capa de cobertura, el producto actual es foliar (copas en stand-by).
    var hasCoverageLayer =
      !!(coverage && coverage.polygons && coverage.polygons.length);
    var coverageFocus = hasCoverageLayer;

    // Dens. ref. del JSON → campo del predio (no pisar si ya hay valor)
    if (result.stats.targetTreesPerHa != null) {
      var densInput = document.getElementById('aciDensidadHa');
      if (densInput && !String(densInput.value || '').trim()) {
        densInput.value = String(Math.round(Number(result.stats.targetTreesPerHa)));
        scheduleSave();
      }
    }

    if (hasCoverageLayer && coverageFocus) {
      // Quitar copas del mapa (stand-by visual)
      if (canopyOutlineLayer && map) {
        try {
          map.removeLayer(canopyOutlineLayer);
        } catch (eClr1) {}
      }
      if (canopyFillLayer && map) {
        try {
          map.removeLayer(canopyFillLayer);
        } catch (eClr2) {}
      }
      if (canopyLabelLayer && map) {
        try {
          map.removeLayer(canopyLabelLayer);
        } catch (eClr3) {}
      }
      canopyOutlineLayer = null;
      canopyFillLayer = null;
      canopyLabelLayer = null;
      treeLayersById = {};
      // Guardamos copas en memoria por si se reactivan luego; UI no las muestra
      canopyResult = {
        trees: [],
        treesStandby: trees,
        stats: result.stats,
        coverage: coverage,
        source: 'cursor_local'
      };
      layerOn.copas = false;
      layerOn.semaforo = false;
      layerOn.numeros = false;
      setCoverageFocusMode(true);
      drawCoverage(coverage);
      enableLayers(
        coverage.gaps && coverage.gaps.length
          ? ['cobertura', 'huecos']
          : ['cobertura']
      );
      updateMetrics({
        treeCount: 0,
        coverPct: result.stats.coverPct,
        barePct: result.stats.barePct,
        canopyAreaM2: result.stats.canopyAreaM2,
        cultivationSurfaceM2: result.stats.cultivationSurfaceM2,
        canopyVolumeM3: result.stats.canopyVolumeM3,
        bareAreaM2: result.stats.bareAreaM2,
        orthoAreaHa: result.stats.predioAreaHa || result.stats.orthoAreaHa,
        hasScale: result.stats.hasScale || result.stats.predioAreaHa != null,
        gsdCm: result.stats.gsdCm,
        targetTreesPerHa: result.stats.targetTreesPerHa,
        treesPerHa: null
      });
      renderAnalysisSummary(canopyResult);
      applyLayerVisibility();
      // Persistencia: no reinyectar conteo en el status
      persistCanopyResult({
        trees: [],
        stats: result.stats,
        coverage: coverage
      });
    } else {
      setCoverageFocusMode(false);
      if (coverage && coverage.polygons && coverage.polygons.length) {
        drawCoverage(coverage);
        enableLayers(
          coverage.gaps && coverage.gaps.length
            ? ['cobertura', 'huecos']
            : ['cobertura']
        );
      }
      if (trees.length) {
        drawCanopies(result);
        enableLayers(['copas', 'semaforo', 'numeros']);
      }
      if (coverage && coverage.polygons && coverage.polygons.length) {
        updateMetrics({
          treeCount: result.stats.count,
          coverPct: result.stats.coverPct,
          barePct: result.stats.barePct,
          canopyAreaM2: result.stats.canopyAreaM2,
          cultivationSurfaceM2: result.stats.cultivationSurfaceM2,
          canopyVolumeM3: result.stats.canopyVolumeM3,
          bareAreaM2: result.stats.bareAreaM2,
          orthoAreaHa: result.stats.predioAreaHa || result.stats.orthoAreaHa,
          hasScale: result.stats.hasScale,
          gsdCm: result.stats.gsdCm,
          targetTreesPerHa: result.stats.targetTreesPerHa
        });
      }
      persistCanopyResult(result);
    }
    var name =
      (payload.ortho && payload.ortho.filename) ||
      (payload.ortho && payload.ortho.path && String(payload.ortho.path).split('/').pop()) ||
      'resultado Cursor';
    var coverBit =
      result.stats.coverPct != null
        ? Number(result.stats.coverPct).toFixed(1) + '% cobertura'
        : null;
    var surfBit =
      result.stats.cultivationSurfaceM2 != null
        ? Math.round(Number(result.stats.cultivationSurfaceM2)).toLocaleString('es-MX') + ' m²'
        : null;
    var volBit =
      result.stats.canopyVolumeM3 != null
        ? '~' +
          Math.round(Number(result.stats.canopyVolumeM3)).toLocaleString('es-MX') +
          ' m³'
        : null;
    var statusMsg;
    if (hasCoverageLayer && coverageFocus) {
      statusMsg =
        'Cobertura foliar · ' +
        (coverBit || '') +
        (surfBit ? ' · ' + surfBit : '') +
        (volBit ? ' · ' + volBit : '') +
        ' · ' +
        name;
    } else if (coverBit) {
      statusMsg =
        'Cursor · ' +
        coverBit +
        (surfBit ? ' · ' + surfBit : '') +
        (volBit ? ' · ' + volBit : '') +
        ' · ' +
        name;
    } else {
      statusMsg = 'Cursor · contornos importados · ' + name;
    }
    setMapStatus(statusMsg, 'ok');
    return result;
  }

  async function handleCursorResultFile(file) {
    if (!file) return;
    setMapStatus('Leyendo resultado Cursor…', 'ok');
    try {
      var text = await file.text();
      var payload = JSON.parse(text);
      applyCursorImportPayload(payload);
    } catch (err) {
      setMapStatus(
        'No pude importar el JSON: ' + ((err && err.message) || 'error'),
        'error'
      );
    }
  }

  var cursorResultInput = document.getElementById('aciCursorResultInput');
  if (cursorResultInput) {
    cursorResultInput.addEventListener('change', function () {
      var f = cursorResultInput.files && cursorResultInput.files[0];
      handleCursorResultFile(f);
      cursorResultInput.value = '';
    });
  }

  var fitBtn = document.getElementById('aciFitBounds');
  if (fitBtn) {
    fitBtn.addEventListener('click', function () {
      if (map && lastBounds) map.fitBounds(lastBounds, { padding: MAP_FIT_PADDING });
    });
  }

  var predioDrawBtn = document.getElementById('aciPredioDrawBtn');
  if (predioDrawBtn) {
    predioDrawBtn.addEventListener('click', function () {
      startPredioDrawing();
    });
  }
  var predioCloseBtn = document.getElementById('aciPredioCloseBtn');
  if (predioCloseBtn) {
    predioCloseBtn.addEventListener('click', function () {
      closePredioPolygon();
    });
  }
  var predioClearBtn = document.getElementById('aciPredioClearBtn');
  if (predioClearBtn) {
    predioClearBtn.addEventListener('click', function () {
      if (!predioRing.length) return;
      if (!window.confirm('¿Borrar el polígono del predio?')) return;
      clearPredioPolygon();
    });
  }
  var predioExportBtn = document.getElementById('aciPredioExportBtn');
  if (predioExportBtn) {
    predioExportBtn.addEventListener('click', function () {
      exportPredioGeoJson();
    });
  }
  var namedLayersBtn = document.getElementById('aciNamedLayersBtn');
  if (namedLayersBtn) {
    namedLayersBtn.addEventListener('click', async function () {
      await refreshNamedLayersButton();
      var layers = namedLayersBtn._layers || [];
      if (!layers.length) {
        setMapStatus(
          'No hay capas nombradas en la nube (o falta supabase-airci-layers.sql).',
          'ok'
        );
        return;
      }
      var lines = layers.map(function (l, i) {
        return (
          i +
          1 +
          ') ' +
          l.name +
          ' [' +
          l.kind +
          '/' +
          l.source +
          ']' +
          (l.cover_pct != null ? ' ' + Number(l.cover_pct).toFixed(1) + '%' : '')
        );
      });
      var pick = window.prompt(
        'Capas en la nube:\n' +
          lines.join('\n') +
          '\n\nNúmero = abrir\nb3 = borrar la 3\nbchatgpt = borrar todas ChatGPT\nbtodas = borrar todas'
      );
      if (!pick) return;
      var raw = String(pick).trim().toLowerCase();
      var delMatch = raw.match(/^b\s*(\d+)$/i) || raw.match(/^borrar\s+(\d+)$/i);
      if (delMatch) {
        var delIdx = parseInt(delMatch[1], 10) - 1;
        if (delIdx < 0 || delIdx >= layers.length) {
          setMapStatus('Número inválido', 'error');
          return;
        }
        var victim = layers[delIdx];
        if (
          !window.confirm(
            '¿Borrar de la nube la capa\n"' + victim.name + '" [' + victim.source + ']?'
          )
        ) {
          return;
        }
        var delOne = await apiOrtho({ action: 'delete_layer', layer_id: victim.id });
        if (!delOne || !delOne.ok) {
          setMapStatus((delOne && delOne.error) || 'No pude borrar la capa', 'error');
          return;
        }
        setMapStatus('Capa borrada · ' + victim.name, 'ok');
        await refreshNamedLayersButton();
        return;
      }
      if (raw === 'bchatgpt' || raw === 'borrar chatgpt' || raw === 'b chat') {
        if (
          !window.confirm(
            '¿Borrar TODAS las capas source=chatgpt de este análisis en la nube?'
          )
        ) {
          return;
        }
        var delChat = await apiOrtho({
          action: 'delete_layer',
          site_id: getSiteId(),
          source: 'chatgpt'
        });
        if (!delChat || !delChat.ok) {
          setMapStatus((delChat && delChat.error) || 'No pude borrar ChatGPT', 'error');
          return;
        }
        setMapStatus('Borradas ' + (delChat.count || 0) + ' capas ChatGPT', 'ok');
        await refreshNamedLayersButton();
        return;
      }
      if (raw === 'btodas' || raw === 'borrar todas' || raw === 'b*') {
        if (
          !window.confirm('¿Borrar TODAS las capas nombradas de este análisis en la nube?')
        ) {
          return;
        }
        var delAll = await apiOrtho({
          action: 'delete_layer',
          site_id: getSiteId(),
          source: 'all'
        });
        if (!delAll || !delAll.ok) {
          setMapStatus((delAll && delAll.error) || 'No pude borrar capas', 'error');
          return;
        }
        setMapStatus('Borradas ' + (delAll.count || 0) + ' capas', 'ok');
        await refreshNamedLayersButton();
        return;
      }
      var idx = parseInt(raw, 10) - 1;
      if (idx < 0 || idx >= layers.length) {
        setMapStatus('Número inválido (o usa b3 / bchatgpt)', 'error');
        return;
      }
      await loadNamedLayerById(layers[idx].id);
    });
  }
  var radarBtn = document.getElementById('aciRadarBtn');
  if (radarBtn) {
    radarBtn.addEventListener('click', function () {
      runAirciRadar();
    });
  }
  document.querySelectorAll('#aciLayerBar [data-sat]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      var key = btn.getAttribute('data-sat');
      if (!key || !radarLayers[key]) return;
      if (radarActiveKey === key) {
        // apagar
        if (map && map.hasLayer(radarLayers[key])) map.removeLayer(radarLayers[key]);
        radarActiveKey = null;
        btn.classList.remove('is-active');
        return;
      }
      showRadarSatLayer(key);
    });
  });
  syncPredioUi();

  var analyzeBtn = document.getElementById('aciAnalyzeBtn');
  if (analyzeBtn) {
    analyzeBtn.addEventListener('click', function () {
      runCanopyDetection();
    });
  }

  var storageBtn = document.getElementById('aciStorageBtn');
  if (storageBtn) {
    storageBtn.addEventListener('click', function (e) {
      e.preventDefault();
      hideAciStorageFloatTip();
      refreshStorageUsage(true);
    });
    storageBtn.addEventListener('pointerenter', function () {
      placeAciStorageFloatTip(storageBtn);
    });
    storageBtn.addEventListener('pointerleave', hideAciStorageFloatTip);
    storageBtn.addEventListener('focus', function () {
      placeAciStorageFloatTip(storageBtn);
    });
    storageBtn.addEventListener('blur', hideAciStorageFloatTip);
    window.addEventListener('scroll', hideAciStorageFloatTip, true);
    window.addEventListener('resize', hideAciStorageFloatTip);
  }

  var toolsWrap = document.getElementById('aciToolsMenu');
  var toolsBtn = document.getElementById('aciToolsBtn');
  var toolsPanel = document.getElementById('aciToolsPanel');
  function setToolsOpen(open) {
    if (!toolsBtn || !toolsPanel) return;
    toolsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toolsPanel.hidden = !open;
    if (toolsWrap) toolsWrap.classList.toggle('is-open', !!open);
  }
  if (toolsBtn && toolsPanel) {
    toolsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setToolsOpen(!!toolsPanel.hidden);
    });
    document.addEventListener('click', function (e) {
      if (!toolsWrap || toolsPanel.hidden) return;
      if (!toolsWrap.contains(e.target)) setToolsOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setToolsOpen(false);
    });
  }

  var calibrationStartBtn = document.getElementById('aciCalibrationStart');
  if (calibrationStartBtn) {
    calibrationStartBtn.addEventListener('click', function () {
      if (!currentGeoraster) {
        setMapStatus('Necesitas la vista previa del GeoTIFF para seleccionar las 10 copas.', 'error');
        return;
      }
      calibrationActive = true;
      calibrationReady = false;
      calibrationSelectedIndex = calibrationSamples.length ? calibrationSamples.length - 1 : -1;
      renderCalibrationSamples();
      syncCalibrationUi();
      setMapStatus('Haz clic en el centro del primer árbol: tú eliges las 10 copas de referencia.', 'ok');
    });
  }
  var calibrationAddPointBtn = document.getElementById('aciCalibrationAddPoint');
  if (calibrationAddPointBtn) {
    calibrationAddPointBtn.addEventListener('click', function () {
      if (!calibrationActive) {
        setMapStatus('Primero pulsa «Seleccionar 10 árboles» y marca una copa.', 'error');
        return;
      }
      if (calibrationSelectedIndex < 0 || !calibrationSamples.length) {
        setMapStatus('Primero haz clic en un árbol para crear/seleccionar su copa.', 'error');
        return;
      }
      calibrationAddPoint = !calibrationAddPoint;
      syncCalibrationUi();
      if (calibrationAddPoint) {
        setMapStatus(
          'Modo añadir punto · ahora haz CLIC en el borde de la copa ' +
            (calibrationSelectedIndex + 1) +
            ' (o doble clic sobre ella).',
          'ok'
        );
      } else {
        setMapStatus('Modo añadir punto cancelado.', 'ok');
      }
    });
  }
  var calibrationResetBtn = document.getElementById('aciCalibrationReset');
  if (calibrationResetBtn) calibrationResetBtn.addEventListener('click', resetCalibration);
  var calibrationConfirmBtn = document.getElementById('aciCalibrationConfirm');
  if (calibrationConfirmBtn) calibrationConfirmBtn.addEventListener('click', confirmCalibration);
  var resultEditToggle = document.getElementById('aciResultEditToggle');
  if (resultEditToggle) {
    resultEditToggle.addEventListener('click', function () {
      professionalEditMode = !professionalEditMode;
      professionalAddMode = false;
      if (!professionalEditMode) {
        professionalSelectedTree = null;
        browserSelectedTree = null;
        clearProfessionalEditLayer();
        if (professionalResultId) {
          loadProfessionalViewport(professionalResultId, professionalStats || {});
        }
      }
      syncProfessionalEditUi();
      setMapStatus(
        professionalEditMode
          ? 'Clic en una copa: arrastra puntos azules para el perímetro, doble clic para añadir, o ↕ para mover toda la copa.'
          : 'Edición manual terminada.',
        'ok'
      );
    });
  }
  var resultAddTree = document.getElementById('aciResultAddTree');
  if (resultAddTree) {
    resultAddTree.addEventListener('click', function () {
      if (!professionalResultId && !(canopyResult && Array.isArray(canopyResult.trees))) return;
      professionalAddMode = !professionalAddMode;
      professionalEditMode = false;
      clearProfessionalEditLayer();
      syncProfessionalEditUi();
      if (professionalAddMode) setMapStatus('Haz clic sobre el centro de la copa faltante para añadirla.', 'ok');
    });
  }
  var resultDeleteTree = document.getElementById('aciResultDeleteTree');
  if (resultDeleteTree) {
    resultDeleteTree.addEventListener('click', function () {
      if (professionalResultId) deleteSelectedProfessionalTree();
      else deleteSelectedBrowserTree();
    });
  }

  var layerBar = document.getElementById('aciLayerBar');
  if (layerBar) {
    layerBar.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-layer]') : null;
      if (!btn || btn.disabled) return;
      setLayerMode(btn.getAttribute('data-layer'));
    });
  }

  var basemapBar = document.getElementById('aciBasemapBar');
  if (basemapBar) {
    basemapBar.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-basemap]') : null;
      if (!btn) return;
      setBasemap(btn.getAttribute('data-basemap'));
    });
    syncBasemapChips();
  }

  var legendEl = document.getElementById('aciLegend');
  var tableFilterEl = document.getElementById('aciTableFilter');
  var semBreakEl = document.getElementById('aciSemBreakdown');
  function onSemFilterClick(e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-sem]') : null;
    if (!btn) return;
    if (btn.disabled || btn.getAttribute('data-empty') === '1') return;
    setSemFilter(btn.getAttribute('data-sem'));
  }
  if (legendEl) legendEl.addEventListener('click', onSemFilterClick);
  if (tableFilterEl) tableFilterEl.addEventListener('click', onSemFilterClick);
  if (semBreakEl) semBreakEl.addEventListener('click', onSemFilterClick);
  var semStatsBody = document.getElementById('aciSemStatsBody');
  if (semStatsBody) semStatsBody.addEventListener('click', onSemFilterClick);

  document.querySelectorAll('.aci-tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setActiveTab(btn.getAttribute('data-tab'));
    });
  });

  document.querySelectorAll('[data-tab-jump]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setActiveTab(btn.getAttribute('data-tab-jump'));
    });
  });

  var newBtn = document.getElementById('aciNewProjectBtn');
  if (newBtn) newBtn.addEventListener('click', createNewProject);

  var refreshBtn = document.getElementById('aciRefreshProjectsBtn');
  if (refreshBtn) refreshBtn.addEventListener('click', refreshProjectsUi);

  var proPrev = document.getElementById('aciProfessionalPrev');
  var proNext = document.getElementById('aciProfessionalNext');
  if (proPrev) {
    proPrev.addEventListener('click', function () {
      if (!professionalResultId) return;
      loadProfessionalTablePage(
        Math.max(0, professionalTableOffset - PROFESSIONAL_TABLE_PAGE)
      );
    });
  }
  if (proNext) {
    proNext.addEventListener('click', function () {
      if (!professionalResultId) return;
      if (professionalTableOffset + PROFESSIONAL_TABLE_PAGE >= professionalTableTotal) return;
      loadProfessionalTablePage(professionalTableOffset + PROFESSIONAL_TABLE_PAGE);
    });
  }

  var treeEl = document.getElementById('aciProjectsTree');
  if (treeEl) {
    treeEl.addEventListener('click', function (e) {
      var t =
        e.target && e.target.closest
          ? e.target.closest(
              '[data-toggle-ag],[data-toggle-pr],[data-open-site],[data-delete-site],[data-delete-ag]'
            )
          : null;
      if (!t) return;

      if (t.hasAttribute('data-delete-site')) {
        e.preventDefault();
        e.stopPropagation();
        deleteSiteWithConfirm(t.getAttribute('data-delete-site'), t.getAttribute('data-delete-title'));
        return;
      }

      if (t.hasAttribute('data-delete-ag')) {
        e.preventDefault();
        e.stopPropagation();
        deleteAgricolaWithConfirm(
          t.getAttribute('data-delete-ag'),
          t.getAttribute('data-delete-ag-count')
        );
        return;
      }

      if (t.hasAttribute('data-open-site')) {
        openSite(t.getAttribute('data-open-site'));
        return;
      }

      if (t.hasAttribute('data-toggle-ag') && !t.hasAttribute('data-toggle-pr')) {
        e.preventDefault();
        var ag = t.getAttribute('data-toggle-ag');
        var folder = t.closest('.aci-folder');
        var next = !(folder && folder.classList.contains('is-collapsed'));
        setAgricolaCollapsed(ag, next);
        if (folder) {
          folder.classList.toggle('is-collapsed', next);
          t.setAttribute('aria-expanded', next ? 'false' : 'true');
        }
        return;
      }

      if (t.hasAttribute('data-toggle-pr')) {
        e.preventDefault();
        var agP = t.getAttribute('data-toggle-ag-parent');
        var pr = t.getAttribute('data-toggle-pr');
        var branch = t.closest('.aci-branch');
        var nextPr = !(branch && branch.classList.contains('is-collapsed'));
        setPredioCollapsed(agP, pr, nextPr);
        if (branch) {
          branch.classList.toggle('is-collapsed', nextPr);
          t.setAttribute('aria-expanded', nextPr ? 'false' : 'true');
        }
      }
    });
  }

  ensureAccess();
})();
