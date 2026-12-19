'use strict';

/**
 * FieldKYA Farm — escritura MCP (suscriptor).
 * user_id forzado. Soft-delete con deleted_at. Validar unit/cycle/category del dueño.
 */

const { createClient } = require('@supabase/supabase-js');
const farmRead = require('./public-mcp-farm');
const guard = require('./public-mcp-guard');

const FARM_APP = farmRead.FARM_APP || 'https://nutriplantpro.com/fieldkya-farm/';
const DELETE_ACTIVITY_PHRASE = 'BORRAR ACTIVIDAD';

const ACTIVITY_STATUSES = {
  draft: true,
  scheduled: true,
  in_progress: true,
  completed: true,
  suspended: true,
  cancelled: true
};

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** text NOT NULL DEFAULT '' — no enviar null (Postgres no aplica DEFAULT si llega null). */
function textOrEmpty(v) {
  if (v == null) return '';
  return String(v).trim();
}

function requireUser(user) {
  const userId = user && user.userId;
  if (!userId) return { ok: false, error: 'Sesión NutriPlant requerida.' };
  return { ok: true, userId: String(userId) };
}

function normalizePhrase(s) {
  return String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function missingFarmTables(errMsg) {
  return /relation|does not exist|schema cache|fieldkya_farm/i.test(String(errMsg || ''));
}

function planMonthFromDate(iso) {
  return String(iso || '').slice(0, 7) || null;
}

async function loadCategories(supabase, userId) {
  const { data, error } = await supabase
    .from('fieldkya_farm_categories')
    .select('id, code, name, color_hex, sort_order, user_id, active')
    .or('user_id.is.null,user_id.eq.' + userId)
    .order('sort_order', { ascending: true })
    .limit(80);
  if (error) {
    const res2 = await supabase
      .from('fieldkya_farm_categories')
      .select('id, code, name, color_hex, sort_order, user_id')
      .is('user_id', null)
      .order('sort_order', { ascending: true });
    if (res2.error) {
      if (missingFarmTables(error.message)) {
        return { ok: false, error: 'Farm no habilitado (faltan tablas). Abre ' + FARM_APP, tables_missing: true };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true, rows: res2.data || [] };
  }
  return {
    ok: true,
    rows: (data || []).filter(function (c) {
      return c.active !== false;
    })
  };
}

async function listMyFarmCategories(user) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const cats = await loadCategories(supabase, gate.userId);
  if (!cats.ok) return cats;
  return {
    ok: true,
    count: cats.rows.length,
    categories: cats.rows.map(function (c) {
      return {
        id: c.id,
        code: c.code,
        name: c.name,
        system: c.user_id == null
      };
    }),
    note: 'Usa category_code al crear actividades (irrigation, fertilization, phytosanitary, cultural, monitoring, harvest, labor, other).'
  };
}

async function listMyFarmCycles(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  let q = supabase
    .from('fieldkya_farm_cycles')
    .select('id, unit_id, name, crop, started_on, ended_on, status, notes, updated_at')
    .eq('user_id', gate.userId)
    .is('deleted_at', null)
    .order('started_on', { ascending: false })
    .limit(80);
  if (params && params.unit_id) q = q.eq('unit_id', String(params.unit_id));
  if (params && params.status) q = q.eq('status', String(params.status));

  const { data, error } = await q;
  if (error) {
    if (missingFarmTables(error.message) || /does not exist|schema cache/i.test(error.message || '')) {
      return { ok: true, count: 0, cycles: [], paso12: false, note: 'Tabla de ciclos no disponible aún.' };
    }
    return { ok: false, error: error.message };
  }
  return {
    ok: true,
    count: (data || []).length,
    cycles: data || [],
    paso12: true
  };
}

async function assertOwnUnit(supabase, userId, unitId) {
  if (!unitId) return { ok: true, unit: null };
  const { data, error } = await supabase
    .from('fieldkya_farm_units')
    .select('id, title, crop, variety, area_ha, base_currency')
    .eq('id', unitId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'unit_id no encontrado o no te pertenece.' };
  return { ok: true, unit: data };
}

async function assertOwnCycle(supabase, userId, cycleId, unitId) {
  if (!cycleId) return { ok: true, cycle: null };
  let q = supabase
    .from('fieldkya_farm_cycles')
    .select('id, unit_id, status, name')
    .eq('id', String(cycleId))
    .eq('user_id', userId)
    .is('deleted_at', null);
  if (unitId) q = q.eq('unit_id', String(unitId));
  const { data, error } = await q.maybeSingle();
  if (error) {
    if (missingFarmTables(error.message) || /relation|does not exist/i.test(error.message || '')) {
      return { ok: false, error: 'Ciclos Farm no disponibles aún.' };
    }
    return { ok: false, error: error.message };
  }
  if (!data) return { ok: false, error: 'cycle_id no encontrado o no te pertenece.' };
  return { ok: true, cycle: data };
}

async function resolveOpenCycleId(supabase, userId, unitId) {
  if (!unitId) return null;
  const { data, error } = await supabase
    .from('fieldkya_farm_cycles')
    .select('id')
    .eq('user_id', userId)
    .eq('unit_id', unitId)
    .eq('status', 'open')
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !data) return null;
  return data.id;
}

