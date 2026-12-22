'use strict';

/**
 * Catálogo soluble de fertirriego.
 * Precargados de la plataforma, personalizados de la cuenta y precio USD/t.
 * El mismo precio y el personalizado se comparten con hidroponía.
 */

const { createClient } = require('@supabase/supabase-js');
const write = require('./public-mcp-write');
const catalogs = require('./nutrition-catalogs');

const COMP_KEYS = ['N_NO3', 'N_NH4', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Cl', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round3(n) {
  return Math.round(Number(n) * 1000) / 1000;
}

function builtinMaterials() {
  const list = catalogs.builtin && Array.isArray(catalogs.builtin.fertirriego_solubles)
    ? catalogs.builtin.fertirriego_solubles
    : [];
  return list.filter((row) => row && row.id);
}

function blobOf(raw) {
  if (!raw || typeof raw !== 'object') return { items: [], priceOverrides: {} };
  const items = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : [];
  const priceOverrides = raw.priceOverrides && typeof raw.priceOverrides === 'object' ? raw.priceOverrides : {};
  return { items: items.filter((row) => row && typeof row === 'object'), priceOverrides: priceOverrides };
}

function compositionOf(source) {
  const out = {};
  COMP_KEYS.forEach((key) => {
    const value = num(source && source[key]);
    out[key] = value == null ? 0 : value;
  });
  if (!(out.SO4 > 0) && num(source && source.S) > 0) out.SO4 = round3(num(source.S) * 3);
  return out;
}

function priceOf(row, source, overrides) {
  if (source === 'user') return num(row && row.priceUsdPerTonne) || 0;
  const id = row && row.id ? String(row.id) : '';
  return num(overrides && overrides[id]) || 0;
}

function publicRow(row, source, overrides) {
  const composition = compositionOf(row);
  return {
    id: String(row.id || row.name || ''),
    name: String(row.name || row.id || ''),
    source: source,
    composition_pct: composition,
    composition_elemental_pct: {
      N_NO3: composition.N_NO3,
      N_NH4: composition.N_NH4,
      P: round3((composition.P2O5 || 0) / 2.291),
      K: round3((composition.K2O || 0) / 1.204),
      Ca: round3((composition.CaO || 0) / 1.399),
      Mg: round3((composition.MgO || 0) / 1.658),
      S: round3((composition.SO4 || 0) / 3),
      Cl: composition.Cl,
      Fe: composition.Fe,
      Mn: composition.Mn,
      B: composition.B,
      Zn: composition.Zn,
      Cu: composition.Cu,
      Mo: composition.Mo
    },
    price_usd_t: priceOf(row, source, overrides),
    unit: row.unit || 'kg',
    chloride: (composition.Cl || 0) > 0
  };
}

function oxideFromHydro(row) {
  const n = (v) => Math.max(0, num(v) || 0);
  const sulfur = n(row && row.S);
  return {
    id: String((row && (row.id || row.name)) || ''),
    name: String((row && (row.name || row.id)) || ''),
    N_NO3: n(row && row.N_NO3),
    N_NH4: n(row && row.N_NH4),
    P2O5: round3(n(row && row.P) * 2.291),
    K2O: round3(n(row && row.K) * 1.204),
    CaO: round3(n(row && row.Ca) * 1.399),
    MgO: round3(n(row && row.Mg) * 1.658),
    SO4: sulfur > 0 ? round3(sulfur * 3) : 0,
    S: 0,
    Cl: n(row && row.Cl),
    Fe: n(row && row.Fe),
    Mn: n(row && row.Mn),
    B: n(row && row.B),
    Zn: n(row && row.Zn),
    Cu: n(row && row.Cu),
    Mo: n(row && row.Mo),
    SiO2: n(row && row.SiO2),
    priceUsdPerTonne: n(row && row.priceUsdPerTonne),
    unit: (row && row.unit) || 'kg'
  };
}

