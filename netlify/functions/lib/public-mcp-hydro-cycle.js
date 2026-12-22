'use strict';

/**
 * Solución nutritiva — Programa del ciclo.
 * El ciclo del proyecto vive en hidroponia.cycleProgram.
 * El catálogo de la cuenta vive en profiles.custom_hydro_cycle_programs.
 * Las soluciones de una etapa: precargadas + profiles.custom_hydro_solutions.
 */

const write = require('./public-mcp-write');
const catalog = require('../../../assets/hydro-solution-catalog.js');
const cycleUi = require('../../../assets/hydro-cycle-program.js');

const MACROS = ['N_NH4', 'N_NO3', 'P', 'S', 'K', 'Ca', 'Mg'];
const MICROS = ['Fe', 'Mn', 'Zn', 'B', 'Cu', 'Mo'];
const EQ = { N_NO3: 14, N_NH4: 14, P: 31, K: 39.1, Ca: 20.04, Mg: 12.15, S: 16.03 };
const ALIAS = {
  amonio: 'N_NH4',
  nh4: 'N_NH4',
  n_nh4: 'N_NH4',
  nitrato: 'N_NO3',
  nitrico: 'N_NO3',
  no3: 'N_NO3',
  n_no3: 'N_NO3',
  fosforo: 'P',
  p: 'P',
  azufre: 'S',
  s: 'S',
  potasio: 'K',
  k: 'K',
  calcio: 'Ca',
  ca: 'Ca',
  magnesio: 'Mg',
  mg: 'Mg',
  fe: 'Fe',
  hierro: 'Fe',
  mn: 'Mn',
  manganeso: 'Mn',
  zn: 'Zn',
  zinc: 'Zn',
  b: 'B',
  boro: 'B',
  cu: 'Cu',
  cobre: 'Cu',
  mo: 'Mo',
  molibdeno: 'Mo'
};

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function round2(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function numOrNull(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function computeCE(meq) {
  let sum = 0;
  ['N_NO3', 'N_NH4', 'P', 'S', 'K', 'Ca', 'Mg'].forEach((k) => {
    sum += Number(meq && meq[k]) || 0;
  });
  return round2(sum / 20);
}

function emptyStage(name, index) {
  const meq = { N_NH4: 0, N_NO3: 0, P: 0, S: 0, K: 0, Ca: 0, Mg: 0, Cl: 0 };
  const ppm = { Fe: 0, Mn: 0, Zn: 0, B: 0, Cu: 0, Mo: 0 };
  MACROS.forEach((k) => {
    ppm[k] = 0;
  });
  return {
    id: 'cyc_' + Date.now() + '_' + index + '_' + Math.floor(Math.random() * 1e4),
    name: name || 'Etapa ' + (index + 1),
    solutionId: '',
    ce: '0',
    meq: meq,
    ppm: ppm
  };
}

function normalizeStage(raw, index) {
  const base = emptyStage('', index);
  if (raw && raw.id) base.id = String(raw.id);
  const name = raw && raw.name != null ? String(raw.name).trim() : '';
  base.name = name || 'Etapa ' + (index + 1);
  base.solutionId = raw && raw.solutionId ? String(raw.solutionId) : '';
  MACROS.forEach((k) => {
    base.meq[k] = round2(raw && raw.meq ? raw.meq[k] : 0);
    base.ppm[k] = round2(base.meq[k] * EQ[k]);
  });
  base.meq.Cl = round2(raw && raw.meq ? raw.meq.Cl : 0);
  MICROS.forEach((k) => {
    base.ppm[k] = round2(raw && raw.ppm ? raw.ppm[k] : 0);
  });
  base.ce = String(computeCE(base.meq));
  return base;
}

function cycleOf(data) {
  const hydro = data && data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {};
  const cp = hydro.cycleProgram && typeof hydro.cycleProgram === 'object' ? hydro.cycleProgram : {};
  const stages = Array.isArray(cp.stages) ? cp.stages.map((st, i) => normalizeStage(st, i)) : [];
  let active = cp.activeStageId && stages.some((st) => st.id === cp.activeStageId) ? cp.activeStageId : stages[0] ? stages[0].id : '';
  return {
    stages: stages,
    activeStageId: active,
    programId: cp.programId || '',
    programName: cp.programName || ''
  };
}

function ionKey(token) {
  const raw = String(token || '').trim();
  if (MACROS.indexOf(raw) >= 0 || MICROS.indexOf(raw) >= 0) return raw;
  return ALIAS[fold(raw)] || '';
}

function applyIons(stage, meqIn, ppmIn) {
  const meq = meqIn && typeof meqIn === 'object' ? meqIn : {};
  const ppm = ppmIn && typeof ppmIn === 'object' ? ppmIn : {};
  Object.keys(meq).forEach((key) => {
    const ion = ionKey(key);
    if (MACROS.indexOf(ion) < 0) return;
    const value = numOrNull(meq[key]);
    if (value == null || value < 0) return;
    stage.meq[ion] = round2(value);
  });
  Object.keys(ppm).forEach((key) => {
    const ion = ionKey(key);
    if (MICROS.indexOf(ion) < 0) return;
    const value = numOrNull(ppm[key]);
    if (value == null || value < 0) return;
    stage.ppm[ion] = round2(value);
  });
  MACROS.forEach((k) => {
    stage.ppm[k] = round2(stage.meq[k] * EQ[k]);
  });
  stage.ce = String(computeCE(stage.meq));
}

function findStage(stages, token) {
  if (token == null || String(token).trim() === '') return { ok: false, error: 'Di la etapa, por número o por nombre.' };
  const asNum = Number(token);
  if (Number.isFinite(asNum) && String(token).trim() === String(Math.round(asNum))) {
    const index = Math.round(asNum) - 1;
    if (index < 0 || index >= stages.length) return { ok: false, error: 'Esa etapa no está en el programa. Van del 1 al ' + stages.length + '.' };
    return { ok: true, index: index };
  }
  const wanted = fold(token);
  const hits = [];
  stages.forEach((st, index) => {
    if (fold(st.name) === wanted) hits.push(index);
  });
  if (!hits.length) return { ok: false, error: 'Esa etapa no está en el programa.' };
  if (hits.length > 1) return { ok: false, error: 'Ese nombre está en más de una etapa. Di el número.' };
  return { ok: true, index: hits[0] };
}

function phenologyOf(stage) {
  const ph = cycleUi.inferPhenologyFromMeq({
    meq: stage && stage.meq,
    ce: stage && stage.ce
  });
  return {
    id: ph.id,
    label: ph.label,
    short: ph.short,
    color: ph.color,
    why: ph.why,
    kToN: ph.kToN == null ? null : round2(ph.kToN),
    kPctCat: ph.kPctCat == null ? null : round2(ph.kPctCat),
    ce: ph.ce == null ? null : round2(ph.ce)
  };
}

function percentsOf(stage) {
  const meq = (stage && stage.meq) || {};
  const n = Number(meq.N_NO3) || 0;
  const p = Number(meq.P) || 0;
  const s = Number(meq.S) || 0;
  const k = Number(meq.K) || 0;
  const ca = Number(meq.Ca) || 0;
  const mg = Number(meq.Mg) || 0;
  const nh4 = Number(meq.N_NH4) || 0;
  const an = n + p + s;
  const cat = k + ca + mg;
  const catAll = cat + nh4;
  return {
    N_NO3: an > 0 ? round2((100 * n) / an) : 0,
    P: an > 0 ? round2((100 * p) / an) : 0,
    S: an > 0 ? round2((100 * s) / an) : 0,
    K: cat > 0 ? round2((100 * k) / cat) : 0,
    Ca: cat > 0 ? round2((100 * ca) / cat) : 0,
    Mg: cat > 0 ? round2((100 * mg) / cat) : 0,
    N_NH4: catAll > 0 ? round2((100 * nh4) / catAll) : 0
  };
}

function ternaryOf(stage) {
  const n = Number(stage.meq.N_NO3) || 0;
  const p = Number(stage.meq.P) || 0;
  const s = Number(stage.meq.S) || 0;
  const k = Number(stage.meq.K) || 0;
  const ca = Number(stage.meq.Ca) || 0;
  const mg = Number(stage.meq.Mg) || 0;
  const an = n + p + s;
  const cat = k + ca + mg;
  return {
    N_NO3: an > 0 ? round2((100 * n) / an) : 0,
    P: an > 0 ? round2((100 * p) / an) : 0,
    S: an > 0 ? round2((100 * s) / an) : 0,
    K: cat > 0 ? round2((100 * k) / cat) : 0,
    Ca: cat > 0 ? round2((100 * ca) / cat) : 0,
    Mg: cat > 0 ? round2((100 * mg) / cat) : 0
  };
}

function buildCycleView(data, projectName, params) {
  const cycle = cycleOf(data);
  if (!cycle.stages.length) {
    return { ok: false, error: 'Todavía no hay programa del ciclo en este proyecto.' };
  }
  let index = cycle.stages.findIndex((st) => st.id === cycle.activeStageId);
  if (index < 0) index = 0;
  if (params && (params.etapa != null || params.periodo != null)) {
    const found = findStage(cycle.stages, params.etapa != null ? params.etapa : params.periodo);
    if (!found.ok) return found;
    index = found.index;
  }
  const selected = cycle.stages[index];
  return {
    ok: true,
    view: {
      kind: 'hydro_cycle_program',
      project: projectName || '',
      program_name: cycle.programName || null,
      selected_index: index,
      stages: cycle.stages.map((st, i) => ({
        numero: i + 1,
        id: st.id,
        name: st.name,
        ce: Number(st.ce) || 0,
        meq: MACROS.reduce((out, k) => {
          out[k] = st.meq[k];
          return out;
        }, {}),
        micros_ppm: MICROS.reduce((out, k) => {
          out[k] = st.ppm[k];
          return out;
        }, {}),
        ternary: ternaryOf(st),
        phenology: phenologyOf(st)
      })),
      selected: {
        numero: index + 1,
        name: selected.name,
        ternary: ternaryOf(selected),
        phenology: phenologyOf(selected)
      },
      chart: {
        labels: cycle.stages.map((st) => st.name),
        meq: MACROS.reduce((out, k) => {
          out[k] = cycle.stages.map((st) => st.meq[k]);
          return out;
        }, {}),
        micros: MICROS.reduce((out, k) => {
          out[k] = cycle.stages.map((st) => st.ppm[k]);
          return out;
        }, {})
      },
      note: 'Programa del ciclo. Macros en meq/L. Micros en ppm. El triángulo es de la etapa elegida. El perfil de cada etapa usa K/N, %K y CE. Es orientativo. La CE la calcula la plataforma.'
    }
  };
}

function findSolution(token, solutions) {
  const wanted = fold(token);
  if (!wanted) return null;
  const hits = (solutions || []).filter((row) => fold(row.id) === wanted || fold(row.name) === wanted);
  if (hits.length === 1) return hits[0];
  const partial = (solutions || []).filter((row) => fold(row.name).indexOf(wanted) >= 0 || fold(row.id).indexOf(wanted) >= 0);
  if (partial.length === 1) return partial[0];
  return null;
}

function applyCycleEdit(data, params, solutions, programs) {
  const p = params || {};
  const primary = ['etapas', 'agregar_etapa', 'quitar_etapa', 'solucion', 'cargar_programa', 'etapa_activa'].filter((key) => p[key] != null && p[key] !== '');
  const editingStage = p.etapa != null && (p.meq || p.micros || p.nombre);
  if (!primary.length && !editingStage) return { ok: false, error: 'Di qué se cambia: etapas, agregar etapa, meq, micros, quitar etapa, solución o cargar programa.' };
  if (primary.length > 1) return { ok: false, error: 'Haz un cambio a la vez.' };
  if (primary.length === 1 && primary[0] !== 'agregar_etapa' && primary[0] !== 'solucion' && (p.meq || p.micros)) {
    return { ok: false, error: 'Haz un cambio a la vez.' };
  }
  if (p.solucion != null && p.etapa == null) return { ok: false, error: 'Para cargar una solución, di la etapa.' };
  const cycle = cycleOf(data);
  if (p.etapas != null) {
    const rows = Array.isArray(p.etapas) ? p.etapas : [];
    if (!rows.length) return { ok: false, error: 'El programa del ciclo necesita al menos una etapa.' };
    cycle.stages = rows.map((row, index) => {
      const stage = emptyStage(row && (row.nombre || row.name), index);
      if (row && row.id && cycle.stages.some((st) => st.id === row.id)) stage.id = String(row.id);
      applyIons(stage, row && (row.meq || row.meq_L), row && (row.micros || row.micros_ppm || row.ppm));
      return stage;
    });
    cycle.activeStageId = cycle.stages[0].id;
  } else if (p.cargar_programa != null) {
    const wanted = fold(p.cargar_programa);
    const hits = (programs || []).filter((row) => fold(row.id) === wanted || fold(row.name) === wanted);
    if (hits.length !== 1) return { ok: false, error: 'Ese programa no está en el catálogo de la cuenta. Lístalo antes.' };
    const prog = hits[0];
    cycle.stages = (prog.stages || []).map((st, i) => normalizeStage(st, i));
    if (!cycle.stages.length) return { ok: false, error: 'Ese programa no tiene etapas.' };
    cycle.activeStageId = prog.activeStageId && cycle.stages.some((st) => st.id === prog.activeStageId) ? prog.activeStageId : cycle.stages[0].id;
    cycle.programId = prog.id;
    cycle.programName = prog.name;
  } else {
    if (p.agregar_etapa != null) {
      const name = p.agregar_etapa === true ? '' : String(p.agregar_etapa).trim();
      const stage = emptyStage(name, cycle.stages.length);
      applyIons(stage, p.meq, p.micros);
      cycle.stages.push(stage);
      cycle.activeStageId = stage.id;
    } else {
      if (!cycle.stages.length) return { ok: false, error: 'Primero agrega una etapa.' };
      const token = p.etapa != null ? p.etapa : p.quitar_etapa != null ? p.quitar_etapa : p.etapa_activa;
      const found = findStage(cycle.stages, token);
      if (!found.ok) return found;
      const stage = cycle.stages[found.index];
      if (p.quitar_etapa != null) {
        if (cycle.stages.length <= 1) return { ok: false, error: 'Deja al menos una etapa.' };
        cycle.stages.splice(found.index, 1);
        if (cycle.activeStageId === stage.id) cycle.activeStageId = cycle.stages[0].id;
      } else if (p.solucion != null) {
        const recipe = findSolution(p.solucion, solutions);
        if (!recipe) return { ok: false, error: 'Esa solución no está en el catálogo. Lístalo antes. No se inventa la fórmula.' };
        const keep = stage.name;
        MACROS.forEach((k) => {
          stage.meq[k] = round2(recipe.meq && recipe.meq[k]);
        });
        MICROS.forEach((k) => {
          stage.ppm[k] = round2(recipe.ppm && recipe.ppm[k]);
        });
        stage.solutionId = recipe.id;
        stage.name = keep;
        MACROS.forEach((k) => {
          stage.ppm[k] = round2(stage.meq[k] * EQ[k]);
        });
        stage.ce = String(computeCE(stage.meq));
        cycle.activeStageId = stage.id;
      } else {
        if (p.nombre != null && String(p.nombre).trim()) stage.name = String(p.nombre).trim();
        if (p.meq || p.micros) applyIons(stage, p.meq, p.micros);
        if (p.etapa_activa != null) cycle.activeStageId = stage.id;
        else cycle.activeStageId = stage.id;
      }
    }
  }
  return { ok: true, cycle: cycle };
}

function applyCatalogEdit(programs, params) {
  const p = params || {};
  const items = Array.isArray(programs) ? programs.slice() : [];
  const wanted = fold(p.programa);
  const index = items.findIndex((row) => fold(row.id) === wanted || fold(row.name) === wanted);
  if (index < 0) return { ok: false, error: 'Ese programa no está en el catálogo de la cuenta.' };
  const prog = Object.assign({}, items[index]);
  prog.stages = (prog.stages || []).map((st, i) => normalizeStage(st, i));
  if (p.nombre_nuevo != null && String(p.nombre_nuevo).trim()) prog.name = String(p.nombre_nuevo).trim();
  if (p.quitar_etapa != null || p.etapa != null || p.meq || p.micros || p.nombre) {
    const found = findStage(prog.stages, p.quitar_etapa != null ? p.quitar_etapa : p.etapa);
    if (!found.ok) return found;
    if (p.quitar_etapa != null) {
      if (prog.stages.length <= 1) return { ok: false, error: 'Deja al menos una etapa.' };
      prog.stages.splice(found.index, 1);
    } else {
      const stage = prog.stages[found.index];
      if (p.nombre != null && String(p.nombre).trim()) stage.name = String(p.nombre).trim();
      applyIons(stage, p.meq, p.micros);
    }
  }
  prog.updatedAt = new Date().toISOString();
  items[index] = prog;
  return { ok: true, items: items, program: prog };
}

function bucketItems(blob) {
  if (Array.isArray(blob)) return blob;
  if (blob && Array.isArray(blob.items)) return blob.items;
  return [];
}

async function loadProfile(supabase, userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, custom_hydro_solutions, custom_hydro_cycle_programs')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { ok: false, error: 'profiles: ' + error.message };
  return {
    ok: true,
    solutions: bucketItems(data && data.custom_hydro_solutions).map((row) => catalog.normalize(row)).filter(Boolean),
    programs: bucketItems(data && data.custom_hydro_cycle_programs).filter((row) => row && row.name && Array.isArray(row.stages))
  };
}

function allSolutions(custom) {
  return catalog.builtIn.concat(custom || []);
}

function cycleRecipes(programs) {
  const out = [];
  (programs || []).forEach((prog) => {
    if (!prog || !Array.isArray(prog.stages)) return;
    prog.stages.forEach((st, i) => {
      if (!st) return;
      const sid = String(st.id || 'i' + i);
      const stageName = String(st.name || 'Etapa ' + (i + 1)).trim();
      const progName = String(prog.name || 'Programa').trim();
      out.push({
        id: 'cycleprog_stage:' + String(prog.id || '') + ':' + sid,
        name: progName + ' · ' + stageName,
        source: 'Programa del ciclo',
        meq: Object.assign({}, st.meq || {}),
        ppm: Object.assign({}, st.ppm || {})
      });
    });
  });
  return out;
}

function designRecipes(solutions, programs) {
  return (solutions || []).concat(cycleRecipes(programs));
}

function findDesignRecipe(token, recipes) {
  const wanted = fold(token);
  if (!wanted) return null;
  const hits = (recipes || []).filter((row) => fold(row.id) === wanted || fold(row.name) === wanted);
  if (hits.length === 1) return hits[0];
  const partial = (recipes || []).filter((row) => fold(row.name).indexOf(wanted) >= 0 || fold(row.id).indexOf(wanted) >= 0);
  if (partial.length === 1) return partial[0];
  return null;
}

function emptyDesignStage() {
  const stage = emptyStage('Solución nutritiva', 0);
  stage.id = 'hydro_' + Date.now();
  stage.ppm.Cl = 0;
  return stage;
}

function designStageOf(data) {
  const hydro = data && data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {};
  const stages = Array.isArray(hydro.stages) ? hydro.stages : [];
  const active = stages.find((st) => st && hydro.activeStageId && st.id === hydro.activeStageId) || stages[0] || null;
  if (!active) return emptyDesignStage();
  const stage = normalizeStage(active, 0);
  stage.id = active.id ? String(active.id) : stage.id;
  stage.solutionId = active.solutionId ? String(active.solutionId) : '';
  stage.name = active.name ? String(active.name) : stage.name;
  stage.ppm.Cl = round2(active.ppm && active.ppm.Cl != null ? active.ppm.Cl : active.meq && active.meq.Cl);
  return stage;
}

function applyDesignEdit(data, params, recipes) {
  const p = params || {};
  const hasSol = p.solucion != null && String(p.solucion).trim() !== '';
  const hasMeq = p.meq && typeof p.meq === 'object';
  const hasPpm = p.ppm && typeof p.ppm === 'object';
  const hasMicro = p.micros && typeof p.micros === 'object';
  const hasCl = p.cl != null && p.cl !== '';
  const edits = [hasSol, hasMeq, hasPpm, hasMicro || hasCl].filter(Boolean).length;
  if (!edits) return { ok: false, error: 'Di qué se cambia: solución del catálogo, meq, ppm, micros o cloro.' };
  if (hasSol && (hasMeq || hasPpm || hasMicro || hasCl)) return { ok: false, error: 'Primero elige la solución. Después edita los iones.' };
  if (hasMeq && hasPpm) return { ok: false, error: 'Edita en meq o en ppm, no los dos a la vez.' };
  const stage = designStageOf(data);
  if (hasSol) {
    const recipe = findDesignRecipe(p.solucion, recipes);
    if (!recipe) return { ok: false, error: 'Esa solución no está en el catálogo. Lístalo antes. No se inventa la fórmula.' };
    MACROS.forEach((k) => {
      stage.meq[k] = round2(recipe.meq && recipe.meq[k]);
    });
    MICROS.forEach((k) => {
      stage.ppm[k] = round2(recipe.ppm && recipe.ppm[k]);
    });
    stage.solutionId = recipe.id;
    stage.name = recipe.name;
    MACROS.forEach((k) => {
      stage.ppm[k] = round2(stage.meq[k] * EQ[k]);
    });
    stage.ce = String(computeCE(stage.meq));
  } else {
    if (hasPpm) {
      Object.keys(p.ppm).forEach((key) => {
        const ion = ionKey(key);
        if (MACROS.indexOf(ion) < 0) return;
        const value = numOrNull(p.ppm[key]);
        if (value == null || value < 0) return;
        stage.meq[ion] = round2(value / EQ[ion]);
      });
    }
    if (hasMeq) applyIons(stage, p.meq, null);
    if (hasMicro) applyIons(stage, null, p.micros);
    if (hasCl) {
      const cl = numOrNull(p.cl);
      if (cl == null || cl < 0) return { ok: false, error: 'El cloro va en ppm, de 0 para arriba.' };
      stage.ppm.Cl = round2(cl);
    }
    MACROS.forEach((k) => {
      stage.ppm[k] = round2(stage.meq[k] * EQ[k]);
    });
    stage.ce = String(computeCE(stage.meq));
  }
  return { ok: true, stage: stage };
}

function buildDesignView(data, projectName) {
  const hydro = data && data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {};
  const stages = Array.isArray(hydro.stages) ? hydro.stages : [];
  if (!stages.length) return { ok: false, error: 'Todavía no hay solución nutritiva en este proyecto.' };
  const stage = designStageOf(data);
  const ph = phenologyOf(stage);
  return {
    ok: true,
    view: {
      kind: 'hydro_solution',
      project: projectName || '',
      solution: stage.name || 'Solución nutritiva',
      solution_id: stage.solutionId || null,
      ce: Number(stage.ce) || 0,
      meq: MACROS.reduce((out, k) => {
        out[k] = stage.meq[k];
        return out;
      }, {}),
      percents: percentsOf(stage),
      ppm: MACROS.reduce((out, k) => {
        out[k] = stage.ppm[k];
        return out;
      }, {}),
      micros_ppm: MICROS.reduce((out, k) => {
        out[k] = stage.ppm[k];
        return out;
      }, { Cl: stage.ppm.Cl || 0 }),
      ternary: ternaryOf(stage),
      phenology: ph,
      note: 'Solución nutritiva del proyecto. Macros en meq/L. El % de aniones es sobre NO₃+P+S. El % de K, Ca y Mg es sobre K+Ca+Mg. NH₄ queda fuera del triángulo. Las ppm son del elemento: meq × peso equivalente. El perfil usa K/N, %K y CE. Es orientativo. La CE la calcula la plataforma.'
    }
  };
}

function solutionBrief(row, custom) {
  return {
    id: row.id,
    name: row.name,
    source: row.source || (custom ? 'Personalizada' : ''),
    propia: !!custom,
    meq: row.meq,
    micros_ppm: row.ppm
  };
}

function profileClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return require('@supabase/supabase-js').createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function listMyHydroSolutions(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const supabaseClient = profileClient();
  if (!supabaseClient) return { ok: false, error: 'Supabase no configurado.' };
  const profile = await loadProfile(supabaseClient, gate.userId);
  if (!profile.ok) return profile;
  const q = fold(params && params.q);
  const rows = catalog.builtIn
    .map((row) => solutionBrief(row, false))
    .concat(cycleRecipes(profile.programs).map((row) => solutionBrief(row, false)))
    .concat(profile.solutions.map((row) => solutionBrief(row, true)))
    .filter((row) => !q || fold(row.name).indexOf(q) >= 0 || fold(row.id).indexOf(q) >= 0);
  return {
    ok: true,
    message: 'Catálogo de soluciones nutritivas: ' + rows.length + '. Literatura, etapas de programas del ciclo y soluciones propias.',
    solutions: rows
  };
}

async function listMyHydroCyclePrograms(user) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const supabase = profileClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const profile = await loadProfile(supabase, gate.userId);
  if (!profile.ok) return profile;
  return {
    ok: true,
    message: profile.programs.length ? 'Programas del ciclo de la cuenta: ' + profile.programs.length + '.' : 'La cuenta todavía no tiene programas del ciclo guardados.',
    programs: profile.programs.map((row) => ({
      id: row.id,
      name: row.name,
      stages_count: row.stages.length,
      stages: row.stages.map((st, i) => ({
        numero: i + 1,
        name: st.name,
        meq: st.meq,
        micros_ppm: st.ppm
      }))
    }))
  };
}

async function saveProjectCycle(loaded, gate, cycle, expected) {
  const data = Object.assign({}, loaded.row.data || {});
  const hydro = Object.assign({}, data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {});
  hydro.cycleProgram = {
    stages: cycle.stages,
    activeStageId: cycle.activeStageId,
    programId: cycle.programId || '',
    programName: cycle.programName || ''
  };
  hydro.lastUpdated = new Date().toISOString();
  data.hidroponia = hydro;
  return write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    expected
  );
}

