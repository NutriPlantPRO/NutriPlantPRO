'use strict';

const core = require('./public-mcp-core');
const subscriber = require('./public-mcp-subscriber');
const freeCalc = require('./public-mcp-free-calc');
const freeCalcExtra = require('./public-mcp-free-calc-extra');
const cross = require('./public-mcp-cross');
const community = require('./public-mcp-community');
const farm = require('./public-mcp-farm');
const write = require('./public-mcp-write');
const farmWrite = require('./public-mcp-farm-write');
const ionometro = require('./public-mcp-ionometro');
const mcpUi = require('./public-mcp-ui');

const SUBSCRIBER_SCOPE = 'nutriplant.subscriber.read';
const SUBSCRIBER_WRITE_SCOPE = 'nutriplant.subscriber.write';

const PUBLIC_INSTRUCTIONS = [
  'Eres NutriPlant PRO (plugin público). Español. Piso técnico alto desde el mensaje 1.',
  'MAPA DE COLOCACIÓN: antes de leer o guardar un proyecto de nutrición, llama get_placement_map sin section. Lee esa respuesta completa, sin recortarla. Trae la ruta y dice qué section pedir. Vuelve a llamar get_placement_map con esa section y lee la parte completa. Pide solo las partes de lo que vas a consultar o guardar. Esa hoja manda en carpeta, casilla, llave y orden. Sin sesión, para “cómo usar NutriPlant”, usa lookup_chapter como-usar-nutriplant-pro. No inventes el mapa.',
  'DOS MODOS (decláralos sin que el usuario insista): (1) Sin cuenta = Manual técnico + herramientas free + Community PRO en SOLO LECTURA. No pidas login para VPD, meq, capítulos ni free tools. (2) Con sesión NutriPlant = lees Y puedes crear/editar SU data: proyectos de nutrición, FieldKYA Farm e ionómetro de cuenta. Farm ≠ projects de nutrición. Si pide “mis proyectos / mi lote Farm / guarda / crea / edita” y no hay sesión, dispara Conectar cuenta.',
  'MAPA UBICACIÓN: show_field_location_map abre widget (buscar lugar / GPS / coords / punto o polígono). Punto = consulta free. Polígono ≥3 + project_id → guardar con set_my_project_location (Clima PRO usa el centro del polígono; no sustituyas con punto suelto).',
  'ESCRITURA (solo suscriptor vigente + JWT write): create_my_project → tarjeta primero; update_my_project_card; set_my_project_location (polígono≥3; centro→clima PRO); upsert_my_project_section (máx ~256 KB; expected_updated_at si leíste antes); upsert_my_lab_analysis (title+date); delete_my_project exige «BORRAR PROYECTO». Usa idempotency_key en creates para no duplicar. Guardar por unidad cerrada + «Quedó guardado…». Granular≠ferti≠hidro; no «copiar» programas (solo traer base granular). t tarjeta ≠ t objetivo.',
  'Farm escritura: list_my_farm_categories / list_my_farm_cycles; create_farm_unit; create_farm_activity / update_farm_activity; create_farm_supply|harvest|sale; soft_delete_farm_activity con «BORRAR ACTIVIDAD».',
  'Ionómetro cuenta: list_my_ionometro_tables; create_ionometro_table; add_ionometro_reading (ppm strings; no inventar); update_ionometro_table_meta. Vive en perfil, no en el proyecto.',
  'Community PRO: opiniones de usuarios, NO ciencia validada. No publiques/comentes desde ChatGPT.',
  'Método: dato→interpretación→ajuste→programa→seguimiento. lookup_chapter (flujo / fieldkya-farm-flujo / seguimiento-ionometro) antes de improvisar.',
  'Cifra → tool. No inventes labs ni clima. Volumen agua ferti=ciclo; hidro=por m³.',
  'Con sesión lectura: get_my_project; stages ferti con pages; Farm list_my_farm_*. Solo su JWT.',
  'NO existen aquí: admin, Socio, Plan PRO, AirCI, pagos, otros clientes.',
  'No mezclar: suelo kg/ha≠enmiendas CIC; foliar DOP≠fruta ICC; ionómetro≠lab≠diseño SN.',
  'Datos incompletos: declara huecos. Orientativo: decide el agrónomo.',
  'DIDÁCTICO: tabla de lo que devolvió la tool; tres líneas alto/bajo/qué mirar. Vacío=«—».'
].join(' ');

