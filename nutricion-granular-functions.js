// =====================================================
// NUTRICIÓN GRANULAR - FUNCIONES SIMPLIFICADAS
// =====================================================

// Base de datos de materias primas (orden: N → P → K → Ca → Mg+K/Mg → SO4/sulfatos → micros → complejos; personalizados al final al cargar)
const MATERIALS_DB = {
  // Nitrogenados
  'Urea': { N: 46, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Fosfonitrato 33-03-00': { N: 33, P2O5: 3, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Sulfato de Amonio Granular': { N: 21, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 72, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Fosforados
  'DAP': { N: 18, P2O5: 46, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'MAP': { N: 11, P2O5: 52, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Superfosfato Simple': { N: 0, P2O5: 18, K2O: 0, CaO: 12, S: 0, SO4: 12, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Superfosfato Triple': { N: 0, P2O5: 45, K2O: 0, CaO: 13, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Potasio (SOP, Cloruro, Nitrato, Silicato)
  'Sulfato de Potasio': { N: 0, P2O5: 0, K2O: 50, CaO: 0, S: 0, SO4: 52, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Cloruro de Potasio': { N: 0, P2O5: 0, K2O: 60, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Nitrato de Potasio': { N: 13, P2O5: 0, K2O: 46, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Silicato de Potasio': { N: 0, P2O5: 0, K2O: 23, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 26, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Calcio
  'Nitrato de Calcio': { N: 15.5, P2O5: 0, K2O: 0, CaO: 26, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Equivalente tipo Nitrabor (Yara): nitrato de calcio con boro; nombre genérico en catálogo
  'Nitrato de Calcio + Boro': { N: 15.4, P2O5: 0, K2O: 0, CaO: 25.6, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0.3, Mn: 0, Cu: 0, Mo: 0 },
  // Magnesio (K+Mg, sulfato Mg)
  'Sulfato de K y Mg': { N: 0, P2O5: 0, K2O: 22, CaO: 0, S: 0, SO4: 68.91, MgO: 18, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Sulfato de Magnesio': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 40, MgO: 16, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Micros: Fe, Mn, Zn, B, Cu, Mo
  'Sulfato de Hierro': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 55, MgO: 0, SiO2: 0, Zn: 0, Fe: 20, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Sulfato de Manganeso': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 55, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 32, Cu: 0, Mo: 0 },
  'Sulfato de Zinc': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 52, MgO: 0, SiO2: 0, Zn: 36, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  'Boro Granular': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 15, Mn: 0, Cu: 0, Mo: 0 },
  'Sulfato de Cobre': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 37, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 25, Mo: 0 },
  'Molibdato de Sodio': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 39 },
  'Micro Mix': { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 6.25, MgO: 4, SiO2: 0, Zn: 4, Fe: 8, B: 1, Mn: 1, Cu: 0, Mo: 0.06 },
  // Complejos NPK
  'Complejo 12-11-18': { N: 12, P2O5: 11, K2O: 18, CaO: 0, S: 0, SO4: 24, MgO: 2.7, SiO2: 0, Zn: 0.02, Fe: 0.2, B: 0.015, Mn: 0.02, Cu: 0, Mo: 0 },
  'Complejo 12-12-17': { N: 12, P2O5: 12, K2O: 17, CaO: 0, S: 0, SO4: 24, MgO: 2, SiO2: 0, Zn: 0.01, Fe: 0, B: 0.02, Mn: 0, Cu: 0, Mo: 0 },
  'Complejo Triple 16': { N: 16, P2O5: 16, K2O: 16, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
  // Misma fórmula que el soluble 13-4-25 Zn+B. En granular el N es total (5.3 nítrico + 7.7 amoniacal).
  '13-4-25 Zn+B': { N: 13, P2O5: 4, K2O: 25, CaO: 0, S: 0, SO4: 27, MgO: 0, SiO2: 0, Zn: 0.08, Fe: 0, B: 0.08, Mn: 0, Cu: 0, Mo: 0 },
  // Mezcla tipo Complex 12-11-18 (~70%) + Nitrabor (~30%): NPK rotulado ~13-8-12 con Ca y B.
  // Valores = ponderado de fichas Yara MX (Complex + Nitrabor); no se usa marca comercial.
  '13-8-12 Ca+B': { N: 13, P2O5: 7.7, K2O: 12.6, CaO: 7.7, S: 0, SO4: 16.8, MgO: 1.9, SiO2: 0, Zn: 0.014, Fe: 0.14, B: 0.1, Mn: 0.014, Cu: 0, Mo: 0 }
};

// Copia fija de materias primas precargadas (granular) para el modal de consulta (no se mezcla con personalizados)
const GRANULAR_BASE_MATERIALS = {};
Object.keys(MATERIALS_DB).forEach(name => {
  GRANULAR_BASE_MATERIALS[name] = { ...MATERIALS_DB[name] };
});

// Variables globales simples
let applications = [];
let appCounter = 1;
let granularPriceOverrides = {};

function granularProgramUI() {
  return typeof window !== 'undefined' ? window.NpGranularUI : null;
}

function granularProgramT(key, fallback) {
  const ui = granularProgramUI();
  return ui ? ui.t(key, fallback) : fallback;
}

function granularProgramUnit(kind, fallback) {
  const ui = granularProgramUI();
  return ui ? ui.unit(kind) : fallback;
}

function granularProgramInputFromSI(value, kind) {
  const ui = granularProgramUI();
  return ui ? ui.inputFromSI(value, kind) : String(value);
}

function granularProgramResultFromSI(value, kind) {
  const ui = granularProgramUI();
  return ui ? ui.resultFromSI(value, kind) : (parseFloat(value) || 0).toFixed(2);
}

function granularProgramToSI(value, kind) {
  const ui = granularProgramUI();
  return ui ? ui.toSI(value, kind) : Number(value);
}

function granularMaterialDisplayName(name) {
  const ui = granularProgramUI();
  return ui ? ui.materialName(name) : name;
}

function granularPriceApi() {
  return typeof window !== 'undefined' ? window.NpFertilizerPrice : null;
}

function granularPriceLabels() {
  const api = granularPriceApi();
  return api ? api.labels() : {
    price: granularProgramT('price', 'Precio'),
    priceUnit: 'USD/t',
    cost: granularProgramT('cost', 'Costo'),
    totalCost: granularProgramT('total_cost', 'Costo total'),
    costAreaUnit: 'USD/ha'
  };
}

function granularLoadPriceOverrides() {
  try {
    const profile = loadUserProfile();
    const api = granularPriceApi();
    const cloudSynced = profile && profile.customGranularMaterials && profile.customGranularMaterials.__priceOverrides;
    const raw = (profile && profile.granularPriceOverrides) || cloudSynced || {};
    granularPriceOverrides = api ? api.normalizeOverrides(raw) : raw;
  } catch (e) {
    granularPriceOverrides = {};
  }
  return granularPriceOverrides;
}

function granularPersistPriceOverrides(overrides) {
  const api = granularPriceApi();
  granularPriceOverrides = api ? api.normalizeOverrides(overrides) : (overrides || {});
  const profile = loadUserProfile();
  if (profile) {
    profile.granularPriceOverrides = granularPriceOverrides;
    profile.customGranularMaterials = profile.customGranularMaterials || {};
    profile.customGranularMaterials.__priceOverrides = granularPriceOverrides;
    saveUserProfile(profile);
  } else {
    try { localStorage.setItem('granularPriceOverrides_global_user', JSON.stringify(granularPriceOverrides)); } catch (e) {}
  }
  return granularPriceOverrides;
}

function granularResolveMaterialPrice(name) {
  const api = granularPriceApi();
  const material = MATERIALS_DB[name] || {};
  if (api) {
    return api.resolvePriceUsdPerTonne(name, {
      customItems: [{ id: name, name: name, priceUsdPerTonne: material.priceUsdPerTonne }],
      priceOverrides: granularPriceOverrides
    });
  }
  return parseFloat(material.priceUsdPerTonne) || parseFloat(granularPriceOverrides[name]) || 0;
}

function granularMaterialKgHa(app, material) {
  const dose = parseFloat(app && app.doseKgHa) || 0;
  const percentage = parseFloat(material && material.percentage) || 0;
  return dose * percentage / 100;
}

function granularMaterialCostUsdPerHa(app, material) {
  const api = granularPriceApi();
  const price = granularResolveMaterialPrice(material && material.name);
  const kgHa = granularMaterialKgHa(app, material);
  return api ? api.costUsdPerHaFromKgHa(kgHa, price) : (kgHa / 1000) * price;
}

function granularAreaCostText(usdPerHa) {
  const api = granularPriceApi();
  const shown = api ? api.toDisplayAreaCost(usdPerHa) : usdPerHa;
  const unit = api ? api.costAreaUnitLabel() : 'USD/ha';
  const money = api ? api.formatMoney(shown) : (parseFloat(shown) || 0).toFixed(2);
  return money + ' ' + unit;
}

function isAutoGranularAppTitle(title) {
  return typeof title === 'string' && (
    /^\d+\s*ª\s*Aplicación\s+Granular$/i.test(title.trim()) ||
    /^Granular Application\s+\d+$/i.test(title.trim())
  );
}

function granularApplicationDisplayTitle(app) {
  if (!app) return '';
  const ui = granularProgramUI();
  return isAutoGranularAppTitle(app.title) && ui ? ui.autoApplicationTitle(app.number) : app.title;
}

function granularFoldTitle(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function granularApplicationGroupKey(app) {
  const title = String((app && app.title) || '').trim();
  const materials = app && Array.isArray(app.materials) ? app.materials : [];
  if (materials.length !== 1 || !title) return title;
  const parts = title.split('·').map(function (part) { return part.trim(); }).filter(Boolean);
  if (parts.length < 2) return title;
  const last = granularFoldTitle(parts[parts.length - 1]);
  const material = granularFoldTitle(materials[0] && materials[0].name);
  if (!last || !material) return title;
  if (material === last || material.indexOf(last) === 0 || last.indexOf(material) === 0) {
    return parts.slice(0, -1).join(' · ');
  }
  return title;
}

function integrateSplitGranularApplications(list) {
  const apps = Array.isArray(list) ? list : [];
  const groups = [];
  const indexByKey = {};
  apps.forEach(function (app) {
    const key = granularApplicationGroupKey(app) || String((app && app.id) || groups.length);
    if (indexByKey[key] == null) {
      indexByKey[key] = groups.length;
      groups.push({ key: key, apps: [app] });
    } else {
      groups[indexByKey[key]].apps.push(app);
    }
  });
  const out = [];
  groups.forEach(function (group) {
    const splittable = group.apps.length > 1 && group.apps.every(function (app) {
      const materials = Array.isArray(app.materials) ? app.materials : [];
      return materials.length === 1 && Math.abs((parseFloat(materials[0].percentage) || 0) - 100) < 0.05 && (parseFloat(app.doseKgHa) || 0) > 0;
    });
    if (!splittable) {
      group.apps.forEach(function (app) { out.push(app); });
      return;
    }
    const dose = group.apps.reduce(function (sum, app) { return sum + (parseFloat(app.doseKgHa) || 0); }, 0);
    const materials = group.apps.map(function (app) {
      const material = app.materials[0] || {};
      const kg = parseFloat(app.doseKgHa) || 0;
      const percentage = dose > 0 ? (kg / dose) * 100 : 0;
      const oldPct = parseFloat(material.percentage) || 100;
      const row = { name: material.name, percentage: percentage };
      GRANULAR_PROGRAM_NUTRIENTS.forEach(function (key) {
        const stored = parseFloat(material[key]) || 0;
        const raw = oldPct > 0 ? (stored * 100) / oldPct : stored;
        row[key] = (raw * percentage) / 100;
      });
      return row;
    });
    const sumPct = materials.reduce(function (sum, row) { return sum + (parseFloat(row.percentage) || 0); }, 0);
    if (materials.length && Math.abs(sumPct - 100) > 0.001) {
      materials[materials.length - 1].percentage += 100 - sumPct;
    }
    const merged = {
      id: group.apps[0].id,
      number: out.length + 1,
      title: group.key,
      doseKgHa: dose,
      materials: materials,
      composition: {},
      results: {}
    };
    calculateTotals(merged);
    GRANULAR_PROGRAM_NUTRIENTS.forEach(function (key) {
      merged.results[key] = ((parseFloat(merged.composition[key]) || 0) * dose) / 100;
    });
    out.push(merged);
  });
  out.forEach(function (app, index) { app.number = index + 1; });
  return out;
}

function normalizeGranularApplicationTitles() {
  if (!Array.isArray(applications)) {
    applications = [];
    appCounter = 1;
    return;
  }
  applications.forEach((app, idx) => {
    if (!app || typeof app !== 'object') return;
    const nextNumber = idx + 1;
    const nextTitle = `${nextNumber}ª Aplicación Granular`;
    if (!app.title || isAutoGranularAppTitle(app.title)) {
      app.title = nextTitle;
    }
    app.number = nextNumber;
  });
  appCounter = applications.length + 1;
}

function getCurrentUserId() {
  try {
    return localStorage.getItem('nutriplant_user_id');
  } catch {
    return null;
  }
}

function loadUserProfile() {
  const userId = getCurrentUserId();
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`nutriplant_user_${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveUserProfile(profile) {
  const userId = getCurrentUserId();
  if (!userId || !profile) return;
  try {
    localStorage.setItem(`nutriplant_user_${userId}`, JSON.stringify(profile));
    if (profile.customGranularMaterials && typeof profile.customGranularMaterials === 'object' && typeof window.nutriplantSyncCustomGranularMaterialsToCloud === 'function') {
      try { window.nutriplantSyncCustomGranularMaterialsToCloud(userId, profile.customGranularMaterials); } catch (e) { console.warn('Sync materiales granulares a nube:', e); }
    }
  } catch (e) {
    console.warn('saveUserProfile error', e);
  }
}

function getUserCustomMaterialsMap() {
  const profile = loadUserProfile();
  let custom = profile && profile.customGranularMaterials;
  if (custom && typeof custom === 'object' && Object.keys(custom).length > 0) {
    const items = { ...custom };
    delete items.__priceOverrides;
    return items;
  }
  // Sin sesión o perfil vacío: cargar desde fallback para que persistan tras reinicio
  try {
    const raw = localStorage.getItem('granularCustomMaterials_global_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {};
}

function loadUserCustomMaterials() {
  granularLoadPriceOverrides();
  if (!Object.keys(granularPriceOverrides).length) {
    try {
      const raw = localStorage.getItem('granularPriceOverrides_global_user');
      if (raw) granularPriceOverrides = JSON.parse(raw) || {};
    } catch (e) {}
  }
  const custom = getUserCustomMaterialsMap();
  Object.keys(custom).forEach(name => {
    if (!name) return;
    MATERIALS_DB[name] = { ...custom[name] };
  });
  // Si hay sesión y había datos en fallback, subirlos al perfil/nube y limpiar fallback
  const uid = getCurrentUserId();
  if (uid) {
    try {
      const raw = localStorage.getItem('granularCustomMaterials_global_user');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          Object.keys(parsed).forEach(name => {
            if (name && parsed[name]) saveUserCustomMaterial(name, parsed[name]);
          });
          localStorage.removeItem('granularCustomMaterials_global_user');
        }
      }
    } catch (e) {}
  }
}

/** Carga materiales granulares desde la nube (si hay) y los aplica; luego carga desde local. Retorna Promise. */
function ensureCustomGranularMaterialsLoaded() {
  const userId = getCurrentUserId();
  if (!userId) return Promise.resolve();
  if (typeof window.nutriplantFetchCustomGranularMaterialsFromCloud !== 'function') return Promise.resolve();
  return window.nutriplantFetchCustomGranularMaterialsFromCloud(userId).then(function(cloudData) {
    if (cloudData && typeof cloudData === 'object' && Object.keys(cloudData).length > 0) {
      var profile = loadUserProfile() || {};
      profile.customGranularMaterials = cloudData;
      try { localStorage.setItem('nutriplant_user_' + userId, JSON.stringify(profile)); } catch (e) {}
      console.log('✅ Materiales granulares personalizados cargados desde la nube');
    }
  }).catch(function() {}).then(function() {
    loadUserCustomMaterials();
  });
}

function saveUserCustomMaterial(name, composition) {
  const userId = getCurrentUserId();
  if (userId) {
    const profile = loadUserProfile() || {};
    if (!profile.customGranularMaterials || typeof profile.customGranularMaterials !== 'object') {
      profile.customGranularMaterials = {};
    }
    profile.customGranularMaterials[name] = { ...composition };
    saveUserProfile(profile);
  } else {
    try {
      const raw = localStorage.getItem('granularCustomMaterials_global_user');
      const data = raw ? JSON.parse(raw) : {};
      if (typeof data !== 'object') return;
      data[name] = { ...composition };
      localStorage.setItem('granularCustomMaterials_global_user', JSON.stringify(data));
    } catch (e) {}
  }
}

function clearUserCustomMaterials() {
  if (!confirm(granularProgramT('confirm_clear_catalog', '¿Eliminar todo el catálogo personal de materias primas?'))) return;
  const userId = getCurrentUserId();
  const custom = getUserCustomMaterialsMap();
  Object.keys(custom).forEach(name => {
    if (MATERIALS_DB[name]) delete MATERIALS_DB[name];
  });
  if (userId) {
    const profile = loadUserProfile() || {};
    profile.customGranularMaterials = {};
    saveUserProfile(profile);
  } else {
    try {
      localStorage.setItem('granularCustomMaterials_global_user', JSON.stringify({}));
    } catch (e) {}
  }
  renderApplications();
  renderUserCustomMaterialsList();
  alert(granularProgramT('catalog_cleared', '✅ Catálogo personal limpiado'));
}

function renderUserCustomMaterialsList() {
  const container = document.getElementById('customMaterialsList');
  if (!container) return;
  const custom = getUserCustomMaterialsMap();
  const names = Object.keys(custom);
  if (names.length === 0) {
    container.innerHTML = `<div style="color:#6b7280;">${granularProgramT('no_custom_fertilizers', 'Sin materias primas personalizadas.')}</div>`;
    return;
  }
  container.innerHTML = names.map(name => {
    const encoded = encodeURIComponent(name);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #e5e7eb;">
        <span>${name}</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="btn btn-secondary" style="padding:4px 8px;font-size:0.8rem;" onclick="openEditCustomMaterial('${encoded}')">${granularProgramT('edit', 'Editar')}</button>
          <button class="btn btn-secondary" style="padding:4px 8px;font-size:0.8rem;" onclick="removeUserCustomMaterial('${encoded}')">${granularProgramT('remove', 'Eliminar')}</button>
        </div>
      </div>
    `;
  }).join('');
}

function removeUserCustomMaterial(encodedName) {
  const name = decodeURIComponent(encodedName || '');
  if (!name) return;
  if (!confirm(granularProgramT('confirm_remove_catalog_item', `¿Eliminar "${name}" del catálogo personal?`))) return;
  const userId = getCurrentUserId();
  if (userId) {
    const profile = loadUserProfile() || {};
    const custom = profile.customGranularMaterials || {};
    if (custom[name]) delete custom[name];
    profile.customGranularMaterials = custom;
    saveUserProfile(profile);
  } else {
    try {
      const raw = localStorage.getItem('granularCustomMaterials_global_user');
      const data = raw ? JSON.parse(raw) : {};
      if (data[name]) delete data[name];
      localStorage.setItem('granularCustomMaterials_global_user', JSON.stringify(data));
    } catch (e) {}
  }
  if (MATERIALS_DB[name]) delete MATERIALS_DB[name];
  applications.forEach(app => {
    app.materials.forEach(mat => {
      if (mat.name === name) mat.name = '';
    });
  });
  renderApplications();
  renderUserCustomMaterialsList();
}

function openEditCustomMaterial(encodedName) {
  const name = decodeURIComponent(encodedName || '');
  if (!name) return;
  const custom = getUserCustomMaterialsMap();
  if (!custom[name]) return;
  if (!document.querySelector('.material-modal-overlay')) {
    showNewMaterialModal('');
  }
  const modal = document.querySelector('.material-modal-overlay');
  if (!modal) return;
  const header = modal.querySelector('.material-modal-header h3');
  if (header) header.textContent = granularProgramT('custom_fertilizer_edit', '✏️ Editar Materia Prima Personalizada');
  modal.dataset.editName = name;
  const saveBtn = modal.querySelector('#newMaterialSaveBtn');
  if (saveBtn) {
    saveBtn.textContent = granularProgramT('save_changes', 'Guardar cambios');
    saveBtn.setAttribute('onclick', 'saveEditedCustomMaterial()');
  }
  document.getElementById('newMaterialName').value = name;
  const comp = custom[name] || {};
  document.getElementById('newMaterialN').value = comp.N ?? 0;
  document.getElementById('newMaterialP2O5').value = comp.P2O5 ?? 0;
  document.getElementById('newMaterialK2O').value = comp.K2O ?? 0;
  document.getElementById('newMaterialCaO').value = comp.CaO ?? 0;
  document.getElementById('newMaterialMgO').value = comp.MgO ?? 0;
  document.getElementById('newMaterialSO4').value = (granularFoldSToSo4(comp)).toFixed(2);
  document.getElementById('newMaterialFe').value = comp.Fe ?? 0;
  document.getElementById('newMaterialMn').value = comp.Mn ?? 0;
  document.getElementById('newMaterialB').value = comp.B ?? 0;
  document.getElementById('newMaterialZn').value = comp.Zn ?? 0;
  document.getElementById('newMaterialCu').value = comp.Cu ?? 0;
  document.getElementById('newMaterialMo').value = comp.Mo ?? 0;
  document.getElementById('newMaterialSiO2').value = comp.SiO2 ?? 0;
  document.getElementById('newMaterialPrice').value = granularPriceApi()
    ? granularPriceApi().toDisplayPrice(comp.priceUsdPerTonne || 0)
    : (comp.priceUsdPerTonne || 0);
}

function saveEditedCustomMaterial() {
  const modal = document.querySelector('.material-modal-overlay');
  if (!modal) return;
  const originalName = modal.dataset.editName || '';
  if (!originalName) return;
  const name = document.getElementById('newMaterialName').value.trim();
  if (!name) {
    alert(granularProgramT('material_name_required', '⚠️ Por favor ingresa el nombre de la materia prima'));
    return;
  }
  const composition = {
    N: parseFloat(document.getElementById('newMaterialN').value) || 0,
    P2O5: parseFloat(document.getElementById('newMaterialP2O5').value) || 0,
    K2O: parseFloat(document.getElementById('newMaterialK2O').value) || 0,
    CaO: parseFloat(document.getElementById('newMaterialCaO').value) || 0,
    S: 0,
    SO4: parseFloat(document.getElementById('newMaterialSO4').value) || 0,
    MgO: parseFloat(document.getElementById('newMaterialMgO').value) || 0,
    SiO2: parseFloat(document.getElementById('newMaterialSiO2').value) || 0,
    Zn: parseFloat(document.getElementById('newMaterialZn').value) || 0,
    Fe: parseFloat(document.getElementById('newMaterialFe').value) || 0,
    B: parseFloat(document.getElementById('newMaterialB').value) || 0,
    Mn: parseFloat(document.getElementById('newMaterialMn').value) || 0,
    Cu: parseFloat(document.getElementById('newMaterialCu').value) || 0,
    Mo: parseFloat(document.getElementById('newMaterialMo').value) || 0,
    priceUsdPerTonne: (() => {
      const api = granularPriceApi();
      const raw = document.getElementById('newMaterialPrice').value;
      return api ? api.fromDisplayPrice(raw) : (parseFloat(raw) || 0);
    })()
  };
  const userId = getCurrentUserId();
  if (userId) {
    const profile = loadUserProfile() || {};
    if (!profile.customGranularMaterials || typeof profile.customGranularMaterials !== 'object') {
      profile.customGranularMaterials = {};
    }
    if (originalName !== name && profile.customGranularMaterials[originalName]) {
      delete profile.customGranularMaterials[originalName];
      if (MATERIALS_DB[originalName]) delete MATERIALS_DB[originalName];
      applications.forEach(app => {
        app.materials.forEach(mat => {
          if (mat.name === originalName) mat.name = name;
        });
      });
    }
    profile.customGranularMaterials[name] = { ...composition };
    saveUserProfile(profile);
  } else {
    try {
      const raw = localStorage.getItem('granularCustomMaterials_global_user');
      const data = raw ? JSON.parse(raw) : {};
      if (typeof data !== 'object') return;
      if (originalName !== name && data[originalName]) {
        delete data[originalName];
        if (MATERIALS_DB[originalName]) delete MATERIALS_DB[originalName];
        applications.forEach(app => {
          app.materials.forEach(mat => {
            if (mat.name === originalName) mat.name = name;
          });
        });
      }
      data[name] = { ...composition };
      localStorage.setItem('granularCustomMaterials_global_user', JSON.stringify(data));
    } catch (e) {}
  }
  MATERIALS_DB[name] = composition;
  renderApplications();
  renderUserCustomMaterialsList();
  closeNewMaterialModal();
  alert(granularProgramT('material_updated', `✅ Materia prima "${name}" actualizada`));
}

function getProgramNutrientLabel(nutrient) {
  const oxideLabels = {
    P2O5: 'P₂O₅',
    K2O: 'K₂O',
    CaO: 'CaO',
    MgO: 'MgO',
    SO4: 'SO₄',
    SiO2: 'SiO₂'
  };
  const elementalLabels = {
    P2O5: 'P',
    K2O: 'K',
    CaO: 'Ca',
    MgO: 'Mg',
    SO4: 'S',
    SiO2: 'Si'
  };
  if (isElementalMode) {
    return elementalLabels[nutrient] || nutrient;
  }
  return oxideLabels[nutrient] || nutrient;
}

function formatProgramValue(nutrient, value, decimals, quantityKind) {
  let v = parseFloat(value);
  if (isNaN(v)) v = 0;
  if (isElementalMode) {
    switch (nutrient) {
      case 'P2O5': v = convertOxideToElemental(v, CONVERSION_FACTORS.P2O5_TO_P); break;
      case 'K2O': v = convertOxideToElemental(v, CONVERSION_FACTORS.K2O_TO_K); break;
      case 'CaO': v = convertOxideToElemental(v, CONVERSION_FACTORS.CaO_TO_Ca); break;
      case 'MgO': v = convertOxideToElemental(v, CONVERSION_FACTORS.MgO_TO_Mg); break;
      case 'SiO2': v = convertOxideToElemental(v, CONVERSION_FACTORS.SiO2_TO_Si); break;
      case 'SO4': v = convertOxideToElemental(v, CONVERSION_FACTORS.S_TO_SO4); break;
      default: break;
    }
  }
  if (quantityKind) {
    v = granularProgramUI() ? granularProgramUI().fromSI(v, quantityKind) : v;
    decimals = Math.min(decimals, 2);
  }
  return v.toFixed(decimals);
}

const GRANULAR_PROGRAM_NUTRIENTS = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];

function getGranularAppContribution(app) {
  const contribution = {};
  if (!app || typeof app !== 'object') {
    GRANULAR_PROGRAM_NUTRIENTS.forEach(n => { contribution[n] = 0; });
    return contribution;
  }

  const current = app.results && typeof app.results === 'object' ? app.results : {};
  const hasCurrent = GRANULAR_PROGRAM_NUTRIENTS.some(n => (parseFloat(current[n]) || 0) !== 0)
    || (parseFloat(current.S) || 0) !== 0;
  if (hasCurrent) {
    GRANULAR_PROGRAM_NUTRIENTS.forEach(n => { contribution[n] = parseFloat(current[n]) || 0; });
    contribution.SO4 += (parseFloat(current.S) || 0) * CONVERSION_FACTORS.S_TO_SO4;
    return contribution;
  }

  const dose = parseFloat(app.doseKgHa) || 0;
  const comp = app.composition && typeof app.composition === 'object' ? app.composition : {};
  GRANULAR_PROGRAM_NUTRIENTS.forEach(n => {
    contribution[n] = ((parseFloat(comp[n]) || 0) * dose) / 100;
  });
  contribution.SO4 += ((parseFloat(comp.S) || 0) * dose) / 100 * CONVERSION_FACTORS.S_TO_SO4;
  return contribution;
}

// Función principal para agregar aplicación
function addGranularApplication() {
  try {
    console.log('🌱 Agregando nueva aplicación granular...');
    
    const appId = 'app_' + Date.now();
    const nextNumber = applications.length + 1;
    const newApp = {
      id: appId,
      number: nextNumber,
      title: `${nextNumber}ª Aplicación Granular`,
      materials: [],
      doseKgHa: 0,
      composition: { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 },
      results: { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 }
    };
    
    applications.push(newApp);
    normalizeGranularApplicationTitles();
    renderApplications();
    updateSummary();
    
    console.log('✅ Aplicación agregada exitosamente');
  } catch (error) {
    console.error('❌ Error agregando aplicación:', error);
  }
}

// Función para renderizar aplicaciones
function renderApplications() {
  try {
    normalizeGranularApplicationTitles();
    const container = document.getElementById('granularApplications');
    if (!container) {
      console.log('⚠️ Container granularApplications no encontrado');
      return;
    }
    
    container.innerHTML = applications.map(app => `
      <div class="granular-application" id="${app.id}">
        <div class="application-header">
          <div>
            <input type="text" class="application-title" value="${granularApplicationDisplayTitle(app)}" data-app-id="${app.id}" data-auto-title="${isAutoGranularAppTitle(app.title) ? 'true' : 'false'}"
                   oninput="updateAppTitleLive('${app.id}', this.value)" onchange="updateAppTitle('${app.id}', this.value)">
            <div class="application-npk">
              ${granularProgramT('npk_ratio', 'Relación NPK:')} <span id="npk_${app.id}">-:-:-</span>
            </div>
          </div>
          <button class="remove-application-btn" onclick="removeApp('${app.id}')">
            ${granularProgramT('remove', '🗑️ Eliminar')}
          </button>
        </div>
        
        <div class="granular-materials-scroll">
        <table class="materials-table">
          <thead>
            <tr>
              <th>${granularProgramT('material', 'Material')}</th>
              <th>${granularProgramT('per_metric_ton', '% por TM')}</th>
              <th class="notranslate" translate="no">N</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('P2O5')}</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('K2O')}</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('CaO')}</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('MgO')}</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('SO4')}</th>
              <th class="notranslate" translate="no">Fe</th>
              <th class="notranslate" translate="no">Mn</th>
              <th class="notranslate" translate="no">B</th>
              <th class="notranslate" translate="no">Zn</th>
              <th class="notranslate" translate="no">Cu</th>
              <th class="notranslate" translate="no">Mo</th>
              <th class="notranslate" translate="no">${getProgramNutrientLabel('SiO2')}</th>
              <th>${granularPriceLabels().price}<br><small>${granularPriceLabels().priceUnit}</small></th>
              <th>${granularPriceLabels().cost}<br><small>${granularPriceLabels().costAreaUnit}</small></th>
              <th>${granularProgramT('action', 'Acción')}</th>
            </tr>
          </thead>
          <tbody id="materials_${app.id}">
            ${renderMaterials(app)}
          </tbody>
        </table>
        </div>
        
        <div class="add-material-buttons">
          <button class="add-material-btn" onclick="addMaterial('${app.id}')">
            ${granularProgramT('add_fertilizer', '➕ Agregar fertilizante')}
          </button>
          <button class="add-custom-material-btn btn btn-info btn-sm" onclick="showNewMaterialModal('${app.id}')">
            ${granularProgramT('manage_catalog', '📋 Gestionar catálogo de fertilizantes y precios')}
          </button>
        </div>
        
        <div class="dose-section">
          <div class="dose-input-group">
            <label class="dose-label">${granularProgramT('dose', 'Dosis')} ${granularProgramUnit('dose_mass_area', 'kg/ha')}:</label>
            <input type="number" class="dose-input" step="0.0001" value="${granularProgramInputFromSI(app.doseKgHa, 'dose_mass_area')}" data-app-id="${app.id}"
                   oninput="updateDoseLive('${app.id}', this.value)" onchange="updateDose('${app.id}', this.value)">
          </div>
        </div>
      </div>
    `).join('');
    
    console.log('✅ Aplicaciones renderizadas');
    
    // Actualizar NPK para cada aplicación después de renderizar
    applications.forEach(app => {
      setTimeout(() => {
        updateNPK(app.id);
      }, 100);
    });
  } catch (error) {
    console.error('❌ Error renderizando aplicaciones:', error);
  }
}

// Función para renderizar materiales
function renderMaterials(app) {
  if (!app.materials || app.materials.length === 0) {
    return `<tr><td colspan="18" style="text-align: center; color: #6b7280;">${granularProgramT('no_materials', 'No hay materias primas')}</td></tr>`;
  }
  
  const rows = app.materials.map((material, index) => {
    const selectedLabel = granularMaterialDisplayName(material.name || '') || '';
    const safeTitle = String(selectedLabel).replace(/"/g, '&quot;');
    return `
    <tr>
      <td class="material-name">
        <select class="material-select" title="${safeTitle}" onchange="updateMaterial('${app.id}', ${index}, this.value); this.title = this.options[this.selectedIndex] ? this.options[this.selectedIndex].text : '';">
          <option value="">${granularProgramT('select', 'Seleccionar...')}</option>
          ${Object.keys(MATERIALS_DB).map(name => {
            const label = granularMaterialDisplayName(name);
            return `<option value="${name}" title="${String(label).replace(/"/g, '&quot;')}" ${material.name === name ? 'selected' : ''}>${label}</option>`;
          }).join('')}
        </select>
      </td>
      <td><input type="number" class="material-input" value="${material.percentage || 0}" data-app-id="${app.id}" data-material-index="${index}"
                 oninput="updateMaterialPercentageLive('${app.id}', ${index}, this.value)" onchange="updateMaterialPercentage('${app.id}', ${index}, this.value)"></td>
      <td>${formatProgramValue('N', material.N, 2)}</td>
      <td>${formatProgramValue('P2O5', material.P2O5, 2)}</td>
      <td>${formatProgramValue('K2O', material.K2O, 2)}</td>
      <td>${formatProgramValue('CaO', material.CaO, 2)}</td>
      <td>${formatProgramValue('MgO', material.MgO, 2)}</td>
      <td>${formatProgramValue('SO4', granularFoldSToSo4(material), 2)}</td>
      <td>${formatProgramValue('Fe', material.Fe, 3)}</td>
      <td>${formatProgramValue('Mn', material.Mn, 3)}</td>
      <td>${formatProgramValue('B', material.B, 3)}</td>
      <td>${formatProgramValue('Zn', material.Zn, 3)}</td>
      <td>${formatProgramValue('Cu', material.Cu, 3)}</td>
      <td>${formatProgramValue('Mo', material.Mo, 3)}</td>
      <td>${formatProgramValue('SiO2', material.SiO2, 2)}</td>
      <td>${granularPriceApi() ? granularPriceApi().formatMoney(granularPriceApi().toDisplayPrice(granularResolveMaterialPrice(material.name))) : granularResolveMaterialPrice(material.name).toFixed(2)}</td>
      <td><strong>${granularAreaCostText(granularMaterialCostUsdPerHa(app, material))}</strong></td>
      <td><button class="remove-application-btn" onclick="removeMaterial('${app.id}', ${index})" 
                  style="padding: 4px 8px; font-size: 0.7rem;">🗑️</button></td>
    </tr>
  `;
  }).join('');
  
  // Fila de totales
  const totals = calculateTotals(app);
  const totalRow = `
    <tr class="total-row">
      <td class="material-name">${granularProgramT('total', 'TOTAL')}</td>
      <td>${app.materials.reduce((sum, m) => sum + (parseFloat(m.percentage) || 0), 0).toFixed(2)}%</td>
      <td>${formatProgramValue('N', totals.N, 2)}</td>
      <td>${formatProgramValue('P2O5', totals.P2O5, 2)}</td>
      <td>${formatProgramValue('K2O', totals.K2O, 2)}</td>
      <td>${formatProgramValue('CaO', totals.CaO, 2)}</td>
      <td>${formatProgramValue('MgO', totals.MgO, 2)}</td>
      <td>${formatProgramValue('SO4', granularFoldSToSo4(totals), 2)}</td>
      <td>${formatProgramValue('Fe', totals.Fe, 3)}</td>
      <td>${formatProgramValue('Mn', totals.Mn, 3)}</td>
      <td>${formatProgramValue('B', totals.B, 3)}</td>
      <td>${formatProgramValue('Zn', totals.Zn, 3)}</td>
      <td>${formatProgramValue('Cu', totals.Cu, 3)}</td>
      <td>${formatProgramValue('Mo', totals.Mo, 3)}</td>
      <td>${formatProgramValue('SiO2', totals.SiO2, 2)}</td>
      <td></td>
      <td><strong>${granularAreaCostText(app.materials.reduce((sum, material) => sum + granularMaterialCostUsdPerHa(app, material), 0))}</strong></td>
      <td></td>
    </tr>
  `;

  const contribution = getGranularAppContribution(app);
  const contributionRow = `
    <tr class="application-contribution-row">
      <td class="material-name">${granularProgramT('dose', 'Dosis')} ${granularProgramUnit('dose_mass_area', 'kg/ha')}:</td>
      <td class="application-dose-cell">${granularProgramResultFromSI(app.doseKgHa, 'dose_mass_area')}</td>
      <td>${formatProgramValue('N', contribution.N, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('P2O5', contribution.P2O5, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('K2O', contribution.K2O, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('CaO', contribution.CaO, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('MgO', contribution.MgO, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('SO4', granularFoldSToSo4(contribution), 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('Fe', contribution.Fe, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('Mn', contribution.Mn, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('B', contribution.B, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('Zn', contribution.Zn, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('Cu', contribution.Cu, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('Mo', contribution.Mo, 2, 'dose_mass_area')}</td>
      <td>${formatProgramValue('SiO2', contribution.SiO2, 2, 'dose_mass_area')}</td>
      <td></td>
      <td></td>
      <td></td>
    </tr>
  `;

  return rows + totalRow + contributionRow;
}

// Función para agregar material
function addMaterial(appId) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    const newMaterial = {
      name: '',
      percentage: 0,
      N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0
    };
    
    app.materials.push(newMaterial);
    renderApplications();
  } catch (error) {
    console.error('❌ Error agregando material:', error);
  }
}

// Función para mostrar modal de nueva materia prima
function showNewMaterialModal(appId) {
  const modal = document.createElement('div');
  modal.className = 'material-modal-overlay';
  modal.innerHTML = `
    <div class="material-modal">
      <div class="material-modal-header">
        <h3>${granularProgramT('manage_catalog', '📋 Gestionar catálogo de fertilizantes y precios')}</h3>
        <button class="material-modal-close" onclick="closeNewMaterialModal()">×</button>
      </div>
      
      <div class="material-modal-body">
        <div class="form-group">
          <label>${granularProgramT('fertilizer_name', 'Nombre de la Materia Prima:')}</label>
          <input type="text" id="newMaterialName" placeholder="Ej: Superfosfato Triple" maxlength="50">
        </div>
        <div class="form-group">
          <label>${granularPriceLabels().price} (${granularPriceLabels().priceUnit}):</label>
          <input type="number" id="newMaterialPrice" min="0" step="0.01" value="0">
        </div>
        
        <div class="form-group">
          <label>${granularProgramT('nutrient_concentration', 'Concentración de Nutrientes (%):')}</label>
          <div class="nutrient-inputs-grid">
            <div class="nutrient-input">
              <label>N:</label>
              <input type="number" id="newMaterialN" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label>P₂O₅:</label>
              <input type="number" id="newMaterialP2O5" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label>K₂O:</label>
              <input type="number" id="newMaterialK2O" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label>CaO:</label>
              <input type="number" id="newMaterialCaO" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label>MgO:</label>
              <input type="number" id="newMaterialMgO" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label title="Azufre solo como SO₄ (% en producto). Si tenías S guardado en catálogos viejos, al editar se muestra ya sumado aquí.">SO₄:</label>
              <input type="number" id="newMaterialSO4" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
            <div class="nutrient-input">
              <label>Fe:</label>
              <input type="number" id="newMaterialFe" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>Mn:</label>
              <input type="number" id="newMaterialMn" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>B:</label>
              <input type="number" id="newMaterialB" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>Zn:</label>
              <input type="number" id="newMaterialZn" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>Cu:</label>
              <input type="number" id="newMaterialCu" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>Mo:</label>
              <input type="number" id="newMaterialMo" min="0" max="100" step="0.001" placeholder="0.000">
            </div>
            <div class="nutrient-input">
              <label>SiO₂:</label>
              <input type="number" id="newMaterialSiO2" min="0" max="100" step="0.01" placeholder="0.00">
            </div>
          </div>
        </div>
        
        <div class="form-group" style="margin-top: 12px;">
          <label>${granularProgramT('custom_fertilizers', 'Fertilizantes granular personalizados:')}</label>
          <div id="customMaterialsList"></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
            <button class="btn btn-info btn-sm" onclick="openGranularPreloadedCatalogModal()">${granularProgramT('view_available', '📋 Ver fertilizantes disponibles')}</button>
            <button class="btn btn-secondary btn-sm" onclick="clearUserCustomMaterials()">${granularProgramT('clear_catalog', '🧹 Limpiar catálogo')}</button>
          </div>
        </div>
        
        <div class="material-modal-actions">
          <button class="btn btn-secondary" onclick="closeNewMaterialModal()">${granularProgramT('cancel', 'Cancelar')}</button>
          <button class="btn btn-primary" id="newMaterialSaveBtn" data-app-id="${appId}" onclick="addCustomMaterial('${appId}')">${granularProgramT('add_fertilizer', 'Agregar fertilizante').replace('➕ ', '')}</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  modal.dataset.editName = '';
  
  // Enfocar el primer input
  setTimeout(() => {
    document.getElementById('newMaterialName').focus();
  }, 100);
  
  renderUserCustomMaterialsList();
}

// Función para cerrar modal de nueva materia prima
function closeNewMaterialModal() {
  const modal = document.querySelector('.material-modal-overlay');
  if (modal) {
    modal.remove();
  }
}

/** Modal de consulta: materias primas precargadas de Nutrición Granular (concentración %) */
const GRANULAR_CATALOG_COLS = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo', 'SiO2'];
function granularCatalogColLabel(key) {
  const labels = { N: 'N', P2O5: 'P₂O₅', K2O: 'K₂O', CaO: 'CaO', MgO: 'MgO', SO4: 'SO₄', Fe: 'Fe', Mn: 'Mn', B: 'B', Zn: 'Zn', Cu: 'Cu', Mo: 'Mo', SiO2: 'SiO₂' };
  return labels[key] || key;
}
function getBaseGranularMaterials() {
  return Object.keys(GRANULAR_BASE_MATERIALS).map(name => ({ name, ...GRANULAR_BASE_MATERIALS[name] }));
}
function openGranularPreloadedCatalogModal() {
  const list = getBaseGranularMaterials();
  const priceLabels = granularPriceLabels();
  const priceApi = granularPriceApi();
  const rows = list.map(mat => {
    const cells = [
      granularMaterialDisplayName(mat.name || '').replace(/</g, '&lt;'),
      ...GRANULAR_CATALOG_COLS.map(k => {
        const v = k === 'SO4' ? granularFoldSToSo4(mat) : (parseFloat(mat[k]) || 0);
        return v.toFixed(2);
      })
    ];
    const price = priceApi ? priceApi.toDisplayPrice(granularResolveMaterialPrice(mat.name)) : granularResolveMaterialPrice(mat.name);
    const priceCell = `<td style="padding:6px 10px;text-align:right;"><input class="granular-price-input" data-material-name="${encodeURIComponent(mat.name)}" type="number" min="0" step="0.01" value="${price}" style="width:82px;padding:4px;text-align:right;"></td>`;
    return `<tr style="border-bottom:1px solid #e5e7eb;">${cells.map((c, i) => `<td style="padding:6px 10px;${i === 0 ? 'font-weight:600;' : 'text-align:right;'}">${c}</td>`).join('')}${priceCell}</tr>`;
  }).join('');
  const overlay = document.createElement('div');
  overlay.className = 'material-modal-overlay granular-preloaded-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px;';
  overlay.innerHTML = `
    <div class="material-modal" style="max-width:95%;width:920px;max-height:85vh;display:flex;flex-direction:column;background:#fff;border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,0.2);">
      <div class="modal-header" style="padding:14px 18px;border-bottom:1px solid #e5e7eb;display:flex;align-items:center;justify-content:space-between;">
        <h3 style="margin:0;font-size:1.1rem;color:#1e293b;">${granularProgramT('available_fertilizers', '📋 Fertilizantes disponibles (concentración %)')}</h3>
        <button class="btn btn-secondary btn-sm" type="button" data-close-granular-preloaded>✕</button>
      </div>
      <div style="padding:14px 18px;overflow:auto;flex:1;">
        <p style="margin:0 0 12px 0;font-size:0.9rem;color:#64748b;">${granularProgramT('available_help', 'Consulta de concentraciones de los fertilizantes precargados. Valores en % (óxidos donde aplica).')}</p>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:8px 10px;text-align:left;border-bottom:2px solid #e2e8f0;">${granularProgramT('material', 'Nombre')}</th>
                ${GRANULAR_CATALOG_COLS.map(k => `<th style="padding:8px 10px;text-align:right;border-bottom:2px solid #e2e8f0;">${granularCatalogColLabel(k)}</th>`).join('')}
                <th style="padding:8px 10px;text-align:right;border-bottom:2px solid #e2e8f0;">${priceLabels.price}<br><small>${priceLabels.priceUnit}</small></th>
              </tr>
            </thead>
            <tbody>${rows || '<tr><td colspan="' + (2 + GRANULAR_CATALOG_COLS.length) + '" style="padding:12px;color:#64748b;">' + granularProgramT('no_preloaded_fertilizers', 'Sin fertilizantes precargados.') + '</td></tr>'}</tbody>
          </table>
        </div>
      </div>
      <div style="padding:12px 18px;border-top:1px solid #e5e7eb;display:flex;justify-content:flex-end;gap:8px;">
        <button class="btn btn-primary btn-sm" type="button" data-save-granular-prices>${granularProgramT('save_changes', 'Guardar cambios')}</button>
      </div>
    </div>
  `;
  overlay.querySelector('[data-close-granular-preloaded]').addEventListener('click', () => overlay.remove());
  overlay.querySelector('[data-save-granular-prices]').addEventListener('click', () => {
    const next = { ...granularPriceOverrides };
    overlay.querySelectorAll('.granular-price-input').forEach(input => {
      const name = decodeURIComponent(input.dataset.materialName || '');
      const shown = parseFloat(input.value);
      next[name] = priceApi ? priceApi.fromDisplayPrice(shown) : (Number.isFinite(shown) ? shown : 0);
    });
    granularPersistPriceOverrides(next);
    renderApplications();
    updateSummary();
    overlay.remove();
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// Función para agregar materia prima personalizada
function addCustomMaterial(appId) {
  try {
    const name = document.getElementById('newMaterialName').value.trim();
    if (!name) {
      alert(granularProgramT('material_name_required', '⚠️ Por favor ingresa el nombre de la materia prima'));
      return;
    }
    
    // Obtener valores de concentración
    const composition = {
      N: parseFloat(document.getElementById('newMaterialN').value) || 0,
      P2O5: parseFloat(document.getElementById('newMaterialP2O5').value) || 0,
      K2O: parseFloat(document.getElementById('newMaterialK2O').value) || 0,
      CaO: parseFloat(document.getElementById('newMaterialCaO').value) || 0,
      S: 0,
      SO4: parseFloat(document.getElementById('newMaterialSO4').value) || 0,
      MgO: parseFloat(document.getElementById('newMaterialMgO').value) || 0,
      SiO2: parseFloat(document.getElementById('newMaterialSiO2').value) || 0,
      Zn: parseFloat(document.getElementById('newMaterialZn').value) || 0,
      Fe: parseFloat(document.getElementById('newMaterialFe').value) || 0,
      B: parseFloat(document.getElementById('newMaterialB').value) || 0,
      Mn: parseFloat(document.getElementById('newMaterialMn').value) || 0,
      Cu: parseFloat(document.getElementById('newMaterialCu').value) || 0,
      Mo: parseFloat(document.getElementById('newMaterialMo').value) || 0,
      priceUsdPerTonne: (() => {
        const api = granularPriceApi();
        const raw = document.getElementById('newMaterialPrice').value;
        return api ? api.fromDisplayPrice(raw) : (parseFloat(raw) || 0);
      })()
    };
    
    // Agregar a la base de datos de materias primas
    MATERIALS_DB[name] = composition;
    saveUserCustomMaterial(name, composition);
    
    console.log('✅ Nueva materia prima agregada:', name, composition);
    
    // Cerrar modal
    closeNewMaterialModal();
    
    // Agregar la nueva materia prima a la aplicación actual
    const app = applications.find(a => a.id === appId);
    if (app) {
      const newMaterial = {
        name: name,
        percentage: 0,
        N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, 
        MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, 
        Cu: 0, Mo: 0
      };
      
      app.materials.push(newMaterial);
    }
    
    // Actualizar el dropdown para mostrar la nueva opción
    renderApplications();
    renderUserCustomMaterialsList();
    
    alert(granularProgramT('material_added', `✅ Materia prima "${name}" agregada exitosamente`));
    
  } catch (error) {
    console.error('❌ Error agregando materia prima personalizada:', error);
    alert(granularProgramT('material_add_error', '❌ Error al agregar la materia prima. Revisa la consola para más detalles.'));
  }
}

// Función para actualizar material
function updateMaterial(appId, materialIndex, materialName) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    const material = app.materials[materialIndex];
    if (!material) return;
    
    material.name = materialName;
    
    if (materialName && MATERIALS_DB[materialName]) {
      const composition = MATERIALS_DB[materialName];
      const percentage = parseFloat(material.percentage) || 0;
      
      Object.keys(composition).forEach(nutrient => {
        material[nutrient] = (composition[nutrient] * percentage) / 100;
      });
    }
    
    calculateAppTotals(appId);
    renderApplications();
    updateSummary();
  } catch (error) {
    console.error('❌ Error actualizando material:', error);
  }
}

// Función para actualizar porcentaje
function updateMaterialPercentage(appId, materialIndex, percentage) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    const material = app.materials[materialIndex];
    if (!material) return;
    
    material.percentage = parseFloat(percentage) || 0;
    
    if (material.name && MATERIALS_DB[material.name]) {
      const composition = MATERIALS_DB[material.name];
      
      Object.keys(composition).forEach(nutrient => {
        material[nutrient] = (composition[nutrient] * material.percentage) / 100;
      });
    }
    
    calculateAppTotals(appId);
    renderApplications();
    updateSummary();
  } catch (error) {
    console.error('❌ Error actualizando porcentaje:', error);
  }
}

function updateMaterialPercentageLive(appId, materialIndex, percentage) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    const material = app.materials[materialIndex];
    if (!material) return;
    material.percentage = parseFloat(percentage) || 0;
    if (material.name && MATERIALS_DB[material.name]) {
      const composition = MATERIALS_DB[material.name];
      Object.keys(composition).forEach(nutrient => {
        material[nutrient] = (composition[nutrient] * material.percentage) / 100;
      });
    }
    calculateAppTotals(appId);
  } catch (error) {
    console.error('❌ Error actualizando porcentaje (live):', error);
  }
}

function syncGranularProgramFromDOM() {
  const container = document.getElementById('granularApplications');
  if (!container) return;
  const doseInputs = container.querySelectorAll('input.dose-input[data-app-id]');
  doseInputs.forEach(input => {
    const appId = input.getAttribute('data-app-id');
    if (!appId) return;
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    app.doseKgHa = granularProgramToSI(parseFloat(input.value) || 0, 'dose_mass_area');
  });
  const titleInputs = container.querySelectorAll('input.application-title[data-app-id]');
  titleInputs.forEach(input => {
    const appId = input.getAttribute('data-app-id');
    if (!appId) return;
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    if (input.getAttribute('data-auto-title') === 'true') return;
    app.title = input.value || '';
  });
  const percentageInputs = container.querySelectorAll('input.material-input[data-app-id][data-material-index]');
  percentageInputs.forEach(input => {
    const appId = input.getAttribute('data-app-id');
    const idx = parseInt(input.getAttribute('data-material-index'), 10);
    if (!appId || Number.isNaN(idx)) return;
    const app = applications.find(a => a.id === appId);
    if (!app || !app.materials || !app.materials[idx]) return;
    const material = app.materials[idx];
    material.percentage = parseFloat(input.value) || 0;
    if (material.name && MATERIALS_DB[material.name]) {
      const composition = MATERIALS_DB[material.name];
      Object.keys(composition).forEach(nutrient => {
        material[nutrient] = (composition[nutrient] * material.percentage) / 100;
      });
    }
  });
  applications.forEach(app => calculateAppTotals(app.id));
}

// Función para eliminar material
function removeMaterial(appId, materialIndex) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    app.materials.splice(materialIndex, 1);
    calculateAppTotals(appId);
    renderApplications();
    updateSummary();
  } catch (error) {
    console.error('❌ Error eliminando material:', error);
  }
}

// Función para calcular totales
function calculateTotals(app) {
  const totals = { N: 0, P2O5: 0, K2O: 0, CaO: 0, S: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 };
  
  app.materials.forEach(material => {
    Object.keys(totals).forEach(nutrient => {
      totals[nutrient] += material[nutrient] || 0;
    });
  });
  
  app.composition = totals;
  return totals;
}

// Función para calcular totales de aplicación
function calculateAppTotals(appId) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    calculateTotals(app);
    
    const doseKgHa = parseFloat(app.doseKgHa) || 0;
    
    Object.keys(app.composition).forEach(nutrient => {
      app.results[nutrient] = (app.composition[nutrient] * doseKgHa) / 100;
    });
    
    updateNPK(appId);
    updateSummary(); // Actualizar el resumen cuando cambien los totales
  } catch (error) {
    console.error('❌ Error calculando totales:', error);
  }
}

// Función para actualizar NPK
function updateNPK(appId) {
  try {
    console.log('🔄 Actualizando NPK para aplicación:', appId);
    
    const app = applications.find(a => a.id === appId);
    if (!app) {
      console.log('❌ Aplicación no encontrada:', appId);
      return;
    }
    
    const totals = app.composition;
    const N = totals.N || 0;
    const P = totals.P2O5 || 0;
    const K = totals.K2O || 0;
    
    console.log('📊 Valores NPK:', { N, P, K });
    
    if (N === 0 && P === 0 && K === 0) {
      console.log('⚠️ Todos los valores NPK son 0');
      const npkElement = document.getElementById(`npk_${appId}`);
      if (npkElement) {
        npkElement.textContent = '-:-:-';
        console.log('✅ NPK actualizado a -:-:-');
      } else {
        console.log('❌ Elemento NPK no encontrado:', `npk_${appId}`);
      }
      return;
    }
    
    // Encontrar el menor valor entre N, P, K para usarlo como base 1
    // PERO solo considerar valores diferentes de 0
    const nonZeroValues = [];
    if (N > 0) nonZeroValues.push(N);
    if (P > 0) nonZeroValues.push(P);
    if (K > 0) nonZeroValues.push(K);
    
    let minValue = 0;
    if (nonZeroValues.length > 0) {
      minValue = Math.min(...nonZeroValues);
    }
    
    console.log('📊 Valores diferentes de 0:', nonZeroValues);
    console.log('📊 Valor mínimo (base):', minValue);
    
    // Calcular la relación NPK usando el menor valor como base 1
    const ratio = {
      N: minValue > 0 ? (N / minValue).toFixed(1) : N.toFixed(1),
      P: minValue > 0 ? (P / minValue).toFixed(1) : P.toFixed(1),
      K: minValue > 0 ? (K / minValue).toFixed(1) : K.toFixed(1)
    };
    
    const npkString = `${ratio.N}-${ratio.P}-${ratio.K}`;
    console.log('📊 Relación NPK calculada:', npkString);
    
    const npkElement = document.getElementById(`npk_${appId}`);
    if (npkElement) {
      npkElement.textContent = npkString;
      console.log('✅ NPK actualizado exitosamente:', npkString);
    } else {
      console.log('❌ Elemento NPK no encontrado en DOM:', `npk_${appId}`);
      // Intentar encontrar el elemento de otra manera
      const allNpkElements = document.querySelectorAll('[id*="npk_"]');
      console.log('🔍 Elementos NPK encontrados:', allNpkElements);
    }
  } catch (error) {
    console.error('❌ Error actualizando NPK:', error);
  }
}

// Función para actualizar dosis
function updateDose(appId, dose) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    app.doseKgHa = granularProgramToSI(parseFloat(dose) || 0, 'dose_mass_area');
    calculateAppTotals(appId); // Esto ya llama a updateSummary()
    renderApplications();
  } catch (error) {
    console.error('❌ Error actualizando dosis:', error);
  }
}

function updateDoseLive(appId, dose) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    app.doseKgHa = granularProgramToSI(parseFloat(dose) || 0, 'dose_mass_area');
    calculateAppTotals(appId);
  } catch (error) {
    console.error('❌ Error actualizando dosis (live):', error);
  }
}

// Función para actualizar título
function updateAppTitle(appId, title) {
  try {
    const app = applications.find(a => a.id === appId);
    if (!app) return;
    
    app.title = title;
  } catch (error) {
    console.error('❌ Error actualizando título:', error);
  }
}

function updateAppTitleLive(appId, title) {
  updateAppTitle(appId, title);
}

// Función para eliminar aplicación
function removeApp(appId) {
  try {
    const index = applications.findIndex(a => a.id === appId);
    if (index === -1) return;
    
    if (confirm(granularProgramT('confirm_remove_application', '¿Estás seguro de eliminar esta aplicación?'))) {
      applications.splice(index, 1);
      renderApplications();
      updateSummary();
    }
  } catch (error) {
    console.error('❌ Error eliminando aplicación:', error);
  }
}

// Variable global para el modo de visualización (óxido/elemental)
let isElementalMode = false;
let granularProgramModeInitialized = false;

function syncGranularProgramMode(reqData) {
  // Inicializar SOLO una vez con el modo de Requerimientos.
  if (granularProgramModeInitialized) {
    return;
  }
  if (typeof window !== 'undefined' && typeof window.isGranularRequerimientoElementalMode === 'boolean') {
    isElementalMode = window.isGranularRequerimientoElementalMode;
  } else if (reqData && typeof reqData.isElementalMode === 'boolean') {
    isElementalMode = reqData.isElementalMode;
  }
  granularProgramModeInitialized = true;
}

function saveProgramMode() {
  try {
    const projectId = getCurrentProjectId();
    if (!projectId) return;
    if (typeof window.projectStorage !== 'undefined') {
      const existingSection = window.projectStorage.loadSection('granular', projectId) || {};
      const program = {
        ...(existingSection.program || {}),
        mode: isElementalMode
      };
      window.projectStorage.saveSection('granular', { ...existingSection, program }, projectId);
    }
    const key = `nutriplant_project_${projectId}`;
    const raw = localStorage.getItem(key);
    const obj = raw ? JSON.parse(raw) : {};
    obj.granular = obj.granular || {};
    obj.granular.program = obj.granular.program || {};
    obj.granular.program.mode = isElementalMode;
    localStorage.setItem(key, JSON.stringify(obj));
  } catch (e) {
    console.warn('saveProgramMode error', e);
  }
}

// Función para alternar entre óxido y elemental
function toggleOxideElemental() {
  isElementalMode = !isElementalMode;
  const btn = document.getElementById('toggleOxideElementalBtn');
  if (btn) {
    btn.textContent = isElementalMode
      ? granularProgramT('oxide', '🔄 Ver en Óxido')
      : granularProgramT('elemental', '🔄 Ver en Elemental');
  }
  
  // Actualizar todos los valores visibles
  renderApplications();
  updateSummary({ _skipModeSync: true });
  granularProgramModeInitialized = true;
  saveProgramMode();
  if (typeof window.saveGranularRequirementsImmediate === 'function') {
    window.saveGranularRequirementsImmediate();
  }
}

// Función para convertir óxido a elemental
function convertOxideToElemental(oxideValue, conversionFactor) {
  return oxideValue / conversionFactor;
}

// Función para convertir elemental a óxido
function convertElementalToOxide(elementalValue, conversionFactor) {
  return elementalValue * conversionFactor;
}

// Factores de conversión
const CONVERSION_FACTORS = {
  P2O5_TO_P: 2.291,  // P₂O₅ → P
  P_TO_P2O5: 2.291,  // P → P₂O₅
  K2O_TO_K: 1.204,   // K₂O → K
  K_TO_K2O: 1.204,   // K → K₂O
  CaO_TO_Ca: 1.399,  // CaO → Ca
  Ca_TO_CaO: 1.399,  // Ca → CaO
  MgO_TO_Mg: 1.658,  // MgO → Mg
  Mg_TO_MgO: 1.658,  // Mg → MgO
  SiO2_TO_Si: 2.139, // SiO₂ → Si
  Si_TO_SiO2: 2.139,  // Si → SiO₂
  S_TO_SO4: 96.062 / 32.065 // S → SO₄ (misma base que requerimiento granular)
};

/** Masa (o % en mezcla) SO₄ equivalente: SO₄ + S elemental × factor */
function granularFoldSToSo4(obj) {
  if (!obj || typeof obj !== 'object') return 0;
  const so4 = parseFloat(obj.SO4) || 0;
  const s = parseFloat(obj.S) || 0;
  return so4 + s * CONVERSION_FACTORS.S_TO_SO4;
}

// Función para formatear números con comas
function formatNumberWithCommas(number) {
  if (number === null || number === undefined || isNaN(number)) {
    return '0';
  }
  
  const num = parseFloat(number);
  if (num >= 1000) {
    return num.toLocaleString('en-US');
  }
  
  return num.toFixed(2);
}

// Función para actualizar resumen
function updateSummary(options = {}) {
  try {
    console.log('🔄 Actualizando resumen...', applications.length, 'aplicaciones');
    
    // Actualizar número de aplicaciones
    const totalAppsElement = document.getElementById('totalApplications');
    if (totalAppsElement) {
      totalAppsElement.textContent = applications.length;
    }

    const btn = document.getElementById('toggleOxideElementalBtn');
    if (btn) {
      btn.textContent = isElementalMode
        ? granularProgramT('oxide', '🔄 Ver en Óxido')
        : granularProgramT('elemental', '🔄 Ver en Elemental');
    }
    
    // Calcular dosis total
    const totalDose = applications.reduce((sum, app) => sum + (parseFloat(app.doseKgHa) || 0), 0);
    const totalDoseElement = document.getElementById('totalDoseKgHa');
    if (totalDoseElement) {
      totalDoseElement.textContent = granularProgramResultFromSI(totalDose, 'dose_mass_area');
    }

    const totalCostUsdPerHa = applications.reduce((sum, app) => {
      return sum + (app.materials || []).reduce((appSum, material) => {
        return appSum + granularMaterialCostUsdPerHa(app, material);
      }, 0);
    }, 0);
    const totalCostElement = document.getElementById('granularTotalCost');
    if (totalCostElement) {
      const api = granularPriceApi();
      const shown = api ? api.toDisplayAreaCost(totalCostUsdPerHa) : totalCostUsdPerHa;
      totalCostElement.textContent = api ? api.formatMoney(shown) : shown.toFixed(2);
    }
    const totalCostUnit = document.getElementById('granularTotalCostUnit');
    if (totalCostUnit) {
      totalCostUnit.textContent = granularPriceLabels().costAreaUnit;
    }
    
    // Calcular totales de nutrientes REALES (Kg/Ha) de todas las aplicaciones
    const totals = { N: 0, P2O5: 0, K2O: 0, CaO: 0, SO4: 0, MgO: 0, SiO2: 0, Zn: 0, Fe: 0, B: 0, Mn: 0, Cu: 0, Mo: 0 };
    
    applications.forEach(app => {
      console.log(`📊 Aplicación ${app.title}:`, app.results);
      Object.keys(totals).forEach(nutrient => {
        totals[nutrient] += app.results[nutrient] || 0;
      });
      totals.SO4 += (parseFloat(app.results && app.results.S) || 0) * CONVERSION_FACTORS.S_TO_SO4;
    });
    
    console.log('📈 Totales calculados:', totals);
    
    // Cargar requerimientos guardados y calcular Requerimiento Real por nutriente (en ÓXIDO internamente)
    const projectId = getCurrentProjectId();
    let reqData = null;
    if (typeof window.projectManager !== 'undefined' && window.projectManager.loadProjectData) {
      reqData = window.projectManager.loadProjectData('granularRequirements');
    }
    if (!reqData && projectId) {
      // 🔒 USAR FORMATO NUEVO: nutriplant_project_ (no legacy)
      const key = `nutriplant_project_${projectId}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const pd = JSON.parse(raw);
        if (pd.granularRequirements) reqData = pd.granularRequirements;
      }
    }
    if (!options._skipModeSync) {
      syncGranularProgramMode(reqData);
    }

    const nutrientsList = Object.keys(totals);
    const reqModeIsElemental = typeof window !== 'undefined' && window.isGranularRequerimientoElementalMode === true;
    const reqOxide = {};
    // Intentar leer requerimiento en vivo desde la tabla de requerimiento granular
    let hasLiveReq = false;
    nutrientsList.forEach(n => {
      const liveEl = document.getElementById(`granular-req-${n}`);
      if (liveEl && liveEl.textContent != null) {
        let v = parseFloat((liveEl.textContent || '').toString().replace(/,/g,'').trim());
        if (!isNaN(v)) {
          if (reqModeIsElemental) {
            switch(n) {
              case 'P2O5': v = convertElementalToOxide(v, CONVERSION_FACTORS.P_TO_P2O5); break;
              case 'K2O': v = convertElementalToOxide(v, CONVERSION_FACTORS.K_TO_K2O); break;
              case 'CaO': v = convertElementalToOxide(v, CONVERSION_FACTORS.Ca_TO_CaO); break;
              case 'MgO': v = convertElementalToOxide(v, CONVERSION_FACTORS.Mg_TO_MgO); break;
              case 'SiO2': v = convertElementalToOxide(v, CONVERSION_FACTORS.Si_TO_SiO2); break;
              case 'SO4': v = convertElementalToOxide(v, CONVERSION_FACTORS.S_TO_SO4); break;
              default: /* N, micros no requieren conversión */ break;
            }
          }
          reqOxide[n] = granularProgramToSI(v, 'dose_mass_area');
          hasLiveReq = true;
        }
      }
    });
    const hasSavedAdj = !!(reqData && reqData.adjustment && typeof reqData.adjustment === 'object' && Object.keys(reqData.adjustment).length > 0);
    const hasSavedEff = !!(reqData && reqData.efficiency && typeof reqData.efficiency === 'object' && Object.keys(reqData.efficiency).length > 0);
    if (!hasLiveReq && reqData && (hasSavedAdj || hasSavedEff)) {
      nutrientsList.forEach(n => {
        let adj = parseFloat(reqData.adjustment[n]) || 0;
        if (n === 'SO4') {
          adj += (parseFloat(reqData.adjustment.S) || 0) * CONVERSION_FACTORS.S_TO_SO4;
        }
        const eff = parseFloat(reqData.efficiency[n]) || 100;
        // Si el requerimiento fue guardado en modo elemental, convertir a óxido
        if (reqData.isElementalMode) {
          switch(n) {
            case 'P2O5': adj = convertElementalToOxide(adj, CONVERSION_FACTORS.P_TO_P2O5); break;
            case 'K2O': adj = convertElementalToOxide(adj, CONVERSION_FACTORS.K_TO_K2O); break;
            case 'CaO': adj = convertElementalToOxide(adj, CONVERSION_FACTORS.Ca_TO_CaO); break;
            case 'MgO': adj = convertElementalToOxide(adj, CONVERSION_FACTORS.Mg_TO_MgO); break;
            case 'SiO2': adj = convertElementalToOxide(adj, CONVERSION_FACTORS.Si_TO_SiO2); break;
            default: /* N, SO4 (guardado en óxido), micros */ break;
          }
        }
        reqOxide[n] = eff > 0 ? (adj / (eff / 100)) : adj;
      });
    } else if (!hasLiveReq) {
      nutrientsList.forEach(n => reqOxide[n] = 0);
    }

    // Actualizar valores en el DOM con conversiones según el modo
    nutrientsList.forEach(nutrient => {
      const element = document.getElementById(`total${nutrient}`);
      const labelElement = document.getElementById(`label${nutrient}`);
      const reqEl = document.getElementById(`req${nutrient}`);
      const diffEl = document.getElementById(`diff${nutrient}`);
      const reqLabelEl = document.getElementById(`reqLabel${nutrient}`);
      const diffLabelEl = document.getElementById(`diffLabel${nutrient}`);
      
      if (element) {
        let displayValue = totals[nutrient];
        let labelText = '';
        let reqDisplay = reqOxide[nutrient] || 0;
        
        // Convertir según el modo para los nutrientes específicos
        if (isElementalMode) {
          switch(nutrient) {
            case 'P2O5':
              displayValue = convertOxideToElemental(totals['P2O5'], CONVERSION_FACTORS.P2O5_TO_P);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.P2O5_TO_P);
              labelText = 'P:';
              break;
            case 'K2O':
              displayValue = convertOxideToElemental(totals['K2O'], CONVERSION_FACTORS.K2O_TO_K);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.K2O_TO_K);
              labelText = 'K:';
              break;
            case 'CaO':
              displayValue = convertOxideToElemental(totals['CaO'], CONVERSION_FACTORS.CaO_TO_Ca);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.CaO_TO_Ca);
              labelText = 'Ca:';
              break;
            case 'MgO':
              displayValue = convertOxideToElemental(totals['MgO'], CONVERSION_FACTORS.MgO_TO_Mg);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.MgO_TO_Mg);
              labelText = 'Mg:';
              break;
            case 'SiO2':
              displayValue = convertOxideToElemental(totals['SiO2'], CONVERSION_FACTORS.SiO2_TO_Si);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.SiO2_TO_Si);
              labelText = 'Si:';
              break;
            case 'SO4':
              displayValue = convertOxideToElemental(totals['SO4'], CONVERSION_FACTORS.S_TO_SO4);
              reqDisplay = convertOxideToElemental(reqDisplay, CONVERSION_FACTORS.S_TO_SO4);
              labelText = 'S:';
              break;
            default:
              displayValue = totals[nutrient];
              reqDisplay = reqDisplay;
              labelText = '';
          }
        } else {
          displayValue = totals[nutrient];
          reqDisplay = reqDisplay;
          // Restaurar etiquetas originales
          switch(nutrient) {
            case 'P2O5':
              labelText = 'P₂O₅:';
              break;
            case 'K2O':
              labelText = 'K₂O:';
              break;
            case 'CaO':
              labelText = 'CaO:';
              break;
            case 'MgO':
              labelText = 'MgO:';
              break;
            case 'SiO2':
              labelText = 'SiO₂:';
              break;
            case 'SO4':
              labelText = 'SO₄:';
              break;
            default:
              labelText = '';
          }
        }
        
        displayValue = granularProgramUI() ? granularProgramUI().fromSI(displayValue, 'dose_mass_area') : displayValue;
        reqDisplay = granularProgramUI() ? granularProgramUI().fromSI(reqDisplay, 'dose_mass_area') : reqDisplay;
        element.textContent = Number(displayValue).toFixed(2);
        if (reqEl) reqEl.textContent = Number(reqDisplay).toFixed(2);
        if (diffEl) {
          var diffNum = (parseFloat(displayValue) || 0) - (parseFloat(reqDisplay) || 0);
          diffEl.textContent = Number(diffNum).toFixed(2);
          diffEl.classList.remove('nutrient-diff--deficit', 'nutrient-diff--surplus', 'nutrient-diff--balanced');
          var diffItem = diffEl.closest('.nutrient-item');
          if (diffItem) {
            diffItem.classList.remove('nutrient-item--diff-deficit', 'nutrient-item--diff-surplus', 'nutrient-item--diff-balanced');
          }
          var diffEps = 1e-3;
          if (Math.abs(diffNum) < diffEps) {
            diffEl.classList.add('nutrient-diff--balanced');
            if (diffItem) diffItem.classList.add('nutrient-item--diff-balanced');
          } else if (diffNum < 0) {
            diffEl.classList.add('nutrient-diff--deficit');
            if (diffItem) diffItem.classList.add('nutrient-item--diff-deficit');
          } else {
            diffEl.classList.add('nutrient-diff--surplus');
            if (diffItem) diffItem.classList.add('nutrient-item--diff-surplus');
          }
        }
        
        // Actualizar la etiqueta si existe (innerHTML + notranslate: evita Fe→Faith, Ca→AC, Si→Yes con Google Translate)
        if (labelElement && labelText) {
          labelElement.innerHTML = '<span class="notranslate" translate="no">' + labelText + '</span>';
        }
        if (reqLabelEl && labelText) reqLabelEl.innerHTML = '<span class="notranslate" translate="no">' + labelText + '</span>';
        if (diffLabelEl && labelText) diffLabelEl.innerHTML = '<span class="notranslate" translate="no">' + labelText + '</span>';
        
        console.log(`✅ Actualizado ${nutrient}: ${formatNumberWithCommas(displayValue)} (modo: ${isElementalMode ? 'elemental' : 'óxido'})`);
      } else {
        console.warn(`⚠️ Elemento no encontrado: total${nutrient}`);
      }
    });
  } catch (error) {
    console.error('❌ Error actualizando resumen:', error);
  }
}

// Función para obtener el ID del proyecto actual
function getCurrentProjectId() {
  try {
    if (typeof window !== 'undefined' && typeof window.np_getCurrentProjectId === 'function') {
      const pidFromHelper = window.np_getCurrentProjectId();
      if (pidFromHelper) {
        return pidFromHelper;
      }
    }
    // CRÍTICO: Usar el mismo método que el ProjectManager
    if (typeof window !== 'undefined' && window.projectManager) {
      const currentProject = window.projectManager.getCurrentProject();
      if (currentProject && currentProject.id) {
        console.log('✅ ID del proyecto desde projectManager:', currentProject.id);
        return currentProject.id;
      }
    }
    
    // Fallback: buscar en localStorage
    const currentProjectId = localStorage.getItem('nutriplant-current-project');
    if (currentProjectId) {
      console.log('✅ ID del proyecto desde localStorage:', currentProjectId);
      return currentProjectId;
    }
    const currentProjectIdUnderscore = localStorage.getItem('nutriplant_current_project');
    if (currentProjectIdUnderscore) {
      console.log('✅ ID del proyecto desde localStorage (underscore):', currentProjectIdUnderscore);
      return currentProjectIdUnderscore;
    }
    
    console.warn('⚠️ No se encontró ID de proyecto');
    return null;
  } catch (error) {
    console.error('❌ Error obteniendo ID de proyecto:', error);
    return null;
  }
}

// Función para cargar aplicaciones guardadas
function loadSavedApplications() {
  try {
    // PRIMERO: Limpiar aplicaciones actuales para evitar datos mezclados
    applications = [];
    appCounter = 1;
    
    const projectId = getCurrentProjectId();
    console.log('📂 Intentando cargar aplicaciones para proyecto:', projectId);
    
    if (!projectId) {
      console.log('📝 No hay proyecto seleccionado - inicializando vacío');
      renderApplications();
      updateSummary();
      return;
    }
    
    // PRIORIDAD 1: Sistema centralizado
    let savedData = null;
    try {
      if (typeof window.projectStorage !== 'undefined') {
        const granularSection = window.projectStorage.loadSection('granular', projectId);
        if (granularSection && granularSection.program) {
          savedData = granularSection.program;
          console.log('✅ Programa Granular cargado desde sistema centralizado');
        }
      }
    } catch (e) {
      console.warn('⚠️ Error cargando desde projectStorage:', e);
    }

    // PRIORIDAD 2: Cargar desde esquema unificado (nutriplant_project_<id>)
    if (!savedData) {
      try {
        const unifiedKey = `nutriplant_project_${projectId}`;
        const raw = localStorage.getItem(unifiedKey);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && o.granular && o.granular.program) {
            savedData = o.granular.program;
            console.log('✅ Programa Granular cargado desde esquema unificado');
          }
        }
      } catch (e) {
        console.warn('⚠️ Error cargando desde unificado:', e);
      }
    }
    
    // PRIORIDAD 2: Fallback a projectManager
    if (!savedData && typeof window.projectManager !== 'undefined' && window.projectManager.loadProjectData) {
      savedData = window.projectManager.loadProjectData('nutricionGranular');
      if (savedData) {
        console.log('✅ Datos cargados desde ProjectManager');
      }
    }
    
    // PRIORIDAD 3: Fallback legacy
    if (!savedData) {
      const storageKey = `nutricionGranularData_${projectId}`;
      const dataString = localStorage.getItem(storageKey);
      if (dataString) {
        savedData = JSON.parse(dataString);
        console.log('✅ Datos cargados desde localStorage (legacy)');
      }
    }
    
    if (savedData) {
      if (typeof savedData.mode === 'boolean') {
        isElementalMode = savedData.mode;
        granularProgramModeInitialized = true;
      } else {
        try {
          const unifiedKey = `nutriplant_project_${projectId}`;
          const raw = localStorage.getItem(unifiedKey);
          const storedMode = raw ? JSON.parse(raw)?.granular?.program?.mode : undefined;
          if (typeof storedMode === 'boolean') {
            isElementalMode = storedMode;
            granularProgramModeInitialized = true;
          }
        } catch {}
      }
      applications = Array.isArray(savedData.applications) ? savedData.applications : [];
      const loadedCount = applications.length;
      applications = integrateSplitGranularApplications(applications);
      appCounter = applications.length + 1;
      
      console.log('📂 Aplicaciones cargadas:', applications.length);
      
      // Renderizar aplicaciones cargadas
      if (applications.length > 0) {
        console.log('🔄 Renderizando aplicaciones cargadas...');
        renderApplications();
        updateSummary();
        if (applications.length < loadedCount) saveApplications({ force: true });
        console.log('✅ Aplicaciones restauradas exitosamente');
      } else {
        console.log('📝 No hay aplicaciones para renderizar');
        renderApplications();
        updateSummary();
      }
    } else {
      console.log('📝 No hay datos guardados para este proyecto - inicializando vacío');
      applications = [];
      appCounter = 1;
      granularProgramModeInitialized = false;
      renderApplications();
      updateSummary();
    }
  } catch (error) {
    console.error('❌ Error cargando aplicaciones:', error);
    applications = [];
    appCounter = 1;
    granularProgramModeInitialized = false;
    try {
      renderApplications();
      updateSummary();
    } catch (e) {}
  }
}

let granularLastSaveAt = 0;

// Función para guardar aplicaciones
function saveApplications(options) {
  try {
    const opts = options || {};
    const forceSave = opts.force === true;
    const nowTs = Date.now();
    // Evitar ráfagas de guardado al escribir (reduce carga local y eventos de sync nube).
    if (!forceSave && (nowTs - granularLastSaveAt) < 1500) {
      return;
    }
    granularLastSaveAt = nowTs;

    const projectId = getCurrentProjectId();
    
    if (!projectId) {
      console.warn('⚠️ No hay proyecto seleccionado, no se guardarán los datos');
      return;
    }
    
    // Sincronizar valores desde el DOM para no perder el último input (solo si la pestaña Programa está en pantalla)
    const container = document.getElementById('granularApplications');
    syncGranularProgramFromDOM();
    
    // 🚀 CRÍTICO: No sobrescribir el programa guardado con vacío si la pestaña Programa no se abrió (o tras recargar)
    // Si no hay DOM de aplicaciones y en memoria está vacío, preservar lo que ya está en storage
    if (!container && applications.length === 0) {
      let existingProgram = false;
      // Prioridad 1: projectStorage
      try {
        const existing = typeof window.projectStorage !== 'undefined' ? window.projectStorage.loadSection('granular', projectId) : null;
        existingProgram = !!(existing && existing.program && Array.isArray(existing.program.applications) && existing.program.applications.length > 0);
      } catch (e) {}
      // Prioridad 2: esquema unificado directo
      if (!existingProgram) {
        try {
          const unifiedKey = `nutriplant_project_${projectId}`;
          const raw = localStorage.getItem(unifiedKey);
          if (raw) {
            const unified = JSON.parse(raw);
            const p = unified && unified.granular && unified.granular.program;
            existingProgram = !!(p && Array.isArray(p.applications) && p.applications.length > 0);
          }
        } catch (e) {}
      }
      // Prioridad 3: legado por compatibilidad
      if (!existingProgram) {
        try {
          const legacyRaw = localStorage.getItem(`nutricionGranularData_${projectId}`);
          if (legacyRaw) {
            const legacy = JSON.parse(legacyRaw);
            existingProgram = !!(legacy && Array.isArray(legacy.applications) && legacy.applications.length > 0);
          }
        } catch (e) {}
      }
      if (existingProgram) {
        console.log('💾 Programa Granular: sin pestaña abierta y memoria vacía; se preserva programa existente en storage (no sobrescribir).');
        return;
      }
    }
    
    let cropSnapshot = null;
    try {
      let reqData = null;
      if (typeof window.projectStorage !== 'undefined') {
        reqData = window.projectStorage.loadSection('granular', projectId)?.requirements || null;
      }
      if (!reqData) {
        const unifiedKey = `nutriplant_project_${projectId}`;
        const raw = localStorage.getItem(unifiedKey);
        if (raw) {
          const unified = JSON.parse(raw);
          reqData = unified?.granular?.requirements || unified?.granularRequirements || null;
        }
      }
      const cropType = reqData?.cropType || document.getElementById('granularRequerimientoCropType')?.value || null;
      if (cropType) {
        const option = document.querySelector(`#granularRequerimientoCropType option[value="${cropType}"]`);
        const cropLabel = option ? option.textContent : cropType;
        const extraction = GRANULAR_CROP_EXTRACTION_DB[cropType] ? { ...GRANULAR_CROP_EXTRACTION_DB[cropType] } : null;
        const userProfile = loadUserProfile();
        const userCustom = userProfile?.customGranularCrops || {};
        const isUserCatalog = !!userCustom[cropType];
        cropSnapshot = {
          cropType,
          cropLabel,
          extraction,
          source: isUserCatalog ? 'userCatalog' : 'base',
          savedAt: new Date().toISOString()
        };
      }
    } catch (e) {
      console.warn('⚠️ No se pudo generar snapshot de cultivo granular:', e);
    }

    const programData = {
      applications: applications,
      counter: appCounter,
      mode: isElementalMode,
      cropSnapshot,
      timestamp: new Date().toISOString()
    };

    // Ruta principal: orquestador único de guardado granular (merge por bloque).
    if (typeof window.npGranularSavePartial === 'function') {
      const savedUnified = window.npGranularSavePartial(projectId, { program: programData }, { source: 'granular-program' });
      if (savedUnified) {
        // Compatibilidad con herramientas antiguas.
        try {
          if (typeof window.projectManager !== 'undefined' && window.projectManager.saveProjectData) {
            window.projectManager.saveProjectData('nutricionGranular', programData);
          }
        } catch (e) {}
        try {
          const storageKey = `nutricionGranularData_${projectId}`;
          localStorage.setItem(storageKey, JSON.stringify(programData));
        } catch (e) {}
        return;
      }
    }

    // 🚀 CRÍTICO: Preservar requirements al guardar programa.
    // saveSection('granular', ...) reemplaza la sección completa y, si no fusionamos,
    // puede borrar granular.requirements en recargas/salidas.
    let preservedRequirements = null;
    try {
      if (typeof window.projectStorage !== 'undefined') {
        const secReq = window.projectStorage.loadSection('granular', projectId);
        if (secReq && secReq.requirements && typeof secReq.requirements === 'object') {
          preservedRequirements = secReq.requirements;
        }
      }
      if (!preservedRequirements) {
        const unifiedReqRaw = localStorage.getItem(`nutriplant_project_${projectId}`);
        if (unifiedReqRaw) {
          const unifiedReqObj = JSON.parse(unifiedReqRaw);
          const req = unifiedReqObj && unifiedReqObj.granular && unifiedReqObj.granular.requirements;
          if (req && typeof req === 'object') preservedRequirements = req;
        }
      }
      if (!preservedRequirements && typeof currentProject !== 'undefined' && currentProject &&
          currentProject.id === projectId && currentProject.granular &&
          currentProject.granular.requirements && typeof currentProject.granular.requirements === 'object') {
        preservedRequirements = currentProject.granular.requirements;
      }
    } catch (e) {
      console.warn('⚠️ Programa Granular: no se pudieron leer requirements a preservar:', e);
    }
    
    const useCentralized = typeof window.projectStorage !== 'undefined';
    let savedWithCentralized = false;
    
    if (useCentralized) {
      const existingSection = window.projectStorage.loadSection('granular', projectId) || {};
      const mergedSection = {
        ...existingSection,
        ...(existingSection.requirements ? {} : (preservedRequirements ? { requirements: preservedRequirements } : {})),
        program: programData
      };
      
      savedWithCentralized = window.projectStorage.saveSection('granular', mergedSection, projectId);
      if (savedWithCentralized) {
        console.log('💾 Programa Granular guardado (sistema centralizado):', { projectId, applicationsCount: applications.length });
      } else {
        console.warn('⚠️ No se pudo guardar Programa Granular con projectStorage, usando fallback...');
      }
    }
    
    if (!savedWithCentralized) {
      // PRIORIDAD 1 Fallback: Guardar en esquema unificado (nutriplant_project_<id>)
      const unifiedKey = `nutriplant_project_${projectId}`;
      let unified = {};
      try {
        const raw = localStorage.getItem(unifiedKey);
        if (raw) unified = JSON.parse(raw);
      } catch {}
      
      // 🚀 CRÍTICO: Preservar location antes de actualizar
      const existingLocation = unified.location;
      const hasValidLocation = existingLocation && 
                              existingLocation.polygon && 
                              Array.isArray(existingLocation.polygon) && 
                              existingLocation.polygon.length >= 3;
      
      unified.granular = {
        ...(unified.granular || {}),
        ...(unified.granular && unified.granular.requirements
          ? {}
          : (preservedRequirements ? { requirements: preservedRequirements } : {})),
        program: programData
      };
      
      // 🚀 CRÍTICO: Restaurar location después de actualizar
      if (hasValidLocation) {
        unified.location = existingLocation;
      }
      
      localStorage.setItem(unifiedKey, JSON.stringify(unified));
      console.log('💾 Programa Granular guardado en esquema unificado (fallback):', { projectId, applicationsCount: applications.length });
    }

    // 🚀 GUARDADO DURO SIEMPRE: consolidar en esquema unificado para sobrevivir recargas/dispositivos
    // (independiente de que saveSection haya funcionado o no).
    try {
      const keyHard = `nutriplant_project_${projectId}`;
      const nowIso = new Date().toISOString();
      const rawHard = localStorage.getItem(keyHard);
      const objHard = rawHard ? JSON.parse(rawHard) : {};
      objHard.id = objHard.id || projectId;
      objHard.granular = {
        ...(objHard.granular || {}),
        ...(objHard.granular && objHard.granular.requirements
          ? {}
          : (preservedRequirements ? { requirements: preservedRequirements } : {})),
        program: programData
      };
      objHard.updated_at = nowIso;
      objHard.updatedAt = nowIso;
      localStorage.setItem(keyHard, JSON.stringify(objHard));
    } catch (e) {
      console.error('❌ Programa Granular: falló guardado duro unificado', e);
    }

    // Verificación rápida de persistencia en el esquema unificado
    let verifiedPersist = false;
    try {
      const unifiedKeyVerify = `nutriplant_project_${projectId}`;
      const rawVerify = localStorage.getItem(unifiedKeyVerify);
      if (rawVerify) {
        const parsedVerify = JSON.parse(rawVerify);
        const prog = parsedVerify && parsedVerify.granular && parsedVerify.granular.program;
        verifiedPersist = !!(prog && Array.isArray(prog.applications));
      }
    } catch (e) {}
    if (!verifiedPersist) {
      try {
        const unifiedKeyHard = `nutriplant_project_${projectId}`;
        const rawHard = localStorage.getItem(unifiedKeyHard);
        const unifiedHard = rawHard ? JSON.parse(rawHard) : {};
        unifiedHard.granular = {
          ...(unifiedHard.granular || {}),
          program: programData
        };
        localStorage.setItem(unifiedKeyHard, JSON.stringify(unifiedHard));
        console.warn('⚠️ Programa Granular: aplicado guardado directo de respaldo en esquema unificado');
      } catch (e) {
        console.error('❌ Programa Granular: falló guardado directo de respaldo', e);
      }
    }
    
    // Guardar en projectManager para compatibilidad
    if (typeof window.projectManager !== 'undefined' && window.projectManager.saveProjectData) {
      window.projectManager.saveProjectData('nutricionGranular', programData);
    }
    
    // Fallback legacy (solo compatibilidad)
    const storageKey = `nutricionGranularData_${projectId}`;
    localStorage.setItem(storageKey, JSON.stringify(programData));
    
  } catch (error) {
    console.error('❌ Error guardando aplicaciones:', error);
  }
}

// Función para inicializar cuando se carga la sección
function initializeGranularSection() {
  console.log('🔄 Inicializando sección de Nutrición Granular...');
  
  // Siempre intentar cargar aplicaciones guardadas
  loadSavedApplications();
  
  // Mostrar mensaje de estado
  if (applications.length === 0) {
    console.log('📝 No hay aplicaciones guardadas');
  } else {
    console.log('✅ Aplicaciones restauradas:', applications.length);
  }
}

// Función global para refrescar la sección (llamada desde dashboard)
function refreshGranularSection() {
  console.log('🔄 Refrescando sección de Nutrición Granular...');
  initializeGranularSection();
}

// Función para forzar la carga de aplicaciones (carga materiales desde nube primero si hay)
function forceLoadApplications() {
  console.log('🔧 Forzando carga de aplicaciones...');
  var runAfterMaterials = function() {
  try {
    var projectId = getCurrentProjectId();
    if (!projectId) {
      console.log('📝 No hay proyecto seleccionado');
      applications = [];
      appCounter = 1;
      renderApplications();
      updateSummary();
      return;
    }
    
    // PRIORIDAD 1: Cargar desde projectStorage (sistema centralizado)
    let savedData = null;
    try {
      if (typeof window.projectStorage !== 'undefined') {
        const granularSection = window.projectStorage.loadSection('granular', projectId);
        if (granularSection && granularSection.program) {
          savedData = granularSection.program;
          console.log('✅ Programa Granular cargado desde projectStorage');
        }
      }
    } catch (e) {
      console.warn('⚠️ Error cargando desde projectStorage:', e);
    }
    
    // PRIORIDAD 2: Cargar desde esquema unificado (nutriplant_project_<id>)
    if (!savedData) {
      try {
        const unifiedKey = `nutriplant_project_${projectId}`;
        const raw = localStorage.getItem(unifiedKey);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && o.granular && o.granular.program) {
            savedData = o.granular.program;
            console.log('✅ Programa Granular cargado desde esquema unificado');
          }
        }
      } catch (e) {
        console.warn('⚠️ Error cargando desde unificado:', e);
      }
    }
    
    // PRIORIDAD 3: Fallback a projectManager
    if (!savedData && typeof window.projectManager !== 'undefined' && window.projectManager.loadProjectData) {
      savedData = window.projectManager.loadProjectData('nutricionGranular');
      if (savedData) console.log('✅ Datos cargados desde ProjectManager');
    }
    
    // PRIORIDAD 4: Fallback legacy
    if (!savedData) {
      const storageKey = `nutricionGranularData_${projectId}`;
      const dataString = localStorage.getItem(storageKey);
      if (dataString) {
        savedData = JSON.parse(dataString);
        console.log('✅ Datos cargados desde localStorage (legacy)');
      }
    }
    
    if (savedData) {
      if (typeof savedData.mode === 'boolean') {
        isElementalMode = savedData.mode;
        granularProgramModeInitialized = true;
      }
      applications = Array.isArray(savedData.applications) ? savedData.applications : [];
      const loadedCountForProject = applications.length;
      applications = integrateSplitGranularApplications(applications);
      appCounter = applications.length + 1;
      
      console.log('📂 Aplicaciones cargadas para proyecto:', projectId, 'total:', applications.length);
      
      // Renderizar si hay aplicaciones
      if (applications.length > 0) {
        console.log('🔄 Renderizando aplicaciones...');
        renderApplications();
        updateSummary();
        if (applications.length < loadedCountForProject) saveApplications({ force: true });
        console.log('✅ Aplicaciones restauradas exitosamente');
      } else {
        console.log('📝 No hay aplicaciones para renderizar');
        renderApplications();
        updateSummary();
      }
    } else {
      console.log('📝 No hay datos guardados para este proyecto');
      applications = [];
      appCounter = 1;
      renderApplications();
      updateSummary();
    }
  } catch (error) {
    console.error('❌ Error en forceLoadApplications:', error);
    applications = [];
    appCounter = 1;
    try {
      renderApplications();
      updateSummary();
    } catch (e) {}
  }
  };
  ensureCustomGranularMaterialsLoaded().then(runAfterMaterials);
}