async function updateMyHydroCycleProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const profile = await loadProfile(loaded.supabase, gate.userId);
  if (!profile.ok) return profile;
  const edited = applyCycleEdit(loaded.row.data || {}, p, allSolutions(profile.solutions), profile.programs);
  if (!edited.ok) return edited;
  const saved = await saveProjectCycle(loaded, gate, edited.cycle, p.expected_updated_at);
  if (!saved.ok) return saved;
  const view = buildCycleView(saved.row.data || {}, saved.row.name || saved.row.title, {});
  return {
    ok: true,
    message: 'Quedó el programa del ciclo en «' + (saved.row.name || saved.row.title) + '».',
    view: view.ok ? view.view : null,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_CYCLE_VIEW_URI
  };
}

async function showMyHydroCycleProgram(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const built = buildCycleView(loaded.row.data || {}, loaded.row.name || loaded.row.title, params || {});
  if (!built.ok) return built;
  return {
    ok: true,
    message: 'Programa del ciclo de ' + (built.view.project || 'este proyecto') + '.',
    view: built.view,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_CYCLE_VIEW_URI
  };
}

async function upsertMyHydroCycleCatalog(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const title = String(p.titulo || p.title || '').trim();
  if (!title) return { ok: false, error: 'Guardar programa pide un título.' };
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const cycle = cycleOf(loaded.row.data || {});
  if (!cycle.stages.length) return { ok: false, error: 'Primero arma el programa del ciclo en el proyecto.' };
  const profile = await loadProfile(loaded.supabase, gate.userId);
  if (!profile.ok) return profile;
  const items = profile.programs.slice();
  const idx = items.findIndex((row) => fold(row.name) === fold(title));
  const entry = {
    id: idx >= 0 ? items[idx].id : 'cycleprog_' + Date.now(),
    name: title,
    type: 'cycle',
    stages: cycle.stages,
    activeStageId: cycle.activeStageId,
    updatedAt: new Date().toISOString()
  };
  if (idx >= 0) items[idx] = entry;
  else items.push(entry);
  const { error } = await loaded.supabase
    .from('profiles')
    .update({
      custom_hydro_cycle_programs: { items: items, updatedAt: entry.updatedAt },
      updated_at: entry.updatedAt
    })
    .eq('id', gate.userId);
  if (error) return { ok: false, error: 'No se pudo guardar el catálogo de programas: ' + error.message };
  cycle.programId = entry.id;
  cycle.programName = entry.name;
  const saved = await saveProjectCycle(loaded, gate, cycle, p.expected_updated_at);
  if (!saved.ok) return saved;
  return {
    ok: true,
    message: idx >= 0 ? 'Se actualizó el programa «' + title + '» en el catálogo de la cuenta.' : 'Quedó el programa «' + title + '» en el catálogo de la cuenta.',
    program: { id: entry.id, name: entry.name, stages_count: entry.stages.length }
  };
}

