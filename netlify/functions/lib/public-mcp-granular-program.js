'use strict';

/**
 * Programa granular.
 * Aplicaciones, fertilizantes del catálogo, % por TM, dosis y diferencia contra el requerimiento real.
 */

const { createClient } = require('@supabase/supabase-js');
const write = require('./public-mcp-write');
const catalogs = require('./nutrition-catalogs');
const granular = require('./public-mcp-granular');

const NUTRIENTS = granular.NUTRIENTS;
const COMP_KEYS = ['N', 'P2O5', 'K2O', 'CaO', 'S', 'SO4', 'MgO', 'SiO2', 'Zn', 'Fe', 'B', 'Mn', 'Cu', 'Mo'];
const CHLORIDE_NAME = 'Cloruro de Potasio';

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

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

const MICRO_KEYS = { Fe: true, Mn: true, B: true, Zn: true, Cu: true, Mo: true };

function roundNutrient(key, n) {
  const digits = MICRO_KEYS[key] ? 4 : 2;
  const p = Math.pow(10, digits);
  return Math.round(Number(n) * p) / p;
}

function builtinMaterials() {
  return (catalogs.builtin && catalogs.builtin.granular_materials) || {};
}

function normalizeCustomMaterials(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const bag = Array.isArray(raw) ? raw : Array.isArray(raw.items) ? raw.items : null;
  if (bag) {
    bag.forEach((row) => {
      if (!row || typeof row !== 'object') return;
      const name = row.name || row.id;
      if (name) out[name] = row;
    });
    return out;
  }
  Object.keys(raw).forEach((name) => {
    if (name.indexOf('__') === 0) return;
    if (raw[name] && typeof raw[name] === 'object') out[name] = raw[name];
  });
  return out;
}

function isComplex(composition) {
  const n = num(composition && composition.N) || 0;
  const p = num(composition && composition.P2O5) || 0;
  const k = num(composition && composition.K2O) || 0;
  return n > 0 && p > 0 && k > 0;
}

function priceOverridesOf(raw) {
  return raw && raw.__priceOverrides && typeof raw.__priceOverrides === 'object' ? raw.__priceOverrides : {};
}

function materialPrice(name, source, customRow, overrides) {
  if (source === 'user') return num(customRow && customRow.priceUsdPerTonne) || 0;
  return num(overrides && overrides[name]) || 0;
}

function readCompositionInput(params, previous) {
  const src = params && params.composicion && typeof params.composicion === 'object' ? params.composicion : params || {};
  const keys = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];
  const out = { S: 0 };
  let any = false;
  keys.forEach((key) => {
    const aliases = [key, key.toLowerCase()];
    let found = null;
    for (let i = 0; i < aliases.length; i += 1) {
      if (src[aliases[i]] == null || src[aliases[i]] === '') continue;
      found = num(src[aliases[i]]);
      break;
    }
    if (found == null && previous && previous[key] != null) found = num(previous[key]);
    if (found == null) found = 0;
    else any = true;
    if (found < 0 || found > 100) {
      out.error = key + ' va de 0 a 100 %.';
      return;
    }
    out[key] = found;
  });
  if (out.error) return { ok: false, error: out.error };
  if (src.S != null && src.S !== '' && !(num(src.SO4) > 0) && !(num(src.so4) > 0)) {
    const sulfur = num(src.S);
    if (sulfur == null || sulfur < 0) return { ok: false, error: 'S va de 0 a 100 %.' };
    out.SO4 = round2(sulfur * (96.062 / 32.065));
    any = true;
  }
  return { ok: true, composition: out, any: any };
}

function compositionOf(source) {
  const out = {};
  COMP_KEYS.forEach((key) => {
    const value = num(source && source[key]);
    out[key] = value == null ? 0 : value;
  });
  if (out.S > 0) {
    out.SO4 = round2(out.SO4 + out.S * (96.062 / 32.065));
    out.S = 0;
  }
  return out;
}