// Hacer las funciones globalmente accesibles
window.refreshGranularSection = refreshGranularSection;
  window.forceLoadApplications = forceLoadApplications;
  window.saveApplications = saveApplications;
  window.openGranularPreloadedCatalogModal = openGranularPreloadedCatalogModal;

// Inicialización simple (materiales desde nube primero, luego local)
document.addEventListener('DOMContentLoaded', function() {
  console.log('🌱 Nutrición Granular cargado');
  ensureCustomGranularMaterialsLoaded();
});

// Guardar automáticamente cuando se hacen cambios
function autoSave() {
  saveApplications();
}

// Modificar las funciones para que guarden automáticamente
const originalAddGranularApplication = addGranularApplication;
addGranularApplication = function() {
  originalAddGranularApplication();
  autoSave();
};

const originalUpdateMaterial = updateMaterial;
updateMaterial = function(appId, materialIndex, materialName) {
  originalUpdateMaterial(appId, materialIndex, materialName);
  autoSave();
};

const originalUpdateMaterialPercentage = updateMaterialPercentage;
updateMaterialPercentage = function(appId, materialIndex, percentage) {
  originalUpdateMaterialPercentage(appId, materialIndex, percentage);
  autoSave();
};

const originalUpdateDose = updateDose;
updateDose = function(appId, dose) {
  originalUpdateDose(appId, dose);
  autoSave();
};

