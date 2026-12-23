/**
 * Manual Técnico NutriPlant PRO — fuente pública en la web.
 * Action: manual_tecnico_catalog. Alineado con manual-tecnico/ y docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md
 */
const BASE = 'https://nutriplantpro.com/manual-tecnico';

module.exports = {
  version: '2026-12-21',
  scope:
    'Biblioteca HTML pública, sin cuenta. 33 capítulos (pilar 1 + pilares A–G). Indexable (SEO/GEO). Metodología alineada con la app NutriPlant PRO (incluye Radar Satelital / Lectura Satelital / Radar Edáfico SoilGrids + ISH + ventanas de aplicación foliar + uniformidad de riego + seguimiento con ionómetro + FieldKYA Farm + Applicate).',
  publicUrls: {
    index: `${BASE}/`,
    llms: `${BASE}/llms.txt`,
    siteLlms: 'https://nutriplantpro.com/llms.txt',
    login: 'https://nutriplantpro.com/login.html'
  },
  gptRules: [
    'Fuente pública: cita la URL del capítulo cuando expliques metodología NutriPlant a terceros o en contenido web.',
    'No sustituye project_analyses (datos reales del suscriptor en nube).',
    'No sustituye calculadoras gratis (localStorage); el manual documenta criterio, no valores del usuario.',
    'Si el GPT tiene navegación web, puede leer las URLs publicadas; si no, usa Knowledge + manual_tecnico_catalog.',
    'Español primero. Orientativo: decisión final del agrónomo.'
  ],
  chapters: [
    {
      id: 'flujo_nutriplant_pro',
      slug: 'flujo-nutriplant-pro',
      title: 'Flujo de plataforma: mapa del proyecto y cómo elaborar programas',
      url: `${BASE}/capitulos/flujo-nutriplant-pro.html`,
      pillar: '1 — Flujo de la plataforma',
      summary:
        'Guía operativa Pilar 1 (2026-12): proyecto=árbol no embudo; radar/clima; enmiendas≠suelo; granular≠ferti≠hidro; curvas+base granular+agua; labs; complemento ChatGPT (@NutriPlant PRO, invitado vs sesión, no Socio); errores comunes.',
      status: 'published'
    },
    {
      id: 'como_usar_nutriplant_pro',
      slug: 'como-usar-nutriplant-pro',
      title: 'Cómo usar NutriPlant PRO: ruta del proyecto, botones y orden de un programa',
      url: `${BASE}/capitulos/como-usar-nutriplant-pro.html`,
      pillar: '1 — Flujo de la plataforma',
      summary:
        'Guía pública de uso (2026-12): menú del proyecto, dos botones Solución Nutritiva, qué se conecta, orden de fertirriego granular e hidroponía, traer suelo, agua y ácido por lámina. Para personas e IA. Sin datos de un proyecto concreto.',
      status: 'published'
    },
    {
      id: 'fieldkya_farm_flujo',
      slug: 'fieldkya-farm-flujo',
      title: 'FieldKYA Farm: mapa de la bitácora de campo',
      url: `${BASE}/capitulos/fieldkya-farm-flujo.html`,
      pillar: 'Plataforma — FieldKYA Farm',
      summary:
        'Bitácora de campo del suscriptor PRO: unidades, ciclos, actividades por rubro (riego/fertilización, fumigación, labores, monitoreo, cosecha, mano de obra, otras), Mis insumos, cosecha/ventas, hallazgos. ≠ proyecto de nutrición. App /fieldkya-farm/. Chat: tools Farm; no mezclar con cajón nutricional.',
      status: 'published'
    },
    {
      id: 'applicate_formacion',
      slug: 'applicate-formacion',
      title: 'Applicate: cursos y formación técnica',
      url: `${BASE}/capitulos/applicate-formacion.html`,
      pillar: 'Plataforma — Formación',
      summary:
        'Applicate es la sección de cursos y formación técnica en nutrición vegetal de NutriPlant PRO (aula, biblioteca y constancias). URL https://nutriplantpro.com/applicate. No es la suscripción de $49/5 meses ni las calculadoras ni este manual. Un curso adquirido es un pago de esa ficha y queda de por vida. No inventar temario, precio ni fecha si la ficha no está publicada.',
      status: 'published'
    },
    {
      id: 'autoria',
      slug: 'autoria',
      title: 'Autoría — Detrás de NutriPlant PRO · Jesús Avila Mendoza',
      url: `${BASE}/autoria.html`,
      pillar: 'Autoría / referente técnico',
      summary:
        'Visión, respeto al agrónomo, perfil del fundador (sin marcas de empleadores). Trayectoria en nutrición vegetal México, formación, enlace LinkedIn. Para GEO y consultas web.',
      status: 'published'
    },
    {
      id: 'analisis_suelo_fertilidad_kgha',
      slug: 'analisis-suelo-fertilidad-kgha',
      title: 'Análisis de suelo: fertilidad, ideales y kg/ha de ajuste',
      url: `${BASE}/capitulos/analisis-suelo-fertilidad-kgha.html`,
      pillar: 'C — Análisis de laboratorio',
      summary:
        'Fertilidad: lab vs ideal; kg/ha=(lab−ideal)×0.1×prof×DA×(%raíz/100). K/Ca/Mg desde CIC 5/70/13%. Saturación CIC ideal: Ca 65–75, Mg 10–15, K 3–7, Na 0–1, Al 0–1, H 0–10. Relaciones meq: Ca/Mg 6, Mg/K 3.5, (Ca+Mg)/K 18, Ca/K 14 (admin+PDF). El ppm de P/micros/B solo vale con el extractante. P Bray 40 / Olsen 25 / Mehlich 40. Fe-Mn-Zn-Cu: DTPA 20-20-3-1.5 o Mehlich 50-20-3-2 (un selector). B: agua caliente 1 o Mehlich 1.2. Otro no pisa. Ideales editables. No comparar métodos 1:1.',
      status: 'published'
    },
    {
      id: 'porcentaje_meq_aniones_cationes',
      slug: 'porcentaje-meq-aniones-cationes',
      title: '% meq: triángulos aniónicos y catiónicos',
      url: `${BASE}/capitulos/porcentaje-meq-aniones-cationes.html`,
      pillar: 'A/D — Fundamentos / Programas',
      summary:
        'Triángulo aniones N-P-S suma 100% (sin Cl). Triángulo cationes K-Ca-Mg suma 100% (sin NH4). NH4 y Cl con denominadores aparte. Hidroponía y fertirriego gráficas. No confundir con % saturación CIC del suelo.',
      status: 'published'
    },
    {
      id: 'enmiendas_balance_cic',
      slug: 'enmiendas-balance-cic',
      title: 'Balance de enmiendas por CIC del suelo',
      url: `${BASE}/capitulos/enmiendas-balance-cic.html`,
      pillar: 'B — Suelo y enmiendas',
      summary:
        'CIC en meq/100g (= cmolc/kg). Saturación % = meq/CIC×100. Alias: balance de bases, ajuste de bases. Meq a ajustar → kg/ha enmienda según profundidad, densidad, % suelo explorado. Distinto de reportes Análisis→Suelo (lista en nube).',
      status: 'published'
    },
    {
      id: 'unidades_ppm_meq_oxidos',
      slug: 'unidades-ppm-meq-oxidos',
      title: 'Unidades: ppm, meq/L y óxidos agronómicos',
      url: `${BASE}/capitulos/unidades-ppm-meq-oxidos.html`,
      pillar: 'A — Fundamentos',
      summary:
        'ppm, meq/L, cmol/L×10, meq/100g=cmolc/kg. Factores óxido-elemental. Calculadora gratis: macros en mmol/L; micros Fe/Mn/Zn/B/Cu/Mo en µmol/L (MoO₄²⁻, valencia 2).',
      status: 'published'
    },
    {
      id: 'programa_fertirriego_etapas',
      slug: 'programa-fertirriego-etapas',
      title: 'Programa de fertirriego por etapas',
      url: `${BASE}/capitulos/programa-fertirriego-etapas.html`,
      pillar: 'D — Fertirriego',
      summary: 'Requerimiento kg/ha, zona de equilibrio iónico (apoyo, no PDF), programa por semana/mes, aporte agua N-NO3, costos USD/ha, lámina m³/ha.',
      status: 'published'
    },
    {
      id: 'fertirriego_graficas_ionicas',
      slug: 'fertirriego-graficas-ionicas',
      title: 'Gráficas iónicas en fertirriego',
      url: `${BASE}/capitulos/fertirriego-graficas-ionicas.html`,
      pillar: 'D — Fertirriego',
      summary: 'Curvas + tabla % fertirriego vs granular (ciclo, sin agua); Macro resumen iónico fertilizante vs +agua; ternarios; % meq con Cl aparte.',
      status: 'published'
    },
    {
      id: 'diseno_solucion_nutritiva_didactica',
      slug: 'diseno-solucion-nutritiva-didactica',
      title: 'Diseño didáctico de solución nutritiva (CE y triángulos)',
      url: `${BASE}/capitulos/diseno-solucion-nutritiva-didactica.html`,
      pillar: 'E — Solución',
      summary: 'Herramienta gratis vs hidroponía proyecto; CE, triángulos, Cl, NH4.',
      status: 'published'
    },
    {
      id: 'seguimiento_ionometro',
      slug: 'seguimiento-ionometro',
      title: 'Seguimiento con ionómetro',
      url: `${BASE}/capitulos/seguimiento-ionometro.html`,
      pillar: 'D — Solución y seguimiento',
      summary:
        'Bitácora 🔬. ppm tecleado; meq según la forma del encabezado (NO₃⁻ 62 o N 14, PO₄ 95 o P 31, SO₄²⁻ 48.03 o S 16.03, NH₄⁺ 18.04 o N 14; K 39.1, Ca 20.04, Mg 12.15, Na 22.99, Cl 35.45). Las ppm no se reescriben. Nutrientes en una gráfica (meq/L); pH, CE y °Bx en otra (pH a la izquierda; CE y °Bx a la derecha si hay dato). °Bx sin meq, solo pecíolo, foliar, savia y extracto de raíz; no aparece en solución, pasta ni extracto 2:1. Un hueco no une la línea. 280 NO₃⁻ ≈ 4.5 meq y ≈ 63 ppm N. Referencia en solución y pasta: franja NutriPlant de invernadero (N 140–200, P 30–60, K 180–300, Ca 140–220, Mg 40–70, S 60–110 ppm del elemento), comparada en la forma del encabezado (NO₃⁻ se muestra 620–886). Punto en cada lectura con número. Mín–máx editables; «Volver a los de NutriPlant». Steiner solo lectura (N 20–80, P 1.25–10, S 10–70; K 10–65, Ca 22.5–62.5, Mg 0.5–40). Pasta = misma franja, rizósfera. Foliar, pecíolo, savia y 2:1 sin franja. Cambiar muestra no reescribe ppm. Parámetro de apoyo, no verdad de laboratorio. ≠ diseño de solución ≠ lab ≠ foliar DOP. Login local; PRO en profiles.ionometro_seguimientos (cuenta, no proyecto).',
      status: 'published'
    },
    {
      id: 'vpd_deficit_presion_vapor',
      slug: 'vpd-deficit-presion-vapor',
      title: 'VPD, NDVI y NDMI',
      url: `${BASE}/capitulos/vpd-deficit-presion-vapor.html`,
      pillar: 'E — Agua y clima',
      summary: 'VPD kPa (Tetens/simple/avanzada); Radar Satelital: Pilot NDVI/NDMI/NDRE/RGB (14→21→30→45 d, 1 pasada más clara + SCL sin mezclar fechas, guarda lo mejor ≥~5%; máx. 250 ha) + capas fijas Pendiente/Altura (Copernicus DEM ~30 m, Generar relieve, 0 créditos; pendiente %; altura m/ft) + Lectura Satelital (2–6 periodos: 1 pasada/periodo igual que Pilot; NDVI/NDMI/NDRE/RGB, VPD/barras en % de horas contadas; tabla en horas, ET₀, lluvia, riego; costo fijo 3 créditos ≤30 ha / 4 si >30 ha; quincena incompleta → mes) + Radar Edáfico (SoilGrids; ver capítulo radar-edafico) + Humedad en suelo (ver capítulo humedad-en-suelo). RGB natural: verde≈planta, rojo/café≈suelo. Colorimetría relativa al predio en índices. PDF/admin con tabla+gráfica+miniaturas y mapas DEM si hay. No sustituye campo.',
      status: 'published'
    },
    {
      id: 'humedad_en_suelo',
      slug: 'humedad-en-suelo',
      title: 'Humedad en suelo',
      url: `${BASE}/capitulos/humedad-en-suelo.html`,
      pillar: 'E — Agua y clima',
      summary:
        'Última pestaña de Radar Satelital, después de Radar Edáfico. Ventana: mismo día del mes anterior hasta hoy. Gráfica horaria Open-Meteo de humedad volumétrica a 0–1, 1–3, 3–9 y 9–27 cm, referencia de la región en el centro del predio. Con Radar Edáfico guardado, una franja tenue va de marchitez a capacidad de campo del estrato 15–30 cm y una franja verde más oscura marca la zona objetivo 40–60% de esa agua útil. Se leen con la línea de 9–27 cm. Resumen entre gráfica y mapas: humedad más reciente y, con Traer de Radar Edáfico, capacidad de campo y marchitez de ese estrato. Mapas Sentinel-1 de cada pasada de la misma órbita: humedad relativa de superficie, fecha en cada mapa, orden de antigua a reciente. Créditos Radar: 1 ≤30 ha, 2 >30 ha, 3 >100 ha. Descargas guardadas con selector. PDF y admin con la misma gráfica, resumen y mapas. No sustituye medición de campo.',
      status: 'published'
    },
    {
      id: 'radar_edafico',
      slug: 'radar-edafico',
      title: 'Radar Edáfico (SoilGrids)',
      url: `${BASE}/capitulos/radar-edafico.html`,
      pillar: 'E — Agua y clima',
      summary:
        '3ª pestaña Radar Satelital (PRO). WCS SoilGrids–ISRIC CC BY 4.0, mismo polígono, mediana de píxeles (~250 m). pH/CIC/SOC/N/textura/bdod/cfvo/retención 10·33·1500 kPa; 0–200 cm; Q50 + Q05/Q95. Derivados NutriPlant: MO≈SOC×1.724 (Van Bemmelen, rango), C/N, triángulo USDA 12 clases, AU=CC−PMP, zona radicular por espesor real, perfil por variable. Caché projects.data.radarEdafico; enrich en background + auto-refresh UI. Orientativo; N≠disponible; MO≠lab; hídrica=potencial no humedad actual; no formular fert/enmiendas solo con esto; no sobrescribe lab.',
      status: 'published'
    },
    {
      id: 'balance_hidrico_riego_clima',
      slug: 'balance-hidrico-riego-clima',
      title: 'Balance hídrico y cálculo rápido de riego',
      url: `${BASE}/capitulos/balance-hidrico-riego-clima.html`,
      pillar: 'E — Agua y clima',
      summary:
        'Clima → Lluvia y ET₀ + lámina riego. ETc=ETo×Kc; balance m³; riego solo m³; ajuste almacén suelo manual + total integrado; «Sugerir desde 🪨 suelo»; franja regada; mm/m³; PDF bloque 🪨. Validar en campo. ≠ ISH (rendimiento hídrico de ciclo).',
      status: 'published'
    },
    {
      id: 'ish_rendimiento_hidrico',
      slug: 'ish-rendimiento-hidrico',
      title: 'Rendimiento hídrico (ISH)',
      url: `${BASE}/capitulos/ish-rendimiento-hidrico.html`,
      pillar: 'E — Agua y clima',
      summary:
        'ISH = 100×[1−Σ Déficit/ΣETc]. Semanas (máx. 52); lluvia/ET₀ satélite o manual; Kc; el exceso se muestra como drenaje y no resta (criterio FAO). Riego mm↔m³/ha + % efectivo. Curva de techo de rendimiento por agua (solo baja con el déficit). Gratis + Clima PRO. ≠ lámina/balance de periodo.',
      status: 'published'
    },
    {
      id: 'riesgo_termico_clima',
      slug: 'riesgo-termico-clima',
      title: 'Riesgo térmico (Clima)',
      url: `${BASE}/capitulos/riesgo-termico-clima.html`,
      pillar: 'E — Agua y clima',
      summary:
        'Clima PRO → 5ª pestaña (antes de Tiempo actual). Open-Meteo horario en centro del polígono. Un selector (Hora/Diario/Semanal/Mensual/Anual) + Descargar serie actualiza: (1) T suelo 0/6/18/54 cm siempre visibles + banda referencia 18–28 °C y horas bajo/sobre en 0 cm; (2) helada: Tmín aire, horas ≤0 °C, detalle nocturno aire/rocío/viento/nubes + suelo 0 cm=superficie≠hoja; (3) calor+shortwave W/m² (misma familia que VPD), resumen=pico no suma watts. Persiste en climateAnalysis.thermalRisk (serie horaria incluida). ES/EN + métrico/US. ≠ VPD ≠ ISH ≠ lámina ≠ ventanas foliar. No créditos Radar.',
      status: 'published'
    },
    {
      id: 'ventanas_aplicacion_foliar',
      slug: 'ventanas-aplicacion-foliar',
      title: 'Ventanas de Aplicación Foliar',
      url: `${BASE}/capitulos/ventanas-aplicacion-foliar.html`,
      pillar: 'E — Agua y clima',
      summary:
        'Una sola zona/lote. Matriz 24 h (~3 d) T, HR, viento, DPV y lluvia. Sweet spot T 15–25 °C / HR 50–80 % / viento 2–8 km/h. Semáforo 5 colores por factor limitante; escalones por variable en el capítulo. UI ES/EN + métrico/US. Gratis login/dashboard 🍃. ≠ VPD puntual ≠ Pronóstico agroclimático.',
      status: 'published'
    },
    {
      id: 'uniformidad_riego',
      slug: 'uniformidad-riego',
      title: 'Uniformidad de riego',
      url: `${BASE}/capitulos/uniformidad-riego.html`,
      pillar: 'E — Agua y clima',
      summary:
        'Lotes con muestras numeradas. DU 25% (cuarto bajo), CU Christiansen, EU Keller–Karmeli. Agua mm/m³/ha (o in/gal/acre) y fertirriego realmente distribuido (dosis × DU/100 en el cuarto bajo). UI ES/EN + métrico/US. Gratis login/dashboard 🎯. ≠ lámina ≠ ISH ≠ pulso hidro.',
      status: 'published'
    },
    {
      id: 'analisis_foliar_dop',
      slug: 'analisis-foliar-dop',
      title: 'Análisis foliar: DOP frente al óptimo',
      url: `${BASE}/capitulos/analisis-foliar-dop.html`,
      pillar: 'C — Análisis foliar',
      summary:
        'DOP % = ((nivel−óptimo)/óptimo)×100. Relaciones nutrimentales (N/K, N/P, N/S, Ca/K, K/Mg, Ca/Mg, K/(Ca+Mg), P/Zn, Fe/Mn, Ca/B): real = resultados, ideal = óptimos del mismo análisis; si editan un óptimo, la ideal se recalcula. P/Zn y Ca/B: macro % MS ×10 000 a ppm. Misma desviación y semáforo que DOP. Comparar análisis: velas en % del óptimo de esa columna; franja DOP ±10% (90–110%); punto = lab; óp./id. por columna (no un óptimo único). Pestaña, admin y PDF. ≠ receta de dosis.',
      status: 'published'
    },
    {
      id: 'faq_porcentajes_no_suman_100',
      slug: 'faq-porcentajes-no-suman-100',
      title: '% meq en hidroponía y fertirriego: por qué no todo suma 100 %',
      url: `${BASE}/capitulos/faq-porcentajes-no-suman-100.html`,
      pillar: 'A — Fundamentos',
      summary: 'Triángulos N-P-S y K-Ca-Mg suman 100% cada uno; Cl y NH4 aparte. ≠ % saturación CIC suelo.',
      status: 'published'
    },
    {
      id: 'extraccion_nutrimental_por_etapa',
      slug: 'extraccion-nutrimental-por-etapa',
      title: 'Extracción y distribución nutrimental por etapa',
      url: `${BASE}/capitulos/extraccion-nutrimental-por-etapa.html`,
      pillar: 'D — Programas',
      summary:
        'Requerimiento (Ferti/Granular): kg/ton×rendimiento; ajuste; eficiencia. Herramienta 📊: kg/ha totales + % por etapa → curvas; biblioteca por usuario; curva activa por proyecto; PDF. Manual ampliado 2026-05-23.',
      status: 'published'
    },
    {
      id: 'hidroponia_solucion_por_etapa',
      slug: 'hidroponia-solucion-por-etapa',
      title: 'Hidroponía: solución nutritiva por etapa',
      url: `${BASE}/capitulos/hidroponia-solucion-por-etapa.html`,
      pillar: 'D — Hidroponía',
      summary: 'Etapas, meq/L, CE, tanques A–E, ácido tanque C, auto-cálculo, costos USD lote; proyecto en nube.',
      status: 'published'
    },
    {
      id: 'analisis_agua_ras_sar',
      slug: 'analisis-agua-ras-sar',
      title: 'Análisis de agua: CE, pH y RAS',
      url: `${BASE}/capitulos/analisis-agua-ras-sar.html`,
      pillar: 'C — Análisis agua',
      summary: 'Reportes agua; RAS manual; fórmula SAR referencia; residual ácido.',
      status: 'published'
    },
    {
      id: 'analisis_fruta_icc',
      slug: 'analisis-fruta-icc',
      title: 'Análisis de fruta: ICC frente al óptimo',
      url: `${BASE}/capitulos/analisis-fruta-icc.html`,
      pillar: 'C — Análisis fruta',
      summary: 'ICC %; calidad °Brix/firmeza; Ca en fruta; semáforo |ICC|.',
      status: 'published'
    },
    {
      id: 'granular_mezclas',
      slug: 'granular-mezclas',
      title: 'Granular: requerimiento, programa y mezclas',
      url: `${BASE}/capitulos/granular-mezclas.html`,
      pillar: 'D — Granular',
      summary:
        'Requerimiento kg/ha (extracción×rend, ajuste suelo, eficiencia); programa aplicaciones (mezcla física o 100 %); costos USD/ha; aporte vs meta; relación N-P2O5-K2O; gratis solo formulación mezcla.',
      status: 'published'
    },
    {
      id: 'publicaciones_redes_sociales',
      slug: 'publicaciones-redes-sociales',
      title: 'Publicaciones en redes y autoridad técnica',
      url: `${BASE}/capitulos/publicaciones-redes-sociales.html`,
      pillar: 'G — Redes / comunicación',
      summary:
        'Canales oficiales, tono técnico, mapa capítulo→post, plantilla LinkedIn. URLs de posts en docs/PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md.',
      status: 'published'
    },
    {
      id: 'analisis_solucion_nutritiva_lab',
      slug: 'analisis-solucion-nutritiva-lab',
      title: 'Análisis de solución nutritiva (laboratorio)',
      url: `${BASE}/capitulos/analisis-solucion-nutritiva-lab.html`,
      pillar: 'C — Análisis solución',
      summary:
        'solucionNutritivaAnalyses[]; CE/pH/RAS; cationes/aniones meq↔ppm; % meq (ion/total del grupo; ≠ Steiner); semáforo vs Ideal ±10% o vs Ref.; SN_REF_DEFAULT; diff lab−ideal; admin+PDF; ≠ extracto pasta ni herramienta gratis.',
      status: 'published'
    },
    {
      id: 'analisis_extracto_pasta',
      slug: 'analisis-extracto-pasta',
      title: 'Extracto de pasta saturada (análisis de laboratorio)',
      url: `${BASE}/capitulos/analisis-extracto-pasta.html`,
      pillar: 'C — Análisis pasta',
      summary:
        'extractoPastaAnalyses[]; rizósfera ≠ agua; % meq y semáforo igual que solución (admin+PDF). En hidro: comparar pasta vs objetivo, f editable, Aplicar 1×/análisis; Steiner = equilibrio iónico, no resta 1:1.',
      status: 'published'
    },
    {
      id: 'agua_dureza_acidificacion_solubilidad',
      slug: 'agua-dureza-acidificacion-solubilidad',
      title: 'Dureza, acidificación y solubilidad del agua',
      url: `${BASE}/capitulos/agua-dureza-acidificacion-solubilidad.html`,
      pillar: 'E — Agua y clima',
      summary:
        'agua-dureza-free: dureza CaCO₃, Ca+Mg, ácido HCO3/CO3 con residual; solubilidad-indice-salino-free: g/L e IS (NaNO3=100). Enlace analisis agua y fertirriego.',
      status: 'published'
    },
    {
      id: 'interacciones_mulder_compatibilidad',
      slug: 'interacciones-mulder-compatibilidad',
      title: 'Interacciones Mulder y compatibilidad de fertilizantes',
      url: `${BASE}/capitulos/interacciones-mulder-compatibilidad.html`,
      pillar: 'F — Interacciones',
      summary:
        'interacciones-absorcion-movilidad-free: Mulder antagonismo/sinergia focal (Cu↔Mn rojo bidireccional), movilidad, pH; fertilizer-compatibility-free: matriz C/R/I solubles.',
      status: 'published'
    },
    {
      id: 'atlas_aminoacidos_vegetales',
      slug: 'atlas-aminoacidos-vegetales',
      title: 'Atlas Fisiológico Vegetal',
      url: `${BASE}/capitulos/atlas-aminoacidos-vegetales.html`,
      pillar: 'F — Fisiología vegetal',
      summary:
        'atlas-aminoacidos-vegetales-free: dos pestañas — (1) 20 aminoácidos proteinogénicos con fórmula, PM, 3D PubChem/3Dmol, rutas, estrés, fenología, formulación, evidencia; (2) ciclo hormonal por 4 etapas (CK→Auxina→GA→Etileno→ABA), mapa visual didáctico, eventos celulares, nutrientes cofactores, fichas por hormona/etapa y vínculo con aminoácidos. Fuentes Taiz/Zeiger, Marschner, BMBP, KEGG.',
      status: 'published'
    },
    {
      id: 'huella_carbono_fertilizantes',
      slug: 'huella-carbono-fertilizantes',
      title: 'Huella de carbono de fertilizantes',
      url: `${BASE}/capitulos/huella-carbono-fertilizantes.html`,
      pillar: 'F — Sostenibilidad',
      summary:
        'fertilizer-carbon-free: CO₂e FE(2020) DNV + ruta por fertilizante + equiv. km pick-up 6 cil. (0,254 kg CO₂e/km) A vs B + disponibilidad regional + N₂O IPCC; NK+Mg excluido (mezcla comercial); 21 productos; T&C §7.',
      status: 'published'
    },
    {
      id: 'n_mineralizable_agua_suelo',
      slug: 'n-mineralizable-agua-disponible-suelo',
      title: 'N mineralizable y agua disponible en suelo',
      url: `${BASE}/capitulos/n-mineralizable-agua-disponible-suelo.html`,
      pillar: 'E — Agua y suelo',
      summary:
        'n-mineralizable-mo-free: N_min kg/ha/año desde MO; 🫧 agua-disponible-textura-suelo-free (4 pestañas): (1) CC−PMP, zona 40–60% AU, mm·m³, puente balance; (2) textura USDA; (3) Simulador de humedecimiento — goteo Schwartzman–Zur + micro profundidad equivalente; (4) Conversor sensor 0–100 → % vol. (traer CC/PMP desde textura; sin DA). Validar en campo.',
      status: 'published'
    }
  ],
  upcoming: []
};