async function loadMaterials(supabase, userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, custom_granular_materials, custom_granular_crops')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  const raw = data && data.custom_granular_materials && typeof data.custom_granular_materials === 'object' ? data.custom_granular_materials : {};
  const custom = normalizeCustomMaterials(raw);
  const overrides = priceOverridesOf(raw);
  const builtin = builtinMaterials();
  const items = Object.keys(builtin).map((name) => {
    const composition = compositionOf(builtin[name]);
    return {
      name: name,
      source: 'builtin',
      kind: isComplex(composition) ? 'complejo' : 'materia_prima',
      composition_pct: composition,
      price_usd_t: materialPrice(name, 'builtin', null, overrides),
      chloride: name === CHLORIDE_NAME
    };
  });
  Object.keys(custom).forEach((name) => {
    if (builtin[name]) return;
    const composition = compositionOf(custom[name]);
    items.push({
      name: name,
      source: 'user',
      kind: isComplex(composition) ? 'complejo' : 'materia_prima',
      composition_pct: composition,
      price_usd_t: materialPrice(name, 'user', custom[name], overrides),
      chloride: fold(name).indexOf('cloruro') >= 0
    });
  });
  return {
    ok: true,
    items: items,
    rawCustom: raw,
    customCrops: data && data.custom_granular_crops && typeof data.custom_granular_crops === 'object' ? data.custom_granular_crops : {}
  };
}

function resolveMaterial(token, items) {
  const raw = String(token || '').trim();
  if (!raw) return null;
  const key = fold(raw);
  const exact = items.find((row) => fold(row.name) === key);
  if (exact) return exact;
  const words = key.split(/[^a-z0-9]+/).filter(Boolean);
  const hits = items.filter((row) => {
    const name = fold(row.name);
    return words.length > 0 && words.every((word) => name.indexOf(word) >= 0);
  });
  if (hits.length === 1) return hits[0];
  return null;
}

function npkRatio(composition) {
  const n = num(composition && composition.N) || 0;
  const p = num(composition && composition.P2O5) || 0;
  const k = num(composition && composition.K2O) || 0;
  const nonzero = [n, p, k].filter((v) => v > 0);
  if (!nonzero.length) return '-:-:-';
  const min = Math.min.apply(null, nonzero);
  return [n, p, k].map((v) => (min > 0 ? (v / min).toFixed(1) : v.toFixed(1))).join(':');
}

function emptyComposition() {
  const out = {};
  COMP_KEYS.forEach((key) => {
    out[key] = 0;
  });
  return out;
}

function recalcApp(app) {
  const composition = emptyComposition();
  (app.materials || []).forEach((material) => {
    COMP_KEYS.forEach((key) => {
      composition[key] += num(material[key]) || 0;
    });
  });
  const dose = num(app.doseKgHa) || 0;
  const results = {};
  COMP_KEYS.forEach((key) => {
    results[key] = roundNutrient(key, (composition[key] * dose) / 100);
  });
  app.composition = composition;
  app.results = results;
  app.percentage_sum = round2((app.materials || []).reduce((sum, row) => sum + (num(row.percentage) || 0), 0));
  app.npk = npkRatio(composition);
  return app;
}

function materialRow(name, percentage, composition) {
  const row = { name: name, percentage: percentage };
  COMP_KEYS.forEach((key) => {
    row[key] = round2(((composition[key] || 0) * percentage) / 100);
  });
  return row;
}

function applicationGroupKey(app) {
  const title = String((app && app.title) || '').trim();
  const materials = app && Array.isArray(app.materials) ? app.materials : [];
  if (materials.length !== 1 || !title) return title;
  const parts = title.split('·').map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return title;
  const last = fold(parts[parts.length - 1]);
  const material = fold(materials[0] && materials[0].name);
  if (!last || !material) return title;
  if (material === last || material.indexOf(last) === 0 || last.indexOf(material) === 0) {
    return parts.slice(0, -1).join(' · ');
  }
  return title;
}

function rawCompositionFromMaterial(material) {
  const percentage = num(material && material.percentage) || 0;
  const composition = emptyComposition();
  COMP_KEYS.forEach((key) => {
    const stored = num(material && material[key]) || 0;
    composition[key] = percentage > 0 ? (stored * 100) / percentage : stored;
  });
  return composition;
}