function mergeCatalog(fertiBlob, hydroBlob, projectItems) {
  const ferti = blobOf(fertiBlob);
  const hydro = blobOf(hydroBlob);
  const overrides = Object.assign({}, hydro.priceOverrides, ferti.priceOverrides);
  const items = builtinMaterials().map((row) => publicRow(row, 'builtin', overrides));
  const seen = new Set(items.map((row) => fold(row.id)));
  const seenNames = new Set(items.map((row) => fold(row.name)));
  function addCustom(row) {
    if (!row) return;
    const id = String(row.id || '').trim();
    const name = String(row.name || id).trim();
    if (!id && !name) return;
    if (seen.has(fold(id)) || seenNames.has(fold(name))) return;
    const custom = Object.assign({}, row, { id: id || ('custom_' + fold(name).replace(/\s+/g, '_')), name: name });
    items.push(publicRow(custom, 'user', overrides));
    seen.add(fold(custom.id));
    seenNames.add(fold(custom.name));
  }
  ferti.items.forEach(addCustom);
  (Array.isArray(projectItems) ? projectItems : []).forEach(addCustom);
  hydro.items.forEach((row) => addCustom(oxideFromHydro(row)));
  return { items: items, overrides: overrides, fertiBlob: ferti, hydroBlob: hydro };
}

function materialsForGenerator(catalogItems, fertiBlob, hydroBlob) {
  const customById = {};
  blobOf(fertiBlob).items.forEach((row) => {
    if (row && row.id) customById[String(row.id)] = row;
  });
  blobOf(hydroBlob).items.forEach((row) => {
    if (!row) return;
    const oxide = oxideFromHydro(row);
    if (oxide.id && !customById[oxide.id]) customById[oxide.id] = oxide;
  });
  const builtinById = {};
  builtinMaterials().forEach((row) => {
    builtinById[String(row.id)] = row;
  });
  return (catalogItems || []).map((row) => {
    const raw = builtinById[row.id] || customById[row.id];
    if (raw) {
      return Object.assign({}, raw, {
        id: row.id,
        name: row.name,
        unit: raw.unit || row.unit || 'kg'
      });
    }
    return Object.assign({}, row.composition_pct || {}, {
      id: row.id,
      name: row.name,
      unit: row.unit || 'kg',
      density: row.density
    });
  });
}

function resolveMaterial(token, items) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  const key = fold(raw);
  const exact = items.find((row) => fold(row.id) === key || fold(row.name) === key);
  if (exact) return exact;
  const words = key.split(/[^a-z0-9]+/).filter(Boolean);
  const hits = items.filter((row) => {
    const name = fold(row.name);
    return words.length > 0 && words.every((word) => name.indexOf(word) >= 0);
  });
  if (hits.length === 1) return hits[0];
  return null;
}

function readCompositionInput(params, previous) {
  const src = params && params.composicion && typeof params.composicion === 'object' ? params.composicion : params || {};
  const aliases = {
    N_NO3: ['N_NO3', 'n_no3', 'N(NO3)', 'nitrato'],
    N_NH4: ['N_NH4', 'n_nh4', 'N(NH4)', 'amonio'],
    P2O5: ['P2O5', 'p2o5', 'P'],
    K2O: ['K2O', 'k2o', 'K'],
    CaO: ['CaO', 'cao', 'Ca'],
    MgO: ['MgO', 'mgo', 'Mg'],
    SO4: ['SO4', 'so4', 'S'],
    Cl: ['Cl', 'cl'],
    Fe: ['Fe', 'fe'],
    Mn: ['Mn', 'mn'],
    B: ['B', 'b'],
    Zn: ['Zn', 'zn'],
    Cu: ['Cu', 'cu'],
    Mo: ['Mo', 'mo'],
    SiO2: ['SiO2', 'sio2', 'Si']
  };
  const out = { S: 0 };
  let any = false;
  for (let i = 0; i < COMP_KEYS.length; i += 1) {
    const key = COMP_KEYS[i];
    let found = null;
    const names = aliases[key];
    for (let j = 0; j < names.length; j += 1) {
      if (src[names[j]] == null || src[names[j]] === '') continue;
      found = num(src[names[j]]);
      break;
    }
    if (found == null && previous) found = num(previous[key]);
    let usedElemental = false;
    if (found != null) {
      for (let j = 0; j < names.length; j += 1) {
        if (src[names[j]] == null || src[names[j]] === '') continue;
        usedElemental = names[j] === 'P' || names[j] === 'K' || names[j] === 'Ca' || names[j] === 'Mg' || names[j] === 'S';
        break;
      }
    }
    if (found == null) found = 0;
    else any = true;
    if (found < 0 || found > 100) return { ok: false, error: key + ' va de 0 a 100 %.' };
    if (usedElemental) {
      if (key === 'P2O5') found = round3(found * 2.291);
      else if (key === 'K2O') found = round3(found * 1.204);
      else if (key === 'CaO') found = round3(found * 1.399);
      else if (key === 'MgO') found = round3(found * 1.658);
      else if (key === 'SO4') found = round3(found * 3);
    }
    if (found < 0 || found > 100) return { ok: false, error: key + ' queda fuera de 0 a 100 % al pasarlo a óxido.' };
    out[key] = found;
  }
  if (src.N != null && src.N !== '' && !(num(src.N_NO3) > 0) && !(num(src.N_NH4) > 0) && !(previous && (num(previous.N_NO3) > 0 || num(previous.N_NH4) > 0))) {
    return { ok: false, error: 'El nitrógeno soluble va partido en N(NO3) y N(NH4). Di cada uno.' };
  }
  if (src.S != null && src.S !== '' && !(num(src.SO4) > 0) && !(num(src.so4) > 0)) {
    const sulfur = num(src.S);
    if (sulfur == null || sulfur < 0) return { ok: false, error: 'S va de 0 a 100 %.' };
    out.SO4 = round3(sulfur * 3);
    any = true;
  }
  return { ok: true, composition: out, any: any };
}