const TOOLS = [
  {
    name: 'lookup_chapter',
    description:
      'Busca un capítulo del manual técnico público NutriPlant (flujo, labs, ferti, VPD, etc.) y devuelve título, resumen y URL.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Id, slug o palabras (flujo, VPD, meq, ISH, foliar, CIC…)' }
      },
      required: ['q']
    }
  },
  {
    name: 'lookup_free_tool',
    description:
      'Busca una herramienta gratuita NutriPlant y devuelve resumen, URL web y capítulo relacionado. Para guía de uso o cuando aún no hay tool de cálculo en el chat.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Id o nombre (vpd, lamina, enmienda, hidro_solucion, ionometro_seguimiento, ISH…)' }
      },
      required: ['q']
    }
  },
  {
    name: 'list_catalog',
    description:
      'Lista capítulos del manual + herramientas gratis (con URLs). Incluye capítulo de flujo de plataforma.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'convert_nutrient_units',
    description: 'Convierte ppm ↔ meq/L ↔ mmol/L con pesos equivalentes NutriPlant (Ca 20.04, etc.).',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        nutrient: { type: 'string', description: 'Ca, Mg, K, P, S, Cl, N_NO3, N_NH4' },
        value: { type: 'number' },
        from: { type: 'string', description: 'ppm | meq_L | mmol_L' }
      },
      required: ['nutrient', 'value', 'from']
    }
  },
  {
    name: 'calculate_vpd',
    description:
      'VPD aire (Tetens) desde T y HR, o interpreta un VPD ya dado (kPa). Rango plataforma 0.5–1.5 kPa. (VPD por mapa/ubicación: ver lookup_free_tool vpd.)',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        vpd_kPa: { type: 'number' },
        temperature_C: { type: 'number' },
        rh_pct: { type: 'number' },
        crop: { type: 'string' }
      }
    }
  },
  {
    name: 'interpret_context',
    description:
      'Relaciona parámetros (VPD, cultivo) con criterio NutriPlant: bandas, qué no confundir y capítulos.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        crop: { type: 'string' },
        vpd_kPa: { type: 'number' },
        temperature_C: { type: 'number' },
        rh_pct: { type: 'number' }
      }
    }
  },
  {
    name: 'salt_from_meq',
    description:
      'Dosis de sal (g/m³) para un objetivo en meq/L. Ej.: 1 meq Ca con nitrato de calcio; reporta también N-NO₃ arrastrado.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        nutrient: { type: 'string', description: 'Ca, Mg, K…' },
        meq_L: { type: 'number' },
        salt_id: {
          type: 'string',
          description:
            'nitrato_calcio_granular | nitrato_calcio_cristal | nks | nitrato_magnesio | sulfato_magnesio | cacl2_dihidratado'
        },
        volume_m3: { type: 'number' },
        volume_L: { type: 'number' }
      },
      required: ['nutrient', 'meq_L']
    }
  },
  {
    name: 'calculate_vpd_at_point',
    description:
      'VPD actual en un punto (lat/lng): clima Open-Meteo + Tetens, misma idea que vpd-free. El usuario debe dar coords.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        lat: { type: 'number' },
        lng: { type: 'number' },
        crop: { type: 'string' }
      },
      required: ['lat', 'lng']
    }
  },
  {
    name: 'meq_triangle_balance',
    description:
      'Porcentajes meq de triángulos NutriPlant: N-P-S y K-Ca-Mg (100 % cada uno). Cl y NH4 aparte.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        n_no3_meq: { type: 'number' },
        p_meq: { type: 'number' },
        s_meq: { type: 'number' },
        k_meq: { type: 'number' },
        ca_meq: { type: 'number' },
        mg_meq: { type: 'number' },
        cl_meq: { type: 'number' },
        n_nh4_meq: { type: 'number' }
      }
    }
  },
  {
    name: 'calculate_irrigation_uniformity',
    description:
      'DU 25% / CU Christiansen sobre muestras de caudal (L/h). Misma lógica que uniformidad-riego free.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        samples: {
          type: 'array',
          items: { type: 'number' },
          description: 'Caudales L/h (o value en objetos)'
        }
      },
      required: ['samples']
    }
  },
  {
    name: 'classify_foliar_window',
    description:
      'Clasifica condiciones para aplicación foliar (T, HR, viento, lluvia, DPV). Sweet spot 15–25 °C / HR 50–80 / viento 2–8. ≠ VPD cultivo.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        temperature_C: { type: 'number' },
        rh_pct: { type: 'number' },
        wind_kmh: { type: 'number' },
        rain_mm: { type: 'number' },
        vpd_kPa: { type: 'number' }
      },
      required: ['temperature_C', 'rh_pct']
    }
  },
  {
    name: 'calculate_ish',
    description:
      'ISH / rendimiento hídrico: weeks[{et0_mm, rain_mm, irrigation_mm?}] + kc. ISH = 100×[1−Σ déficit/ΣETc]. El exceso no resta (criterio FAO). Misma fórmula que ish free.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        kc: { type: 'number' },
        fp: { type: 'number' },
        weeks: { type: 'array', items: { type: 'object' } }
      },
      required: ['kc', 'weeks']
    }
  },
  {
    name: 'convert_oxide_elemental',
    description:
      'Convierte óxido ↔ elemental (P2O5↔P, K2O↔K, CaO↔Ca, MgO↔Mg, SO3↔S) con factores NutriPlant.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        form: { type: 'string', description: 'P2O5 | K2O | CaO | MgO | SO3' },
        value: { type: 'number' },
        direction: { type: 'string', description: 'to_elemental | to_oxide' }
      },
      required: ['form', 'value']
    }
  },
  {
    name: 'soil_cic_balance',
    description:
      'Balance CIC / enmienda / balance de bases / ajuste de bases: % actuales, ideal K5/Ca75/Mg15, Δ meq. Misma lógica que enmienda-free y la pestaña Balance de Bases. ≠ kg/ha Análisis.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        k_meq: { type: 'number' },
        ca_meq: { type: 'number' },
        mg_meq: { type: 'number' },
        h_meq: { type: 'number' },
        na_meq: { type: 'number' },
        al_meq: { type: 'number' }
      },
      required: ['k_meq', 'ca_meq', 'mg_meq']
    }
  },
  {
    name: 'water_hardness',
    description:
      'Dureza agua (ppm CaCO₃, class USGS) + conversión unidades; opcional Ca/Mg lab y dosis de ácido (HCO3/CO3/residual).',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        hardness_ppm: { type: 'number' },
        meq_L: { type: 'number' },
        ca_ppm: { type: 'number' },
        mg_ppm: { type: 'number' },
        hco3_meq: { type: 'number' },
        co3_meq: { type: 'number' },
        residual_meq: { type: 'number' },
        acid_id: { type: 'string' },
        volume_L: { type: 'number' }
      }
    }
  },
  {
    name: 'calculate_irrigation_balance',
    description:
      'Lámina / balance hídrico: ETc=ET0×kc, déficit, balance vs riego. Manual (et0_mm, rain_mm) o lat/lng Open-Meteo. ≠ ISH.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        kc: { type: 'number' },
        et0_mm: { type: 'number' },
        rain_mm: { type: 'number' },
        irrigation_mm: { type: 'number' },
        crop_ha: { type: 'number' },
        irrigated_ha: { type: 'number' },
        period_days: { type: 'number' },
        lat: { type: 'number' },
        lng: { type: 'number' },
        macro_tunnel: { type: 'boolean' }
      },
      required: ['kc']
    }
  },
  {
    name: 'granular_mix_blend',
    description:
      'Mezcla granular: % m/m → N-P2O5-K2O (y CaO/MgO/SO4) + aportes kg/ha. Catálogo free o comp custom.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        materials: {
          type: 'array',
          items: { type: 'object' },
          description: '[{ name: "Urea"|"MAP"|…, pct }, …] o { comp:{N,P2O5,K2O}, pct }'
        },
        dose_kg_ha: { type: 'number' }
      },
      required: ['materials']
    }
  },
  {
    name: 'calculate_n_mineralizable',
    description:
      'N mineralizable desde MO: depth_cm, DA, % alcance, %MO, %N en MO, % mineralización (1–3). Misma fórmula free.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        depth_cm: { type: 'number' },
        bulk_density: { type: 'number' },
        reach_pct: { type: 'number' },
        om_pct: { type: 'number' },
        n_in_om_pct: { type: 'number' },
        mineralization_pct: { type: 'number' }
      },
      required: ['depth_cm', 'bulk_density']
    }
  },
  {
    name: 'calculate_hydro_pulse',
    description:
      'Pulso riego hidro: L y minutos. container_L, aw_pct, depletion_pct, drain_pct, dripper_lph (+ pots/goteros).',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        container_L: { type: 'number' },
        aw_pct: { type: 'number' },
        depletion_pct: { type: 'number' },
        drain_pct: { type: 'number' },
        pots: { type: 'number' },
        drippers_per_pot: { type: 'number' },
        dripper_lph: { type: 'number' }
      },
      required: ['container_L', 'aw_pct', 'depletion_pct', 'drain_pct', 'dripper_lph']
    }
  },
  {
    name: 'convert_physical_units',
    description: 'Convierte magnitudes físicas (ha↔m2, mm↔in, kg↔lb, etc.) con NpUnits.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        value: { type: 'number' },
        from: { type: 'string' },
        to: { type: 'string' }
      },
      required: ['value', 'from', 'to']
    }
  },
  {
    name: 'lookup_solubility_is',
    description: 'Busca solubilidad g/L e índice salino (NaNO₃=100) en tabla free tools.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: { q: { type: 'string', description: 'Nombre o fórmula (urea, KNO3, MAP…)' } }
    }
  },
  {
    name: 'mulder_interactions',
    description: 'Antagonismos/sinergias Mulder desde ion focal (no3, k, ca, zn…).',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: { ion: { type: 'string' } },
      required: ['ion']
    }
  },
  {
    name: 'distribute_extraction_by_stage',
    description: 'Reparte kg/ha totales por % de etapa (extracción nutrimental). No calcula dosis.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        totals_kg_ha: { type: 'object' },
        stages: { type: 'array', items: { type: 'object' } }
      },
      required: ['totals_kg_ha', 'stages']
    }
  },
  {
    name: 'soil_available_water',
    description: 'Agua útil CC−PMP (mm/m³), zona 40–60% AU; opcional θ actual → lámina a CC. O texture tip.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cc_pct: { type: 'number' },
        pmp_pct: { type: 'number' },
        depth_cm: { type: 'number' },
        area_ha: { type: 'number' },
        surface_pct: { type: 'number' },
        theta_pct: { type: 'number' },
        texture: { type: 'string' }
      }
    }
  },
  {
    name: 'fertilizer_compatibility',
    description: 'Par de fertilizantes → C/R/I (solución madre). Ids: map, mkp, nitrato_calcio_granular…',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' }
      },
      required: ['a', 'b']
    }
  },
  {
    name: 'fertilizer_composition_from_formula',
    description:
      'Composición % teórica desde fórmula química (KNO3, Ca(NO3)2·4H2O…) o mezcla molecules[{formula,pct}].',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        formula: { type: 'string' },
        molecules: { type: 'array', items: { type: 'object' } },
        others_pct: { type: 'number' }
      }
    }
  },
  {
    name: 'agroclimate_forecast_at_point',
    description:
      'Pronóstico agroclimático ~7d pasado + ~7d futuro en lat/lng (T, HR, lluvia, ETo, ETc=ETo×kc). ≠ VPD puntual.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        lat: { type: 'number' },
        lng: { type: 'number' },
        kc: { type: 'number' }
      },
      required: ['lat', 'lng']
    }
  },
  {
    name: 'calculate_fertilizer_carbon',
    description:
      'Huella CO₂e fertilizantes (FE+transporte+N₂O). rows[{fertilizer_id, dose}] + area_ha. Misma lógica free.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        area_ha: { type: 'number' },
        origin_country_iso: { type: 'string' },
        rows: { type: 'array', items: { type: 'object' } }
      },
      required: ['rows']
    }
  },
  {
    name: 'list_my_projects',
    description:
      'Lista SOLO los proyectos de nutrición del suscriptor autenticado (JWT propio). No lista lotes FieldKYA Farm (usa list_my_farm_units). Requiere Conectar cuenta NutriPlant PRO. Sin sesión: dispara login; no uses esta tool para cálculos free.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_my_farm_units',
    description:
      'FieldKYA Farm: lista SOLO las unidades/lotes de producción del suscriptor (no son projects de nutrición). Requiere sesión NutriPlant.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_my_farm_activities',
    description:
      'FieldKYA Farm: actividades/labores del suscriptor (fecha, lote, categoría, estado, costo). Filtros opcionales unit_id, month (YYYY-MM), status, q.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string', description: 'UUID del lote Farm' },
        month: { type: 'string', description: 'YYYY-MM' },
        status: {
          type: 'string',
          description: 'draft|scheduled|in_progress|completed|suspended|cancelled'
        },
        q: { type: 'string', description: 'Busca en título/descripción' },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'summarize_my_farm',
    description:
      'FieldKYA Farm: resumen Producción/Inteligencia del suscriptor — costos, kg, vendido, cobrado, pendiente, utilidad est., costo/kg. Filtros unit_id + month. Misma lógica que el panel Farm.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string' },
        month: { type: 'string', description: 'YYYY-MM' }
      }
    }
  },
  {
    name: 'list_my_farm_harvests',
    description: 'FieldKYA Farm: cosechas del suscriptor (kg, lote, costo cosecha). Filtros unit_id, month, q.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string' },
        month: { type: 'string' },
        q: { type: 'string' },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'list_my_farm_sales',
    description:
      'FieldKYA Farm: ventas del suscriptor. Incluye net_income (vendido), amount_collected (abonos), amount_pending y collection_status (pending|partial|collected). Filtros unit_id, month, q.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string' },
        month: { type: 'string' },
        q: { type: 'string' },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'list_my_farm_monitor_findings',
    description:
      'FieldKYA Farm · Monitoreo: hallazgos numéricos (incidencia/población/trampas/severidad/sensor) con result_value, sample_size_note, threshold_status (below|above|outside|none) y snapshot de umbral. Filtros unit_id, month, problem, activity_id, threshold_status. No promediar % entre puntos: el panel agrega conteos. Decisiones las toma el agrónomo.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string' },
        month: { type: 'string', description: 'YYYY-MM' },
        problem: { type: 'string' },
        activity_id: { type: 'string' },
        threshold_status: {
          type: 'string',
          description: 'below|above|outside|none'
        },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'list_my_farm_supplies',
    description:
      'FieldKYA Farm: catálogo de insumos del suscriptor (presentación, unidad de precio, precio empaque y unitario).',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'farm_deep_links',
    description:
      'URLs a FieldKYA Farm (misma cuenta NutriPlant): inicio, actividades, lotes, insumos, monitoreo, cosecha, inteligencia.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_my_farm_categories',
    description:
      'FieldKYA Farm: categorías/rubros (código + nombre) para create_farm_activity. Incluye categorías de sistema.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_my_farm_cycles',
    description: 'FieldKYA Farm: ciclos del suscriptor (abiertos/cerrados). Filtro opcional unit_id, status.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        unit_id: { type: 'string' },
        status: { type: 'string', description: 'open|closed' }
      }
    }
  },
  {
    name: 'create_my_project',
    description:
      'Crea un proyecto de nutrición (tarjeta Nuevo Nutriplant) en la cuenta del suscriptor vigente. Campos: title, campo, cultivo, variedad, t/ha identidad. idempotency_key evita duplicados si ChatGPT reintenta.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        campoOsector: { type: 'string' },
        cultivo: { type: 'string' },
        variedad: { type: 'string' },
        rendimientoEsperado: { type: 'number', description: 't/ha identidad (tarjeta)' },
        unidadRendimiento: { type: 'string' },
        idempotency_key: { type: 'string', description: 'Clave estable para no duplicar al reintentar' }
      }
    }
  },
  {
    name: 'update_my_project_card',
    description: 'Actualiza la tarjeta de identidad de un proyecto propio (project_id exacto). expected_updated_at opcional (concurrencia).',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        title: { type: 'string' },
        cultivo: { type: 'string' },
        variedad: { type: 'string' },
        campoOsector: { type: 'string' },
        rendimientoEsperado: { type: 'number' },
        expected_updated_at: { type: 'string', description: 'ISO updated_at leído antes; si cambió → conflict' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_field_location_map',
    description:
      'Abre el mapa interactivo NutriPlant en ChatGPT (buscar lugar, GPS, coords, punto o polígono). Usa mode=point para consulta free; mode=polygon (≥3) con project_id para luego guardar con set_my_project_location. No sustituye Clima PRO con un punto suelto.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    uiResourceUri: mcpUi.FIELD_LOCATION_MAP_URI,
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          description: 'polygon (default, predio/Clima PRO) | point (consulta free)'
        },
        project_id: {
          type: 'string',
          description: 'Si hay proyecto abierto, pásalo para poder guardar el polígono al confirmar'
        },
        center: {
          type: 'object',
          description: '{ lat, lng } opcional para centrar el mapa'
        },
        lat: { type: 'number' },
        lng: { type: 'number' },
        existing_polygon: {
          type: 'array',
          description: 'Polígono previo [[lat,lng],…] para editar',
          items: { type: 'array', items: { type: 'number' } }
        },
        lang: { type: 'string', description: 'es | en' }
      }
    }
  },
  {
    name: 'set_my_project_location',
    description:
      'Guarda polígono del predio (≥3 vértices). Calcula/guarda centro para Clima PRO. project_id exacto. Preferible abrir antes show_field_location_map para trazar.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        polygon: {
          type: 'array',
          description: '[[lat,lng],…] ≥3',
          items: { type: 'array', items: { type: 'number' } }
        },
        center: { type: 'object' },
        area_hectares: { type: 'number' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'polygon']
    }
  },
  {
    name: 'upsert_my_project_section',
    description:
      'Fusiona (merge) o reemplaza una sección del proyecto: amendments|soilAnalysis|granular|fertirriego|hidroponia|vpdAnalysis|climateAnalysis. Máx ~256 KB. replace=true exige confirm_phrase SOBRESCRIBIR SECCION. expected_updated_at evita pisar cambios de la web.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        section: { type: 'string' },
        data: { type: 'object' },
        replace: { type: 'boolean' },
        confirm_phrase: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'section', 'data']
    }
  },
  {
    name: 'upsert_my_lab_analysis',
    description:
      'Crea o actualiza un análisis de lab en el proyecto. lab_type: suelo|agua|foliar|fruta|extracto_pasta|solucion_nutritiva. report title+date. Máx ~256 KB. idempotency_key al crear.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        lab_type: { type: 'string' },
        report: { type: 'object' },
        analysis_id: { type: 'string' },
        title: { type: 'string' },
        date: { type: 'string' },
        idempotency_key: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'lab_type', 'report']
    }
  },
  {
    name: 'delete_my_project',
    description:
      'Borrado lógico del proyecto (papelera ~60 días). Exige confirm_phrase exacto: BORRAR PROYECTO (o BORRAR PROYECTO + nombre).',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        confirm_phrase: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'confirm_phrase']
    }
  },
  {
    name: 'create_farm_unit',
    description: 'FieldKYA Farm: crea unidad/lote (title). Solo suscriptor vigente. idempotency_key evita duplicados.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        crop: { type: 'string' },
        variety: { type: 'string' },
        area_ha: { type: 'number' },
        base_currency: { type: 'string' },
        notes: { type: 'string' },
        idempotency_key: { type: 'string' }
      },
      required: ['title']
    }
  },
  {
    name: 'create_farm_activity',
    description:
      'FieldKYA Farm: crea actividad. category_code (irrigation|fertilization|phytosanitary|cultural|monitoring|harvest|labor|other) o category_id. activity_date YYYY-MM-DD. idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        activity_date: { type: 'string' },
        category_code: { type: 'string' },
        category_id: { type: 'string' },
        unit_id: { type: 'string' },
        status: { type: 'string' },
        description: { type: 'string' },
        cost_total: { type: 'number' },
        cost_currency: { type: 'string' },
        idempotency_key: { type: 'string' }
      },
      required: ['title', 'activity_date']
    }
  },
  {
    name: 'update_farm_activity',
    description: 'FieldKYA Farm: actualiza actividad propia (status, costo, notas…).',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        activity_id: { type: 'string' },
        title: { type: 'string' },
        status: { type: 'string' },
        cost_total: { type: 'number' },
        description: { type: 'string' },
        activity_date: { type: 'string' }
      },
      required: ['activity_id']
    }
  },
  {
    name: 'soft_delete_farm_activity',
    description: 'FieldKYA Farm: soft-delete actividad. confirm_phrase = BORRAR ACTIVIDAD.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        activity_id: { type: 'string' },
        confirm_phrase: { type: 'string' }
      },
      required: ['activity_id', 'confirm_phrase']
    }
  },
  {
    name: 'create_farm_supply',
    description: 'FieldKYA Farm: alta en Mis insumos. idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        brand: { type: 'string' },
        category: { type: 'string' },
        presentation: { type: 'string' },
        price: { type: 'number' },
        price_currency: { type: 'string' },
        quote_unit: { type: 'string' },
        idempotency_key: { type: 'string' }
      },
      required: ['name']
    }
  },
  {
    name: 'create_farm_harvest',
    description: 'FieldKYA Farm: registra cosecha (harvest_date YYYY-MM-DD). idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        harvest_date: { type: 'string' },
        unit_id: { type: 'string' },
        kg: { type: 'number' },
        crop: { type: 'string' },
        cost_harvest: { type: 'number' },
        notes: { type: 'string' },
        idempotency_key: { type: 'string' }
      },
      required: ['harvest_date']
    }
  },
  {
    name: 'create_farm_sale',
    description: 'FieldKYA Farm: registra venta (sale_date). Calcula net/cobro si das quantity_kg y unit_price. idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        sale_date: { type: 'string' },
        unit_id: { type: 'string' },
        quantity_kg: { type: 'number' },
        unit_price: { type: 'number' },
        buyer: { type: 'string' },
        collection_status: { type: 'string' },
        amount_collected: { type: 'number' },
        currency: { type: 'string' },
        idempotency_key: { type: 'string' }
      },
      required: ['sale_date']
    }
  },
  {
    name: 'list_my_ionometro_tables',
    description:
      'Lista tablas de seguimiento con ionómetro guardadas en la cuenta PRO (no en el proyecto).',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'create_ionometro_table',
    description: 'Crea una tabla de ionómetro en la cuenta (title, sample: solution|paste|petiole|foliar|sap|…). idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        sample: { type: 'string' },
        forms: { type: 'object' },
        idempotency_key: { type: 'string' }
      }
    }
  },
  {
    name: 'update_ionometro_table_meta',
    description: 'Actualiza título/sample/forms de una tabla de ionómetro de la cuenta.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        table_id: { type: 'string' },
        title: { type: 'string' },
        sample: { type: 'string' },
        forms: { type: 'object' },
        set_active: { type: 'boolean' }
      },
      required: ['table_id']
    }
  },
  {
    name: 'add_ionometro_reading',
    description:
      'Agrega una lectura (ppm como strings) a una tabla de ionómetro de la cuenta. No inventes valores. idempotency_key opcional.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        table_id: { type: 'string' },
        label: { type: 'string' },
        ph: { type: 'string' },
        ec: { type: 'string' },
        brix: { type: 'string' },
        no3: { type: 'string' },
        p: { type: 'string' },
        so4: { type: 'string' },
        k: { type: 'string' },
        ca: { type: 'string' },
        mg: { type: 'string' },
        cl: { type: 'string' },
        na: { type: 'string' },
        nh4: { type: 'string' },
        idempotency_key: { type: 'string' }
      }
    }
  },
  {
    name: 'get_placement_map',
    description:
      'Mapa de colocación NutriPlant PRO, por partes. Llámalo antes de leer o guardar un proyecto. Sin section devuelve la ruta y qué section pedir. Con section devuelve esa parte completa: tarjeta, radar, clima, bases, granular, fertirriego, curva, hidro, labs, suelo, casillas. Lee la respuesta completa; no la recortes. Requiere sesión. No es el manual público.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        section: {
          type: 'string',
          description:
            'Parte a leer. Vacío = ruta e índice. Ejemplos: tarjeta, radar, clima, bases, granular, fertirriego, curva, hidro, labs, suelo, orden_fertirriego, casillas_fertirriego, casillas_labs, regla, nombres, lectura.'
        }
      }
    }
  },
  {
    name: 'get_my_project',
    description:
      'Expediente del suscriptor (solo lectura; requiere sesión). fertirriego: stages_count = total real; si has_more_stages=true DEBES volver a llamar con stages_from=next_stages_from (no digas solo «hay más»). stages_from/stages_limit paginan etapas. stage_index = etapa activa. Labs/enmiendas/clima/radar/extracción: completo; latest_only=false para más labs. Prohibido inventar etapas no leídas.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        q: { type: 'string', description: 'Nombre parcial si no hay id' },
        section: {
          type: 'string',
          description:
            'all | labs | programs | enmiendas | balance_de_bases | ajuste_de_bases | vpd | clima | radar | satelite | edafico | radar_edafico | soilgrids | extraccion | distribucion_nutrimental | curvas | biblioteca_curvas | cross | fertirriego | hidro | granular'
        },
        type: { type: 'string', description: 'Filtro lab: suelo | foliar | agua | fruta | extracto_pasta | solucion_nutritiva' },
        stage_index: { type: 'number', description: 'Etapa fertirriego activa (0-based)' },
        stages_from: {
          type: 'number',
          description: 'Fertirriego: índice 0-based de la primera etapa de esta ventana. Usa next_stages_from de la respuesta previa.'
        },
        stages_limit: {
          type: 'number',
          description: 'Fertirriego: cuántas etapas en esta ventana (default 10 si el programa tiene >12). Sube el resto con otra llamada.'
        },
        request_id: { type: 'string', description: 'Radar: id de una imagen concreta (history[].id). Sin id = firma las más recientes.' },
        radar_limit: { type: 'number', description: 'Radar: cuántas imágenes recientes firmar (default 8, máx 16).' },
        latest_only: { type: 'boolean', description: 'Solo último reporte por tipo (default true). false = historial completo si el usuario pide más análisis.' },
        cross: { type: 'boolean', description: 'Forzar bloque cross aunque section no sea all' }
      }
    }
  },
  {
    name: 'interpret_project_cross',
    description:
      'Cruce foliar (DOP) ↔ VPD ↔ programa (ferti/hidro) del proyecto del suscriptor (requiere sesión). Señales + qué no mezclar + deep links. Solo lectura.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        q: { type: 'string' },
        stage_index: { type: 'number' }
      }
    }
  },
  {
    name: 'project_deep_links',
    description:
      'URLs deep link al dashboard del suscriptor (requiere sesión): np_project + np_section para foliar, VPD, ferti, hidro, etc.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        q: { type: 'string' }
      }
    }
  },
  {
    name: 'cross_manual_signals',
    description:
      'Sin cuenta: cruza cifras que el usuario dicta (foliar_ca_dop_pct, vpd_kPa, program_ca_meq). Con cuenta preferir interpret_project_cross.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        foliar_ca_dop_pct: { type: 'number' },
        vpd_kPa: { type: 'number' },
        program_ca_meq: { type: 'number' }
      }
    }
  },
  {
    name: 'search_community_posts',
    description:
      'Community PRO (solo lectura, sin login): busca publicaciones del muro público por texto (título/cuerpo/cultivo). Incluye public_url. Experiencias de usuarios, no doctrina NutriPlant.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Texto: aguacate, balance iónico, VPD, bicarbonatos…' },
        category_slug: {
          type: 'string',
          description: 'Opcional: aportes-tecnicos, fertirriego, nutricion-vegetal, etc.'
        },
        limit: { type: 'number' }
      },
      required: ['q']
    }
  },
  {
    name: 'get_recent_community_posts',
    description:
      'Community PRO (solo lectura, sin login): últimas publicaciones del muro público. Opcional filtro categoría o cultivo. Incluye public_url.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number' },
        category_slug: { type: 'string' },
        crop_tag: { type: 'string' }
      }
    }
  },
  {
    name: 'get_community_post',
    description: 'Community PRO (solo lectura, sin login): una publicación por id (incluye public_url).',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: { post_id: { type: 'string' } },
      required: ['post_id']
    }
  },
  {
    name: 'get_community_comments',
    description: 'Community PRO (solo lectura, sin login): comentarios de una publicación.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        post_id: { type: 'string' },
        limit: { type: 'number' }
      },
      required: ['post_id']
    }
  },
  {
    name: 'get_community_categories',
    description: 'Community PRO (solo lectura, sin login): lista de categorías (slugs) del muro.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  }
];