function integrateSplitApplications(applications) {
  const list = Array.isArray(applications) ? applications : [];
  const groups = [];
  const indexByKey = {};
  list.forEach((app) => {
    const key = applicationGroupKey(app) || String((app && app.id) || groups.length);
    if (indexByKey[key] == null) {
      indexByKey[key] = groups.length;
      groups.push({ key: key, apps: [app] });
    } else {
      groups[indexByKey[key]].apps.push(app);
    }
  });
  const out = [];
  groups.forEach((group) => {
    const splittable =
      group.apps.length > 1 &&
      group.apps.every((app) => {
        const materials = Array.isArray(app.materials) ? app.materials : [];
        return (
          materials.length === 1 &&
          Math.abs((num(materials[0].percentage) || 0) - 100) < 0.05 &&
          (num(app.doseKgHa) || 0) > 0
        );
      });
    if (!splittable) {
      group.apps.forEach((app) => out.push(app));
      return;
    }
    const dose = group.apps.reduce((sum, app) => sum + (num(app.doseKgHa) || 0), 0);
    const materials = group.apps.map((app) => {
      const material = app.materials[0];
      const kg = num(app.doseKgHa) || 0;
      const percentage = dose > 0 ? (kg / dose) * 100 : 0;
      return materialRow(material.name, percentage, rawCompositionFromMaterial(material));
    });
    const sumPct = materials.reduce((sum, row) => sum + (num(row.percentage) || 0), 0);
    if (materials.length && Math.abs(sumPct - 100) > 0.001) {
      const last = materials[materials.length - 1];
      const source = group.apps[group.apps.length - 1].materials[0];
      materials[materials.length - 1] = materialRow(
        last.name,
        (num(last.percentage) || 0) + (100 - sumPct),
        rawCompositionFromMaterial(source)
      );
    }
    out.push(
      recalcApp({
        id: group.apps[0].id,
        number: out.length + 1,
        title: group.key,
        doseKgHa: dose,
        materials: materials
      })
    );
  });
  out.forEach((app, index) => {
    app.number = index + 1;
  });
  return out;
}

function readProgram(data) {
  const granularData = data && data.granular && typeof data.granular === 'object' ? data.granular : {};
  const program = granularData.program && typeof granularData.program === 'object' ? granularData.program : {};
  const applications = Array.isArray(program.applications) ? program.applications.map((app) => Object.assign({}, app)) : [];
  return { granular: granularData, program: program, applications: applications };
}

function requirementOf(data, customCrops) {
  const custom = {};
  Object.keys(customCrops || {}).forEach((id) => {
    const entry = customCrops[id] || {};
    custom[id] = { name: entry.name || id, extraction: entry.extraction || entry };
  });
  const view = granular.buildView(data, '', custom);
  return view.real_requirement_kg_ha;
}

function buildProgramView(data, projectName, items, customCrops) {
  const state = readProgram(data);
  const requirement = requirementOf(data, customCrops);
  const totals = {};
  NUTRIENTS.forEach((key) => {
    totals[key] = 0;
  });
  const applications = state.applications.map((raw, index) => {
    const app = recalcApp(Object.assign({}, raw, { materials: Array.isArray(raw.materials) ? raw.materials.slice() : [] }));
    NUTRIENTS.forEach((key) => {
      totals[key] = totals[key] + (num(app.results && app.results[key]) || 0);
    });
    return {
      number: app.number || index + 1,
      title: app.title || index + 1 + 'ª Aplicación Granular',
      dose_kg_ha: num(app.doseKgHa) || 0,
      npk: app.npk,
      percentage_sum: app.percentage_sum,
      materials: (app.materials || []).map((row) => ({
        name: row.name || '',
        percentage: num(row.percentage) || 0,
        contribution_pct: NUTRIENTS.reduce((bag, key) => {
          bag[key] = num(row[key]) || 0;
          return bag;
        }, {})
      })),
      contribution_kg_ha: NUTRIENTS.reduce((bag, key) => {
        bag[key] = num(app.results && app.results[key]) || 0;
        return bag;
      }, {})
    };
  });
  NUTRIENTS.forEach((key) => {
    totals[key] = roundNutrient(key, totals[key]);
  });
  const difference = {};
  NUTRIENTS.forEach((key) => {
    const req = requirement && num(requirement[key]) != null ? num(requirement[key]) : null;
    difference[key] = req == null ? null : roundNutrient(key, totals[key] - req);
  });
  return {
    kind: 'granular_program',
    project: projectName || '',
    applications: applications,
    totals_kg_ha: totals,
    requirement_kg_ha: requirement,
    difference_kg_ha: difference,
    catalog: items.map((row) => ({ name: row.name, source: row.source, chloride: row.chloride }))
  };
}

