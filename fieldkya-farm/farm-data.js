/**
 * FieldKYA Farm — capa de datos (Supabase).
 * Prefijo tablas: fieldkya_farm_*
 */
(function (global) {
  'use strict';

  var CURRENCIES = [
    'MXN', 'USD', 'EUR', 'COP', 'CLP', 'PEN', 'ARS', 'BRL', 'GTQ',
    'CRC', 'HNL', 'NIO', 'PAB', 'DOP', 'UYU', 'BOB', 'PYG', 'CAD', 'GBP'
  ];

  function client() {
    if (typeof global.getSupabaseClient === 'function') {
      var c = global.getSupabaseClient();
      if (c) return c;
    }
    var cfg = global.NUTRIPLANT_SUPABASE;
    if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return null;
    if (!global.supabase || !global.supabase.createClient) return null;
    if (!global._supabaseClient) {
      global._supabaseClient = global.supabase.createClient(cfg.url, cfg.anonKey);
    }
    return global._supabaseClient;
  }

  function errMsg(res, fallback) {
    if (res && res.error) return res.error.message || fallback || 'Error';
    return fallback || 'Error';
  }

  async function seedCategories() {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.rpc('fieldkya_farm_seed_categories_for_user');
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, count: res.data };
  }

  async function listCategories() {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_categories')
      .select('id, user_id, code, name, color_hex, sort_order')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  async function listUnits(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_units')
      .select('id, title, crop, variety, area_ha, base_currency, notes, created_at')
      .is('deleted_at', null)
      .order('title', { ascending: true });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  async function createUnit(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_units').insert(row).select('id').single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function updateUnit(id, row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_units').update(row).eq('id', id).select('id').single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteUnit(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_units')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function listActivities(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_activities')
      .select(
        'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, created_at'
      )
      .is('deleted_at', null)
      .order('activity_date', { ascending: false })
      .order('activity_time', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  async function upsertActivity(row, id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res;
    if (id) {
      res = await sb.from('fieldkya_farm_activities').update(row).eq('id', id).select('id').single();
    } else {
      res = await sb.from('fieldkya_farm_activities').insert(row).select('id').single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteActivity(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_activities')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function listSupplies(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_supplies')
      .select(
        'id, name, brand, category, presentation, price, price_currency, quote_unit, price_package_qty, notes'
      )
      .is('deleted_at', null)
      .order('name', { ascending: true });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) {
      // Compat: sin columna price_package_qty (antes del Paso 4)
      if (/price_package_qty|schema cache|column/i.test(res.error.message || '')) {
        var q2 = sb
          .from('fieldkya_farm_supplies')
          .select('id, name, brand, category, presentation, price, price_currency, quote_unit, notes')
          .is('deleted_at', null)
          .order('name', { ascending: true });
        if (userId) q2 = q2.eq('user_id', userId);
        var res2 = await q2;
        if (res2.error) return { ok: false, data: [], error: errMsg(res2) };
        return { ok: true, data: res2.data || [], packageQtyOk: false };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    return { ok: true, data: res.data || [], packageQtyOk: true };
  }

  async function createSupply(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_supplies').insert(row).select('id').single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteSupply(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_supplies')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function getPrefs(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: null, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_prefs')
      .select('preferred_currency')
      .eq('user_id', userId)
      .maybeSingle();
    if (res.error) return { ok: false, data: null, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function upsertPrefs(userId, preferredCurrency) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_prefs').upsert(
      { user_id: userId, preferred_currency: preferredCurrency },
      { onConflict: 'user_id' }
    );
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function listActivityCosts(activityId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_activity_costs')
      .select('id, activity_id, concept, amount, currency, supply_id, quantity, sort_order')
      .eq('activity_id', activityId)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    if (res.error) {
      if (/quantity|schema cache|column/i.test(res.error.message || '')) {
        var res2 = await sb
          .from('fieldkya_farm_activity_costs')
          .select('id, activity_id, concept, amount, currency, supply_id, sort_order')
          .eq('activity_id', activityId)
          .is('deleted_at', null)
          .order('sort_order', { ascending: true });
        if (res2.error) return { ok: false, data: [], error: errMsg(res2) };
        return { ok: true, data: res2.data || [], quantityOk: false };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    return { ok: true, data: res.data || [], quantityOk: true };
  }

  /** Soft-delete líneas viejas e inserta las nuevas. */
  async function replaceActivityCosts(activityId, userId, lines) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var soft = await sb
      .from('fieldkya_farm_activity_costs')
      .update({ deleted_at: new Date().toISOString() })
      .eq('activity_id', activityId)
      .is('deleted_at', null);
    if (soft.error) return { ok: false, error: errMsg(soft) };
    var rows = (lines || [])
      .filter(function (l) {
        return l && String(l.concept || '').trim() && Number(l.amount) >= 0;
      })
      .map(function (l, i) {
        var row = {
          activity_id: activityId,
          user_id: userId,
          concept: String(l.concept).trim(),
          amount: Number(l.amount) || 0,
          currency: l.currency || 'MXN',
          supply_id: l.supply_id || null,
          sort_order: i * 10
        };
        if (l.quantity != null && l.quantity !== '') row.quantity = Number(l.quantity);
        return row;
      });
    if (!rows.length) return { ok: true, data: [] };
    var ins = await sb.from('fieldkya_farm_activity_costs').insert(rows).select('id');
    if (ins.error) {
      // Compat sin columna quantity
      if (/quantity|schema cache|column/i.test(ins.error.message || '')) {
        var rows2 = rows.map(function (r) {
          var copy = Object.assign({}, r);
          delete copy.quantity;
          return copy;
        });
        var ins2 = await sb.from('fieldkya_farm_activity_costs').insert(rows2).select('id');
        if (ins2.error) return { ok: false, error: errMsg(ins2) };
        return { ok: true, data: ins2.data || [] };
      }
      return { ok: false, error: errMsg(ins) };
    }
    return { ok: true, data: ins.data || [] };
  }

  async function listHarvests(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_harvests')
      .select(
        'id, unit_id, harvest_date, crop, variety, cut_number, area_ha, kg, boxes, quality, discard_kg, destination, cost_harvest, cost_currency, notes'
      )
      .is('deleted_at', null)
      .order('harvest_date', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  async function createHarvest(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_harvests').insert(row).select('id').single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteHarvest(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_harvests')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function listSales(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_sales')
      .select(
        'id, unit_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, fx_rate, discounts, gross_income, net_income, collection_status, payment_date, notes'
      )
      .is('deleted_at', null)
      .order('sale_date', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  async function createSale(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_sales').insert(row).select('id').single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteSale(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_sales')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  global.FieldKYAFarmData = {
    CURRENCIES: CURRENCIES,
    client: client,
    seedCategories: seedCategories,
    listCategories: listCategories,
    listUnits: listUnits,
    createUnit: createUnit,
    updateUnit: updateUnit,
    softDeleteUnit: softDeleteUnit,
    listActivities: listActivities,
    upsertActivity: upsertActivity,
    softDeleteActivity: softDeleteActivity,
    listSupplies: listSupplies,
    createSupply: createSupply,
    softDeleteSupply: softDeleteSupply,
    getPrefs: getPrefs,
    upsertPrefs: upsertPrefs,
    listActivityCosts: listActivityCosts,
    replaceActivityCosts: replaceActivityCosts,
    listHarvests: listHarvests,
    createHarvest: createHarvest,
    softDeleteHarvest: softDeleteHarvest,
    listSales: listSales,
    createSale: createSale,
    softDeleteSale: softDeleteSale
  };
})(window);
