/**
 * NutriPlant PRO - Renderizador compartido de reportes de análisis
 * Usado por: panel de admin y (opcional) panel de usuario para ver un reporte
 * Una sola fuente de verdad: tablas horizontales, mismas etiquetas que ve el usuario.
 */
(function (global) {
    function defaultEscape(s) {
        if (s == null) return '';
        var str = String(s);
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
    function formatNum(val, maxDecimals) {
        if (val === '—' || val === '' || val == null) return (val === '' || val == null) ? '—' : String(val);
        var n = parseFloat(String(val).replace(',', '.'));
        if (isNaN(n)) return String(val);
        maxDecimals = maxDecimals == null ? 2 : maxDecimals;
        return n.toFixed(maxDecimals);
    }

    function renderAnalysisReport(obj, options) {
        if (!obj || typeof obj !== 'object') return '';
        var escapeHtml = (options && typeof options.escapeHtml === 'function') ? options.escapeHtml : defaultEscape;
        var reportLanguage = options && (options.language === 'en' || options.language === 'es')
            ? options.language
            : (function () {
                try {
                    if (global.NpI18n && typeof global.NpI18n.getLanguage === 'function') {
                        return String(global.NpI18n.getLanguage() || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'es';
                    }
                    var p = global.NpPrefs && typeof global.NpPrefs.get === 'function' ? global.NpPrefs.get() : null;
                    return p && p.language === 'en' ? 'en' : 'es';
                } catch (e) { return 'es'; }
            })();
        var hasExplicitUnits = options &&
            (options.unitSystem === 'us_customary' || options.unitSystem === 'metric' ||
             options.unit_system === 'us_customary' || options.unit_system === 'metric');
        var reportUnitSystem = hasExplicitUnits
            ? ((options.unitSystem === 'us_customary' || options.unit_system === 'us_customary') ? 'us_customary' : 'metric')
            : (function () {
                try {
                    if (global.NpAnalysisUI && typeof global.NpAnalysisUI.isUS === 'function') {
                        return global.NpAnalysisUI.isUS() ? 'us_customary' : 'metric';
                    }
                    var p = global.NpPrefs && typeof global.NpPrefs.get === 'function' ? global.NpPrefs.get() : null;
                    return p && p.unit_system === 'us_customary' ? 'us_customary' : 'metric';
                } catch (e) { return 'metric'; }
            })();
        function tr(es, en) { return reportLanguage === 'en' ? en : es; }
        function isUSUnits() { return reportUnitSystem === 'us_customary'; }
        function num(raw) {
            var n = parseFloat(String(raw == null ? '' : raw).replace(',', '.'));
            return isNaN(n) ? NaN : n;
        }
        function depthDisplay(cm) {
            var n = num(cm);
            if (isNaN(n)) return '—';
            return isUSUnits() ? formatNum(n / 2.54, 2) + ' in' : formatNum(n, 2) + ' cm';
        }
        function doseDifferenceDisplay(kgHa) {
            var n = num(kgHa);
            if (isNaN(n)) return '—';
            return formatNum(isUSUnits() ? n * 0.8921791216 : n, 2);
        }
        function signedDoseCell(kgHa) {
            var n = num(kgHa);
            if (isNaN(n)) return '<td>—</td>';
            var shown = num(doseDifferenceDisplay(n));
            if (isNaN(shown)) return '<td>—</td>';
            var color = shown < 0 ? '#9f1239' : (shown > 0 ? '#166534' : '');
            var cls = shown < 0 ? 'soil-sign-deficit' : (shown > 0 ? 'soil-sign-excess' : '');
            var text = (shown > 0 ? '+' : '') + formatNum(shown, 2);
            var style = color ? ' style="color:' + color + ';font-weight:700;"' : '';
            return '<td class="' + cls + '"' + style + '>' + escapeHtml(text) + '</td>';
        }
        function bulkDensityDisplay(gcm3) {
            var n = num(gcm3);
            if (isNaN(n)) return '—';
            var metric = formatNum(n, 3) + ' g/cm³';
            return isUSUnits() ? metric + ' (' + formatNum(n * 62.4279606, 1) + ' lb/ft³)' : metric;
        }

        var skip = { title: 1, name: 1, meta: 1, date: 1, calculatedAt: 1, id: 1 };
        function flatten(o, prefix) {
            prefix = prefix || '';
            var rows = [];
            for (var k in o) {
                if (!Object.prototype.hasOwnProperty.call(o, k) || skip[k]) continue;
                var v = o[k];
                var key = prefix ? prefix + '.' + k : k;
                if (v !== null && typeof v === 'object' && !Array.isArray(v) && prefix.length < 20) {
                    rows = rows.concat(flatten(v, key));
                } else if (Array.isArray(v)) {
                    rows.push({ k: key, v: v.length ? JSON.stringify(v).slice(0, 80) + (JSON.stringify(v).length > 80 ? '…' : '') : '[]' });
                } else {
                    rows.push({ k: key, v: v === '' ? '—' : String(v) });
                }
            }
            return rows;
        }

        var paramLabels = { ca: 'Ca', mg: 'Mg', k: 'K', na: 'Na', al: 'Al', h: 'H', cic: 'CIC', pctca: '% Ca', pctmg: '% Mg', pctk: '% K', pctna: '% Na', pctal: '% Al', pcth: '% H', no3: 'NO₃', so4: 'SO₄', hco3: 'HCO₃', cl: 'Cl', po4: 'PO₄', co3: 'CO₃', fe: 'Fe', mn: 'Mn', zn: 'Zn', cu: 'Cu', b: 'B', mo: 'Mo', n_nh4: 'N-NH₄' };
        /** Etiquetas como en el panel del usuario (Solución Nutritiva, Extracto de Pasta, Análisis de Agua) */
        var FLUID_PARAM_LABELS = { ca: 'Ca²⁺', mg: 'Mg²⁺', na: 'Na⁺', k: 'K⁺', no3: 'N-NO₃⁻', no2: 'N-NO₂⁻', so4: 'S-SO₄²⁻', hco3: 'HCO₃⁻', cl: 'Cl⁻', po4: 'P-H₂PO₄⁻', co3: 'CO₃²⁻', fe: 'Fe', mn: 'Mn', zn: 'Zn', cu: 'Cu', b: 'B', mo: 'Mo', n_nh4: 'N-NH₄⁺' };
        var DEFAULT_REF = { ca: '140–220', mg: '40–70', k: '180–300', na: '—', so4: '60–110', hco3: '—', cl: '—', co3: '—', po4: '30–60', no3: '140–200', fe: '1.5–3.0', mn: '0.3–1.0', zn: '0.05–0.3', cu: '0.03–0.1', b: '0.2–0.5', mo: '0.01–0.05', n_nh4: '—' };
        function getRefDisplay(idealVal, param) {
            if (idealVal != null && idealVal !== '' && String(idealVal).trim() !== '') return String(idealVal).trim();
            return DEFAULT_REF[param] || '—';
        }
        function paramLabel(p) {
            return paramLabels[p] || (p.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }));
        }
        function fluidParamLabel(p) {
            return FLUID_PARAM_LABELS[p] || paramLabel(p);
        }
        function statusFromValRef(val, ref) {
            if (val === '—' || ref === '—' || val === '' || ref === '') return { text: '—', cls: '' };
            var v = parseFloat(String(val).replace(',', '.'));
            var r = parseFloat(String(ref).replace(',', '.'));
            if (isNaN(v) || isNaN(r) || r === 0) return { text: '—', cls: '' };
            var pct = ((v - r) / r) * 100;
            if (Math.abs(pct) <= 10) return { text: tr('Dentro', 'Within'), cls: 'badge-ok' };
            if (pct < 0) return { text: tr('Bajo', 'Low'), cls: 'badge-low' };
            return { text: tr('Alto', 'High'), cls: 'badge-high' };
        }

        var groupTitles = {
            general: tr('General', 'General'),
            cations: tr('Cationes intercambiables y CIC', 'Exchangeable cations and CEC'),
            anions: tr('Aniones', 'Anions'),
            micros: tr('Micronutrientes', 'Micronutrients'),
            ideal: tr('Parámetros de referencia', 'Reference parameters'),
            physical: tr('Propiedades físicas', 'Physical properties'),
            phSection: tr('pH y salinidad', 'pH and salinity'),
            fertility: tr('Fertilidad del suelo', 'Soil fertility'),
            ratios: tr('Relaciones entre cationes', 'Cation ratios')
        };
        function friendlyLabel(key) {
            var part = key.split('.').pop() || key;
            return part.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        }
        var RATIO_LABELS = { camg: 'Ca/Mg', mgk: 'Mg/K', camgk: '(Ca+Mg)/K', cak: 'Ca/K' };
        var AGUA_ACIDS = [
            { id: 'acido_nitrico_55', name: tr('Ácido Nítrico 55%', 'Nitric Acid 55%'), meqPerMl: 11.6, densityKgL: 1.37, purityPct: 55, formula: 'HNO₃' },
            { id: 'acido_sulfurico_98', name: tr('Ácido Sulfúrico 98%', 'Sulfuric Acid 98%'), meqPerMl: 36.7, densityKgL: 1.84, purityPct: 98, formula: 'H₂SO₄' },
            { id: 'acido_fosforico_75', name: tr('Ácido Fosfórico 75%', 'Phosphoric Acid 75%'), meqPerMl: 12.0, densityKgL: 1.57, purityPct: 75, formula: 'H₃PO₄' },
            { id: 'acido_fosforico_85', name: tr('Ácido Fosfórico 85%', 'Phosphoric Acid 85%'), meqPerMl: 14.6, densityKgL: 1.69, purityPct: 85, formula: 'H₃PO₄' },
            { id: 'acido_citrico_anhidro', name: tr('Ácido Cítrico Anhidro 99.5%', 'Citric Acid Anhydrous 99.5%'), meqPerMl: 25.9, densityKgL: 1.665, purityPct: 99.5, formula: 'C₆H₈O₇', solidPowder: true }
        ];
        var SOIL_PHYSICAL_LABELS = {
            texturalClass: tr('Clase textural', 'Textural class'),
            saturationPoint: tr('Punto saturación %', 'Saturation point %'),
            fieldCapacity: tr('Capacidad de campo %', 'Field capacity %'),
            wiltingPoint: tr('Punto marchitamiento %', 'Wilting point %'),
            hydraulicConductivity: tr('Cond. hidráulica cm/h', 'Hydr. conductivity cm/h'),
            bulkDensity: tr('Densidad aparente g/cm³', 'Bulk density g/cm³')
        };
        var SOIL_PH_LABELS = {
            ph: tr('pH (1:2 agua)', 'pH (1:2 water)'),
            phBuffer: tr('pH Buffer', 'Buffer pH'),
            totalCarbonates: tr('Carbonatos totales %', 'Total carbonates %'),
            salinity: tr('Salinidad CE dS/m', 'EC (dS/m)')
        };
        var SOIL_FERTILITY_LABELS = {
            pMethod: tr('Método P', 'P method'),
            microMethod: tr('Método Fe/Mn/Zn/Cu', 'Fe/Mn/Zn/Cu method'),
            bMethod: tr('Método B', 'B method'),
            mo: 'MO %', nNo3: 'N-NO₃ ppm',
            p: 'P', k: 'K', ca: 'Ca', mg: 'Mg', na: 'Na', s: 'S', fe: 'Fe',
            mn: 'Mn', b: 'B', zn: 'Zn', cu: 'Cu', moly: 'Mo', al: 'Al',
            depthCm: tr('Profundidad (cm)', 'Depth (cm)'),
            reachPct: tr('Superficie de suelo considerada (%)', 'Considered soil surface (%)')
        };
        /** Orden de columnas de fertilidad igual que en el panel del usuario: MO %, N-NO3, P, K, Ca, Mg, Na, S, Fe, Mn, B, Zn, Cu, Mo, Al */
        var FERTILITY_COLUMN_ORDER = ['mo', 'nNo3', 'p', 'k', 'ca', 'mg', 'na', 's', 'fe', 'mn', 'b', 'zn', 'cu', 'moly', 'al'];
        var SOIL_DEFAULT_REF = { texturalClass: '—', saturationPoint: '—', fieldCapacity: '—', wiltingPoint: '—', hydraulicConductivity: '—', bulkDensity: '—', ph: '6.0–7.5', phBuffer: '—', totalCarbonates: '—', salinity: '—', pMethod: '—', mo: '3', nNo3: '20', p: '40', k: '—', ca: '—', mg: '—', na: '0', s: '15', fe: '20', mn: '20', b: '1', zn: '3', cu: '1.5', al: '0', moly: '0.1' };
        function getSoilRefDisplay(idealVal, param, fertilityIdeal) {
            if (fertilityIdeal && fertilityIdeal[param] != null && fertilityIdeal[param] !== '' && String(fertilityIdeal[param]).trim() !== '') return String(fertilityIdeal[param]).trim();
            if (idealVal != null && idealVal !== '' && String(idealVal).trim() !== '') return String(idealVal).trim();
            return SOIL_DEFAULT_REF[param] || '—';
        }

        var rows = flatten(obj);
        if (!rows.length) return '<div class="admin-analysis-data-wrap"><p class="admin-analysis-empty" style="color:#64748b; font-size: 12px; margin: 0;">Sin datos adicionales.</p></div>';

        var byGroup = {};
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            var group = r.k.indexOf('.') >= 0 ? r.k.split('.')[0] : 'Otros';
            if (!byGroup[group]) byGroup[group] = [];
            byGroup[group].push(r);
        }

        var ideal = obj.ideal || {};
        var fertilityIdeal = (obj.fertility && obj.fertility.ideal && typeof obj.fertility.ideal === 'object') ? obj.fertility.ideal : {};
        var isSoilType = !!(byGroup['physical'] || byGroup['phSection'] || (byGroup['fertility'] && !byGroup['cations']));
        var hasAguaSignature = Object.prototype.hasOwnProperty.call(obj, 'm3Riego') || Object.prototype.hasOwnProperty.call(obj, 'acidId');
        var isAguaType = !!(hasAguaSignature && obj.anions && (obj.anions.hco3_meq != null || obj.anions.co3_meq != null));
        var isExtractoType = !isSoilType && !isAguaType && !!byGroup['ratios'];
        var isSolucionType = !isSoilType && !isAguaType && !isExtractoType;
        var isFoliarType = !isSoilType && !isAguaType && !!obj.macros && !!obj.micros && !obj.calidad && !obj.calcio;
        var isFrutaType = !isSoilType && !isAguaType && !!obj.macros && !!obj.micros && !!obj.calidad && !!obj.calcio;
        var FOLIAR_OPTIMAL_MACRO = (typeof window !== 'undefined' && window.NpFoliarRatios && window.NpFoliarRatios.DEFAULT_MACRO)
            ? window.NpFoliarRatios.DEFAULT_MACRO
            : { N: 3, P: 0.275, K: 2.5, Ca: 1.25, Mg: 0.4, S: 0.325 };
        var FOLIAR_OPTIMAL_MICRO = (typeof window !== 'undefined' && window.NpFoliarRatios && window.NpFoliarRatios.DEFAULT_MICRO)
            ? window.NpFoliarRatios.DEFAULT_MICRO
            : { Fe: 150, Mn: 160, Zn: 60, Cu: 15, B: 62.5, Mo: 2.55 };
        var FRUTA_OPTIMAL_MACRO = { N: 1.80, P: 0.25, K: 1.50, Ca: 0.25, Mg: 0.20, S: 0.18 };
        var FRUTA_OPTIMAL_MICRO = { Fe: 80, Mn: 40, Zn: 35, Cu: 10, B: 50, Mo: 0.5 };
        var FRUTA_OPTIMAL_CALIDAD = { materiaSeca: 15, brix: 12, firmeza: 5, acidezTitulable: 0.5 };
        var FRUTA_OPTIMAL_CALCIO = { caTotal: 20, caSolublePct: 18, caLigadoPct: 25, caInsolublePct: 55 };
        var FRUTA_CALIDAD_LABELS = { materiaSeca: 'Materia Seca (%)', brix: '°Brix', firmeza: 'Firmeza (kg/cm²)', acidezTitulable: 'Acidez titulable (%)' };
        var FRUTA_CALIDAD_LABELS_EN = { materiaSeca: 'Dry matter (%)', brix: '°Brix', firmeza: 'Firmness (kg/cm²)', acidezTitulable: 'Titratable acidity (%)' };
        var FRUTA_CALCIO_LABELS = { caTotal: 'Ca total (mg/100 g MF)', caSolublePct: '% Ca soluble', caLigadoPct: '% Ca ligado', caInsolublePct: '% Ca insoluble' };
        var FRUTA_CALCIO_LABELS_EN = { caTotal: 'Total Ca (mg/100 g FW)', caSolublePct: '% soluble Ca', caLigadoPct: '% bound Ca', caInsolublePct: '% insoluble Ca' };

        function isEnLang() {
            try {
                if (options && (options.language === 'en' || options.language === 'es')) {
                    return options.language === 'en';
                }
                if (global.NpI18n && typeof global.NpI18n.getLanguage === 'function') {
                    return String(global.NpI18n.getLanguage() || '').toLowerCase().indexOf('en') === 0;
                }
                var p = global.NpPrefs && typeof global.NpPrefs.get === 'function' ? global.NpPrefs.get() : null;
                return !!(p && p.language === 'en');
            } catch (e) {
                return false;
            }
        }

        function getSoilParamLabel(grp, p) {
            if (grp === 'physical') {
                if (p === 'bulkDensity') {
                    return tr(
                        isUSUnits() ? 'Densidad aparente g/cm³ (lb/ft³)' : 'Densidad aparente g/cm³',
                        isUSUnits() ? 'Bulk density g/cm³ (lb/ft³)' : 'Bulk density g/cm³'
                    );
                }
                return SOIL_PHYSICAL_LABELS[p] || friendlyLabel(p);
            }
            if (grp === 'phSection') return SOIL_PH_LABELS[p] || friendlyLabel(p);
            if (grp === 'fertility') {
                if (p === 'depthCm') return tr('Profundidad (' + (isUSUnits() ? 'in' : 'cm') + ')', 'Depth (' + (isUSUnits() ? 'in' : 'cm') + ')');
                return SOIL_FERTILITY_LABELS[p] || friendlyLabel(p);
            }
            return friendlyLabel(p);
        }

        function foliarDOPIconStatus(dop) {
            if (dop === null || typeof dop !== 'number' || isNaN(dop)) return { icon: '—', status: '—', color: '#94a3b8' };
            var abs = Math.abs(dop);
            var icon = abs <= 10 ? '🟢' : abs <= 25 ? '🔶' : abs <= 50 ? '🟠' : '🔴';
            var color = abs <= 10 ? '#16a34a' : abs <= 25 ? '#d97706' : abs <= 50 ? '#ea580c' : '#dc2626';
            var status;
            if (abs <= 10) status = isEnLang() ? 'Optimal' : 'Óptimo';
            else if (dop < 0) status = abs > 50 ? (isEnLang() ? 'Very low' : 'Muy bajo') : (isEnLang() ? 'Low' : 'Bajo');
            else status = abs > 50 ? (isEnLang() ? 'Very high' : 'Muy alto') : (isEnLang() ? 'High' : 'Alto');
            return { icon: icon, status: status, color: color };
        }

        function renderDopIccMeterHtml(pct, meta) {
            if (pct === null || typeof pct !== 'number' || isNaN(pct)) return '—';
            var info = meta || foliarDOPIconStatus(pct);
            var abs = Math.abs(pct);
            var label = (pct >= 0 ? '+' : '') + formatNum(pct, 1) + '%';
            var track = '<span style="position:relative;flex:0 0 92px;width:92px;height:12px;background:#f1f5f9;border-radius:999px;overflow:hidden;border:1px solid #e2e8f0;box-sizing:border-box;">' +
                '<span style="position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#94a3b8;"></span>';
            if (abs < 0.05) {
                track += '<span style="position:absolute;left:50%;top:2px;bottom:2px;width:8px;margin-left:-4px;border-radius:999px;background:' + info.color + ';"></span>';
            } else {
                var halfFill = Math.max(4, Math.min(50, abs / 2));
                var barStyle = pct >= 0
                    ? 'left:50%;width:' + halfFill.toFixed(1) + '%;background:' + info.color + ';'
                    : 'right:50%;width:' + halfFill.toFixed(1) + '%;background:' + info.color + ';';
                track += '<span style="position:absolute;top:2px;bottom:2px;border-radius:999px;' + barStyle + '"></span>';
            }
            track += '</span>';
            return '<span style="display:inline-flex;align-items:center;gap:6px;width:154px;max-width:100%;vertical-align:middle;box-sizing:border-box;">' +
                track +
                '<span style="flex:0 0 52px;width:52px;font-size:11px;font-weight:800;color:' + info.color + ';white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums;">' + escapeHtml(label) + '</span></span>';
        }

        function buildFoliarRatioTable(isEn) {
            var api = global.NpFoliarRatios || (typeof globalThis !== 'undefined' ? globalThis.NpFoliarRatios : null);
            if (!api || typeof api.evaluateAnalysis !== 'function') return '';
            var ratioRows = api.evaluateAnalysis(obj).map(function (r) {
                var st = foliarDOPIconStatus(isFinite(r.dop) ? r.dop : null);
                var actual = isFinite(r.actual) ? api.formatRatio(r.actual) : '—';
                var ideal = isFinite(r.ideal) ? api.formatRatio(r.ideal) : '—';
                var dDisp = isFinite(r.dop) ? renderDopIccMeterHtml(r.dop, st) : '—';
                return '<tr><td class="col-concept">' + escapeHtml(r.label) + '</td><td>' + escapeHtml(actual) + '</td><td>' + escapeHtml(ideal) + '</td><td>' + dDisp + '</td><td>' + escapeHtml(st.status) + '</td></tr>';
            }).join('');
            var title = isEn ? 'Nutrient ratios' : 'Relaciones nutrimentales';
            var hRel = isEn ? 'Ratio' : 'Relación';
            var hAct = isEn ? 'Actual' : 'Real';
            var hIdeal = isEn ? 'Ideal' : 'Ideal';
            var hDev = isEn ? 'Deviation' : 'Desviación';
            var hSt = isEn ? 'Status' : 'Estado';
            return '<div class="admin-analysis-group"><div class="admin-analysis-group-title">' + title + '</div>' +
                '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' + hRel + '</th><th>' + hAct + '</th><th>' + hIdeal + '</th><th>' + hDev + '</th><th>' + hSt + '</th></tr></thead><tbody>' + ratioRows + '</tbody></table></div>';
        }

        function buildFoliarReadOnly() {
            function row(n, value, optimal, isMacro) {
                var v = parseFloat(String(value == null ? '' : value).replace(',', '.'));
                var o = parseFloat(String(optimal == null ? '' : optimal).replace(',', '.'));
                var dop = (!isNaN(v) && !isNaN(o) && o !== 0) ? ((v - o) / o) * 100 : NaN;
                var st = foliarDOPIconStatus(dop);
                var vDisp = isNaN(v) ? '—' : formatNum(v, isMacro ? 3 : 2);
                var oDisp = isNaN(o) ? '—' : formatNum(o, isMacro ? 3 : 2);
                var dDisp = isNaN(dop) ? '—' : renderDopIccMeterHtml(dop, st);
                return '<tr><td class="col-concept">' + escapeHtml(n) + '</td><td>' + escapeHtml(vDisp) + '</td><td>' + escapeHtml(oDisp) + '</td><td>' + dDisp + '</td><td>' + escapeHtml(st.status) + '</td></tr>';
            }

            var macros = obj.macros || {};
            var micros = obj.micros || {};
            var optMacro = obj.optimalMacro || {};
            var optMicro = obj.optimalMicro || {};

            var macroRows = ['N', 'P', 'K', 'Ca', 'Mg', 'S'].map(function (n) {
                var o = (optMacro[n] !== undefined && optMacro[n] !== '') ? optMacro[n] : FOLIAR_OPTIMAL_MACRO[n];
                return row(n, macros[n], o, true);
            }).join('');
            var microRows = ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'].map(function (n) {
                var o = (optMicro[n] !== undefined && optMicro[n] !== '') ? optMicro[n] : FOLIAR_OPTIMAL_MICRO[n];
                return row(n, micros[n], o, false);
            }).join('');

            var out = '<div class="admin-analysis-data-wrap">';
            if (isEnLang()) {
                out += '<p class="admin-analysis-legend"><strong>DOP</strong> = ((Value − Optimum) / Optimum) × 100.</p>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Macronutrients (% DM)</div>';
                out += '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Element</th><th>Result (%)</th><th>Optimum (%)</th><th>DOP</th><th>Status</th></tr></thead><tbody>' + macroRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Micronutrients (ppm)</div>';
                out += '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Element</th><th>Result (ppm)</th><th>Optimum (ppm)</th><th>DOP</th><th>Status</th></tr></thead><tbody>' + microRows + '</tbody></table></div>';
                out += buildFoliarRatioTable(true);
                out += '<div class="admin-analysis-group" style="margin-top:12px;padding:10px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;"><strong>Visual rule:</strong> 🟢 |DOP| ≤ 10% &nbsp;|&nbsp; 🔶 10–25% &nbsp;|&nbsp; 🟠 25–50% &nbsp;|&nbsp; 🔴 &gt;50%</div>';
            } else {
                out += '<p class="admin-analysis-legend"><strong>DOP</strong> = ((Valor − Óptimo) / Óptimo) × 100.</p>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Macronutrientes (% MS)</div>';
                out += '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Elemento</th><th>Resultado (%)</th><th>Óptimo (%)</th><th>DOP</th><th>Estado</th></tr></thead><tbody>' + macroRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Micronutrientes (ppm)</div>';
                out += '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Elemento</th><th>Resultado (ppm)</th><th>Óptimo (ppm)</th><th>DOP</th><th>Estado</th></tr></thead><tbody>' + microRows + '</tbody></table></div>';
                out += buildFoliarRatioTable(false);
                out += '<div class="admin-analysis-group" style="margin-top:12px;padding:10px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;"><strong>Regla visual (fija):</strong> 🟢 |DOP| ≤ 10% &nbsp;|&nbsp; 🔶 10–25% &nbsp;|&nbsp; 🟠 25–50% &nbsp;|&nbsp; 🔴 &gt;50%</div>';
            }
            out += '</div>';
            return out;
        }

        function frutaICCIconStatus(icc) {
            if (icc === null || typeof icc !== 'number' || isNaN(icc)) return { icon: '—', status: '—', color: '#94a3b8' };
            var abs = Math.abs(icc);
            var icon = abs <= 10 ? '🟢' : abs <= 25 ? '🔶' : abs <= 50 ? '🟠' : '🔴';
            var color = abs <= 10 ? '#16a34a' : abs <= 25 ? '#d97706' : abs <= 50 ? '#ea580c' : '#dc2626';
            var status;
            if (abs <= 10) status = isEnLang() ? 'Optimal' : 'Óptimo';
            else if (icc < 0) status = abs > 50 ? (isEnLang() ? 'Very low' : 'Muy bajo') : (isEnLang() ? 'Low' : 'Bajo');
            else status = abs > 50 ? (isEnLang() ? 'Very high' : 'Muy alto') : (isEnLang() ? 'High' : 'Alto');
            return { icon: icon, status: status, color: color };
        }

        function frutaIconFromICC(icc) {
            if (icc === null || typeof icc !== 'number' || isNaN(icc)) return '—';
            var abs = Math.abs(icc);
            if (abs <= 10) return '🟢';
            if (abs <= 25) return '🟡';
            if (abs <= 50) return '🟠';
            return '🔴';
        }

        function buildFrutaReadOnly() {
            function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(x) ? NaN : x; }
            function d(v, dec) { return isNaN(v) ? '—' : formatNum(v, dec); }
            function iccRow(label, value, optimal, resultDec, optDec) {
                var v = n(value), o = n(optimal);
                var icc = (!isNaN(v) && !isNaN(o) && o !== 0) ? ((v - o) / o) * 100 : NaN;
                var st = frutaICCIconStatus(isNaN(icc) ? null : icc);
                var iccText = isNaN(icc) ? '—' : renderDopIccMeterHtml(icc, st);
                return '<tr><td class="col-concept">' + escapeHtml(label) + '</td><td>' + escapeHtml(d(v, resultDec)) + '</td><td>' + escapeHtml(d(o, optDec)) + '</td><td>' + iccText + '</td><td>' + escapeHtml(st.status) + '</td></tr>';
            }
            function calcioRow(label, value, optimal) {
                var v = n(value), o = n(optimal);
                var icc = (!isNaN(v) && !isNaN(o) && o !== 0) ? ((v - o) / o) * 100 : NaN;
                var icon = frutaIconFromICC(isNaN(icc) ? null : icc);
                return '<tr><td class="col-concept">' + escapeHtml(label) + '</td><td>' + escapeHtml(d(v, 2)) + '</td><td>' + escapeHtml(d(o, 2)) + '</td><td>' + escapeHtml(icon) + '</td></tr>';
            }

            var macros = obj.macros || {};
            var micros = obj.micros || {};
            var calidad = obj.calidad || {};
            var calcio = obj.calcio || {};
            var optMacro = obj.optimalMacro || {};
            var optMicro = obj.optimalMicro || {};
            var optCalidad = obj.optimalCalidad || {};
            var optCalcio = obj.optimalCalcio || {};

            var macroRows = ['N', 'P', 'K', 'Ca', 'Mg', 'S'].map(function (k) {
                var o = (optMacro[k] !== undefined && optMacro[k] !== '') ? optMacro[k] : FRUTA_OPTIMAL_MACRO[k];
                return iccRow(k, macros[k], o, 3, 3);
            }).join('');
            var microRows = ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'].map(function (k) {
                var o = (optMicro[k] !== undefined && optMicro[k] !== '') ? optMicro[k] : FRUTA_OPTIMAL_MICRO[k];
                return iccRow(k, micros[k], o, 2, 2);
            }).join('');
            var calidadKeys = ['materiaSeca', 'brix', 'firmeza', 'acidezTitulable'];
            var usFirm = isUSUnits();
            var KGCM2_TO_PSI = 14.223343307;
            var calidadRows = calidadKeys.map(function (k) {
                var o = (optCalidad[k] !== undefined && optCalidad[k] !== '') ? optCalidad[k] : FRUTA_OPTIMAL_CALIDAD[k];
                var label = FRUTA_CALIDAD_LABELS[k];
                var val = calidad[k];
                var opt = o;
                if (k === 'firmeza' && usFirm) {
                    label = isEnLang() ? 'Firmness (psi)' : 'Firmeza (psi)';
                    var nv = n(val), no = n(opt);
                    if (!isNaN(nv)) val = Number((nv * KGCM2_TO_PSI).toFixed(1));
                    if (!isNaN(no)) opt = Number((no * KGCM2_TO_PSI).toFixed(1));
                } else if (isEnLang() && FRUTA_CALIDAD_LABELS_EN && FRUTA_CALIDAD_LABELS_EN[k]) {
                    label = FRUTA_CALIDAD_LABELS_EN[k];
                }
                return iccRow(label, val, opt, 2, 2);
            }).join('');
            var calcioKeys = ['caTotal', 'caSolublePct', 'caLigadoPct', 'caInsolublePct'];
            var calcioRows = calcioKeys.map(function (k) {
                var o = (optCalcio[k] !== undefined && optCalcio[k] !== '') ? optCalcio[k] : FRUTA_OPTIMAL_CALCIO[k];
                var lab = (isEnLang() && FRUTA_CALCIO_LABELS_EN[k]) ? FRUTA_CALCIO_LABELS_EN[k] : FRUTA_CALCIO_LABELS[k];
                return calcioRow(lab, calcio[k], o);
            }).join('');

            var out = '<div class="admin-analysis-data-wrap">';
            if (isEnLang()) {
                out += '<p class="admin-analysis-legend"><strong>CQI</strong> = ((Value − Optimum) / Optimum) × 100.</p>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Fruit macronutrients (%)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Element</th><th>Result (%)</th><th>Optimum (%)</th><th>CQI</th><th>Status</th></tr></thead><tbody>' + macroRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Micronutrients (ppm)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Element</th><th>Result (ppm)</th><th>Optimum (ppm)</th><th>CQI</th><th>Status</th></tr></thead><tbody>' + microRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Fruit quality</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Determination</th><th>Result</th><th>Optimum</th><th>CQI</th><th>Status</th></tr></thead><tbody>' + calidadRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Fruit calcium (mg/100 g FW)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Determination</th><th>Result</th><th>Optimum</th><th>Status</th></tr></thead><tbody>' + calcioRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group" style="margin-top:12px;padding:10px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;"><strong>Visual rule:</strong> 🟢 |CQI| ≤ 10% &nbsp;|&nbsp; 🟡 10–25% &nbsp;|&nbsp; 🟠 25–50% &nbsp;|&nbsp; 🔴 &gt;50%</div>';
            } else {
                out += '<p class="admin-analysis-legend"><strong>ICC</strong> = ((Valor − Óptimo) / Óptimo) × 100.</p>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Macronutrientes en fruta (%)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Elemento</th><th>Resultado (%)</th><th>Óptimo (%)</th><th>ICC</th><th>Estado</th></tr></thead><tbody>' + macroRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Micronutrientes (ppm)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Elemento</th><th>Resultado (ppm)</th><th>Óptimo (ppm)</th><th>ICC</th><th>Estado</th></tr></thead><tbody>' + microRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Calidad de Fruta</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Determinación</th><th>Resultado</th><th>Óptimo</th><th>ICC</th><th>Estado</th></tr></thead><tbody>' + calidadRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">Calcio en Fruta (mg/100 g MF)</div><table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">Determinación</th><th>Resultado</th><th>Óptimo</th><th>Estado (semáforo)</th></tr></thead><tbody>' + calcioRows + '</tbody></table></div>';
                out += '<div class="admin-analysis-group" style="margin-top:12px;padding:10px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;"><strong>Regla visual (fija):</strong> 🟢 |ICC| ≤ 10% &nbsp;|&nbsp; 🟡 10–25% &nbsp;|&nbsp; 🟠 25–50% &nbsp;|&nbsp; 🔴 &gt;50%</div>';
            }
            out += '</div>';
            return out;
        }

        function buildSoilStyleTable(grp) {
            var items = byGroup[grp] || [];
            var labMap = {};
            var idealMap = {};
            for (var i = 0; i < items.length; i++) {
                var r = items[i];
                var key = r.k;
                var suffix = key.replace(grp + '.', '');
                if (suffix.indexOf('ideal.') === 0) {
                    idealMap[suffix.replace('ideal.', '')] = r.v;
                } else if (suffix !== 'ideal' && suffix.indexOf('.') < 0) {
                    labMap[suffix] = r.v;
                }
            }
            var params = Object.keys(labMap).filter(function (p) { return p !== 'ideal'; });
            if (params.length === 0) return null;
            var onlyLab = (grp === 'physical' || grp === 'phSection');
            if (onlyLab) {
                var tbl = '<table class="admin-analysis-rel-table admin-soil-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' + tr('Concepto', 'Concept') + '</th>';
                params.forEach(function (p) { tbl += '<th>' + escapeHtml(getSoilParamLabel(grp, p)) + '</th>'; });
                tbl += '</tr></thead><tbody><tr><td class="col-concept">' + tr('Dato laboratorio', 'Lab value') + '</td>';
                params.forEach(function (p) {
                    var lab = labMap[p];
                    var shown = lab !== undefined && lab !== null && lab !== ''
                        ? (p === 'bulkDensity' ? bulkDensityDisplay(lab) : formatNum(lab))
                        : '—';
                    tbl += '<td>' + escapeHtml(shown) + '</td>';
                });
                tbl += '</tr></tbody></table>';
                return tbl;
            }
            var FERTILITY_CONTEXT_KEYS = ['pMethod', 'microMethod', 'bMethod', 'depthCm', 'reachPct'];
            var tableParams;
            if (grp === 'fertility') {
                var fertilityParams = params.filter(function (p) { return FERTILITY_CONTEXT_KEYS.indexOf(p) < 0; });
                tableParams = FERTILITY_COLUMN_ORDER.filter(function (p) { return fertilityParams.indexOf(p) >= 0; });
                fertilityParams.forEach(function (p) { if (tableParams.indexOf(p) < 0) tableParams.push(p); });
            } else {
                tableParams = params;
            }
            var out = '';
            if (grp === 'fertility' && (labMap.pMethod != null || labMap.microMethod != null || labMap.bMethod != null || labMap.depthCm != null || labMap.reachPct != null)) {
                var parts = [];
                function methodLabel(raw) {
                    var s = String(raw || '').trim();
                    if (s === 'AguaCaliente') return tr('Agua caliente', 'Hot water');
                    if (s === 'Otro') return tr('Otro', 'Other');
                    return s;
                }
                if (labMap.pMethod !== undefined && labMap.pMethod !== null && String(labMap.pMethod).trim() !== '') {
                    parts.push(tr('Método P: ', 'P method: ') + escapeHtml(methodLabel(labMap.pMethod)));
                }
                if (labMap.microMethod !== undefined && labMap.microMethod !== null && String(labMap.microMethod).trim() !== '') {
                    parts.push(tr('Método Fe/Mn/Zn/Cu: ', 'Fe/Mn/Zn/Cu method: ') + escapeHtml(methodLabel(labMap.microMethod)));
                }
                if (labMap.bMethod !== undefined && labMap.bMethod !== null && String(labMap.bMethod).trim() !== '') {
                    parts.push(tr('Método B: ', 'B method: ') + escapeHtml(methodLabel(labMap.bMethod)));
                }
                if (labMap.depthCm !== undefined && labMap.depthCm !== null && String(labMap.depthCm).trim() !== '') {
                    parts.push(tr('Profundidad: ', 'Depth: ') + escapeHtml(depthDisplay(labMap.depthCm)));
                }
                if (labMap.reachPct !== undefined && labMap.reachPct !== null && String(labMap.reachPct).trim() !== '') {
                    parts.push(tr('Superficie de suelo considerada: ', 'Considered soil surface: ') + escapeHtml(String(labMap.reachPct).trim()) + ' %');
                }
                if (parts.length) out += '<p class="admin-analysis-legend" style="margin-bottom:10px;">' + parts.join(' · ') + '</p>';
            }
            if (tableParams.length === 0) return out || null;
            var idealSource = (grp === 'fertility') ? fertilityIdeal : {};
            var tbl = '<table class="admin-analysis-rel-table admin-soil-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' + tr('Concepto', 'Concept') + '</th>';
            tableParams.forEach(function (p) { tbl += '<th>' + escapeHtml(getSoilParamLabel(grp, p)) + '</th>'; });
            tbl += '</tr></thead><tbody>';
            var labCells = [], refCells = [], statusCells = [], sufficiencyCells = [], kgHaCells = [];
            var cycleFactorCells = [], cycleConsideredCells = [];
            var cycleFactors = (obj.fertility && obj.fertility.cycleFactorPct) || {};
            var cycleManual = (obj.fertility && obj.fertility.cycleFactorManual) || {};
            var cycleLocked = { mo: true, na: true, al: true };
            tableParams.forEach(function (p) {
                var lab = labMap[p];
                var idealVal = (idealSource[p] != null && idealSource[p] !== '') ? idealSource[p] : (idealMap[p] != null ? idealMap[p] : null);
                var refDisplay = getSoilRefDisplay(idealVal, p, grp === 'fertility' ? fertilityIdeal : null);
                var refNum = (idealVal != null && idealVal !== '' && !isNaN(parseFloat(String(idealVal)))) ? String(idealVal).trim() : '—';
                var status = statusFromValRef(lab, refNum);
                labCells.push('<td>' + escapeHtml(lab !== undefined && lab !== null && lab !== '' ? formatNum(lab) : '—') + '</td>');
                refCells.push('<td>' + escapeHtml(refDisplay) + '</td>');
                statusCells.push('<td class="' + status.cls + '">' + escapeHtml(status.text) + '</td>');
                if (grp === 'fertility') {
                    var bulk = parseFloat(obj.physical && obj.physical.bulkDensity) || 0;
                    if (bulk <= 0) bulk = 1;
                    var depth = parseFloat(labMap.depthCm) || 20;
                    var reach = parseFloat(labMap.reachPct) || 100;
                    var factor = 0.1 * depth * bulk * (reach / 100);
                    var labNum = (lab !== undefined && lab !== null && lab !== '') ? parseFloat(String(lab).replace(',', '.')) : NaN;
                    var idealNum = (idealVal != null && idealVal !== '' && !isNaN(parseFloat(String(idealVal)))) ? parseFloat(String(idealVal).replace(',', '.')) : NaN;
                    var diff = isNaN(labNum) ? NaN : (isNaN(idealNum) ? labNum : (labNum - idealNum));
                    var kgHaDiff = isNaN(diff) ? NaN : diff * factor;
                    var sufficiency = (!isNaN(labNum) && !isNaN(idealNum) && idealNum !== 0) ? (labNum / idealNum) * 100 : NaN;
                    sufficiencyCells.push('<td>' + (isNaN(sufficiency) ? '—' : escapeHtml(formatNum(sufficiency, 1) + ' %')) + '</td>');
                    kgHaCells.push(signedDoseCell(kgHaDiff));
                    if (cycleLocked[p]) {
                        cycleFactorCells.push('<td>—</td>');
                        cycleConsideredCells.push('<td>—</td>');
                    } else {
                        var savedCycleFactor = num(cycleFactors[p]);
                        var cyclePct = cycleManual[p] && !isNaN(savedCycleFactor)
                            ? Math.max(0, Math.min(100, savedCycleFactor))
                            : (isNaN(sufficiency) ? NaN : (sufficiency >= 50 ? 10 : 5));
                        var considered = (!isNaN(kgHaDiff) && !isNaN(idealNum) && !isNaN(cyclePct))
                            ? (kgHaDiff * cyclePct / 100)
                            : NaN;
                        cycleFactorCells.push('<td>' + (isNaN(cyclePct) ? '—' : escapeHtml(formatNum(cyclePct, 1) + ' %')) + '</td>');
                        cycleConsideredCells.push(signedDoseCell(considered));
                    }
                }
            });
            tbl += '<tr><td class="col-concept">' + tr('Dato laboratorio', 'Lab value') + '</td>' + labCells.join('') + '</tr>';
            tbl += '<tr><td class="col-concept">' + tr('Nivel ideal', 'Ideal level') + '</td>' + refCells.join('') + '</tr>';
            if (grp === 'fertility' && kgHaCells.length) {
                tbl += '<tr><td class="col-concept">' + tr('Suficiencia respecto al ideal (%)', 'Sufficiency relative to ideal (%)') + '</td>' +
                    sufficiencyCells.join('') + '</tr>';
                tbl += '<tr class="admin-soil-kgha-row"><td class="col-concept">' +
                    (isUSUnits() ? 'lb/acre' : 'kg/ha') + ' (' + tr('diferencia', 'difference') + ')' +
                    '<br><span class="soil-sign-legend" style="font-weight:700;font-size:10px;"><span class="soil-sign-deficit" style="color:#9f1239;">− ' +
                    tr('falta', 'deficit') + '</span>, <span class="soil-sign-excess" style="color:#166534;">+ ' +
                    tr('exceso', 'excess') + '</span></span></td>' +
                    kgHaCells.join('') + '</tr>';
            } else {
                tbl += '<tr><td class="col-concept">' + tr('Estado', 'Status') + '</td>' + statusCells.join('') + '</tr>';
            }
            tbl += '</tbody></table>';
            if (grp === 'fertility' && cycleFactorCells.length) {
                tbl += '<div class="admin-analysis-group" style="margin-top:14px;"><div class="admin-analysis-group-title">' +
                    tr('⚖️ Ajuste agronómico para el ciclo', '⚖️ Agronomic adjustment for the cycle') +
                    '</div><p class="admin-analysis-legend">' +
                    tr('Porcentaje editable de la diferencia que se considera durante este ciclo.', 'Editable percentage of the difference considered during this cycle.') +
                    '</p><table class="admin-analysis-rel-table admin-soil-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' +
                    tr('Concepto', 'Concept') + '</th>';
                tableParams.forEach(function (p) { tbl += '<th>' + escapeHtml(getSoilParamLabel(grp, p)) + '</th>'; });
                tbl += '</tr></thead><tbody><tr><td class="col-concept">' +
                    tr('Factor considerado (%)', 'Considered factor (%)') + '</td>' + cycleFactorCells.join('') +
                    '</tr><tr class="admin-soil-kgha-row"><td class="col-concept">' +
                    tr('Diferencia considerada', 'Considered difference') + ' (' + (isUSUnits() ? 'lb/acre' : 'kg/ha') + ')' +
                    '<br><span class="soil-sign-legend" style="font-weight:700;font-size:10px;"><span class="soil-sign-deficit" style="color:#9f1239;">− ' +
                    tr('corregir durante el ciclo', 'correct during the cycle') + '</span> · <span class="soil-sign-excess" style="color:#166534;">+ ' +
                    tr('aporte potencial del suelo', 'potential soil contribution') + '</span></span></td>' +
                    cycleConsideredCells.join('') + '</tr></tbody></table></div>';
            }
            return out + tbl;
        }

        var CATION_ORDER = ['ca', 'mg', 'k', 'na', 'al', 'h', 'cic', 'pctca', 'pctmg', 'pctk', 'pctna', 'pctal', 'pcth'];
        var FLUID_CATION_ORDER = ['ca', 'mg', 'na', 'k'];
        var CATION_MEQ_COLS = ['ca', 'mg', 'k', 'na', 'al', 'h', 'cic'];
        var CATION_PCT_COLS = ['pctca', 'pctmg', 'pctk', 'pctna', 'pctal', 'pcth'];
        var CATION_PCT_REF = { pctca: '65-75', pctmg: '10-15', pctk: '3-7', pctna: '0-1', pctal: '0-1', pcth: '0-10' };
        var ANION_ORDER = ['no3', 'so4', 'hco3', 'cl', 'po4', 'co3'];
        var MICRO_ORDER = ['fe', 'mn', 'zn', 'cu', 'b', 'mo', 'n_nh4'];

        function buildSoilCationsTable() {
            var c = obj.cations || {};
            function val(p) { var v = c[p]; return v !== undefined && v !== null && v !== '' ? formatNum(v) : '—'; }
            function pctVal(p) {
                var key = 'pct' + p.charAt(3).toUpperCase() + p.slice(4);
                var v = c[key] != null && c[key] !== '' ? c[key] : c[p];
                return v !== undefined && v !== null && v !== '' ? formatNum(v) + '%' : '—';
            }
            var boxStyle = 'min-width:280px;padding:0;background:#fff;border-radius:8px;border:1px solid #bae6fd;overflow:hidden;';
            var headerStyle = 'margin:0;padding:10px 12px;font-weight:600;font-size:0.95rem;background:#e0f2fe;color:#0369a1;border-bottom:1px solid #bae6fd;';
            var tableStyle = 'width:100%;border-collapse:collapse;font-size:0.9rem;';
            var thStyle = 'padding:10px 12px;text-align:center;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;color:#334155;';
            var tdStyle = 'padding:10px 12px;text-align:center;border:1px solid #e2e8f0;';
            var html = '<div class="soil-cations-structure" style="display:flex;flex-wrap:wrap;gap:16px 20px;">';
            html += '<div class="soil-cations-meq-block" style="' + boxStyle + '">';
            html += '<p class="soil-block-title" style="' + headerStyle + '"><span class="notranslate" translate="no">' +
                tr('Concentraciones (meq/100g o cmol⁺/kg)', 'Concentrations (meq/100g or cmol⁺/kg)') + '</span></p>';
            html += '<div style="padding:12px;"><table style="' + tableStyle + '"><thead><tr>';
            ['ca', 'mg', 'k', 'na', 'al', 'h'].forEach(function (p) { html += '<th style="' + thStyle + '">' + escapeHtml(paramLabel(p)) + '</th>'; });
            html += '</tr></thead><tbody><tr>';
            ['ca', 'mg', 'k', 'na', 'al', 'h'].forEach(function (p) { html += '<td style="' + tdStyle + '">' + val(p) + '</td>'; });
            html += '</tr></tbody></table></div></div>';
            html += '<div class="soil-cations-pct-box" style="' + boxStyle + '">';
            html += '<p class="soil-block-title soil-block-title-blue" style="' + headerStyle + '">' +
                tr('CIC y saturación (%)', 'CEC and saturation (%)') + '</p>';
            html += '<div style="padding:12px;"><table style="' + tableStyle + '"><thead><tr>';
            html += '<th style="' + thStyle + '"><span class="notranslate" translate="no">CIC (meq/100g o cmol⁺/kg)</span></th>';
            CATION_PCT_COLS.forEach(function (p) { html += '<th style="' + thStyle + '">' + escapeHtml(paramLabel(p)) + '</th>'; });
            html += '</tr></thead><tbody><tr>';
            html += '<td style="' + tdStyle + '">' + val('cic') + '</td>';
            CATION_PCT_COLS.forEach(function (p) { html += '<td style="' + tdStyle + '">' + pctVal(p) + '</td>'; });
            html += '</tr><tr>';
            html += '<td style="' + tdStyle + ';font-size:11px;color:#0369a1;font-weight:600;">' + tr('Ideal saturación', 'Saturation ideal') + '</td>';
            CATION_PCT_COLS.forEach(function (p) {
                html += '<td style="' + tdStyle + ';font-size:11px;color:#0369a1;font-weight:700;">id. ' + (CATION_PCT_REF[p] || '—') + '</td>';
            });
            html += '</tr></tbody></table></div></div></div>';
            return html;
        }

        var SOIL_RATIO_IDEALS = { caMg: 6, mgK: 3.5, caMgK: 18, caK: 14 };
        function buildSoilRatiosTable() {
            var r = obj.ratios || {};
            var keys = [
                { id: 'caMg', label: 'Ca/Mg' },
                { id: 'mgK', label: 'Mg/K' },
                { id: 'caMgK', label: '(Ca+Mg)/K' },
                { id: 'caK', label: 'Ca/K' }
            ];
            var tableStyle = 'width:100%;border-collapse:collapse;font-size:0.9rem;';
            var thStyle = 'padding:10px 12px;text-align:center;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;color:#334155;';
            var tdStyle = 'padding:10px 12px;text-align:center;border:1px solid #e2e8f0;';
            var html = '<table style="' + tableStyle + '"><thead><tr>';
            html += '<th style="' + thStyle + '">' + tr('Relación', 'Ratio') + '</th>';
            html += '<th style="' + thStyle + '">' + tr('Calculada', 'Calculated') + '</th>';
            html += '<th style="' + thStyle + '">' + tr('Ideal', 'Ideal') + '</th>';
            html += '</tr></thead><tbody>';
            keys.forEach(function (row) {
                var v = r[row.id];
                html += '<tr><td style="' + tdStyle + '">' + row.label + '</td>';
                html += '<td style="' + tdStyle + '">' + (v != null && v !== '' ? formatNum(v) : '—') + '</td>';
                html += '<td style="' + tdStyle + ';font-size:11px;color:#0369a1;font-weight:700;">id. ' + SOIL_RATIO_IDEALS[row.id] + '</td></tr>';
            });
            html += '</tbody></table>';
            return html;
        }

        function buildWaterGeneralCards() {
            var g = obj.general || {};
            function gv(k) { return (g[k] !== undefined && g[k] !== null && String(g[k]).trim() !== '') ? formatNum(g[k]) : '—'; }
            var wrap = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;">';
            function card(label, value, tone) {
                var bg = tone === 'blue' ? '#eff6ff' : tone === 'green' ? '#ecfdf5' : '#f8fafc';
                var bd = tone === 'blue' ? '#bfdbfe' : tone === 'green' ? '#bbf7d0' : '#e2e8f0';
                var tx = tone === 'blue' ? '#1d4ed8' : tone === 'green' ? '#047857' : '#334155';
                return '<div style="border:1px solid ' + bd + ';background:' + bg + ';border-radius:10px;padding:10px 12px;">'
                    + '<div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:.02em;">' + escapeHtml(label) + '</div>'
                    + '<div style="margin-top:4px;font-size:20px;line-height:1.1;font-weight:700;color:' + tx + ';">' + escapeHtml(value) + '</div>'
                    + '</div>';
            }
            wrap += card('CE', gv('ce'), 'blue');
            wrap += card('pH', gv('ph'), 'green');
            wrap += card('RAS', gv('ras'), 'slate');
            wrap += '</div>';
            return wrap;
        }

        function buildRelatedTable(grp, hasMeqPpm) {
            var items = byGroup[grp] || [];
            var paramKeys = {};
            for (var i = 0; i < items.length; i++) {
                var r = items[i];
                var parts = r.k.split('.');
                var part = (parts[1] || '').trim();
                if (/_pct$/i.test(part) || /^total_meq$/i.test(part)) continue;
                var m = part.match(/^(.+?)_(meq|ppm)$/);
                var param = m ? m[1] : part;
                if (!param) continue;
                var paramLower = param.toLowerCase();
                if (!paramKeys[paramLower]) {
                    paramKeys[paramLower] = {
                        meq: '—', ppm: '—', valor: undefined,
                        refDisplay: getRefDisplay(ideal[param] != null ? ideal[param] : ideal[paramLower], paramLower),
                        refNumeric: (ideal[param] != null && ideal[param] !== '' ? String(ideal[param]).trim() : null) || (ideal[paramLower] != null && ideal[paramLower] !== '' ? String(ideal[paramLower]).trim() : null)
                    };
                }
                if (part.indexOf('_meq') === part.length - 4) paramKeys[paramLower].meq = r.v;
                else if (part.indexOf('_ppm') === part.length - 4) paramKeys[paramLower].ppm = r.v;
                else if (part !== 'ideal') paramKeys[paramLower].valor = r.v;
            }
            var order = (grp === 'cations')
                ? (isSoilType ? CATION_ORDER : FLUID_CATION_ORDER)
                : (grp === 'anions') ? ANION_ORDER : MICRO_ORDER;
            function hasIdeal(p) {
                return (ideal[p] != null && ideal[p] !== '') || (ideal[p && p.charAt(0).toUpperCase() + p.slice(1)] != null && ideal[p.charAt(0).toUpperCase() + p.slice(1)] !== '');
            }
            var params = Object.keys(paramKeys).filter(function (p) {
                return paramKeys[p].meq !== '—' || paramKeys[p].ppm !== '—' || (paramKeys[p].valor !== undefined && paramKeys[p].valor !== '') || (paramKeys[p].refDisplay && paramKeys[p].refDisplay !== '—');
            });
            params = order.filter(function (p) { return paramKeys[p] || hasIdeal(p); }).concat(params);
            params = params.filter(function (p, i) { return params.indexOf(p) === i; });
            if (params.length === 0) return null;
            function idealKey(p) {
                return (ideal[p] != null && ideal[p] !== '') ? ideal[p] : ideal[p && p.charAt(0).toUpperCase() + p.slice(1)];
            }
            params.forEach(function (p) {
                if (!paramKeys[p]) paramKeys[p] = { meq: '—', ppm: '—', valor: undefined, refDisplay: getRefDisplay(idealKey(p), p), refNumeric: (idealKey(p) != null && idealKey(p) !== '' ? String(idealKey(p)).trim() : null) };
            });
            // Vista espejo para panel admin: en análisis no-suelo usar filas por elemento,
            // similar al formulario que ve el usuario. Solución Nutritiva y Extracto de Pasta: columnas Ideal (opc.) y Diferencia.
            if (!isSoilType) {
                if (isSolucionType || isExtractoType) {
                    var sTbl = '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' + tr('Elemento', 'Element') + '</th>';
                    if (hasMeqPpm) sTbl += '<th>meq/L</th><th>' + tr('% meq', '% meq') + '</th><th>ppm</th><th>' + tr('Ideal (opc.)', 'Ideal (optional)') + '</th><th>' + tr('Diferencia', 'Difference') + '</th>';
                    else sTbl += '<th>' + tr('Análisis (ppm)', 'Analysis (ppm)') + '</th><th>' + tr('Ideal (opc.)', 'Ideal (optional)') + '</th><th>' + tr('Diferencia', 'Difference') + '</th>';
                    sTbl += '</tr></thead><tbody>';
                    var meqSum = 0;
                    if (hasMeqPpm) {
                        params.forEach(function (p) {
                            var mn = parseFloat(String((paramKeys[p] && paramKeys[p].meq) != null ? paramKeys[p].meq : '').replace(',', '.'));
                            if (!isNaN(mn) && mn > 0) meqSum += mn;
                        });
                    }
                    params.forEach(function (p) {
                        var row = paramKeys[p] || {};
                        var idealVal = idealKey(p);
                        var currentVal = hasMeqPpm ? row.ppm : row.valor;
                        var diff = '—';
                        var nIdeal = parseFloat(String(idealVal == null ? '' : idealVal).replace(',', '.'));
                        var nCurrent = parseFloat(String(currentVal == null ? '' : currentVal).replace(',', '.'));
                        if (!isNaN(nIdeal) && !isNaN(nCurrent)) {
                            var d = nIdeal - nCurrent;
                            diff = (d >= 0 ? '+' : '') + formatNum(d);
                        }
                        sTbl += '<tr><td class="col-concept">' + escapeHtml(fluidParamLabel(p)) + '</td>';
                        if (hasMeqPpm) {
                            var meqN = parseFloat(String(row.meq == null ? '' : row.meq).replace(',', '.'));
                            var pctTxt = (meqSum > 0 && !isNaN(meqN)) ? (meqN / meqSum * 100).toFixed(1) : '—';
                            sTbl += '<td>' + escapeHtml(formatNum(row.meq)) + '</td>';
                            sTbl += '<td>' + escapeHtml(pctTxt) + '</td>';
                            sTbl += '<td>' + escapeHtml(formatNum(row.ppm)) + '</td>';
                            sTbl += '<td>' + escapeHtml(idealVal != null && String(idealVal).trim() !== '' ? formatNum(idealVal) : '—') + '</td>';
                            sTbl += '<td>' + escapeHtml(diff) + '</td>';
                        } else {
                            var vv = row.valor !== undefined && row.valor !== '' ? formatNum(row.valor) : '—';
                            sTbl += '<td>' + escapeHtml(vv) + '</td>';
                            sTbl += '<td>' + escapeHtml(idealVal != null && String(idealVal).trim() !== '' ? formatNum(idealVal) : '—') + '</td>';
                            sTbl += '<td>' + escapeHtml(diff) + '</td>';
                        }
                        sTbl += '</tr>';
                    });
                    if (hasMeqPpm) {
                        sTbl += '<tr class="sn-ion-total-row"><td class="col-concept">' + tr('Total', 'Total') + '</td>';
                        sTbl += '<td>' + (meqSum > 0 ? escapeHtml(formatNum(meqSum)) : '—') + '</td>';
                        sTbl += '<td>' + (meqSum > 0 ? '100' : '—') + '</td>';
                        sTbl += '<td></td><td></td><td></td></tr>';
                    }
                    sTbl += '</tbody></table>';
                    return sTbl;
                }
                var vTbl = '<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;">'
                    + '<table class="admin-analysis-rel-table admin-soil-table-horizontal" style="margin:0;"><thead><tr><th class="col-concept">' + tr('Elemento', 'Element') + '</th>';
                if (hasMeqPpm) vTbl += '<th>meq/L</th><th>ppm</th>';
                else if (grp === 'micros') vTbl += '<th>' + tr('Valor (lab) (ppm)', 'Lab value (ppm)') + '</th>';
                else vTbl += '<th>' + tr('Valor (lab)', 'Lab value') + '</th>';
                vTbl += '</tr></thead><tbody>';
                params.forEach(function (p) {
                    var row = paramKeys[p] || {};
                    vTbl += '<tr><td class="col-concept">' + escapeHtml(fluidParamLabel(p)) + '</td>';
                    if (hasMeqPpm) {
                        vTbl += '<td>' + escapeHtml(formatNum(row.meq)) + '</td>';
                        vTbl += '<td>' + escapeHtml(formatNum(row.ppm)) + '</td>';
                    } else {
                        var vv = row.valor !== undefined && row.valor !== '' ? formatNum(row.valor) : '—';
                        vTbl += '<td>' + escapeHtml(vv) + '</td>';
                    }
                    vTbl += '</tr>';
                });
                vTbl += '</tbody></table></div>';
                return vTbl;
            }
            var tbl = '<table class="admin-analysis-rel-table admin-soil-table-horizontal"><thead><tr><th class="col-concept">' + tr('Concepto', 'Concept') + '</th>';
            params.forEach(function (p) { tbl += '<th>' + escapeHtml(paramLabel(p)) + '</th>'; });
            tbl += '</tr></thead><tbody>';
            if (hasMeqPpm) {
                tbl += '<tr><td class="col-concept">meq/L (calc.)</td>';
                params.forEach(function (p) { tbl += '<td>' + escapeHtml(formatNum(paramKeys[p].meq)) + '</td>'; });
                tbl += '</tr><tr><td class="col-concept">ppm (calc.)</td>';
                params.forEach(function (p) { tbl += '<td>' + escapeHtml(formatNum(paramKeys[p].ppm)) + '</td>'; });
                tbl += '</tr>';
            } else {
                tbl += '<tr><td class="col-concept">' + tr('Valor (lab)', 'Lab value') + '</td>';
                params.forEach(function (p) { tbl += '<td>' + escapeHtml(paramKeys[p].valor !== undefined && paramKeys[p].valor !== '' ? formatNum(paramKeys[p].valor) : '—') + '</td>'; });
                tbl += '</tr>';
            }
            if (isSoilType) {
                tbl += '<tr><td class="col-concept">' + tr('Referencia (ideal)', 'Reference (ideal)') + '</td>';
                params.forEach(function (p) { tbl += '<td>' + escapeHtml(paramKeys[p].refDisplay || '—') + '</td>'; });
                tbl += '</tr><tr><td class="col-concept">' + tr('Estado', 'Status') + '</td>';
                params.forEach(function (p) {
                    var row = paramKeys[p];
                    var refForStatus = row.refNumeric || '—';
                    var val = hasMeqPpm ? (row.ppm !== '—' ? row.ppm : row.meq) : row.valor;
                    var status = statusFromValRef(val, refForStatus);
                    tbl += '<td class="' + status.cls + '">' + escapeHtml(status.text) + '</td>';
                });
                tbl += '</tr>';
            }
            tbl += '</tbody></table>';
            return tbl;
        }

        var groupOrder = ['general', 'physical', 'phSection', 'cations', 'fertility', 'ratios', 'anions', 'micros', 'ideal', 'Otros'];
        var orderedGroups = groupOrder.filter(function (g) { return byGroup[g]; }).concat(Object.keys(byGroup).filter(function (g) { return groupOrder.indexOf(g) < 0; }));
        var hasSoilTables = isSoilType && orderedGroups.some(function (g) { return g === 'physical' || g === 'phSection' || g === 'fertility'; });
        var hasRelated = orderedGroups.some(function (g) { return g === 'cations' || g === 'anions' || g === 'micros'; });

        if (isFrutaType) return buildFrutaReadOnly();
        if (isFoliarType) return buildFoliarReadOnly();

        var html = '<div class="admin-analysis-data-wrap">';
        if (hasSoilTables) {
            html += '<p class="admin-analysis-legend">' + tr(
                '<strong>Propiedades físicas y pH y salinidad:</strong> Concepto + Dato laboratorio. <strong>Cationes:</strong> meq y saturación CIC. <strong>Fertilidad:</strong> Dato laboratorio, suficiencia, ' + (isUSUnits() ? 'lb/acre' : 'kg/ha') + ' (diferencia) y ajuste agronómico del ciclo.',
                '<strong>Physical properties, pH and salinity:</strong> Concept + lab value. <strong>Cations:</strong> meq and CEC saturation. <strong>Fertility:</strong> Lab value, sufficiency, ' + (isUSUnits() ? 'lb/acre' : 'kg/ha') + ' (difference) and cycle agronomic adjustment.'
            ) + '</p>';
        } else if (hasRelated) {
            html += '<p class="admin-analysis-legend">' + tr(
                '<strong>meq/L y ppm</strong> = valores calculados' + (isSoilType ? '; <strong>Referencia</strong> = valor ideal; <strong>Estado</strong> = Dentro / Bajo / Alto.' : '.'),
                '<strong>meq/L and ppm</strong> = calculated values' + (isSoilType ? '; <strong>Reference</strong> = ideal value; <strong>Status</strong> = Within / Low / High.' : '.')
            ) + '</p>';
        }
        orderedGroups.forEach(function (grp) {
            if (grp === 'ideal' && !isSoilType) return;
            if (isAguaType && (grp === 'm3Riego' || grp === 'acidId')) return;
            var title = groupTitles[grp] || grp;
            if (grp === 'cations' && !isSoilType) title = tr('Cationes', 'Cations');
            if (isSolucionType || isExtractoType) {
                if (grp === 'general') title = tr('Características generales (salinidad / sodicidad)', 'General characteristics (salinity / sodicity)');
                if (grp === 'cations') title = tr('Cationes (meq/L y ppm)', 'Cations (meq/L and ppm)');
                if (grp === 'anions') title = tr('Aniones (meq/L y ppm)', 'Anions (meq/L and ppm)');
                if (grp === 'micros') title = tr('Micronutrimentos (ppm)', 'Micronutrients (ppm)');
            }
            if (isAguaType) {
                if (grp === 'cations') title = tr('Cationes (meq/L y ppm)', 'Cations (meq/L and ppm)');
                if (grp === 'anions') title = tr('Aniones (meq/L y ppm)', 'Anions (meq/L and ppm)');
                if (grp === 'micros') title = tr('Micronutrientes (ppm)', 'Micronutrients (ppm)');
            }
            var items = byGroup[grp];
            var content = null;
            if (isAguaType && grp === 'general') content = buildWaterGeneralCards();
            if (isSoilType && (grp === 'physical' || grp === 'phSection' || grp === 'fertility')) content = buildSoilStyleTable(grp);
            if (!content && isSoilType && grp === 'cations') content = buildSoilCationsTable();
            if (!content && isSoilType && grp === 'ratios') content = buildSoilRatiosTable();
            if (!content && (grp === 'cations' || grp === 'anions')) content = buildRelatedTable(grp, true);
            if (!content && grp === 'micros') content = buildRelatedTable(grp, false);
            if (content) {
                var extra = '';
                if (grp === 'cations' && isSoilType) {
                    extra = '<p class="admin-analysis-legend" style="margin-bottom:10px;">' + tr(
                        '<strong>Referencia saturación CIC (ideal):</strong> K⁺ 3-7%, Ca²⁺ 65-75%, Mg²⁺ 10-15%, H⁺ 0-10%, Na⁺ 0-1%, Al³⁺ 0-1%. <strong>Relaciones entre cationes:</strong> Ca/Mg = 6, Mg/K = 3.5, (Ca+Mg)/K = 18, Ca/K = 14.',
                        '<strong>CEC saturation reference (ideal):</strong> K⁺ 3-7%, Ca²⁺ 65-75%, Mg²⁺ 10-15%, H⁺ 0-10%, Na⁺ 0-1%, Al³⁺ 0-1%. <strong>Cation ratios:</strong> Ca/Mg = 6, Mg/K = 3.5, (Ca+Mg)/K = 18, Ca/K = 14.'
                    ) + '</p>';
                }
                html += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">' + escapeHtml(title) + '</div>' + extra + content + '</div>';
            } else {
                function skipSoilIdeal(r) { return isSoilType && ['physical', 'phSection', 'fertility'].indexOf(grp) >= 0 && (r.k === grp + '.ideal' || r.k.indexOf(grp + '.ideal.') === 0 || r.k.indexOf('fertility.cycleFactorPct') === 0 || r.k.indexOf('fertility.cycleFactorManual') === 0); }
                var cardItems = (items || []).filter(function (r) {
                    if (skipSoilIdeal(r)) return false;
                    if (isAguaType && grp === 'Otros') {
                        var kk = (r.k || '').toLowerCase();
                        if (kk === 'm3riego' || kk === 'acidid') return false;
                    }
                    return true;
                });
                function itemLabel(r) {
                    var raw = (r.k.split('.').pop() || '');
                    var part = raw.toLowerCase();
                    if (grp === 'ratios' && RATIO_LABELS[part]) return RATIO_LABELS[part];
                    return friendlyLabel(r.k);
                }
                html += '<div class="admin-analysis-group"><div class="admin-analysis-group-title">' + escapeHtml(title) + '</div><div class="admin-analysis-grid">';
                html += cardItems.length ? cardItems.map(function (r) { return '<div class="admin-analysis-item"><span class="admin-analysis-label">' + escapeHtml(itemLabel(r)) + '</span><span class="admin-analysis-value">' + escapeHtml(formatNum(r.v)) + '</span></div>'; }).join('') : '';
                html += '</div></div>';
            }
        });
        if (isAguaType) {
            var an = obj.anions || {};
            var hco3 = parseFloat(an.hco3_meq); var co3 = parseFloat(an.co3_meq);
            if (isNaN(hco3)) hco3 = 0; if (isNaN(co3)) co3 = 0;
            var totalCarbonatos = hco3 + co3;
            var residualMeq = parseFloat(obj.acidResidualMeq);
            if (isNaN(residualMeq) || residualMeq < 0) residualMeq = 1;
            var meqPerLNeutralizar = Math.max(0, totalCarbonatos - residualMeq);
            var m3 = parseFloat(obj.m3Riego); if (!m3 || m3 <= 0) m3 = 0;
            var acidId = obj.acidId || (AGUA_ACIDS[0] && AGUA_ACIDS[0].id);
            var acid = AGUA_ACIDS.filter(function (x) { return x.id === acidId; })[0] || AGUA_ACIDS[0];
            var meqPerM3 = meqPerLNeutralizar * 1000;
            var mlPerM3 = acid && acid.meqPerMl ? (meqPerM3 / acid.meqPerMl) : 0;
            var litrosTotal = m3 ? ((mlPerM3 * m3) / 1000) : 0;
            var rho = acid && acid.densityKgL > 0 ? acid.densityKgL : 1.5;
            var kgPerM3 = (mlPerM3 / 1000) * rho;
            var kgTotal = litrosTotal * rho;
            var isUS = isUSUnits();
            var en = isEnLang();
            var isSolid = !!(acid && (acid.solidPowder || String(acid.id || '').indexOf('citrico') >= 0));
            // Conversiones explícitas con el sistema del reporte. No depender de
            // las preferencias que tenga abierta la interfaz al generar el PDF.
            var volDisp = m3 > 0
                ? (isUS ? formatNum(m3 * 264.1720524, 2) + ' US gal' : formatNum(m3, 2) + ' m³')
                : '—';
            var doseDisp;
            var totalDisp;
            var doseLabel;
            var totalLabel;
            if (isSolid) {
                if (isUS) {
                    var lbPer1000 = kgPerM3 * 8.345404;
                    doseDisp = mlPerM3 > 0
                        ? (lbPer1000 < 1 && lbPer1000 > 0
                            ? formatNum(lbPer1000 * 16, 1) + ' oz/1000 gal'
                            : formatNum(lbPer1000, 2) + ' lb/1000 gal')
                        : '—';
                    var lbTot = kgTotal * 2.20462262185;
                    totalDisp = litrosTotal > 0
                        ? (lbTot < 1 && lbTot > 0
                            ? formatNum(lbTot * 16, 1) + ' oz'
                            : formatNum(lbTot, 2) + ' lb')
                        : '—';
                } else {
                    doseDisp = mlPerM3 > 0
                        ? (kgPerM3 < 1 && kgPerM3 > 0
                            ? formatNum(kgPerM3 * 1000, 0) + ' g/m³'
                            : formatNum(kgPerM3, 2) + ' kg/m³')
                        : '—';
                    totalDisp = litrosTotal > 0
                        ? (kgTotal < 1 && kgTotal > 0
                            ? formatNum(kgTotal * 1000, 0) + ' g'
                            : formatNum(kgTotal, 2) + ' kg')
                        : '—';
                }
                doseLabel = en ? 'Acid (mass) / volume:' : 'Ácido (masa) / volumen:';
                totalLabel = en ? 'Acid (total mass):' : 'Ácido (masa total):';
            } else {
                doseDisp = mlPerM3 > 0
                    ? (isUS ? formatNum(mlPerM3 * 0.128, 2) + ' fl oz/1000 gal' : formatNum(mlPerM3, 2) + ' mL/m³')
                    : '—';
                totalDisp = litrosTotal > 0
                    ? (isUS ? formatNum(litrosTotal * 0.2641720524, 2) + ' US gal' : formatNum(litrosTotal, 2) + ' L')
                    : '—';
                doseLabel = isUS
                    ? (en ? 'Acid dose:' : 'Dosis de ácido:')
                    : (en ? 'mL acid / m³:' : 'mL ácido / m³:');
                totalLabel = isUS
                    ? (en ? 'Acid (total volume):' : 'Ácido (volumen total):')
                    : (en ? 'L acid (total volume):' : 'L ácido (volumen total):');
            }
            var volLabel = isUS
                ? (en ? 'Reference volume (cycle / solution):' : 'Volumen de referencia (ciclo / solución):')
                : (en ? 'Reference volume (cycle / solution):' : 'Volumen de referencia (ciclo / solución):');

            html += '<div class="admin-analysis-group" style="border:2px solid #16a34a;background:#f0fdf4;border-radius:10px;padding:14px;margin-top:16px;">';
            html += '<div class="admin-analysis-group-title" style="color:#166534;">🧪 ' +
                (en ? 'Acid to neutralize HCO₃⁻ and CO₃²⁻' : 'Ácido para neutralizar HCO₃⁻ y CO₃²⁻') + '</div>';
            html += '<p style="font-size:0.85rem;color:#166534;margin:0 0 12px 0;">' +
                (en
                    ? 'Acid meq = (HCO₃⁻ + CO₃²⁻) − target residual meq/L.'
                    : 'Meq ácido = (HCO₃⁻ + CO₃²⁻) − meq/L residual objetivo.') +
                '</p>';
            html += '<div style="display:grid;grid-template-columns:auto 1fr;gap:8px 20px;font-size:0.92rem;">';
            html += '<span>' + (en ? 'Target residual (meq/L):' : 'Residual objetivo (meq/L):') + '</span><span>' + formatNum(residualMeq) + '</span>';
            html += '<span>' + (en ? 'meq/L to neutralize:' : 'Meq/L a neutralizar:') + '</span><span><strong>' + formatNum(meqPerLNeutralizar) + '</strong></span>';
            html += '<span>' + (en ? 'Selected acid:' : 'Ácido seleccionado:') + '</span><span><span style="display:inline-block;padding:4px 10px;border:1px solid #86efac;background:#dcfce7;color:#14532d;border-radius:999px;font-weight:700;">' + escapeHtml(acid ? acid.name : acidId || '—') + '</span></span>';
            if (acid) {
                var densTxt = acid.densityKgL
                    ? (isUS
                        ? formatNum(acid.densityKgL, 3) + ' kg/L (' + formatNum(acid.densityKgL * 8.345404, 2) + ' lb/gal)'
                        : formatNum(acid.densityKgL, 3) + ' kg/L')
                    : '—';
                html += '<span>' + (en ? 'Acid specs:' : 'Especificaciones:') + '</span><span class="notranslate" translate="no">' +
                    escapeHtml((acid.formula || '—') + ' · ' + (acid.purityPct != null ? acid.purityPct + '%' : '—') + ' · ' + densTxt + ' · ' + (acid.meqPerMl != null ? acid.meqPerMl + ' meq/mL' : '—')) +
                    '</span>';
            }
            html += '<span>' + volLabel + '</span><span><span style="display:inline-block;padding:4px 10px;border:1px solid #bbf7d0;background:#f7fee7;color:#166534;border-radius:8px;font-weight:700;">' + escapeHtml(volDisp) + '</span></span>';
            html += '<span>' + doseLabel + '</span><span>' + escapeHtml(doseDisp) + '</span>';
            html += '<span>' + totalLabel + '</span><span><strong>' + escapeHtml(totalDisp) + '</strong></span>';
            html += '</div></div>';
        }
        html += '</div>';
        return html;
    }

    global.NutriPlantRenderAnalysisReport = renderAnalysisReport;
})(typeof window !== 'undefined' ? window : this);