async function resolveCategoryId(supabase, userId, categoryCode, categoryId) {
  const cats = await loadCategories(supabase, userId);
  if (!cats.ok) return cats;
  if (categoryId) {
    const hit = cats.rows.find(function (c) {
      return String(c.id) === String(categoryId);
    });
    if (!hit) return { ok: false, error: 'category_id inválido.' };
    return { ok: true, category: hit };
  }
  const code = String(categoryCode || '').trim().toLowerCase();
  if (!code) return { ok: false, error: 'category_code o category_id requerido.' };
  const hit = cats.rows.find(function (c) {
    return String(c.code || '').toLowerCase() === code;
  });
  if (!hit) {
    return {
      ok: false,
      error: 'category_code desconocido: ' + code,
      known: cats.rows.map(function (c) {
        return c.code;
      })
    };
  }
  return { ok: true, category: hit };
}

async function createFarmUnit(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado (SERVICE_ROLE_KEY).' };

  const title = String((params && params.title) || '').trim();
  if (!title) return { ok: false, error: 'title de la unidad/lote es obligatorio.' };

  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const row = {
    user_id: gate.userId,
    title: title,
    crop: textOrEmpty(params && params.crop),
    variety: textOrEmpty(params && (params.variety || params.variedad)),
    area_ha: params && params.area_ha != null ? Number(params.area_ha) : null,
    base_currency: textOrEmpty((params && params.base_currency) || 'MXN') || 'MXN',
    notes: textOrEmpty(params && params.notes)
  };
  if (row.area_ha != null && isNaN(row.area_ha)) row.area_ha = null;
  if (idem) row.id = guard.uuidFromKey(gate.userId, 'farm_unit:' + idem);

  if (idem) {
    const { data: existing } = await supabase
      .from('fieldkya_farm_units')
      .select('id, title, crop, variety, area_ha, base_currency, notes, created_at')
      .eq('id', row.id)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la unidad (misma idempotency_key). No se duplicó.',
        unit: existing,
        app_url: FARM_APP
      };
    }
  }

  const { data, error } = await supabase
    .from('fieldkya_farm_units')
    .insert(row)
    .select('id, title, crop, variety, area_ha, base_currency, notes, created_at')
    .single();
  if (error) {
    if (missingFarmTables(error.message)) {
      return { ok: false, error: 'Farm no habilitado. Abre ' + FARM_APP, tables_missing: true };
    }
    if (idem && /duplicate|unique|23505/i.test(error.message || '')) {
      const { data: again } = await supabase
        .from('fieldkya_farm_units')
        .select('id, title, crop, variety, area_ha, base_currency, notes, created_at')
        .eq('id', row.id)
        .eq('user_id', gate.userId)
        .maybeSingle();
      if (again) {
        return {
          ok: true,
          created: false,
          idempotent: true,
          message: 'Ya existía la unidad (misma idempotency_key). No se duplicó.',
          unit: again,
          app_url: FARM_APP
        };
      }
    }
    return { ok: false, error: error.message };
  }
  return {
    ok: true,
    created: true,
    message: 'Quedó guardada la unidad Farm «' + data.title + '».',
    unit: data,
    app_url: FARM_APP
  };
}