function findApp(applications, token) {
  if (token == null || token === '') return applications.length ? applications[applications.length - 1] : null;
  const raw = String(token).trim();
  const n = num(raw);
  if (n != null) return applications.find((app, index) => (app.number || index + 1) === n) || null;
  const key = fold(raw);
  return applications.find((app) => fold(app.title) === key || fold(app.id) === key) || null;
}

const EXTENSIVE_CROPS = { maiz: true, maiz_grano: true, cana: true, trigo: true, sorgo: true, arroz: true, cebada: true };
const FRUIT_CROPS = { aguacate: true, limon: true, banano: true };

function cropIdOf(data) {
  const granularData = data && data.granular && typeof data.granular === 'object' ? data.granular : {};
  const req = granularData.requirements && typeof granularData.requirements === 'object' ? granularData.requirements : {};
  return fold(req.cropType || (granularData.lastUI && granularData.lastUI.cropType) || '').replace(/\s+/g, '_');
}

function pctOf(material, key) {
  return material && material.composition_pct ? num(material.composition_pct[key]) || 0 : 0;
}

function suggestBlend(requirement, items, options) {
  const opt = options || {};
  const cropId = opt.cropId || '';
  const notes = [];
  const pName = opt.fuente_fosforo || 'MAP';
  let kName = opt.fuente_potasio || '';
  let nName = opt.fuente_nitrogeno || '';
  if (!kName) {
    if (FRUIT_CROPS[cropId]) kName = 'Nitrato de Potasio';
    else if (EXTENSIVE_CROPS[cropId]) kName = 'Cloruro de Potasio';
  }
  if (!nName) {
    if (FRUIT_CROPS[cropId]) nName = 'Fosfonitrato 33-03-00';
    else if (EXTENSIVE_CROPS[cropId]) nName = 'Urea';
  }
  if (!kName || !nName) {
    return {
      ok: false,
      error: 'Este cultivo no tiene una tendencia de potasio y nitrógeno. Pasa fuente_potasio y fuente_nitrogeno según la materia prima disponible. Fósforo de arranque: MAP.'
    };
  }
  const microName = opt.micros === false ? '' : opt.micros || 'Micro Mix';

  const pSrc = resolveMaterial(pName, items);
  const kSrc = resolveMaterial(kName, items);
  const nSrc = resolveMaterial(nName, items);
  const microSrc = microName ? resolveMaterial(microName, items) : null;
  if (!pSrc || !kSrc || !nSrc) {
    return { ok: false, error: 'Falta una fuente en el catálogo granular: ' + [pName, kName, nName].join(', ') + '.' };
  }
  if (microName && !microSrc) return { ok: false, error: 'Falta la fuente de micros en el catálogo granular: ' + microName + '.' };
  if (kSrc.chloride) notes.push('La tendencia de este cultivo usa Cloruro de Potasio. Antes de guardarlo se confirma que el cultivo tolera cloro y que esa materia prima está disponible.');
  if (!opt.fuente_fosforo) notes.push('Fuente de fósforo de arranque: MAP. Si el usuario prefiere DAP u otra, se cambia.');
  if (!opt.fuente_potasio) notes.push('Fuente de potasio de arranque: ' + kSrc.name + '. Se consulta disponibilidad y tolerancia a cloro.');
  if (!opt.fuente_nitrogeno) notes.push('Fuente de nitrógeno de arranque: ' + nSrc.name + '. Frutal tiende a fosfonitrato. Extensivo tiende a urea.');

  const nReq = num(requirement && requirement.N) || 0;
  const pReq = num(requirement && requirement.P2O5) || 0;
  const kReq = num(requirement && requirement.K2O) || 0;
  const pFrac = pctOf(pSrc, 'P2O5') / 100;
  const pN = pctOf(pSrc, 'N') / 100;
  const nP = pctOf(nSrc, 'P2O5') / 100;
  const nN = pctOf(nSrc, 'N') / 100;
  const kFrac = pctOf(kSrc, 'K2O') / 100;
  const kN = pctOf(kSrc, 'N') / 100;
  if (pReq > 0 && !(pFrac > 0)) return { ok: false, error: pSrc.name + ' no aporta P2O5.' };
  if (kReq > 0 && !(kFrac > 0)) return { ok: false, error: kSrc.name + ' no aporta K2O.' };
  if (!(nN > 0)) return { ok: false, error: nSrc.name + ' no aporta N.' };

  const kgK = kReq > 0 ? kReq / kFrac : 0;
  let kgP = 0;
  let kgN = 0;
  if (nP > 0 && pReq > 0) {
    const nFromK = kgK * kN;
    kgP = (pReq - (nP / nN) * (nReq - nFromK)) / (pFrac - (nP / nN) * pN);
    kgN = (nReq - kgP * pN - nFromK) / nN;
    if (kgP < 0) kgP = 0;
    if (kgN < 0) {
      kgN = 0;
      kgP = pReq / pFrac;
      notes.push('El nitrógeno del MAP y del potasio ya cubre el requerimiento de N. La fuente de nitrógeno queda en 0 y el MAP cubre el fósforo.');
    } else {
      notes.push('Fosfonitrato aporta un poco de fósforo. El MAP baja lo justo para no pasar el requerimiento de P2O5.');
    }
  } else {
    kgP = pReq > 0 ? pReq / pFrac : 0;
    const nRemain = nReq - kgP * pN - kgK * kN;
    kgN = nRemain > 0 ? nRemain / nN : 0;
    if (nRemain < -0.05) notes.push('MAP y la fuente de potasio ya aportan más nitrógeno que el requerimiento. La fuente de nitrógeno queda en 0.');
  }

  let kgMicro = 0;
  if (microSrc) {
    const micros = ['Zn', 'Fe', 'Mn', 'B', 'Cu', 'Mo'];
    micros.forEach((key) => {
      const need = num(requirement && requirement[key]) || 0;
      const frac = pctOf(microSrc, key) / 100;
      if (need > 0 && frac > 0) kgMicro = Math.max(kgMicro, need / frac);
    });
    if (!(kgMicro > 0)) notes.push('No hay requerimiento de micros para dimensionar el Micro Mix. Se deja fuera hasta que el usuario diga el %.');
  }

  const parts = [
    { name: pSrc.name, kg: kgP, composition: pSrc.composition_pct },
    { name: kSrc.name, kg: kgK, composition: kSrc.composition_pct },
    { name: nSrc.name, kg: kgN, composition: nSrc.composition_pct },
    { name: microSrc ? microSrc.name : '', kg: kgMicro, composition: microSrc ? microSrc.composition_pct : null }
  ].filter((row) => row.name && row.kg > 0.0001);

  const dose = parts.reduce((sum, row) => sum + row.kg, 0);
  if (!(dose > 0)) return { ok: false, error: 'El requerimiento real todavía no tiene N, P2O5 o K2O para armar la mezcla.' };

  const materials = parts.map((row) => {
    const percentage = round2((row.kg / dose) * 100);
    return materialRow(row.name, percentage, compositionOf(row.composition));
  });
  const sumPct = round2(materials.reduce((sum, row) => sum + row.percentage, 0));
  if (materials.length && sumPct !== 100) {
    materials[0].percentage = round2(materials[0].percentage + (100 - sumPct));
    const fixed = materialRow(materials[0].name, materials[0].percentage, compositionOf(parts[0].composition));
    materials[0] = fixed;
  }

  const app = recalcApp({
    number: 1,
    title: 'Sugerencia de mezcla',
    doseKgHa: round2(dose),
    materials: materials
  });
  return {
    ok: true,
    saved: false,
    notes: notes,
    application: app,
    sources: { fosforo: pSrc.name, potasio: kSrc.name, nitrogeno: nSrc.name, micros: kgMicro > 0 ? microSrc.name : null }
  };
}

