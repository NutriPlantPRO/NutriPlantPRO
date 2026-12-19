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
    if (res.error && /manager_name|variety|schema cache|column/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      if (fallback.manager_name) {
        var enc = 'Encargado: ' + fallback.manager_name;
        fallback.notes = fallback.notes ? enc + '\n' + fallback.notes : enc;
      }
      delete fallback.manager_name;
      if (/variety/i.test(res.error.message || '')) delete fallback.variety;
      res = await sb.from('fieldkya_farm_units').insert(fallback).select('id').single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function updateUnit(id, row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_units').update(row).eq('id', id).select('id').single();
    if (res.error && /manager_name|variety|schema cache|column/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      delete fallback.manager_name;
      if (/variety/i.test(res.error.message || '')) delete fallback.variety;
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
    'id, unit_id, cycle_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, plan_month, plan_week, nature_tag, outcome_positive, outcome_notes, monitor_by, monitor_pest, monitor_population, monitor_threshold, series_id, recur_freq, recur_until, recur_index, created_at';
  var ACT_COLS_PASO11 =
    'id, unit_id, category_id, title, description, activity_date, activity_time, status, priority, cost_total, cost_currency, follow_up_date, plan_month, plan_week, nature_tag, outcome_positive, outcome_notes, monitor_by, monitor_pest, monitor_population, monitor_threshold, series_id, recur_freq, recur_until, recur_index, created_at';
  var ACT_COLS_PASO10 =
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
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var q11 = sb
        .from('fieldkya_farm_activities')
        .select(ACT_COLS_PASO11)
        .is('deleted_at', null)
        .order('activity_date', { ascending: false })
        .order('activity_time', { ascending: false });
      if (userId) q11 = q11.eq('user_id', userId);
      var res11 = await q11;
      if (!res11.error) {
        return {
          ok: true,
          data: res11.data || [],
          paso5Ok: true,
          paso7Ok: true,
          paso11Ok: true,
          paso12Ok: false
        };
      }
      res = res11;
    }
    if (res.error && /series_id|recur_|schema cache|column/i.test(res.error.message || '')) {
      var q10 = sb
        .from('fieldkya_farm_activities')
        .select(ACT_COLS_PASO10)
        .is('deleted_at', null)
        .order('activity_date', { ascending: false })
        .order('activity_time', { ascending: false });
      if (userId) q10 = q10.eq('user_id', userId);
      var res10 = await q10;
      if (res10.error && /monitor_|schema cache|column/i.test(res10.error.message || '')) {
        /* fall through to paso5 path below via recursive-style retry */
      } else if (res10.error && /plan_month|plan_week|nature_tag|outcome_|schema cache|column/i.test(res10.error.message || '')) {
        /* fall */
      } else if (!res10.error) {
        return {
          ok: true,
          data: res10.data || [],
          paso5Ok: true,
          paso7Ok: true,
          paso11Ok: false,
          paso12Ok: false
        };
      }
      res = res10.error ? res : res10;
      if (!res.error) {
        return {
          ok: true,
          data: res.data || [],
          paso5Ok: true,
          paso7Ok: true,
          paso11Ok: false,
          paso12Ok: false
        };
      }
    }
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
        return {
          ok: true,
          data: res2.data || [],
          paso5Ok: false,
          paso7Ok: false,
          paso11Ok: false,
          paso12Ok: false
        };
      }
      if (res7.error) return { ok: false, data: [], error: errMsg(res7) };
      return {
        ok: true,
        data: res7.data || [],
        paso5Ok: true,
        paso7Ok: false,
        paso11Ok: false,
        paso12Ok: false
      };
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
      return {
        ok: true,
        data: resBasic.data || [],
        paso5Ok: false,
        paso7Ok: false,
        paso11Ok: false,
        paso12Ok: false
      };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return {
      ok: true,
      data: res.data || [],
      paso5Ok: true,
      paso7Ok: true,
      paso11Ok: true,
      paso12Ok: true
    };
  }

  function stripPaso12ActivityFields(row) {
    var out = Object.assign({}, row);
    delete out.cycle_id;
    return out;
  }

  function stripPaso11ActivityFields(row) {
    var out = stripPaso12ActivityFields(row);
    delete out.series_id;
    delete out.recur_freq;
    delete out.recur_until;
    delete out.recur_index;
    return out;
  }

  function stripPaso7ActivityFields(row) {
    var out = stripPaso11ActivityFields(row);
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
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var noCycle = stripPaso12ActivityFields(row);
      if (id) {
        res = await sb.from('fieldkya_farm_activities').update(noCycle).eq('id', id).select('id').single();
      } else {
        res = await sb.from('fieldkya_farm_activities').insert(noCycle).select('id').single();
      }
    }
    if (res.error && /series_id|recur_|schema cache|column/i.test(res.error.message || '')) {
      var noRec = stripPaso11ActivityFields(row);
      if (id) {
        res = await sb.from('fieldkya_farm_activities').update(noRec).eq('id', id).select('id').single();
      } else {
        res = await sb.from('fieldkya_farm_activities').insert(noRec).select('id').single();
      }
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

  async function insertActivitiesBulk(rows) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    if (!rows || !rows.length) return { ok: true, data: [] };
    var res = await sb.from('fieldkya_farm_activities').insert(rows).select('id');
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var stripped = (rows || []).map(function (r) {
        return stripPaso12ActivityFields(r);
      });
      res = await sb.from('fieldkya_farm_activities').insert(stripped).select('id');
    }
    if (res.error && /series_id|recur_|schema cache|column/i.test(res.error.message || '')) {
      return { ok: false, error: 'Corre el SQL Paso 11 (recurrencia).', needPaso11: true };
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data || [] };
  }

  /**
   * Cancela futuras pendientes de la serie (no toca hechas ni la del día de corte).
   * fromDateExclusive: YYYY-MM-DD — se cancelan activity_date > esa fecha.
   * opts.ids: ids ya resueltos en cliente (más fiable que solo el filtro por fecha).
   */
  async function cancelSeriesFuture(userId, seriesId, fromDateExclusive, opts) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    if (!seriesId) return { ok: false, error: 'Sin serie.' };
    opts = opts || {};
    var fromDate = fromDateExclusive ? String(fromDateExclusive).slice(0, 10) : '';
    var ids = Array.isArray(opts.ids)
      ? opts.ids.filter(Boolean).map(function (id) {
          return String(id);
        })
      : [];

    if (!ids.length) {
      var sel = sb
        .from('fieldkya_farm_activities')
        .select('id')
        .eq('user_id', userId)
        .eq('series_id', seriesId)
        .in('status', ['draft', 'scheduled', 'in_progress'])
        .is('deleted_at', null);
      if (fromDate) sel = sel.gt('activity_date', fromDate);
      var found = await sel;
      if (found.error && /series_id|schema cache|column/i.test(found.error.message || '')) {
        return { ok: false, error: 'Corre el SQL Paso 11 (recurrencia).', needPaso11: true };
      }
      if (found.error) return { ok: false, error: errMsg(found) };
      ids = (found.data || []).map(function (r) {
        return r.id;
      });
    }

    if (!ids.length) return { ok: true, data: [], count: 0 };

    var patch = { status: 'cancelled', recur_freq: 'none' };
    if (fromDate) patch.recur_until = fromDate;

    var res = await sb
      .from('fieldkya_farm_activities')
      .update(patch)
      .in('id', ids)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .select('id, status');
    if (res.error && /recur_|series_id|schema cache|column/i.test(res.error.message || '')) {
      res = await sb
        .from('fieldkya_farm_activities')
        .update({ status: 'cancelled' })
        .in('id', ids)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .select('id, status');
    }
    if (res.error && /series_id|schema cache|column/i.test(res.error.message || '')) {
      return { ok: false, error: 'Corre el SQL Paso 11 (recurrencia).', needPaso11: true };
    }
    if (res.error) return { ok: false, error: errMsg(res) };

    var updated = res.data || [];
    var okIds = {};
    updated.forEach(function (r) {
      if (r && r.status === 'cancelled') okIds[r.id] = true;
    });
    var missing = ids.filter(function (id) {
      return !okIds[id];
    });
    for (var i = 0; i < missing.length; i += 1) {
      var one = await sb
        .from('fieldkya_farm_activities')
        .update({ status: 'cancelled' })
        .eq('id', missing[i])
        .eq('user_id', userId)
        .select('id, status');
      if (one.error) return { ok: false, error: errMsg(one) };
      var row = one.data && one.data[0];
      if (row && row.status === 'cancelled') {
        updated.push(row);
        okIds[row.id] = true;
      }
    }

    /* Cierra la serie en todos los miembros (hechas / corte / canceladas). */
    if (fromDate) {
      var close = await sb
        .from('fieldkya_farm_activities')
        .update({ recur_freq: 'none', recur_until: fromDate })
        .eq('user_id', userId)
        .eq('series_id', seriesId)
        .is('deleted_at', null);
      if (close.error && !/recur_|series_id|schema cache|column/i.test(close.error.message || '')) {
        return { ok: false, error: errMsg(close) };
      }
    }

    var cancelled = updated.filter(function (r) {
      return r && r.status === 'cancelled';
    });
    return { ok: true, data: cancelled, count: cancelled.length };
  }

  async function updateSeriesFollowing(userId, seriesId, fromDateInclusive, patch) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    if (!seriesId) return { ok: false, error: 'Sin serie.' };
    var res = await sb
      .from('fieldkya_farm_activities')
      .update(patch || {})
      .eq('user_id', userId)
      .eq('series_id', seriesId)
      .gte('activity_date', fromDateInclusive)
      .in('status', ['draft', 'scheduled', 'in_progress'])
      .is('deleted_at', null)
      .select('id, activity_date');
    if (res.error && /series_id|schema cache|column/i.test(res.error.message || '')) {
      return { ok: false, error: 'Corre el SQL Paso 11 (recurrencia).', needPaso11: true };
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data || [] };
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
    var colsWithCycle =
      'id, unit_id, cycle_id, harvest_date, crop, variety, cut_number, area_ha, kg, boxes, quality, discard_kg, destination, cost_harvest, cost_currency, notes';
    var colsBasic =
      'id, unit_id, harvest_date, crop, variety, cut_number, area_ha, kg, boxes, quality, discard_kg, destination, cost_harvest, cost_currency, notes';
    var q = sb
      .from('fieldkya_farm_harvests')
      .select(colsWithCycle)
      .is('deleted_at', null)
      .order('harvest_date', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var q2 = sb
        .from('fieldkya_farm_harvests')
        .select(colsBasic)
        .is('deleted_at', null)
        .order('harvest_date', { ascending: false });
      if (userId) q2 = q2.eq('user_id', userId);
      var res2 = await q2;
      if (res2.error) return { ok: false, data: [], error: errMsg(res2) };
      return { ok: true, data: res2.data || [], paso12Ok: false };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [], paso12Ok: true };
  }

  async function createHarvest(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_harvests').insert(row).select('id').single();
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      delete fallback.cycle_id;
      res = await sb.from('fieldkya_farm_harvests').insert(fallback).select('id').single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function updateHarvest(id, patch) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    if (!id) return { ok: false, error: 'Falta id de cosecha.' };
    var res = await sb
      .from('fieldkya_farm_harvests')
      .update(patch || {})
      .eq('id', id)
      .select('id')
      .single();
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
    var colsWithCycle =
      'id, unit_id, cycle_id, sale_date, crop, variety, buyer, quantity_kg, unit_price, currency, fx_rate, discounts, gross_income, net_income, amount_collected, collection_status, payment_date, notes';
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
    var res = await run(colsWithCycle);
    if (res.error && /cycle_id/i.test(errMsg(res) || '')) {
      res = await run(colsWithAbono);
      if (res.error && /amount_collected/i.test(errMsg(res) || '')) {
        res = await run(colsBasic);
      }
      if (res.error) return { ok: false, data: [], error: errMsg(res) };
      return { ok: true, data: res.data || [], paso12Ok: false };
    }
    if (res.error && /amount_collected/i.test(errMsg(res) || '')) {
      res = await run(colsBasic);
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res) };
    return { ok: true, data: res.data || [], paso12Ok: true };
  }

  async function createSale(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb.from('fieldkya_farm_sales').insert(row).select('id').single();
    if (res.error && /cycle_id/i.test(res.error.message || '')) {
      var fallback = Object.assign({}, row);
      delete fallback.cycle_id;
      res = await sb.from('fieldkya_farm_sales').insert(fallback).select('id').single();
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  /* ---------- Ciclos Paso 12 ---------- */

  async function listCycles(userId) {
    var sb = client();
    if (!sb) return { ok: false, data: [], error: 'Sin Supabase', paso12Ok: false };
    var q = sb
      .from('fieldkya_farm_cycles')
      .select(
        'id, user_id, unit_id, name, crop, started_on, ended_on, status, notes, summary, created_at, updated_at'
      )
      .is('deleted_at', null)
      .order('started_on', { ascending: false });
    if (userId) q = q.eq('user_id', userId);
    var res = await q;
    if (res.error && /relation|does not exist|schema cache/i.test(res.error.message || '')) {
      return { ok: true, data: [], error: 'paso12', paso12Ok: false };
    }
    if (res.error) return { ok: false, data: [], error: errMsg(res), paso12Ok: false };
    return { ok: true, data: res.data || [], paso12Ok: true };
  }

  async function createCycle(row) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_cycles')
      .insert(row)
      .select('id, unit_id, name, status, started_on')
      .single();
    if (res.error && /relation|does not exist|schema cache/i.test(res.error.message || '')) {
      return { ok: false, error: 'Corre el SQL Paso 12 (ciclos).', needPaso12: true };
    }
    if (res.error && /idx_fieldkya_farm_cycles_one_open|unique|duplicate/i.test(res.error.message || '')) {
      return { ok: false, error: 'Ya hay un ciclo abierto en esta unidad. Ciérralo antes de abrir otro.' };
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function updateCycle(id, patch) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    if (!id) return { ok: false, error: 'Falta id de ciclo.' };
    var res = await sb
      .from('fieldkya_farm_cycles')
      .update(patch || {})
      .eq('id', id)
      .select('id, unit_id, name, status, started_on, ended_on, summary')
      .single();
    if (res.error && /idx_fieldkya_farm_cycles_one_open|unique|duplicate/i.test(res.error.message || '')) {
      return { ok: false, error: 'Ya hay un ciclo abierto en esta unidad.' };
    }
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true, data: res.data };
  }

  async function softDeleteCycle(id) {
    var sb = client();
    if (!sb) return { ok: false, error: 'Sin Supabase' };
    var res = await sb
      .from('fieldkya_farm_cycles')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (res.error) return { ok: false, error: errMsg(res) };
    return { ok: true };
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
      .eq('id', id)
      .is('deleted_at', null)
      .select('id');
    if (res.error) return { ok: false, error: errMsg(res) };
    if (!(res.data || []).length) {
      return { ok: false, error: 'No se eliminó la venta (sin filas afectadas).' };
    }
    return { ok: true, data: res.data };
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
    rows = rows || [];
    var keepIds = {};
    rows.forEach(function (r) {
      if (r && r.id) keepIds[String(r.id)] = true;
    });

    var existing = await sb
      .from('fieldkya_farm_monitor_findings')
      .select('id')
      .eq('activity_id', activityId)
      .is('deleted_at', null);
    if (existing.error) {
      if (/monitor_findings|does not exist|schema cache/i.test(errMsg(existing) || '')) {
        return { ok: false, error: 'Corre el SQL Paso 10 (hallazgos).' };
      }
      return { ok: false, error: errMsg(existing) };
    }

    var toSoft = (existing.data || []).filter(function (r) {
      return r && r.id && !keepIds[String(r.id)];
    });
    for (var si = 0; si < toSoft.length; si += 1) {
      var softOne = await sb
        .from('fieldkya_farm_monitor_findings')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', toSoft[si].id)
        .eq('activity_id', activityId)
        .select('id');
      if (softOne.error) return { ok: false, error: errMsg(softOne) };
    }

    if (!rows.length) return { ok: true, data: [] };

    var out = [];
    for (var i = 0; i < rows.length; i += 1) {
      var src = rows[i] || {};
      var row = Object.assign({}, src, {
        activity_id: activityId,
        user_id: userId,
        sort_order: src.sort_order != null ? src.sort_order : i,
        deleted_at: null
      });
      delete row.created_at;
      delete row.updated_at;
      /* "" no es UUID: evita invalid input syntax for type uuid */
      ['id', 'indicator_id', 'threshold_id'].forEach(function (k) {
        if (row[k] === '' || row[k] === undefined) row[k] = null;
      });
      var findId = row.id || null;
      delete row.id;

      if (findId) {
        var up = await sb
          .from('fieldkya_farm_monitor_findings')
          .update(row)
          .eq('id', findId)
          .eq('activity_id', activityId)
          .is('deleted_at', null)
          .select(FINDING_COLS);
        if (up.error) return { ok: false, error: errMsg(up) };
        if (up.data && up.data[0]) {
          out.push(up.data[0]);
          continue;
        }
      }

      var ins = await sb
        .from('fieldkya_farm_monitor_findings')
        .insert(row)
        .select(FINDING_COLS)
        .single();
      if (ins.error) return { ok: false, error: errMsg(ins) };
      if (ins.data) out.push(ins.data);
    }

    /* Verifica que el valor calculado quedó persistido. */
    var verify = await sb
      .from('fieldkya_farm_monitor_findings')
      .select(FINDING_COLS)
      .eq('activity_id', activityId)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    if (verify.error) return { ok: false, error: errMsg(verify) };
    return { ok: true, data: verify.data || out };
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
    row = Object.assign({}, row || {});
    ['finding_id', 'linked_activity_id'].forEach(function (k) {
      if (row[k] === '' || row[k] === undefined) row[k] = null;
    });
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
    listCycles: listCycles,
    createCycle: createCycle,
    updateCycle: updateCycle,
    softDeleteCycle: softDeleteCycle,
    listActivities: listActivities,
    upsertActivity: upsertActivity,
    insertActivitiesBulk: insertActivitiesBulk,
    cancelSeriesFuture: cancelSeriesFuture,
    updateSeriesFollowing: updateSeriesFollowing,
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
    updateHarvest: updateHarvest,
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