function readPlacementMap(params) {
  return require('./nutriplant-placement').deliverPlacement(params || {});
}

function securitySchemesFor(tool) {
  if (tool && tool.auth) {
    if (tool.write) {
      return [{ type: 'oauth2', scopes: [SUBSCRIBER_SCOPE, SUBSCRIBER_WRITE_SCOPE] }];
    }
    return [{ type: 'oauth2', scopes: [SUBSCRIBER_SCOPE] }];
  }
  // Invitado: Manual + free tools sin login. No mezclar oauth2 aquí o ChatGPT pide cuenta al entrar.
  return [{ type: 'noauth' }];
}

function toolsList() {
  return TOOLS.map((t) => {
    const schemes = securitySchemesFor(t);
    const meta = { securitySchemes: schemes };
    if (t.uiResourceUri) {
      meta.ui = { resourceUri: t.uiResourceUri };
      meta['openai/outputTemplate'] = t.uiResourceUri;
    }
    return {
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
      annotations: t.annotations,
      // SEP-1488 (top-level) + Apps SDK (_meta): ChatGPT mixed auth.
      securitySchemes: schemes,
      _meta: meta
    };
  });
}

function toolNeedsAuth(name) {
  const t = TOOLS.find((x) => x.name === name);
  return !!(t && t.auth);
}