async function suggestMyGranularBlend(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const materials = await loadMaterials(loaded.supabase, gate.userId);
  if (!materials.ok) return materials;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const requirement = requirementOf(data, materials.customCrops);
  if (!requirement) return { ok: false, error: 'Primero cierra el requerimiento real granular de este proyecto.' };
  const suggested = suggestBlend(requirement, materials.items, {
    cropId: cropIdOf(data),
    fuente_fosforo: p.fuente_fosforo,
    fuente_potasio: p.fuente_potasio,
    fuente_nitrogeno: p.fuente_nitrogeno,
    micros: p.micros
  });
  if (!suggested.ok) return suggested;
  const preview = {
    granular: {
      requirements: data.granular && data.granular.requirements,
      program: { applications: [suggested.application] }
    },
    soilAnalyses: data.soilAnalyses
  };
  const view = buildProgramView(preview, loaded.row.name || loaded.row.title, materials.items, materials.customCrops);
  view.suggestion = true;
  return {
    ok: true,
    message:
      'Sugerencia de mezcla, todavía no guardada. Fuentes: ' +
      suggested.sources.fosforo +
      ', ' +
      suggested.sources.potasio +
      ', ' +
      suggested.sources.nitrogeno +
      (suggested.sources.micros ? ', ' + suggested.sources.micros : '') +
      '. Dosis ' +
      suggested.application.doseKgHa +
      ' kg/ha. Los % suman 100. El usuario puede cambiar fuentes, % o dosis antes de guardar.',
    notes: suggested.notes,
    sources: suggested.sources,
    view: view,
    _uiResourceUri: require('./public-mcp-ui').GRANULAR_PROGRAM_VIEW_URI
  };
}

