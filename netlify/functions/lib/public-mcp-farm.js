'use strict';

/**
 * FieldKYA Farm — lectura MCP (suscriptor + admin).
 * Solo lectura. Filtra siempre por user_id. Soft-delete: deleted_at IS NULL.
 * Las unidades de Farm NO son projects de nutrición PRO.
 */

const { createClient } = require('@supabase/supabase-js');

const SITE = 'https://nutriplantpro.com';
const FARM_APP = SITE + '/fieldkya-farm/';

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function requireUser(user) {
  const userId = user && user.userId;
  if (!userId) return { ok: false, error: 'Sesión NutriPlant requerida.' };
  return { ok: true, userId: String(userId) };
}

function clampLimit(n, def, max) {
  const v = Number(n);
  if (isNaN(v) || v < 1) return def;
  return Math.min(Math.floor(v), max);
}

function monthOf(iso) {
  return String(iso || '').slice(0, 7);
}

function inFilters(row, dateField, params) {
  if (!params) return true;
  if (params.unit_id && String(row.unit_id || '') !== String(params.unit_id)) return false;
  if (params.month) {
    const m = String(params.month).slice(0, 7);
    if (monthOf(row[dateField]) !== m) return false;
  }
  if (params.status && String(row.status || '') !== String(params.status)) return false;
  if (params.q) {
    const q = String(params.q).toLowerCase();
    const hay = [row.title, row.description, row.crop, row.buyer, row.name, row.brand]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function unitTitleMap(units) {
  const map = { '': 'General' };
  (units || []).forEach(function (u) {
    map[u.id] = u.title || 'Lote';
  });
  return map;
}

function catNameMap(cats) {
  const map = {};
  (cats || []).forEach(function (c) {
    map[c.id] = c.name || c.code || 'Categoría';
  });
  return map;
}

function missingFarmTables(errMsg) {
  return /relation|does not exist|schema cache|fieldkya_farm/i.test(String(errMsg || ''));
}

async function loadUnits(supabase, userId) {
  const { data, error } = await supabase
    .from('fieldkya_farm_units')
    .select('id, title, crop, variety, area_ha, base_currency, notes, updated_at, created_at')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('title', { ascending: true })
    .limit(120);
  if (error) {
    if (missingFarmTables(error.message)) {
      return {
        ok: false,
        error:
          'FieldKYA Farm aún no está habilitado en esta cuenta (faltan tablas). Corre el SQL Paso 1 en Supabase o abre ' +
          FARM_APP,
        tables_missing: true
      };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, rows: data || [] };
}

async function loadCategories(supabase, userId) {
  const { data, error } = await supabase
    .from('fieldkya_farm_categories')
    .select('id, code, name, color_hex, sort_order, user_id')
    .or('user_id.is.null,user_id.eq.' + userId)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .limit(80);
  if (error) {
    // Compat: si falla el or, intenta solo sistema
    const res2 = await supabase
      .from('fieldkya_farm_categories')
      .select('id, code, name, color_hex, sort_order, user_id')
      .is('user_id', null)
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res2.error) return { ok: false, error: error.message };
    return { ok: true, rows: res2.data || [] };
  }
  return { ok: true, rows: data || [] };
}

async function loadActivities(supabase, userId, limit) {
  const colsWithMon =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, monitor_by, monitor_pest, monitor_population, monitor_threshold, updated_at';
  const colsBasic =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, updated_at';
  let res = await supabase
    .from('fieldkya_farm_activities')
    .select(colsWithMon)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('activity_date', { ascending: false })
    .limit(limit || 200);
  if (res.error && /monitor_|column|schema cache/i.test(res.error.message || '')) {
    res = await supabase
      .from('fieldkya_farm_activities')
      .select(colsBasic)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('activity_date', { ascending: false })
      .limit(limit || 200);
  }
  if (res.error) return { ok: false, error: res.error.message };
  return { ok: true, rows: res.data || [] };
}

async function loadHarvests(supabase, userId, limit) {
  const { data, error } = await supabase
    .from('fieldkya_farm_harvests')
    .select(
      'id, unit_id, harvest_date, crop, variety, cut_number, area_ha, kg, boxes, quality, discard_kg, destination, cost_harvest, cost_currency, notes'
    )
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('harvest_date', { ascending: false })
    .limit(limit || 120);
  if (error) {
    if (/relation|does not exist|schema cache/i.test(error.message || '')) {
      return { ok: true, rows: [], tablesMissing: true };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, rows: data || [] };
}

async function loadSales(supabase, userId, limit) {
  const colsWithAbono =
    'id, unit_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, discounts, gross_income, net_income, amount_collected, collection_status, payment_date, notes';
  const colsBasic =
    'id, unit_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, discounts, gross_income, net_income, collection_status, payment_date, notes';
  let res = await supabase
    .from('fieldkya_farm_sales')
    .select(colsWithAbono)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('sale_date', { ascending: false })
    .limit(limit || 120);
  if (res.error && /amount_collected|column|schema cache/i.test(res.error.message || '')) {
    res = await supabase
      .from('fieldkya_farm_sales')
      .select(colsBasic)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('sale_date', { ascending: false })
      .limit(limit || 120);
  }
  if (res.error) {
    if (/relation|does not exist|schema cache/i.test(res.error.message || '')) {
      return { ok: true, rows: [], tablesMissing: true };
    }
    return { ok: false, error: res.error.message };
  }
  return { ok: true, rows: res.data || [] };
}

function saleCollectedAmount(s) {
  if (!s || s.collection_status === 'cancelled') return 0;
  const net = Number(s.net_income != null ? s.net_income : s.gross_income);
  const netSafe = isNaN(net) ? 0 : net;
  if (s.collection_status === 'collected') {
    const ac = Number(s.amount_collected);
    if (!isNaN(ac) && ac > 0) return netSafe > 0 ? Math.min(ac, netSafe) : ac;
    return netSafe;
  }
  const ac = Number(s.amount_collected);
  if (isNaN(ac) || ac < 0) return 0;
  return netSafe > 0 ? Math.min(ac, netSafe) : ac;
}

async function loadSupplies(supabase, userId) {
  const { data, error } = await supabase
    .from('fieldkya_farm_supplies')
    .select(
      'id, name, brand, category, presentation, price, price_currency, quote_unit, price_package_qty, notes'
    )
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('name', { ascending: true })
    .limit(120);
  if (error) {
    if (/price_package_qty|schema cache|column/i.test(error.message || '')) {
      const res2 = await supabase
        .from('fieldkya_farm_supplies')
        .select('id, name, brand, category, presentation, price, price_currency, quote_unit, notes')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('name', { ascending: true })
        .limit(120);
      if (res2.error) return { ok: false, error: res2.error.message };
      return { ok: true, rows: res2.data || [] };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, rows: data || [] };
}

function isHarvestCategory(catId, catsById) {
  const c = catsById[catId];
  if (!c) return false;
  const code = String(c.code || '').toLowerCase();
  const name = String(c.name || '').toLowerCase();
  return code === 'cosecha' || name.indexOf('cosecha') >= 0 || code === 'harvest';
}

function harvestCostExtra(hars, acts, catsById) {
  let extra = 0;
  (hars || []).forEach(function (h) {
    const cost = Number(h.cost_harvest);
    if (isNaN(cost) || cost <= 0) return;
    const covered = (acts || []).some(function (a) {
      if (!isHarvestCategory(a.category_id, catsById)) return false;
      if (String(a.activity_date || '') !== String(h.harvest_date || '')) return false;
      if (String(a.unit_id || '') !== String(h.unit_id || '')) return false;
      const n = Number(a.cost_total);
      return !isNaN(n) && n > 0;
    });
    if (!covered) extra += cost;
  });
  return extra;
}

function computeSummary(acts, hars, sales, catsById) {
  let activityCost = 0;
  let incomplete = false;
  const byCat = {};
  const byStatus = {};
  (acts || []).forEach(function (a) {
    const n = Number(a.cost_total);
    if (!isNaN(n) && n) {
      activityCost += n;
      const ck = (catsById[a.category_id] && catsById[a.category_id].name) || 'Sin categoría';
      byCat[ck] = (byCat[ck] || 0) + n;
    } else if (a.status === 'completed') {
      incomplete = true;
    }
    const sk = a.status || 'unknown';
    byStatus[sk] = (byStatus[sk] || 0) + 1;
  });
  const harvestExtra = harvestCostExtra(hars, acts, catsById);
  const costSum = activityCost + harvestExtra;
  let kg = 0;
  (hars || []).forEach(function (h) {
    const n = Number(h.kg);
    if (!isNaN(n)) kg += n;
    if (n > 0) {
      const harCost = Number(h.cost_harvest);
      const hasHarCost = !isNaN(harCost) && harCost > 0;
      const covered = (acts || []).some(function (a) {
        return (
          isHarvestCategory(a.category_id, catsById) &&
          String(a.activity_date || '') === String(h.harvest_date || '') &&
          String(a.unit_id || '') === String(h.unit_id || '') &&
          Number(a.cost_total) > 0
        );
      });
      if (!hasHarCost && !covered) incomplete = true;
    }
  });
  let sold = 0;
  let collected = 0;
  (sales || []).forEach(function (s) {
    if (s.collection_status === 'cancelled') return;
    const n = Number(s.net_income != null ? s.net_income : s.gross_income);
    if (isNaN(n)) return;
    sold += n;
    collected += saleCollectedAmount(s);
  });
  const pending = Math.max(0, sold - collected);
  return {
    activities: (acts || []).length,
    harvests: (hars || []).length,
    sales: (sales || []).length,
    kg: Math.round(kg * 1000) / 1000,
    activity_cost: Math.round(activityCost * 100) / 100,
    harvest_cost_extra: Math.round(harvestExtra * 100) / 100,
    cost_total: Math.round(costSum * 100) / 100,
    sold: Math.round(sold * 100) / 100,
    collected: Math.round(collected * 100) / 100,
    pending: Math.round(pending * 100) / 100,
    util_est: Math.round((sold - costSum) * 100) / 100,
    cost_per_kg: kg > 0 ? Math.round((costSum / kg) * 10000) / 10000 : null,
    costs_incomplete: incomplete,
    costs_by_category: byCat,
    activities_by_status: byStatus
  };
}

function mapActivity(a, unitsById, catsById) {
  const out = {
    id: a.id,
    title: a.title || '',
    activity_date: a.activity_date,
    activity_time: a.activity_time ? String(a.activity_time).slice(0, 5) : null,
    status: a.status,
    priority: a.priority || null,
    unit: unitsById[a.unit_id || ''] || (a.unit_id ? 'Lote' : 'General'),
    unit_id: a.unit_id || null,
    category: (catsById[a.category_id] && catsById[a.category_id].name) || null,
    category_code: (catsById[a.category_id] && catsById[a.category_id].code) || null,
    cost_total: a.cost_total,
    cost_currency: a.cost_currency || null,
    description: a.description ? String(a.description).slice(0, 400) : '',
    follow_up_date: a.follow_up_date || null
  };
  if (a.monitor_by || a.monitor_pest || a.monitor_population || a.monitor_threshold) {
    out.monitor = {
      by: a.monitor_by || null,
      pest: a.monitor_pest || null,
      population: a.monitor_population || null,
      threshold: a.monitor_threshold || null
    };
  }
  return out;
}

async function readBundle(supabase, userId, params) {
  const limitActs = clampLimit(params && params.limit, 80, 200);
  const unitsRes = await loadUnits(supabase, userId);
  if (!unitsRes.ok) return unitsRes;
  const catsRes = await loadCategories(supabase, userId);
  if (!catsRes.ok) return catsRes;
  const actsRes = await loadActivities(supabase, userId, 220);
  if (!actsRes.ok) return actsRes;
  const harsRes = await loadHarvests(supabase, userId, 150);
  if (!harsRes.ok) return harsRes;
  const salesRes = await loadSales(supabase, userId, 150);
  if (!salesRes.ok) return salesRes;

  const unitsById = unitTitleMap(unitsRes.rows);
  const catsById = {};
  (catsRes.rows || []).forEach(function (c) {
    catsById[c.id] = c;
  });

  let acts = actsRes.rows || [];
  let hars = harsRes.rows || [];
  let sales = salesRes.rows || [];
  if (params) {
    acts = acts.filter(function (r) {
      return inFilters(r, 'activity_date', params);
    });
    hars = hars.filter(function (r) {
      return inFilters(r, 'harvest_date', params);
    });
    sales = sales.filter(function (r) {
      return inFilters(r, 'sale_date', params);
    });
  }

  return {
    ok: true,
    units: unitsRes.rows,
    categories: catsRes.rows,
    unitsById: unitsById,
    catsById: catsById,
    activities: acts.slice(0, limitActs),
    activities_all_filtered: acts,
    harvests: hars,
    sales: sales,
    tables_missing: !!(harsRes.tablesMissing || salesRes.tablesMissing)
  };
}

/** ——— API pública (user = suscriptor OAuth) ——— */

async function listMyFarmUnits(user) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const unitsRes = await loadUnits(supabase, gate.userId);
  if (!unitsRes.ok) return unitsRes;
  return {
    ok: true,
    product: 'fieldkya_farm',
    note: 'Unidades de producción FieldKYA Farm (no son proyectos de nutrición NutriPlant PRO).',
    app_url: FARM_APP,
    count: unitsRes.rows.length,
    units: unitsRes.rows.map(function (u) {
      return {
        id: u.id,
        title: u.title,
        crop: u.crop || null,
        variety: u.variety || null,
        area_ha: u.area_ha,
        base_currency: u.base_currency || null,
        notes: u.notes ? String(u.notes).slice(0, 240) : '',
        updated_at: u.updated_at
      };
    })
  };
}

async function listMyFarmActivities(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const bundle = await readBundle(supabase, gate.userId, params || {});
  if (!bundle.ok) return bundle;
  return {
    ok: true,
    product: 'fieldkya_farm',
    app_url: FARM_APP,
    filter: {
      unit_id: (params && params.unit_id) || null,
      month: (params && params.month) || null,
      status: (params && params.status) || null,
      q: (params && params.q) || null
    },
    count: bundle.activities.length,
    activities: bundle.activities.map(function (a) {
      return mapActivity(a, bundle.unitsById, bundle.catsById);
    })
  };
}

async function summarizeMyFarm(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const bundle = await readBundle(supabase, gate.userId, params || {});
  if (!bundle.ok) return bundle;
  const summary = computeSummary(
    bundle.activities_all_filtered,
    bundle.harvests,
    bundle.sales,
    bundle.catsById
  );
  return {
    ok: true,
    product: 'fieldkya_farm',
    note:
      'Totales alineados con Producción/Inteligencia de FieldKYA Farm. Utilidad est. = vendido − costos (sin duplicar costo de cosecha si ya está en actividad).',
    app_url: FARM_APP,
    filter: {
      unit_id: (params && params.unit_id) || null,
      month: (params && params.month) || null
    },
    units_count: bundle.units.length,
    summary: summary,
    deep_links: {
      farm_home: FARM_APP,
      produccion: FARM_APP + '#produccion',
      inteligencia: FARM_APP + '#inteligencia'
    }
  };
}

async function listMyFarmHarvests(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const bundle = await readBundle(supabase, gate.userId, params || {});
  if (!bundle.ok) return bundle;
  const limit = clampLimit(params && params.limit, 40, 100);
  return {
    ok: true,
    product: 'fieldkya_farm',
    app_url: FARM_APP,
    count: Math.min(bundle.harvests.length, limit),
    harvests: bundle.harvests.slice(0, limit).map(function (h) {
      return {
        id: h.id,
        harvest_date: h.harvest_date,
        unit: bundle.unitsById[h.unit_id || ''] || (h.unit_id ? 'Lote' : 'General'),
        unit_id: h.unit_id || null,
        crop: h.crop || null,
        kg: h.kg,
        boxes: h.boxes,
        quality: h.quality || null,
        cost_harvest: h.cost_harvest,
        cost_currency: h.cost_currency || null,
        destination: h.destination || null
      };
    })
  };
}

async function listMyFarmSales(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const bundle = await readBundle(supabase, gate.userId, params || {});
  if (!bundle.ok) return bundle;
  const limit = clampLimit(params && params.limit, 40, 100);
  return {
    ok: true,
    product: 'fieldkya_farm',
    app_url: FARM_APP,
    count: Math.min(bundle.sales.length, limit),
    sales: bundle.sales.slice(0, limit).map(function (s) {
      const net = s.net_income != null ? s.net_income : s.gross_income;
      return {
        id: s.id,
        sale_date: s.sale_date,
        unit: bundle.unitsById[s.unit_id || ''] || (s.unit_id ? 'Lote' : 'General'),
        unit_id: s.unit_id || null,
        crop: s.crop || null,
        buyer: s.buyer || null,
        quantity_kg: s.quantity_kg,
        net_income: net,
        amount_collected: saleCollectedAmount(s),
        amount_pending: Math.max(0, (Number(net) || 0) - saleCollectedAmount(s)),
        currency: s.currency || null,
        collection_status: s.collection_status || null,
        payment_date: s.payment_date || null
      };
    })
  };
}

async function listMyFarmMonitorFindings(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const limit = clampLimit(params && params.limit, 60, 120);
  let q = supabase
    .from('fieldkya_farm_monitor_findings')
    .select(
      'id, activity_id, problem, sector, indicator_id, indicator_kind, unit_type, affected_n, reviewed_n, individuals_n, trap_captures, trap_count, exposure_days, severity_value, severity_scale, sensor_value, sensor_unit, sensor_method, result_value, result_unit, sample_size_note, notes, threshold_value, threshold_unit, threshold_condition, threshold_source, threshold_status, created_at'
    )
    .eq('user_id', gate.userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (params && params.activity_id) q = q.eq('activity_id', params.activity_id);
  if (params && params.problem) q = q.ilike('problem', '%' + String(params.problem) + '%');
  const { data, error } = await q;
  if (error) {
    if (/monitor_findings|does not exist|schema cache/i.test(error.message || '')) {
      return {
        ok: true,
        product: 'fieldkya_farm',
        app_url: FARM_APP,
        count: 0,
        findings: [],
        note: 'Paso 10 (hallazgos/umbrales) aún no corrido en Supabase.',
        paso10_missing: true
      };
    }
    return { ok: false, error: error.message };
  }
  const actsRes = await loadActivities(supabase, gate.userId, 220);
  const unitsRes = await loadUnits(supabase, gate.userId);
  const unitsById = unitsRes.ok ? unitTitleMap(unitsRes.rows) : {};
  const actsById = {};
  (actsRes.ok ? actsRes.rows : []).forEach(function (a) {
    actsById[a.id] = a;
  });
  let rows = data || [];
  if (params && params.unit_id) {
    rows = rows.filter(function (f) {
      const a = actsById[f.activity_id];
      return a && String(a.unit_id || '') === String(params.unit_id);
    });
  }
  if (params && params.month) {
    const m = String(params.month).slice(0, 7);
    rows = rows.filter(function (f) {
      const a = actsById[f.activity_id];
      return a && monthOf(a.activity_date) === m;
    });
  }
  if (params && params.threshold_status) {
    rows = rows.filter(function (f) {
      return String(f.threshold_status || '') === String(params.threshold_status);
    });
  }
  return {
    ok: true,
    product: 'fieldkya_farm',
    app_url: FARM_APP + '#monitoreo',
    count: rows.length,
    findings: rows.map(function (f) {
      const a = actsById[f.activity_id] || {};
      return {
        id: f.id,
        activity_id: f.activity_id,
        activity_date: a.activity_date || null,
        activity_title: a.title || null,
        unit: unitsById[a.unit_id || ''] || (a.unit_id ? 'Lote' : 'General'),
        unit_id: a.unit_id || null,
        problem: f.problem || '',
        sector: f.sector || '',
        indicator_kind: f.indicator_kind || null,
        result_value: f.result_value,
        result_unit: f.result_unit || null,
        sample_size_note: f.sample_size_note || null,
        threshold_value: f.threshold_value,
        threshold_unit: f.threshold_unit || null,
        threshold_condition: f.threshold_condition || null,
        threshold_status: f.threshold_status || 'none',
        threshold_source: f.threshold_source || null,
        notes: f.notes || null
      };
    }),
    note:
      'Hallazgos de Monitoreo (Paso 10). Agregar lote por conteos originales, no promediar %. Umbral snapshot = el que se usó al capturar. Decisiones las toma el agrónomo.'
  };
}

async function listMyFarmSupplies(user) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const res = await loadSupplies(supabase, gate.userId);
  if (!res.ok) return res;
  return {
    ok: true,
    product: 'fieldkya_farm',
    app_url: FARM_APP,
    count: res.rows.length,
    supplies: res.rows.map(function (s) {
      const pkg = Number(s.price_package_qty);
      const price = Number(s.price);
      let unit_price = null;
      if (!isNaN(price)) {
        unit_price = pkg > 0 ? Math.round((price / pkg) * 10000) / 10000 : price;
      }
      return {
        id: s.id,
        name: s.name,
        brand: s.brand || null,
        presentation: s.presentation || null,
        quote_unit: s.quote_unit || null,
        price_package: s.price,
        price_package_qty: s.price_package_qty != null ? s.price_package_qty : null,
        unit_price: unit_price,
        price_currency: s.price_currency || null
      };
    })
  };
}

async function farmDeepLinks(user) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  return {
    ok: true,
    product: 'fieldkya_farm',
    deep_links: {
      home: FARM_APP,
      actividades: FARM_APP + '#actividades',
      lotes: FARM_APP + '#unidades',
      insumos: FARM_APP + '#insumos',
      monitoreo: FARM_APP + '#monitoreo',
      cosecha: FARM_APP + '#cosecha',
      inteligencia: FARM_APP + '#inteligencia'
    },
    note: 'FieldKYA Farm usa la misma cuenta NutriPlant PRO. No confundir con proyectos de nutrición (dashboard). Cobranza: vendido ≠ cobrado (abonos/amount_collected). Monitoreo: hallazgos + umbrales (Paso 10).'
  };
}

/**
 * Lectura para Socio Admin: recibe supabase + userId ya resuelto.
 * mode: units | activities | summary | harvests | sales | supplies | overview
 */
async function adminReadFarm(supabase, userId, mode, params) {
  if (!userId) return { ok: false, error: 'user_id requerido.' };
  const fakeUser = { userId: userId };
  const p = params || {};
  if (mode === 'units') return listMyFarmUnits(fakeUser);
  if (mode === 'activities') return listMyFarmActivities(fakeUser, p);
  if (mode === 'summary' || mode === 'overview') {
    const sum = await summarizeMyFarm(fakeUser, p);
    if (!sum.ok) return sum;
    if (mode === 'overview') {
      const units = await listMyFarmUnits(fakeUser);
      return {
        ok: true,
        product: 'fieldkya_farm',
        user_id: userId,
        units: units.ok ? units.units : [],
        summary: sum.summary,
        filter: sum.filter,
        app_url: FARM_APP,
        deep_links: sum.deep_links
      };
    }
    return Object.assign({ user_id: userId }, sum);
  }
  if (mode === 'harvests') return listMyFarmHarvests(fakeUser, p);
  if (mode === 'sales') return listMyFarmSales(fakeUser, p);
  if (mode === 'supplies') return listMyFarmSupplies(fakeUser);
  if (mode === 'monitor_findings' || mode === 'findings') {
    return listMyFarmMonitorFindings(fakeUser, p);
  }
  return { ok: false, error: 'mode Farm desconocido: ' + mode };
}

module.exports = {
  listMyFarmUnits,
  listMyFarmActivities,
  summarizeMyFarm,
  listMyFarmHarvests,
  listMyFarmSales,
  listMyFarmSupplies,
  listMyFarmMonitorFindings,
  farmDeepLinks,
  adminReadFarm,
  computeSummary,
  FARM_APP
};
