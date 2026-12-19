'use strict';

/**
 * Ionómetro PRO — lectura/escritura en profiles.ionometro_seguimientos (cuenta, no proyecto).
 */

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const guard = require('./public-mcp-guard');

const SAMPLES = {
  solution: true,
  paste: true,
  extract21: true,
  petiole: true,
  foliar: true,
  sap: true,
  root: true
};

const DEFAULT_FORMS = { no3: 'NO3', p: 'PO4', so4: 'SO4', nh4: 'NH4' };

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function requireUser(user) {
  const userId = user && user.userId;
  if (!userId) return { ok: false, error: 'Sesión NutriPlant requerida.' };
  return { ok: true, userId: String(userId) };
}

function emptyBucket() {
  return { version: 1, updatedAt: Date.now(), activeId: null, tables: [] };
}

function normalizeBucket(raw) {
  if (!raw || typeof raw !== 'object') return emptyBucket();
  const tables = Array.isArray(raw.tables) ? raw.tables : [];
  return {
    version: 1,
    updatedAt: Number(raw.updatedAt) || Date.now(),
    activeId: raw.activeId || (tables[0] && tables[0].id) || null,
    tables: tables
  };
}

function newId(prefix) {
  return prefix + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex');
}

function strPpm(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'object') return '';
  const s = String(v).trim();
  if (!s) return '';
  if (!/^-?\d+(\.\d+)?$/.test(s)) return '';
  return s;
}

async function loadBucket(userId) {
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const { data, error } = await supabase
    .from('profiles')
    .select('id, ionometro_seguimientos')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  if (!data) return { ok: false, error: 'Perfil no encontrado.' };
  return { ok: true, supabase: supabase, bucket: normalizeBucket(data.ionometro_seguimientos) };
}

async function saveBucket(supabase, userId, bucket) {
  const next = normalizeBucket(bucket);
  next.updatedAt = Date.now();
  const sizeCheck = guard.assertPayloadSize(next, 'ionometro_seguimientos');
  if (!sizeCheck.ok) return sizeCheck;
  const { error } = await supabase
    .from('profiles')
    .update({ ionometro_seguimientos: next })
    .eq('id', userId);
  if (error) return { ok: false, error: 'update ionometro: ' + error.message };
  return { ok: true, bucket: next };
}

function tableSummary(t) {
  return {
    id: t.id,
    title: t.title || 'Seguimiento',
    sample: t.sample || 'solution',
    forms: t.forms || DEFAULT_FORMS,
    readings_count: Array.isArray(t.rows) ? t.rows.length : 0
  };
}

async function listMyIonometroTables(user) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadBucket(gate.userId);
  if (!loaded.ok) return loaded;
  return {
    ok: true,
    product: 'ionometro_seguimiento',
    scope: 'account',
    note: 'Tablas en la cuenta PRO (profiles.ionometro_seguimientos), no dentro del proyecto de nutrición.',
    active_id: loaded.bucket.activeId,
    updated_at: loaded.bucket.updatedAt,
    count: loaded.bucket.tables.length,
    tables: loaded.bucket.tables.map(tableSummary)
  };
}

async function createIonometroTable(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadBucket(gate.userId);
  if (!loaded.ok) return loaded;

  const title = String((params && params.title) || 'Seguimiento').trim().slice(0, 120) || 'Seguimiento';
  let sample = String((params && params.sample) || 'solution').trim();
  if (!SAMPLES[sample]) sample = 'solution';
  const forms = Object.assign({}, DEFAULT_FORMS, (params && params.forms) || {});
  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  const id = idem ? guard.ionIdFromKey('ion_', gate.userId, idem) : newId('ion_');
  if (idem) {
    const existing = loaded.bucket.tables.find(function (t) {
      return t && String(t.id) === id;
    });
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la tabla (misma idempotency_key). No se duplicó.',
        table: tableSummary(existing)
      };
    }
  }
  const table = {
    id: id,
    title: title,
    sample: sample,
    refBands: null,
    forms: forms,
    rows: []
  };
  const bucket = loaded.bucket;
  bucket.tables.push(table);
  bucket.activeId = id;
  const saved = await saveBucket(loaded.supabase, gate.userId, bucket);
  if (!saved.ok) return saved;
  return {
    ok: true,
    created: true,
    message: 'Quedó creada la tabla de ionómetro «' + title + '».',
    table: tableSummary(table)
  };
}

