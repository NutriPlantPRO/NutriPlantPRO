/**
 * FieldKYA Farm — capa de datos (Supabase).
 * Prefijo tablas: fieldkya_farm_*
 */
(function (global) {
  'use strict';

  /**
   * Orden de importancia + símbolo para la UI.
   * “Otra…” permite código ISO de 3 letras si falta el país.
   */
  var CURRENCIES = [
    'USD', 'EUR', 'MXN', 'COP', 'PEN',
    'ARS', 'BRL', 'CLP', 'GTQ', 'CRC', 'HNL', 'NIO', 'PAB',
    'DOP', 'UYU', 'BOB', 'PYG', 'CAD', 'GBP'
  ];

  var CURRENCY_LABELS = {
    USD: '$ Dólar (USD)',
    EUR: '€ Euro (EUR)',
    MXN: '$ Peso mexicano (MXN)',
    COP: '$ Peso colombiano (COP)',
    PEN: 'S/ Sol peruano (PEN)',
    ARS: '$ Peso argentino (ARS)',
    BRL: 'R$ Real (BRL)',
    CLP: '$ Peso chileno (CLP)',
    GTQ: 'Q Quetzal (GTQ)',
    CRC: '₡ Colón (CRC)',
    HNL: 'L Lempira (HNL)',
    NIO: 'C$ Córdoba (NIO)',
    PAB: 'B/. Balboa (PAB)',
    DOP: '$ Peso dominicano (DOP)',
    UYU: '$ Peso uruguayo (UYU)',
    BOB: 'Bs Boliviano (BOB)',
    PYG: '₲ Guaraní (PYG)',
    CAD: '$ Dólar canadiense (CAD)',
    GBP: '£ Libra (GBP)'
  };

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
    var cols =
      'id, title, crop, variety, area_ha, base_currency, notes, manager_name, created_at';
    var q = sb
      .from('fieldkya_farm_units')
      .select(cols)
      .is('deleted_at', null)
      .order('title', { ascending: true });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error && /manager_name|schema cache|column/i.test(res.error.message || '')) {
      var q2 = sb
        .from('fieldkya_farm_units')
        .select('id, title, crop, variety, area_ha, base_currency, notes, created_at')
        .is('deleted_at', null)
        .order('title', { ascending: true });
      if (userId) q2 = q2.eq('user_id', userId);
      var res2 = await q2;
      if (res2.error) return { ok: false, data: [], error: errMsg(res2) };
      return { ok: true, data: res2.data || [], managerOk: false };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [], managerOk: true };
  }

  async function createUnit(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_units').insert(row).select('id').single();
    if (res.error && /manager_name|schema cache|column/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      if (fallback.manager_name) {
        var enc = 'Encargado: ' + fallback.manager_name;
        fallback.notes = fallback.notes ? enc + '\n' + fallback.notes : enc;
      }
      delete fallback.manager_name;
      res = await sb.from('fieldkya_farm_units').insert(fallback).select('id').single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function updateUnit(id, row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_units').update(row).eq('id', id).select('id').single();
    if (res.error && /manager_name|schema cache|column/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      delete fallback.manager_name;
      res = await sb.from('fieldkya_farm_units').update(fallback).eq('id', id).select('id').single();
    }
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

  var ACT_COLS_FULL =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, plan_month, plan_week, nature_tag, outcome_positive, outcome_notes, monitor_by, monitor_pest, monitor_population, monitor_threshold, created_at';
  var ACT_COLS_PASO5 =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, plan_month, plan_week, nature_tag, outcome_positive, outcome_notes, created_at';
  var ACT_COLS_BASIC =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, created_at';

  async function listActivities(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_activities')
      .select(ACT_COLS_FULL)
      .is('deleted_at', null)
      .order('activity_date', { ascending: false })
      .order('activity_time', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error && /monitor_|schema cache|column/i.test(res.error.message || '')) {
      var q7 = sb
        .from('fieldkya_farm_activities')
        .select(ACT_COLS_PASO5)
        .is('deleted_at', null)
        .order('activity_date', { ascending: false })
        .order('activity_time', { ascending: false });
      if (userId) q7 = q7.eq('user_id', userId);
      var res7 = await q7;
      if (res7.error && /plan_month|plan_week|nature_tag|outcome_|schema cache|column/i.test(res7.error.message || '')) {
        var q2 = sb
          .from('fieldkya_farm_activities')
          .select(ACT_COLS_BASIC)
          .is('deleted_at', null)
          .order('activity_date', { ascending: false })
          .order('activity_time', { ascending: false });
        if (userId) q2 = q2.eq('user_id', userId);
        var res2 = await q2;
        if (res2.error) return { ok: false, data: [], error: errMsg(res2) };
        return { ok: true, data: res2.data || [], paso5Ok: false, paso7Ok: false };
      }
      if (res7.error) return { ok: false, data: [], error: errMsg(res7) };
      return { ok: true, data: res7.data || [], paso5Ok: true, paso7Ok: false };
    }
    if (res.error && /plan_month|plan_week|nature_tag|outcome_|schema cache|column/i.test(res.error.message || '')) {
      var qBasic = sb
        .from('fieldkya_farm_activities')
        .select(ACT_COLS_BASIC)
        .is('deleted_at', null)
        .order('activity_date', { ascending: false })
        .order('activity_time', { ascending: false });
      if (userId) qBasic = qBasic.eq('user_id', userId);
      var resBasic = await qBasic;
      if (resBasic.error) return { ok: false, data: [], error: errMsg(resBasic) };
      return { ok: true, data: resBasic.data || [], paso5Ok: false, paso7Ok: false };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [], paso5Ok: true, paso7Ok: true };
  }

  function stripPaso7ActivityFields(row) {
    var out = Object.assign({}, row);
    delete out.monitor_by;
    delete out.monitor_pest;
    delete out.monitor_population;
    delete out.monitor_threshold;
    return out;
  }

  function stripPaso5ActivityFields(row) {
    var out = stripPaso7ActivityFields(row);
    delete out.plan_month;
    delete out.plan_week;
    delete out.nature_tag;
    delete out.outcome_positive;
    delete out.outcome_notes;
    return out;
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
    if (res.error && /monitor_|schema cache|column/i.test(res.error.message || '')) {
      var noMon = stripPaso7ActivityFields(row);
      if (id) {
        res = await sb.from('fieldkya_farm_activities').update(noMon).eq('id', id).select('id').single();
      } else {
        res = await sb.from('fieldkya_farm_activities').insert(noMon).select('id').single();
      }
    }
    if (res.error && /plan_month|plan_week|nature_tag|outcome_|schema cache|column/i.test(res.error.message || '')) {
      var fallback = stripPaso5ActivityFields(row);
      if (id) {
        res = await sb.from('fieldkya_farm_activities').update(fallback).eq('id', id).select('id').single();
      } else {
        res = await sb.from('fieldkya_farm_activities').insert(fallback).select('id').single();
      }
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function listActivityTitles(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_activity_titles')
      .select('id, category_id, title, created_at')
      .is('deleted_at', null)
      .order('title', { ascending: true });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error && /relation|does not exist|schema cache/i.test(res.error.message || '')) {
      return { ok: true, data: [], titlesOk: false };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [], titlesOk: true };
  }

  async function createActivityTitle(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_activity_titles').insert(row).select('id, title, category_id').single();
    if (res.error && /relation|does not exist|schema cache/i.test(res.error.message || '')) {
      return { ok: false, error: 'Corre el SQL Paso 5 (títulos de actividad).', titlesOk: false };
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

  async function updateSupply(id, patch) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_supplies').update(patch).eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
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
      .select('preferred_currency, favorite_currencies')
      .eq('user_id', userId)
      .maybeSingle();
    if (res.error && /favorite_currencies|schema cache|column/i.test(res.error.message || '')) {
      var res2 = await sb
        .from('fieldkya_farm_prefs')
        .select('preferred_currency')
        .eq('user_id', userId)
        .maybeSingle();
      if (res2.error) return { ok: false, data: null, error: errMsg(res2) };
      return { ok: true, data: res2.data, paso8Ok: false };
    }
    if (res.error) return { ok: false, data: null, error: errMsg(res) };
    return { ok: true, data: res.data, paso8Ok: true };
  }

  async function upsertPrefs(userId, preferredCurrency, favoriteCurrencies) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var row = {
      user_id: userId,
      preferred_currency: preferredCurrency
    };
    if (favoriteCurrencies != null) {
      row.favorite_currencies = String(favoriteCurrencies || '');
    }
    var res = await sb.from('fieldkya_farm_prefs').upsert(row, { onConflict: 'user_id' });
    if (res.error && /favorite_currencies|schema cache|column/i.test(res.error.message || '')) {
      res = await sb.from('fieldkya_farm_prefs').upsert(
        { user_id: userId, preferred_currency: preferredCurrency },
        { onConflict: 'user_id' }
      );
    }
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
    CURRENCY_LABELS: CURRENCY_LABELS,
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
    listActivityTitles: listActivityTitles,
    createActivityTitle: createActivityTitle,
    listSupplies: listSupplies,
    createSupply: createSupply,
    updateSupply: updateSupply,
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
