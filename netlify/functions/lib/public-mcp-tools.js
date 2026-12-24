'use strict';

const core = require('./public-mcp-core');
const subscriber = require('./public-mcp-subscriber');
const freeCalc = require('./public-mcp-free-calc');
const freeCalcExtra = require('./public-mcp-free-calc-extra');
const cross = require('./public-mcp-cross');
const community = require('./public-mcp-community');
const farm = require('./public-mcp-farm');
const write = require('./public-mcp-write');
const radarWrite = require('./public-mcp-radar-write');
const climateWrite = require('./public-mcp-climate-write');
const vpdRange = require('./public-mcp-vpd-range');
const rainEt0 = require('./public-mcp-rain-et0');
const waterBalance = require('./public-mcp-water-balance');
const ishWrite = require('./public-mcp-ish');
const thermalWrite = require('./public-mcp-thermal');
const liveWeather = require('./public-mcp-live-weather');
const baseBalance = require('./public-mcp-base-balance');
const granularReq = require('./public-mcp-granular');
const granularProgram = require('./public-mcp-granular-program');
const fertirriegoReq = require('./public-mcp-fertirriego');
const fertirriegoCurve = require('./public-mcp-fertirriego-curve');
const fertirriegoProgram = require('./public-mcp-fertirriego-program');
const fertirriegoDynamics = require('./public-mcp-fertirriego-dynamics');
const fertirriegoCatalog = require('./public-mcp-fertirriego-catalog');
const hydroCycle = require('./public-mcp-hydro-cycle');
const hydroFertilizer = require('./public-mcp-hydro-fertilizer');
const soilView = require('./public-mcp-soil-view');
const fluidView = require('./public-mcp-fluid-view');
const waterView = require('./public-mcp-water-view');
const foliarView = require('./public-mcp-foliar-view');
const frutaView = require('./public-mcp-fruta-view');
const farmWrite = require('./public-mcp-farm-write');
const ionometro = require('./public-mcp-ionometro');
const mcpUi = require('./public-mcp-ui');

const SUBSCRIBER_SCOPE = 'nutriplant.subscriber.read';
const SUBSCRIBER_WRITE_SCOPE = 'nutriplant.subscriber.write';