function hydroFromFerti(mat) {
  return {
    id: mat.id,
    name: mat.name,
    N_NO3: num(mat.N_NO3) || 0,
    N_NH4: num(mat.N_NH4) || 0,
    P: round3((num(mat.P2O5) || 0) / 2.291),
    K: round3((num(mat.K2O) || 0) / 1.204),
    Ca: round3((num(mat.CaO) || 0) / 1.399),
    Mg: round3((num(mat.MgO) || 0) / 1.658),
    S: round3((num(mat.SO4) || 0) / 3),
    Cl: num(mat.Cl) || 0,
    Fe: num(mat.Fe) || 0,
    Mn: num(mat.Mn) || 0,
    B: num(mat.B) || 0,
    Zn: num(mat.Zn) || 0,
    Cu: num(mat.Cu) || 0,
    Mo: num(mat.Mo) || 0,
    priceUsdPerTonne: num(mat.priceUsdPerTonne) || 0
  };
}

async function loadProfileCatalog(supabase, userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, custom_ferti_materials, custom_hydro_materials')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  return {
    ok: true,
    fertiBlob: data && data.custom_ferti_materials,
    hydroBlob: data && data.custom_hydro_materials
  };
}

async function saveProfileCatalog(supabase, userId, fertiBlob, hydroBlob) {
  const { error } = await supabase
    .from('profiles')
    .update({
      custom_ferti_materials: fertiBlob,
      custom_hydro_materials: hydroBlob,
      updated_at: new Date().toISOString()
    })
    .eq('id', userId);
  if (error) return { ok: false, error: 'No se pudo guardar el catálogo soluble: ' + error.message };
  return { ok: true };
}

function projectCustomItems(data) {
  const ferti = data && data.fertirriego && typeof data.fertirriego === 'object' ? data.fertirriego : {};
  const raw = ferti.customMaterials;
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.items)) return raw.items;
  return [];
}

async function listMyFertirriegoFertilizers(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const loaded = await loadProfileCatalog(supabase, gate.userId);
  if (!loaded.ok) return loaded;
  let projectItems = [];
  if (params && params.project_id) {
    const project = await write.loadOwnProject(gate.userId, params.project_id);
    if (!project.ok) return project;
    projectItems = projectCustomItems(project.row.data || {});
  }
  const catalog = mergeCatalog(loaded.fertiBlob, loaded.hydroBlob, projectItems);
  const q = fold(params && (params.q || params.nombre || params.fertilizante));
  const items = catalog.items.filter((row) => !q || fold(row.name).indexOf(q) >= 0 || fold(row.id).indexOf(q) >= 0);
  return {
    ok: true,
    count: items.length,
    fertilizers: items,
    note:
      'Catálogo soluble de fertirriego: precargados y personalizados de la cuenta, con composición en % y precio USD/t. El mismo catálogo aparece en hidroponía. Un personalizado se da de alta o se edita con upsert_my_fertirriego_fertilizer. El precio de un precargado también se guarda ahí. No inventes la composición.'
  };
}