async function createFarmActivity(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  const title = String((params && params.title) || '').trim();
  if (!title) return { ok: false, error: 'title de la actividad es obligatorio.' };
  const activityDate = String((params && params.activity_date) || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(activityDate)) {
    return { ok: false, error: 'activity_date YYYY-MM-DD obligatorio.' };
  }

  const unitId = params && params.unit_id ? String(params.unit_id) : null;
  const unitCheck = await assertOwnUnit(supabase, gate.userId, unitId);
  if (!unitCheck.ok) return unitCheck;

  const cat = await resolveCategoryId(
    supabase,
    gate.userId,
    params && (params.category_code || params.rubro),
    params && params.category_id
  );
  if (!cat.ok) return cat;

  let status = String((params && params.status) || 'completed').trim();
  if (!ACTIVITY_STATUSES[status]) {
    return {
      ok: false,
      error: 'status inválido. Usa: draft|scheduled|in_progress|completed|suspended|cancelled'
    };
  }
  const priority = String((params && params.priority) || 'normal').trim() || 'normal';
  if (!{ low: 1, normal: 1, high: 1, urgent: 1 }[priority]) {
    return { ok: false, error: 'priority inválida. Usa: low|normal|high|urgent' };
  }

  let cycleId = null;
  if (params && params.cycle_id) {
    const cyc = await assertOwnCycle(supabase, gate.userId, params.cycle_id, unitId);
    if (!cyc.ok) return cyc;
    cycleId = cyc.cycle.id;
  } else {
    cycleId = await resolveOpenCycleId(supabase, gate.userId, unitId);
  }

  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const row = {
    user_id: gate.userId,
    unit_id: unitId,
    cycle_id: cycleId || null,
    category_id: cat.category.id,
    title: title,
    description: textOrEmpty(params && params.description),
    activity_date: activityDate,
    activity_time: params && params.activity_time ? String(params.activity_time).slice(0, 8) : null,
    status: status,
    priority: priority,
    cost_total: params && params.cost_total != null ? Number(params.cost_total) : null,
    cost_currency: textOrEmpty((params && params.cost_currency) || 'MXN') || 'MXN',
    plan_month: planMonthFromDate(activityDate) || '',
    follow_up_date: params && params.follow_up_date ? String(params.follow_up_date) : null
  };
  if (row.cost_total != null && isNaN(row.cost_total)) row.cost_total = null;
  if (idem) {
    row.id = guard.uuidFromKey(gate.userId, 'farm_activity:' + idem);
    const { data: existing } = await supabase
      .from('fieldkya_farm_activities')
      .select('id, title, activity_date, status, unit_id, cost_total')
      .eq('id', row.id)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la actividad (misma idempotency_key). No se duplicó.',
        activity: existing
      };
    }
  }

  let res = await supabase
    .from('fieldkya_farm_activities')
    .insert(row)
    .select('id, title, activity_date, status, unit_id, category_id, cost_total, cost_currency, cycle_id')
    .single();
  if (res.error && /cycle_id/i.test(res.error.message || '')) {
    const fallback = Object.assign({}, row);
    delete fallback.cycle_id;
    res = await supabase
      .from('fieldkya_farm_activities')
      .insert(fallback)
      .select('id, title, activity_date, status, unit_id, category_id, cost_total, cost_currency')
      .single();
  }
  if (res.error) {
    if (missingFarmTables(res.error.message)) {
      return { ok: false, error: 'Farm no habilitado. Abre ' + FARM_APP, tables_missing: true };
    }
    if (idem && /duplicate|unique|23505/i.test(res.error.message || '')) {
      const { data: again } = await supabase
        .from('fieldkya_farm_activities')
        .select('id, title, activity_date, status, unit_id, cost_total')
        .eq('id', row.id)
        .eq('user_id', gate.userId)
        .maybeSingle();
      if (again) {
        return {
          ok: true,
          created: false,
          idempotent: true,
          message: 'Ya existía la actividad (misma idempotency_key). No se duplicó.',
          activity: again
        };
      }
    }
    return { ok: false, error: res.error.message };
  }
  return {
    ok: true,
    created: true,
    message: 'Quedó guardada la actividad «' + title + '» (' + cat.category.name + ').',
    activity: res.data,
    category: { id: cat.category.id, code: cat.category.code, name: cat.category.name },
    app_url: FARM_APP
  };
}

