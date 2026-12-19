/**
 * Catálogo de herramientas gratuitas NutriPlant (login + iconos dashboard).
 * Usado por nutriplant-admin-assistant → action free_tools_catalog.
 * Mantener alineado con docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md
 */
module.exports = {
      version: '2026-11-10',
  scope:
    'Herramientas HTML en iframe/modal sin cuenta (y Pronóstico agroclimático también como servicio de alertas semanales con registro). Persistencia de calculadoras: localStorage del navegador (no Supabase), salvo el flujo de alertas agroclimáticas aprobado y el Seguimiento con ionómetro en dashboard PRO (varias tablas en profiles.ionometro_seguimientos, la cuenta, no el proyecto). Misma lógica en login.html y dashboard (iconos barra).',
  persistence: {
    storage: 'localStorage',
    keyPrefix: 'nutriplant_free_',
    note:
      'Los valores del formulario se restauran al reabrir en el mismo navegador. No sincroniza entre dispositivos ni con proyectos de suscriptores. Excepción: Seguimiento con ionómetro en dashboard PRO guarda varias tablas tituladas en profiles.ionometro_seguimientos (cuenta del usuario, visible desde cualquier proyecto). En login, esa herramienta sigue solo en localStorage.'
  },
  tools: [
    {
      id: 'conversor_oxido_elemental',
      title: 'Conversor Óxido ↔ Elemental',
      file: 'login.html (modal embebido)',
      proEquivalent: 'Dashboard — mismos conversores en barra',
      summary: 'P₂O₅↔P, K₂O↔K, CaO↔Ca, MgO↔Mg, SiO₂↔Si con factores estándar agronómicos.'
    },
    {
      id: 'conversor_unidades_nutrientes',
      title: 'Conversor de unidades (ppm / mmol / meq)',
      file: 'login.html + measure-units-calculator.js',
      summary:
        'ppm ↔ mmol/L (macros e iones) o µmol/L (Fe, Mn, Zn, B, Cu, Mo) ↔ meq/L por ion (ppm elemental; MoO₄²⁻). Incluye categoría carga iónica (meq/cmol).',
      micronutrients_umol: {
        rule: 'Fe, Mn, Zn, B, Cu, Mo usan µmol/L en pantalla (no mmol/L); ppm sigue siendo del elemento.',
        formulas: [
          'µmol/L = (ppm elemento ÷ PA) × 1000',
          'mmol/L = µmol/L ÷ 1000',
          'meq/L = mmol/L × valencia'
        ],
        species: [
          { form: 'Fe²⁺', element: 'Fe', pa: 55.85, valence: 2 },
          { form: 'Mn²⁺', element: 'Mn', pa: 54.94, valence: 2 },
          { form: 'Zn²⁺', element: 'Zn', pa: 65.38, valence: 2 },
          { form: 'Cu²⁺', element: 'Cu', pa: 63.55, valence: 2 },
          { form: 'H₃BO₃', element: 'B', pa: 10.81, valence: 1 },
          { form: 'MoO₄²⁻', element: 'Mo', pa: 95.95, valence: 2 }
        ],
        example_fe_3ppm: { umol_L: 53.7, mmol_L: 0.054, meq_L: 0.107 },
        manual_chapter: 'unidades_ppm_meq_oxidos'
      }
    },
    {
      id: 'conversor_magnitudes',
      title: 'Conversor de magnitudes físicas',
      file: 'measure-units-calculator.js',
      summary: 'Longitud, área, volumen, masa, presión, etc., para campo y laboratorio.'
    },
    {
      id: 'hidro_solucion',
      title: 'Diseño de solución nutritiva',
      file: 'hidro-solucion-free.html',
      lsKey: 'nutriplant_hydro_solucion_free_v1',
      summary:
        'Pestañas: (1) Programa del ciclo (etapas, catálogo Steiner/propias, ternario, gráficas meq/ppm); (2) Diseño CE→meq/%→ppm, triángulos N-P-S y K-Ca-Mg; (3) Aporte fertilizantes. Cl⁻ suma a CE; NH₄ fuera del triángulo catiónico. En PRO el programa se guarda en hidroponia.cycleProgram (PDF hydroCycle + admin). Distinto de Análisis→Solución Nutritiva (lab) y de Solución por etapa del cálculo de sales.'
    },
    {
      id: 'ionometro_seguimiento',
      title: 'Seguimiento con ionómetro',
      file: 'seguimiento-ionometro-free.html',
      lsKey: 'nutriplant_free_ionometro_v1',
      manualChapter: 'seguimiento_ionometro',
      summary:
        'Bitácora 🔬 ionómetro/fotómetro. ppm tecleado; meq = ppm ÷ peso de la forma (NO₃⁻ 62 o N 14, PO₄ 95 o P 31, SO₄²⁻ 48.03 o S 16.03, NH₄⁺ 18.04 o N 14; K 39.1, Ca 20.04, Mg 12.15, Na 22.99, Cl 35.45). La forma se guarda; las ppm no se reescriben. °Bx (grados Brix) va junto a pH y CE, sin meq, solo en pecíolo, foliar, savia y extracto de raíz. No aparece en solución nutritiva, pasta ni extracto 2:1. Nutrientes en una gráfica (meq/L); pH, CE y °Bx en otra (pH a la izquierda; CE y °Bx a la derecha si hay dato); un hueco no une la línea. Referencia (gratis y PRO), dos capas: (1) concentración NutriPlant de invernadero, ppm del elemento N 140–200, P 30–60, K 180–300, Ca 140–220, Mg 40–70, S 60–110, solo en solución y pasta (la pasta usa la misma franja: rizósfera, no licor). Se compara en la forma del encabezado: 280 como NO₃⁻ ≈ 63 N (debajo de 140–200); en pantalla esa franja se ve 620–886 ppm NO₃⁻. Punto debajo/dentro/arriba en cada lectura con número. Mín–máx editables por tabla; «Volver a los de NutriPlant» restaura. pH, CE, °Bx, Cl, Na y NH₄ sin franja. (2) Equilibrio tipo Steiner, solo lectura: aniones N 20–80, P 1.25–10, S 10–70; cationes K 10–65, Ca 22.5–62.5, Mg 0.5–40. Foliar, pecíolo, savia y extracto 2:1 se nombran y no encienden franja (el foliar de lab es % de tejido; la savia va en miles de ppm). Cambiar muestra o forma no reescribe ppm ni meq. Es parámetro de apoyo, no verdad de laboratorio. Login: 1 tabla local. PRO: varias tablas en profiles.ionometro_seguimientos.'
    },
    {
      id: 'hidro_pulso_riego',
      title: 'Pulso de riego en hidroponía',
      file: 'hidro-pulso-riego-free.html',
      lsKey: 'nutriplant_free_hidro_pulso_riego_v1',
      summary:
        'L y minutos del pulso en contenedor: L_neto = V×(ATD%)×(agotamiento%); L_pulso = L_neto/(1−drenaje%); min con goteros×L/h; L_total × macetas. Catálogo ATD (coco, perlita, lana…) + sustratos propios. Criterio: reponer agotamiento + drenaje para lavar sales. Solo localStorage; ≠ balance hídrico de suelo.'
    },
    {
      id: 'agua_dureza',
      title: 'Diagnóstico de agua y acondicionamiento',
      file: 'agua-dureza-free.html',
      lsKey: 'nutriplant_free_agua_dureza_v1',
      summary:
        'Dureza (ppm CaCO₃, meq/L, °dH/°eH/°fH), Ca/Mg de laboratorio, neutralización HCO₃/CO₃ con residual y volumen. Ácidos líquidos: HNO₃ 55% (aporta N-NO₃), H₂SO₄ 98%, H₃PO₄ 75/85 → mL/m³ y L. Cítrico anhidro 99.5% = polvo: UI primaria g/kg (oz/lb US); mL/L solo equiv. vol.'
    },
      {
      id: 'vpd',
      title: 'Estimador de déficit de presión de vapor',
      file: 'vpd-free.html',
      lsKey: 'nutriplant_free_vpd_v1',
      summary:
        'Mapa (punto GPS), clima con respaldo satelital, VPD ambiental simple, VPD avanzado (T hoja manual o estimada por radiación). Rangos óptimo ~0.5–1.5 kPa.'
    },
    {
      id: 'pronostico_agroclimatico',
      title: 'Pronóstico agroclimático',
      file: 'pronosticoclimatico/',
      urls: [
        '/pronosticoclimatico/',
        '/pronosticoclimatico/?embed=login',
        '/pronosticoclimatico/?embed=dashboard',
        '/pronosticoclimatico/?view=registro',
        '/pronosticoclimatico/?token=...'
      ],
      adminPanel: 'admin/agroclimate.html',
      summary:
        'Lectura gratuita por punto (mapa/GPS/coords) + Kc: ~7 d histórico + ~7 d pronóstico (T, HR, rocío, Rad máx W/m², VPD, ETo, ETc=ETo×Kc, lluvia; gráfica horas VPD + lluvia/ETo/ETc). Distinto de vpd-free, ventanas_foliar y de Clima PRO. Opcional: solicitar alerta semanal (1 predio); folio WA → aprobación admin → correo domingo 17:00 TZ predio con enlace token + PDF. WA manual; no Meta API. Kc/coords permanentes vía WA/admin.',
      metrics: [
        'temp_min_max_C',
        'humidity_min_max_pct',
        'dew_min_max_C',
        'radiation_max_Wm2',
        'vpd_min_max_kPa',
        'eto_mm',
        'etc_mm',
        'rain_mm',
        'vpd_hours_bands_<0.5_0.5-1.5_>1.5'
      ],
      alertService: {
        maxPlotsPerPerson: 1,
        schedule: 'Sunday 17:00 plot timezone',
        from: 'notifications@nutriplantpro.com',
        approvalRequired: true,
        statuses: ['pending_whatsapp', 'pending_review', 'active', 'paused', 'rejected', 'unsubscribed']
      }
    },
    {
      id: 'ventanas_foliar',
      title: 'Ventanas de Aplicación Foliar',
      file: 'ventanas-foliar-free.html',
      lsKey: 'nutriplant_free_ventanas_foliar_v1',
      manualChapter: 'ventanas_aplicacion_foliar',
      summary:
        'Una sola zona/lote. Matriz horaria 24 h (~3 d, Open-Meteo) T, HR, viento, DPV aire y lluvia. Sweet spot (muy favorable): T 15–25 °C, HR 50–80 %, viento 2–8 km/h (intersección). Banda publicación NutriPlant más amplia: T 18–28, HR >60, viento 3–12, DPV 0.3–1.2. Factor limitante. Incluye noche. UI ES/EN + métrico/US (°C/°F, km/h/mph); física SI. Persistencia LS. ≠ VPD 🌡️ ≠ Pronóstico 🌤️. No sustituye etiqueta.',
      ranges: {
        sweet_spot: { temperature_C: '15-25', rh_pct: '50-80', wind_kmh: '2-8' },
        publication_band: { temperature_C: '18-28', rh_pct: '>60', wind_kmh: '3-12', vpd_kPa: '0.3-1.2' },
        rain_mm: '0 during spray + no immediate rain (next 2 h)'
      },
      rule: 'overall_class = max(temp, rh, wind, vpd, rain)'
    },
    {
      id: 'enmienda',
      title: 'Balance de enmiendas por CIC',
      file: 'enmienda-free.html',
      lsKey: 'nutriplant_free_enmienda_v1',
      summary:
        'Cationes iniciales/objetivo (%), CIC, densidad, profundidad, pH, % alcance. Alias: balance de bases, ajuste de bases. Enmiendas: yeso, cal, SOP, MgSO₄. Rangos ideales K 3–7%, Ca 65–75%, Mg 10–15%.'
    },
    {
      id: 'granular_mix',
      title: 'Formulación de mezclas granulares',
      file: 'granular-mix-free.html',
      lsKey: 'nutriplant_free_granular_mix_v1',
      summary:
        'Filas material + % TM, relación N-P₂O₅-K₂O, kg/ha por nutriente. Hasta 3 fertilizantes personalizados en LS aparte.'
    },
    {
      id: 'fertilizer_composition',
      title: 'Composición de fertilizantes (%)',
      file: 'fertilizer-composition-free.html',
      lsKey: 'nutriplant_free_fertilizer_composition_v1',
      summary:
        'Varias moléculas con % en producto; composición teórica pura por fila; total ponderado elemental + óxidos. Catálogo custom en LS.'
    },
    {
      id: 'extraccion_etapa',
      title: 'Distribución nutrimental por etapa (%)',
      file: 'extraccion-etapa-free.html',
      summary:
        'kg/ha totales + % por etapa → kg/ha y gráficas. Login: solo LS. Dashboard: curva autoguardada en proyecto (nube) + biblioteca «Mis curvas guardadas» por usuario (LS + Supabase perfil). No calcula dosis.'
    },
    {
      id: 'tabla_periodica',
      title: 'Tabla Periódica (Nutrientes Esenciales)',
      file: 'tabla-periodica-nutrientes-free.html',
      summary:
        'Tabla visual de nutrientes + calculadora interna: peso molecular, % elemental y peso equivalente (meq) por fórmula. Incluye pestaña de formas iónicas/moléculas 3D: PubChem cuando existe; modelos NutriPlant con enlaces explícitos para arquitectura visual básica (trigonal/tetraédrica), unidades iónicas/minerales representativas, quelatos EDTA/DTPA/EDDHA y precipitados frecuentes. No es cristalografía exacta.'
    },
    {
      id: 'atlas_aminoacidos_vegetales',
      title: 'Atlas Fisiológico Vegetal',
      file: 'atlas-aminoacidos-vegetales-free.html',
      manualChapter: 'atlas_aminoacidos_vegetales',
      summary:
        'Atlas interactivo con dos pestañas: (1) 20 aminoácidos proteinogénicos — fórmula, PM, 3D, rutas, estrés, fenología, evidencia; (2) ciclo hormonal — mapa visual didáctico CK→Auxina→GA→Etileno→ABA en 4 etapas (germinación, vegetativo, floración, maduración), eventos celulares (iniciación, crecimiento, madurez, senescencia), nutrientes cofactores por etapa, fichas por hormona y vínculo con aminoácidos. No es curva de laboratorio; modelo general por cultivo. Fuentes Taiz/Zeiger, Marschner, BMBP, KEGG.'
    },
    {
      id: 'fertilizer_compatibility',
      title: 'Compatibilidad de fertilizantes',
      file: 'fertilizer-compatibility-free.html',
      lsKey: 'nutriplant_free_fertilizer_compatibility_v1',
      summary: 'Matriz triangular C/R/I; ficha por par o por producto.'
    },
    {
      id: 'interacciones',
      title: 'Interacciones y movilidad nutrimental',
      file: 'interacciones-absorcion-movilidad-free.html',
      lsKey: 'nutriplant_free_interacciones_absorcion_v1',
      summary:
        '4 pestañas: Mulder (antagonismo/sinergia desde ion focal), mecanismos hacia raíz, movilidad/síntomas, disponibilidad vs pH.',
      mulder_antagonisms: [
        'K vs Ca/Mg/NH4',
        'P alto vs Zn/Fe/Cu/Mn/Ca',
        'Cu ↔ Mn (micros, bidireccional rojo)',
        'Cu ↔ Zn, Cu ↔ Fe, Mn ↔ Fe, Mn ↔ Zn',
        'SO4 vs MoO4',
        'NO3 vs Cl'
      ]
    },
    {
      id: 'n_mineralizable',
      title: 'Estimación de N mineralizable',
      file: 'n-mineralizable-mo-free.html',
      lsKey: 'nutriplant_free_n_mineralizable_mo_v1',
      summary:
        'N_min = 10000×(P/100)×DA×1000×(R/100)×(MO/100)×(N_MO/100)×(T_min/100); P cm, DA g/cm³, T_min 1–3%.'
    },
    {
      id: 'agua_textura',
      title: 'Agua en suelo y textura',
      file: 'agua-disponible-textura-suelo-free.html',
      lsKey: 'nutriplant_free_agua_disponible_textura_v1',
      manualChapter: 'n_mineralizable_agua_suelo',
      icon: '🫧',
      summary:
        '4 pestañas gratis. (1) Agua: CC, PMP, profundidad, ha, % franja, θ; zona objetivo 40–60% AU; gráfica mm·m³; puente nutriplant_bridge_soil_water_v1. (2) Textura USDA. (3) Simulador de humedecimiento: goteo (Schwartzman–Zur empírico) y microaspersión (profundidad equivalente volumétrica); Z objetivo + línea; tiempo/caudal; KPIs; Simular tiempo objetivo; comparador; Evaluar caudales compatibles; importar suelo / requerimiento lámina; Ks tabla referencia (no ROSETTA); vista lateral/superior micro; escenarios locales. (4) Conversor sensor 0–100 → % vol. (escala invertida 0=húmedo/100=seco o normal; mapeo PMP–CC o 0–θmáx; traer CC/PMP desde textura pestaña 2; botón a humedad actual pestaña 1; sin DA). Cores: np-wetting-sim-core.js + np-wetting-sim-ui.js. Orientativo: validar en campo.'
    },
    {
      id: 'lamina_riego',
      title: 'Lámina de riego y balance hídrico',
      file: 'lamina-riego-free.html',
      lsKey: 'nutriplant_free_lamina_riego_v1',
      summary:
        'Mapa/GPS, Open-Meteo ETo/lluvia, balance 1 y 7 d. Kc editable; riego franja solo m³; ajuste almacén suelo manual (déficit/exceso) + «Sugerir desde 🪨 suelo»; total integrado clima ± almacén; superficie cultivo/franja; tablas Kc y % sistema.'
    },
    {
      id: 'ish_rendimiento',
      title: 'Rendimiento hídrico (ISH)',
      file: 'ish-rendimiento-free.html',
      lsKey: 'nutriplant_free_ish_rendimiento_v1',
      manualChapter: 'ish_rendimiento_hidrico',
      summary:
        'Índice de Satisfacción Hídrica del ciclo (semanas, máx. 52): mapa/GPS, fechas, Kc + FAO, lluvia/ET₀ satélite o manual, riego opcional mm ↔ m³/ha con % efectivo. ISH = 100×[1−Σ Déficit/ΣETc] (criterio FAO: el exceso drena y no resta). Misma física en Clima PRO pestaña Rendimiento hídrico. Persistencia LS; ≠ lámina de riego.',
      formula: 'ISH = 100 * [1 - sum(Deficit) / sum(ETc)]',
      proEquivalent: 'Dashboard — Clima → Rendimiento hídrico'
    },
    {
      id: 'uniformidad_riego',
      title: 'Uniformidad de riego',
      file: 'uniformidad-riego-free.html',
      lsKey: 'nutriplant_free_uniformidad_riego_v1',
      manualChapter: 'uniformidad_riego',
      summary:
        'Varios lotes con título editable y muestras numeradas (Muestra 1, 2, 3…). Unidad al inicio: caudal L/h o gph, volumen mL/cm³/L/fl oz/gal, o lámina mm/in. Campo: caudal individual y medio, DU 25% (cuarto bajo), CU Christiansen, CV, goteros/zonas cortos, agua mm y m³/ha (o in y gal/acre), fertirriego kg/ha o lb/acre en zona baja/media/alta (el nutriente hereda la DU). Diseño: EU Keller–Karmeli EU=100×(1−1.27×CVf/√ep)×(qmin/q̄). UI ES/EN + métrico/US (MCA↔PSI). Bandas DU ≥90 / 80–90 / 70–80 / <70. ≠ lámina_riego ≠ ISH ≠ hidro_pulso_riego.',
      formulas: {
        du25: '100 * low_quarter_mean / overall_mean',
        cu: '100 * (1 - sum(|qi-qavg|) / (n*qavg))',
        eu: '100 * (1 - 1.27 * CVf / sqrt(ep)) * (qmin / qavg)',
        q_from_p: 'qn * (P / Pn)^x'
      }
    },
    {
      id: 'solubilidad_is',
      title: 'Solubilidad e índice salino',
      file: 'solubilidad-indice-salino-free.html',
      lsKey: 'nutriplant_free_solubilidad_is_v1',
      summary: 'Tabla solubilidad g/L e IS (NaNO₃=100); filtro y orden. Material educativo.'
    },
    {
      id: 'fertilizer_carbon',
      title: 'Huella de carbono de fertilizantes',
      file: 'fertilizer-carbon-free.html',
      lsKey: 'nutriplant_free_fertilizer_carbon_v2',
      manualChapter: 'huella_carbono_fertilizantes',
      summary:
        'Referencia global abierta: FE(2020) DNV + transporte 3 tramos por fertilizante + N₂O IPCC. Programa A vs B; equivalencia km pick-up 6 cil. (0,254 kg CO₂e/km); ruta por fila; disponibilidad regional; panel FE. T&C §7.',
      methodology: {
        reference_standard: 'Fertilizers Europe (2020) regional reference values (DNV) for urea, AN, CAN, UAN; IPCC field N₂O; DESNZ transport',
        manufacturing: 'Productos N: kg CO₂e/kg = FE(2020) por región (EU urea 0,878 · AN 1,112 · CAN 0,951 · UAN 0,782). Urea/UAN excl. CO₂ en producto. Otros: LCA pública.',
        regional_availability:
          'availability_profiles en JSON: fe_n_global, granular_np, soluble_fertigation, organic_local. not_applicable oculta producto y bloquea fab. estimada; import_typical con badge; factor propio permite EPD importación.',
        commercial_blends:
          'Mezclas comerciales (NK+Mg) excluidas del catálogo — sin factor LCA único por región. Modelar KNO₃ + fuente Mg por separado o factor propio. 21 productos en JSON (v2026-06-26).',
        per_row_route:
          'Cada fila: origin_country_iso, application_country_iso, entry_point_id, transport_origin_km, transport_sea_km, transport_km. active_row_index; clic fila edita panel ruta.',
        pickup_equivalence:
          'equivalencies.pickup_medium_6cyl: 0,254 kg CO₂e/km (DESNZ large car/4×4). km ≈ kg CO₂e/0,254 para A, B y diff. Ilustración — no compensación.',
        fe_calibration_panel: 'UI table FE EU vs NutriPlant — delta 0 en productos N',
        transport_legs: [
          'Origen (carretera): planta → puerto exportación — km ref. por región fab.',
          'Marítimo: puerto export. → puerto destino — route_estimates',
          'Destino (carretera): puerto → campo — entry_point o ~150 km'
        ],
        transport_factors: 'DESNZ: carretera ≈ 0,062; marítimo ≈ 0,010 kg CO₂e/t·km',
        field_n2o: 'IPCC Tier 1 EF1=0,01; GWP 273',
        compare: 'scenario_a vs scenario_b',
        efficiency_benchmark: 'score 0–100 vs min/máx regional (filas estimadas)',
        precision: '±25–40% fabricación; ±30–50% con transporte/campo genérico',
        legal: 'terminos-condiciones.html#huella-carbono'
      },
      lsFields: [
        'scenario_a', 'scenario_b', 'active_row_index',
        'rows[].origin_country_iso', 'rows[].application_country_iso', 'rows[].entry_point_id',
        'rows[].transport_origin_km', 'rows[].transport_sea_km', 'rows[].transport_km'
      ]
    },
    {
      id: 'rentabilidad_agricola',
      title: 'Rentabilidad Agrícola',
      file: 'rentabilidad-agricola-free.html',
      lsKey: 'nutriplant_free_rentabilidad_v1',
      summary:
        'Calculadora gratuita en el navegador: costos, costo por kg, utilidad, rentabilidad sobre costo, margen sobre ventas, precio de equilibrio y, solo si hay fijos y variable, volumen de equilibrio. Módulo B compara un manejo con otro: inversión adicional, kilos, ingreso incremental (diferencia de ingresos, no kilos × un solo precio), relación ingreso/inversión y, cuando el usuario descontó otros costos, relación beneficio-costo y utilidad incremental. No guarda datos en Supabase ni convierte divisas. No calcula impuestos.',
      formulas: {
        totalCost: 'suma de costos ordinarios del periodo',
        costPerKg: 'costo total / kg comercializados',
        revenue: 'kg comercializados × precio + otros ingresos',
        profit: 'ingresos − costo total',
        returnOnCost: 'utilidad / costo total × 100',
        marginOnSales: 'utilidad / ingresos × 100',
        breakEvenPrice: '(costo total − otros ingresos) / kg comercializados',
        breakEvenVolume: 'costos fijos / (precio − costo variable por kg); no usar costo total / precio',
        revenueDelta: 'ingreso del manejo comparado − ingreso del manejo actual',
        incomeRatio: 'ingreso incremental / inversión incremental, solo si la inversión extra es positiva',
        benefitCostRatio: '(ingreso incremental + ahorros − otros costos incrementales) / inversión incremental',
        extraKg: 'inversión incremental / (precio − costo variable incremental por kg) cuando el precio es el mismo'
      },
      rules: [
        'No llamar beneficio-costo a la relación ingreso/inversión si faltan costos de cosecha, empaque, flete o mano de obra.',
        'No afirmar causalidad: la comparación describe los datos capturados.',
        'Pérdida no se presenta como rentabilidad positiva.',
        'Los datos económicos se quedan en el navegador (localStorage). No hay endpoint de cálculo en el servidor.'
      ]
    }
  ],
  gptRules: [
    'No inventar números que el usuario ve en pantalla: si no tienes su captura, explica fórmulas y criterios de la herramienta.',
    'Distinguir herramienta gratuita (local) vs módulo de proyecto suscriptor (guardado en Supabase).',
    'Pronóstico agroclimático ≠ VPD gratis ≠ Ventanas de aplicación foliar ≠ pestaña Clima PRO. Alertas semanales requieren aprobación en admin/agroclimate.html; no inventar folios/estados.',
    'Para datos de un cliente suscriptor usar Actions: project_detail, project_analyses, etc.',
    'Para “¿cómo funciona la calculadora de X?” usar este catálogo o action free_tools_catalog.',
    'Persistencia gratuita: solo este navegador; no sustituye backup ni proyecto en nube (excepto alertas agroclimáticas aprobadas en nube).'
  ]
};