async function upsertMyFertirriegoFertilizer(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const loaded = await loadProfileCatalog(supabase, gate.userId);
  if (!loaded.ok) return loaded;
  const catalog = mergeCatalog(loaded.fertiBlob, loaded.hydroBlob, []);
  const currentToken = String(p.fertilizante_actual || p.nombre_actual || p.fertilizante || '').trim();
  const name = String(p.nombre || p.name || '').trim();
  const priceRaw = p.precio != null ? p.precio : p.precio_usd_t;
  const priceGiven = priceRaw != null && priceRaw !== '';
  const price = priceGiven ? num(priceRaw) : null;
  if (priceGiven && (price == null || price < 0)) return { ok: false, error: 'El precio va en USD/t, 0 o más.' };

  const lookup = currentToken || name;
  const found = lookup ? resolveMaterial(lookup, catalog.items) : null;

  if (found && found.source === 'builtin') {
    if (p.composicion || name && fold(name) !== fold(found.name)) {
      return { ok: false, error: 'Ese fertilizante es de la plataforma. Se le puede poner precio. La composición no se cambia.' };
    }
    if (!priceGiven) return { ok: false, error: 'Di el precio en USD/t de ' + found.name + '.' };
    const ferti = blobOf(loaded.fertiBlob);
    const hydro = blobOf(loaded.hydroBlob);
    ferti.priceOverrides = Object.assign({}, ferti.priceOverrides, { [found.id]: price });
    hydro.priceOverrides = Object.assign({}, hydro.priceOverrides, { [found.id]: price });
    const saved = await saveProfileCatalog(supabase, gate.userId, ferti, hydro);
    if (!saved.ok) return saved;
    return {
      ok: true,
      message: 'Quedó el precio de ' + found.name + ' en ' + price + ' USD/t. El mismo precio queda en fertirriego e hidroponía.',
      fertilizer: Object.assign({}, found, { price_usd_t: price })
    };
  }

  const ferti = blobOf(loaded.fertiBlob);
  const hydro = blobOf(loaded.hydroBlob);
  let previous = null;
  if (found && found.source === 'user') {
    previous = ferti.items.find((row) => String(row.id) === found.id) || null;
  } else if (currentToken) {
    return { ok: false, error: 'Ese fertilizante no está en el catálogo soluble. Para darlo de alta, manda nombre, composición y precio.' };
  }

  const finalName = name || (previous && previous.name) || '';
  if (!finalName) return { ok: false, error: 'Di el nombre de la materia prima.' };
  if (finalName.length > 80) return { ok: false, error: 'El nombre lleva máximo 80 caracteres.' };
  const nameHit = catalog.items.find((row) => fold(row.name) === fold(finalName) && (!previous || String(row.id) !== String(previous.id)));
  if (nameHit) return { ok: false, error: 'Ya hay un fertilizante con ese nombre: ' + nameHit.name + '.' };

  const composition = readCompositionInput(p, previous);
  if (!composition.ok) return composition;
  if (!previous && !composition.any) {
    return { ok: false, error: 'Di la composición, celda por celda, en %. N va partido en N(NO3) y N(NH4). Si un nutriente no viene en la ficha, pregunta antes de dejarlo en 0.' };
  }
  const finalPrice = priceGiven ? price : previous ? num(previous.priceUsdPerTonne) : null;
  if (finalPrice == null) return { ok: false, error: 'Di el precio en USD/t.' };

  const id = previous && previous.id ? String(previous.id) : 'custom_' + Date.now();
  const mat = Object.assign({}, previous || {}, composition.composition, {
    id: id,
    name: finalName,
    priceUsdPerTonne: finalPrice
  });
  ferti.items = ferti.items.filter((row) => String(row.id) !== id).concat([mat]);
  hydro.items = hydro.items.filter((row) => String(row.id) !== id).concat([hydroFromFerti(mat)]);
  const saved = await saveProfileCatalog(supabase, gate.userId, ferti, hydro);
  if (!saved.ok) return saved;
  return {
    ok: true,
    message:
      (previous ? 'Quedó editado ' : 'Quedó en el catálogo ') +
      finalName +
      '. Precio ' +
      finalPrice +
      ' USD/t. También aparece en hidroponía.',
    fertilizer: publicRow(mat, 'user', ferti.priceOverrides)
  };
}

module.exports = {
  COMP_KEYS,
  mergeCatalog,
  materialsForGenerator,
  resolveMaterial,
  readCompositionInput,
  loadProfileCatalog,
  projectCustomItems,
  listMyFertirriegoFertilizers,
  upsertMyFertirriegoFertilizer
};