async function updateMyHydroCycleCatalog(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  if (!String(p.programa || '').trim()) return { ok: false, error: 'Di el título del programa del catálogo.' };
  const supabase = profileClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  const profile = await loadProfile(supabase, gate.userId);
  if (!profile.ok) return profile;
  const edited = applyCatalogEdit(profile.programs, p);
  if (!edited.ok) return edited;
  const stamp = new Date().toISOString();
  const { error } = await supabase
    .from('profiles')
    .update({
      custom_hydro_cycle_programs: { items: edited.items, updatedAt: stamp },
      updated_at: stamp
    })
    .eq('id', gate.userId);
  if (error) return { ok: false, error: 'No se pudo editar el catálogo de programas: ' + error.message };
  return {
    ok: true,
    message: 'Quedó editado el programa «' + edited.program.name + '» en el catálogo de la cuenta.',
    program: {
      id: edited.program.id,
      name: edited.program.name,
      stages: edited.program.stages.map((st, i) => ({ numero: i + 1, name: st.name, meq: st.meq, micros_ppm: st.ppm, ce: st.ce }))
    }
  };
}

async function saveProjectDesign(loaded, gate, stage, expected) {
  const data = Object.assign({}, loaded.row.data || {});
  const hydro = Object.assign({}, data.hidroponia && typeof data.hidroponia === 'object' ? data.hidroponia : {});
  hydro.stages = [stage];
  hydro.activeStageId = stage.id;
  hydro.lastUpdated = new Date().toISOString();
  data.hidroponia = hydro;
  return write.persistProjectRow(
    loaded.supabase,
    gate.userId,
    loaded.row.id,
    loaded.row.name,
    loaded.row.title,
    data,
    expected
  );
}

