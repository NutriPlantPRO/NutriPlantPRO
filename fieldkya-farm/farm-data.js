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
    var colsWithAbono =
      'id, unit_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, fx_rate, discounts, gross_income, net_income, amount_collected, collection_status, payment_date, notes';
    var colsBasic =
      'id, unit_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, fx_rate, discounts, gross_income, net_income, collection_status, payment_date, notes';
    async function run(cols) {
      var q = sb
        .from('fieldkya_farm_sales')
        .select(cols)
        .is('deleted_at', null)
        .order('sale_date', { ascending: false });
      if (userId) q = q.eq('user_id', userId);
      return q;
    }
    var res = await run(colsWithAbono);
    if (res.error && /amount_collected/i.test(errMsg(res) || '')) {
      res = await run(colsBasic);
    }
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

  async function updateSale(id, patch) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_sales')
      .update(patch)
      .eq('id', id)
      .select('id')
      .single();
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

  /* ---------- Monitoreo Paso 10 ---------- */

  var FINDING_COLS =
    'id, user_id, activity_id, problem, sector, indicator_id, indicator_kind, unit_type, affected_n, reviewed_n, individuals_n, trap_captures, trap_count, exposure_days, trap_detail, severity_value, severity_scale, sensor_value, sensor_unit, sensor_method, result_value, result_unit, sample_size_note, notes, threshold_id, threshold_value, threshold_value_max, threshold_unit, threshold_condition, threshold_source, alert_level, action_level, threshold_status, sort_order, created_at';

  async function listMonitorIndicators(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_monitor_indicators')
      .select('id, user_id, code, name, kind, unit_label, method_label, sort_order')
      .eq('active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    if (res.error) {
      if (/monitor_indicators|does not exist|schema cache/i.test(errMsg(res) || '')) {
        return { ok: true, data: [], error: 'paso10' };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    var rows = res.data || [];
    if (userId) {
      rows = rows.filter(function (r) {
        return !r.user_id || r.user_id === userId;
      });
    }
    return { ok: true, data: rows };
  }

  async function createMonitorIndicator(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_monitor_indicators')
      .insert(row)
      .select('id, code, name, kind, unit_label, method_label')
      .single();
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function listMonitorThresholds(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_monitor_thresholds')
      .select(
        'id, user_id, crop, problem, indicator_id, indicator_kind, stage, unit_id, method_label, condition, value, value_max, unit_label, alert_value, action_value, source, notes'
      )
      .is('deleted_at', null)
      .order('problem', { ascending: true });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error) {
      if (/monitor_thresholds|does not exist|schema cache/i.test(errMsg(res) || '')) {
        return { ok: true, data: [], error: 'paso10' };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    return { ok: true, data: res.data || [] };
  }

  async function upsertMonitorThreshold(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var payload = Object.assign({}, row);
    var res;
    if (payload.id) {
      var id = payload.id;
      delete payload.id;
      res = await sb
        .from('fieldkya_farm_monitor_thresholds')
        .update(payload)
        .eq('id', id)
        .select('id')
        .single();
    } else {
      res = await sb
        .from('fieldkya_farm_monitor_thresholds')
        .insert(payload)
        .select('id')
        .single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteMonitorThreshold(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_monitor_thresholds')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
  }

  async function listMonitorFindings(opts) {
    opts = opts || {};
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_monitor_findings')
      .select(FINDING_COLS)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    if (opts.activityId) q = q.eq('activity_id', opts.activityId);
    if (opts.userId) q = q.eq('user_id', opts.userId);
    var res = await q;
    if (res.error) {
      if (/monitor_findings|does not exist|schema cache/i.test(errMsg(res) || '')) {
        return { ok: true, data: [], error: 'paso10' };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    return { ok: true, data: res.data || [] };
  }

  async function replaceMonitorFindings(activityId, userId, rows) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var soft = await sb
      .from('fieldkya_farm_monitor_findings')
      .update({ deleted_at: new Date().toISOString() })
      .eq('activity_id', activityId)
      .is('deleted_at', null);
    if (soft.error) {
      if (/monitor_findings|does not exist|schema cache/i.test(errMsg(soft) || '')) {
        return { ok: false, error: 'Corre el SQL Paso 10 (hallazgos).' };
      }
      return { ok: false, error: errMsg(soft) };
    }
    if (!rows || !rows.length) return { ok: true, data: [] };
    var payload = rows.map(function (r, i) {
      var row = Object.assign({}, r, {
        activity_id: activityId,
        user_id: userId,
        sort_order: r.sort_order != null ? r.sort_order : i,
        deleted_at: null
      });
      delete row.id;
      delete row.created_at;
      delete row.updated_at;
      return row;
    });
    var ins = await sb.from('fieldkya_farm_monitor_findings').insert(payload).select(FINDING_COLS);
    if (ins.error) return { ok: false, error: errMsg(ins) };
    return { ok: true, data: ins.data || [] };
  }

  async function listMonitorDecisions(opts) {
    opts = opts || {};
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase' };
    var q = sb
      .from('fieldkya_farm_monitor_decisions')
      .select(
        'id, user_id, finding_id, action, reason, responsible, decision_date, linked_activity_id, notes, created_at'
      )
      .is('deleted_at', null)
      .order('decision_date', { ascending: false });
    if (opts.findingId) q = q.eq('finding_id', opts.findingId);
    if (opts.userId) q = q.eq('user_id', opts.userId);
    var res = await q;
    if (res.error) {
      if (/monitor_decisions|does not exist|schema cache/i.test(errMsg(res) || '')) {
        return { ok: true, data: [], error: 'paso10' };
      }
      return { ok: false, data: [], error: errMsg(res) };
    }
    return { ok: true, data: res.data || [] };
  }

  async function createMonitorDecision(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_monitor_decisions')
      .insert(row)
      .select('id')
      .single();
    if (res.error) {
      if (/monitor_decisions|does not exist|schema cache/i.test(errMsg(res) || '')) {
        return { ok: false, error: 'Corre el SQL Paso 10 (decisiones).' };
      }
      return { ok: false, error: errMsg(res) };
    }
    return { ok: true, data: res.data };
  }

  async function softDeleteMonitorDecision(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_monitor_decisions')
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
    updateSale: updateSale,
    softDeleteSale: softDeleteSale,
    listMonitorIndicators: listMonitorIndicators,
    createMonitorIndicator: createMonitorIndicator,
    listMonitorThresholds: listMonitorThresholds,
    upsertMonitorThreshold: upsertMonitorThreshold,
    softDeleteMonitorThreshold: softDeleteMonitorThreshold,
    listMonitorFindings: listMonitorFindings,
    replaceMonitorFindings: replaceMonitorFindings,
    listMonitorDecisions: listMonitorDecisions,
    createMonitorDecision: createMonitorDecision,
    softDeleteMonitorDecision: softDeleteMonitorDecision
  };
})(window);