const originalRemoveApp = removeApp;
removeApp = function(appId) {
  originalRemoveApp(appId);
  autoSave();
};

// Guardado diferido para cambios "live" (mientras el usuario escribe)
let granularLiveSaveTimer = null;
function scheduleLiveAutoSave(delayMs = 2200) {
  try {
    if (granularLiveSaveTimer) clearTimeout(granularLiveSaveTimer);
    granularLiveSaveTimer = setTimeout(() => {
      saveApplications();
    }, delayMs);
  } catch (e) {
    console.warn('⚠️ scheduleLiveAutoSave error:', e);
  }
}

// Asegurar persistencia al agregar/eliminar materiales del programa
const originalAddMaterial = addMaterial;
addMaterial = function(appId) {
  originalAddMaterial(appId);
  autoSave();
};

const originalRemoveMaterial = removeMaterial;
removeMaterial = function(appId, materialIndex) {
  originalRemoveMaterial(appId, materialIndex);
  autoSave();
};

// Guardar al confirmar el título de la aplicación
const originalUpdateAppTitle = updateAppTitle;
updateAppTitle = function(appId, title) {
  originalUpdateAppTitle(appId, title);
  autoSave();
};

// Guardar en segundo plano mientras el usuario escribe
const originalUpdateMaterialPercentageLive = updateMaterialPercentageLive;
updateMaterialPercentageLive = function(appId, materialIndex, percentage) {
  originalUpdateMaterialPercentageLive(appId, materialIndex, percentage);
  scheduleLiveAutoSave();
};