async function updateMyHydroSolution(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const p = params || {};
  const loaded = await write.loadOwnProject(gate.userId, p.project_id);
  if (!loaded.ok) return loaded;
  const profile = await loadProfile(loaded.supabase, gate.userId);
  if (!profile.ok) return profile;
  const edited = applyDesignEdit(loaded.row.data || {}, p, designRecipes(allSolutions(profile.solutions), profile.programs));
  if (!edited.ok) return edited;
  const saved = await saveProjectDesign(loaded, gate, edited.stage, p.expected_updated_at);
  if (!saved.ok) return saved;
  const view = buildDesignView(saved.row.data || {}, saved.row.name || saved.row.title);
  return {
    ok: true,
    message: 'Quedó la solución nutritiva en «' + (saved.row.name || saved.row.title) + '».',
    view: view.ok ? view.view : null,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_SOLUTION_VIEW_URI
  };
}

async function showMyHydroSolution(user, params) {
  const gate = write.requireUser(user);
  if (!gate.ok) return gate;
  const loaded = await write.loadOwnProject(gate.userId, params && params.project_id);
  if (!loaded.ok) return loaded;
  const built = buildDesignView(loaded.row.data || {}, loaded.row.name || loaded.row.title);
  if (!built.ok) return built;
  return {
    ok: true,
    message: 'Solución nutritiva de ' + (built.view.project || 'este proyecto') + '.',
    view: built.view,
    _uiResourceUri: require('./public-mcp-ui').HYDRO_SOLUTION_VIEW_URI
  };
}

module.exports = {
  applyCycleEdit,
  applyCatalogEdit,
  applyDesignEdit,
  buildCycleView,
  buildDesignView,
  cycleRecipes,
  listMyHydroSolutions,
  listMyHydroCyclePrograms,
  updateMyHydroCycleProgram,
  showMyHydroCycleProgram,
  upsertMyHydroCycleCatalog,
  updateMyHydroCycleCatalog,
  updateMyHydroSolution,
  showMyHydroSolution
};