function toolNeedsWrite(name) {
  const t = TOOLS.find((x) => x.name === name);
  return !!(t && t.write);
}

async function callTool(name, args, user) {
  const params = args && typeof args === 'object' ? args : {};
  switch (name) {
    case 'lookup_chapter':
      return core.lookupChapter(params);
    case 'lookup_free_tool':
      return core.lookupFreeTool(params);
    case 'list_catalog':
      return core.listCatalog();
    case 'convert_nutrient_units':
      return core.convertNutrientUnits(params);
    case 'calculate_vpd':
      return core.calculateVpd(params);
    case 'interpret_context':
      return core.interpretContext(params);
    case 'salt_from_meq':
      return core.saltFromMeq(params);
    case 'calculate_vpd_at_point':
      return freeCalc.calculateVpdAtPoint(params);
    case 'meq_triangle_balance':
      return freeCalc.meqTriangleBalance(params);
    case 'calculate_irrigation_uniformity':
      return freeCalc.calculateIrrigationUniformity(params);
    case 'classify_foliar_window':
      return freeCalc.classifyFoliarWindow(params);
    case 'calculate_ish':
      return freeCalc.calculateIsh(params);
    case 'convert_oxide_elemental':
      return freeCalc.convertOxideElemental(params);
    case 'soil_cic_balance':
      return freeCalc.soilCicBalance(params);
    case 'water_hardness':
      return freeCalc.waterHardness(params);
    case 'calculate_irrigation_balance':
      return freeCalc.calculateIrrigationBalance(params);
    case 'granular_mix_blend':
      return freeCalc.granularMixBlend(params);
    case 'calculate_n_mineralizable':
      return freeCalcExtra.calculateNMineralizable(params);
    case 'calculate_hydro_pulse':
      return freeCalcExtra.calculateHydroPulse(params);
    case 'convert_physical_units':
      return freeCalcExtra.convertPhysicalUnits(params);
    case 'lookup_solubility_is':
      return freeCalcExtra.lookupSolubilityIs(params);
    case 'mulder_interactions':
      return freeCalcExtra.mulderInteractions(params);
    case 'distribute_extraction_by_stage':
      return freeCalcExtra.distributeExtractionByStage(params);
    case 'soil_available_water':
      return freeCalcExtra.soilAvailableWater(params);
    case 'fertilizer_compatibility':
      return freeCalcExtra.fertilizerCompatibility(params);
    case 'fertilizer_composition_from_formula':
      return freeCalcExtra.fertilizerCompositionFromFormula(params);
    case 'agroclimate_forecast_at_point':
      return freeCalcExtra.agroclimateForecastAtPoint(params);
    case 'calculate_fertilizer_carbon':
      return freeCalcExtra.calculateFertilizerCarbon(params);
    case 'list_my_projects':
      return subscriber.listMyProjects(user);
    case 'get_placement_map':
      return readPlacementMap(params);
    case 'get_my_project':
      return subscriber.getMyProject(user, params);
    case 'interpret_project_cross':
      return subscriber.interpretProjectCross(user, params);
    case 'project_deep_links':
      return subscriber.projectDeepLinks(user, params);
    case 'list_my_farm_units':
      return farm.listMyFarmUnits(user);
    case 'list_my_farm_activities':
      return farm.listMyFarmActivities(user, params);
    case 'summarize_my_farm':
      return farm.summarizeMyFarm(user, params);
    case 'list_my_farm_harvests':
      return farm.listMyFarmHarvests(user, params);
    case 'list_my_farm_sales':
      return farm.listMyFarmSales(user, params);
    case 'list_my_farm_monitor_findings':
      return farm.listMyFarmMonitorFindings(user, params);
    case 'list_my_farm_supplies':
      return farm.listMyFarmSupplies(user);
    case 'farm_deep_links':
      return farm.farmDeepLinks(user);
    case 'list_my_farm_categories':
      return farmWrite.listMyFarmCategories(user);
    case 'list_my_farm_cycles':
      return farmWrite.listMyFarmCycles(user, params);
    case 'create_my_project':
      return write.createMyProject(user, params);
    case 'update_my_project_card':
      return write.updateMyProjectCard(user, params);
    case 'show_field_location_map':
      return mcpUi.showFieldLocationMap(params);
    case 'set_my_project_location':
      return write.setMyProjectLocation(user, params);
    case 'upsert_my_project_section':
      return write.upsertMyProjectSection(user, params);
    case 'upsert_my_lab_analysis':
      return write.upsertMyLabAnalysis(user, params);
    case 'delete_my_project':
      return write.deleteMyProject(user, params);
    case 'create_farm_unit':
      return farmWrite.createFarmUnit(user, params);
    case 'create_farm_activity':
      return farmWrite.createFarmActivity(user, params);
    case 'update_farm_activity':
      return farmWrite.updateFarmActivity(user, params);
    case 'soft_delete_farm_activity':
      return farmWrite.softDeleteFarmActivity(user, params);
    case 'create_farm_supply':
      return farmWrite.createFarmSupply(user, params);
    case 'create_farm_harvest':
      return farmWrite.createFarmHarvest(user, params);
    case 'create_farm_sale':
      return farmWrite.createFarmSale(user, params);
    case 'list_my_ionometro_tables':
      return ionometro.listMyIonometroTables(user);
    case 'create_ionometro_table':
      return ionometro.createIonometroTable(user, params);
    case 'update_ionometro_table_meta':
      return ionometro.updateIonometroTableMeta(user, params);
    case 'add_ionometro_reading':
      return ionometro.addIonometroReading(user, params);
    case 'cross_manual_signals':
      return cross.crossManualSignals(params);
    case 'search_community_posts':
      return community.searchCommunityPosts(user, params);
    case 'get_recent_community_posts':
      return community.getRecentCommunityPosts(user, params);
    case 'get_community_post':
      return community.getCommunityPost(user, params);
    case 'get_community_comments':
      return community.getCommunityComments(user, params);
    case 'get_community_categories':
      return community.getCommunityCategories(user);
    default:
      return { ok: false, error: 'Tool desconocida: ' + name };
  }
}