async function listMyGranularFertilizers(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const loaded = await loadMaterials(supabase, gate.userId);
  if (!loaded.ok) return loaded;
  const q = fold(params && (params.q || params.nombre || params.fertilizante));
  const items = loaded.items.filter((row) => !q || fold(row.name).indexOf(q) >= 0);
  return {
    ok: true,
    count: items.length,
    fertilizers: items,
    note:
      'Catálogo granular de la plataforma y de la cuenta. kind complejo aporta N, P2O5 y K2O. kind materia_prima es una fuente. El programa usa el nombre exacto. Un fertilizante personalizado se da de alta o se edita con upsert_my_granular_fertilizer. Cloruro de Potasio lleva cloro: antes de usarlo se pregunta si el cultivo lo tolera.'
  };
}

async function upsertMyGranularFertilizer(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const loaded = await loadMaterials(supabase, gate.userId);
  if (!loaded.ok) return loaded;

  const currentName = String(p.fertilizante_actual || p.nombre_actual || '').trim();
  const name = String(p.nombre || p.name || '').trim();
  const builtin = builtinMaterials();
  let previousName = '';
  let previous = null;
  if (currentName) {
    const found = resolveMaterial(currentName, loaded.items);
    if (!found || found.source !== 'user') return { ok: false, error: 'Solo se editan los fertilizantes personalizados de la cuenta.' };
    previousName = found.name;
    previous = normalizeCustomMaterials(loaded.rawCustom)[previousName] || {};
  }
  const finalName = name || previousName;
  if (!finalName) return { ok: false, error: 'Di el nombre de la materia prima.' };
  if (finalName.length > 50) return { ok: false, error: 'El nombre lleva máximo 50 caracteres.' };
  if (builtin[finalName]) return { ok: false, error: 'Ese nombre es de un fertilizante de la plataforma. Elige otro nombre.' };

  const custom = normalizeCustomMaterials(loaded.rawCustom);
  if (!previous && custom[finalName]) {
    previousName = finalName;
    previous = custom[finalName];
  }
  if (previousName && previousName !== finalName && custom[finalName]) {
    return { ok: false, error: 'Ya hay un fertilizante personalizado con ese nombre.' };
  }

  const composition = readCompositionInput(p, previous);
  if (!composition.ok) return composition;
  if (!previous && !composition.any) return { ok: false, error: 'Di la composición, celda por celda, en %. Si un nutriente no viene en la ficha, pregunta antes de dejarlo en 0.' };

  const priceRaw = p.precio != null ? p.precio : p.precio_usd_t;
  let price = priceRaw != null && priceRaw !== '' ? num(priceRaw) : previous ? num(previous.priceUsdPerTonne) : null;
  if (price == null) return { ok: false, error: 'Di el precio en USD/t.' };
  if (price < 0) return { ok: false, error: 'El precio va en USD/t, 0 o más.' };

  const blob = Object.assign({}, loaded.rawCustom || {});
  if (previousName && previousName !== finalName) delete blob[previousName];
  blob[finalName] = Object.assign({}, composition.composition, { priceUsdPerTonne: price });
  const { error } = await supabase
    .from('profiles')
    .update({ custom_granular_materials: blob, updated_at: new Date().toISOString() })
    .eq('id', gate.userId);
  if (error) return { ok: false, error: 'No se pudo guardar el catálogo granular: ' + error.message };

  let renamedInProject = false;
  if (p.project_id && previousName && previousName !== finalName) {
    const project = await write.loadOwnProject(gate.userId, p.project_id);
    if (!project.ok) return project;
    const data = project.row.data && typeof project.row.data === 'object' ? Object.assign({}, project.row.data) : {};
    const state = readProgram(data);
    state.applications.forEach((app) => {
      (app.materials || []).forEach((row) => {
        if (row && row.name === previousName) {
          row.name = finalName;
          renamedInProject = true;
        }
      });
    });
    if (renamedInProject) {
      const granular = Object.assign({}, state.granular);
      granular.program = Object.assign({}, state.program, { applications: state.applications });
      data.granular = granular;
      const saved = await write.persistProjectRow(
        project.supabase,
        gate.userId,
        project.row.id,
        project.row.name,
        project.row.title,
        data,
        p.expected_updated_at
      );
      if (!saved.ok) return saved;
    }
  }

  const savedComposition = compositionOf(blob[finalName]);
  return {
    ok: true,
    message:
      (previousName ? 'Quedó editado' : 'Quedó en el catálogo') +
      ' el fertilizante ' +
      finalName +
      '. Precio ' +
      price +
      ' USD/t.' +
      (renamedInProject ? ' El programa de este proyecto ya usa el nombre nuevo.' : ''),
    fertilizer: {
      name: finalName,
      source: 'user',
      kind: isComplex(savedComposition) ? 'complejo' : 'materia_prima',
      composition_pct: savedComposition,
      price_usd_t: price
    }
  };
}