async function updateFarmActivity(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  const id = String((params && params.activity_id) || '').trim();
  if (!id) return { ok: false, error: 'activity_id requerido.' };

  const patch = {};
  if (params.title != null) patch.title = String(params.title).trim();
  if (params.description != null) patch.description = textOrEmpty(params.description);
  if (params.status != null) {
    const st = String(params.status).trim();
    if (!ACTIVITY_STATUSES[st]) return { ok: false, error: 'status inválido.' };
    patch.status = st;
  }
  if (params.priority != null) {
    const pr = String(params.priority).trim() || 'normal';
    if (!{ low: 1, normal: 1, high: 1, urgent: 1 }[pr]) {
      return { ok: false, error: 'priority inválida.' };
    }
    patch.priority = pr;
  }
  if (params.cost_total != null) {
    const n = Number(params.cost_total);
    patch.cost_total = isNaN(n) ? null : n;
  }
  if (params.cost_currency != null) patch.cost_currency = textOrEmpty(params.cost_currency) || 'MXN';
  if (params.activity_date != null) {
    patch.activity_date = String(params.activity_date).trim();
    patch.plan_month = planMonthFromDate(patch.activity_date) || '';
  }
  if (params.follow_up_date != null) {
    const fd = String(params.follow_up_date).trim();
    patch.follow_up_date = fd || null;
  }

  if (!Object.keys(patch).length) return { ok: false, error: 'Nada que actualizar.' };

  const { data, error } = await supabase
    .from('fieldkya_farm_activities')
    .update(patch)
    .eq('id', id)
    .eq('user_id', gate.userId)
    .is('deleted_at', null)
    .select('id, title, activity_date, status, unit_id, category_id, cost_total, cost_currency')
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'Actividad no encontrada o no te pertenece.' };
  return {
    ok: true,
    updated: true,
    message: 'Quedó actualizada la actividad «' + (data.title || id) + '».',
    activity: data
  };
}

async function softDeleteFarmActivity(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;

  const id = String((params && params.activity_id) || '').trim();
  if (!id) return { ok: false, error: 'activity_id requerido.' };
  if (normalizePhrase(params && params.confirm_phrase) !== DELETE_ACTIVITY_PHRASE) {
    return {
      ok: false,
      error: 'Confirmación textual requerida. Escribe exactamente: «' + DELETE_ACTIVITY_PHRASE + '».',
      confirm_phrase_required: DELETE_ACTIVITY_PHRASE
    };
  }

  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado (falta SERVICE_ROLE_KEY).' };

  const { data, error } = await supabase
    .from('fieldkya_farm_activities')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', gate.userId)
    .is('deleted_at', null)
    .select('id, title')
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'Actividad no encontrada o ya borrada.' };
  return {
    ok: true,
    deleted: true,
    soft_delete: true,
    message: 'Actividad «' + (data.title || id) + '» marcada como borrada.',
    activity_id: data.id
  };
}

async function createFarmSupply(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  const name = String((params && params.name) || '').trim();
  if (!name) return { ok: false, error: 'name del insumo es obligatorio.' };

  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const row = {
    user_id: gate.userId,
    name: name,
    brand: textOrEmpty(params && params.brand),
    category: textOrEmpty((params && params.category) || 'product') || 'product',
    presentation: textOrEmpty(params && params.presentation),
    quote_unit: textOrEmpty(params && params.quote_unit),
    price_package_qty: params && params.price_package_qty != null ? Number(params.price_package_qty) : null,
    price: params && params.price != null ? Number(params.price) : null,
    price_currency: textOrEmpty((params && params.price_currency) || 'MXN') || 'MXN',
    notes: textOrEmpty(params && params.notes)
  };
  if (idem) {
    row.id = guard.uuidFromKey(gate.userId, 'farm_supply:' + idem);
    const { data: existing } = await supabase
      .from('fieldkya_farm_supplies')
      .select('id, name, brand, category, price, price_currency, presentation')
      .eq('id', row.id)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía el insumo (misma idempotency_key). No se duplicó.',
        supply: existing
      };
    }
  }

  let res = await supabase
    .from('fieldkya_farm_supplies')
    .insert(row)
    .select('id, name, brand, category, price, price_currency, presentation')
    .single();
  if (res.error && /price_package_qty|column|schema cache/i.test(res.error.message || '')) {
    const fallback = Object.assign({}, row);
    delete fallback.price_package_qty;
    res = await supabase
      .from('fieldkya_farm_supplies')
      .insert(fallback)
      .select('id, name, brand, category, price, price_currency, presentation')
      .single();
  }
  if (res.error) return { ok: false, error: res.error.message };
  return {
    ok: true,
    created: true,
    message: 'Quedó guardado el insumo «' + name + '».',
    supply: res.data
  };
}