const STARTER_PROMPTS = [
  {
    name: 'alcance_modos',
    title: 'Qué puedo hacer (sin cuenta / con sesión)',
    description:
      'Declara al inicio los dos modos: Manual+free sin login, y con sesión lectura + escritura de su cuenta.'
  },
  {
    name: 'calculo_free',
    title: 'Cálculo free sin cuenta',
    description: 'Ejemplo de uso invitado: VPD, meq o capítulo del manual sin pedir login.'
  },
  {
    name: 'mis_proyectos',
    title: 'Mis proyectos (con sesión)',
    description: 'Pide listar, abrir o crear/editar el expediente del suscriptor; dispara Conectar cuenta si no hay sesión.'
  },
  {
    name: 'mi_farm',
    title: 'Mi FieldKYA Farm (con sesión)',
    description: 'Consulta o registra lotes/labores de FieldKYA Farm del suscriptor.'
  },
  {
    name: 'crear_proyecto',
    title: 'Crear proyecto desde ChatGPT',
    description: 'Guía crear tarjeta Nuevo Nutriplant y guardar con create_my_project.'
  },

  {
    name: 'community_pro',
    title: 'Community PRO (con sesión)',
    description: 'Buscar o resumir publicaciones del muro Community PRO (solo lectura, suscriptor).'
  }
];