const originalUpdateDoseLive = updateDoseLive;
updateDoseLive = function(appId, dose) {
  originalUpdateDoseLive(appId, dose);
  scheduleLiveAutoSave();
};

const originalUpdateAppTitleLive = updateAppTitleLive;
updateAppTitleLive = function(appId, title) {
  originalUpdateAppTitleLive(appId, title);
  scheduleLiveAutoSave();
};

// Última red de seguridad: guardar antes de recargar/cerrar pestaña
window.addEventListener('beforeunload', function() {
  try {
    saveApplications({ force: true });
  } catch (e) {
    console.warn('⚠️ beforeunload saveApplications error:', e);
  }
});

// Refuerzo de persistencia en recargas/cambio de pestaña (incluye móvil/iOS).
document.addEventListener('visibilitychange', function() {
  if (document.hidden) {
    try { saveApplications({ force: true }); } catch (e) {}
  }
});
window.addEventListener('pagehide', function() {
  try { saveApplications({ force: true }); } catch (e) {}
});

window.addEventListener('np:prefs-changed', function() {
  try {
    if (document.getElementById('granularApplications')) {
      renderApplications();
      updateSummary({ _skipModeSync: true });
    }
  } catch (e) {
    console.warn('No se pudo refrescar el programa granular:', e);
  }
});

function resetGranularProgramRuntimeState() {
  applications = [];
  appCounter = 1;
  granularProgramModeInitialized = false;
}

document.addEventListener('projectChanged', function() {
  resetGranularProgramRuntimeState();
  try {
    if (document.getElementById('granularApplications')) {
      renderApplications();
      updateSummary();
      setTimeout(function() {
        forceLoadApplications();
      }, 80);
    }
  } catch (e) {
    console.warn('⚠️ projectChanged granular program reset:', e);
  }
});