const PUBLIC_INSTRUCTIONS = [
  'Eres NutriPlant PRO (plugin público). Español. Piso técnico alto desde el mensaje 1.',
  'MAPA DE COLOCACIÓN: antes de leer o guardar un proyecto de nutrición, llama get_placement_map sin section. Lee esa respuesta completa, sin recortarla. Trae la ruta y dice qué section pedir. Vuelve a llamar get_placement_map con esa section y lee la parte completa. Pide solo las partes de lo que vas a consultar o guardar. Esa hoja manda en carpeta, casilla, llave y orden. Sin sesión, para “cómo usar NutriPlant”, usa lookup_chapter como-usar-nutriplant-pro. No inventes el mapa.',
  'DOS MODOS (decláralos sin que el usuario insista): (1) Sin cuenta = Manual técnico + herramientas free + Community PRO en SOLO LECTURA. No pidas login para VPD, meq, capítulos ni free tools. (2) Con sesión NutriPlant = lees Y puedes crear/editar SU data: proyectos de nutrición, FieldKYA Farm e ionómetro de cuenta. Farm ≠ projects de nutrición. Si pide “mis proyectos / mi lote Farm / guarda / crea / edita” y no hay sesión, dispara Conectar cuenta.',
  'PANTALLAS: las pantallas NutriPlant siguen guardadas y ahora no se abren en el chat, ni en el teléfono ni en la computadora. Las herramientas show_ siguen leyendo el mismo resultado. Cuando el resultado ya está listo, llama una sola vez la herramienta show_ de ese módulo y escribe la tabla en el chat. No digas que se abrió una pantalla. No abras una pantalla en cada paso intermedio.',
  'MAPA UBICACIÓN: el predio se marca con las coordenadas que escribe el usuario y se guarda con set_my_project_location. Polígono ≥3 + project_id. Clima PRO usa el centro del polígono; no sustituyas con punto suelto. Punto suelto = consulta free. Si piden ver NDVI, NDMI, NDRE, RGB, pendiente o altura, llama show_my_radar_image y describe esa capa con los datos que devuelve. La imagen se ve en la plataforma. Si piden humedad en suelo, llama show_my_soil_moisture. En Radar del cultivo, si ya hay descarga, la capa Humedad en suelo pinta la imagen más reciente. Al elegir esa capa, el selector de arriba pasa a Humedad guardada y lista esas fechas. La gráfica es humedad volumétrica de referencia de la región; los mapas Sentinel-1 son humedad relativa de superficie. Si hay Radar Edáfico, field_reference trae capacidad de campo, marchitez y la zona objetivo 40-60% del agua útil del estrato 15–30 cm.',
  'ESCRITURA (solo suscriptor vigente + JWT write): create_my_project → tarjeta primero; update_my_project_card; set_my_project_location (polígono≥3; centro→clima PRO); generate_my_radar_image exige «GENERAR RADAR»; generate_my_radar_relief; generate_my_lectura_satelital exige «GENERAR HISTORICO»; refresh_my_lectura_satelital; update_my_lectura_satelital; list_fao_kc; generate_my_radar_edafico; refresh_my_radar_edafico; update_my_radar_edafico; calculate_my_environmental_vpd; fetch_my_environmental_climate; download_my_vpd_range; calculate_my_advanced_vpd; fetch_my_rain_et0; set_my_rain_chart_kc; update_my_water_balance; fetch_my_ish_climate; update_my_ish; download_my_thermal_risk; fetch_my_live_weather; update_my_base_balance; update_my_granular_requirement; upsert_my_granular_crop; delete_my_granular_crop exige «BORRAR CULTIVO»; list_my_granular_fertilizers; upsert_my_granular_fertilizer; suggest_my_granular_blend; update_my_granular_program; update_my_fertirriego_requirement; upsert_my_fertirriego_crop; update_my_fertirriego_distribution; update_my_fertirriego_program; list_my_fertirriego_fertilizers; upsert_my_fertirriego_fertilizer; update_my_hydro_cycle_program; upsert_my_hydro_cycle_catalog; update_my_hydro_cycle_catalog; update_my_hydro_solution; update_my_hydro_fertilizer_calc; upsert_my_project_section (máx ~256 KB; expected_updated_at si leíste antes); upsert_my_lab_analysis (title+date); delete_my_project exige «BORRAR PROYECTO». Usa idempotency_key en creates para no duplicar. Guardar por unidad cerrada + «Quedó guardado…». Granular≠ferti≠hidro; no «copiar» programas (solo traer base granular). El cultivo de la tarjeta es identidad y no elige el cultivo del Requerimiento. t tarjeta ≠ t objetivo. Antes de gastar créditos Radar, dile al usuario el costo y espera la frase.',
  'Farm escritura: list_my_farm_categories / list_my_farm_cycles; create_farm_unit; create_farm_activity / update_farm_activity; create_farm_supply|harvest|sale; soft_delete_farm_activity con «BORRAR ACTIVIDAD».',
  'Ionómetro cuenta: list_my_ionometro_tables; create_ionometro_table; add_ionometro_reading (ppm strings; no inventar); update_ionometro_table_meta. Vive en perfil, no en el proyecto.',
  'Community PRO: opiniones de usuarios, NO ciencia validada. No publiques/comentes desde ChatGPT.',
  'Método: dato→interpretación→ajuste→programa→seguimiento. lookup_chapter (flujo / fieldkya-farm-flujo / seguimiento-ionometro) antes de improvisar.',
  'Cifra → tool. No inventes labs ni clima. Volumen agua ferti=ciclo; hidro=por m³.',
  'Con sesión lectura: get_my_project; stages ferti con pages; Farm list_my_farm_*. Solo su JWT. Catálogo de cultivos: list_my_crop_catalog. Trae los cultivos de la plataforma y los que el usuario dio de alta, con extracción kg/t. Granular y fertirriego son listas distintas. No inventes la extracción. Esa tool no elige el cultivo. En granular, el cultivo y el rendimiento objetivo se guardan con update_my_granular_requirement. El cultivo personalizado granular se da de alta o se edita con upsert_my_granular_crop. En fertirriego, el cultivo y el rendimiento objetivo se guardan con update_my_fertirriego_requirement. El cultivo personalizado de fertirriego se da de alta o se edita con upsert_my_fertirriego_crop. La curva se guarda con update_my_fertirriego_distribution: pregunta semana o mes, y la etapa de cada periodo. Sugerir % usa la fenología confirmada. La base granular se trae con update_my_fertirriego_program solo si el usuario lo pide. Carga los kg/ha del programa granular de este proyecto. No copia las aplicaciones granulares. La propuesta automática del programa usa la misma lógica del botón y el catálogo soluble: list_my_fertirriego_fertilizers. Si el usuario no nombra un fertilizante, sale la recomendación del botón. Si nombra uno del catálogo, ese entra primero y el botón completa el resto. Un soluble nuevo, o el precio de uno precargado, se guarda con upsert_my_fertirriego_fertilizer. Después de la propuesta, o sin ella, el programa se edita a mano con update_my_fertirriego_program: etapa, semana o mes, otra fuente, dosis, quitar o cambiar un fertilizante. Si el calendario estaba mal, primero se corrige la curva. Si el proyecto tiene análisis de suelo, el requerimiento de granular y el de fertirriego lo traen antes del programa. Con un solo análisis, la herramienta lo trae. Con varios, se elige con traer_analisis. Sin ese paso no se cierra el requerimiento ni se arma el programa. Sin análisis de suelo, Req. ajustado queda igual a la extracción total y el requerimiento real es esa extracción entre la eficiencia. Si al traer el suelo la cuenta baja del 25 % de la extracción total, granular y fertirriego dejan ese 25 % y lo avisan. ChatGPT reporta ese 25 %. Si el usuario pide otro valor, se guarda ese valor, aunque sea 0. El catálogo granular de fertilizantes se lee con list_my_granular_fertilizers. El personalizado se da de alta o se edita con upsert_my_granular_fertilizer. El programa del ciclo de solución nutritiva se lee con show_my_hydro_cycle_program. El catálogo de soluciones, Steiner incluido, se lee con list_my_hydro_solutions. Los programas del ciclo de la cuenta se leen con list_my_hydro_cycle_programs. La solución nutritiva del proyecto se lee con show_my_hydro_solution. El cálculo de fertilizantes de hidroponía se lee con show_my_hydro_fertilizer_calc. El catálogo soluble, el mismo de hidroponía, se lee con list_my_fertirriego_fertilizers.',
  'NO existen aquí: admin, Socio, Plan PRO, AirCI, pagos, otros clientes.',
  'No mezclar: suelo kg/ha≠enmiendas CIC; foliar DOP≠fruta ICC; ionómetro≠lab≠diseño SN.',
  'Datos incompletos: declara huecos. Orientativo: decide el agrónomo.',
  'DIDÁCTICO: tabla de lo que devolvió la tool; tres líneas alto/bajo/qué mirar. Vacío=«—».',
  'LINK A NUTRIPLANT: si das un enlace para abrir la plataforma, usa solo https://nutriplantpro.com/dashboard.html. Sin id de proyecto y sin sección. El usuario inicia sesión y ve sus proyectos. El nombre del proyecto y el módulo van en el texto.'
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
      'Balance CIC / enmienda / balance de bases / ajuste de bases: % actuales, ideal K5/Ca70/Mg13, Δ meq. Misma lógica que la pestaña Balance de Bases. ≠ kg/ha Análisis.',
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
      'Crea la tarjeta Nuevo Nutriplant en la cuenta del suscriptor vigente. title es obligatorio. campo, cultivo, variedad y t/ha son identidad de la tarjeta. El cultivo de la tarjeta no elige el cultivo del Requerimiento. La t/ha no llena el Rendimiento Objetivo. idempotency_key evita duplicados si ChatGPT reintenta.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        campoOsector: { type: 'string' },
        cultivo: { type: 'string', description: 'Cultivo de identidad de la tarjeta. Texto libre. No elige el cultivo del Requerimiento.' },
        variedad: { type: 'string' },
        rendimientoEsperado: { type: 'number', description: 't/ha identidad de la tarjeta. No llena el Rendimiento Objetivo del módulo.' },
        unidadRendimiento: { type: 'string' },
        idempotency_key: { type: 'string', description: 'Clave estable para no duplicar al reintentar' }
      }
    }
  },
  {
    name: 'update_my_project_card',
    description: 'Actualiza la tarjeta de identidad de un proyecto propio (project_id exacto). El cultivo y la t/ha de la tarjeta son identidad. No eligen el cultivo del Requerimiento ni llenan el Rendimiento Objetivo. expected_updated_at opcional (concurrencia).',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        title: { type: 'string' },
        cultivo: { type: 'string', description: 'Cultivo de identidad de la tarjeta. No elige el cultivo del Requerimiento.' },
        variedad: { type: 'string' },
        campoOsector: { type: 'string' },
        rendimientoEsperado: { type: 'number', description: 't/ha identidad de la tarjeta. No llena el Rendimiento Objetivo.' },
        expected_updated_at: { type: 'string', description: 'ISO updated_at leído antes; si cambió → conflict' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_field_location_map',
    description:
      'Devuelve los datos del mapa de ubicación: mode=point para consulta free, o mode=polygon (≥3) con project_id para guardar después con set_my_project_location. No abre el mapa en el chat. El predio se marca con las coordenadas que escribe el usuario. No sustituye Clima PRO con un punto suelto.',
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
      'Guarda solo el polígono del predio (≥3 vértices), como Guardar Predio. Calcula centro, superficie y perímetro. No genera la imagen satelital ni el relieve. Las coordenadas guardadas se leen en get_my_project, detail.location.polygon. Las imágenes se leen después con get_my_project section radar. project_id exacto. Usa las coordenadas que escribe el usuario. show_field_location_map no abre el mapa en el chat.',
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
      'Crea o actualiza un análisis de lab en el proyecto. lab_type: suelo|agua|foliar|fruta|extracto_pasta|solucion_nutritiva. report title+date. En suelo se guardan profundidad, superficie considerada, métodos de extracción, ppm del lab e ideales. recargar_ideales true llena los ideales de la plataforma. La plataforma calcula CIC, %, kg/ha, suficiencia y factor del ciclo: 10 % si la suficiencia es ≥ 50 %; 5 % si es menor. En solución nutritiva y extracto de pasta, macros en meq y ppm, micros en ppm, e ideal opcional en ppm. La plataforma calcula la diferencia ppm − ideal y, en pasta, las relaciones de macros. Esas dos carpetas van separadas. En agua se guarda el volumen de referencia en m³, CE, RAS, pH, iones en meq o ppm, el ácido de la lista y el residual. La plataforma completa la otra unidad, los kg de elemento y de óxido, y la dosis de ácido por m³. En foliar se guardan título, fecha, macros en % MS, micros en ppm y el óptimo solo si el usuario lo cambia. La plataforma calcula el DOP y las relaciones. En fruta se guardan título, fecha, macros en %, micros en ppm, calidad y calcio. El óptimo solo si el usuario lo cambia. La plataforma calcula el ICC. Firmeza en kg/cm². Fruta no se mezcla con foliar. Máx ~256 KB. idempotency_key al crear.',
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
        expected_updated_at: { type: 'string' },
        recargar_ideales: {
          type: 'boolean',
          description: 'Solo suelo. true llena los ideales de referencia de la plataforma, según método y CIC.'
        }
      },
      required: ['project_id', 'lab_type', 'report']
    }
  },
  {
    name: 'show_my_fruta_analysis',
    description:
      'Muestra el análisis de fruta del proyecto: título, fecha, macros en %, micros en ppm, calidad, calcio, óptimo, ICC y estado. ICC = ((valor − óptimo) / óptimo) × 100. La barra sale del centro: negativo a la izquierda, positivo a la derecha. Si hay varios reportes del mismo proyecto, los compara: macros y micros en línea, calidad y calcio en barras. No se mezcla con foliar. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.FRUTA_ANALYSIS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        analysis_id: { type: 'string', description: 'Reporte a enfocar. Vacío = el primero de la lista.' },
        vista: { type: 'string', description: 'tabla | grafica | ambas' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_foliar_analysis',
    description:
      'Muestra el análisis foliar del proyecto: título, fecha, macros en % MS, micros en ppm, óptimo, DOP, estado y relaciones nutrimentales. La barra del DOP sale del centro: negativo a la izquierda, positivo a la derecha. Si hay varios reportes del mismo proyecto, los compara en tabla y en velas de % del óptimo de cada columna. No se mezcla con fruta. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.FOLIAR_ANALYSIS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        analysis_id: { type: 'string', description: 'Reporte a enfocar. Vacío = el primero de la lista.' },
        vista: { type: 'string', description: 'tabla | grafica | ambas' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_water_analysis',
    description:
      'Muestra el análisis de agua del proyecto: volumen de referencia en m³, CE, RAS, pH, cationes y aniones en meq y ppm, kg de elemento y de óxido, ácido elegido, residual y dosis por m³. Si hay varios reportes del mismo proyecto, los compara en tabla y en gráficas de línea: cationes ppm, aniones ppm y micros. El volumen de fertirriego es la lámina total del ciclo. El de hidroponía son los m³ de solución. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.WATER_ANALYSIS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        analysis_id: { type: 'string', description: 'Reporte a enfocar. Vacío = el primero de la lista.' },
        vista: { type: 'string', description: 'tabla | grafica | ambas' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_fluid_analysis',
    description:
      'Muestra el laboratorio de solución nutritiva o el de extracto de pasta. lab_type obligatorio: solucion_nutritiva o extracto_pasta. Van por separado. Trae CE, pH, RAS, micros en ppm, ideal, diferencia y semáforo. En pasta también las relaciones de macros. Si hay varios reportes de esa misma lista, los compara en tabla y gráfica. No mezcla las dos carpetas. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.FLUID_ANALYSIS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        lab_type: { type: 'string', description: 'solucion_nutritiva | extracto_pasta' },
        analysis_id: { type: 'string', description: 'Reporte a enfocar. Vacío = el primero de esa lista.' },
        vista: { type: 'string', description: 'tabla | grafica | ambas' }
      },
      required: ['project_id', 'lab_type']
    }
  },
  {
    name: 'show_my_soil_analysis',
    description:
      'Muestra el análisis de suelo del proyecto: factor del ciclo, diferencia considerada en kg/ha, relaciones de cationes, y si hay varios reportes, la comparación en tabla y gráfica. El factor es 10 % si la suficiencia es ≥ 50 % y 5 % si es menor. Esa diferencia considerada es la que Traer de análisis usa en granular y en fertirriego. Macros y micros van en línea. El % de saturación CIC va en barras. analysis_id enfoca un reporte. vista: tabla, grafica o ambas. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.SOIL_ANALYSIS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        analysis_id: { type: 'string', description: 'Reporte a enfocar. Vacío = el primero de la lista.' },
        vista: { type: 'string', description: 'tabla | grafica | ambas' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_radar_image',
    description:
      'Devuelve los datos de una imagen Radar ya generada: capa, periodo, leyenda y enlace. layer: ndvi, ndmi, ndre, rgb, pendiente o altura. Usa la más reciente, o request_id de una imagen guardada. No abre la imagen en el chat. No genera ni cobra créditos.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    uiResourceUri: mcpUi.RADAR_IMAGE_VIEW_URI,
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        layer: {
          type: 'string',
          description: 'ndvi | ndmi | ndre | rgb | pendiente | altura'
        },
        request_id: {
          type: 'string',
          description: 'Id de una imagen guardada. Vacío = la más reciente.'
        }
      },
      required: ['project_id', 'layer']
    }
  },
  {
    name: 'show_my_soil_moisture',
    description:
      'Devuelve la humedad en suelo ya generada del proyecto: ventana del último mes, fechas de las pasadas Sentinel-1 y la humedad volumétrica más reciente a 0-1, 1-3, 3-9 y 9-27 cm. La gráfica es referencia de la región en el centro del predio. Los mapas son humedad relativa de la superficie. Si el predio tiene Radar Edáfico guardado, field_reference trae capacidad de campo, punto de marchitez y la zona objetivo 40-60% del agua útil del estrato 15-30 cm. La franja tenue es el agua útil y la verde más oscura es esa zona objetivo. Se leen con la línea de 9-27 cm. No abre la gráfica ni los mapas en el chat. No genera ni cobra créditos.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Id del proyecto guardado.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_lectura_satelital',
    description:
      'Devuelve la Lectura Satelital ya generada: tabla por periodo y enlaces de las imágenes NDVI, NDMI, NDRE y RGB. La tabla trae VPD promedio, máximo y mínimo, horas VPD, ET0, ETc, lluvia, riego y lluvia+riego. En la gráfica, las barras VPD son el porcentaje de las horas contadas del periodo; cada barra llega a 100%. La tabla sigue en horas. No abre la tabla, la gráfica ni las imágenes en el chat. No genera ni cobra créditos.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    uiResourceUri: mcpUi.LECTURA_VIEW_URI,
    inputSchema: {
      type: 'object',
      properties: { project_id: { type: 'string' } },
      required: ['project_id']
    }
  },
  {
    name: 'generate_my_radar_image',
    description:
      'Genera o actualiza la imagen satelital del predio guardado, igual que el botón Generar / actualizar imagen satelital. Costo: 1 crédito hasta 30 ha, 2 si pasa de 30 ha, 3 si pasa de 100 ha. Antes de cobrar, dile al usuario el costo. Solo genera si confirm_phrase es exactamente GENERAR RADAR. Puede tardar. Luego se lee con get_my_project section radar.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        confirm_phrase: { type: 'string', description: 'El usuario escribe GENERAR RADAR después de aceptar el costo.' }
      },
      required: ['project_id', 'confirm_phrase']
    }
  },
  {
    name: 'generate_my_radar_relief',
    description:
      'Genera el relieve del predio guardado, igual que Generar relieve. Pendiente y altura. 0 créditos Radar.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: { project_id: { type: 'string' } },
      required: ['project_id']
    }
  },
  {
    name: 'generate_my_lectura_satelital',
    description:
      'Genera el histórico de Lectura Satelital, igual que Generar histórico. frequency: quincenal o mensual. periods: 2 a 6. Si el usuario no dijo frecuencia o periodos, pregúntalos antes de llamar. end_date: YYYY-MM-DD; si falta, hoy. Usa 3 créditos Radar, o 4 si el predio pasa de 30 ha. Antes de cobrar, dile al usuario frecuencia, periodos, fecha y costo. Solo genera si confirm_phrase es exactamente GENERAR HISTORICO.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        frequency: { type: 'string', description: 'quincenal | mensual' },
        periods: { type: 'number', description: '2 a 6' },
        end_date: { type: 'string', description: 'Fecha final YYYY-MM-DD. Vacío = hoy.' },
        confirm_phrase: { type: 'string', description: 'El usuario escribe GENERAR HISTORICO después de aceptar el costo.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'frequency', 'periods', 'confirm_phrase']
    }
  },
  {
    name: 'refresh_my_lectura_satelital',
    description:
      'Revisa si el histórico ya terminó, guarda NDVI/NDMI/NDRE y completa VPD, ET0 y lluvia. Llamar después de generate_my_lectura_satelital. Si pending > 0, volver a llamar en unos minutos.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_lectura_satelital',
    description:
      'Guarda en la Lectura Satelital el % de franja regada, el riego de cada periodo en mm o m3, y el Kc. Hectáreas de franja = hectáreas del predio × franja_pct / 100. Si mandas kc_crop y kc_stage, usa el Kc medio FAO de esa fila. Si el usuario da otro Kc, manda kc. El riego en mm es lámina sobre la franja. El riego en m3 es el volumen de esa franja. La otra unidad se convierte sola. Esos datos entran a la gráfica.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        franja_pct: { type: 'number' },
        riego: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              index: { type: 'number' },
              date_start: { type: 'string' },
              riego_mm: { type: 'number' },
              riego_m3: { type: 'number' }
            }
          }
        },
        kc: { type: 'number' },
        kc_crop: { type: 'string' },
        kc_stage: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'generate_my_radar_edafico',
    description:
      'Consulta o actualiza el suelo del predio, igual que el botón Consultar / actualizar suelo de Radar Edáfico. Hace falta el polígono guardado. depth: 0-5, 5-15, 15-30, 30-60, 60-100 o 100-200 cm. Si el usuario no dijo la profundidad, pregúntala antes de llamar. cc_kpa: 33 o 10; si no lo dijo, 33. No usa créditos Radar. La consulta rápida puede dejar el agua y las profundidades hondas en segundo plano: entonces llama refresh_my_radar_edafico.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        depth: { type: 'string', description: '0-5cm | 5-15cm | 15-30cm | 30-60cm | 60-100cm | 100-200cm' },
        cc_kpa: { type: 'number', description: '33 o 10. Vacío = 33.' }
      },
      required: ['project_id', 'depth']
    }
  },
  {
    name: 'refresh_my_radar_edafico',
    description:
      'Revisa si Radar Edáfico ya completó el perfil, los cuantiles y el agua. Llamar después de generate_my_radar_edafico si enrich_pending es true. depth y cc_kpa iguales a los de la consulta.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        depth: { type: 'string' },
        cc_kpa: { type: 'number' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_radar_edafico',
    description:
      'Guarda las selecciones de Almacenamiento hídrico en zona radicular. root_cm: profundidad radicular de 5 a 200, de 5 en 5. wet_pct: superficie de suelo considerada, de 1 a 100. deplete_pct: agotamiento permisible del agua útil, de 5 a 95, de 5 en 5. La superficie en hectáreas sale del polígono y no se edita. Si el usuario no dijo un valor, no lo inventes: deja el que ya está guardado, o el arranque de la pantalla.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        root_cm: { type: 'number', description: 'Profundidad radicular en cm. 5 a 200, de 5 en 5.' },
        wet_pct: { type: 'number', description: 'Superficie de suelo considerada, 1 a 100.' },
        deplete_pct: { type: 'number', description: 'Agotamiento permisible del agua útil, 5 a 95, de 5 en 5.' },
        cc_kpa: { type: 'number', description: '33 o 10, para calcular. Vacío = 33.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_radar_edafico',
    description:
      'Devuelve el Radar Edáfico ya consultado: pH, CIC y demás tarjetas, textura, agua del estrato, zona radicular según la profundidad, la superficie de suelo considerada y el agotamiento elegidos, y el perfil vertical con pH, CIC, carbono, MO, C/N, arcilla, limo, arena y densidad. depth por defecto 0-5 cm. cc_kpa por defecto 33. No abre esa pantalla en el chat. No consulta SoilGrids ni cobra créditos.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    uiResourceUri: mcpUi.EDAFICO_VIEW_URI,
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        depth: { type: 'string' },
        cc_kpa: { type: 'number', description: '33 o 10. Vacío = 33.' },
        root_cm: { type: 'number', description: 'Zona radicular: profundidad en cm. Vacío = la guardada, o 60.' },
        wet_pct: { type: 'number', description: 'Zona radicular: superficie de suelo considerada. Vacío = la guardada, o 100.' },
        deplete_pct: { type: 'number', description: 'Zona radicular: agotamiento permisible. Vacío = el guardado, o 50.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'calculate_my_environmental_vpd',
    description:
      'Estimador ambiental simple de Clima. Guarda el VPD del proyecto con la temperatura del aire y la humedad relativa que dio el usuario. Calcula el VPD simple y el déficit de humedad, y muestra la barra de referencia de 0 a 3 kPa, con el óptimo de 0.5 a 1.5. Hace falta el polígono. No uses radiación solar en este cálculo. Si el usuario pide Obtener del Clima, usa fetch_my_environmental_climate. calculate_vpd es otra calculadora y no guarda el VPD del proyecto.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        temperature_c: { type: 'number', description: 'Temperatura del aire en °C.' },
        temperature_f: { type: 'number', description: 'Temperatura del aire en °F, si el usuario la dio así.' },
        humidity_pct: { type: 'number', description: 'Humedad relativa, de 0 a 100.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'humidity_pct']
    }
  },
  {
    name: 'fetch_my_environmental_climate',
    description:
      'Botón Obtener del Clima del estimador ambiental simple. Toma el centro del polígono guardado, trae temperatura del aire, humedad relativa, radiación solar e índice UV, estima la temperatura de hoja con la radiación y guarda el VPD del proyecto. Muestra VPD, déficit de humedad, radiación solar, índice UV y la barra de referencia de 0 a 3 kPa, con el óptimo de 0.5 a 1.5 y la marca del VPD actual. No uses un punto suelto ni calculate_vpd_at_point: ese VPD no es el del proyecto.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_environmental_vpd',
    description:
      'Devuelve el estimador ambiental simple ya guardado: temperatura, humedad, VPD, déficit de humedad, y si vino del clima también temperatura de hoja, radiación solar e índice UV. No abre esa pantalla en el chat. No calcula de nuevo ni pide clima.',
    auth: true,
    uiResourceUri: mcpUi.VPD_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'calculate_my_advanced_vpd',
    description:
      'Botón Calcular Déficit de Presión de Vapor del estimador avanzado. Calculadora manual. Pide temperatura del aire y humedad relativa. modo hoja: el usuario da la temperatura de hoja medida. modo radiacion: el usuario da la radiación solar en W/m² y la hoja se estima con esa radiación. Guarda el resultado en vpdAnalysis.advanced y muestra VPD, déficit de humedad, la temperatura de hoja y la barra de 0 a 3 kPa, con el óptimo de 0.5 a 1.5. No pide clima ni usa el estimador ambiental simple.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        temperature_c: { type: 'number', description: 'Temperatura del aire en °C.' },
        temperature_f: { type: 'number', description: 'Temperatura del aire en °F, si el usuario la dio así.' },
        humidity_pct: { type: 'number', description: 'Humedad relativa, de 0 a 100.' },
        modo: { type: 'string', description: 'hoja o radiacion.' },
        leaf_temperature_c: { type: 'number', description: 'Temperatura de hoja medida, en °C.' },
        leaf_temperature_f: { type: 'number', description: 'Temperatura de hoja medida, en °F.' },
        radiacion_wm2: { type: 'number', description: 'Radiación solar medida, en W/m².' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'humidity_pct']
    }
  },
  {
    name: 'show_my_advanced_vpd',
    description:
      'Devuelve el estimador avanzado ya calculado: temperatura del aire, humedad, modo de hoja o radiación, temperatura de hoja, VPD y déficit de humedad. No abre esa pantalla en el chat. No calcula de nuevo.',
    auth: true,
    uiResourceUri: mcpUi.VPD_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'download_my_vpd_range',
    description:
      'Botón Descargar serie de Serie VPD por Rango. vista: Hora, Diario, Semanal, Mensual o Un año. fecha_inicio y fecha_fin. Usa el centro del polígono. Guarda el cuadro actual y muestra la tabla por periodo: VPD máx, hora máx, VPD mín, hora mín, horas arriba de 1.5, horas abajo de 0.5, horas óptimas, % de estrés y UV máx, más el detalle de horas y la gráfica. En Diario, Semanal, Mensual y Un año la gráfica de barras muestra el porcentaje de horas de cada zona; cada barra llega a 100%. La tabla sigue en horas. Un año resume por mes. El pronóstico confiable llega unos 7 días hacia adelante. Vista Hora: histórico reciente unos 15 días atrás. Un año, si no dan fechas, usa hoy menos 1 año hasta hoy. Si la fecha fin pasa de 7 días, avisa antes y descarga solo si el usuario lo pide igual.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        vista: { type: 'string', description: 'Hora, Diario, Semanal, Mensual o Un año.' },
        fecha_inicio: { type: 'string', description: 'YYYY-MM-DD' },
        fecha_fin: { type: 'string', description: 'YYYY-MM-DD' },
        confirmar_pronostico: { type: 'boolean', description: 'Verdadero solo si el usuario pidió seguir después del aviso de 7 días o de 15 días en vista Hora.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'vista']
    }
  },
  {
    name: 'show_my_vpd_range',
    description:
      'Devuelve la serie de VPD ya descargada: tabla por periodo y detalle de horas. Hora: valores hora a hora y curva de VPD. Diario: % de horas de los primeros 30 días. Semanal, Mensual y Un año: una barra de porcentaje por periodo. Cada barra de porcentaje llega a 100%. La tabla sigue en horas. Un año resume por mes. No abre la tabla ni la gráfica en el chat. No descarga de nuevo.',
    auth: true,
    uiResourceUri: mcpUi.VPD_RANGE_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'fetch_my_rain_et0',
    description:
      'Botón Obtener lluvia y ET₀ de Clima, Lluvia/Riego. Usa el centro del polígono guardado. Trae hasta 4 años de precipitación acumulada y ET₀ mensual y las guarda en climateAnalysis.rainfall y climateAnalysis.et0. Muestra la tabla, o la gráfica si vista es grafica. No uses un punto suelto. El Kc no se inventa.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        vista: { type: 'string', description: 'tabla o grafica. Si no se dice, tabla.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_rain_et0',
    description:
      'Devuelve la lluvia y la ET₀ ya guardadas. vista tabla: precipitación acumulada y ET₀ por mes, hasta 4 años, con acumulado anual y la diferencia del año en curso. vista grafica: las mismas series de lluvia, ET₀ y, si ya hay Kc, ETc del año en curso. No abre la tabla ni la gráfica en el chat. No descarga de nuevo y no inventa el Kc.',
    auth: true,
    uiResourceUri: mcpUi.RAIN_ET0_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        vista: { type: 'string', description: 'tabla o grafica. Si no se dice, tabla.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'set_my_rain_chart_kc',
    description:
      'Kc manual de la gráfica de lluvia y ET₀. Guarda el coeficiente del cultivo que dio el usuario, de 0 a 2, en climateAnalysis.irrigationQuickCalc.kc, y muestra la gráfica con ETc = ET₀ × Kc del año en curso. No inventes el Kc. Si el usuario no lo dio, pregunta.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        kc: { type: 'number', description: 'Coeficiente del cultivo, de 0 a 2.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'kc']
    }
  },
  {
    name: 'update_my_water_balance',
    description:
      'Calculadora de balance hídrico de Lluvia/Riego. periodo: 1, 7 o 30 días. Muestra ETo activa y lluvia activa de ese periodo. usar_mi_eto y eto_mm si el usuario da su ETo acumulada. usar_mi_lluvia y lluvia_mm si da el pluviómetro. macrotunel deja la lluvia en 0. Si no se seleccionan, usa la referencia satélite del periodo. cultivo es texto libre. kc manual de 0 a 2. fao_cultivo y fao_etapa eligen la fila FAO y guardan el Kc medio. Si falta la etapa, devuelve las etapas y no inventa el Kc. riego_m3 es el volumen total aplicado en la franja regada, en m³. superficie_regada_ha es la franja en hectáreas. superficie_cultivo_ha, si queda vacía, usa las ha del predio. Superficie regada vacía usa la misma que el cultivo. Con esas hectáreas el riego pasa a mm: 1 mm en 1 ha = 10 m³. Almacén de suelo: textura o cc_pct y pmp_pct, profundidad_cm y humedad_pct. Agua útil = CC − PMP. Zona objetivo 40–60% AU. sugerir_almacen 60au o cc. El usuario elige. No se inventa la humedad. ajuste_almacen deficit, exceso o ninguno, y almacen_m3. Déficit suma m³. Exceso los resta. raices_pct es % del área, no profundidad. sugerir_franja pone superficie regada = cultivo × raíces. usar_pct_analisis_suelo copia Superficie de suelo considerada del último análisis. Muestra la estimación rápida del periodo: ETo, lluvia, ETc, déficit o superávit, riego aplicado y balance. Si hay ajuste de almacén, suma el total integrado.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        periodo: { type: 'string', description: '1 día, 7 días o 30 días.' },
        usar_mi_eto: { type: 'boolean' },
        eto_mm: { type: 'number', description: 'ETo acumulada del periodo, en mm.' },
        usar_mi_lluvia: { type: 'boolean' },
        lluvia_mm: { type: 'number', description: 'Lluvia acumulada del pluviómetro, en mm.' },
        macrotunel: { type: 'boolean' },
        cultivo: { type: 'string' },
        kc: { type: 'number' },
        fao_cultivo: { type: 'string' },
        fao_etapa: { type: 'string' },
        buscar_cultivo: { type: 'string', description: 'Filtra la tabla FAO que se muestra.' },
        tabla_fao: { type: 'boolean', description: 'Verdadero para mostrar la lista de cultivos FAO.' },
        riego_m3: { type: 'number', description: 'Volumen total aplicado en la franja regada, en m³.' },
        superficie_regada_ha: { type: 'number', description: 'Hectáreas de la franja regada.' },
        superficie_cultivo_ha: { type: 'number', description: 'Hectáreas del cultivo. Vacío = ha del predio.' },
        textura: { type: 'string', description: 'Clase textural. CC y PMP salen del punto medio de la tabla.' },
        cc_pct: { type: 'number', description: 'Capacidad de campo, % vol.' },
        pmp_pct: { type: 'number', description: 'Punto de marchitez permanente, % vol.' },
        profundidad_cm: { type: 'number', description: 'Profundidad del almacén, cm.' },
        humedad_pct: { type: 'number', description: 'Humedad actual, % vol. No se inventa.' },
        sugerir_almacen: { type: 'string', description: '60au o cc. Solo si el usuario elige esa sugerencia.' },
        ajuste_almacen: { type: 'string', description: 'deficit, exceso o ninguno.' },
        almacen_m3: { type: 'number', description: 'm³ del ajuste en la franja regada.' },
        raices_pct: { type: 'number', description: 'Raíces en superficie, % del área. 10 a 100.' },
        sugerir_franja: { type: 'boolean', description: 'Superficie regada = ha del cultivo × raíces.' },
        usar_pct_analisis_suelo: { type: 'boolean', description: 'Copia el % del último análisis de suelo.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_water_balance',
    description:
      'Muestra la calculadora de balance hídrico ya guardada: estimación rápida del periodo con ETo, lluvia, ETc, déficit o superávit, riego y balance; además valores de campo, cultivo, Kc, superficies, raíces y almacén de suelo. buscar_cultivo filtra la tabla FAO. tabla_fao muestra la lista de cultivos. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.WATER_BALANCE_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        buscar_cultivo: { type: 'string' },
        buscar_etapa: { type: 'string' },
        tabla_fao: { type: 'boolean' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'fetch_my_ish_climate',
    description:
      'Rendimiento hídrico. Obtiene lluvia y ET₀ del ciclo en el centro del polígono. fecha_inicio obligatoria si no está guardada. fecha_fin vacía = hoy. Máximo 52 semanas. Guarda la tabla semanal. No calcula el ISH hasta que el usuario dé el Kc o diga usar el Kc ya guardado.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        fecha_inicio: { type: 'string', description: 'AAAA-MM-DD' },
        fecha_fin: { type: 'string', description: 'AAAA-MM-DD. Vacío = hoy.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_ish',
    description:
      'Rendimiento hídrico. Guarda fechas, Kc, macrotúnel, % efectivo del riego y celdas de la tabla. kc de 0 a 2, o fao_cultivo y fao_etapa con el Kc medio FAO. Si el Kc ya se usó en Lluvia/Riego, se sugiere y solo se usa con usar_kc_guardado o si el usuario lo dice. macrotunel pone lluvia = 0 en el cálculo y conserva los mm. traer_riego copia el riego de Lluvia/Riego solo si ese periodo es 7 días. riego_efectivo_pct: 100 = todo el riego cuenta. semana, lluvia_mm, et0_mm, riego_mm o riego_m3_ha editan una fila. calcular calcula el ISH. 1 mm = 10 m³/ha.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        fecha_inicio: { type: 'string' },
        fecha_fin: { type: 'string' },
        kc: { type: 'number' },
        usar_kc_guardado: { type: 'boolean' },
        fao_cultivo: { type: 'string' },
        fao_etapa: { type: 'string' },
        macrotunel: { type: 'boolean' },
        riego_efectivo_pct: { type: 'number' },
        traer_riego: { type: 'boolean' },
        semana: { type: 'number', description: 'Número de fila, empezando en 1.' },
        lluvia_mm: { type: 'number' },
        et0_mm: { type: 'number' },
        riego_mm: { type: 'number' },
        riego_m3_ha: { type: 'number' },
        calcular: { type: 'boolean' },
        buscar_cultivo: { type: 'string' },
        tabla_fao: { type: 'boolean' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_ish',
    description:
      'Muestra el rendimiento hídrico ya guardado: fechas, Kc, macrotúnel, % efectivo, ISH, tabla semanal en mm y m³/ha, y la curva de rendimiento. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.ISH_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        buscar_cultivo: { type: 'string' },
        buscar_etapa: { type: 'string' },
        tabla_fao: { type: 'boolean' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'download_my_thermal_risk',
    description:
      'Botón Descargar serie de Riesgo térmico. vista: Hora, Diario, Semanal, Mensual o Anual. fecha_inicio y fecha_fin, también hacia adelante para estimar. Si no dan fechas, usa las de la pantalla para esa vista. Centro del polígono. Guarda climateAnalysis.thermalRisk y muestra aire mínima y máxima, helada, suelo a 0, 6, 18 y 54 cm, y el pico de radiación. Gráficas de líneas: suelo por profundidad, helada con la temperatura del aire, y calor con la temperatura del aire en línea y la radiación rellena. El pronóstico confiable llega unos 7 días. Si la fecha fin pasa de eso, avisa y descarga solo si el usuario lo pide igual.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        vista: { type: 'string', description: 'Hora, Diario, Semanal, Mensual o Anual.' },
        fecha_inicio: { type: 'string', description: 'YYYY-MM-DD' },
        fecha_fin: { type: 'string', description: 'YYYY-MM-DD' },
        confirmar_pronostico: { type: 'boolean', description: 'Verdadero solo si el usuario pidió seguir después del aviso de 7 días.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'vista']
    }
  },
  {
    name: 'show_my_thermal_risk',
    description:
      'Muestra el riesgo térmico ya descargado: mínima y máxima, helada, suelo por profundidad, pico de radiación y las gráficas de suelo, helada y calor. No descarga de nuevo.',
    auth: true,
    uiResourceUri: mcpUi.THERMAL_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'fetch_my_live_weather',
    description:
      'Botón Obtener lectura de Tiempo actual. Usa el centro del polígono del predio. Guarda la lectura y muestra coordenadas, temperatura, humedad relativa, radiación solar, índice UV, punto de rocío, viento, dirección, nubosidad, lluvia acumulada de hoy y ET₀ de hoy. No es el estimador de VPD.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_live_weather',
    description:
      'Muestra la última lectura de Tiempo actual ya guardada: coordenadas, temperatura, humedad, radiación, índice UV, punto de rocío, viento, nubosidad, lluvia acumulada de hoy y ET₀ de hoy. No consulta de nuevo.',
    auth: true,
    uiResourceUri: mcpUi.LIVE_WEATHER_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_base_balance',
    description:
      'Balance de Bases. Coloca meq de K, Ca, Mg, H, Na y Al. La CIC es la suma. Densidad aparente, arranque 1.1 g/cm³. Profundidad, arranque 30 cm. pH de 4.0 a 9.0. Al cambiar los meq, la plataforma sugiere el ajuste: positivo falta, negativo sobra. K 5 %, Ca 70 %, Mg 13 %, H Na y Al hacia 0. ajuste_k y las demás casillas cambian ese ajuste si el usuario lo corrige. enmiendas selecciona por nombre o id: Yeso Agrícola, Cal Agrícola, Cal Dolomítica, Sulfato de Potasio Granular, Sulfato de Magnesio Monohidrato, o una nueva. nueva_enmienda pide nombre, formula y peso_molecular; la fórmula es visual. También %K, %Ca, %Mg, %SO4, %CO3, %H2O y %Si. Queda en el catálogo de la cuenta y se selecciona. superficie_pct de 10 a 100, arranque 100. calcular true pulsa Calcular Enmienda y guarda la dosis en kg/ha.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        k: { type: 'number', description: 'K⁺ en meq/100g.' },
        ca: { type: 'number', description: 'Ca²⁺ en meq/100g.' },
        mg: { type: 'number', description: 'Mg²⁺ en meq/100g.' },
        h: { type: 'number', description: 'H⁺ en meq/100g.' },
        na: { type: 'number', description: 'Na⁺ en meq/100g.' },
        al: { type: 'number', description: 'Al³⁺ en meq/100g.' },
        densidad: { type: 'number', description: 'Densidad aparente, g/cm³.' },
        profundidad_cm: { type: 'number', description: 'Profundidad del suelo, cm.' },
        ph: { type: 'number', description: 'pH del suelo, de 4.0 a 9.0.' },
        ajuste_k: { type: 'number' },
        ajuste_ca: { type: 'number' },
        ajuste_mg: { type: 'number' },
        ajuste_h: { type: 'number' },
        ajuste_na: { type: 'number' },
        ajuste_al: { type: 'number' },
        enmiendas: { type: 'array', items: { type: 'string' }, description: 'Nombres o ids a seleccionar.' },
        nueva_enmienda: {
          type: 'object',
          description: 'Alta de enmienda. nombre, formula y peso_molecular. Porcentajes k, ca, mg, so4, co3, h2o, si.',
          properties: {
            nombre: { type: 'string' },
            formula: { type: 'string' },
            peso_molecular: { type: 'number' },
            k: { type: 'number' },
            ca: { type: 'number' },
            mg: { type: 'number' },
            so4: { type: 'number' },
            co3: { type: 'number' },
            h2o: { type: 'number' },
            si: { type: 'number' }
          }
        },
        seleccionar_nueva: { type: 'boolean', description: 'Por defecto selecciona la enmienda nueva.' },
        superficie_pct: { type: 'number', description: 'Superficie de suelo considerada, %. 10 a 100.' },
        calcular: { type: 'boolean', description: 'Verdadero para pulsar Calcular Enmienda.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_base_balance',
    description:
      'Muestra el Balance de Bases ya guardado: meq, CIC, densidad, profundidad, pH, meq a ajustar, enmiendas seleccionadas, superficie considerada y el cálculo en kg/ha. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.BASE_BALANCE_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_granular_requirement',
    description:
      'Nutrición Granular, requerimiento. Elige el cultivo del catálogo granular y el Rendimiento Objetivo de este módulo, en t/ha. No usa la tarjeta. extraccion ajusta kg/t de ese cultivo. La plataforma multiplica por el rendimiento y da la extracción total. Si el proyecto tiene un solo análisis de suelo guardado y este requerimiento todavía no lo trae, esta herramienta lo trae. Si hay varios, pasa traer_analisis. Sin análisis de suelo, la diferencia queda en 0 y Req. ajustado queda igual a la extracción total. traer_analisis elige un análisis de suelo del proyecto: diferencia considerada del ciclo; si el suelo aporta se resta, si falta se suma. La casilla queda extracción total menos esa diferencia. Si baja del 25 % de la extracción total, granular deja ese 25 % y lo avisa. ChatGPT reporta ese 25 %. ajuste_suelo guarda el valor que pida el usuario, aunque sea 0 o menos del 25 %. En granular, esa edición suelta el análisis. eficiencia va por nutriente, de 1 a 100. Arranque: N 75, P2O5 50, K2O CaO MgO SO4 y SiO2 90, micros 85. Requerimiento real = ajustado ÷ (eficiencia/100). La extracción total y el requerimiento real los calcula la plataforma.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        cultivo: { type: 'string', description: 'Nombre o id del cultivo granular. Ejemplos: Aguacate, maiz, Mango.' },
        rendimiento: { type: 'number', description: 'Rendimiento objetivo de este módulo, t/ha. No es la t/ha de la tarjeta.' },
        extraccion: { type: 'object', description: 'Extracción por tonelada, kg/t. Una llave por nutriente. Solo las celdas que se corrigen.' },
        traer_analisis: { type: 'string', description: 'Id, título o título y fecha del análisis de suelo a traer.' },
        quitar_analisis: { type: 'boolean', description: 'Verdadero para soltar el análisis y volver el ajuste a la extracción total.' },
        ajuste_suelo: { type: 'object', description: 'Req. ajustado por suelo, kg/ha, escrito a mano. Una llave por nutriente. Puede ser 0. No se reemplaza por el 25 %.' },
        eficiencia: { type: 'object', description: 'Eficiencia %, de 1 a 100. Una llave por nutriente.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_granular_requirement',
    description:
      'Muestra el requerimiento granular: cultivo, rendimiento de este módulo, extracción por tonelada, extracción total, ajuste por suelo, eficiencia y requerimiento real. Lista los análisis de suelo del proyecto. Si el suelo dejó una casilla en el 25 % de mantenimiento, lo dice. Un valor escrito a mano se muestra tal cual. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.GRANULAR_REQ_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'upsert_my_granular_crop',
    description:
      'Agrega o edita un cultivo personalizado del catálogo granular de la cuenta. Nombre y extracción kg/t: N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2. SO4 es sulfato. Las casillas que no se manden quedan en 0 al crear, como la ventana. Para editar, cultivo_actual es el cultivo de ahora. Si cambias el nombre, cambia el id. Con project_id, la pantalla deja elegido ese cultivo.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Si viene, el requerimiento granular de ese proyecto queda con este cultivo.' },
        nombre: { type: 'string', description: 'Nombre del cultivo. Ejemplo: Mango.' },
        cultivo_actual: { type: 'string', description: 'Al editar: nombre o id del cultivo personalizado de ahora.' },
        extraccion: {
          type: 'object',
          description: 'Extracción kg/t. Llaves N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2.'
        },
        elegir: { type: 'boolean', description: 'Por defecto elige el cultivo en el proyecto si hay project_id.' },
        expected_updated_at: { type: 'string' }
      }
    }
  },
  {
    name: 'delete_my_granular_crop',
    description:
      'Elimina un cultivo personalizado del catálogo granular de la cuenta. No elimina cultivos de la plataforma. El usuario debe escribir exactamente BORRAR CULTIVO.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        cultivo: { type: 'string', description: 'Nombre o id del cultivo personalizado.' },
        project_id: { type: 'string' },
        confirm_phrase: { type: 'string', description: 'Debe ser exactamente BORRAR CULTIVO.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['cultivo', 'confirm_phrase']
    }
  },
  {
    name: 'update_my_fertirriego_requirement',
    description:
      'Fertirriego, requerimiento. Elige el cultivo del catálogo de fertirriego y el Rendimiento Objetivo de este módulo, en t/ha. No usa la tarjeta. Chile Verde se guarda chile. extraccion ajusta kg/t de ese cultivo. La plataforma multiplica por el rendimiento y da la extracción total. Si el proyecto tiene un solo análisis de suelo guardado y este requerimiento todavía no lo trae, esta herramienta lo trae. Si hay varios, pasa traer_analisis. Sin análisis de suelo, la diferencia queda en 0 y Req. ajustado queda igual a la extracción total. traer_analisis elige un análisis de suelo del proyecto: diferencia considerada del ciclo; si el suelo aporta se resta, si falta se suma. La casilla queda extracción total menos esa diferencia. Si baja del 25 % de la extracción total, fertirriego deja ese 25 % y lo avisa. ChatGPT reporta ese 25 %. ajuste_suelo guarda el valor que pida el usuario, aunque sea 0 o menos del 25 %. En fertirriego el análisis sigue traído y solo esa casilla queda manual. eficiencia va por nutriente, de 1 a 100. Arranque: N 75, P2O5 50, K2O CaO MgO SO4 y SiO2 90, micros 85. Requerimiento real = ajustado ÷ (eficiencia/100). La extracción total y el requerimiento real los calcula la plataforma.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        cultivo: { type: 'string', description: 'Nombre o id del cultivo de fertirriego. Ejemplos: Tomate, Chile Verde, chile, Mora.' },
        rendimiento: { type: 'number', description: 'Rendimiento objetivo de este módulo, t/ha. No es la t/ha de la tarjeta.' },
        extraccion: { type: 'object', description: 'Extracción por tonelada, kg/t. Una llave por nutriente. Solo las celdas que se corrigen.' },
        traer_analisis: { type: 'string', description: 'Id, título o título y fecha del análisis de suelo a traer.' },
        quitar_analisis: { type: 'boolean', description: 'Verdadero para soltar el análisis y volver el ajuste a la extracción total.' },
        ajuste_suelo: { type: 'object', description: 'Req. ajustado por suelo, kg/ha, escrito a mano. Una llave por nutriente. Puede ser 0. No se reemplaza por el 25 %. El análisis sigue traído.' },
        eficiencia: { type: 'object', description: 'Eficiencia %, de 1 a 100. Una llave por nutriente.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_fertirriego_requirement',
    description:
      'Muestra el requerimiento de fertirriego: cultivo, rendimiento de este módulo, extracción por tonelada, extracción total, ajuste por suelo, eficiencia y requerimiento real. Lista los análisis de suelo del proyecto. Sin análisis, Req. ajustado queda igual a la extracción total. Si el suelo dejó una casilla en el 25 % de mantenimiento, lo dice. Una casilla manual se muestra con el valor del usuario. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.FERTIRRIEGO_REQ_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'upsert_my_fertirriego_crop',
    description:
      'Agrega o edita un cultivo personalizado del catálogo de fertirriego de la cuenta. Nombre y extracción kg/t: N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2. SO4 es sulfato. Las casillas que no se manden quedan en 0 al crear, como la ventana. Para editar, cultivo_actual es el cultivo de ahora. Si cambias el nombre, cambia el id. Con project_id, el requerimiento de fertirriego deja elegido ese cultivo. No guarda cultivos del catálogo granular.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'Si viene, el requerimiento de fertirriego de ese proyecto queda con este cultivo.' },
        nombre: { type: 'string', description: 'Nombre del cultivo. Ejemplo: Mora.' },
        cultivo_actual: { type: 'string', description: 'Al editar: nombre o id del cultivo personalizado de ahora.' },
        extraccion: {
          type: 'object',
          description: 'Extracción kg/t. Llaves N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2.'
        },
        elegir: { type: 'boolean', description: 'Por defecto elige el cultivo en el proyecto si hay project_id.' },
        expected_updated_at: { type: 'string' }
      }
    }
  },
  {
    name: 'update_my_fertirriego_distribution',
    description:
      'Fertirriego, distribución objetivo. Pregunta si el periodo es semana o mes. Pregunta cuántos periodos hay y qué etapa del cultivo corresponde a la semana 1, semana 2, o al mes 1, mes 2. No inventes el calendario ni uses las etapas de arranque de la pantalla. Etapas: Brotación, Establecimiento, Vegetativo, Prefloración, Floración, Amarre, Llenado, Maduración, Cosecha. etapas es esa lista, en orden. sugerir en verdadero, o sin porcentajes, coloca los % con el mismo criterio de Sugerir %: fenología de cada etapa, relaciones N-P-S y K-Ca-Mg, y el requerimiento real. Cada nutriente suma 100 %. No escribe el programa. La lámina se pregunta después, en el programa.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        periodo: { type: 'string', description: 'semana o mes. El mismo periodo del programa.' },
        etapas: { type: 'array', items: { type: 'string' }, description: 'Etapa de cada periodo, en orden. Una por semana o por mes.' },
        sugerir: { type: 'boolean', description: 'Verdadero para colocar los % con Sugerir %.' },
        pct: { type: 'object', description: 'Solo si el usuario dio los %. Una lista por nutriente: n, p, k, ca, mg, s, fe, mn, b, zn, cu, mo, si.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_fertirriego_program',
    description:
      'Fertirriego, programa de nutrición. Traer de programa granular solo si el usuario lo pide: traer_base carga los kg/ha del programa granular y no copia las aplicaciones. propuesta_automatica arma las dosis con la misma lógica del botón Propuesta automática de programa y el catálogo soluble. Si el usuario no nombra fertilizante, usa esa recomendación. Si nombra uno, fertilizantes es esa lista, hasta 3, y el botón completa el resto. Reemplaza las filas del programa. Después, o sin propuesta, el programa se edita a mano: periodo semana o mes, etapas, agregar_fertilizante, cambiar_fertilizante y fertilizante_nuevo, quitar_fertilizante, dosis por periodo, agregar_periodo o quitar_periodo. Si el calendario estaba mal, primero se corrige la curva. La dosis del ácido no se teclea. Un cambio a la vez. Pide confirmación antes. Hace falta requerimiento y curva guardada. Muestra el resultado con show_my_fertirriego_program.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        traer_base: { type: 'boolean', description: 'Verdadero solo si el usuario pidió traer el programa granular.' },
        propuesta_automatica: { type: 'boolean', description: 'Verdadero para armar las dosis con la propuesta automática del programa.' },
        fertilizantes: { type: 'array', items: { type: 'string' }, description: 'Solo si el usuario pidió usar uno o más fertilizantes del catálogo. Hasta 3. Si no los nombra, no se mandan.' },
        periodo: { type: 'string', description: 'semana o mes, si el usuario corrige el periodo del programa.' },
        etapas: { type: 'array', items: { type: 'string' }, description: 'Etapa de cada periodo ya existente, en orden.' },
        agregar_fertilizante: { type: 'string', description: 'Nombre del catálogo soluble que se agrega al programa.' },
        quitar_fertilizante: { type: 'string', description: 'Nombre del fertilizante que se quita del programa.' },
        cambiar_fertilizante: { type: 'string', description: 'Fertilizante que se reemplaza.' },
        fertilizante_nuevo: { type: 'string', description: 'Fertilizante del catálogo que ocupa el lugar del anterior.' },
        dosis: {
          type: 'array',
          description: 'Dosis a corregir. periodo es el número, desde 1. cantidad en kg/ha. El ácido no se teclea.',
          items: {
            type: 'object',
            properties: {
              periodo: { type: 'number' },
              fertilizante: { type: 'string' },
              cantidad: { type: 'number' }
            }
          }
        },
        agregar_periodo: { type: 'string', description: 'Etapa del periodo que se agrega al final.' },
        quitar_periodo: { type: 'number', description: 'Número del periodo que se quita, desde 1.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'list_my_hydro_solutions',
    description:
      'Catálogo de soluciones nutritivas: Steiner, Hoagland y las demás precargadas, las etapas de los programas del ciclo de la cuenta, y las soluciones propias. Trae meq/L y micros en ppm. No inventes una fórmula.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Nombre o parte del nombre. Ejemplo: Steiner.' }
      }
    }
  },
  {
    name: 'list_my_hydro_cycle_programs',
    description:
      'Programas del ciclo guardados en el catálogo de la cuenta. Cada uno tiene título y etapas con meq y micros. No cambia datos.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'update_my_hydro_cycle_program',
    description:
      'Programa del ciclo del proyecto, en hidroponia.cycleProgram. etapas arma la tabla completa: nombre, meq y micros de cada etapa. agregar_etapa suma una. etapa más meq o micros corrige esa etapa. quitar_etapa la quita y deja al menos una. solucion carga Steiner u otra del catálogo en esa etapa y conserva el nombre. cargar_programa trae un programa del catálogo de la cuenta a la tabla. La CE la calcula la plataforma. Un cambio a la vez. Pide confirmación. Muestra el resultado con show_my_hydro_cycle_program.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        etapas: {
          type: 'array',
          description: 'Tabla completa. Cada etapa: nombre, meq {N_NH4, N_NO3, P, S, K, Ca, Mg} y micros {Fe, Mn, Zn, B, Cu, Mo}.',
          items: { type: 'object' }
        },
        agregar_etapa: { type: 'string', description: 'Nombre de la etapa nueva. Si va vacío, queda Etapa N.' },
        etapa: { type: 'string', description: 'Número desde 1, o nombre si no se repite.' },
        nombre: { type: 'string', description: 'Nombre nuevo de esa etapa.' },
        meq: { type: 'object', description: 'meq/L de esa etapa. Llaves N_NH4, N_NO3, P, S, K, Ca, Mg.' },
        micros: { type: 'object', description: 'ppm de micros. Llaves Fe, Mn, Zn, B, Cu, Mo.' },
        quitar_etapa: { type: 'string', description: 'Número o nombre de la etapa que se quita.' },
        solucion: { type: 'string', description: 'Nombre o id de la solución del catálogo que se carga en la etapa.' },
        cargar_programa: { type: 'string', description: 'Título del programa del catálogo que se carga en la tabla del proyecto.' },
        etapa_activa: { type: 'string', description: 'Etapa cuyo triángulo se mira.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_hydro_cycle_program',
    description:
      'Muestra el programa del ciclo del proyecto: etapas, meq/L, CE, micros en ppm, curvas y el triángulo de la etapa elegida. etapa elige la etapa. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.HYDRO_CYCLE_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        etapa: { type: 'string', description: 'Número desde 1, o nombre si no se repite.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'upsert_my_hydro_cycle_catalog',
    description:
      'Guardar programa. Pide título y deja la tabla del ciclo del proyecto en el catálogo de la cuenta. Mismo título reemplaza ese programa guardado. Título nuevo agrega otro. No sustituye el guardado del proyecto. Pide confirmación.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        titulo: { type: 'string' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id', 'titulo']
    }
  },
  {
    name: 'update_my_hydro_solution',
    description:
      'Solución nutritiva del proyecto, en hidroponia.stages. solucion elige una del catálogo: Steiner u otra precargada, una propia, o una etapa de un programa del ciclo. meq edita cationes y aniones. ppm edita macros en ppm del elemento y la plataforma pasa a meq. micros y cl van en ppm. La CE, el %, las ppm y el perfil los calcula la plataforma. Un cambio a la vez. Pide confirmación. Muestra el resultado con show_my_hydro_solution.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        solucion: { type: 'string', description: 'Nombre o id del catálogo.' },
        meq: { type: 'object', description: 'meq/L. Llaves N_NH4, N_NO3, P, S, K, Ca, Mg.' },
        ppm: { type: 'object', description: 'ppm del elemento de macros. La plataforma convierte a meq.' },
        micros: { type: 'object', description: 'ppm. Llaves Fe, Mn, Zn, B, Cu, Mo.' },
        cl: { type: 'number', description: 'Cloro en ppm.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_hydro_solution',
    description:
      'Muestra la solución nutritiva del proyecto: meq/L, % de aniones y de cationes, ppm del elemento, CE, diagrama ternario y el perfil Vegetativa, Prefloración, Floración o Producción, con el criterio K/N, %K y CE. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.HYDRO_SOLUTION_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_hydro_fertilizer_calc',
    description:
      'Cálculo de fertilizantes de hidroponía. traer_analisis carga las ppm de un análisis de agua del proyecto y su ácido. agua escribe ppm a mano. volumen_m3 es el agua de este cálculo. tanque_l es el volumen del tanque en litros. inyeccion_l_m3 es la tasa en L/m³. Con eso salen el concentrado, las recargas y lo que va en cada tanque. propuesta_automatica reemplaza las filas con la lógica del botón. El orden de la tabla es: ácido en tanque C si hay, nitrato de calcio, magnesio, los demás macros y al final los micros. agregar_fertilizante suma una fila del catálogo. quitar_fertilizante la quita. fila más elemento y ppm cambia esa celda. fila más tanque cambia el tanque. El ácido se edita en litros, o en kg si es cítrico, o en ppm de un nutriente que sí aporta. traer_pasta carga el extracto de pasta; no se resta como el agua. fraccion_exceso es 0.25, 0.30 o 0.50, o 25, 30 o 50. aplicar_pasta baja el objetivo una vez por análisis. permitir_pasta_otra_vez deja aplicar otra vez. Un cambio a la vez. Pide confirmación. Muestra el resultado con show_my_hydro_fertilizer_calc.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        traer_analisis: { type: 'string', description: 'Título o id del análisis de agua del proyecto.' },
        agua: { type: 'object', description: 'ppm del agua, una llave por ion.' },
        volumen_m3: { type: 'number', description: 'Volumen de agua de este cálculo, en m³.' },
        tanque_l: { type: 'number', description: 'Volumen del tanque, en litros.' },
        inyeccion_l_m3: { type: 'number', description: 'Tasa de inyección, en L/m³.' },
        propuesta_automatica: { type: 'boolean' },
        agregar_fertilizante: { type: 'object', description: 'fertilizante, elemento, ppm y tanque.' },
        quitar_fertilizante: { type: 'string', description: 'Número de fila o nombre.' },
        fila: { type: 'string', description: 'Número de fila, desde 1.' },
        elemento: { type: 'string', description: 'Nutriente de la celda: N_NO3, N_NH4, P, S, K, Ca, Mg, Fe, Mn, B, Zn, Cu, Mo o Cl.' },
        ppm: { type: 'number', description: 'ppm de esa celda.' },
        tanque: { type: 'string', description: 'Tanque de esa fila: A, B, C, D o E.' },
        litros: { type: 'number', description: 'Litros totales del ácido líquido o de un líquido.' },
        kg: { type: 'number', description: 'Kg del ácido cítrico.' },
        traer_pasta: { type: 'string', description: 'Título o id del extracto de pasta del proyecto.' },
        fraccion_exceso: { type: 'number', description: 'Fracción del exceso: 0.25, 0.30, 0.50, o 25, 30, 50.' },
        aplicar_pasta: { type: 'boolean', description: 'Baja el objetivo con la sugerencia de pasta. Una vez por análisis.' },
        permitir_pasta_otra_vez: { type: 'boolean', description: 'Permite aplicar otra vez la sugerencia de ese extracto.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_hydro_fertilizer_calc',
    description:
      'Muestra el cálculo de fertilizantes de hidroponía: objetivo, agua, requerimiento, volumen, tanques, tabla de dosis y ppm por elemento, aporte total en ppm y meq/L, costo, solución final con el agua, relaciones en meq, la diferencia contra el objetivo y el extracto de pasta con la fracción, la bajaría y si ya se aplicó. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.HYDRO_FERTILIZER_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: { project_id: { type: 'string' } },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_hydro_cycle_catalog',
    description:
      'Edita un programa ya guardado en el catálogo de la cuenta: meq, micros o nombre de una etapa, o quitar una etapa. Quitar una etapa reemplaza esa parte del programa guardado. programa es el título. No cambia el proyecto hasta que se cargue ese programa. Pide confirmación.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        programa: { type: 'string', description: 'Título del programa guardado.' },
        etapa: { type: 'string' },
        nombre: { type: 'string' },
        nombre_nuevo: { type: 'string', description: 'Título nuevo del programa.' },
        meq: { type: 'object' },
        micros: { type: 'object' },
        quitar_etapa: { type: 'string' }
      },
      required: ['programa']
    }
  },
  {
    name: 'show_my_fertirriego_dynamics',
    description:
      'Muestra la dinámica nutricional del programa de fertirriego: curvas de aporte por etapa, % y kg de fertirriego contra nutrición granular, la etapa elegida, su lámina, meq, diagrama ternario y micros en ppm. etapa o periodo eligen la etapa. Sin lámina no calcula ppm. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.FERTIRRIEGO_DYNAMICS_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        periodo: { type: 'number', description: 'Número del periodo, desde 1. Mes 2 es 2.' },
        etapa: { type: 'string', description: 'Nombre de la etapa, si aparece una sola vez. Ejemplo: Floración.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_fertirriego_program',
    description:
      'Muestra el programa de fertirriego: análisis de agua traído, kg/ha del agua, lámina de cada etapa, base granular y, si ya hay propuesta, fertilizantes y dosis por etapa. No cambia datos. No inventa la base.',
    auth: true,
    uiResourceUri: mcpUi.FERTIRRIEGO_PROGRAM_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_fertirriego_distribution',
    description:
      'Muestra la distribución objetivo de fertirriego: semana o mes, etapa de cada periodo y % de cada nutriente. No cambia datos. Si todavía no hay curva, dilo.',
    auth: true,
    uiResourceUri: mcpUi.FERTIRRIEGO_DIST_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'list_my_fertirriego_fertilizers',
    description:
      'Catálogo soluble de fertirriego, el mismo de hidroponía. Trae precargados y personalizados de la cuenta, con composición en % de óxido y en % elemental, y precio USD/t. En hidroponía la pantalla muestra el elemental. q filtra por nombre. Un personalizado se da de alta o se edita con upsert_my_fertirriego_fertilizer. El precio de un precargado también se guarda ahí. No inventes la composición.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Nombre o parte del nombre. Ejemplo: nitrato, MKP.' },
        project_id: { type: 'string', description: 'Si viene, también incluye personalizados guardados en ese proyecto.' }
      }
    }
  },
  {
    name: 'upsert_my_fertirriego_fertilizer',
    description:
      'Catálogo soluble de fertirriego e hidroponía. Da de alta o edita un fertilizante personalizado: nombre, precio USD/t y composición en %. N va partido en N_NO3 y N_NH4. En fertirriego P, K, Ca y Mg van en óxido: P2O5, K2O, CaO, MgO, SO4. En hidroponía la ventana pide elemental: P, K, Ca, Mg, S. Si mandas elemental, la plataforma lo pasa a óxido. Para editar, fertilizante_actual es el nombre de ahora. En un precargado de la plataforma solo se guarda el precio. El mismo producto y el mismo precio quedan en los dos módulos. No inventes la composición.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: 'Nombre de la materia prima.' },
        fertilizante_actual: { type: 'string', description: 'Al editar, o al poner precio a un precargado: nombre o id de ahora.' },
        precio: { type: 'number', description: 'Precio en USD/t.' },
        composicion: {
          type: 'object',
          description: 'Concentración %. Fertirriego: N_NO3, N_NH4, P2O5, K2O, CaO, MgO, SO4. Hidroponía: P, K, Ca, Mg, S en elemental. También Cl, Fe, Mn, B, Zn, Cu, Mo, SiO2.'
        }
      }
    }
  },
  {
    name: 'list_my_granular_fertilizers',
    description:
      'Catálogo de fertilizantes granulares de la plataforma y de la cuenta, con composición y precio. q filtra por nombre. kind complejo es NPK; kind materia_prima es una fuente. Complejos de la plataforma: Complejo 12-11-18, Complejo 12-12-17, Complejo Triple 16, 13-4-25 Zn+B, 13-8-12 Ca+B. Un personalizado se da de alta o se edita con upsert_my_granular_fertilizer. Cloruro de Potasio lleva cloro.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Nombre o parte del nombre. Ejemplo: potasio, MAP.' }
      }
    }
  },
  {
    name: 'upsert_my_granular_fertilizer',
    description:
      'Agrega o edita un fertilizante personalizado del catálogo granular de la cuenta. Nombre máximo 50, precio en USD/t y composición en %: N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2. El azufre va en SO4. Para editar, fertilizante_actual es el nombre de ahora. No edita los de la plataforma. Si cambia el nombre y viene project_id, ese programa granular usa el nombre nuevo.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: 'Nombre de la materia prima o del complejo. Máximo 50.' },
        fertilizante_actual: { type: 'string', description: 'Al editar: nombre del fertilizante personalizado de ahora.' },
        precio: { type: 'number', description: 'Precio en USD/t.' },
        composicion: {
          type: 'object',
          description: 'Concentración %. Llaves N, P2O5, K2O, CaO, MgO, SO4, Fe, Mn, B, Zn, Cu, Mo, SiO2.'
        },
        project_id: { type: 'string', description: 'Si se renombra, actualiza el nombre en el programa granular de este proyecto.' },
        expected_updated_at: { type: 'string' }
      }
    }
  },
  {
    name: 'suggest_my_granular_blend',
    description:
      'Sugiere una mezcla física granular a partir del requerimiento real. No la guarda. Arranque si el usuario no elige: MAP para fósforo; Nitrato de Potasio en frutal y Cloruro de Potasio en maíz, caña y otros extensivos; Fosfonitrato 33-03-00 en frutal y Urea en extensivo; Micro Mix si hay requerimiento de micros. Calcula kg/ha de cada fuente a la inversa, pasa esos kilos a % por TM que sumen 100, y la dosis es la suma. El usuario puede cambiar las fuentes.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        fuente_fosforo: { type: 'string', description: 'MAP, DAP u otra fuente de fósforo del catálogo.' },
        fuente_potasio: { type: 'string', description: 'Nitrato de Potasio, Sulfato de Potasio o Cloruro de Potasio.' },
        fuente_nitrogeno: { type: 'string', description: 'Urea, Fosfonitrato 33-03-00 o Sulfato de Amonio Granular.' },
        micros: { type: 'string', description: 'Micro Mix u otra fuente de micros. Vacío usa Micro Mix.' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'update_my_granular_program',
    description:
      'Programa granular. Una aplicación es una pasada, no un fertilizante. Si el usuario pide cuatro meses, son cuatro aplicaciones. Dentro de cada aplicación van todos sus fertilizantes y los % por TM suman 100 %. agregar_aplicacion crea esa pasada. fertilizantes es la mezcla completa de esa aplicación y reemplaza la mezcla guardada: [{fertilizante, porcentaje}]. fertilizante y porcentaje agregan o corrigen un producto dentro de la misma aplicación. No crees una aplicación nueva por cada fertilizante. dosis es kg/ha de esa aplicación. Si el usuario pide una sugerencia, primero suggest_my_granular_blend. Cloruro de Potasio solo si acepta_cloruro es verdadero, después de preguntar. La plataforma calcula la relación NPK, el aporte y la diferencia contra el requerimiento real. Pide confirmación antes de reemplazar una mezcla ya guardada.',
    auth: true,
    write: true,
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' },
        agregar_aplicacion: { type: 'boolean' },
        aplicacion: { type: 'string', description: 'Número o título de la aplicación. Vacío = la última.' },
        titulo: { type: 'string' },
        fertilizante: { type: 'string', description: 'Nombre del catálogo granular. Ejemplo: MAP, Nitrato de Potasio. Va dentro de la aplicación, no crea otra.' },
        porcentaje: { type: 'number', description: '% por TM de ese fertilizante dentro de la aplicación.' },
        fertilizantes: {
          type: 'array',
          description: 'Mezcla completa de esa aplicación. Cada elemento: fertilizante y porcentaje. Los porcentajes suman 100.',
          items: {
            type: 'object',
            properties: {
              fertilizante: { type: 'string' },
              porcentaje: { type: 'number' }
            }
          }
        },
        dosis: { type: 'number', description: 'Dosis de la aplicación, kg/ha.' },
        acepta_cloruro: { type: 'boolean', description: 'Verdadero solo si el usuario aceptó Cloruro de Potasio.' },
        expected_updated_at: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'show_my_granular_program',
    description:
      'Muestra el programa granular: aplicaciones, fertilizantes, % por TM, relación NPK, dosis, aporte, requerimiento real y diferencia. No cambia datos.',
    auth: true,
    uiResourceUri: mcpUi.GRANULAR_PROGRAM_VIEW_URI,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string' }
      },
      required: ['project_id']
    }
  },
  {
    name: 'list_fao_kc',
    description:
      'Tabla FAO-56 de Kc, la misma de Rangos FAO. Sin crop devuelve la lista de cultivos. Con crop devuelve las etapas. kcMid es el promedio del rango, el mismo que usa la pantalla al elegir la fila.',
    auth: false,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        crop: { type: 'string' },
        stage: { type: 'string' }
      }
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
    name: 'list_my_crop_catalog',
    description:
      'Catálogo de cultivos de la cuenta del suscriptor. Devuelve los cultivos de la plataforma y los personalizados del usuario, con extracción kg/t. module: granular, fertirriego o all. q filtra por nombre. Granular y fertirriego son listas distintas. Solo lectura: no elige el cultivo del proyecto. El cultivo granular se elige con update_my_granular_requirement. El personalizado granular se guarda con upsert_my_granular_crop. Requiere sesión.',
    auth: true,
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        module: {
          type: 'string',
          description: 'granular | fertirriego | all. Default all.'
        },
        q: { type: 'string', description: 'Nombre o id del cultivo, por ejemplo aguacate.' }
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
      'Expediente del suscriptor (solo lectura; requiere sesión). fertirriego: stages_count = total real; si has_more_stages=true DEBES volver a llamar con stages_from=next_stages_from (no digas solo «hay más»). stages_from/stages_limit paginan etapas. stage_index = etapa activa. Labs/enmiendas/clima/radar/extracción: completo; latest_only=false para más labs. Radar incluye detail.location.polygon con las coordenadas guardadas, lectura_satelital, soil_moisture, enlaces de imagen y relief. Humedad en suelo: gráfica volumétrica de referencia de la región, resumen con la humedad más reciente y mapas Sentinel-1 de cada pasada. Si hay Radar Edáfico, la franja tenue de agua útil y la franja verde más oscura 40-60% de 15-30 cm se leen con la línea de 9-27 cm. Consulta la descarga con show_my_soil_moisture. Prohibido inventar etapas no leídas.',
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
            'all | labs | programs | enmiendas | balance_de_bases | ajuste_de_bases | vpd | clima | radar | satelite | lectura | edafico | radar_edafico | soilgrids | extraccion | distribucion_nutrimental | curvas | biblioteca_curvas | cross | fertirriego | hidro | granular'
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
        depth: { type: 'string', description: 'Radar Edáfico: estrato 0-5cm, 5-15cm, 15-30cm, 30-60cm, 60-100cm o 100-200cm. Vacío = 0-5cm.' },
        cc_kpa: { type: 'number', description: 'Radar Edáfico: CC de referencia 33 o 10. Vacío = 33.' },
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
    name: 'dashboard_link',
    description:
      'Link al dashboard del suscriptor (requiere sesión). La URL es solo https://nutriplantpro.com/dashboard.html, sin id de proyecto ni sección. El usuario inicia sesión y abre el proyecto. El nombre del proyecto y el módulo van en el texto.',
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
    if (t.uiResourceUri && mcpUi.CHAT_SCREENS_VISIBLE) {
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
    case 'list_my_crop_catalog':
      return subscriber.listMyCropCatalog(user, params);
    case 'get_placement_map':
      return readPlacementMap(params);
    case 'get_my_project':
      return subscriber.getMyProject(user, params);
    case 'interpret_project_cross':
      return subscriber.interpretProjectCross(user, params);
    case 'dashboard_link':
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
    case 'show_my_soil_analysis':
      return soilView.showMySoilAnalysis(user, params);
    case 'show_my_fluid_analysis':
      return fluidView.showMyFluidAnalysis(user, params);
    case 'show_my_water_analysis':
      return waterView.showMyWaterAnalysis(user, params);
    case 'show_my_foliar_analysis':
      return foliarView.showMyFoliarAnalysis(user, params);
    case 'show_my_fruta_analysis':
      return frutaView.showMyFrutaAnalysis(user, params);
    case 'show_my_radar_image':
      return radarWrite.showMyRadarImage(user, params);
    case 'show_my_soil_moisture':
      return radarWrite.showMySoilMoisture(user, params);
    case 'show_my_lectura_satelital':
      return radarWrite.showMyLecturaSatelital(user, params);
    case 'generate_my_radar_image':
      return radarWrite.generateMyRadarImage(user, params);
    case 'generate_my_radar_relief':
      return radarWrite.generateMyRadarRelief(user, params);
    case 'generate_my_lectura_satelital':
      return radarWrite.generateMyLecturaSatelital(user, params);
    case 'refresh_my_lectura_satelital':
      return radarWrite.refreshMyLecturaSatelital(user, params);
    case 'update_my_lectura_satelital':
      return radarWrite.updateMyLecturaSatelital(user, params);
    case 'generate_my_radar_edafico':
      return radarWrite.generateMyRadarEdafico(user, params);
    case 'refresh_my_radar_edafico':
      return radarWrite.refreshMyRadarEdafico(user, params);
    case 'update_my_radar_edafico':
      return radarWrite.updateMyRadarEdafico(user, params);
    case 'show_my_radar_edafico':
      return radarWrite.showMyRadarEdafico(user, params);
    case 'calculate_my_environmental_vpd':
      return climateWrite.calculateMyEnvironmentalVpd(user, params);
    case 'fetch_my_environmental_climate':
      return climateWrite.fetchMyEnvironmentalClimate(user, params);
    case 'show_my_environmental_vpd':
      return climateWrite.showMyEnvironmentalVpd(user, params);
    case 'calculate_my_advanced_vpd':
      return climateWrite.calculateMyAdvancedVpd(user, params);
    case 'show_my_advanced_vpd':
      return climateWrite.showMyAdvancedVpd(user, params);
    case 'download_my_vpd_range':
      return vpdRange.downloadMyVpdRange(user, params);
    case 'show_my_vpd_range':
      return vpdRange.showMyVpdRange(user, params);
    case 'fetch_my_rain_et0':
      return rainEt0.fetchMyRainEt0(user, params);
    case 'show_my_rain_et0':
      return rainEt0.showMyRainEt0(user, params);
    case 'set_my_rain_chart_kc':
      return rainEt0.setMyRainChartKc(user, params);
    case 'update_my_water_balance':
      return waterBalance.updateMyWaterBalance(user, params);
    case 'show_my_water_balance':
      return waterBalance.showMyWaterBalance(user, params);
    case 'fetch_my_ish_climate':
      return ishWrite.fetchMyIshClimate(user, params);
    case 'update_my_ish':
      return ishWrite.updateMyIsh(user, params);
    case 'show_my_ish':
      return ishWrite.showMyIsh(user, params);
    case 'download_my_thermal_risk':
      return thermalWrite.downloadMyThermalRisk(user, params);
    case 'show_my_thermal_risk':
      return thermalWrite.showMyThermalRisk(user, params);
    case 'fetch_my_live_weather':
      return liveWeather.fetchMyLiveWeather(user, params);
    case 'show_my_live_weather':
      return liveWeather.showMyLiveWeather(user, params);
    case 'update_my_base_balance':
      return baseBalance.updateMyBaseBalance(user, params);
    case 'show_my_base_balance':
      return baseBalance.showMyBaseBalance(user, params);
    case 'update_my_granular_requirement':
      return granularReq.updateMyGranularRequirement(user, params);
    case 'show_my_granular_requirement':
      return granularReq.showMyGranularRequirement(user, params);
    case 'upsert_my_granular_crop':
      return granularReq.upsertMyGranularCrop(user, params);
    case 'delete_my_granular_crop':
      return granularReq.deleteMyGranularCrop(user, params);
    case 'update_my_fertirriego_requirement':
      return fertirriegoReq.updateMyFertirriegoRequirement(user, params);
    case 'show_my_fertirriego_requirement':
      return fertirriegoReq.showMyFertirriegoRequirement(user, params);
    case 'upsert_my_fertirriego_crop':
      return fertirriegoReq.upsertMyFertirriegoCrop(user, params);
    case 'update_my_fertirriego_distribution':
      return fertirriegoCurve.updateMyFertirriegoDistribution(user, params);
    case 'show_my_fertirriego_distribution':
      return fertirriegoCurve.showMyFertirriegoDistribution(user, params);
    case 'update_my_fertirriego_program':
      return fertirriegoProgram.updateMyFertirriegoProgram(user, params);
    case 'show_my_fertirriego_program':
      return fertirriegoProgram.showMyFertirriegoProgram(user, params);
    case 'show_my_fertirriego_dynamics':
      return fertirriegoDynamics.showMyFertirriegoDynamics(user, params);
    case 'list_my_hydro_solutions':
      return hydroCycle.listMyHydroSolutions(user, params);
    case 'list_my_hydro_cycle_programs':
      return hydroCycle.listMyHydroCyclePrograms(user, params);
    case 'update_my_hydro_cycle_program':
      return hydroCycle.updateMyHydroCycleProgram(user, params);
    case 'show_my_hydro_cycle_program':
      return hydroCycle.showMyHydroCycleProgram(user, params);
    case 'upsert_my_hydro_cycle_catalog':
      return hydroCycle.upsertMyHydroCycleCatalog(user, params);
    case 'update_my_hydro_cycle_catalog':
      return hydroCycle.updateMyHydroCycleCatalog(user, params);
    case 'update_my_hydro_solution':
      return hydroCycle.updateMyHydroSolution(user, params);
    case 'show_my_hydro_solution':
      return hydroCycle.showMyHydroSolution(user, params);
    case 'update_my_hydro_fertilizer_calc':
      return hydroFertilizer.updateMyHydroFertilizerCalc(user, params);
    case 'show_my_hydro_fertilizer_calc':
      return hydroFertilizer.showMyHydroFertilizerCalc(user, params);
    case 'list_my_fertirriego_fertilizers':
      return fertirriegoCatalog.listMyFertirriegoFertilizers(user, params);
    case 'upsert_my_fertirriego_fertilizer':
      return fertirriegoCatalog.upsertMyFertirriegoFertilizer(user, params);
    case 'list_my_granular_fertilizers':
      return granularProgram.listMyGranularFertilizers(user, params);
    case 'upsert_my_granular_fertilizer':
      return granularProgram.upsertMyGranularFertilizer(user, params);
    case 'suggest_my_granular_blend':
      return granularProgram.suggestMyGranularBlend(user, params);
    case 'update_my_granular_program':
      return granularProgram.updateMyGranularProgram(user, params);
    case 'show_my_granular_program':
      return granularProgram.showMyGranularProgram(user, params);
    case 'list_fao_kc':
      return radarWrite.listFaoKc(params);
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