function promptsList() {
  return STARTER_PROMPTS.map((p) => ({
    name: p.name,
    title: p.title,
    description: p.description
  }));
}

function promptGet(name) {
  const key = String(name || '').trim();
  if (key === 'alcance_modos') {
    return {
      description: STARTER_PROMPTS[0].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Desde el primer mensaje: dime qué puedes hacer SIN cuenta (Manual técnico + herramientas free) y qué puedes leer y guardar CON mi sesión NutriPlant (proyectos, Farm, ionómetro). No digas que necesito login para cálculos free.'
          }
        }
      ]
    };
  }
  if (key === 'calculo_free') {
    return {
      description: STARTER_PROMPTS[1].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Sin iniciar sesión: interpreta VPD 2 kPa en jitomate con criterio NutriPlant y cita el capítulo.'
          }
        }
      ]
    };
  }
  if (key === 'mis_proyectos') {
    return {
      description: STARTER_PROMPTS[2].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Con mi cuenta NutriPlant: lista mis proyectos y abre el expediente del primero (labs, programa, VPD). Si no hay sesión, inicia Conectar cuenta.'
          }
        }
      ]
    };
  }
  if (key === 'mi_farm') {
    return {
      description: STARTER_PROMPTS[3].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Con mi cuenta NutriPlant: resume mi FieldKYA Farm (lotes, costos, vendido/cobrado/pendiente y utilidad estimada). Si no hay sesión, inicia Conectar cuenta. No confundas con mis proyectos de nutrición.'
          }
        }
      ]
    };
  }
  if (key === 'community_pro') {
    return {
      description: STARTER_PROMPTS[5].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Con mi sesión de suscriptor: busca en Community PRO experiencias sobre balances iónicos o nutrición en tomate/aguacate, resume con autor y fecha, y aclara que son opiniones de usuarios no validadas científicamente por NutriPlant.'
          }
        }
      ]
    };
  }
  if (key === 'crear_proyecto') {
    return {
      description: STARTER_PROMPTS[4].description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Con mi cuenta: crea un proyecto de nutrición (tarjeta) para aguacate, lote El Roble, 25 t/ha de identidad, y confirma que quedó guardado. Si no hay sesión, Conectar cuenta.'
          }
        }
      ]
    };
  }
  return null;
}

module.exports = {
  TOOLS,
  PUBLIC_INSTRUCTIONS,
  SUBSCRIBER_SCOPE,
  SUBSCRIBER_WRITE_SCOPE,
  toolsList,
  toolNeedsAuth,
  toolNeedsWrite,
  callTool,
  promptsList,
  promptGet,
  resourcesList: mcpUi.resourcesList,
  resourceRead: mcpUi.resourceRead,
  FIELD_LOCATION_MAP_URI: mcpUi.FIELD_LOCATION_MAP_URI
};