async function createFarmHarvest(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  const harvestDate = String((params && params.harvest_date) || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(harvestDate)) {
    return { ok: false, error: 'harvest_date YYYY-MM-DD obligatorio.' };
  }
  const unitId = params && params.unit_id ? String(params.unit_id) : null;
  const unitCheck = await assertOwnUnit(supabase, gate.userId, unitId);
  if (!unitCheck.ok) return unitCheck;

  let cycleId = null;
  if (params && params.cycle_id) {
    const cyc = await assertOwnCycle(supabase, gate.userId, params.cycle_id, unitId);
    if (!cyc.ok) return cyc;
    cycleId = cyc.cycle.id;
  } else {
    cycleId = await resolveOpenCycleId(supabase, gate.userId, unitId);
  }

  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const row = {
    user_id: gate.userId,
    unit_id: unitId,
    cycle_id: cycleId || null,
    harvest_date: harvestDate,
    crop: textOrEmpty((params && params.crop) || (unitCheck.unit && unitCheck.unit.crop)),
    variety: textOrEmpty(params && params.variety),
    cut_number: params && params.cut_number != null ? Number(params.cut_number) : null,
    area_ha: params && params.area_ha != null ? Number(params.area_ha) : null,
    kg: params && params.kg != null ? Number(params.kg) : null,
    boxes: params && params.boxes != null ? Number(params.boxes) : null,
    quality: textOrEmpty(params && params.quality),
    discard_kg: params && params.discard_kg != null ? Number(params.discard_kg) : null,
    destination: textOrEmpty(params && params.destination),
    cost_harvest: params && params.cost_harvest != null ? Number(params.cost_harvest) : null,
    cost_currency: textOrEmpty((params && params.cost_currency) || 'MXN') || 'MXN',
    notes: textOrEmpty(params && params.notes)
  };
  if (idem) {
    row.id = guard.uuidFromKey(gate.userId, 'farm_harvest:' + idem);
    const { data: existing } = await supabase
      .from('fieldkya_farm_harvests')
      .select('id, harvest_date, unit_id, kg, crop, cost_harvest')
      .eq('id', row.id)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la cosecha (misma idempotency_key). No se duplicó.',
        harvest: existing
      };
    }
  }

  let res = await supabase
    .from('fieldkya_farm_harvests')
    .insert(row)
    .select('id, harvest_date, unit_id, kg, crop, cost_harvest')
    .single();
  if (res.error && /cycle_id/i.test(res.error.message || '')) {
    const fallback = Object.assign({}, row);
    delete fallback.cycle_id;
    res = await supabase
      .from('fieldkya_farm_harvests')
      .insert(fallback)
      .select('id, harvest_date, unit_id, kg, crop, cost_harvest')
      .single();
  }
  if (res.error) return { ok: false, error: res.error.message };
  return {
    ok: true,
    created: true,
    message: 'Quedó guardada la cosecha del ' + harvestDate + '.',
    harvest: res.data
  };
}

function resolveSaleCollection(params, netIncome) {
  const status = String((params && params.collection_status) || 'pending').trim() || 'pending';
  let collected = params && params.amount_collected != null ? Number(params.amount_collected) : null;
  if (status === 'collected') {
    if (collected == null || isNaN(collected)) collected = netIncome;
  } else if (status === 'pending' || status === 'cancelled') {
    if (collected == null || isNaN(collected)) collected = 0;
  }
  if (collected != null && !isNaN(collected) && netIncome > 0) {
    collected = Math.min(collected, netIncome);
  }
  return { collection_status: status, amount_collected: collected };
}