async function updateMyGranularProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const materials = await loadMaterials(loaded.supabase, gate.userId);
  if (!materials.ok) return materials;

  const data = loaded.row.data && typeof loaded.row.data === 'object' ? Object.assign({}, loaded.row.data) : {};
  const soilBlock = require('./public-mcp-soil-bring').programSoilBlock(data, 'granular');
  if (soilBlock) return { ok: false, error: soilBlock };
  const state = readProgram(data);
  const applications = state.applications;

  const wantedTitle = p.titulo ? String(p.titulo).trim() : '';
  const existingByTitle = wantedTitle
    ? applications.find((item) => fold(item.title) === fold(wantedTitle) || fold(applicationGroupKey(item)) === fold(wantedTitle))
    : null;
  if ((p.agregar_aplicacion === true || (!applications.length && (p.fertilizante || p.fertilizantes || p.dosis != null))) && !existingByTitle) {
    const number = applications.length + 1;
    applications.push({
      id: 'app_' + Date.now(),
      number: number,
      title: wantedTitle || number + 'ª Aplicación Granular',
      materials: [],
      doseKgHa: 0,
      composition: emptyComposition(),
      results: emptyComposition()
    });
  }

  const app = existingByTitle && p.agregar_aplicacion === true ? existingByTitle : findApp(applications, p.aplicacion || wantedTitle);
  if (!app) return { ok: false, error: 'Primero agrega una aplicación granular.' };

  if (p.titulo && p.agregar_aplicacion !== true) app.title = String(p.titulo).trim();
  if (p.dosis != null || p.dosis_kg_ha != null) {
    const dose = num(p.dosis != null ? p.dosis : p.dosis_kg_ha);
    if (dose == null || dose < 0) return { ok: false, error: 'La dosis va en kg/ha, 0 o más.' };
    app.doseKgHa = dose;
  }

  const blend = Array.isArray(p.fertilizantes) ? p.fertilizantes : null;
  if (blend && blend.length) {
    const rows = [];
    for (let i = 0; i < blend.length; i++) {
      const item = blend[i] || {};
      const product = resolveMaterial(item.fertilizante || item.nombre || item.name, materials.items);
      if (!product) {
        return {
          ok: false,
          error: 'Ese fertilizante no está en el catálogo granular: ' + String(item.fertilizante || item.nombre || item.name || '')
        };
      }
      if (product.chloride && p.acepta_cloruro !== true) {
        return {
          ok: false,
          error: 'Cloruro de Potasio aporta cloro. Pregunta si el cultivo lo tolera. Si el usuario lo acepta, manda acepta_cloruro verdadero.'
        };
      }
      const pct = num(item.porcentaje != null ? item.porcentaje : item.percentage);
      if (pct == null || pct < 0) return { ok: false, error: 'Di el % por TM de cada fertilizante de la aplicación.' };
      rows.push(materialRow(product.name, pct, product.composition_pct));
    }
    app.materials = rows;
  }

  const productToken = blend && blend.length ? '' : p.fertilizante || p.producto;
  if (productToken) {
    const product = resolveMaterial(productToken, materials.items);
    if (!product) {
      return {
        ok: false,
        error:
          'Ese fertilizante no está en el catálogo granular. Pide list_my_granular_fertilizers. Nombres: ' +
          materials.items.map((row) => row.name).join(', ') +
          '.'
      };
    }
    if (product.chloride && p.acepta_cloruro !== true) {
      return {
        ok: false,
        error: 'Cloruro de Potasio aporta cloro. Pregunta si el cultivo lo tolera. Si el usuario lo acepta, manda acepta_cloruro verdadero.'
      };
    }
    const pct = num(p.porcentaje != null ? p.porcentaje : p.porcentaje_tm);
    if (pct == null || pct < 0) return { ok: false, error: 'Di el % por TM de ese fertilizante.' };
    if (!Array.isArray(app.materials)) app.materials = [];
    const existing = app.materials.findIndex((row) => row && row.name === product.name);
    const row = materialRow(product.name, pct, product.composition_pct);
    if (existing >= 0) app.materials[existing] = row;
    else app.materials.push(row);
  }

  const integrated = integrateSplitApplications(applications);
  applications.length = 0;
  integrated.forEach((item) => applications.push(item));
  applications.forEach((item, index) => {
    item.number = index + 1;
    recalcApp(item);
  });

  const req = state.granular.requirements && typeof state.granular.requirements === 'object' ? state.granular.requirements : {};
  const cropToken = req.cropType || (state.granular.lastUI && state.granular.lastUI.cropType) || '';
  const crop = cropToken ? granular.resolveCrop(cropToken, {}) : null;
  const program = Object.assign({}, state.program, {
    applications: applications,
    counter: applications.length,
    mode: false,
    cropSnapshot: cropToken
      ? {
          cropType: crop ? crop.id : cropToken,
          cropLabel: crop ? crop.name : cropToken,
          savedAt: new Date().toISOString()
        }
      : state.program.cropSnapshot || null,
    timestamp: new Date().toISOString()
  });
  const granularData = Object.assign({}, state.granular, { program: program });
  data.granular = granularData;

  const saved = await write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    p.expected_updated_at
  );
  if (!saved.ok) return saved;
  const view = buildProgramView(saved.row.data || data, saved.row.name || saved.row.title, materials.items, materials.customCrops);
  const last = view.applications[view.applications.length - 1];
  const mixSum = last ? num(last.percentage_sum) : null;
  return {
    ok: true,
    message:
      'Quedó el programa granular' +
      (last ? ' con ' + last.title + (last.npk && last.npk !== '-:-:-' ? ', relación ' + last.npk : '') : '') +
      (last && !(last.dose_kg_ha > 0) ? '. Falta la dosis en kg/ha' : '') +
      (mixSum != null && Math.abs(mixSum - 100) > 0.05 ? '. La mezcla de esa aplicación suma ' + mixSum + ' %. Debe sumar 100 %' : '') +
      '.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').GRANULAR_PROGRAM_VIEW_URI
  };
}

async function showMyGranularProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const materials = await loadMaterials(loaded.supabase, gate.userId);
  if (!materials.ok) return materials;
  const data = loaded.row.data && typeof loaded.row.data === 'object' ? loaded.row.data : {};
  const view = buildProgramView(data, loaded.row.name || loaded.row.title, materials.items, materials.customCrops);
  return {
    ok: true,
    message: view.applications.length
      ? 'Programa granular: ' + view.applications.length + ' aplicación' + (view.applications.length === 1 ? '' : 'es') + '.'
      : 'Este programa granular todavía no tiene aplicaciones.',
    view: view,
    _uiResourceUri: require('./public-mcp-ui').GRANULAR_PROGRAM_VIEW_URI
  };
}

module.exports = {
  resolveMaterial,
  recalcApp,
  integrateSplitApplications,
  npkRatio,
  buildProgramView,
  suggestBlend,
  isComplex,
  readCompositionInput,
  listMyGranularFertilizers,
  upsertMyGranularFertilizer,
  suggestMyGranularBlend,
  updateMyGranularProgram,
  showMyGranularProgram
};