async function updateIonometroTableMeta(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadBucket(gate.userId);
  if (!loaded.ok) return loaded;

  const tableId = String((params && params.table_id) || '').trim();
  if (!tableId) return { ok: false, error: 'table_id requerido.' };
  const table = loaded.bucket.tables.find(function (t) {
    return t && String(t.id) === tableId;
  });
  if (!table) return { ok: false, error: 'table_id no encontrado.' };

  if (params.title != null) table.title = String(params.title).trim().slice(0, 120) || table.title;
  if (params.sample != null) {
    const sample = String(params.sample).trim();
    if (!SAMPLES[sample]) return { ok: false, error: 'sample inválido.' };
    table.sample = sample;
  }
  if (params.forms && typeof params.forms === 'object') {
    table.forms = Object.assign({}, table.forms || DEFAULT_FORMS, params.forms);
  }
  if (params.set_active === true || params.set_active === 'true') {
    loaded.bucket.activeId = table.id;
  }

  const saved = await saveBucket(loaded.supabase, gate.userId, loaded.bucket);
  if (!saved.ok) return saved;
  return {
    ok: true,
    updated: true,
    message: 'Quedó actualizada la tabla «' + table.title + '».',
    table: tableSummary(table)
  };
}

async function addIonometroReading(user, params) {
  const gate = requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await loadBucket(gate.userId);
  if (!loaded.ok) return loaded;

  const explicitId = String((params && params.table_id) || '').trim();
  let tableId = explicitId || loaded.bucket.activeId || '';
  let table = loaded.bucket.tables.find(function (t) {
    return t && String(t.id) === tableId;
  });
  if (explicitId && !table) {
    return {
      ok: false,
      error: 'table_id no encontrado en tu cuenta.',
      tables: loaded.bucket.tables.map(tableSummary)
    };
  }
  if (!table && !explicitId && loaded.bucket.tables.length === 1) {
    table = loaded.bucket.tables[0];
  }
  if (!table) {
    return {
      ok: false,
      error: 'table_id requerido (o crea una tabla con create_ionometro_table).',
      tables: loaded.bucket.tables.map(tableSummary)
    };
  }

  if (!Array.isArray(table.rows)) table.rows = [];
  const idem = guard.normalizeIdempotencyKey(params && (params.idempotency_key || params.request_id));
  if (idem) {
    const rid = guard.ionIdFromKey('ionr_', gate.userId, idem);
    const existing = table.rows.find(function (r) {
      return r && String(r.id) === rid;
    });
    if (existing) {
      return {
        ok: true,
        created: false,
        idempotent: true,
        message: 'Ya existía la lectura (misma idempotency_key). No se duplicó.',
        table_id: table.id,
        reading: existing
      };
    }
  }
  const n = table.rows.length + 1;
  const label = String((params && params.label) || 'Lectura ' + n)
    .trim()
    .slice(0, 80);
  const reading = {
    id: idem ? guard.ionIdFromKey('ionr_', gate.userId, idem) : newId('ionr_'),
    label: label,
    ph: strPpm(params && params.ph),
    ec: strPpm(params && params.ec),
    brix: strPpm(params && params.brix),
    no3: strPpm(params && (params.no3 != null ? params.no3 : params.NO3)),
    p: strPpm(params && (params.p != null ? params.p : params.PO4)),
    so4: strPpm(params && (params.so4 != null ? params.so4 : params.SO4)),
    k: strPpm(params && params.k),
    ca: strPpm(params && params.ca),
    mg: strPpm(params && params.mg),
    cl: strPpm(params && params.cl),
    na: strPpm(params && params.na),
    nh4: strPpm(params && (params.nh4 != null ? params.nh4 : params.NH4))
  };

  const hasNutrient = ['no3', 'p', 'so4', 'k', 'ca', 'mg', 'cl', 'na', 'nh4', 'ph', 'ec', 'brix'].some(
    function (k) {
      return reading[k] !== '';
    }
  );
  if (!hasNutrient) {
    return { ok: false, error: 'Debes enviar al menos un valor (ppm, pH o CE). No inventes lecturas.' };
  }

  table.rows.push(reading);
  loaded.bucket.activeId = table.id;
  const saved = await saveBucket(loaded.supabase, gate.userId, loaded.bucket);
  if (!saved.ok) return saved;
  return {
    ok: true,
    created: true,
    message: 'Quedó guardada «' + label + '» en la tabla «' + (table.title || table.id) + '».',
    table_id: table.id,
    reading: reading,
    readings_count: table.rows.length,
    note: 'Las ppm se guardan tal cual; meq se calcula en la UI según la forma del encabezado.'
  };
}

module.exports = {
  listMyIonometroTables,
  createIonometroTable,
  updateIonometroTableMeta,
  addIonometroReading,
  SAMPLES
};