async function createFarmSale(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };

  const saleDate = String((params && params.sale_date) || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) {
    return { ok: false, error: 'sale_date YYYY-MM-DD obligatorio.' };
  }
  const unitId = params && params.unit_id ? String(params.unit_id) : null;
  const unitCheck = await assertOwnUnit(supabase, gate.userId, unitId);
  if (!unitCheck.ok) return unitCheck;

  const qty = params && params.quantity_kg != null ? Number(params.quantity_kg) : null;
  const price = params && params.unit_price != null ? Number(params.unit_price) : null;
  const discounts = params && params.discounts != null ? Number(params.discounts) : 0;
  let gross = params && params.gross_income != null ? Number(params.gross_income) : null;
  if ((gross == null || isNaN(gross)) && qty != null && price != null && !isNaN(qty) && !isNaN(price)) {
    gross = qty * price;
  }
  if (gross == null || isNaN(gross)) gross = 0;
  const net = Math.max(0, gross - (isNaN(discounts) ? 0 : discounts));
  const coll = resolveSaleCollection(params || {}, net);
  const collOk = { pending: 1, partial: 1, collected: 1, cancelled: 1 };
  if (!collOk[coll.collection_status]) {
    return { ok: false, error: 'collection_status inválido. Usa: pending|partial|collected|cancelled' };
  }
  let cycleId = null;
  if (params && params.cycle_id) {
    const cyc = await assertOwnCycle(supabase, gate.userId, params.cycle_id, unitId);
    if (!cyc.ok) return cyc;
    cycleId = cyc.cycle.id;
  } else {
    cycleId = await resolveOpenCycleId(supabase, gate.userId, unitId);
  }

  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const row = {
    user_id: gate.userId,
    unit_id: unitId,
    cycle_id: cycleId || null,
    sale_date: saleDate,
    crop: textOrEmpty((params && params.crop) || (unitCheck.unit && unitCheck.unit.crop)),
    variety: textOrEmpty(params && params.variety),
    buyer: textOrEmpty(params && params.buyer),
    quantity_kg: qty,
    unit_price: price,
    currency: textOrEmpty((params && params.currency) || 'MXN') || 'MXN',
    discounts: isNaN(discounts) ? 0 : discounts,
    gross_income: gross,
    net_income: net,
    amount_collected: coll.amount_collected,
    collection_status: coll.collection_status,
    payment_date: params && params.payment_date ? String(params.payment_date) : null,
    notes: textOrEmpty(params && params.notes)
  };
  if (idem) {
    row.id = guard.uuidFromKey(gate.userId, 'farm_sale:' + idem);
    const { data: existing } = await supabase
      .from('fieldkya_farm_sales')
      .select('id, sale_date, unit_id, net_income, amount_collected, collection_status, buyer')
      .eq('id', row.id)
      .eq('user_id', gate.userId)
      .maybeSingle();
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la venta (misma idempotency_key). No se duplicó.',
        sale: existing
      };
    }
  }

  let res = await supabase
    .from('fieldkya_farm_sales')
    .insert(row)
    .select('id, sale_date, unit_id, net_income, amount_collected, collection_status, buyer')
    .single();
  if (res.error && /cycle_id/i.test(res.error.message || '')) {
    const fallback = Object.assign({}, row);
    delete fallback.cycle_id;
    res = await supabase
      .from('fieldkya_farm_sales')
      .insert(fallback)
      .select('id, sale_date, unit_id, net_income, amount_collected, collection_status, buyer')
      .single();
  }
  if (res.error && /amount_collected/i.test(res.error.message || '')) {
    const fallback = Object.assign({}, row);
    delete fallback.amount_collected;
    delete fallback.cycle_id;
    res = await supabase
      .from('fieldkya_farm_sales')
      .insert(fallback)
      .select('id, sale_date, unit_id, net_income, collection_status, buyer')
      .single();
  }
  if (res.error) return { ok: false, error: res.error.message };
  return {
    ok: true,
    created: true,
    message: 'Quedó guardada la venta del ' + saleDate + '.',
    sale: res.data
  };
}

module.exports = {
  listMyFarmCategories,
  listMyFarmCycles,
  createFarmUnit,
  createFarmActivity,
  updateFarmActivity,
  softDeleteFarmActivity,
  createFarmSupply,
  createFarmHarvest,
  createFarmSale,
  DELETE_ACTIVITY_PHRASE
};
