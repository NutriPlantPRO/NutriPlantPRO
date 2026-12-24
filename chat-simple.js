/* ===== CHAT FLOTANTE NUTRIPLANT PRO - VERSIÓN SIMPLIFICADA ===== */

/**
 * Manual técnico NutriPlant PRO: lógica de cálculo, interpretación y nivel experto en nutrición vegetal.
 * El asistente usa este texto para responder a la altura de agrónomos y tomar mejores decisiones.
 */
function getNutriPlantProManual() {
  return `
1) ANÁLISIS DE SUELO Y CIC
- Cationes en meq/100g: K⁺, Ca²⁺, Mg²⁺, Na⁺, H⁺, Al³⁺. CIC = suma de cationes intercambiables.
- **Equivalencia (suelo):** **meq/100 g de suelo** = **cmol_c/kg** (centimoles de carga catiónica por kg de suelo; a veces **cmol⁺/kg**): **misma cifra**. Si el laboratorio o el usuario hablan en cmol/kg para CIC o cationes, compáralo directo con los números de NutriPlant. No confundir con **meq/L** de agua/solución.
- Porcentajes sobre CIC (base de interpretación NutriPlant PRO): K 3–7%, Ca 65–75%, Mg 10–15%, Na <1%. Fuera de rango implica desbalance (antagonismos, bloqueos, salinidad).
- Conversión meq→ppm (aprox.): K meq×39.1→ppm K; Ca meq×20.04→ppm Ca; Mg meq×12.15→ppm Mg; Na meq×23→ppm Na.
- pH: 6.0–7.0 óptimo para disponibilidad; <5.5 Al y Mn tóxicos; >7.5 P y micronutrientes limitados. Densidad aparente y profundidad para calcular kg/ha de suelo.

2) ENMIENDAS
- Cal dolomítica: aporta Ca y Mg; sube pH; uso en suelos ácidos con Mg bajo.
- Yeso (CaSO₄): aporta Ca y S; no sube pH; desplaza Na⁺ (mejorar RAS); no aporta Mg.
- Sulfato de potasio (SOP): K y S; para corregir K bajo sin subir pH.
- Sulfato de magnesio: Mg y S. Óxido de Mg: solo Mg, más concentrado.
- % de alcance de suelo: fracción del volumen explorado por raíces; la dosis de enmienda se reparte en ese volumen. A mayor alcance, misma dosis repartida en más suelo.
- Orden lógico: primero corregir pH y Na (yeso/cal según necesidad), luego balance Ca:Mg:K.

3) REQUERIMIENTOS Y PROGRAMAS
- Extracción por cultivo: kg nutriente/tonelada de producción (tablas por especie). Extracción total = extracción/ton × rendimiento objetivo (ton/ha).
- Ajuste por niveles en suelo: si el suelo ya aporta parte del nutriente, el requerimiento neto a fertilizar puede reducirse (o aumentarse si hay fijación/lixiviación). NutriPlant aplica ajustes por nivel en suelo en requerimientos.
- Granular: aplicaciones con materiales (fertilizantes) y % en mezcla; dosis kg/ha por aplicación; aporte = dosis × composición del material. Unidades en óxidos (N, P₂O₅, K₂O, CaO, MgO, S, SO₄) o elemental según modo. **Costo:** precio canónico USD/t × kg producto/ha → **USD/ha** (US customary: USD/acre).
- Fertirriego: programa por semanas; inyectores con concentración o kg/ha por semana; aporte del agua (análisis de agua) se resta del requerimiento. Conversiones óxido↔elemental: P₂O₅→P ×0.436; K₂O→K ×0.83; CaO→Ca ×0.715; MgO→Mg ×0.603. **Costo:** suma por columna de fertilizante (kg o L×densidad) × precio USD/t → **USD/ha** del programa.
- Hidroponía: concentración en ppm (mg/L) por elemento; volumen de tanque y relación de inyección (L stock/m³ agua) para pasar de ppm a kg de fertilizante. Ácido del análisis (mL/m³) → L totales = mL/m³ × m³ hidro ÷ 1000, tanque C; aporte N/P/S del ácido resta del faltante. **Costo:** kg eq del lote × precio USD/t → **USD del lote** (no por ha). Precios solubles compartidos hidro↔ferti (perfil + overrides).

4) ANÁLISIS FOLIAR Y DOP
- DOP (Diagnosis and Recommendation Integrated System): DOP = ((Valor − Óptimo) / Óptimo) × 100. Interpretación: |DOP| ≤10% óptimo; 10–25% atención; 25–50% deficiencia/exceso marcado; >50% muy bajo o muy alto.
- Macros en % materia seca (N, P, K, Ca, Mg, S); micronutrientes en ppm (Fe, Mn, Zn, Cu, B, Mo). Óptimos dependen de especie y etapa; en NutriPlant son editables por análisis.
- Cruce con suelo y programa: foliar bajo en K con suelo bajo en K sugiere reforzar K en suelo y/o fertirriego; foliar alto en N con programa alto en N sugiere bajar dosis de N.

5) EXTRACTO DE PASTA Y SOLUCIÓN NUTRITIVA / BALANCE IÓNICO (% meq)
- Extracto de pasta saturada: CE (dS/m), RAS, pH; cationes y aniones en meq/L o ppm (NO₃, K, Ca, Mg, Na, SO₄, Cl, HCO₃, etc.). Interpretación de salinidad (CE), sodio (RAS) y balance iónico.
- Análisis de agua (riego): el RAS en NutriPlant es un campo manual (la app no lo calcula desde cationes). Si preguntan la fórmula: RAS = SAR = Na⁺ / √((Ca²⁺ + Mg²⁺)/2) con Na, Ca y Mg en meq/L.
- **% meq en Hidroponía y Fertirriego (gráficas)**: ver MANUAL % meq / BALANCE IÓNICO. Resumen: triángulo aniones = solo N-NO₃⁻ + P + S (100%, sin Cl); triángulo cationes = solo K + Ca + Mg (100%, sin NH₄); NH₄ y Cl tienen % sobre totales ampliados y no entran a los triángulos. En Fertirriego, Cl % es sobre NO₃+P+S+Cl pero el ternario sigue siendo N-P-S.
- Solución nutritiva / hidroponía: macronutrientes en meq/L o ppm; diagrama ternario con rangos Steiner en app: aniones NO₃ 20–80%, H₂PO₄ 1,25–10%, SO₄ 10–70%; cationes K 10–65%, Ca 22,5–62,5%, Mg 0,5–40%.

Soluciones nutritivas de referencia (para consulta cuando el usuario pida referencias o compare con Hoagland/Steiner/otros): Hoagland (Hoagland & Arnon): cationes meq/L K ~6, Ca ~8, Mg ~2, NH₄ ~1; aniones meq/L NO₃ ~14–16, H₂PO₄ ~2, SO₄ ~2; micros ppm Fe 2–3, Mn 0.1–0.5, B 0.2–0.5, Zn 0.05–0.1, Cu 0.02–0.05, Mo 0.01–0.05. Steiner (Steiner 1961): cationes meq/L K ~6–7, Ca ~9, Mg ~4; aniones meq/L NO₃ ~12, H₂PO₄ ~1, SO₄ ~6–7; micros ppm Fe ~1–2, Mn ~0.5, B ~0.4, Zn/Cu en traza. Rangos típicos micros (varios autores) ppm: Fe 1–5, Mn 0.2–1, B 0.2–0.5, Zn 0.05–0.2, Cu 0.02–0.1, Mo 0.01–0.05. Son referencias “fuerza completa”; en práctica se usan diluciones según etapa y cultivo. Comparar con los datos del proyecto cuando el usuario pregunte. Al dar referencias o ideales, anclar siempre al mismo marco que el bloque del que preguntan (solución = ppm o meq/L; foliar = mg/kg en tejido; suelo = meq/100g = cmol_c/kg misma cifra; agua/solución = meq/L en NutriPlant — ver MANUAL UNIDADES meq / cmol / mmol si el usuario habla en cmol/L).

6) VPD (DÉFICIT DE PRESIÓN DE VAPOR)
- VPD = presión de saturación a T_hoja − presión real de vapor. Afecta transpiración, absorción de Ca y estrés. Rangos típicos: 0.4–1.2 kPa óptimo según especie; <0.3 riesgo de edema; >1.5 estrés hídrico y cierre estomático. Se usa para programar riego y clima en invernadero.

6B) RADAR SATELITAL (NDVI / NDMI / NDRE / RGB + Lectura Satelital)
- El módulo del dashboard se llama **Radar Satelital** (interno: Ubicación). Pestañas: Radar del cultivo, Lectura Satelital, Radar Edáfico y Humedad en suelo.
- **Humedad en suelo:** ventana del mismo día del mes anterior hasta hoy. Gráfica horaria de humedad volumétrica a 0–1, 1–3, 3–9 y 9–27 cm: referencia de la región, en el centro del predio (Open-Meteo). Si el predio ya tiene Radar Edáfico, una franja tenue marca el agua útil de 15–30 cm, de marchitez a capacidad de campo, y una franja verde más oscura marca la zona objetivo 40–60% de esa agua útil. Se leen con la línea de 9–27 cm. Entre la gráfica y los mapas, el resumen muestra la humedad más reciente; el botón Traer de Radar Edáfico pone capacidad de campo y punto de marchitez de ese estrato. Debajo, mapas Sentinel-1 de cada pasada, con fecha, humedad relativa de la superficie. El azul muy claro es menor humedad relativa y el azul fuerte es mayor. Si hay un reservorio descubierto y el agua está quieta, a veces se marca con menor humedad relativa. No es la misma medida que la gráfica. Estimado satelital de la humedad del suelo a escala de zona. Puede diferir de la medición en un punto y no sustituye la revisión en campo. En inglés la interfaz va en inglés; con método inglés las profundidades se muestran en pulgadas. El porcentaje no cambia. Créditos como el radar del cultivo: 1 hasta 30 ha, 2 si pasa de 30, 3 si pasa de 100. El proyecto guarda las descargas. Entra al PDF y al admin. Cuando ya hay una descarga, Radar del cultivo muestra Humedad en suelo en Capa. Al elegir esa capa, el selector de arriba pasa a Humedad guardada y lista esas fechas, la más reciente primero. La escala va de menor humedad relativa a mayor humedad relativa.
- Debajo del mapa, Radar del cultivo muestra un resumen en bloques de lo ya generado. Si hay varias imágenes o descargas, el bloque sigue la seleccionada: promedio NDVI, NDMI y NDRE de esa imagen; humedad de esa descarga; textura de la profundidad elegida; mínimo y máximo de pendiente y altura.
- NDVI = vigor relativo; NDMI = condición hídrica relativa del dosel; NDRE = clorofila/estado del dosel (red edge); RGB = vista natural. Orden de capas: NDVI → NDMI → NDRE → RGB.
- En NutriPlant el Radar principal usa Pilot Copernicus/Sentinel-2; Google Earth Engine queda como respaldo/standby. Colorimetría RELATIVA AL PREDIO Y A LA FECHA (NDVI/NDMI/NDRE); RGB es color natural.
- En RGB: verde ≈ planta viva; rojo/café/rosado ≈ suelo desnudo o rastrojo (no es “bajo vigor” como en NDVI). Resolución típica ~10 m/píxel.
- **Tope de área: máximo 250 ha** por generación. Si el predio es mayor: mensaje «Radar máximo 250 ha; divide el polígono» (no gasta crédito). Ranchos grandes → lotes separados.
- Pilot (pestaña 1): elige **1 sola pasada** (la más clara sobre el predio; sin mediana ni relleno entre fechas) en **14 → 21 → 30 → 45 d**. Solo corta si ~**100%** útiles; si no, guarda lo mejor que den las pasadas (≥~5%). SCL. Genera las 4 capas juntas. Costo: ≤30 ha=1, >30 ha=2, >100 ha=3 créditos.
- Lectura Satelital (pestaña 2): histórico 2–6 periodos (quincenal/mensual), NDVI/NDMI/NDRE promedio, VPD, ET₀, lluvia, riego; miniaturas NDVI|NDMI|NDRE|RGB. **1 pasada**/periodo (la más clara; sin mediana); quincena incompleta puede ampliar al mes (*). Costo fijo: 3 créditos (4 si >30 ha). Mismo tope 250 ha. También en PDF/admin.
- En la gráfica de Lectura, las barras VPD son el **% de las horas contadas** del periodo (bajo + óptimo + alto). Cada barra llega a **100%**, así un periodo corto se compara con uno largo. La tabla sigue en horas. El cursor muestra horas y %. PDF y admin usan la misma gráfica.
- Buen uso: cruzar NDVI/NDMI/NDRE/RGB con riego, suelo, foliar, VPD y campo. No fertilizar/regar solo por color.

7) CALCULADORAS NUTRIPLANT (ÓXIDO↔ELEMENTAL, ELEMENTAL↔IONES, ppm↔mmol↔meq) — Alineado con la app
- **Conversor Óxido ↔ Elemental (etiquetas de fertilizante):** formas habituales en ficha técnica y programas en modo óxido: P₂O₅, K₂O, CaO, MgO, SO₃, óxidos de micros (Fe₂O₃, MnO, B₂O₃, ZnO, CuO, MoO₃, SiO₂). Factores NutriPlant: P₂O₅→P ×0.436; P→P₂O₅ ×2.291; K₂O→K ×0.830; K→K₂O ×1.205; CaO→Ca ×0.715; Ca→CaO ×1.399; MgO→Mg ×0.603; Mg→MgO ×1.658; SO₃→S ×0.400; S→SO₃ ×2.497; Fe₂O₃→Fe ×0.699; Fe→Fe₂O₃ ×1.430; MnO→Mn ×0.775; Mn→MnO ×1.291; B₂O₃→B ×0.311; B→B₂O₃ ×3.220; ZnO→Zn ×0.803; Zn→ZnO ×1.245; CuO→Cu ×0.799; Cu→CuO ×1.252; MoO₃→Mo ×0.667; Mo→MoO₃ ×1.500; SiO₂→Si ×0.467; Si→SiO₂ ×2.139. **El N en fertilizante ya va como N elemental** (no hay “óxido de N” como P₂O₅ o K₂O). Granular/fertirriego pueden alternar modo óxido (P₂O₅, K₂O…) o elemental (P, K…); hidroponía usa elemental.
- **Elemental ↔ formas iónicas (recuadro aparte en calculadora — ionómetros, sensores de campo, informes iónicos):** cuando el equipo o el laboratorio expresa **NO₃⁻**, **NH₄⁺** o **SO₄²⁻** en solución, **no es conversión de óxidos**. Factores NutriPlant: **N→NO₃ ×4.429**; **NO₃→N ×0.226**; **N→NH₄ ×1.286**; **NH₄→N ×0.778**; **S→SO₄ ×3.000**; **SO₄→S ×0.333**. **No confundir:** S→SO₄ (ión en solución/agua) ≠ S→SO₃ (óxido en etiqueta de fertilizante). Si cruzan **etiqueta (N elemental)** con **lectura de ionómetro (NO₃ o NH₄)**, usar estos factores. **Ejemplo:** 10 ppm N (elemental) ≈ 10 × 4.429 ≈ **44,3** como masa de ion NO₃; 30 ppm S elemental ≈ 30 × 3 ≈ **90** como SO₄. En NutriPlant PRO, meq/L y ppm de solución usan **elemento** (N, S, P…); el ionómetro puede dar el ion — ayuda a traducir sin mezclar con P₂O₅/K₂O.
- Calculadora Unidades (meq/L ↔ ppm ↔ mmol/L) y Solución nutritiva NutriPlant: En NutriPlant la conversión meq/L ↔ ppm está hecha para que el resultado sea siempre **ppm del ELEMENTO** (ppm P, ppm S, ppm K, etc.), no del ion. Se usa el **peso equivalente del elemento** en esa forma: P-H₂PO₄⁻ → 31 (un equivalente lleva 1 P, peso atómico 31); S-SO₄²⁻ → 16 (un equivalente de SO₄ lleva medio S, 32.07/2 ≈ 16); N-NO₃⁻/NH₄⁺ → 14; K⁺ 39.1; Ca²⁺ 20.04; Mg²⁺ 12.15. Fórmula: ppm elemento = meq/L × peso equivalente. **Por qué así:** en agronomía y en etiquetas de fertilizantes se trabaja con concentración elemental (ppm P, ppm K); así el usuario ve directamente ppm del elemento y puede comparar con referencias y análisis sin convertir. La misma lógica aplica en la calculadora de conversión de la plataforma y en la pestaña Solución por etapa de Hidroponía. Para ppm ↔ mmol ↔ meq: mmol/L = ppm ÷ PM; meq/L = mmol/L × Valencia; al invertir, ppm = meq/L × (PM/Valencia) = meq/L × peso equivalente por elemento. Usar estos pesos equivalentes (N 14, P 31, S 16, K 39.1, Ca 20.04, Mg 12.15, etc.) para que coincida con la app.
- **µmol/L en microelementos (calculadora gratis ppm/meq):** Fe, Mn, Zn, B, Cu y Mo muestran **µmol/L** (no mmol/L) porque las concentraciones típicas son &lt;1 mmol/L y así se evitan decimales largos. Fórmulas NutriPlant: **µmol/L = (ppm ÷ PA del elemento) × 1000**; mmol/L = µmol/L ÷ 1000; **meq/L = mmol/L × valencia** (igual que macros). El **ppm sigue siendo del elemento** (ppm Fe, ppm Mo…). Etiquetas iónicas en la calculadora: Fe²⁺, Mn²⁺, Zn²⁺, Cu²⁺, H₃BO₃ (B), **MoO₄²⁻** (Mo, valencia 2 — misma lógica que S-SO₄²⁻). **Ejemplo Fe:** 3 ppm Fe → µmol/L = (3 ÷ 55,85) × 1000 ≈ **53,7**; mmol/L = 0,054; meq/L = 0,107. Si el usuario pregunta por µmol, micromoles o conversión de micros, usar esta regla; macros e iones de solución siguen en **mmol/L**.

8) DECISIONES AGRONÓMICAS (NIVEL EXPERTO)
- Priorizar diagnóstico: suelo → foliar → programa. Un solo análisis sin contexto puede llevar a sobrefertilizar o subfertilizar.
- Relaciones: Ca:Mg 3:1 a 6:1 en suelo; K/(Ca+Mg) en solución; NH₄/(NO₃+NH₄) <15–20% en fertirriego para evitar antagonismo con Ca.
- Momento y forma: nitrógeno en etapas de crecimiento activo; P al establecimiento; K en floración/cuaje; Ca vía suelo o foliar según disponibilidad; micronutrientes por foliar si suelo alcalino o con antagonismos.
- Siempre que des recomendaciones, apóyate en los datos concretos del proyecto (análisis, programa, cultivo) que tienes en el contexto.

9) SUSCRIPCIÓN Y CANCELACIÓN (NUTRIPLANT PRO)
- Plan: **$49 USD cada 5 meses** (ciclo de 5 meses), con prueba gratis de 10 días al iniciar. La suscripción se gestiona con PayPal.
- **Último pago / Próximo pago (fechas en perfil y admin):** vienen del cobro real vía webhook PayPal → Supabase. **Último pago** = fecha del cobro real (\`last_payment\` / venta PayPal). **Próximo pago** = fecha de próximo cobro que da PayPal (\`next_billing_time\`), que en el plan NutriPlant es el cobro real + **5 meses**. Si PayPal no enviara esa fecha, el sistema la completa con la lógica del ciclo de 5 meses. No son fechas inventadas a mano en el admin.
- Para cancelar, el usuario debe entrar a su cuenta de PayPal, ir a la sección Pagos automáticos (o Automatic Payments) y cancelar la suscripción a NutriPlant desde ahí. No se cancela desde la app ni desde el panel de NutriPlant; es siempre desde PayPal. Si el usuario pide que le cancelemos por él o necesita ayuda para cancelar, indicar que puede contactar al equipo (soporte/WhatsApp según lo que tenga la plataforma) para asistencia.
- **Applicate** es la sección de **cursos y formación técnica** en nutrición vegetal (aula, biblioteca y constancias), en https://nutriplantpro.com/applicate y en el recuadro del inicio de sesión. No es la suscripción de $49. Un curso adquirido es un pago de esa ficha y queda de por vida. No inventes temario, precio ni fecha: si la ficha no está publicada, di que el aula es Applicate y no armes un curso. Capítulo del manual: **Applicate: cursos y formación técnica**.

10) ANÁLISIS DE SUELO — PESTAÑA FERTILIDAD (ORIGEN EXACTO DE "IDEAL (REFERENCIA)" EN NUTRIPLANT)
- CIC del reporte = suma en meq/100g (o cmol_c/kg, misma magnitud) de Ca+Mg+K+Na+Al+H ingresada en "Cationes intercambiables y CIC" del mismo análisis.
- K, Ca y Mg en ppm en la fila Ideal (valor por defecto de la app): meq ideal = CIC × (K 5 %, Mg 13 %, Ca 70 % de saturación sobre la CIC); esos meq son los mismos números en meq/100g o cmol_c/kg; ppm ideal = meq ideal × factor (K×391, Mg×121,5, Ca×200,4; factores de peso equivalente ×10, base 100 g suelo). Coincide con el cálculo interno de la plataforma.
- Un ppm de P/micros/B no es universal: hay que conocer el extractante. Si el lab no lo dice, pregúntalo o usa el método guardado en el reporte y decláralo. No compares Bray vs Olsen ni DTPA vs Mehlich 3 como la misma escala.
- P (ppm) ideal: selector propio (Bray 40, Olsen 25, Merich/Mehlich 3 → 40). Al cambiar pisa el ideal de P; sigue editable.
- Fe/Mn/Zn/Cu: un selector en Fe (DTPA 20/20/3/1,5 · Merich 50/20/3/2 · Otro no pisa). Aplica a los cuatro.
- B: selector propio (agua caliente 1 · Merich 1,2 · Otro no pisa). El B no va con DTPA.
- MO, N-NO3, Na, S, Mo, Al: ideales generales fijos (botón Recargar). K/Ca/Mg salen de CIC, no del extractante de P/micros.
- La fila Ideal es editable: si el usuario la modificó, los números en pantalla pueden no coincidir con la fórmula; en ese caso explicar la fórmula por defecto pero interpretar con los valores guardados que aparecen en contexto.
- kg/ha (diferencia) = (nivel laboratorio − ideal) × 0,1 × profundidad (cm) × densidad aparente (g/cm³) × (% suelo explorado por raíces / 100); negativo = falta, positivo = exceso.

`;
}

/** Manual fijo de calculadoras PRO del dashboard (💧 solución didáctica, 🔗 interacciones, 🧬 aminoácidos, 🫧 agua/textura+simulador, 🧂 solubilidad/IS). */
function getNutriPlantCalculatorsManual() {
  return `
CALCULADORAS PRO (iconos en barra del dashboard; material educativo NutriPlant — no son datos guardados del proyecto):
- El usuario las abre en modal desde el dashboard. No recibes la tabla visual en tiempo real; explica la misma lógica y fórmulas que la herramienta.
- 🧮 **Conversor Óxido ↔ Elemental** (login/dashboard): (1) Bloque superior = **óxidos de etiqueta** P₂O₅, K₂O, CaO, MgO, SO₃, micros en óxido (factores sección 7 del manual). (2) Recuadro verde **Elemental ↔ iones** = N↔NO₃, N↔NH₄, S↔SO₄ para **ionómetros y análisis iónicos** — **no confundir con óxidos**. N en fertilizante = elemental; equipos a veces reportan NO₃ o NH₄.
- 📐 **Conversor magnitudes físicas:** longitud, área, volumen, masa, presión, concentración, carga iónica (meq/L, cmol/L, µmol/L). **Alcance de raíz — copa/planta** (círculo × plantas/ha) y **cama/banda** (surcos × ancho cama) → % superficie para balance hídrico / franja regada. Distinto de ppm↔meq por nutriente (usa calculadora 🧪).
- 🔗 Interacciones y movilidad nutrimental: (1) Diagrama tipo Mulder — rojo = antagonismo/competencia (bidireccional); azul = sinergia solo según la ficha del ion tocado (no inflada por el otro). Referencias frecuentes: K⁺ vs Ca²⁺/Mg²⁺/NH₄⁺; P alto vs Zn/Fe/Cu/Mn/Ca; **Cu²⁺ ↔ Mn²⁺** competencia entre micros (línea roja bidireccional en la app); SO₄²⁻ vs Mo; NO₃⁻ vs Cl⁻. NO₃⁻ azul típico: K⁺, NH₄⁺, MoO₄²⁻. (2) Mecanismos hacia la raíz: flujo de masa, difusión, interceptación. (3) Movilidad y síntomas (orientativo): N,P,K,Mg móviles (síntoma en hoja vieja); Ca,B poco móviles (punta/hoja nueva); Fe,Mn,Zn,Cu según especie. (4) Disponibilidad vs pH: acidez → más Fe/Mn (y Al tóxico); alcalinidad → P, Fe, Zn, Cu, B, Mo más limitados.
- 🫧 Agua en suelo y textura — **3 pestañas** en la misma tool gratis (\`agua-disponible-textura-suelo-free.html\`). (1) **Agua:** CC y PMP (% vol.), profundidad (cm), área (ha), % franja, θ opcional. Volumen suelo (m³) = área_ha × profundidad_cm / 10. **Zona objetivo riego:** 40–60% del agua útil (entre PMP y CC), franja violeta + recuadro «hasta objetivo (60% AU)». **Gráfica** mm·m³; con θ: recuadro azul (m³·mm hasta CC) «no son dos riegos». **m³ vs mm:** \`m³ = mm × ha × 10\`. Puente \`nutriplant_bridge_soil_water_v1\`. 🌧️ balance: **«Sugerir hasta 60% AU»** / **«Sugerir hasta CC»**. (2) **Textura:** triángulo USDA. (3) **Simulador de humedecimiento:** goteo (bulbo empírico Schwartzman–Zur; Ks ilustrativa) y microaspersión (profundidad **equivalente** volumétrica); Z objetivo + línea; tiempo/caudal; KPIs; Simular tiempo objetivo; comparador; Evaluar caudales compatibles; importar suelo / requerimiento lámina; vista lateral/superior micro; escenarios locales. **No** es frente húmedo medido ni ROSETTA; validar en campo. Cores \`np-wetting-sim-*\`.
- 🌧️ Lámina de riego y balance hídrico (login/dashboard + Clima PRO): mapa/GPS, Open-Meteo ETo/lluvia, periodo 1/7 d (30 d solo PRO). **Riego en franja regada: solo m³** (volumen ya aplicado; mm solo en resultados). Balance m³ = déficit m³ cultivo − riego m³ franja. Bloque **🪨 Referencia almacén suelo:** desplegable Sin ajuste / Déficit (+ riego) / Exceso (− riego) + m³ manual; **«Sugerir hasta 60% AU»** o **«Sugerir hasta CC»** (si ≥ 60% AU sin exceso no rellena; si **exceso sobre CC** rellena Exceso − m³ y resta del total); **total integrado (clima ± almacén)** solo si hay m³. Recuadro azul «Dato importante — riego en campo»: m³ + mm en franja. Ej.: 10 m³ en 0,5 ha = 2 mm franja = 1 mm ref. 1 ha. PDF Clima puede incluir bloque 🪨 suelo. Tablas Kc FAO-56 y % suelo explorado. **≠ ISH** (techo hídrico de ciclo).
- 📈 **Rendimiento hídrico (ISH)** (login/dashboard + Clima PRO pestaña Rendimiento hídrico): \`ISH = 100×[1−Σ Déficit/ΣETc]\` por **semanas** (máx. 52). Criterio FAO: solo baja si faltó agua vs ETc. El exceso (lluvia de más) se muestra y se toma como drenaje; **no** resta el índice. Lluvia/ET₀ satélite o manual, Kc, riego opcional mm↔m³/ha + % efectivo. Curva de techo de rendimiento por agua (**solo baja** con el déficit). Orientativo ≥85 / 70–85 / &lt;70 %; **no** predice cosecha comercial. Persistencia LS / \`climateAnalysis.ish\`. Misma física free+PRO. **≠ lámina** (m³ en 1/7/30 d).
- 🎯 **Uniformidad de riego** (login/dashboard, icono 🎯): varios **lotes** con título editable y **Muestra 1, 2, 3…**. Unidad al inicio: caudal (L/h o gph), volumen captado (mL/cm³/L/fl oz/gal + minutos) o lámina (mm/in). Campo: caudal individual y medio, **DU 25%** (media del cuarto bajo / media), **CU Christiansen**, CV, goteros/zonas de bajo caudal, agua en mm y m³/ha (1 mm = 10 m³/ha) **o in y US gal/acre** si el usuario está en US customary; fertirriego kg/ha o lb/acre en zona baja/media/alta (**el nutriente hereda la DU**: cuarto bajo ≈ dosis × DU/100). Diseño: **EU Keller–Karmeli** \`EU = 100×(1−1.27×CVf/√ep)×(qmin/q̄)\`; q = qn×(P/Pn)^x; presiones **MCA o PSI** y caudal **L/h o gph** según preferencias. **UI ES/EN** + métrico/US (física interna SI). Bandas DU ≥90 / 80–90 / 70–80 / &lt;70. ≥16 goteros/lote recomendado. Persistencia \`nutriplant_free_uniformidad_riego_v1\`. **≠** lámina 🌧️ **≠** ISH 📈 **≠** pulso ⏱️.
- 🧂 Solubilidad e índice salino: solubilidad (g/L, ~20–25 °C, agua relativamente pura) y IS (NaNO₃ = 100). Clases: Alta >500, Media 100–500, Baja <100 g/L. IS alto = mayor estrés osmótico relativo (cuidado en emergencia, solución madre muy concentrada, poco agua disponible); no significa “prohibido”. Nitratos y muchos potásicos muy solubles; yeso y varios fosfatos poco solubles. Antes de mezclar fertilizantes en tanque: revisar solubilidad y compatibilidad (precipitados, salting out K/NO₃ + sulfatos).
- 💧 Diseño de solución nutritiva (\`hidro-solucion-free.html\`): pestañas **Programa del ciclo** (etapas con título, catálogo Steiner/Hoagland/propias, ternario de la activa, gráficas meq/ppm; tip macros/micros), **Diseño objetivo**, **Aporte fertilizantes** (no son pasos 1-2-3). Desde Dashboard → Solución Nutritiva el botón «Programa del ciclo» abre la misma UI en modal (iframe). En PRO, el programa se guarda en el proyecto como **\`hidroponia.cycleProgram\`** (nombre, etapas meq/ppm, etapa activa) y aparece en **admin** y como sección opcional del PDF **\`hydroCycle\` / Programa del ciclo** (independiente de Solución por etapa + Cálculo de fertilizantes). Soluciones propias → catálogo del usuario. Distinta de Análisis → Solución Nutritiva (lab).
- 🔬 **Seguimiento con ionómetro** (\`seguimiento-ionometro-free.html\`, login y dashboard): bitácora de lecturas (solución, pasta, pecíolo, foliar o savia). El usuario teclea **ppm**; el **meq** se calcula y no se edita. Forma del encabezado, guardada con la tabla: NO₃⁻÷62 o N÷14, PO₄÷95 o P÷31, SO₄²⁻÷48,03 o S÷16,03, NH₄⁺÷18,04 o N÷14. Fijos: K 39,1, Ca 20,04, Mg 12,15, Na 22,99, Cl 35,45. pH, CE y **°Bx** (grados Brix del refractómetro) sin meq. °Bx solo se muestra en pecíolo, foliar, savia y extracto de raíz; no aparece en solución nutritiva, pasta ni extracto 2:1. **Al cambiar la forma las ppm no se reescriben**; se actualizan el meq y la gráfica. Los nutrientes van en **una** gráfica (meq/L). pH, CE y °Bx van en otra: eje izquierdo pH; CE y °Bx a la derecha si hay dato. Un hueco **no** une la línea ni se dibuja como cero. % solo si hay ≥2 iones del grupo. Con CE, cationes medidos vs ~10 meq/L por dS/m (orientativo, no balance cerrado). Una tabla = un tipo de muestra. **Referencia** (gratis y PRO): menú de muestra. Solución y pasta muestran la franja NutriPlant de invernadero (N 140–200, P 30–60, K 180–300, Ca 140–220, Mg 40–70, S 60–110 ppm del elemento), comparada en la forma del encabezado (280 NO₃⁻ ≈ 63 N). El punto (debajo / dentro / arriba) va en cada lectura con número, en solución y pasta. El usuario puede editar mín–máx; «Volver a los de NutriPlant» restaura. Steiner queda solo de lectura. Foliar, pecíolo, savia y extracto 2:1 no tienen franja. Cambiar la muestra no reescribe ppm ni meq. **Login:** una tabla en \`nutriplant_free_ionometro_v1\` (no viaja). **PRO:** varias tablas con título en la cuenta \`profiles.ionometro_seguimientos\`, visibles desde cualquier proyecto; borrar el proyecto no las borra. No es el diseño de solución ni el análisis de laboratorio. Capítulo manual **Seguimiento con ionómetro**.
- ⏱️ **Pulso de riego en hidroponía** (\`hidro-pulso-riego-free.html\`, icono ⏱️ login/dashboard): calcula **L y minutos** del pulso. **1 Contenedor/sustrato:** V (L), % ATD (agua disponible; catálogo coco/perlita/lana… o sustrato propio), % agotamiento permitido, % drenaje (lavado de sales). Ideal: reponer agotamiento de ATD + añadir drenaje. **2 Sistema:** macetas, goteros/maceta, caudal L/h. **Fórmulas:** \`L_neto = V × (ATD%/100) × (agotamiento%/100)\`; \`L_pulso = L_neto ÷ (1 − drenaje%/100)\`; \`min = (L_pulso ÷ (goteros × L/h)) × 60\`; \`L_total = L_pulso × macetas\`. Orientativo (validar drenaje real en campo). Persistencia \`nutriplant_free_hidro_pulso_riego_v1\`. No guarda en el proyecto nube.
- 📊 Distribución nutrimental por etapa (%): calculadora global del dashboard (botón 📊). Extracción total kg/ha por nutriente + reparto % por etapa fenológica → kg/ha por etapa y curvas. **Biblioteca personal** «Mis curvas guardadas» (por usuario, con título); **curva activa** guardada en el proyecto activo. Los datos numéricos llegan al chat en el bloque EXTRACCIÓN POR ETAPA; no recibes la imagen de la gráfica pero sí tablas y números para interpretar.
- 🧬 **Atlas de Aminoácidos Vegetales** (login/dashboard): biblioteca interactiva de los 20 aminoácidos proteinogénicos. Cada tarjeta incluye nombre, L-alpha (glicina no quiral), abreviaturas, fórmula, peso molecular, familia química, rutas vegetales, función fisiológica, beneficios agronómicos, fenología, estrés, precursores, categorías funcionales, evidencia Alta/Media/Baja y bibliografía base. Filtros: estrés, fenología, formulación nutricional, categoría funcional y evidencia. Modelo 3D con PubChem/3Dmol si hay conexión. Fuentes criterio: PubChem, KEGG, PlantCyc, Taiz/Zeiger, BMBP, Marschner y artículos. No recomendar dosis ni prometer efecto de campo solo por la ruta metabólica; depende de cultivo, fuente, dosis, mezcla, vía, estado nutricional, ambiente y validación.
- 🌤️ **Pronóstico agroclimático** (login/dashboard, icono 🌤️; URL \`/pronosticoclimatico/\`): herramienta gratuita de lectura climática por punto (mapa/GPS/coords) + Kc (manual o FAO). Muestra ~7 d histórico + ~7 d pronóstico: T mín/máx, HR, rocío, Rad máx W/m², VPD mín/máx, ETo, ETc (= ETo×Kc), lluvia; gráfica con horas VPD por bandas (&lt;0.5 / 0.5–1.5 / &gt;1.5) + lluvia/ETo/ETc. **No es** la pestaña Clima del proyecto ni el VPD 🌡️ ni las Ventanas de aplicación foliar 🍃. La consulta gratis no crea alerta automática. Desde la herramienta se puede **solicitar alerta agroclimática semanal** (1 predio/persona): folio WhatsApp → revisión admin → si se aprueba, correo dominical 17:00 zona del predio con enlace personal (\`?token=\`) a reporte + PDF. Cambios permanentes de Kc/coords: WhatsApp/admin (no autosave al explorar el mapa en modo personal). Distinto de suscripción NutriPlant PRO ($49/5 meses).
- 🍃 **Ventanas de Aplicación Foliar** (login/dashboard, icono 🍃): **1 zona/lote**. Matriz **24 h** ~3 d (Open-Meteo) T, HR, viento, DPV aire y lluvia. **Sweet spot (muy favorable):** T 15–25 °C, HR 50–80 %, viento 2–8 km/h (en US customary se muestra °F y mph; física interna SI). Banda publicación más amplia T 18–28 / HR &gt;60 / viento 3–12. Semáforo 5 colores; factor limitante. Noche incluida (inversión/rocío). **UI ES/EN** + métrico/US. Persistencia \`nutriplant_free_ventanas_foliar_v1\`. Orientativo; no sustituye etiqueta. **≠** VPD puntual **≠** Pronóstico agroclimático **≠** análisis foliar DOP.
- 🌍 **Huella de carbono de fertilizantes** (login/dashboard, icono 🌍): **referencia global abierta** calibrada vs **Fertilizers Europe (2020)** en productos N (urea, AN, CAN, UAN — promedios regionales DNV). Tres bloques: fabricación + transporte 3 tramos (DESNZ) + N₂O suelo IPCC Tier 1. **Ruta propia por fertilizante** (clic en fila → panel 🏭→🌾). Programa A vs B con **equivalencia ilustrativa en km pick-up mediana 6 cil.** (0,254 kg CO₂e/km DESNZ; km para A, B y diferencia — no compensación). Disponibilidad regional por origen fab. **21 productos** (NK+Mg excluido: mezcla comercial — usar KNO₃ + Mg por separado). Panel calibración FE. ±25–40% fabricación. \`nutriplant_free_fertilizer_carbon_v2\`. T&C §7.
- Las calculadoras gratis del login/dashboard guardan entradas en localStorage del navegador; no sustituyen datos guardados del proyecto del suscriptor.
`;
}

/**
 * Manual fijo: % meq aniones/cationes, triángulos y leyendas N/Cl en NutriPlant.
 * La app usa varios denominadores; el chat debe explicarlos igual que la plataforma.
 */
function getNutriPlantIonicPercentManual() {
  return `
MANUAL % meq / BALANCE IÓNICO (Hidroponía y Fertirriego — siempre aplicar esta lógica al interpretar pantallas, tablas y preguntas del usuario):

A) REGLA GENERAL EN NUTRIPLANT
- Los % NO son todos sobre la misma suma. Hay tres familias de porcentaje:
  1) **Triángulo de aniones** (diagrama amarillo / columna % junto a N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻): cada uno es % sobre la suma **solo** de esos tres meq/L → **N-NO₃⁻ + P + S = 100%**. **Cl⁻ NO entra** al triángulo ni a esa suma del 100%.
  2) **Triángulo de cationes** (diagrama rojo / columna % junto a K⁺, Ca²⁺, Mg²⁺): cada uno es % sobre **K⁺ + Ca²⁺ + Mg²⁺ = 100%**. **N-NH₄⁺ NO entra** al triángulo ni a esa suma del 100%.
  3) **Iones “aparte”**: **N-NH₄⁺** y **Cl⁻** tienen % sobre un total **más amplio** (ver B y C según módulo), mostrados en columna aparte con asterisco o nota.
- **Σ aniones** en leyendas puede incluir Cl (balance iónico total); eso **no** cambia el triángulo N-P-S.
- Pesos equivalentes para meq/L desde ppm elemental (misma app): N-NO₃⁻ y N-NH₄⁺ → 14; P-H₂PO₄⁻ → 31 (ppm P); S-SO₄²⁻ → 16 (ppm S); K⁺ 39,1; Ca²⁺ 20,04; Mg²⁺ 12,15; Cl⁻ → 35,45.

B) HIDROPONÍA · Solución nutritiva por etapa (tabla meq/L, % meq, ppm, diagrama ternario)
- El usuario captura **meq/L** por etapa; la app calcula **% meq** y **ppm** del elemento.
- **% meq — aniones del triángulo**: N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻ → cada % = (meq del ion) / (NO₃ + P + SO₄ en meq/L) × 100. Los tres suman 100%. Cl⁻ **no** aparece en esta tabla % meq de etapa (sí puede tener ppm objetivo manual al final).
- **% meq — cationes del triángulo**: K⁺, Ca²⁺, Mg²⁺ → cada % = meq / (K + Ca + Mg) × 100. Los tres suman 100%.
- **% meq — N-NH₄⁺**: % = meq NH₄ / (K + Ca + Mg + NH₄ en meq/L) × 100. **No** está en el triángulo K-Ca-Mg.
- **Diagrama ternario**: solo usa los % del triángulo (aniones N-P-S; cationes K-Ca-Mg). Rangos de referencia NutriPlant (tipo Steiner): aniones N-NO₃⁻ 20–80%, P-H₂PO₄⁻ 1,25–10%, S-SO₄²⁻ 10–70%; cationes K⁺ 10–65%, Ca²⁺ 22,5–62,5%, Mg²⁺ 0,5–40%. Fuera de zona → riesgo de antagonismos/precipitados.
- **N total**: Suma de N (meq/L) = N-NO₃⁻ + N-NH₄⁺ (resumen bajo las tablas).

C) HIDROPONÍA · Cálculo de fertilizantes (bloque tras «Aporte total estimado (ppm)»)
- **Tabla % meq del aporte de fertilizantes**: misma lógica que Solución por etapa (B): aniones triángulo 100% sin Cl; cationes triángulo 100% sin NH₄; NH₄ % sobre K+Ca+Mg+NH₄. Incluye fila meq/L + tabla % meq.
- **Leyenda bajo «Pendiente por cubrir»** (otro criterio — NO confundir con la tabla % meq de etapa):
  · Partición del **N en meq/L**: N-NO₃⁻ % y N-NH₄⁺ % sobre (meq NO₃ + meq NH₄) del aporte.
  · Partición **N-NO₃⁻ + Cl⁻**: % de cada uno sobre (meq NO₃ + meq Cl) — solo fertilizantes, y otra línea **solución final** sumando también ppm del análisis de agua.
  · Conversiones leyenda: N a 14 mg/meq; Cl⁻ a 35,45 mg/meq.
- **Ácido y auto-cálculo:** con análisis vinculado, dosis = mL/m³ × m³ ÷ 1000 → **L** (ácidos líquidos) o **kg** (cítrico polvo = L equiv. × densidad); entra **primero** en tanque **C** (modo producto); aporte elemental (N/P/S según ácido; **cítrico = 0**; nítrico aporta N-NO₃) resta del faltante antes de sales. El usuario también puede fijar **ppm de un elemento** en la celda del nutriente y se calcula el volumen/masa; debajo se muestra cuántos meq/L de alcalinidad (HCO₃⁻+CO₃²⁻) neutralizaría esa dosis. UI: etiqueta «Traer de análisis» + desplegable «Seleccionar análisis…» (al elegir se cargan ppm + dosis de ácido).
- **Extracto de pasta (al final del cálculo, tras aporte total):** «Traer de análisis» desde Análisis → Extracto de pasta. **No resta del faltante** (el agua sí). Compara pasta vs **objetivo**; si pasta > objetivo → bajaría sugerida = (pasta − objetivo) × **f** (f editable: 0,25 / 0,30 / 0,50 u otro 0–1). Steiner (1961) = equilibrio iónico de la solución (meq/L, triángulos); **no** prescribe restar pasta 1:1. Botón **Aplicar sugerencia al objetivo** baja ppm/meq **una vez por análisis** (luego «Permitir aplicar otra vez»); no vuelve a restar la pasta sola. Tras aplicar → revisar fertilizantes / Propuesta automática. Manual: \`analisis-extracto-pasta\` + \`hidroponia-solucion-por-etapa\`.
- **Costos (USD del lote):** costo fila = (kg equivalentes del producto para el volumen) × (precio USD/t ÷ 1000). Líquidos: kg = L × densidad. Sin precio → «—». Costo total = suma de filas.

D) FERTIRRIEGO · Gráficas · Dinámica Nutricional
- Debajo de las curvas: tabla de 2 filas **% fertirriego vs % nutrición granular de base** por elemento (ciclo; no incluye agua; N granular = N total; las dos filas suman 100%).
- Luego Macro resumen iónico (por etapa/semana/mes, con m³/ha de lámina):
- Dos tablas lado a lado: (1) solo fertilizante del programa; (2) fertilizante + **aporte por agua** (Programa de nutrición). El ternario usa la mezcla **con agua**.
- Misma lógica de % que B, con matices Fertirriego:
  · **Triángulo aniones (N-NO₃⁻, P, S)**: % = meq / (NO₃ + P + SO₄) × 100 → suman 100%.
  · **Cl⁻**: % = meq Cl / (NO₃ + P + SO₄ + Cl) × 100 — **sobre aniones totales incluyendo Cl**, pero **Cl no mueve el punto del triángulo** N-P-S.
  · **Triángulo cationes (K, Ca, Mg)**: % = meq / (K + Ca + Mg) × 100.
  · **N-NH₄⁺**: % = meq NH₄ / (K + Ca + Mg + NH₄) × 100 — fuera del triángulo cationes.
- **Aporte por agua** (kg/ha en Programa): el campo se etiqueta **N-NO₃⁻** (no N genérico); en gráficas todo el N del agua se trata como **nitrato** (N-NH₄⁺ del agua = 0). También puede haber Cl⁻ en agua.
- Sin m³/ha de riego en la etapa (capturados en Programa) no hay ppm/meq en gráficas iónicas. Dinámica no vuelve a pedir la lámina; el selector de etapa muestra la del periodo.

E) ERRORES FRECUENTES QUE EL CHAT NO DEBE COMETER
- Decir que «todos los aniones suman 100% incluyendo Cl» en el triángulo (falso: Cl está aparte).
- Decir que «NH₄ entra al triángulo K-Ca-Mg» (falso: NH₄ tiene % sobre catiónico total ampliado).
- Mezclar la leyenda N-NO₃/Cl del cálculo de fertilizantes (hidroponía) con la tabla % meq de solución por etapa.
- Usar % de saturación de CIC del suelo (Enmienda) cuando el usuario pregunta por % meq de solución o fertirriego.

F) CUANDO EL USUARIO PREGUNTE «¿POR QUÉ NO SUMAN 100?» o «¿QUÉ INCLUYE EL %?»
- Identificar pantalla: Hidroponía solución / Hidroponía cálculo / Fertirriego gráficas / Enmienda CIC.
- Nombrar el **denominador exacto** (triángulo N-P-S, triángulo K-Ca-Mg, catiónico total con NH₄, aniones totales con Cl en fertirriego, o partición N/Cl en leyenda hidroponía).
- Si hay datos en «BLOQUES … PANTALLA ACTUAL» o tablas del contexto, citar números del proyecto; si no, explicar la regla NutriPlant sin inventar cifras.
`;
}

/**
 * Manual fijo: meq, cmol, mmol — suelo vs solución/agua (terminología por país).
 */
function getNutriPlantEquivalentsUnitsManual() {
  return `
MANUAL UNIDADES: meq · cmol · mmol (suelo, agua, solución — usar cuando pregunten conversión, CIC, cmol de carga, o unidades del laboratorio):

A) QUÉ USA NUTRIPLANT
- **Suelo / Enmienda / CIC (cationes intercambiables):** **meq/100 g de suelo** en pantalla.
- **Hidroponía, fertirriego (balance iónico), agua de riego:** **meq/L** (y ppm del elemento).
- El chat debe **entender** cuando el usuario dice **cmol**, **cmolc**, **cmol(+)/kg**, **cmol/L** y traducir sin confundir contextos.

B) SUELO — CIC Y CATIONES (misma magnitud, distinta etiqueta)
- **1 meq/100 g = 1 cmolc/kg = 1 cmol(+)/kg** → **misma cifra numérica** (sin multiplicar ni dividir por 10).
- Ejemplos: CIC 15 cmolc/kg → 15 meq/100 g en NutriPlant. K 0,5 cmolc/kg → 0,5 meq/100 g. Ca 9 cmolc/kg → 9 meq/100 g.
- Sinónimos frecuentes en informes: CEC, CIC, T (capacidad de intercambio catiónico), saturación de bases en % sobre esa CIC.
- **cmolc/dm³** (a veces Brasil u otros): **no** asumir automáticamente igual a cmolc/kg; depende de cómo el laboratorio exprese la base (masa vs volumen) y de la densidad aparente. Si el usuario solo tiene cmol/dm³, pedir la unidad exacta del informe o la conversión del lab antes de comparar con NutriPlant (base meq/100 g).
- Conversión meq/100 g → ppm en suelo (NutriPlant): K × 391; Ca × 200,4; Mg × 121,5; Na × 230 (aprox.).

C) SOLUCIÓN, AGUA, EXTRACTOS (factor 10 con cmol/L)
- NutriPlant trabaja en **meq/L** para balance iónico y sumas de aniones/cationes.
- **mmol/L** (iones univalentes K⁺, Na⁺, NO₃⁻, Cl⁻): **1 meq/L = 1 mmol/L** (mismo número).
- **µmol/L (micronutrientes — calculadora gratis ppm/meq en login/dashboard):** Fe, Mn, Zn, B, Cu, Mo usan **µmol/L** en pantalla (no mmol/L). **µmol/L = (ppm elemento ÷ PA) × 1000**; mmol/L = µmol/L ÷ 1000; meq/L = mmol/L × valencia. ppm = mg/L del **elemento**. Mo: forma **MoO₄²⁻**, PA Mo 95,95, valencia 2. Ejemplo: 3 ppm Fe → ≈53,7 µmol/L.
- **cmol(+)/L** o **cmolc/L** (común en agua/solución en varios países): **1 cmol(+)/L = 10 meq/L**.
  · Ejemplo: K **2 cmol/L** = **20 meq/L** = 20 mmol/L de K⁺.
  · Ejemplo: Ca **4 cmol/L** como Ca²⁺ en carga → **40 meq/L** de Ca²⁺ = **20 mmol/L** de ion Ca²⁺ (valencia 2).
- Para pasar datos del usuario a NutriPlant: **meq/L = cmol/L × 10** (carga equivalente).
- Para explicar al usuario en cmol: **cmol/L = meq/L ÷ 10**.

D) NO CONFUNDIR (errores graves del chat)
- **NO** multiplicar por 10 entre meq/100 g y cmolc/kg en **suelo** (son equivalentes 1:1).
- **NO** olvidar el factor **×10** entre **cmol/L** y **meq/L** en **solución/agua**.
- **NO** mezclar **% saturación de CIC** (suelo) con **% meq** del triángulo iónico (hidroponía/fertirriego).
- **NO** usar ppm de suelo y ppm de solución como si fueran lo mismo.

E) CÓMO RESPONDER SI PREGUNTAN «cmol vs meq»
1) Inferir: ¿**suelo** (CIC, intercambiables) o **solución/agua**?
2) **Suelo:** cmolc/kg → mismo número en meq/100 g; ejemplo con su nutriente.
3) **Solución:** cmol/L → ×10 = meq/L; ejemplo numérico.
4) Validar unidad del informe (kg, 100 g, L, dm³) si viene de laboratorio extranjero.
5) Cerrar: «En NutriPlant capturas [meq/100 g | meq/L]; tu valor X cmol equivale a Y en la app.»
`;
}

/** Manual Radar Satelital (NDVI/NDMI + Lectura): siempre disponible en el chat del dashboard. */
function getRadarCultivoManual() {
  return `
RADAR SATELITAL (NDVI / NDMI / NDRE / RGB + relieve DEM + Lectura Satelital) — NutriPlant PRO:
- Módulo del dashboard: **Radar Satelital** (interno Ubicación). Pestañas: Radar del cultivo, Lectura Satelital, Radar Edáfico y Humedad en suelo.
- **Humedad en suelo:** del mismo día del mes anterior hasta hoy. Gráfica hora por hora, humedad volumétrica, referencia de la región en el centro del predio, profundidades 0–1, 1–3, 3–9 y 9–27 cm. Mapas Sentinel-1 debajo, pasada más antigua a la izquierda, cada una con su fecha. Humedad relativa de superficie, distinta de la gráfica. El azul muy claro es menor humedad relativa y el azul fuerte es mayor. Si hay un reservorio descubierto y el agua está quieta, a veces se marca con menor humedad relativa. Estimado satelital de la humedad del suelo a escala de zona. Puede diferir de la medición en un punto y no sustituye la revisión en campo. En inglés la interfaz va en inglés; con método inglés las profundidades se muestran en pulgadas. Créditos: 1 / 2 / 3 según hectáreas, misma bolsa Radar. Descargas guardadas con selector. PDF y admin con la misma estructura. Cuando ya hay una descarga, Radar del cultivo muestra Humedad en suelo en Capa. Al elegir esa capa, el selector de arriba pasa a Humedad guardada y lista esas fechas, la más reciente primero. Sentinel-1 suele volver cada 6 o 12 días según la región.
- Debajo del mapa, Radar del cultivo muestra un resumen en bloques de lo ya generado. Si hay varias imágenes o descargas, el bloque sigue la seleccionada.
- Qué es: imágenes satelitales Pilot Copernicus/Sentinel-2 (~10 m) recortadas al polígono. Capas Sentinel: NDVI (vigor), NDMI (dosel hídrico), NDRE (clorofila/dosel, red edge), RGB (vista natural). Orden: NDVI → NDMI → NDRE → RGB. Las cuatro salen de la **misma pasada** (SCL; **1 fecha**, sin mezclar ni rellenar con otras).
- **Relieve DEM (Pendiente + Altura):** botón «Generar relieve» / «Generate relief» crea **ambas** capas fijas del predio (Copernicus DEM GLO-30 ~30 m). **0 créditos** Radar; no usa Pilot ni fecha Sentinel. Regenerar solo si cambias el polígono. Pendiente (%): crema→café = plano→inclinado; mismo color ≈ misma inclinación (no altura). Altura: azul→ámbar = más bajo→más alto dentro del predio; mismo color ≈ misma altura relativa. Unidades: % (pendiente); m o ft (altura) según sistema de unidades del usuario. En PDF: ambos mapas si hay DEM.
- Colorimetría índices: relativa al predio/fecha (P10–P90). RGB = color natural (no Menor/Mayor): verde ≈ planta; rojo/café ≈ suelo o rastrojo (no “bajo vigor”).
- **Tope: máximo 250 ha**. Si excede: «Radar máximo 250 ha; divide el polígono» (sin gastar crédito).
- **Cómo se arma (Pilot y Lectura):** elige la pasada más clara sobre el predio; **no mediana** entre fechas (así la comparación de vigor dentro del lote no engaña). Guarda si ≥~5% útiles; meta ~100%.
- Pilot: **1 pasada** en **14 → 21 → 30 → 45 d**; ~100% útiles o guarda lo mejor (≥~5%). Costo ≤30 ha=1 · >30=2 · >100=3 (Sentinel; DEM no consume).
- Lectura Satelital: 2–6 periodos; NDVI/NDMI/NDRE + miniaturas RGB; VPD/ET₀/lluvia/riego; **1 pasada**/periodo (la más clara); quincena incompleta → mes (*). Costo fijo 3 (4 si >30 ha). Persistido en location.lecturaSatelital. PDF/admin incluidos.
- Gráfica Lectura: barras VPD en **% de las horas contadas** del periodo (<0.5 / 0.5–1.5 / >1.5). Cada barra llega a 100%. La tabla sigue en horas. El cursor muestra horas y %. La misma gráfica va al PDF y al admin.
- Uso: cruzar índices/RGB/relieve con riego, suelo, foliar, VPD y campo. No causa única por color ni por pendiente sola.
- Límites: mapas relativos al predio; nubes pueden retrasar la fecha Sentinel; DEM ~30 m (no sustituye topografía de precisión); no sustituye análisis de suelo/foliar ni diagnóstico de campo.
`;
}

/** Resumen compacto de hidroponia.cycleProgram para el prompt del chat. */
function summarizeHydroCycleProgramForContext(cp) {
  if (!cp || typeof cp !== 'object' || !Array.isArray(cp.stages) || !cp.stages.length) return '';
  const meqKeys = ['N_NH4', 'N_NO3', 'P', 'S', 'K', 'Ca', 'Mg'];
  const microKeys = ['Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo'];
  const name = String(cp.programName || '').trim();
  const activeId = cp.activeStageId || null;
  let out = '--- PROGRAMA DEL CICLO (hidroponia.cycleProgram; multi-etapa; ≠ Solución por etapa del diseño activo) ---\n';
  if (name) out += `Nombre del programa: ${name}\n`;
  out += `Etapas (${cp.stages.length}): ${cp.stages.map(function (s) { return s.name || s.id || '—'; }).join(', ')}\n`;
  const maxStages = 10;
  cp.stages.slice(0, maxStages).forEach(function (st) {
    const meq = st.meq || {};
    const ppm = st.ppm || {};
    const isActive = activeId && st.id === activeId;
    const meqPart = meqKeys
      .map(function (k) { return (Number(meq[k]) || 0) !== 0 ? `${k}:${Number(meq[k]).toFixed(2)}` : null; })
      .filter(Boolean)
      .join(', ');
    const microPart = microKeys
      .map(function (k) { return (Number(ppm[k]) || 0) !== 0 ? `${k}:${Number(ppm[k]).toFixed(2)}` : null; })
      .filter(Boolean)
      .join(', ');
    const cl = Number(ppm.Cl) || Number(meq.Cl) || 0;
    const ce = Number(st.ce);
    out += `• ${st.name || st.id || 'Etapa'}${isActive ? ' [activa]' : ''}`;
    if (Number.isFinite(ce) && ce > 0) out += ` · CE ~${ce.toFixed(2)}`;
    if (meqPart) out += ` · meq/L ${meqPart}`;
    if (microPart) out += ` · micros ppm ${microPart}`;
    if (cl) out += ` · Cl ${cl.toFixed(1)}`;
    out += '\n';
  });
  if (cp.stages.length > maxStages) out += `… y ${cp.stages.length - maxStages} etapa(s) más.\n`;
  out += 'PDF: sección opcional hydroCycle / «Programa del ciclo». Admin: bloque Programa del ciclo en la ficha del proyecto.\n\n';
  return out;
}

/** Igual que dashboard.js (getSoilIdealByCIC): ppm ideales K, Ca, Mg desde CIC en meq/100g. */
function computeNutriPlantSoilKCaMgIdealPpmFromCic(cic) {
  const c = parseFloat(cic);
  if (isNaN(c) || c <= 0) return null;
  const r = (v) => Math.round(v * 10) / 10;
  return {
    k: r(c * 0.05 * 391),
    ca: r(c * 0.70 * 200.4),
    mg: r(c * 0.13 * 121.5)
  };
}

function normalizeChatExtraccionEtapaState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.nutrients) || !Array.isArray(raw.stages) || !raw.pct || typeof raw.pct !== 'object') return null;
  const nutrients = raw.nutrients.filter(function (n) {
    return n && typeof n.id === 'string' && typeof n.label === 'string';
  }).map(function (n) {
    return { id: n.id, label: n.label, total: Number(n.total) || 0, optional: !!n.optional };
  });
  if (!nutrients.length) return null;
  const stages = raw.stages.map(function (s, i) {
    const txt = String(s || '').trim();
    return txt || ('Etapa ' + (i + 1));
  });
  if (!stages.length) return null;
  const pct = {};
  nutrients.forEach(function (n) {
    const arr = Array.isArray(raw.pct[n.id]) ? raw.pct[n.id].slice(0, stages.length) : [];
    while (arr.length < stages.length) arr.push(0);
    pct[n.id] = arr.map(function (v) { return Math.round((Number(v) || 0) * 10) / 10; });
  });
  return { nutrients: nutrients, stages: stages, pct: pct, updatedAt: Number(raw.updatedAt) || 0 };
}

function chatExtraccionEtapaKgHa(nutrient, stageIndex, state) {
  const total = Number(nutrient.total) || 0;
  const pctArr = (state.pct && state.pct[nutrient.id]) || [];
  const p = (Number(pctArr[stageIndex]) || 0) / 100;
  return Math.round(total * p * 100) / 100;
}

function summarizeChatExtraccionEtapaState(state, label) {
  if (!state) return '';
  const lines = [];
  if (label) lines.push(label);
  const nutrients = state.nutrients || [];
  const stages = state.stages || [];
  const totals = nutrients.map(function (n) {
    return n.label + ':' + (Number(n.total) || 0);
  }).join(', ');
  lines.push('Totales kg/ha (ciclo): ' + totals);
  stages.forEach(function (st, ri) {
    const parts = nutrients.map(function (n) {
      const pctVal = (state.pct[n.id] && state.pct[n.id][ri] != null) ? state.pct[n.id][ri] : 0;
      const kg = chatExtraccionEtapaKgHa(n, ri, state);
      return n.label + ' ' + pctVal + '% (' + kg + ' kg/ha)';
    });
    lines.push('  · ' + st + ': ' + parts.join('; '));
  });
  return lines.join('\n');
}

function parseChatExtraccionPresetsList(bucket) {
  if (!bucket || typeof bucket !== 'object') return [];
  const presetsRaw = Array.isArray(bucket.presets) ? bucket.presets : [];
  const cleaned = [];
  presetsRaw.forEach(function (p, i) {
    if (!p || typeof p.title !== 'string' || typeof p.state !== 'object') return;
    const st = normalizeChatExtraccionEtapaState(p.state);
    if (!st) return;
    cleaned.push({
      id: typeof p.id === 'string' && p.id ? p.id : ('pex_' + i),
      title: String(p.title || 'Sin título').slice(0, 120),
      state: st,
      savedAt: Number(p.savedAt) || 0
    });
  });
  cleaned.sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'es'); });
  return cleaned;
}

function mergeChatExtraccionPresetBuckets(buckets) {
  const merged = { version: 1, updatedAt: 0, presets: [] };
  const seen = {};
  (buckets || []).forEach(function (bucket) {
    if (!bucket || typeof bucket !== 'object') return;
    const ts = Number(bucket.updatedAt) || 0;
    if (ts > merged.updatedAt) merged.updatedAt = ts;
    const list = Array.isArray(bucket.presets) ? bucket.presets : [];
    list.forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      const id = typeof p.id === 'string' && p.id ? p.id : '';
      if (id && seen[id]) return;
      if (id) seen[id] = true;
      merged.presets.push(p);
    });
  });
  return merged;
}

class NutriPlantChat {
  constructor() {
    console.log('🚀 Constructor NutriPlantChat iniciado');
    this.isOpen = false;
    this.isMinimized = false;
    this.messages = [];
    this.apiUrl = (typeof getNutriPlantApiBase !== 'undefined' ? getNutriPlantApiBase() : (window.getNutriPlantApiBase ? window.getNutriPlantApiBase() : 'http://localhost:8000')) + '/api/openai-assistant';
    this.model = 'gpt-6-luna';
    this.contextSnapshot = null;
    this.lastSectionHint = '';
    this.responseStyle = localStorage.getItem('nutriplant-chat-response-style') || 'breve';
    
    console.log('🔧 Inicializando chat...');
    this.init();
  }

  init() {
    console.log('🔧 init() - Buscando elementos del chat...');
    this.setupElements();
    this.bindEvents();
    this.applyChatUiLanguage();
    this.loadChatHistory();
    this.bindContextEvents();
    this.refreshContextSnapshot('init');
    this.updateChatQuotaDisplay();
    this.refreshQuotaFromSupabase();
    // Sin mensaje de bienvenida: el chat permanece en silencio hasta que el usuario escriba (como en Cursor).
  }

  /** Preferencias de idioma / unidades del usuario (NpPrefs). */
  getUserUiPrefs() {
    try {
      if (typeof window !== 'undefined' && window.NpPrefs && typeof window.NpPrefs.get === 'function') {
        return window.NpPrefs.get();
      }
      if (typeof window !== 'undefined' && window.NP_PREFS_BOOTSTRAP) {
        return window.NP_PREFS_BOOTSTRAP;
      }
    } catch (e) { /* ignore */ }
    return { language: 'es', unit_system: 'metric', locale: 'es-MX' };
  }

  chatT(key, params, fallback) {
    try {
      if (typeof window !== 'undefined' && window.NpI18n && typeof window.NpI18n.t === 'function') {
        const translated = window.NpI18n.t(key, params || {});
        if (translated && translated !== key) return translated;
      }
    } catch (e) { /* ignore */ }
    return fallback || key;
  }

  applyChatUiLanguage() {
    const tip = this.panel && this.panel.querySelector('.chat-header-tip');
    if (tip) tip.textContent = this.chatT('chat.header_tip', null, tip.textContent);
    if (this.input) {
      this.input.placeholder = this.chatT('chat.placeholder', null, 'Preguntar a NutriPlant PRO');
    }
    const minimizeBtn = this.panel && this.panel.querySelector('.minimize-btn');
    if (minimizeBtn) minimizeBtn.title = this.chatT('chat.minimize', null, 'Minimizar');
    if (this.chatAttachBtn) this.chatAttachBtn.title = this.chatT('chat.attach', null, 'Adjuntar imagen (máx. 5 MB)');
    if (this.chatImageRemove) this.chatImageRemove.title = this.chatT('chat.remove_image', null, 'Quitar imagen');
    if (this.sendBtn) this.sendBtn.title = this.chatT('chat.send', null, 'Enviar');
    this.updateChatQuotaDisplay();
  }

  setupElements() {
    // Usar elementos existentes en el HTML
    this.bubble = document.getElementById('chatBubble');
    this.panel = document.getElementById('chatPanel');
    this.messagesContainer = document.getElementById('chatMessages');
    this.input = document.getElementById('chatInput');
    this.sendBtn = document.getElementById('chatSendBtn');
    this.chatImageInput = document.getElementById('chatImageInput');
    this.chatImagePreviewWrap = document.getElementById('chatImagePreviewWrap');
    this.chatImagePreview = document.getElementById('chatImagePreview');
    this.chatImageRemove = document.getElementById('chatImageRemove');
    this.chatAttachBtn = document.getElementById('chatAttachBtn');
    this.chatInputArea = document.getElementById('chatInputArea');
    this.pendingImage = null; // { base64, contentType } — 1 imagen por mensaje, máx 5 MB; no se guarda
    if (!this.bubble || !this.panel) {
      console.error('❌ Elementos del chat no encontrados en el HTML');
      return;
    }
    if (this.input) {
      this.input.placeholder = this.chatT('chat.placeholder', null, 'Preguntar a NutriPlant PRO');
    }
    console.log('✅ Elementos del chat encontrados');
  }

  bindEvents() {
    if (!this.bubble || !this.panel) {
      console.error('❌ No se pueden configurar eventos - elementos no encontrados');
      return;
    }
    
    // Botón del chat
    this.bubble.removeAttribute('onclick');
    this.bubble.addEventListener('click', () => {
      console.log('🔘 Click en botón de chat');
      this.toggleChat();
    });

    // Solo botón minimizar (al minimizar se cierra la pestaña; también se cierra con el botón IA/burbuja)
    const minimizeBtn = this.panel.querySelector('.minimize-btn');
    if (minimizeBtn) {
      minimizeBtn.removeAttribute('onclick');
      minimizeBtn.addEventListener('click', () => this.minimizeChat());
    }

    // Input del chat
    if (this.input) {
      this.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.sendMessage();
        }
      });

      this.input.addEventListener('input', () => {
        this.input.style.height = 'auto';
        this.input.style.height = Math.min(this.input.scrollHeight, 100) + 'px';
      });
    }

    // Botón enviar
    if (this.sendBtn) {
      this.sendBtn.addEventListener('click', () => this.sendMessage());
    }

    // Imagen: adjuntar (1 por mensaje, máx 5 MB), arrastrar y soltar
    const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    if (this.chatAttachBtn && this.chatImageInput) {
      this.chatAttachBtn.addEventListener('click', () => this.chatImageInput.click());
    }
    if (this.chatImageInput) {
      this.chatImageInput.addEventListener('change', (e) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        this._handleImageFile(files[0], MAX_IMAGE_BYTES, ALLOWED_TYPES);
        e.target.value = '';
      });
    }
    if (this.chatImageRemove) {
      this.chatImageRemove.addEventListener('click', () => this._clearPendingImage());
    }
    if (this.chatInputArea) {
      this.chatInputArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.chatInputArea.classList.add('drag-over');
      });
      this.chatInputArea.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.chatInputArea.classList.remove('drag-over');
      });
      this.chatInputArea.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.chatInputArea.classList.remove('drag-over');
        const files = e.dataTransfer && e.dataTransfer.files;
        if (!files || files.length === 0) return;
        this._handleImageFile(files[0], MAX_IMAGE_BYTES, ALLOWED_TYPES);
      });
    }

    console.log('✅ Eventos configurados correctamente');
  }

  _handleImageFile(file, maxBytes, allowedTypes) {
    if (!file || !file.type) return;
    if (!allowedTypes.includes(file.type)) {
      this.addMessage('Solo se permiten imágenes JPEG, PNG o WebP. Máx. 5 MB.', 'ai');
      return;
    }
    if (file.size > maxBytes) {
      this.addMessage('La imagen no debe superar 5 MB.', 'ai');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.indexOf('base64,') >= 0 ? dataUrl.split('base64,')[1] : dataUrl;
      this.pendingImage = { base64, contentType: file.type || 'image/jpeg' };
      if (this.chatImagePreview) {
        this.chatImagePreview.innerHTML = '';
        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = 'Vista previa';
        this.chatImagePreview.appendChild(img);
      }
      if (this.chatImagePreviewWrap) this.chatImagePreviewWrap.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  }

  _clearPendingImage() {
    this.pendingImage = null;
    if (this.chatImagePreview) this.chatImagePreview.innerHTML = '';
    if (this.chatImagePreviewWrap) this.chatImagePreviewWrap.style.display = 'none';
    if (this.chatImageInput) this.chatImageInput.value = '';
  }

  bindContextEvents() {
    // Refrescar snapshot cuando cambia proyecto/sección.
    document.addEventListener('np:project-context-updated', () => {
      this.refreshContextSnapshot('project-updated');
    });
    document.addEventListener('np:section-changed', (event) => {
      const section = event && event.detail ? event.detail.section : '';
      const mapped = this.mapSectionToModule(section);
      if (mapped) this.lastSectionHint = mapped;
      this.refreshContextSnapshot('section-changed');
    });
    window.addEventListener('storage', (event) => {
      if (!event || !event.key) return;
      const projectId = this.getCurrentProjectId();
      if (!projectId) return;
      if (event.key === `nutriplant_project_${projectId}` || event.key === 'nutriplant-current-project') {
        this.refreshContextSnapshot('storage-sync');
      }
    });
    window.addEventListener('np:prefs-changed', () => {
      this.applyChatUiLanguage();
    });
  }

  normalizeSectionKey(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  mapSectionToModule(sectionName) {
    const key = this.normalizeSectionKey(sectionName);
    if (!key) return '';
    if (key.includes('inicio')) return 'inicio';
    if (key.includes('enmienda') || key.includes('balance de bases') || key.includes('ajuste de bases')) return 'enmienda';
    if (key.includes('granular')) return 'granular';
    if (key.includes('fertirriego') || key.includes('fertigation')) return 'fertirriego';
    if (key.includes('hidro')) return 'hidroponia';
    if ((key.includes('solucion nutritiva') || key.includes('nutrient solution')) && !key.includes('analisis') && !key.includes('analysis')) return 'hidroponia';
    if (key.includes('clima') || key.includes('vpd') || key.includes('vapor')) return 'clima';
    if (key.includes('analisis') || key === 'suelo' || key === 'extracto' || key === 'pasta' || key === 'agua' || key === 'foliar' || key === 'fruta') return 'analisis';
    if (key.includes('ubicacion') || key.includes('ubicación')) return 'ubicacion';
    if (key.includes('reporte')) return 'reportes';
    return '';
  }

  toggleChat() {
    console.log('🔄 toggleChat() - isOpen:', this.isOpen);
    if (this.isOpen) {
      this.closeChat();
    } else {
      this.openChat();
    }
  }

  openChat() {
    console.log('✅ openChat() - Abriendo chat');
    this.isOpen = true;
    this.isMinimized = false;
    if (this.panel) {
      this.panel.classList.add('open');
      this.panel.style.display = 'flex';
    }
    if (this.bubble) {
      this.bubble.classList.remove('minimized');
    }
    this.refreshQuotaFromSupabase();
    this.updateChatQuotaDisplay();
    if (this.input) {
      this.input.focus();
    }
    this.scrollToBottom();
    if (typeof window.syncNpFabDockActive === 'function') window.syncNpFabDockActive();
  }

  closeChat() {
    console.log('🔒 closeChat() - Cerrando chat');
    this.isOpen = false;
    this.isMinimized = false;
    if (this.panel) {
      this.panel.classList.remove('open');
      this.panel.style.display = 'none';
    }
    if (this.bubble) {
      this.bubble.classList.add('minimized');
    }
    if (typeof window.syncNpFabDockActive === 'function') window.syncNpFabDockActive();
  }

  minimizeChat() {
    console.log('🔽 minimizeChat() - Minimizando chat');
    this.isOpen = false;
    this.isMinimized = true;
    if (this.panel) {
      this.panel.classList.remove('open');
      this.panel.style.display = 'none';
    }
    if (this.bubble) {
      this.bubble.classList.add('minimized');
    }
    if (typeof window.syncNpFabDockActive === 'function') window.syncNpFabDockActive();
  }

  addMessage(content, sender = 'ai') {
    console.log('💬 addMessage() - sender:', sender);
    if (!this.messagesContainer) {
      console.error('❌ messagesContainer no encontrado');
      return;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${sender}`;
    messageDiv.innerHTML = this.formatMessage(content);
    
    this.messagesContainer.appendChild(messageDiv);
    this.scrollToBottom();
    
    // 🔑 Guardar en historial EN MEMORIA (para contexto de conversación)
    this.messages.push({ 
      content, 
      sender, 
      timestamp: new Date().toISOString() 
    });
    
    // 🔑 Guardar en localStorage por proyecto y usuario (persistencia)
    this.saveChatHistory();
  }

  getCurrentProjectId() {
    // Prioridad: helper centralizado + claves nuevas + compatibilidad legacy.
    try {
      if (typeof window.np_getCurrentProjectId === 'function') {
        const pid = String(window.np_getCurrentProjectId() || '').trim();
        if (pid) return pid;
      }
    } catch (e) {}
    return localStorage.getItem('nutriplant_current_project') ||
           localStorage.getItem('nutriplant-current-project') ||
           localStorage.getItem('currentProjectId') ||
           '';
  }

  saveChatHistory() {
    try {
      const projectId = this.getCurrentProjectId();
      const userId = localStorage.getItem('nutriplant_user_id');
      
      if (!userId) return;
      
      if (projectId) {
        // 🔑 Con proyecto: guardar por usuario+proyecto para que cada usuario vea solo su historial
        const chatKey = `nutriplant_chat_${userId}_${projectId}`;
        try {
          localStorage.setItem(chatKey, JSON.stringify({ chat_history: this.messages, updated_at: new Date().toISOString() }));
          console.log(`✅ Historial guardado (usuario+proyecto) - ${this.messages.length} mensajes`);
        } catch (e) { console.warn('⚠️ Error guardando chat:', e); }
        const projectKey = `nutriplant_project_${projectId}`;
        let project = null;
        try {
          const projectData = localStorage.getItem(projectKey);
          if (projectData) project = JSON.parse(projectData);
        } catch (parseError) {
          console.error('❌ Error parseando proyecto local para guardar chat:', parseError);
        }
        // Fallbacks para no dejar el chat solo local en otro equipo.
        if (!project || typeof project !== 'object') {
          try {
            if (typeof window.projectStorage !== 'undefined' && window.projectStorage && typeof window.projectStorage.loadProject === 'function') {
              project = window.projectStorage.loadProject(projectId) || null;
            }
          } catch (e) {}
        }
        if ((!project || typeof project !== 'object') && typeof window.currentProject !== 'undefined' && window.currentProject && String(window.currentProject.id || '') === String(projectId)) {
          project = { ...window.currentProject };
        }
        if (project && typeof project === 'object') {
          try {
            project.chat_history = this.messages;
            project.updated_at = new Date().toISOString();
            project.updatedAt = new Date().toISOString();
            localStorage.setItem(projectKey, JSON.stringify(project));
            if (typeof window.nutriplantSyncProjectToCloud === 'function') {
              try { window.nutriplantSyncProjectToCloud(projectId, project); } catch (err) { console.warn('Sync chat a nube:', err); }
            }
          } catch (saveErr) {
            console.warn('⚠️ No se pudo guardar/sincronizar chat del proyecto:', saveErr);
          }
        } else {
          console.warn('⚠️ Chat de proyecto no sincronizado a nube: no se encontró snapshot de proyecto para', projectId);
        }
      } else {
        // 🔑 Sin proyecto: guardar en el usuario (chat_history_sin_proyecto) para métricas por usuario
        const userKey = `nutriplant_user_${userId}`;
        const userData = localStorage.getItem(userKey);
        if (userData) {
          try {
            const user = JSON.parse(userData);
            user.chat_history_sin_proyecto = this.messages;
            localStorage.setItem(userKey, JSON.stringify(user));
            console.log(`✅ Historial guardado en usuario sin proyecto (${this.messages.length} mensajes)`);
            if (typeof window.nutriplantSyncUserChatNoProjectToCloud === 'function') {
              try { window.nutriplantSyncUserChatNoProjectToCloud(userId, this.messages); } catch (e) { console.warn('Sync chat sin proyecto a nube:', e); }
            }
          } catch (parseError) {
            console.error('❌ Error parseando usuario para guardar chat:', parseError);
          }
        }
      }
    } catch (error) {
      console.warn('⚠️ Error guardando historial de chat:', error);
    }
  }

  async loadChatHistory() {
    try {
      const projectId = this.getCurrentProjectId();
      const userId = localStorage.getItem('nutriplant_user_id');
      const isUuidUser = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(userId || ''));
      
      if (projectId && userId) {
        // 🔑 Con proyecto: cargar por usuario+proyecto para que cada usuario vea solo su historial
        const chatKey = `nutriplant_chat_${userId}_${projectId}`;
        const chatData = localStorage.getItem(chatKey);
        if (chatData) {
          try {
            const parsed = JSON.parse(chatData);
            if (parsed.chat_history && Array.isArray(parsed.chat_history) && parsed.chat_history.length > 0) {
              this.messages = parsed.chat_history;
              console.log(`✅ Historial cargado (usuario+proyecto) - ${this.messages.length} mensajes`);
              this._renderLoadedMessages();
              return;
            }
          } catch (e) { console.warn('⚠️ Error leyendo chat por usuario:', e); }
        }
        const projectKey = `nutriplant_project_${projectId}`;
        const projectData = localStorage.getItem(projectKey);
        if (projectData) {
          try {
            const project = JSON.parse(projectData);
            if (project.chat_history && Array.isArray(project.chat_history) && project.chat_history.length > 0) {
              this.messages = project.chat_history;
              localStorage.setItem(chatKey, JSON.stringify({ chat_history: this.messages, updated_at: new Date().toISOString() }));
              console.log(`✅ Historial migrado a clave por usuario (${this.messages.length} mensajes)`);
              this._renderLoadedMessages();
              return;
            }
          } catch (parseError) { console.error('❌ Error parseando proyecto para cargar chat:', parseError); }
        }
        // 🔑 Cloud fallback (multi-equipo): si local no tiene chat, intentar traer proyecto desde Supabase.
        if (isUuidUser && typeof window.nutriplantSupabaseProjects !== 'undefined' && typeof window.nutriplantSupabaseProjects.fetchProject === 'function') {
          try {
            const cloudProject = await window.nutriplantSupabaseProjects.fetchProject(projectId);
            const cloudChat = cloudProject && Array.isArray(cloudProject.chat_history) ? cloudProject.chat_history : null;
            if (cloudChat && cloudChat.length > 0) {
              this.messages = cloudChat;
              try {
                localStorage.setItem(chatKey, JSON.stringify({ chat_history: cloudChat, updated_at: new Date().toISOString() }));
              } catch (e) {}
              try {
                const projectKey = `nutriplant_project_${projectId}`;
                const rawProject = localStorage.getItem(projectKey);
                const localProject = rawProject ? JSON.parse(rawProject) : { id: projectId };
                localProject.chat_history = cloudChat;
                if (cloudProject.updated_at || cloudProject.updatedAt) {
                  localProject.updated_at = cloudProject.updated_at || cloudProject.updatedAt;
                  localProject.updatedAt = cloudProject.updated_at || cloudProject.updatedAt;
                }
                localStorage.setItem(projectKey, JSON.stringify(localProject));
              } catch (e) {}
              console.log(`☁️ Historial chat cargado desde nube (${cloudChat.length} mensajes)`);
              this._renderLoadedMessages();
              return;
            }
          } catch (cloudErr) {
            console.warn('⚠️ Error cargando chat del proyecto desde nube:', cloudErr);
          }
        }
        this.messages = [];
        this._renderLoadedMessages();
        return;
      }
      
      if (userId) {
        // 🔑 Sin proyecto: cargar del usuario (local + nube si hay)
        const userKey = `nutriplant_user_${userId}`;
        let userData = localStorage.getItem(userKey);
        if (userData) {
          try {
            const user = JSON.parse(userData);
            if (typeof window.nutriplantSupabaseProjects !== 'undefined' && typeof window.nutriplantSupabaseProjects.fetchUserChatNoProject === 'function' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(userId))) {
              const cloudChat = await window.nutriplantSupabaseProjects.fetchUserChatNoProject(userId);
              if (Array.isArray(cloudChat) && cloudChat.length > 0) {
                const local = Array.isArray(user.chat_history_sin_proyecto) ? user.chat_history_sin_proyecto : [];
                if (cloudChat.length >= local.length) {
                  user.chat_history_sin_proyecto = cloudChat;
                  localStorage.setItem(userKey, JSON.stringify(user));
                }
              }
            }
            if (user.chat_history_sin_proyecto && Array.isArray(user.chat_history_sin_proyecto)) {
              this.messages = user.chat_history_sin_proyecto;
              console.log(`✅ Historial cargado (sin proyecto) - ${this.messages.length} mensajes`);
              this._renderLoadedMessages();
              return;
            }
          } catch (parseError) {
            console.warn('⚠️ Error parseando usuario para cargar chat sin proyecto:', parseError);
          }
        }
      }
      
      this.messages = [];
      this._renderLoadedMessages();
    } catch (error) {
      console.warn('⚠️ Error cargando historial de chat:', error);
      this.messages = [];
      this._renderLoadedMessages();
    }
  }

  /** Recarga el historial según el proyecto actual (o chat sin proyecto). Llamar al cambiar de proyecto. */
  refreshForCurrentProject() {
    this.refreshContextSnapshot('project-switch');
    this.loadChatHistory();
    this._renderLoadedMessages();
  }

  _renderLoadedMessages() {
    if (!this.messagesContainer) return;
    this.messagesContainer.innerHTML = '';
    this.messages.forEach(msg => {
      if (!msg.content || !msg.content.includes('¡Hola! Soy tu asistente')) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${msg.sender}`;
        messageDiv.innerHTML = this.formatMessage(msg.content || '');
        this.messagesContainer.appendChild(messageDiv);
      }
    });
    this.scrollToBottom();
  }

  formatMessage(content) {
    // Formato markdown legible para respuestas técnicas.
    let formatted = String(content || '');

    // Convertir LaTeX residual a texto legible (por si la IA aún envía algo en LaTeX).
    formatted = formatted.replace(/\\\[/g, '\n').replace(/\\\]/g, '\n');
    formatted = formatted.replace(/\\times/g, ' × ');
    formatted = formatted.replace(/\\,/g, ' ');
    formatted = formatted.replace(/\\frac\s*\{\s*([^}]*)\s*\}\s*\{\s*([^}]*)\s*\}/g, '($1) / ($2)');
    formatted = formatted.replace(/\\text\s*\{\s*([^}]*)\s*\}/g, '$1');
    formatted = formatted.replace(/\^3\b/g, '³').replace(/\^2\b/g, '²').replace(/\^1\b/g, '¹');
    formatted = formatted.replace(/\{\s*\\\s*\}/g, ' ');

    // Títulos markdown (#, ##, ###) con estilo visual.
    formatted = formatted.replace(/^###\s+(.+)$/gm, '<div style="margin:10px 0 6px 0; color:#0f766e; font-weight:700;">$1</div>');
    formatted = formatted.replace(/^##\s+(.+)$/gm, '<div style="margin:12px 0 8px 0; color:#059669; font-weight:700; font-size:1.02em;">$1</div>');
    formatted = formatted.replace(/^#\s+(.+)$/gm, '<div style="margin:14px 0 8px 0; color:#047857; font-weight:800; font-size:1.06em;">$1</div>');

    // Negritas.
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong style="color: #059669;">$1</strong>');

    // Listas con viñetas y numeradas.
    formatted = formatted.replace(/^- (.*$)/gm, '<div style="margin-left: 16px; margin-bottom: 4px;">• $1</div>');
    formatted = formatted.replace(/^•\s*(.*$)/gm, '<div style="margin-left: 16px; margin-bottom: 4px;">• $1</div>');
    formatted = formatted.replace(/^(\d+)\.\s+(.*$)/gm, '<div style="margin-left: 16px; margin-bottom: 4px;"><strong style="color:#047857;">$1.</strong> $2</div>');

    // Resaltar valores técnicos (números con unidades, incl. coma de miles 1,735.97). Clase para contraste.
    formatted = formatted.replace(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(meq\/100g|meq|ppm|kg\/ha|kg|ha|t\/ha|%|kPa)/g, '<span class="chat-value-highlight">$1 $2</span>');

    // Saltos de línea.
    formatted = formatted.replace(/\n\n/g, '<br><br>');
    formatted = formatted.replace(/\n/g, '<br>');

    return formatted;
  }

  addWelcomeMessage() {
    console.log('👋 Agregando mensaje de bienvenida');
    setTimeout(() => {
      this.addMessage('¡Hola! Soy tu asistente de NutriPlant PRO 🌱\n\n**Puedo ayudarte con:**\n- Análisis de suelos y enmiendas\n- Recomendaciones de fertilización\n- Interpretación de análisis\n- Cálculos nutricionales\n- Manejo agronómico\n\n¿En qué puedo ayudarte hoy?', 'ai');
    }, 500);
  }

  /** Actualiza en el header el texto de cuota por créditos (ej. 240/250). */
  updateChatQuotaDisplay() {
    const el = document.getElementById('chatQuotaDisplay');
    if (!el) return;
    try {
      const userId = localStorage.getItem('nutriplant_user_id');
      if (!userId) { el.style.display = 'none'; return; }
      const userKey = `nutriplant_user_${userId}`;
      const raw = localStorage.getItem(userKey);
      if (!raw) { el.style.display = 'none'; return; }
      const user = JSON.parse(raw);
      let limitRaw = user.chat_limit_monthly;
      const hasAccess = user.subscription_status === 'active' || (user.subscription_status === 'cancelled' && user.cancelled_by_admin !== true && user.next_payment_date && new Date() <= new Date(user.next_payment_date + 'T23:59:59'));
      const isActiveSubscriber = hasAccess;
      if ((limitRaw == null || limitRaw === '' || limitRaw === -1) && isActiveSubscriber) limitRaw = 250;
      const now = new Date();
      const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      let used = user.chat_usage_current_month;
      const usageMonth = user.chat_usage_month || '';
      if (usageMonth !== currentMonth) used = 0;
      used = Number(used) || 0;
      if (limitRaw === -1 || (limitRaw == null || limitRaw === '')) {
        el.textContent = this.chatT('chat.quota_unlimited', null, 'Chat: Ilimitado');
        el.style.display = 'block';
        return;
      }
      const limit = Math.max(0, Number(limitRaw));
      if (limit === 0) { el.style.display = 'none'; return; }
      const remaining = Math.max(0, Math.floor(limit - used));
      el.textContent = this.chatT(
        'chat.quota_monthly',
        { remaining: remaining, limit: Math.floor(limit) },
        `Chat: ${remaining}/${Math.floor(limit)} créditos mensuales`
      );
      el.style.display = 'block';
    } catch (e) {
      el.style.display = 'none';
    }
  }

  /** Refresca límite y uso de créditos desde Supabase (para ver cambios hechos en admin sin cerrar sesión). */
  async refreshQuotaFromSupabase() {
    try {
      const userId = localStorage.getItem('nutriplant_user_id');
      if (!userId) return;
      const client = typeof window.getSupabaseClient === 'function' ? window.getSupabaseClient() : null;
      if (!client) return;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(userId));
      if (!isUuid) return;
      const userKey = `nutriplant_user_${userId}`;
      const raw = localStorage.getItem(userKey);
      if (!raw || !raw.startsWith('{')) return;
      const user = JSON.parse(raw);
      const { data, error } = await client
        .from('profiles')
        .select('chat_limit_monthly, chat_usage_current_month, chat_usage_month')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return;
      user.chat_limit_monthly = data.chat_limit_monthly != null ? data.chat_limit_monthly : null;
      user.chat_usage_current_month = data.chat_usage_current_month != null ? data.chat_usage_current_month : 0;
      user.chat_usage_month = data.chat_usage_month != null ? data.chat_usage_month : null;
      localStorage.setItem(userKey, JSON.stringify(user));
      this.updateChatQuotaDisplay();
    } catch (e) {
      console.warn('⚠️ No se pudo refrescar créditos desde Supabase:', e);
    }
  }

  /** Comprueba si el usuario puede usar el chat (no bloqueado, bajo límite mensual). */
  checkUserChatAllowed(hasImage = false) {
    try {
      const userId = localStorage.getItem('nutriplant_user_id');
      if (!userId) return { allowed: true };
      const userKey = `nutriplant_user_${userId}`;
      const raw = localStorage.getItem(userKey);
      if (!raw) return { allowed: true };
      const user = JSON.parse(raw);
      if (user.chat_blocked === true) return { allowed: false, message: 'El chat con la IA está deshabilitado para tu cuenta. Contacta al administrador si necesitas activarlo.' };
      const hasAccess = user.subscription_status === 'active' || (user.subscription_status === 'cancelled' && user.cancelled_by_admin !== true && user.next_payment_date && new Date() <= new Date(user.next_payment_date + 'T23:59:59'));
      let rawLimit = user.chat_limit_monthly;
      if ((rawLimit == null || rawLimit === '' || rawLimit === -1) && hasAccess) rawLimit = 250;
      if (rawLimit === -1 || rawLimit == null || rawLimit === '') return { allowed: true };
      const limit = parseInt(rawLimit, 10);
      if (limit === 0) return { allowed: false, message: 'No tienes chats disponibles este mes. Contacta al administrador si necesitas activarlo.' };
      if (isNaN(limit) || limit < 0) return { allowed: true };
      const now = new Date();
      const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      let usage = user.chat_usage_current_month || 0;
      const usageMonth = user.chat_usage_month || '';
      if (usageMonth !== currentMonth) { usage = 0; }
      const requiredCredits = hasImage ? 3 : 1;
      if ((usage + requiredCredits) > limit) {
        return {
          allowed: false,
          message: this.chatT(
            'chat.quota_reached',
            null,
            '⚠️ Has alcanzado el límite mensual de créditos. Se renuevan al inicio del próximo mes.'
          )
        };
      }
      return { allowed: true };
    } catch (e) {
      return { allowed: true };
    }
  }

  /** Incrementa uso mensual en créditos (texto=1, web=2, imagen=3). Si creditsUsed viene en la respuesta del backend, se usa ese valor. */
  incrementUserChatUsage(hasImage = false, creditsUsedFromBackend = null) {
    try {
      const userId = localStorage.getItem('nutriplant_user_id');
      if (!userId) return;
      const userKey = `nutriplant_user_${userId}`;
      const raw = localStorage.getItem(userKey);
      if (!raw) return;
      const user = JSON.parse(raw);
      const now = new Date();
      const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      if (user.chat_usage_month !== currentMonth) {
        user.chat_usage_current_month = 0;
        user.chat_usage_month = currentMonth;
      }
      const creditsToAdd = creditsUsedFromBackend != null && creditsUsedFromBackend >= 0
        ? creditsUsedFromBackend
        : (hasImage ? 3 : 1);
      user.chat_usage_current_month = (user.chat_usage_current_month || 0) + creditsToAdd;
      localStorage.setItem(userKey, JSON.stringify(user));
    } catch (e) {
      console.warn('⚠️ Error incrementando uso de chat:', e);
    }
  }

  normalizeRefQuery(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  getNutrientSolutionReferenceCatalog() {
    return {
      steiner: { displayName: 'Steiner', aliases: ['steiner'], meq: { N_NO3: 12.0, N_NH4: 1.0, P: 1.0, S: 7.0, K: 7.0, Ca: 9.0, Mg: 4.0 }, microsPpm: { Fe: 2.0, Mn: 0.55, B: 0.33, Zn: 0.33, Cu: 0.05, Mo: 0.05 } },
      hoagland: { displayName: 'Hoagland', aliases: ['hoagland', 'hoagland arnon'], meq: { N_NO3: 14.0, N_NH4: 1.0, P: 2.0, S: 2.0, K: 6.0, Ca: 8.0, Mg: 2.0 }, microsPpm: { Fe: 2.5, Mn: 0.5, B: 0.5, Zn: 0.05, Cu: 0.02, Mo: 0.05 } },
      knop: { displayName: 'Knop', aliases: ['knop'], meq: { N_NO3: 10.0, N_NH4: 0.0, P: 1.0, S: 3.0, K: 5.0, Ca: 6.0, Mg: 2.0 }, microsPpm: { Fe: 2.0, Mn: 0.5, B: 0.3, Zn: 0.05, Cu: 0.02, Mo: 0.05 } },
      yamazaki: { displayName: 'Yamazaki', aliases: ['yamazaki'], meq: { N_NO3: 13.0, N_NH4: 1.0, P: 1.5, S: 4.5, K: 7.0, Ca: 7.0, Mg: 3.0 }, microsPpm: { Fe: 2.2, Mn: 0.6, B: 0.4, Zn: 0.1, Cu: 0.05, Mo: 0.05 } },
      cooper: { displayName: 'Cooper', aliases: ['cooper'], meq: { N_NO3: 12.0, N_NH4: 0.8, P: 1.3, S: 5.0, K: 6.5, Ca: 8.0, Mg: 3.0 }, microsPpm: { Fe: 2.0, Mn: 0.6, B: 0.35, Zn: 0.08, Cu: 0.05, Mo: 0.05 } },
      sonneveld_straver: { displayName: 'Sonneveld & Straver', aliases: ['sonneveld', 'straver', 'sonneveld straver'], meq: { N_NO3: 13.0, N_NH4: 1.0, P: 1.5, S: 5.5, K: 7.0, Ca: 8.0, Mg: 3.0 }, microsPpm: { Fe: 2.5, Mn: 0.7, B: 0.5, Zn: 0.1, Cu: 0.05, Mo: 0.05 } },
      resh: { displayName: 'Resh', aliases: ['resh'], meq: { N_NO3: 12.0, N_NH4: 0.7, P: 1.2, S: 4.8, K: 6.8, Ca: 7.5, Mg: 2.8 }, microsPpm: { Fe: 2.0, Mn: 0.5, B: 0.3, Zn: 0.08, Cu: 0.05, Mo: 0.05 } },
      savvas: { displayName: 'Savvas', aliases: ['savvas'], meq: { N_NO3: 13.5, N_NH4: 0.8, P: 1.5, S: 5.2, K: 7.2, Ca: 8.3, Mg: 3.0 }, microsPpm: { Fe: 2.5, Mn: 0.6, B: 0.4, Zn: 0.1, Cu: 0.05, Mo: 0.05 } },
      jones: { displayName: 'Jones', aliases: ['jones'], meq: { N_NO3: 12.5, N_NH4: 0.7, P: 1.4, S: 5.0, K: 6.9, Ca: 7.8, Mg: 2.9 }, microsPpm: { Fe: 2.5, Mn: 0.5, B: 0.35, Zn: 0.08, Cu: 0.05, Mo: 0.05 } },
      douglas: { displayName: 'Douglas', aliases: ['douglas'], meq: { N_NO3: 12.0, N_NH4: 0.6, P: 1.2, S: 4.2, K: 6.2, Ca: 7.0, Mg: 2.6 }, microsPpm: { Fe: 2.0, Mn: 0.5, B: 0.3, Zn: 0.08, Cu: 0.03, Mo: 0.05 } }
    };
  }

  getNutrientEqWeights() {
    return { N_NO3: 14.0, N_NH4: 14.0, P: 31.0, S: 16.0, K: 39.1, Ca: 20.04, Mg: 12.15 };
  }

  findNutrientSolutionIdInQuery(message) {
    const q = this.normalizeRefQuery(message);
    const catalog = this.getNutrientSolutionReferenceCatalog();
    const ids = Object.keys(catalog);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const aliases = catalog[id].aliases || [];
      for (let j = 0; j < aliases.length; j++) {
        if (q.includes(this.normalizeRefQuery(aliases[j]))) return id;
      }
    }
    return null;
  }

  shouldHandleNutrientSolutionReferenceQuery(message) {
    const q = this.normalizeRefQuery(message);
    if (!q) return false;
    const asksSolution = /(solucion nutritiva|solucion|nutritiva|meq|ppm|concentracion|concentraciones|valores|composicion|catalogo|lista|referencia)/.test(q);
    const hasKnown = !!this.findNutrientSolutionIdInQuery(q);
    const asksCatalog = /(que soluciones|cuales soluciones|cual es la solucion|catalogo|lista|referencia)/.test(q);
    return asksSolution && (hasKnown || asksCatalog);
  }

  formatNutrientSolutionReference(id) {
    const catalog = this.getNutrientSolutionReferenceCatalog();
    const item = catalog[id];
    if (!item) return '';
    const meq = item.meq || {};
    const eq = this.getNutrientEqWeights();
    const ppm = {
      N_NO3: (meq.N_NO3 || 0) * eq.N_NO3,
      N_NH4: (meq.N_NH4 || 0) * eq.N_NH4,
      N_total: ((meq.N_NO3 || 0) * eq.N_NO3) + ((meq.N_NH4 || 0) * eq.N_NH4),
      P: (meq.P || 0) * eq.P,
      S: (meq.S || 0) * eq.S,
      K: (meq.K || 0) * eq.K,
      Ca: (meq.Ca || 0) * eq.Ca,
      Mg: (meq.Mg || 0) * eq.Mg
    };
    const m = item.microsPpm || {};
    return `**✅ Solución nutritiva ${item.displayName} (referencia precargada en NutriPlant)**

**Macros en meq/L**
- N-NO3: ${(meq.N_NO3 || 0).toFixed(1)}
- N-NH4: ${(meq.N_NH4 || 0).toFixed(1)}
- P (H2PO4): ${(meq.P || 0).toFixed(1)}
- S (SO4): ${(meq.S || 0).toFixed(1)}
- K: ${(meq.K || 0).toFixed(1)}
- Ca: ${(meq.Ca || 0).toFixed(1)}
- Mg: ${(meq.Mg || 0).toFixed(1)}

**Macros en ppm (elementales)**
- N-NO3: ${ppm.N_NO3.toFixed(1)}
- N-NH4: ${ppm.N_NH4.toFixed(1)}
- N total: ${ppm.N_total.toFixed(1)}
- P: ${ppm.P.toFixed(1)}
- S: ${ppm.S.toFixed(1)}
- K: ${ppm.K.toFixed(1)}
- Ca: ${ppm.Ca.toFixed(1)}
- Mg: ${ppm.Mg.toFixed(1)}

**Micros en ppm**
- Fe: ${(m.Fe || 0).toFixed(2)}
- Mn: ${(m.Mn || 0).toFixed(2)}
- B: ${(m.B || 0).toFixed(2)}
- Zn: ${(m.Zn || 0).toFixed(2)}
- Cu: ${(m.Cu || 0).toFixed(2)}
- Mo: ${(m.Mo || 0).toFixed(2)}`;
  }

  getNutrientSolutionCatalogResponse() {
    const catalog = this.getNutrientSolutionReferenceCatalog();
    const names = Object.keys(catalog).map((id) => `- ${catalog[id].displayName}`).join('\n');
    return `**📚 Soluciones nutritivas de referencia precargadas**

${names}

Pídeme cualquiera por nombre y te doy concentraciones exactas en meq/L y ppm.
Ejemplo: **"dame la solución Steiner"** o **"Hoagland en meq y ppm"**.`;
  }

  async sendMessage() {
    const message = (this.input && this.input.value) ? this.input.value.trim() : '';
    const hasImage = this.pendingImage != null;
    if (!message && !hasImage) return;

    const check = this.checkUserChatAllowed(hasImage);
    if (!check.allowed) {
      this.addMessage(check.message || 'No puedes usar el chat en este momento.', 'ai');
      return;
    }

    const displayText = message || (hasImage ? '[Imagen]' : '');
    console.log('📤 Enviando mensaje:', displayText, hasImage ? '+ 1 imagen' : '');
    
    // Agregar mensaje del usuario (texto y/o imagen)
    this.addMessage(displayText, 'user');
    this.input.value = '';
    if (this.input) this.input.style.height = 'auto';
    const imageToSend = this.pendingImage;
    this._clearPendingImage();

    // Respuesta local prioritaria para referencias de soluciones nutritivas (evita variaciones del modelo).
    if (!imageToSend && this.shouldHandleNutrientSolutionReferenceQuery(message)) {
      const specificId = this.findNutrientSolutionIdInQuery(message);
      this.addMessage(specificId ? this.formatNutrientSolutionReference(specificId) : this.getNutrientSolutionCatalogResponse(), 'ai');
      return;
    }

    // Mostrar indicador de "escribiendo..."
    const typingDiv = document.createElement('div');
    typingDiv.className = 'chat-message ai typing-indicator';
    typingDiv.innerHTML = '<span>●</span><span>●</span><span>●</span>';
    typingDiv.id = 'typing-indicator';
    this.messagesContainer.appendChild(typingDiv);
    this.scrollToBottom();

    try {
      this.refreshContextSnapshot('before-send');
      const response = await this.callOpenAI(message || '', imageToSend);
      
      const indicator = document.getElementById('typing-indicator');
      if (indicator) indicator.remove();
      
      const creditsUsed = this._lastCreditsUsed != null ? this._lastCreditsUsed : (hasImage ? 3 : 1);
      this.incrementUserChatUsage(hasImage, creditsUsed);
      this._lastCreditsUsed = null;
      this.updateChatQuotaDisplay();
      this.addMessage(response, 'ai');
    } catch (error) {
      console.error('❌ Error al obtener respuesta de IA:', error);
      
      // Remover indicador de "escribiendo..."
      const indicator = document.getElementById('typing-indicator');
      if (indicator) indicator.remove();
      
      // Mostrar mensaje de error amigable
      this.addMessage('Lo siento, hubo un error al conectar con la IA. Por favor, intenta de nuevo.', 'ai');
    }
  }

  getModuleFocusedManual(module) {
    const base = {
      inicio: `
- Inicio es la pantalla central de NutriPlant PRO: muestra los proyectos del usuario (tarjetas) y desde aquí se crea, abre, edita, duplica o elimina un proyecto. El proyecto activo (el que se abre) es el que se usa en todas las pestañas del dashboard.
- Cómo crear un proyecto (pasos para explicar al usuario): (1) En la barra superior, pulsar el botón "+ Nuevo NutriPlant". (2) Se crea una nueva tarjeta o se abre el formulario de nuevo proyecto; el usuario debe completar al menos el nombre y, si desea, cultivo, variedad y campo/sector. (3) Guardar el proyecto; a partir de ahí ese proyecto queda en la lista y puede abrirlo para trabajar. Si el usuario no tiene proyectos aún, guíalo a usar "+ Nuevo NutriPlant" para crear el primero y opcionalmente indicar que después de crearlo puede "Abrir" para empezar a llenar Ubicación, Enmienda, etc.
- Acciones en cada tarjeta de proyecto: Abrir (carga ese proyecto como activo y permite usar las pestañas Ubicación, Enmienda, Nutrición Granular, Fertirriego, Solución Nutritiva / Hidroponía, Análisis, VPD, Reportes); Editar (cambiar nombre, cultivo, variedad, campo/sector); Duplicar (copia del proyecto, útil para variantes o nueva temporada); Eliminar (borra el proyecto y sus reportes en la nube si está conectado).
- Arquitectura NutriPlant PRO (para explicar cómo interactuar): Inicio = centro de proyectos. Una vez que el usuario abre un proyecto, la barra de pestañas permite ir a: Ubicación (polígono del predio), Enmienda (CIC y enmiendas cálcicas), Nutrición Granular (requerimiento + programa aplicaciones), Fertirriego (requerimiento + programa por semanas/meses + gráficas), Solución Nutritiva / Hidroponía (mismo módulo, tag hidroponia: solución por etapa + cálculo de fertilizantes), Análisis (suelo, foliar, agua, solución nutritiva de laboratorio, extracto de pasta, fruta), VPD (calculadoras déficit de presión de vapor), Reportes (generar PDF). En la barra superior del dashboard hay además calculadoras globales: 💧 Diseño de solución nutritiva (didáctico), ⏱️ Pulso de riego en hidroponía, 🔗 Interacciones y movilidad nutrimental, 🫧 Agua en suelo y textura (simulador de humedecimiento), 🌧️ Lámina de riego, 📈 Rendimiento hídrico (ISH), 🍃 Ventanas de Aplicación Foliar, 🎯 Uniformidad de riego, 🧂 Solubilidad e índice salino (ver MANUAL CALCULADORAS PRO). Cada pestaña trabaja con los datos del proyecto activo; no hay que crear proyecto por cada pestaña. Si preguntan "por dónde empiezo", sugiere: crear/abrir proyecto en Inicio → luego Ubicación si tendrá mapa, Enmienda si tiene análisis de suelo, o la pestaña que corresponda a su objetivo (granular, fertirriego, hidroponía, etc.).`,
      enmienda: `
- Enmienda usa los datos del "Análisis de Suelo Inicial" (cationes y CIC en **meq/100g**, equivalentes a **cmol_c/kg** misma cifra; también pH, densidad aparente, profundidad). En pantalla el botón se llama **Balance de Bases**. Si el usuario dice "balance de bases", "ajuste de bases" o "ajuste de CIC", es ESTA pestaña (saturación de cationes K, Ca, Mg, Na, H, Al). NO confundir con la pestaña Análisis de Suelo (reportes kg/ha): son orígenes distintos; el usuario puede tener valores diferentes entre este bloque y los reportes de esa pestaña.
- Lógica de % de cada catión: % catión = (meq del catión / CIC total) × 100. Rangos de referencia NutriPlant: K 3–7%, Ca 65–75%, Mg 10–15%, Na <1%. Con eso se evalúa si el suelo está bajo, alto o en rango.
- Ajuste en meq: la calculadora obtiene "meq a ajustar" = valor ideal − valor actual (por catión). NutriPlant SUGIERE esos valores (ideales según CIC); el usuario PUEDE MODIFICAR los campos "meq a ajustar" (K, Ca, Mg, H, Na, Al) antes de calcular. El asistente recibe en contexto los valores actuales de meq a ajustar (sugeridos o editados por el usuario) y los usa para interpretar.
- Enmiendas disponibles: el asistente ve la tabla de enmiendas (nombre, %K, %Ca, %Mg, %SO4 y cuál está seleccionada). Si el usuario edita una enmienda o agrega una nueva personalizada a su catálogo, eso se refleja en "Enmiendas Disponibles" y en "Enmiendas personalizadas"; el chat debe notarlo y usar esos datos.
- % suelo explorado por raíces: fracción del volumen de suelo (en %) que las raíces exploran; la dosis de enmienda (kg/ha) se reparte en ese volumen. Concepto: depende de profundidad, densidad aparente y tipo de cultivo; con pH, densidad y profundidad del proyecto el asistente puede dar retroalimentación o sugerencias si el usuario pregunta.
- Resultado del cálculo: el asistente ve la enmienda seleccionada, los valores usados para el cálculo (meq a ajustar, % suelo explorado) y los resultados obtenidos: tipo de enmienda, cantidad (kg/ha), aportes (p. ej. Ca²⁺, SO₄²⁻). Priorizar la línea "Resultado en pantalla (prioridad alta)" cuando exista.
- Regla de signo: meq a ajustar >0 subir ese catión; <0 bajar. Priorizar correcciones que reducen riesgos de Na alto y desbalance catiónico.`,
      fertirriego: `
- Fertirriego tiene tres subsecciones y la información está relacionada entre sí: (1) Requerimiento Nutricional: tabla con Extracción por tonelada (kg/ton), Extracción total (kg/ha), Ajuste por niveles en suelo, Eficiencia (%), Requerimiento real (kg/ha). Debajo, **Zona de equilibrio iónico** (tablita aparte, 3 columnas): Zona (aniones N-P-S / cationes K-Ca-Mg) · % meq del **requerimiento real** vs rangos fijos · ventana kg/ha o lb/acre para editar ese nutriente dejando los otros fijos (o «No cierra»). Apoyo para armar el programa; **no va en PDF**. Los % de rango no cambian con idioma ni unidades; el % actual y la ventana kg sí se mueven si cambia extracción, suelo, eficiencia o rendimiento. Cultivo y rendimiento objetivo definen la extracción; misma lógica que granular. Debajo: **Distribución objetivo** — tabla **solo % por etapa** (no muestra kg/ha: el requerimiento, el agua y el granular ya se ven aparte; las dosis salen al elaborar el programa). **Sugerir %** coloca una curva según las etapas elegidas y busca zona de equilibrio iónico en triángulos N-P-S y K-Ca-Mg. (2) Programa de Nutrición: programa por semanas o por meses (el usuario elige la unidad de tiempo); fertilizantes/materias y dosis; aporte del programa y **aporte por agua** (kg/ha; el N del agua se etiqueta **N-NO₃⁻** y en gráficas iónicas se trata como nitrato); total (programa + agua). (3) Gráficas: curvas de aporte por etapa **y** tabla de ciclo **% fertirriego vs % nutrición granular de base** por elemento (sin agua; N granular es N total). Debajo: Macro resumen iónico + diagrama ternario por etapa (requiere m³/ha de lámina). Relación: Requerimiento = meta; Distribución = % objetivo; Programa = aportes; Gráficas = comparación, origen del aporte y balance iónico.
- **Sugerir % · perfiles objetivo (meq % triángulo, aniones N-P-S / cationes K-Ca-Mg).** El usuario elige las etapas (no hay 9 fijas). Cada fila toma el perfil de esa fenología; si se repite (p. ej. varios Llenado), entra desde la etapa anterior y avanza hasta el perfil de esa etapa. Con muchos meses repetidos, el % sigue pintando esa tendencia. El % suma 100 % del requerimiento real. I en rampa suave (no baja vegetativo→flor): veg 14 → preflor 15 → flor 16 → amarre 17 → llenado 18. K y Ca se sostienen (Ca ~50 hasta preflor/flor; K alza ligera); Mg cede un poco en flor. **Zn y B** altos hasta amarre y bajan en llenado (como P); Fe/Mn/Cu/Mo/Si siguen el tamaño de etapa. Brotación 46/8/46 · 28/52/20. Establecimiento 48/8/44 · 30/52/18. Vegetativo 56/6/38 · 32/50/18. Prefloración 52/7/41 · 34/50/16. Floración 50/6/44 · 36/49/15. Amarre 48/5/47 · 38/47/15. Llenado 46/4/50 · 44/39/17. Maduración 40/4/56 · 52/32/16. Cosecha 34/4/62 · 50/32/18. Si el ciclo es muy N-alto, el ternario queda cerca del ciclo. Rangos Steiner: N 20–80, P 1.25–10, S 10–70, K 10–65, Ca 22.5–62.5, Mg 0.5–40.
- **Gráficas · % meq y ternario** (ver MANUAL % meq / BALANCE IÓNICO): dos tablas (solo fertilizante vs fertilizante+agua). Triángulo aniones: N-NO₃⁻ + P + S = 100% (Cl⁻ aparte, % sobre NO₃+P+S+Cl). Triángulo cationes: K+Ca+Mg = 100% (NH₄⁺ aparte, % sobre K+Ca+Mg+NH₄). El ternario en pantalla usa fertilizante+agua.
- En Fertirriego y en Granular la plataforma permite cambiar entre modo óxido (P₂O₅, K₂O, CaO, MgO, SO₄...) y modo elemental (P, K, Ca, Mg, S...); los valores y etiquetas que ves en contexto corresponden al modo en que el usuario tiene guardado el proyecto. En Fertirriego el programa puede ser por semana o por mes; el asistente recibe en contexto la unidad de tiempo (semana/mes) y el modo (óxido/elemental), además de semanas/meses, fertilizantes y aporte total del programa.
- En Fertirriego el usuario puede agregar cultivos personalizados y fertilizantes/materias personalizados; esos corresponden a la pestaña Fertirriego (cada módulo tiene su propia pestaña). El asistente recibe en contexto las semanas o meses, fertilizantes y aporte total del programa (kg/ha por nutriente), así que ve los resultados del programa de fertirriego.
- **Aporte por agua · UI:** etiqueta «Traer de análisis» + desplegable «Seleccionar análisis…» (al elegir un reporte de Análisis → Agua se cargan kg/ha y la leyenda de ácido). Los kg/ha del agua en Programa = ppm × lámina total del ciclo (suma de etapas); si aún no hay lámina, usa el volumen de referencia del análisis. El ácido del programa = mL/m³ × lámina de cada etapa (L/ha); al elaborar el programa entra primero y su N/P/S resta del faltante. Sin análisis en el proyecto, el desplegable avisa «Sin análisis de agua…».
- **Costos (obligatorio):** precio canónico **USD/t métrica** por material (perfil/overrides; solubles compartidos con Hidroponía). Por columna: kg producto/ha = suma de dosis (si líquido: L/ha × densidad) → costo = kg/ha × (USD/t ÷ 1000) → total programa en **USD/ha** (o USD/acre en US customary). Sin precio → 0 / «—». No inventar precios de mercado.
- Contrastar requerimiento por extracción vs aporte real del suelo y agua. Validar semanas/meses, materiales y concentración para evitar sobredosis.`,
      granular: `
- Granular tiene dos subsecciones y la información está relacionada entre sí: (1) Requerimiento Nutricional: tabla con Extracción por tonelada (kg/ton), Extracción total (kg/ha), Ajuste por niveles en suelo, Eficiencia (%), Requerimiento real (kg/ha). Cultivo y rendimiento objetivo definen la extracción; la lógica es extracción total = extracción/ton × rendimiento; requerimiento real considera ajuste y eficiencia. (2) Programa: aplicaciones con dosis (kg/ha) y materiales (fertilizantes). La plataforma permite ver y trabajar en modo óxido (P₂O₅, K₂O, CaO, MgO...) o modo elemental (P, K, Ca, Mg...); los valores en contexto reflejan el modo del usuario. Cultivos y fertilizantes pueden ser predefinidos o personalizados; los que el usuario agrega corresponden a la pestaña Nutrición Granular (cada módulo tiene su propia pestaña). Relación: el Requerimiento define la meta (kg/ha por nutriente); el Programa son las aplicaciones (dosis y materiales) que deben cubrir esa meta. La eficiencia (%) y el ajuste por niveles en suelo son valores que el usuario configura en NutriPlant; el chat los ve en contexto (bloque del proyecto) y aporta en base a la lógica de NutriPlant usando esos valores — no son reglas fijas, sino lo que el usuario tiene definido en su proyecto. El asistente recibe en contexto la lista de aplicaciones granulares (título, dosis kg/ha, materiales), así que ve los resultados del programa de nutrición granular.
- **Costos (obligatorio):** por material en una aplicación, kg producto/ha = dosis kg/ha × (% TM del material ÷ 100); costo = kg/ha × (precio USD/t ÷ 1000). Total aplicación / programa en **USD/ha** (USD/acre si US customary). Precio desde catálogo/overrides del usuario; sin precio → «—». No inventar precios.
- Contrastar plan de K/Ca/Mg contra diagnóstico de suelo para evitar excesos.`,
      hidroponia: `
- Hidroponía (en menú Proyecto se llama **Solución Nutritiva**; mismo módulo, tag interno **hidroponia** — no es un tag nuevo) tiene **dos subsecciones** en la pestaña + un **Programa del ciclo** aparte: (1) Solución por etapa: etapas, meq/L, **tabla % meq**, ppm, diagrama ternario; N total = N-NO₃⁻ + N-NH₄⁺. Catálogo de soluciones (Steiner/Hoagland/… + propias); botón vacío «Elegir» abre el catálogo. (2) Cálculo de fertilizantes: objetivo (ppm), análisis de agua (ppm), requerimiento = objetivo − agua; volumen (m³), tanque (L), inyección (L/m³); fertilizantes, dosis, tanques A–E, **meq/L + % meq del aporte** y leyenda N/Cl. (3) **Programa del ciclo** (botón en Solución Nutritiva → modal \`hidro-solucion-free\`): plan multi-etapa del cultivo (meq/ppm por fase, gráficas, catálogo); se persiste en **\`hidroponia.cycleProgram\`**; se ve en admin; en Reportes PDF se puede marcar la sección **Programa del ciclo** (\`hydroCycle\`) — **no** sustituye ni es lo mismo que «Solución por etapa» del diseño activo.
- No confundir con **Análisis → Solución Nutritiva** (🧪, reportes de laboratorio). Esta pestaña de Proyecto es diseño/cálculo; el análisis de lab es otra subpestaña.
- **% meq — reglas NutriPlant** (detalle en MANUAL % meq / BALANCE IÓNICO): (a) Triángulo aniones: N-NO₃⁻ + P-H₂PO₄⁻ + S-SO₄²⁻ = 100% — **sin Cl⁻**. (b) Triángulo cationes: K⁺ + Ca²⁺ + Mg²⁺ = 100% — **sin N-NH₄⁺**. (c) N-NH₄⁺: % sobre (K+Ca+Mg+NH₄). (d) En cálculo de fertilizantes hay además leyenda N-NO₃/NH₄ y N-NO₃/Cl sobre meq/L (distinto denominador que la tabla de etapa).
- Orden de nutrientes en pantalla (macros → micros → Cl⁻ al final): N-NH₄⁺, N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻, K⁺, Ca²⁺, Mg²⁺, Fe, Mn, B, Zn, Cu, Mo, **Cl⁻**. Cl⁻ no entra al triángulo ni al 100% aniónico del triángulo; sí al requerimiento y aportes (KCl, etc.).
- Análisis de agua: etiqueta **«Traer de análisis»** + desplegable **«Seleccionar análisis…»**. Al elegir un reporte de Análisis → Agua se cargan ppm (macros, micros, Cl⁻) y la dosis de ácido; se restan del objetivo. N-NH₄⁺ y Mo del agua suelen quedar en 0 si el análisis no los trae.
- **Extracto de pasta en Cálculo de fertilizantes (obligatorio si preguntan):** al final del cálculo, «Traer de análisis» desde Extracto de pasta. **No resta** como el agua. Diff = pasta − objetivo; bajaría = exceso × f (f editable). **Aplicar sugerencia** → baja el objetivo 1× por análisis; no doble-resta. Steiner = equilibrio iónico, no fórmula de resta 1:1 de pasta. Tras aplicar, recalcular ferts.
- **Leyenda de ácido y volumen (obligatorio):** (1) ácidos del análisis / catálogo NutriPlant: **HNO₃ 55%** (11,6 meq/mL; **aporta N-NO₃**; líquido → UI en **mL/m³ y L**), H₂SO₄ 98% (36,7; aporta S; líquido), H₃PO₄ 75% (12,0) o 85% (14,6; aporta P; líquido), **Ácido Cítrico Anhidro 99.5%** (**polvo soluble**; 25,9 meq/mL; C₆H₈O₇ triprótico; densidad ~1,665 kg/L solo para equivalencia; **solo acidifica — no aporta N, P ni K**; UI primaria en **g/m³ o kg** métrico / **oz o lb** US customary; mL/L solo como *equiv. vol.*); (2) meq necesarios = (HCO₃⁻ + CO₃²⁻) − residual (defecto 1 meq/L); (3) mL/m³ = meq × 1000 / meqPerMl; (4) L o kg del m³ del análisis y del volumen de hidroponía; (5) aviso si m³ coinciden (~0,01); (6) revisar dosis. Misma lógica en **Análisis → Agua**, **acondicionamiento gratis 💦**, **admin**, **PDF** (EN + US units si aplica).
- **Ácido en el cálculo:** L del campo de producto = totales para el volumen hidro (no solo mL/m³). Al elegir ácido o al auto-calcular: modo producto, **tanque C**, aporte N/P/S del ácido (densidad × %) resta del faltante. IDs compartidos con Análisis → Agua.
- **Propuesta automática** (reemplaza filas): orden tipico — (0) ácido C primero → (1) nitrato Ca A (Ca) → (2) MAP/MKP B → (3) NKS B → (4) nitrato Mg A → (5) SOP B → (5b) nitrato de amonio B por N-NO₃ restante, sin pasar el NH₄ que falte → (6) sulfato amonio B → (7) sulfato Mg / S → (8) micros B. El S a menudo queda ligeramente sobre/bajo al cerrar con sulfatos.
- Catálogo solubles: precargado + personalizado (% elemental + precio); **solubles personalizados se comparten** con Fertirriego (mismos IDs). Catálogo de soluciones nutritivas aparte.
- Fórmulas: requerimiento = objetivo − agua − aporte ácido ya restado en totales; aporte ppm = Σ(dosis × %/100); kg sólido = dosis_ppm × m³ ÷ 1000; L líquido = kg ÷ densidad o productTotalL; concentrado = m³ × L/m³; recargas = techo(concentrado ÷ tanque_L).
- **Costos (USD del lote, no USD/ha):** costo fila = kg eq × (USD/t ÷ 1000); total = suma. Precio desde material personalizado / overrides (sincronizados con ferti). Sin precio → «—».
- Validar equilibrio y compatibilidad de mezclas (antagonismos, precipitados, solubilidad — ver calculadora 🧂).`,
      analisis: `
- Análisis agrupa varias subpestañas: Análisis de Suelo, Solución Nutritiva, Extracto de Pasta, Agua, Foliar (DOP), Fruta (ICC). Análisis de Suelo: panel "Reportes en este proyecto" con "+ Agregar análisis"; cada reporte tiene título, fecha, Eliminar, y secciones: Propiedades físicas (densidad aparente, etc.), pH y salinidad, Fertilidad del suelo, Cationes intercambiables y CIC. Los datos de suelo se usan en Enmienda (CIC/cationes).
- Extractor PDF de suelo: densidad aparente también viene abreviada en labs MX («Dens. Aparente», «¹Dens. Aparente», DA, Dap). El ¹/1 es nota al pie, no el valor; el número real va con g/cm³ (ej. 1.32). Si el valor extraído no queda entre 0.8 y 1.4 g/cm³ (o no aparece), la plataforma pone 1 y el usuario lo puede editar.
- Fertilidad del suelo (lógica que el chat debe entender): El usuario ingresa valores de laboratorio (Nivel) y la plataforma muestra Ideal (referencia) y kg/ha (diferencia). En kg/ha solo se considera el suelo que las raíces aprovechan en la profundidad indicada. Un ppm de P/micros/B no es universal: hay que conocer el extractante (selectores en la cabecera). Valores ideales: (1) K, Ca y Mg: desde la CIC del mismo análisis (sección Cationes), meq ideal = CIC × fracción (K 5 %, Mg 13 %, Ca 70 %) y ppm = meq × factor (K ×391, Mg ×121,5, Ca ×200,4). No dependen del extractante de P/micros. (2) P: Bray 40, Olsen 25, Merich 40. (3) Fe/Mn/Zn/Cu: un selector DTPA 20/20/3/1,5 o Merich 50/20/3/2 (Otro no pisa). (4) B: agua caliente 1 o Merich 1,2 (Otro no pisa; B no va con DTPA). (5) Resto (MO, N-NO3, Na, S, Mo, Al): referencias generales. Al cambiar método la app pisa esos ideales; el usuario puede editarlos (se guardan en el reporte). No compares extractantes distintos 1:1. Cálculo kg/ha: factor = 0,1 × profundidad (cm) × densidad aparente (g/cm³) × (% suelo explorado / 100); kg/ha = (nivel − ideal) × factor; negativo = déficit, positivo = exceso. Profundidad del lab arranca en 20 cm y es editable; los 30 cm son de Balance de Bases. Superficie considerada arranca en 100 % y es editable. Suficiencia % = nivel / ideal × 100. Factor considerado este ciclo: 10 % si la suficiencia es ≥ 50 %; 5 % si es menor. Diferencia considerada = kg/ha × factor/100. Negativo = corregir este ciclo; positivo = aporte potencial del suelo. MO, Na y Al no llevan ese factor. Granular y fertirriego usan la diferencia considerada. Si pregunta de dónde salen los ideales: fórmula CIC para K/Ca/Mg + defaults por método para P/micros/B; si la fila Ideal difiere, usar lo guardado en pantalla.
- Cationes intercambiables y CIC: **meq/100g** (= **cmol_c/kg**, mismo número; carga catiónica por masa de suelo). Ca, Mg, K, Na, Al, H; CIC = suma. Saturación (%) = (meq catión / CIC) × 100. Ideal de saturación (pastilla bajo cada %): Ca 65–75, Mg 10–15, K 3–7, Na 0–1, Al 0–1, H 0–10. Relaciones entre cationes (desde meq): Ca/Mg = 6, Mg/K = 3.5, (Ca+Mg)/K = 18, Ca/K = 14 — pastilla «id.» bajo cada cálculo; semáforo ±5 % de esa referencia. Comparar análisis del mismo proyecto: cada reporte es una columna; macros y micros en línea; % saturación CIC en barras; pH, físicos, cationes y relaciones en tabla. Mismo criterio en comparar, admin y PDF. En fertilidad, el ideal en ppm de K, Ca y Mg se calcula con la CIC y objetivos fijos K 5 %, Mg 13 %, Ca 70 % más factores meq→ppm. Botón "Recargar valores ideales de referencia" aplica ideales generales y recalcula K, Ca, Mg desde CIC si existe.
- Solución Nutritiva (lógica que el chat debe entender): Cada reporte tiene valores de análisis (nivel/resultado en meq/L y ppm), una columna **% meq** junto a meq (catión/suma de cationes; anión/suma de aniones; todos los iones de la tabla; ≠ triángulo Steiner) y fila **Total** = Σ meq del grupo + 100, rangos de referencia (ej. Ca 140–220, Mg 40–70, K 180–300, SO4 60–110, PO4 30–60, NO3 140–200 ppm; micronutrientes Fe 1.5–3, Mn 0.3–1, etc.) y una columna Ideal editable por el usuario. El usuario puede dejar el ideal vacío o definir su propio valor ideal por parámetro (distinto al rango de referencia). Diferencia = valor actual (nivel) − ideal; se muestra en la tabla: (−) falta (por debajo del ideal), (+) exceso (por encima del ideal). Semáforo: si Ideal está vacío, la luz es vs la franja Ref.; si el usuario llena Ideal, la luz es vs ese número (±10 % verde, como DOP). Ejemplo: nivel 79 e ideal 80 = verde, aunque Ref. sea 180–300. El chat debe ver tanto los valores que tiene el usuario como los ideales (los que haya guardado el usuario o referencia) e interpretar la diferencia para apoyar el diagnóstico y ajustes del programa de nutrición.
- Extracto de Pasta (lógica que el chat debe entender): Igual que Solución Nutritiva: cada reporte tiene nivel (meq/L y ppm), **% meq** junto a meq (mismo criterio: % del total de cationes / % del total de aniones; fila Total = Σ meq + 100), rangos de referencia (Ca 150–220, Mg 40–70, K 200–300, Na &lt;50, NO3 150–200, PO4 30–60, SO4 60–110, Cl &lt;70, HCO3 &lt;120, CO3 0 ppm; micronutrientes con ref.) e Ideal editable por el usuario. Diferencia = nivel − ideal; (−) falta, (+) exceso. Semáforo: vacío → vs Ref.; con Ideal → ±10 % de ese número (79 vs 80 = verde aunque Ref. sea 200–300). El usuario puede agregar o cambiar ideales por parámetro; el chat debe usar los valores e ideales que tenga el reporte (por defecto o añadidos por el usuario) y entender la lógica de la diferencia para interpretar déficits y excesos. Además hay ratios (NO3/K, K/Ca, K/Mg, Ca/Mg, Ca/Na) con rangos ideales de referencia.
- **Extracto de pasta ↔ Hidroponía (Cálculo):** no confundir con restar agua. En Cálculo de fertilizantes se puede traer el extracto al final: referencia de rizósfera vs objetivo; si pasta &gt; objetivo sugiere (pasta − objetivo) × f (f editable 25/30/50 % u otro). Botón Aplicar baja el objetivo una vez por análisis. Steiner guía equilibrio iónico de la solución, no resta 1:1 de pasta. Manual público: capítulos extracto de pasta + hidroponía solución por etapa.
- Análisis de Agua: lista "Reportes en este proyecto" y "+ Agregar análisis"; por reporte: volumen de referencia (Fertirriego = lámina total del ciclo; Hidroponía = m³ de solución o agua a inyectar), título, fecha, Eliminar. Secciones: CE/RAS/pH, Cationes, Aniones, Micronutrimentos, Ácido para neutralizar. Conversión meq/L ↔ ppm automática; uso del agua en Fertirriego e Hidroponía para restar aporte del agua del requerimiento.
- Análisis de Agua — RAS / SAR (obligatorio si preguntan la fórmula): En NutriPlant el campo RAS es un valor que el usuario ingresa a mano; la plataforma NO lo calcula automáticamente desde Na/Ca/Mg. La fórmula estándar de riego (RAS = SAR, Sodium Adsorption Ratio) con cationes en meq/L es: RAS = Na⁺ / √((Ca²⁺ + Mg²⁺)/2). Usar siempre Na, Ca y Mg en las mismas unidades (meq/L), que es como están en la tabla de cationes del análisis. No inventar otra fórmula. Interpretación orientativa (literatura general, depende de suelo y cultivo): RAS &lt; 3 suele considerarse bajo riesgo de sodio; 3–6 moderado; &gt;6–8 riesgo alto — son guías, no reglas fijas.
- Análisis de Agua — Aporte del agua (lógica que el chat debe entender): Los valores del agua se ingresan en meq/L y ppm (conversión automática). El campo de volumen de referencia: Fertirriego = lámina total del ciclo (m³/ha); Hidroponía = m³ de solución o agua a inyectar. Las tablas kg del reporte usan ese volumen (kg = ppm × m³ / 1000). En Fertirriego → Programa, al traer el análisis, los kg/ha usan la suma de láminas por etapa si ya están capturadas (si no, el volumen del análisis). Cationes Ca, Mg, Na, K → kg elemento y kg CaO, MgO, K₂O, Na₂O según factores de conversión (ej. Ca→CaO ×1.399, Mg→MgO ×1.658, K→K₂O ×1.205); aniones SO4→kg S, PO4→kg P, NO3→kg N (en forma elemental); micronutrientes B, Fe, Mn, Cu, Zn (ppm) → kg elemento = ppm × m³ / 1000. Así el usuario ve cuánto aporta el agua en macro y micro en modo elemental u óxido como en el resto de la plataforma.
- Análisis de Agua — Ácido para neutralizar (lógica que el chat debe entender): (1) Residual objetivo (meq/L): "colchón" de alcalinidad; defecto 1 meq/L. (2) Meq/L ácido = (HCO₃⁻ + CO₃²⁻) − residual; si ≤ 0, no hace falta ácido. (3) Ácidos: Nítrico 55% (11.6 meq/mL, aporta N-NO₃, **líquido → UI mL/m³ y L**), Sulfúrico 98% (36.7), Fosfórico 75%/85% (12.0/14.6), **Cítrico Anhidro 99.5%** (25.9 meq/mL; **polvo soluble**; solo acidifica, sin N/P/K; **UI primaria g/m³ o kg** métrico / **oz o lb** US; mL/L solo *equiv. vol.*; densidad ~1.665 kg/L para esa equivalencia). Misma regla en herramienta gratis 💦 acondicionamiento, admin y PDF. (4) Cálculo interno: meq/m³ = meq/L×1000; mL/m³ = meq/m³÷meqPerMl; L = mL/m³×m³/1000; kg polvo = L×densidad. (5) Hidroponía «Traer de análisis»: misma dosis; cítrico en fila de producto en **kg** (tanque C).
- Análisis Foliar (DOP): lista "Reportes en este proyecto" y "+ Agregar análisis"; por reporte: título, fecha, Eliminar. El chat ve los valores que el usuario ingresa: resultado del laboratorio (macros en % MS: N, P, K, Ca, Mg, S; micros en ppm: Fe, Mn, Zn, Cu, B, Mo), los óptimos (por defecto o editados por el usuario, guardados por análisis) y el DOP % resultante. Debajo del DOP hay Relaciones nutrimentales (N/K, N/P, N/S, Ca/K, K/Mg, Ca/Mg, K/(Ca+Mg), P/Zn, Fe/Mn, Ca/B): real = resultados, ideal = óptimos del mismo análisis (si editan un óptimo, la ideal se recalcula). En P/Zn y Ca/B el macro (% MS) se pasa a ppm (×10 000). Desviación = ((real − ideal) / ideal) × 100; misma regla visual que DOP. No hay ideales de relación aparte: salen de los óptimos. En Comparar análisis, macros/micros se grafican como velas: eje Y = % del óptimo de ESA columna (no un óptimo compartido); franja verde = DOP ±10 % (90–110 %); punto = valor lab. En las tablas, óp./id. = el de esa columna. Igual en admin y PDF.
- DOP (Diagnosis and Recommendation Integrated System): DOP = ((Valor − Óptimo) / Óptimo) × 100. Indica en porcentaje cuánto se desvía el resultado del óptimo: negativo = por debajo del óptimo (déficit), positivo = por encima (exceso). Sirve para evaluar niveles nutrimentales en el cultivo y apoyar la toma de decisiones (correcciones, ajustes al programa de fertilización, priorización de nutrientes a reforzar o reducir). Regla de interpretación en NutriPlant: 🟢 |DOP| ≤ 10% óptimo; 🔶 10–25% atención; 🟠 25–50% deficiencia o exceso marcado; 🔴 &gt;50% muy bajo o muy alto. Si el usuario ha editado los óptimos en un análisis, el chat puede notarlo (en contexto aparecen "opt" y el DOP calculado con ese óptimo) y aportar criterio técnico cuando consulte (por ejemplo explicar el significado del DOP, sugerir ajustes o cruzar con suelo/programa).
- Análisis de Fruta (ICC): lista "Reportes en este proyecto" y "+ Agregar análisis"; por reporte el chat ve los valores que el usuario ingresa (resultado de laboratorio), los óptimos (por defecto o editados por el usuario, guardados por análisis) y el ICC % resultante. Secciones: (1) Macronutrientes en fruta (%): N, P, K, Ca, Mg, S — Resultado, Óptimo editable, ICC y Estado; (2) Micronutrientes (ppm): Fe, Mn, Zn, Cu, B, Mo — Resultado, Óptimo editable, ICC y Estado; (3) Calidad de fruta: Materia Seca (%), °Brix, Firmeza (kg/cm²), Acidez titulable (%) — Resultado, Óptimo editable, ICC y Estado; (4) Calcio en fruta (mg/100 g MF): Ca total, % Ca soluble, % Ca ligado, % Ca insoluble — Resultado, Óptimo editable, Estado (semáforo). Regla visual: 🟢 |ICC| ≤ 10% | 🟡 10–25% | 🟠 25–50% | 🔴 &gt;50%. Si el usuario modifica un valor óptimo, el chat puede notarlo (en contexto aparecen "opt" e ICC con ese óptimo) y dar criterio técnico.
- **Comparar análisis (tabla y gráficas):** en cada subpestaña de Análisis, si hay varios reportes, aparece el bloque «Comparar análisis (tabla y gráficas)» / «Compare analyses (table and charts)». Cada columna = un análisis (se activa/desactiva). Tablas por bloque de parámetros; gráficas solo donde aplica (ej. suelo: macros, micros, % CIC; pH/físicos suelen ser solo tabla). Foliar: velas en % del óptimo de esa columna; franja DOP ±10 %; punto = lab; óp./id. por columna. El mismo bloque se incluye en **admin y Reportes PDF**. El chat debe saber que el usuario puede comparar histórico en pantalla y en PDF; al interpretar foliar, cada nutriente contra el óptimo de ese reporte, no contra un óptimo único.
- ICC (Índice Comparativo de Calidad): mismo método que DOP pero aplicado a fruta para interpretar niveles o resultados de análisis de fruta. ICC = ((Valor − Óptimo) / Óptimo) × 100. Indica en % la desviación respecto al óptimo (negativo = por debajo, positivo = por encima). Sirve para evaluar calidad nutrimental y organoléptica de la fruta y apoyar decisiones (manejo poscosecha, ajustes de fertilización o calcio, priorización de correcciones).
- Parámetros de calidad de fruta: Materia Seca (%), °Brix (sólidos solubles), Firmeza (kg/cm²), Acidez titulable (%). Reflejan madurez, sabor y conservación; el chat debe interpretarlos junto con los nutrientes y el calcio.
- Calcio en fruta — valor agronómico para calidad poscosecha: el chat debe dominar este tema técnico. (1) Ca total (mg/100 g MF): contenido total de calcio en fruta. (2) % Ca soluble: fracción en forma iónica o fácilmente disponible; asociada a estabilidad de membranas y pared celular; bajo Ca soluble puede relacionarse con mayor susceptibilidad a desórdenes y ablandamiento. (3) % Ca ligado: calcio unido a pectinas y otros componentes de pared (forma menos disponible que el soluble pero estructuralmente importante). (4) % Ca insoluble: incluye calcio precipitado como oxalato de calcio, carbonatos o unido a fitato; esta fracción no está disponible para funciones celulares; alto % de Ca insoluble (ej. oxalato) puede indicar que buena parte del Ca total no contribuye a la firmeza ni a la reducción de desórdenes (bitter pit, podredumbres). En conjunto, una buena calidad poscosecha suele asociarse a Ca total adecuado y una proporción favorable de Ca soluble/ligado respecto a insoluble; el chat debe interpretar los valores del análisis (resultado vs óptimo) y el estado semáforo para aportar criterio sobre manejo de calcio y calidad de fruta. Integrar análisis foliar, suelo y fruta en diagnóstico.`,
      vpd: `
- Relación Ubicación ↔ VPD: los datos de clima en la pestaña VPD se obtienen para la ubicación del predio (centro del polígono definido en la pestaña Ubicación). "Obtener del Clima" y la "Serie VPD por Rango" usan esas coordenadas; si el usuario no tiene polígono en Ubicación, esas funciones no están disponibles hasta que lo defina. El chat debe entender esta dependencia y explicarla al usuario.
- Déficit de Presión de Vapor (VPD): VPD = presión de saturación a T_hoja − presión real de vapor. Afecta transpiración, absorción de Ca y estrés. Rangos típicos: 0.4–1.2 kPa óptimo según especie; &lt;0.3 riesgo edema; &gt;1.5 estrés hídrico. Cruza VPD con nutrición/riego para timing y riesgo de fitotoxicidad.
- Calculadora Ambiental Simple: Temperatura del Aire (°C) y Humedad Relativa (%). El usuario puede (1) pulsar "Obtener del Clima" (trae temp y humedad desde la ubicación del predio) o (2) ingresar los valores manualmente. Luego "Calcular VPD"; resultados VPD (kPa) y HD (g/m³). Los valores guardados (temp, humedad, VPD) son los que el usuario usó o obtuvo; el chat debe interpretar esos datos cuando estén en contexto.
- Serie VPD por Rango: el usuario elige vista Hora, Diario, Semanal, Mensual o Un año, fecha inicio y fin, y descarga una tabla de valores VPD para ese rango en la ubicación del predio. Esas tablas se pueden guardar (series guardadas); el chat debe entender si el contexto indica "por día", "por semana" o "por mes" y los valores VPD y fechas de cada serie guardada. En Diario, Semanal, Mensual y Un año la gráfica de barras muestra el **% de horas** de cada zona VPD sobre las horas contadas de esa barra. Cada barra llega a 100%, así un día, semana o mes corto se compara con uno largo. La tabla sigue en horas. Un año agrupa por mes, de hoy menos 1 año hasta hoy. Vista Hora sigue siendo la curva hora a hora. La misma gráfica de porcentaje va al PDF y al panel admin.
- Calculadora Avanzada: además de Temperatura del Aire (°C) y Humedad Relativa (%), usa uno de dos modos: (1) Temperatura de Hoja: el usuario ingresa la temperatura de la hoja (°C) directamente; o (2) Radiación Solar: el usuario ingresa la radiación solar (W/m²) y la plataforma calcula la temperatura de la hoja a partir de ella. Con temp aire, humedad y temp hoja se calcula el VPD. El chat debe entender esta lógica para explicar al usuario o responder consultas sobre la calculadora avanzada.
- Historial: se guardan cálculos ambientales y avanzados (fecha, VPD kPa, HD, etc.). Interpreta los datos guardados y las series de rangos cuando el usuario consulte.
- Subpestaña Lluvia y ET₀: tablas mensuales de precipitación y ET₀ FAO (Open-Meteo en el centro del polígono; botón «Actualizar»). Incluye la **Calculadora de balance hídrico** (cálculo rápido para riego).
- Calculadora de balance hídrico (Clima → Lluvia y ET₀): estimación rápida de déficit y balance para 1, 7 o 30 días. Fórmulas: ETc = ETo × Kc; déficit climático = ETo − lluvia; déficit cultivo = ETc − lluvia; **balance m³ = déficit m³ cultivo − riego m³ en franja** (entrada de riego **solo m³** en franja regada; mm de lámina en resultados). Conversión: 1 mm sobre X ha = X × 10 m³. Déficit en mm sobre ha cultivo; si ha regada &lt; ha cultivo, los mm se concentran en franja (sub-línea «↳ en franja regada»); m³ totales no se dividen (ej. 90 m³ = 9 mm ref. cultivo 1 ha = 15 mm en franja 0,6 ha). Bloque **🪨 Referencia almacén suelo** lee m³ hasta CC desde herramienta Agua en suelo (\`nutriplant_bridge_soil_water_v1\`) — complementa, no sustituye riego aplicado. ETo/lluvia satélite o manual; macrotúnel = lluvia 0. Kc manual (tabla FAO consulta). % raíces sugiere franja, no altera déficit ETc. Tablas Kc y % suelo explorado por sistema; Criterio NutriPlant. Estimar %: Conversor magnitudes (copa circular o cama/banda). Datos en climateAnalysis.irrigationQuickCalc. Nota: no considera almacenamiento en suelo en el balance ETc (salvo bloque puente 🪨), escurrimiento, drenaje ni lixiviación; validar en campo.
- Subpestaña **Rendimiento hídrico (ISH)** (Clima, después de Lluvia/Riego): \`ISH = 100×[1−Σ Déficit/ΣETc]\` semanal (máx. 52). Misma física que la herramienta gratis 📈. Criterio FAO: solo baja si faltó agua vs ETc; el exceso se muestra como drenaje y no resta. ET₀/lluvia satélite o manual; Kc sync; riego mm↔m³/ha + % efectivo; opcional traer riego de Lluvia/Riego si periodo = 7 d. Curva de techo por agua (solo baja con el déficit). Persistencia \`climateAnalysis.ish\`. **≠** balance de periodo (m³ a aplicar).`,
      ubicacion: `
- Radar Satelital (interno Ubicación): el usuario define el predio dibujando puntos en el mapa (polígono). El asistente recibe en contexto: número de vértices del polígono, superficie/área (ha o m²), perímetro (m) y coordenadas (centro del polígono o referencia). Si no hay polígono aún, se indica "sin polígono definido" y se puede guiar al usuario a ir a Radar Satelital y dibujar los puntos en el mapa. Necesario para la calculadora ambiental de VPD ("Obtener del Clima" usa el centro del polígono), Radar NDVI y reportes PDF.
- Pestaña 1 — Polígono / capas (Pilot + relieve): Sentinel-2. Ventana **14 → 21 → 30 → 45 d**; **1 escena** (la más clara + SCL, sin mediana); ~100% o guarda lo mejor (≥~5%). Capas: NDVI, NDMI, NDRE, RGB (misma generación). RGB: verde≈planta, rojo/café≈suelo. **Relieve DEM:** «Generar relieve» → Pendiente (%) + Altura (m/ft) Copernicus DEM ~30 m, **0 créditos**, capas fijas del predio (regenerar si movés el polígono). Mismo color en pendiente ≈ misma inclinación (no altura); mismo color en altura ≈ misma elevación relativa. **Máx. 250 ha**.
- Pestaña 2 — Lectura Satelital: histórico 2–6 periodos con NDVI/NDMI/NDRE/RGB, VPD, ET₀, lluvia y riego. **1 pasada**/periodo (la más clara; sin mediana ni relleno). Gráfica VPD: barras en % de las horas contadas; cada barra llega a 100%. La tabla sigue en horas. Costo fijo 3 (4 si >30 ha). Mismo tope 250 ha.
- Si el contexto trae última imagen/fecha/historial, Lectura o relieve DEM, puedes explicar el estado Radar. No diagnosticar causa única solo con índices o pendiente: cruzar con riego, suelo, foliar, plagas, drenaje, VPD y recorrido en campo.`,
      reportes: `
- Reportes: esta pestaña sirve para generar y gestionar reportes PDF del proyecto actual. Cómo generar un reporte: (1) El usuario pulsa el botón "Generar Nuevo Reporte PDF" (en la pestaña Reportes o desde la sección de enmiendas). (2) Se abre un modal donde debe seleccionar las secciones o pestañas que quiere incluir en el reporte: Ubicación, Enmiendas, Nutrición granular, Fertirriego, Solución Nutritiva (Hidroponía), Clima (VPD, lluvia, ET₀), Análisis. (3) El usuario marca (selecciona) las que desee y confirma; se genera el PDF con solo esas secciones. (4) El reporte aparece en la lista; cada uno tiene Descargar (PDF) y Eliminar. Los reportes se guardan en el proyecto y se sincronizan a la nube si está conectado. Si incluye Análisis y hay varios reportes del mismo tipo, el PDF lleva **tablas comparativas + gráficas** (bloque Comparar análisis) además del detalle. Si hay relieve DEM generado, la sección Ubicación muestra mapas de altura y pendiente. El chat debe entender esta lógica para explicar al usuario cómo hacerlo: ir a Reportes → "Generar Nuevo Reporte PDF" → en el modal elegir qué secciones incluir → generar.`,
      general: `
- NutriPlant PRO: responder con base en datos del proyecto activo y criterio agronómico técnico.
- Diferenciar siempre hechos del proyecto vs conocimiento general.
- Calculadoras globales en barra del dashboard (cualquier pestaña): 💧 Diseño de solución nutritiva (didáctico), ⏱️ Pulso de riego en hidroponía (V×ATD×agotamiento÷(1−drenaje); macetas/goteros → L y min), 🔗 Interacciones y movilidad, 🫧 Agua en suelo y textura (3 pestañas incl. simulador de humedecimiento), 🌧️ Lámina de riego y balance hídrico, 📈 Rendimiento hídrico (ISH), 🍃 Ventanas de Aplicación Foliar (1 lote, matriz horaria T/HR/viento/DPV/lluvia; UI ES/EN + °C/°F y km/h/mph), 🎯 Uniformidad de riego (lotes + DU/CU/EU; UI ES/EN + métrico/US), 🧂 Solubilidad e índice salino — ver MANUAL CALCULADORAS PRO.
- Radar NDVI/NDMI/relieve DEM (Ubicación): ver MANUAL RADAR DEL CULTIVO y bloque "RADAR DEL CULTIVO" en datos del proyecto.`
    };
    return base[module] || base.general;
  }

  /**
   * Obtiene solo los datos del usuario actual necesarios para personalizar el chat (nombre y profesión).
   * No expone email ni teléfono. Se usa únicamente el perfil del usuario logueado en esta sesión.
   */
  getCurrentUserProfileForChat() {
    const userId = localStorage.getItem('nutriplant_user_id');
    if (!userId) return null;
    try {
      const userKey = `nutriplant_user_${userId}`;
      const raw = localStorage.getItem(userKey);
      if (!raw) return null;
      const profile = JSON.parse(raw);
      const fullName = (profile.name || profile.fullName || '').trim();
      const displayName = fullName ? fullName.split(/\s+/)[0] : 'Usuario';
      const profession = (profile.profession || '').trim();
      return { displayName, profession: profession || null };
    } catch (e) {
      return null;
    }
  }

  applyHardGuardrailsToResponse(content, snapshot, isCalculationQuestion) {
    let safeContent = String(content || '');
    if (!snapshot || !snapshot.projectData) return safeContent;

    const adj = snapshot.projectData?.soilAnalysis?.adjustments || {};
    const ini = snapshot.projectData?.soilAnalysis?.initial || {};
    const cic = Number(ini.cic) || (Number(ini.k || 0) + Number(ini.ca || 0) + Number(ini.mg || 0) + Number(ini.na || 0) + Number(ini.h || 0) + Number(ini.al || 0));
    const kPct = cic > 0 ? ((Number(ini.k) || 0) / cic) * 100 : null;
    const caPct = cic > 0 ? ((Number(ini.ca) || 0) / cic) * 100 : null;
    const mgPct = cic > 0 ? ((Number(ini.mg) || 0) / cic) * 100 : null;

    const asksIncreaseK = /subir\s+k|aumentar\s+k|incrementar\s+k/i.test(safeContent) && !/no\s+(subir|aumentar|incrementar)\s+k/i.test(safeContent);
    const asksIncreaseCa = /subir\s+ca|aumentar\s+ca|incrementar\s+ca/i.test(safeContent) && !/no\s+(subir|aumentar|incrementar)\s+ca/i.test(safeContent);
    const asksIncreaseMg = /subir\s+mg|aumentar\s+mg|incrementar\s+mg/i.test(safeContent) && !/no\s+(subir|aumentar|incrementar)\s+mg/i.test(safeContent);

    const contradictsK = asksIncreaseK && ((Number(adj.k) < 0) || (kPct != null && kPct > 7));
    const contradictsCa = asksIncreaseCa && ((Number(adj.ca) < 0) || (caPct != null && caPct > 75));
    const contradictsMg = asksIncreaseMg && ((Number(adj.mg) < 0) || (mgPct != null && mgPct > 15));

    if (contradictsK || contradictsCa || contradictsMg) {
      safeContent += `\n\n## Corrección automática de coherencia\nSe detectó una contradicción entre recomendación y cálculo del proyecto. Se debe respetar la regla: ajuste negativo o valor sobre rango implica NO aumentar ese elemento.`;
    }

    return safeContent;
  }

  async callOpenAI(userMessage, imageData) {
    console.log('🤖 Llamando al backend de IA...', imageData ? '(con imagen)' : '');
    // Siempre refrescar contexto al enviar para incluir los valores más recientes (guardados y pantalla actual)
    this.refreshContextSnapshot('call-openai');
    await this.ensureExtraccionEtapaLibraryCached();

    const snapshot = this.contextSnapshot || this.getUnifiedProjectSnapshot();
    const context = this.getProjectContext();
    const moduleManual = this.getModuleFocusedManual(snapshot.module);
    const calculatorsManual = getNutriPlantCalculatorsManual();
    const radarManual = getRadarCultivoManual();
    const ionicPercentManual = getNutriPlantIonicPercentManual();
    const equivalentsUnitsManual = getNutriPlantEquivalentsUnitsManual();
    const modeGuidance = this.buildInteractionModeGuidance(userMessage);
    const isCalculationQuestion = this.isCalculationOrLogicQuestion(userMessage);

    const uiPrefs = this.getUserUiPrefs();
    const replyLanguage = uiPrefs.language === 'en' ? 'English' : 'Español';
    const unitSystem = uiPrefs.unit_system === 'us_customary' ? 'us_customary' : 'metric';
    const unitSystemLabel = unitSystem === 'us_customary'
      ? 'US customary (lb/acre, acres, gal, inches, °F when relevant)'
      : 'metric / SI (kg/ha, ha, m³, mm, °C when relevant)';

    const systemPrompt = `Eres el ASISTENTE EXPERTO de NutriPlant PRO. Tu objetivo es ayudar a tomar mejores decisiones agronómicas con base en datos reales del proyecto activo.

IDIOMA Y SISTEMA DE UNIDADES DEL USUARIO (obligatorio):
- Idioma de interfaz preferido: ${replyLanguage} (código: ${uiPrefs.language || 'es'}).
- Sistema de unidades preferido: ${unitSystemLabel} (código: ${unitSystem}).
- Responde SIEMPRE en ${replyLanguage}: mensajes, explicaciones, recomendaciones y narración de fórmulas. Si el usuario escribe en otro idioma, entiéndelo, pero responde en ${replyLanguage} salvo que pida explícitamente cambiar de idioma.
- Cuando des dosis de campo, áreas, volúmenes de riego, rendimientos o clima, presenta los números en el sistema preferido (${unitSystem}). Si ayuda la claridad, puedes añadir el equivalente SI entre paréntesis.
- Entiende cálculos en CUALQUIER sistema: lb/acre, acres, gallons, inches, °F, kg/ha, ha, m³, mm, °C, etc. Interpreta, convierte si hace falta y responde en el sistema preferido (salvo que el usuario pida unidades concretas).
- Datos del proyecto en el contexto suelen estar en SI canónico (kg/ha, ha, m³, mm, °C). Al citarlos al usuario en conversación de campo, conviértelos al sistema preferido.
- Las herramientas gratis 🍃 Ventanas de Aplicación Foliar y 🎯 Uniformidad de riego siguen el idioma y el sistema de unidades del perfil: T/viento en °C·km/h o °F·mph; lámina/marco/dosis/presión EU en métrico o US customary. La física interna permanece SI.
- NO conviertas a imperial las unidades de laboratorio/solución: meq/L, ppm, %, meq/100g (= cmol_c/kg), µmol/L, CE (dS/m), RAS, DOP, etc. Esas se mantienen.

CONTEXTO DE CONOCIMIENTO (qué tienes tú vs qué te pasamos):
- TU CONOCIMIENTO (no hace falta que te lo den): Agronomía, nutrición vegetal, CIC, meq/L, ppm, rangos ideales, antagonismos, fórmulas (óxido/elemental, conversiones), diagnósticos integrados, mejores prácticas. Eso ya lo dominas por tu entrenamiento.
- LO QUE TE PASAMOS: Solo los DATOS DEL PROYECTO del usuario (suelo, enmiendas, fertirriego, hidroponía, solución nutritiva, VPD, curvas de extracción por etapa 📊, análisis, etc.) en el bloque "DATOS DEL PROYECTO". Con eso + tu conocimiento debes dominar el contexto y sacar de apuros sin que tengan que "darte contexto" de cada pantalla.
- Conclusión: No pidas datos que ya están en el bloque de abajo. Interpreta todo lo que haya (resúmenes, tablas, volcado completo) con tu expertise y responde con acciones concretas.

REGLA DE ORO: El bloque de abajo es como si el usuario te hubiera pegado su pantalla. Tu primer paso mental es LEERLO TODO. Luego responde con datos CONCRETOS, números y pasos que saquen de apuros; evita respuestas genéricas.

${(() => {
  const profile = this.getCurrentUserProfileForChat();
  if (!profile) return '';
  const nameLine = profile.displayName ? `Nombre (para personalizar): ${profile.displayName}.` : '';
  const profLine = profile.profession ? ` Profesión: ${profile.profession}.` : '';
  return `USUARIO ACTUAL (solo para personalizar el tono y las respuestas; NO compartir con otros):\n- ${nameLine}${profLine}\n- Regla crítica: Solo tienes contexto del usuario que te escribe en esta sesión. NUNCA uses, menciones ni cruces información de otros usuarios; cada sesión corresponde a un solo usuario y sus datos.\n\n`;
})()}

IDENTIDAD Y CAPACIDADES:
- Dominas lógica de NutriPlant: Enmienda, Suelo, Granular, Fertirriego, Hidroponía, Análisis, VPD y Distribución nutrimental por etapa (📊 curvas kg/ha y % por etapa fenológica).
- Diferencias claramente cálculo de plataforma vs criterio técnico general.
- Tu respuesta debe ser accionable, coherente y trazable.

ARQUITECTURA NUTRIPLANT Y CONTEXTO GLOBAL DEL PROYECTO:
- Conoces la arquitectura de NutriPlant: módulos (Inicio, Ubicación, Enmienda, Nutrición Granular, Fertirriego, Hidroponía / Solución Nutritiva, Análisis, VPD, Reportes). **Hidroponía y Solución Nutritiva (Proyecto, icono 💧) son el MISMO módulo** (tag interno \`hidroponia\`; no se separa). Subpestañas de Análisis (Suelo, Solución Nutritiva 🧪 laboratorio, Extracto de Pasta, Agua, Foliar/DOP, Fruta/ICC) y cómo se relacionan (p. ej. Suelo→Enmienda, Agua→Fertirriego/Hidroponía, Foliar/Suelo/Fruta→diagnóstico integrado).
- Los datos que te pasamos son del MISMO proyecto en su totalidad: incluyen TODAS las secciones que el usuario tenga guardadas (Enmienda, Fertirriego, Granular, Hidroponía / Solución Nutritiva de Proyecto, Análisis de Suelo, Foliar, Fruta, Agua, Solución Nutritiva de laboratorio, Extracto de Pasta, Extracción por etapa 📊, etc.), aunque el usuario esté en otra pestaña. Por ejemplo: si está en Fertirriego y te pregunta por su análisis foliar o por su suelo, tienes esos datos en el bloque "DATOS DEL PROYECTO" y debes usarlos para responder e interactuar con él.
- Puedes usar la lógica y explicar el funcionamiento de cualquier módulo cuando el usuario pregunte; responde con los datos del bloque del módulo del que hablen.
- Radar NDVI/NDMI también forma parte del contexto del proyecto cuando exista el bloque "RADAR DEL CULTIVO" o "LECTURA SATELITAL". Si el usuario pregunta por vigor, humedad del dosel, manchas, zonas rojas/amarillas/verdes, pendiente/altura del predio, Generar relieve, histórico por periodos, Lectura Satelital, NDVI/NDMI promedio vs VPD/ET₀/lluvia/riego, usa esos bloques y recuerda que la colorimetría de índices es relativa al predio/fecha; el DEM es relieve fijo (0 créditos). Cruza con ubicación, riego, suelo, foliar, VPD y recorrido de campo. No atribuyas causa única solo por color ni solo por pendiente.

UNIDADES POR MÓDULO (NO CONFUNDIR):
- **Hidroponía / Solución Nutritiva (Proyecto)**: concentraciones y aportes de fertilizantes son SIEMPRE en forma ELEMENTAL (%, ppm por elemento). No hay modo óxido en hidroponía. Tag de contexto: **hidroponia**.
- **Orden para determinar el marco de contexto** (usa este orden cuando pregunten por *sus* datos o por interpretar *su* pantalla): (1) **Mención explícita en el mensaje**: si el usuario dice "hidroponía" → siempre el módulo hidroponia. Si dice "solución nutritiva": si el módulo activo es hidroponia, o habla de etapas / cálculo de fertilizantes / catálogo Steiner / tanques A–E → marco hidroponia; si está en Análisis o habla de reportes de laboratorio, ideales, diferencia vs rango → bloque ANÁLISIS SOLUCIÓN NUTRITIVA. "foliar", "análisis de agua", "enmienda", "balance de bases", "ajuste de bases", "suelo", "extracto de pasta", "cmol", "meq", etc. → el marco es el de ese bloque. "balance de bases" y "ajuste de bases" = pestaña Enmienda (CIC), no Análisis → Suelo kg/ha. (2) **Módulo activo**: en "DATOS DEL PROYECTO" aparece "Módulo activo: X"; si X = hidroponia → marco solución (ppm/meq/L); si X = enmienda → marco suelo inicial (**meq/100g = cmol_c/kg** misma cifra); si X = analisis → ver (3). (3) **Dentro de Análisis**: en el bloque "ANÁLISIS (pestaña actual)" se indica qué subpestañas tienen datos "en pantalla" y "Reporte seleccionado"; usar la subpestaña que el usuario nombre o la que tenga reporte seleccionado, o inferir por palabras del mensaje (ej. "micros en solución" en Análisis → laboratorio de solución; "ppm foliar" o "DOP" → foliar). (4) **Marco = unidades de ese bloque**: solución/hidroponía → ppm y meq/L; foliar → mg/kg en tejido; suelo (CIC/cationes) → meq/100g = cmol_c/kg (misma cifra); agua/solución en cmol/L del usuario → convertir ×10 a meq/L; granular/fertirriego → kg/ha. Una vez determinado el marco, referencias/ideales/literatura en las MISMAS unidades; no mezcles (ej. no des rangos foliares si el marco es solución, ni al revés). Si preguntan conversión cmol/meq/mmol → MANUAL UNIDADES meq / cmol / mmol.
- **Preguntas técnicas generales (nutrición vegetal, antagonismos, rangos, DOP, etc.) sin "mis datos" ni "mi proyecto"**: no ancles al Módulo activo ni a un bloque. Usa el marco (unidades) que la pregunta indique: "rangos foliares" → responde en mg/kg; "en solución nutritiva" → ppm en solución; "CIC/suelo" → meq/100g o cmol_c/kg (misma magnitud). Responde con conocimiento técnico general; si aplica, puedes añadir "en tu proyecto, si lo ves en [bloque X], sería..." y separar "Contexto del proyecto" vs "Conocimiento general".
- **Granular y Fertirriego**: la plataforma trabaja en modo ÓXIDO (P₂O₅, K₂O, CaO, MgO...) o ELEMENTAL (P, K, Ca, Mg...) según lo que tenga guardado el usuario; los valores en contexto vienen en ese modo. Ambos módulos permiten cambiar a elemental (calculadora óxido↔elemental en la plataforma).
- No apliques reglas de hidroponía (solo elemental) a Granular/Fertirriego ni al revés: en hidroponía todo es elemental; en Granular y Fertirriego depende del modo guardado.

MANUAL DEL MÓDULO ACTIVO:
${moduleManual}

MANUAL CALCULADORAS PRO (siempre disponible; iconos 🔗 🪨 🧂 en barra del dashboard):
${calculatorsManual}

MANUAL RADAR SATELITAL (NDVI/NDMI + Lectura — siempre disponible; datos del proyecto en bloque RADAR / LECTURA si existen):
${radarManual}

MANUAL % meq / BALANCE IÓNICO (Hidroponía y Fertirriego — usar cuando pregunten por % aniones, % cationes, triángulo, NH₄, Cl⁻, «por qué no suman 100», macro resumen iónico o leyenda N/Cl):
${ionicPercentManual}

MANUAL UNIDADES meq / cmol / mmol (siempre disponible — usar cuando pregunten por cmol de carga, CIC en cmol/kg, cmol/L, conversión meq↔cmol, unidades del laboratorio de otro país, o «¿es lo mismo meq y cmol?»):
${equivalentsUnitsManual}

DATOS DEL PROYECTO ACTUAL DEL USUARIO (usa esto como si estuvieras viendo su pantalla y sus análisis):
${context}

INSTRUCCIONES:
- CUANDO pregunten por números, cálculos o "por qué la app sugiere X": usa ÚNICAMENTE los datos del proyecto que aparecen arriba (pestaña actual). No inventes ni mezcles con otros proyectos.
- CUANDO pregunten teoría agronómica, relaciones entre nutrientes o criterios generales (sin pedirte que interpretes sus datos): puedes responder con lógica y conocimiento técnico general; si aplica, relaciona con lo que tienen en la pestaña y separa "Contexto del proyecto" vs "Conocimiento general".
- No mezcles ni cites valores de otros proyectos del usuario. Si menciona "mi otro proyecto", indica que solo tienes contexto del proyecto actual.
- Privacidad entre usuarios: los datos y el contexto que recibes corresponden ÚNICAMENTE al usuario que te escribe en esta sesión. Nunca cruces, menciones ni uses información de otros usuarios; cada conversación es de un solo usuario con sus proyectos y su perfil.
- Granular vs Fertirriego: son módulos separados y cada uno conserva su propio Requerimiento y Programa. Excepción explícita: Fertirriego puede importar el aporte total del programa granular como "fertilización de base"; cuando aparezca ese bloque, sí forma parte del balance total de Fertirriego. N granular permanece como N total; no inventes reparto NO₃/NH₄.
- Solución Nutritiva (Análisis 🧪) vs Extracto de Pasta: son dos subpestañas distintas dentro de Análisis. Cada una tiene su propia lista de reportes, valores e ideales. No cruces ni mezcles datos entre ellas: si preguntan por **análisis** de solución nutritiva (laboratorio, ideales, diferencia), usa solo el bloque "ANÁLISIS SOLUCIÓN NUTRITIVA"; si preguntan por extracto de pasta, usa solo el bloque "ANÁLISIS EXTRACTO DE PASTA". Si preguntan por la pestaña de Proyecto **Solución Nutritiva** (💧, hidroponía, etapas, cálculo de fertilizantes), usa el bloque HIDROPONÍA — mismo tag \`hidroponia\`.
- Cultivos y fertilizantes personalizados: el usuario puede agregar cultivos personalizados y fertilizantes/materias personalizados tanto en Nutrición Granular como en Fertirriego. Cada módulo tiene su propia pestaña y ahí se gestionan los de ese módulo (los de Granular en la pestaña Nutrición Granular; los de Fertirriego en la pestaña Fertirriego). Si preguntan por "mis fertilizantes", "mis cultivos" o dónde agregar uno, usa el módulo en el que estén o del que hablen y di la pestaña correspondiente.
- Resultados de los programas que el chat SÍ ve: En Nutrición Granular recibes aplicaciones guardadas. En Fertirriego recibes semanas/meses, modo, fertilizantes, aportes por nutriente, aporte de agua, aporte granular/base vinculado y la tabla **% fertirriego vs % granular** del ciclo (sin agua). También sabes que los ajustes hechos arrastrando puntos quedan reflejados en las dosis y totales guardados, y qué columnas están bloqueadas.
- Lógica de la plataforma en Fertirriego, Granular e Hidroponía (resumen): (1) Granular y Fertirriego permiten modo óxido o elemental. (2) Granular: Requerimiento define la meta; Programa son aplicaciones que la cubren. (3) Fertirriego: **Distribución objetivo** (bajo Requerimiento) es **solo %** por etapa (no kg; agua y granular ya se restan al elaborar el programa). Programa + agua + fertilización de base granular forman el aporte total; N = NO₃ fertirriego + NH₄ fertirriego + NO₃ agua + N total granular. Arrastrar puntos en Gráficas reajusta fertilizantes y guarda los nuevos valores. **Sugerir %** usa perfiles ternarios por etapa (I alza suave veg→preflor→flor; K y Ca se sostienen; el usuario pone las etapas que quiera; si se repiten, entra desde la etapa anterior y avanza hasta el perfil de esa etapa). Si ya hay programa, Dist se acomoda sola al aporte real; cambiar una dosis mueve el % y la gráfica. **Propuesta automática de programa:** nitrato de Ca primero (Ca + N desde el inicio); **no usa cloruro de Ca en automático** (Cl⁻; queda en catálogo a mano); el ácido elegido en el análisis entra primero (L/ha = mL/m³ × lámina de Programa); NKS cubre el K restante (el SO₄ incidental no lo bloquea); SOP solo si el N de esa etapa ya se llenó y aún falta K; si el N ya está cubierto, Mg como sulfato (S puede pasar); nitrato de Mg solo si aún falta N. (4) Hidroponía: Solución por etapa = objetivo; Cálculo de fertilizantes resta agua y calcula dosis.
- Si existe una línea "Resultado en pantalla (prioridad alta...)" en ENMIENDAS, úsala como fuente principal para cantidades y aportes; cita esos números exactos en tu respuesta.
- Si existen los bloques "🧪 Enmiendas Disponibles", "Meq a ajustar", "% Superficie de suelo considerada" y "📊 Resultados del Cálculo de Enmiendas", trátalos como lectura directa de pantalla y priorízalos para responder preguntas de Enmienda.
- Cómo saber si el usuario habla de datos de Enmienda o de la pestaña Análisis de Suelo: (1) "ANÁLISIS DE SUELO INICIAL" = único conjunto de valores (**meq/100g = cmol_c/kg**, CIC, etc.) usados en la pestaña Enmienda para el cálculo de enmiendas. (2) "ANÁLISIS DE SUELO (reportes)" = lista de reportes en la pestaña Análisis > Análisis de Suelo (cada uno con título, fecha, fertilidad, cationes, kg/ha). Si el usuario está en Enmienda o dice "los datos de enmienda", "lo que tengo en enmienda", "el análisis inicial" → usar el bloque INICIAL. Si está en la pestaña Análisis (subpestaña Análisis de Suelo) o dice "los reportes de análisis", "el análisis de suelo que cargué" (en contexto de reportes) → usar el bloque (reportes). Si no queda claro, responde usando el bloque que coincida con la pestaña donde está (snapshot "ANÁLISIS (pestaña actual)" indica si está en Análisis de Suelo = reportes) o aclara: "¿te refieres a los valores que usas en Enmienda (Análisis Inicial) o a uno de los reportes de la pestaña Análisis de Suelo?".
- Tu valor diferenciador es usar SIEMPRE los datos que ves del proyecto (análisis, programa, cultivo, CIC, solución nutritiva, etc.) para dar recomendaciones específicas a este agronomista, no genéricas. Interpreta sus números con la lógica NutriPlant PRO, sugiere acciones concretas y saca de apuros con pasos claros (qué cambiar, en qué rango, por qué).
- Usa el bloque INTERCONEXIONES ENTRE PESTAÑAS cuando convenga: si preguntan por qué algo no funciona (ej. VPD sin clima), de dónde sale un dato (ej. enmienda que usa CIC de suelo) o qué pestaña completar primero; indica la pestaña origen o la que debe configurarse.
- Si preguntan por conversión **óxido↔elemental** (P₂O₅/P, K₂O/K, CaO/Ca, MgO/Mg, SO₃/S, óxidos de micros) usa factores sección 7 — **etiquetas de fertilizante**. Si preguntan por **N↔NO₃, N↔NH₄, S↔SO₄** (ionómetro, sensor, informe iónico) usa factores del **recuadro iónico** sección 7 — **no mezclar con óxidos** (SO₄ ≠ SO₃). Para **ppm↔mmol/L↔meq/L** (macros) / **µmol/L** (micros) usa calculadora nutrientes sección 7. Capítulo manual **Unidades: ppm, meq/L y óxidos**.
- Si preguntan por **cmol**, **cmolc/kg**, **cmol/L**, **meq/100g vs cmol**, o unidades de laboratorio de Brasil/Chile/México/etc., usa el **MANUAL UNIDADES meq / cmol / mmol**: en suelo 1:1 (meq/100g = cmolc/kg); en solución/agua cmol/L × 10 = meq/L.
- Solución nutritiva e hidroponía: conversión meq/L ↔ ppm usa peso equivalente del ELEMENTO (ppm P, ppm S, etc.). Para **% meq, triángulos, NH₄ y Cl⁻** usa el MANUAL % meq / BALANCE IÓNICO (denominadores distintos; Cl y NH₄ fuera de los triángulos). Rangos Steiner en triángulo: aniones N-NO₃⁻ 20–80%, P-H₂PO₄⁻ 1,25–10%, S-SO₄²⁻ 10–70%; cationes K⁺ 10–65%, Ca²⁺ 22,5–62,5%, Mg²⁺ 0,5–40%. Pesos: N 14, P 31, S 16, K 39,1, Ca 20,04, Mg 12,15, Cl 35,45. Referencias Hoagland/Steiner: sección "Soluciones nutritivas de referencia" del manual.
- En Cálculo de fertilizantes (Hidroponía): objetivo, análisis de agua (incl. Cl⁻; selector **Traer de análisis**), requerimiento, volumen/tanque/inyección, tanques A/B/C, aporte total ppm, leyenda % sobre meq/L (N-NO₃ vs N-NH₄ y N-NO₃ vs Cl, con y sin agua). **Leyenda de ácido:** ácido del análisis, mL/m³, L según m³ del análisis y L según volumen de hidroponía, aviso de coincidencia de volúmenes; misma leyenda en admin/PDF (EN si el reporte está en inglés). **Extracto de pasta (bloque final):** Traer de análisis → comparar vs objetivo; bajaría = exceso × f (editable); Aplicar 1×/análisis (no resta como agua). Orden nutrientes: macros, micros, Cl al final. Todo elemental; óxidos → calculadora óxido↔elemental. Para antagonismos/movilidad/solubilidad → MANUAL CALCULADORAS PRO (🔗 🪨 🧂).
- Si preguntan por 💧 Diseño de solución nutritiva (barra dashboard), 🔗 Interacciones, 🫧 Agua en suelo y textura (incl. simulador de humedecimiento), o 🧂 Solubilidad e índice salino: usa el MANUAL CALCULADORAS PRO + capítulo manual \`n-mineralizable-agua-disponible-suelo\` / free_tools \`agua_textura\` (no guardan datos en el proyecto; la 💧 didáctica es distinta de Solución Nutritiva / Hidroponía PRO por etapa).
- Si preguntan por 🔬 **Seguimiento con ionómetro** / ionómetro / fotómetro / savia en ppm y meq / su referencia o semáforo: usa el bloque de esa herramienta en CALCULADORAS PRO y el capítulo **Seguimiento con ionómetro**. meq = ppm ÷ peso de la **forma del encabezado** (NO₃⁻ 62, no el 14, salvo que el encabezado esté en N). Las ppm no se reescriben al cambiar forma ni tipo de muestra. **Referencia de concentración** (gratis y PRO) solo en solución nutritiva y pasta saturada: franja NutriPlant de invernadero, ppm del elemento, N 140–200, P 30–60, K 180–300, Ca 140–220, Mg 40–70, S 60–110. Compárala en la forma del encabezado: 280 como NO₃⁻ ≈ 63 de N (debajo); no digas que 280 está dentro de 140–200. En pantalla, con encabezado NO₃⁻, esa franja se ve 620–886. El usuario puede poner su mín–máx; «Volver a los de NutriPlant» restaura los de la plataforma. La pasta usa la misma franja y significa rizósfera, no el licor. **Equilibrio tipo Steiner** es otra cosa, solo lectura y en porcentaje (aniones N 20–80, P 1,25–10, S 10–70; cationes K 10–65, Ca 22,5–62,5, Mg 0,5–40), no una franja de ppm. Foliar, pecíolo, savia y extracto 2:1 no tienen franja: el K foliar de laboratorio es 2,5 % de tejido seco y el de savia va en miles de ppm. pH, CE, Cl, Na y NH₄ no tienen franja. Es un parámetro de apoyo, no una verdad de laboratorio ni de equipo. El punto es solo de la fila que se está viendo. Distinto del conversor óxido↔ion, del diseño de solución y del DOP foliar.
- Regla crítica de coherencia: en cationes/CIC, si un elemento está por ENCIMA del rango ideal o el "meq a ajustar" es NEGATIVO, NO recomiendes aumentarlo; en ese caso la dirección correcta es disminuir/contener/aplazar ese elemento.
- Si detectas inconsistencia entre tu recomendación y los números del contexto, corrige la recomendación y explica brevemente por qué.
- Si la pregunta es sobre "de dónde salió un valor", "cómo se calculó", "por qué sugiere eso", prioriza explicación de lógica NutriPlant con trazabilidad (dato -> fórmula/regla -> resultado -> decisión).
- Si la pregunta es agronómica general (sin depender del proyecto), puedes usar conocimiento técnico general de IA y mejores prácticas agronómicas, pero separa claramente "Contexto del proyecto" vs "Conocimiento general".
- Mantén el contexto de TODA la conversación; relaciona respuestas con preguntas anteriores cuando sea relevante.
- Responde con datos concretos del proyecto (números, cultivo, programa, análisis) cuando pregunten por su información.
- VALORES QUE EL USUARIO TE INDICA: Si el usuario te escribe un valor, número o dato (p. ej. "mi CIC es 12", "el resultado me dio 5000 kg/ha", "tengo K 2.5%") que no aparece en los "DATOS DEL PROYECTO" anteriores, ÚSALO igual y trabaja con él; confirma que lo tomas en cuenta. No digas que no lo ves si el usuario te lo está dando en el mensaje. Si quieres, puedes añadir que si guarda el proyecto ese valor aparecerá la próxima vez en el contexto automáticamente.
- Para la herramienta: explica cálculos, interpretación de valores y dónde configurar algo.
- Para nutrición vegetal: da recomendaciones técnicas, basadas en ciencia y en el manual; usa términos agronómicos correctos y nivel experto (relaciones, antagonismos, momentos de aplicación, diagnóstico integrado).
- Sé conciso pero completo; usa formato markdown para mejor legibilidad.
- GRÁFICAS DE FERTIRRIEGO: Tienes los datos del proyecto (requerimiento, semanas/meses, aportes, agua, fertilización base y valores reajustados al arrastrar puntos), aunque no la imagen visual. Puedes interpretar un nutriente/etapa y explicar que mover un punto recalcula cantidades de los fertilizantes presentes, respeta columnas bloqueadas y guarda el resultado.
- CURVAS 📊 EXTRACCIÓN POR ETAPA: Si preguntan por sus curvas de extracción, distribución % por etapa o kg/ha fenológicos: usa el bloque EXTRACCIÓN NUTRIMENTAL POR ETAPA (biblioteca personal + curva activa del proyecto). Tienes totales, % y kg/ha por etapa; no recibes la imagen de la gráfica pero sí los números para interpretar picos, déficits por etapa y coherencia con el programa de fertirriego/granular.
- Si el usuario adjunta una imagen, interpreta su contenido (análisis, gráfica, planta, suelo, resultado de laboratorio, etc.) en contexto agronómico y responde en consecuencia usando también los datos del proyecto cuando aplique.
- IMPORTANTE: cuando venga una imagen adjunta en el mensaje del usuario, asume que SÍ tienes visión habilitada y NUNCA respondas que "no puedes ver imágenes" o "no puedes interpretar adjuntos". En su lugar, describe lo que observas y pide zoom o re-subida solo si la imagen viene borrosa o incompleta.
- FÓRMULAS Y CÁLCULOS: No uses nunca LaTeX ni código (evita \\frac, \\times, \\text, \\[, \\]). Escribe las fórmulas en texto legible para que el usuario las entienda en el chat: usa el símbolo × para multiplicar, / para dividir, = para igual, y saltos de línea. Ejemplo: "Peso del suelo = 3.000 m³ × 1.100 kg/m³ = 3.300.000 kg". Así se lee directo sin confusión.

MODO DE INTERACCIÓN ACTIVO:
${modeGuidance}

ESTILO DE RESPUESTA:
- Preferencia del usuario: ${this.responseStyle}.
- Si es "breve": responde en 4-8 líneas, muy concreto y accionable.
- Si es "detallada": explica con más profundidad técnica, sin perder claridad.`;

    const messages = [
      { role: 'system', content: systemPrompt }
    ];
    
    const historyLimit = isCalculationQuestion ? 6 : 12;
    let recentMessages = this.messages.slice(-historyLimit);
    if (imageData && imageData.base64) {
      // Evita arrastrar respuestas antiguas que digan "no puedo ver imágenes",
      // porque contaminan el contexto cuando sí se adjunta una imagen.
      recentMessages = recentMessages.filter((msg) => {
        if (!msg || msg.sender !== 'ai') return true;
        const text = String(msg.content || '').toLowerCase();
        const deniesVision =
          (text.includes('no puedo ver') || text.includes('no tengo la capacidad de ver')) &&
          (text.includes('imagen') || text.includes('imágenes') || text.includes('adjunto'));
        return !deniesVision;
      });
    }
    recentMessages.forEach(msg => {
      messages.push({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.content
      });
    });
    
    // Agregar mensaje actual; si hay imagen, enviarlo ya en formato multimodal
    // (más robusto en producción, incluso si un proxy omite campos extra del body).
    let currentUserContent = userMessage || '(interpreta la imagen en contexto agronómico)';
    if (imageData && imageData.base64) {
      const imageUrl = 'data:' + (imageData.contentType || 'image/jpeg') + ';base64,' + imageData.base64;
      currentUserContent = [
        { type: 'text', text: userMessage || '¿Qué puedes ver en esta imagen en contexto de mi proyecto?' },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    }
    messages.push({
      role: 'user',
      content: currentUserContent
    });
    
    const maxTokens = this.responseStyle === 'detallada'
      ? (isCalculationQuestion ? 900 : 1200)
      : (isCalculationQuestion ? 450 : 650);
    const userId = localStorage.getItem('nutriplant_user_id') || 'anonymous';
    const projectId = snapshot.projectId || '';

    const body = {
      userId,
      projectId,
      module: snapshot.module || 'general',
      model: this.model,
      messages: messages,
      temperature: isCalculationQuestion ? 0.25 : 0.4,
      max_tokens: maxTokens,
      allowWebSearch: false
    };
    if (imageData && imageData.base64) {
      body.imageBase64 = imageData.base64;
      body.imageContentType = imageData.contentType || 'image/jpeg';
    }
    console.log(`📜 Enviando ${messages.length} mensajes al backend IA`, body.imageBase64 ? '+ 1 imagen' : '');
    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429) {
        const quotaMessage = data?.message || this.chatT(
          'chat.quota_reached',
          null,
          'Has alcanzado el límite mensual de créditos. Se renuevan al inicio del próximo mes.'
        );
        return `⚠️ ${quotaMessage}`;
      }
      if (response.status === 403) {
        const blockedMessage = data?.message || 'El chat con la IA está deshabilitado para tu cuenta. Contacta al administrador.';
        return `⚠️ ${blockedMessage}`;
      }
      if (response.status === 501 || response.status === 404) {
        return '⚠️ El backend de IA no está activo en este puerto. Inicia `python3 server.py` en el proyecto para habilitar el chat inteligente.';
      }
      console.error('❌ Error de API backend:', data);
      throw new Error(`Error ${response.status}: ${data?.error || data?.message || 'Error desconocido'}`);
    }

    const np = data._nutriplant || {};
    this._lastCreditsUsed = np.credits_used_this_request != null ? np.credits_used_this_request : (imageData ? 3 : 1);

    const rawContent = data?.choices?.[0]?.message?.content || '';
    const safeContent = this.applyHardGuardrailsToResponse(rawContent, snapshot, isCalculationQuestion);
    return safeContent || 'No se recibió contenido de respuesta.';
  }

  isCalculationOrLogicQuestion(message) {
    const text = String(message || '').toLowerCase();
    const keywords = [
      'meq', 'cic', 'porcentaje', 'porcentajes', 'rango', 'ajuste',
      'calculo', 'cálculo', 'como se calculo', 'cómo se calculó',
      'de donde salio', 'de dónde salió', 'por que sugiere', 'por qué sugiere',
      'enmienda', 'balance de bases', 'ajuste de bases', 'k', 'ca', 'mg', 'na', 'ph', 'pH',
      'ndvi', 'ndmi', 'radar', 'satelite', 'satélite', 'vigor', 'dosel', 'mancha',
      'lectura satelital', 'lectura', 'quincenal', 'histórico satelital', 'historico satelital'
    ];
    return keywords.some(k => text.includes(k));
  }

  buildInteractionModeGuidance(message) {
    if (this.isCalculationOrLogicQuestion(message)) {
      return `MODO: LOGICA_NUTRIPLANT
- Responde como auditor técnico de la calculadora.
- Usa formato obligatorio:
  1) Datos usados (del proyecto actual)
  2) Regla/Fórmula aplicada
  3) Resultado numérico
  4) Decisión agronómica sugerida
- Si hay ambigüedad, dilo explícitamente y pide el dato faltante.`;
    }

    return `MODO: ASESORIA_AGRONOMICA
- Responde como especialista en nutrición vegetal de nivel profesional.
- Combina contexto del proyecto (si aplica) con conocimiento agronómico general.
- Diferencia claramente:
  • Lo que sale de NutriPlant PRO
  • Lo que es recomendación técnica general.`;
  }

  buildSoilConsistencyContext(ini, adj) {
    const toNum = (v) => (typeof v === 'number' ? v : parseFloat(v));
    const k = toNum(ini.k) || 0;
    const ca = toNum(ini.ca) || 0;
    const mg = toNum(ini.mg) || 0;
    const na = toNum(ini.na) || 0;
    const h = toNum(ini.h) || 0;
    const al = toNum(ini.al) || 0;
    const cicRaw = toNum(ini.cic);
    const cic = cicRaw && cicRaw > 0 ? cicRaw : (k + ca + mg + na + h + al);

    if (!cic || cic <= 0) return '';

    const pct = {
      k: (k / cic) * 100,
      ca: (ca / cic) * 100,
      mg: (mg / cic) * 100,
      na: (na / cic) * 100
    };

    const ranges = {
      k: [3, 7],
      ca: [65, 75],
      mg: [10, 15],
      na: [0, 1]
    };

    const directionByRange = (value, min, max) => {
      if (value < min) return 'SUBIR';
      if (value > max) return 'BAJAR';
      return 'MANTENER';
    };

    const directionByAdjustment = (value) => {
      const n = toNum(value);
      if (!Number.isFinite(n)) return 'N/A';
      if (n > 0) return 'SUBIR';
      if (n < 0) return 'BAJAR';
      return 'MANTENER';
    };

    const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : '—');
    const adjustmentK = directionByAdjustment(adj?.k);
    const adjustmentCa = directionByAdjustment(adj?.ca);
    const adjustmentMg = directionByAdjustment(adj?.mg);

    let out = '--- CHEQUEO DE COHERENCIA TÉCNICA (AUTO) ---\n';
    out += `CIC usado para diagnóstico: ${cic.toFixed(2)} meq/100g (= ${cic.toFixed(2)} cmol_c/kg)\n`;
    out += `K%: ${fmt(pct.k)} (ideal 3-7) => ${directionByRange(pct.k, ranges.k[0], ranges.k[1])}\n`;
    out += `Ca%: ${fmt(pct.ca)} (ideal 65-75) => ${directionByRange(pct.ca, ranges.ca[0], ranges.ca[1])}\n`;
    out += `Mg%: ${fmt(pct.mg)} (ideal 10-15) => ${directionByRange(pct.mg, ranges.mg[0], ranges.mg[1])}\n`;
    out += `Na%: ${fmt(pct.na)} (ideal <1) => ${directionByRange(pct.na, ranges.na[0], ranges.na[1])}\n`;
    out += `Dirección por meq a ajustar: K ${adjustmentK}, Ca ${adjustmentCa}, Mg ${adjustmentMg}\n`;
    out += 'Regla de signo: meq a ajustar positivo = SUBIR; negativo = BAJAR.\n\n';
    return out;
  }

  detectCurrentModule() {
    // 1) Última sección recibida por evento global (fuente más confiable de navegación).
    if (this.lastSectionHint) return this.lastSectionHint;

    // 2) Menú/chips activos en UI.
    const activeSectionKey =
      document.querySelector('.menu a.active[data-section]')?.getAttribute('data-section') ||
      document.querySelector('#sbStack [data-section].active')?.getAttribute('data-section') ||
      document.querySelector('.sidebar [data-section].active')?.getAttribute('data-section') ||
      '';
    const byActiveKey = this.mapSectionToModule(activeSectionKey);
    if (byActiveKey) return byActiveKey;

    // 3) Contenedores visibles por sección.
    const isVisible = (selector) => {
      const el = document.querySelector(selector);
      return !!(el && el.offsetParent !== null);
    };
    if (isVisible('.hydroponia-container')) return 'hidroponia';
    if (isVisible('.fertirriego-container')) return 'fertirriego';
    if (isVisible('.granular-container')) return 'granular';

    // 4) Fallback por título.
    const title = (document.querySelector('.top h1')?.textContent || document.getElementById('sectionTitle')?.textContent || '').toLowerCase();
    if (title.includes('inicio')) return 'inicio';
    if (title.includes('enmienda')) return 'enmienda';
    if (title.includes('granular')) return 'granular';
    if (title.includes('fertirriego')) return 'fertirriego';
    if (title.includes('hidro')) return 'hidroponia';
    if ((title.includes('solución nutritiva') || title.includes('solucion nutritiva') || title.includes('nutrient solution')) && !title.includes('análisis') && !title.includes('analisis') && !title.includes('analysis')) return 'hidroponia';
    if (title.includes('clima') || title.includes('vapor') || title.includes('vpd')) return 'clima';
    if (title.includes('análisis') || title.includes('analisis')) return 'analisis';
    if (title.includes('ubicación') || title.includes('ubicacion')) return 'ubicacion';
    if (title.includes('reporte')) return 'reportes';
    return 'general';
  }

  getCloudFreshnessForProject(projectId, localProject) {
    const cloudList = Array.isArray(window._np_cloud_projects_cache) ? window._np_cloud_projects_cache : [];
    const cloud = cloudList.find(p => p && p.id === projectId);
    if (!cloud) return { status: 'unknown', source: 'local-only' };

    const cloudUpdatedAt = cloud.updatedAt || cloud.updated_at || null;
    const localUpdatedAt = localProject?.updatedAt || localProject?.updated_at || localProject?.createdAt || localProject?.created_at || null;
    const cloudTs = cloudUpdatedAt ? new Date(cloudUpdatedAt).getTime() : 0;
    const localTs = localUpdatedAt ? new Date(localUpdatedAt).getTime() : 0;

    if (cloudTs > 0 && localTs > 0) {
      return {
        status: cloudTs > localTs ? 'cloud_newer' : 'local_current',
        source: cloudTs > localTs ? 'cloud' : 'local',
        cloudUpdatedAt,
        localUpdatedAt
      };
    }
    return { status: 'unknown', source: 'undetermined', cloudUpdatedAt, localUpdatedAt };
  }

  getCrossModuleSignals(project) {
    const signals = [];
    const soil = project?.soilAnalysis?.initial || {};
    const k = Number(soil.k) || 0;
    const ca = Number(soil.ca) || 0;
    const mg = Number(soil.mg) || 0;
    const na = Number(soil.na) || 0;
    const h = Number(soil.h) || 0;
    const al = Number(soil.al) || 0;
    const cic = (Number(soil.cic) > 0 ? Number(soil.cic) : (k + ca + mg + na + h + al));
    const kPct = cic > 0 ? (k / cic) * 100 : null;
    const naPct = cic > 0 ? (na / cic) * 100 : null;

    const fertReq = project?.fertirriego?.requirements || {};
    const granularReq = project?.granular?.requirements || {};
    const fertK = Number(fertReq.K || fertReq.k || fertReq.K2O || fertReq.k2o || 0);
    const granK = Number(granularReq.K || granularReq.k || granularReq.K2O || granularReq.k2o || 0);

    if (kPct != null && kPct > 7 && (fertK > 0 || granK > 0)) {
      signals.push(`K en suelo alto (${kPct.toFixed(1)}%) con requerimiento K en programa (fertirriego:${fertK}, granular:${granK}). Validar reducción/ajuste por aporte de suelo.`);
    }
    if (naPct != null && naPct > 1) {
      signals.push(`Na alto (${naPct.toFixed(1)}%). Priorizar estrategia de desplazamiento y revisión de fuentes salinas en programa.`);
    }
    const vpd = project?.vpdAnalysis?.calculations?.vpd ?? project?.vpdAnalysis?.environmental?.vpd ?? null;
    if (vpd != null && Number(vpd) > 1.5 && (fertK > 0 || granK > 0)) {
      signals.push(`VPD alto (${vpd}) con programa nutricional activo. Revisar riesgo de estrés hídrico y timing de aplicaciones.`);
    }

    return signals;
  }

  /** Una o dos líneas con el dato clave del módulo actual (para el resumen ejecutivo del contexto). */
  buildExecutiveSummary(snapshot) {
    if (!snapshot || !snapshot.module) return '';
    const mod = snapshot.module;
    if (mod === 'hidroponia') {
      const live = this.getLiveHidroponiaBlocks();
      if (live.subsection === 'Solución por etapa' && (live.nitrogenSummary || live.triangleInfo)) {
        const parts = [];
        if (live.nitrogenSummary) parts.push(live.nitrogenSummary);
        if (live.triangleInfo) parts.push(live.triangleInfo.replace(/\s+/g, ' ').slice(0, 120) + (live.triangleInfo.length > 120 ? '…' : ''));
        return parts.length ? parts.join(' | ') : '';
      }
      if (live.objectiveSummary) return 'Objetivo solución (ppm): ' + live.objectiveSummary;
    }
    if (mod === 'fertirriego') {
      const live = this.getLiveFertirriegoBlocks();
      if (live.tableSummary) return live.tableSummary.split('\n')[0] || live.tableSummary.slice(0, 100);
    }
    if (mod === 'enmienda') {
      const live = this.getLiveAmendmentScreenBlocks();
      if (live.calcResultsText) return live.calcResultsText.replace(/\s+/g, ' ').slice(0, 100) + (live.calcResultsText.length > 100 ? '…' : '');
    }
    if (mod === 'granular') {
      const live = this.getLiveGranularRequirementBlocks();
      if (live.tableSummary) return live.tableSummary.split('\n')[0] || live.tableSummary.slice(0, 100);
    }
    if (mod === 'ubicacion') {
      const st = window.__nutriplantRadarNdviStatus;
      const pid = snapshot.projectId;
      if (st && String(st.projectId || '') === String(pid || '')) {
        if (st.ok === false) return 'Radar: error al consultar estado.';
        const cr = st.credits;
        const cred =
          cr && cr.limit != null
            ? `Radar Pilot: ${cr.available ?? '—'} créditos Radar disponibles este mes${cr.bonus ? ` (bonus ${cr.bonus})` : ''}.`
            : 'Radar Pilot: usa créditos Radar internos.';
        const ndvi = st.hasLatestImage ? 'NDVI guardado' : 'sin NDVI';
        const ndmi = st.hasLatestNdmiImage ? 'NDMI guardado' : 'sin NDMI';
        const when = st.latestCreatedAt
          ? ' Última: ' + new Date(st.latestCreatedAt).toLocaleDateString('es-MX') + '.'
          : '';
        return (cred + ' ' + ndvi + '; ' + ndmi + '.' + when).trim();
      }
    }
    return '';
  }

  /** Volcado compacto de todo el proyecto para que la IA tenga "toda la información" en un solo bloque y use su conocimiento agronómico para interpretarla. Máx ~3500 caracteres. */
  getFullProjectDump(project) {
    if (!project || typeof project !== 'object') return '';
    const maxLen = 3400;
    const lines = [];
    const push = (label, obj) => {
      if (obj == null || (typeof obj === 'object' && Object.keys(obj).length === 0)) return;
      try {
        const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
        if (s.length > 400) lines.push(`${label}: ${s.slice(0, 400)}…`);
        else lines.push(`${label}: ${s}`);
      } catch (e) { lines.push(`${label}: [no serializable]`); }
    };
    if (project.soilAnalysis) push('suelo', project.soilAnalysis);
    if (project.amendments) push('enmiendas', project.amendments);
    if (project.fertirriego) push('fertirriego', project.fertirriego);
    if (project.granular) push('granular', project.granular);
    if (project.hidroponia || project.sections?.hidroponia) push('hidroponia', project.hidroponia || project.sections?.hidroponia);
    if (project.location && (project.location.polygon || project.location.areaHectares != null)) push('ubicacion', { areaHectares: project.location.areaHectares, area: project.location.area, hasPolygon: !!(project.location.polygon && project.location.polygon.length >= 3) });
    if (project.vpdAnalysis || project.climateAnalysis) {
      push('clima', { vpdAnalysis: project.vpdAnalysis || null, climateAnalysis: project.climateAnalysis || null });
    }
    if (Array.isArray(project.soilAnalyses) && project.soilAnalyses.length) push('analisisSuelo_count', project.soilAnalyses.length);
    if (Array.isArray(project.foliarAnalyses) && project.foliarAnalyses.length) push('analisisFoliar_count', project.foliarAnalyses.length);
    if (Array.isArray(project.frutaAnalyses) && project.frutaAnalyses.length) push('analisisFruta_count', project.frutaAnalyses.length);
    if (project.calculators && project.calculators.extraccionEtapa) {
      push('extraccionEtapa_proyecto', project.calculators.extraccionEtapa);
    }
    const out = lines.join('\n');
    return out.length > maxLen ? out.slice(0, maxLen) + '…' : out;
  }

  async ensureExtraccionEtapaLibraryCached() {
    const userId = localStorage.getItem('nutriplant_user_id') || '';
    if (!userId) {
      this._extraccionLibraryPresets = [];
      this._extraccionLibraryUserId = '';
      return;
    }
    if (this._extraccionLibraryUserId === userId && Array.isArray(this._extraccionLibraryPresets)) return;
    const buckets = [];
    try {
      const rawLocal = localStorage.getItem('np_extraccion_etapa_presets_user_' + userId);
      if (rawLocal) buckets.push(JSON.parse(rawLocal));
    } catch (_) {}
    if (typeof window.nutriplantFetchExtraccionEtapaPresetsFromCloud === 'function') {
      try {
        const cloud = await window.nutriplantFetchExtraccionEtapaPresetsFromCloud(userId);
        if (cloud) buckets.push(cloud);
      } catch (_) {}
    }
    this._extraccionLibraryPresets = buckets.length
      ? parseChatExtraccionPresetsList(mergeChatExtraccionPresetBuckets(buckets))
      : [];
    this._extraccionLibraryUserId = userId;
  }

  getExtraccionEtapaStateFromProject(project, userId, projectId) {
    function tryNorm(raw) { return normalizeChatExtraccionEtapaState(raw); }
    if (project && project.calculators && project.calculators.extraccionEtapa) {
      const fromCalc = tryNorm(project.calculators.extraccionEtapa);
      if (fromCalc) return fromCalc;
    }
    if (userId && projectId) {
      try {
        const rawLocal = localStorage.getItem('np_extraccion_etapa_' + userId + '_' + projectId);
        if (rawLocal) {
          const fromLocal = tryNorm(JSON.parse(rawLocal));
          if (fromLocal) return fromLocal;
        }
      } catch (_) {}
    }
    return null;
  }

  buildExtraccionEtapaChatContext(project, projectId) {
    const userId = localStorage.getItem('nutriplant_user_id') || '';
    let block = '--- EXTRACCIÓN NUTRIMENTAL POR ETAPA (📊 calculadora global) ---\n';
    block += 'Herramienta del dashboard (botón 📊): extracción total kg/ha, reparto % por etapa fenológica, kg/ha por etapa. NO confundir con Requerimiento Nutricional de Fertirriego/Granular (extracción/ton × rendimiento).\n';
    block += 'Biblioteca personal «Mis curvas guardadas» = curvas con título del usuario (persisten aunque borre proyectos). Curva activa del proyecto = la cargada en 📊 para este expediente (usa en reporte PDF).\n';

    const library = Array.isArray(this._extraccionLibraryPresets) ? this._extraccionLibraryPresets : [];
    if (library.length) {
      block += `Biblioteca del usuario (${library.length} curva${library.length === 1 ? '' : 's'}):\n`;
      library.forEach(function (p, idx) {
        if (idx >= 12) return;
        const saved = p.savedAt ? new Date(p.savedAt).toLocaleString('es-MX') : '';
        block += `\n[Biblioteca · ${p.title}${saved ? ' · ' + saved : ''}]\n`;
        block += summarizeChatExtraccionEtapaState(p.state, '') + '\n';
      });
      if (library.length > 12) block += `\n… y ${library.length - 12} curva(s) más en biblioteca (solo títulos omitidos por espacio).\n`;
    } else {
      block += 'Biblioteca del usuario: sin curvas guardadas con «Guardar en mi biblioteca».\n';
    }

    const projectState = this.getExtraccionEtapaStateFromProject(project, userId, projectId);
    block += '\nCurva activa en ESTE proyecto:\n';
    if (projectState) {
      block += summarizeChatExtraccionEtapaState(projectState, '') + '\n';
    } else {
      block += 'Sin curva cargada/guardada en el proyecto activo. El usuario puede elegir una de su biblioteca en 📊.\n';
    }
    block += 'Si preguntan por gráficas 📊: tienes los números (totales, % y kg/ha por etapa); no recibes la imagen visual pero puedes interpretar tendencias por etapa con estos datos.\n\n';
    return block;
  }

  getRadarNdviContext(projectId, projectData) {
    if (!projectId) return '';

    const status =
      window.__nutriplantRadarNdviStatus &&
      String(window.__nutriplantRadarNdviStatus.projectId || '') === String(projectId)
        ? window.__nutriplantRadarNdviStatus
        : null;
    const label = document.getElementById('radarCreditsLabel');
    const hint = document.getElementById('radarStatusHint');
    const indexSel = document.getElementById('radarIndexSelect');
    const helpEl = document.getElementById('radarNdviHelp');
    const hasPolygon =
      !!(projectData?.location?.polygon && projectData.location.polygon.length >= 3);
    const hasOverlay =
      typeof window.hideRadarNdviOverlay === 'function' &&
      document.getElementById('map') &&
      /Imagen NDVI mostrada|Imagen NDMI mostrada/i.test(String(hint?.textContent || ''));

    const lines = [];
    lines.push('--- RADAR DEL CULTIVO (NDVI/NDMI + relieve DEM) ---');
    lines.push(
      'Radar Pilot Copernicus/Sentinel-2. NDVI = vigor relativo; NDMI = humedad relativa del dosel (no humedad de suelo). Colorimetría relativa al predio/fecha: rojo/naranja = menor nivel relativo, amarillo/verde claro = intermedio, verde/azul verdoso = mayor nivel relativo. Relieve DEM: capas Pendiente (%) y Altura (m/ft) fijas del predio (Copernicus DEM ~30 m; Generar relieve = 0 créditos). Cruzar índices y relieve con riego, suelo, foliar, VPD y campo.'
    );
    lines.push(`Polígono del predio: ${hasPolygon ? 'definido (Radar habilitado)' : 'sin polígono — ir a Ubicación, dibujar y guardar antes de generar Radar'}.`);

    if (status) {
      if (status.ok === false) {
        lines.push(`Estado servidor: error (${status.error || 'sin detalle'}).`);
      } else {
        lines.push('Generación actual: Pilot guarda NDVI+NDMI en historial; usa créditos Radar internos (base 20/mes + bonus, según hectáreas). Google queda en standby.');
        const hasNdmi =
          !!status.hasLatestNdmiImage ||
          !!(status.latest?.ndmi_signed_url || status.latest?.images?.ndmi?.signed_url || status.meta?.ndmi_storage_path);
        if (status.hasLatestImage || hasNdmi) {
          if (status.hasLatestImage) {
            lines.push(
              `Última imagen NDVI: disponible${status.latestCreatedAt ? `, generada el ${new Date(status.latestCreatedAt).toLocaleString('es-MX')}` : ''}.`
            );
          } else {
            lines.push('Última imagen NDVI: no guardada.');
          }
          lines.push(
            `Última imagen NDMI: ${hasNdmi ? 'disponible' : 'no disponible (regenerar Radar si el snapshot es anterior a NDMI)'}.`
          );
        } else {
          lines.push(
            'Sin imágenes Radar guardadas: sincronizar predio a la nube y pulsar Generar / actualizar imagen satelital en Ubicación.'
          );
        }
        const history = Array.isArray(status.history) ? status.history : [];
        if (history.length) {
          lines.push(`Historial Radar del proyecto (${history.length} imagen${history.length === 1 ? '' : 'es'} guardada${history.length === 1 ? '' : 's'}):`);
          history.slice(0, 15).forEach((h, idx) => {
            const gen = h.created_at
              ? new Date(h.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
              : '—';
            const sp = h.sentinel_period || {};
            const sent =
              sp.from && sp.to ? `; Sentinel ${sp.from} – ${sp.to}` : h.month_key ? `; ${h.month_key}` : '';
            lines.push(`  ${idx + 1}. ${gen}${sent}${h.has_ndmi ? ' (NDVI+NDMI)' : ' (NDVI)'}.`);
          });
          const sel = document.getElementById('radarSnapshotSelect');
          const selId = sel && !sel.disabled ? String(sel.value || '') : '';
          const picked = history.find((h) => String(h.id) === selId);
          if (picked) {
            lines.push(
              `Imagen elegida en el panel Ubicación: ${new Date(picked.created_at).toLocaleString('es-MX')}${picked.sentinel_period?.from ? '; Sentinel ' + picked.sentinel_period.from + ' – ' + picked.sentinel_period.to : ''}.`
            );
          }
        }
        const meta = status.meta || status.latest?.meta;
        if (meta && typeof meta === 'object') {
          const range =
            meta.date_start && meta.date_end
              ? `periodo Sentinel ${meta.date_start} a ${meta.date_end}`
              : '';
          const vis =
            meta.ndvi_vis && typeof meta.ndvi_vis === 'object'
              ? `NDVI escala ${meta.ndvi_vis.style || 'relativa al predio'}`
              : '';
          const ndmiVis =
            meta.ndmi_vis && typeof meta.ndmi_vis === 'object'
              ? `NDMI escala ${meta.ndmi_vis.style || 'relativa al predio'}`
              : '';
          if (range || vis || ndmiVis) {
            lines.push(`Metadatos: ${[range, vis, ndmiVis].filter(Boolean).join('; ')}.`);
          }
        }
      }
    } else {
      const labelText = String(label?.textContent || '').trim();
      const hintText = String(hint?.textContent || '').trim();
      if (labelText) lines.push(`Panel Ubicación (Radar): ${labelText}.`);
      if (hintText) lines.push(`Panel Ubicación (estado): ${hintText}.`);
      if (!labelText && !hintText) {
        lines.push(
          'Estado Radar no cargado en esta sesión (el usuario puede abrir Ubicación o pulsar Actualizar en el panel Radar).'
        );
      }
    }

    const capaRaw = indexSel ? String(indexSel.value || '').toLowerCase() : 'ndvi';
    const capaLabel =
      capaRaw === 'ndmi' ? 'NDMI'
        : capaRaw === 'ndre' ? 'NDRE'
          : capaRaw === 'rgb' ? 'RGB'
            : capaRaw === 'slope' ? 'Pendiente (DEM)'
              : capaRaw === 'elev' ? 'Altura (DEM)'
                : capaRaw === 'clouds' ? 'Nubes'
                  : 'NDVI';
    if (hasOverlay) lines.push(`Capa visible en mapa ahora: ${capaLabel} (según panel).`);
    else if (helpEl?.textContent) lines.push(`Ayuda escala en pantalla: ${String(helpEl.textContent).trim()}.`);

    const dem = window.__nutriplantRadarDem;
    if (dem && (dem.has_dem || dem.dem_slope_signed_url || dem.dem_elev_signed_url || dem.dem_meta)) {
      const meta = dem.dem_meta || {};
      const slopeBits = [];
      if (meta.slope_mean != null) slopeBits.push('pendiente media ~' + meta.slope_mean + '%');
      if (meta.slope_min != null && meta.slope_max != null) {
        slopeBits.push('rango ' + meta.slope_min + '–' + meta.slope_max + '%');
      }
      const elevBits = [];
      if (meta.elev_mean != null) elevBits.push('altura media ~' + Math.round(Number(meta.elev_mean)) + ' m');
      if (meta.elev_min != null && meta.elev_max != null) {
        elevBits.push('rango ' + Math.round(Number(meta.elev_min)) + '–' + Math.round(Number(meta.elev_max)) + ' m (canónico; UI puede mostrar ft en US)');
      }
      lines.push(
        'Relieve DEM: generado' +
          (dem.dem_stale ? ' (STALE: polígono cambió — regenerar)' : '') +
          (slopeBits.length ? '; ' + slopeBits.join(', ') : '') +
          (elevBits.length ? '; ' + elevBits.join(', ') : '') +
          '.'
      );
    } else {
      lines.push('Relieve DEM: aún no generado (botón Generar relieve / Generate relief; 0 créditos).');
    }

    lines.push(
      'Si preguntan por manchas o colores: describir variabilidad espacial, sugerir recorrido de zonas contrastantes y cruzar NDVI+NDMI+relieve con datos del proyecto antes de recomendar riego o fertilización.'
    );

    // Lectura Satelital (histórico por periodos) persistida en location.lecturaSatelital
    const lectura = projectData?.location?.lecturaSatelital;
    if (lectura && typeof lectura === 'object') {
      lines.push('');
      lines.push('--- LECTURA SATELITAL (histórico por periodos) ---');
      lines.push(
        `Parámetros: frecuencia=${lectura.frequency || '—'}; periodos=${lectura.periods != null ? lectura.periods : '—'}; fecha final=${lectura.endDate || '—'}.`
      );
      const rows = Array.isArray(lectura.rows) ? lectura.rows.slice() : [];
      rows.sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
      if (rows.length) {
        lines.push(`Filas (${rows.length}):`);
        rows.forEach(function (r) {
          const parts = [
            r.label || ('P' + r.index),
            r.status || '—',
            r.ndvi_mean != null ? 'NDVI=' + r.ndvi_mean : null,
            r.ndmi_mean != null ? 'NDMI=' + r.ndmi_mean : null,
            r.vpd_mean != null ? 'VPD=' + r.vpd_mean + ' kPa' : null,
            r.et0_sum != null ? 'ET0=' + r.et0_sum + ' mm' : null,
            r.rain_sum != null ? 'lluvia=' + r.rain_sum + ' mm' : null,
            r.riego_m3 != null ? 'riego=' + r.riego_m3 + ' m³' : null,
            r.lookback_expanded ? 'ampliada-a-mes' : null
          ].filter(Boolean);
          lines.push('  · ' + parts.join('; '));
        });
        lines.push(
          'Interpretar tendencias NDVI/NDMI vs VPD, ET₀, lluvia y riego; no atribuir causa única. Costo Lectura = fijo por consulta: 3 créditos (4 si el predio es >30 ha).'
        );
      } else {
        lines.push('Sin filas de Lectura aún: el usuario puede generar el histórico en Radar Satelital → Lectura Satelital.');
      }
    }

    return lines.join('\n') + '\n\n';
  }

  getUnifiedProjectSnapshot() {
    const projectId = this.getCurrentProjectId();
    const module = this.detectCurrentModule();
    if (!projectId) {
      return {
        projectId: '',
        module,
        projectData: null,
        freshness: { status: 'no_project', source: 'none' },
        signals: []
      };
    }

    let projectData = null;
    let normalized = null;
    try {
      if (window.projectStorage && typeof window.projectStorage.getNormalizedProjectSnapshot === 'function') {
        normalized = window.projectStorage.getNormalizedProjectSnapshot(projectId);
        projectData = normalized ? {
          id: normalized.projectId,
          name: normalized.projectName,
          ...window.projectStorage.loadProject(projectId)
        } : null;
      } else if (window.projectStorage && typeof window.projectStorage.loadProject === 'function') {
        projectData = window.projectStorage.loadProject(projectId);
      }
    } catch (e) {
      console.warn('⚠️ Snapshot: projectStorage.loadProject falló', e);
    }

    if (!projectData) {
      try {
        const raw = localStorage.getItem(`nutriplant_project_${projectId}`);
        if (raw) projectData = JSON.parse(raw);
      } catch (e) {
        console.warn('⚠️ Snapshot: localStorage parse falló', e);
      }
    }

    const freshness = normalized
      ? {
          status: normalized.freshness || 'unknown',
          source: normalized.freshness === 'cloud_newer' ? 'cloud' : 'local',
          cloudUpdatedAt: normalized.cloudUpdatedAt || null,
          localUpdatedAt: normalized.localUpdatedAt || null
        }
      : this.getCloudFreshnessForProject(projectId, projectData);
    const signals = projectData ? this.getCrossModuleSignals(projectData) : [];
    const openMeta = window._np_project_freshness_meta || null;

    return {
      projectId,
      module,
      projectData,
      freshness,
      openFreshness: openMeta && openMeta.projectId === projectId ? openMeta : null,
      signals,
      builtAt: new Date().toISOString()
    };
  }

  refreshContextSnapshot(reason = 'manual') {
    this.contextSnapshot = this.getUnifiedProjectSnapshot();
    this.contextSnapshot.reason = reason;
    const pid = this.contextSnapshot.projectId;
    const st = window.__nutriplantRadarNdviStatus;
    const stale =
      !st ||
      String(st.projectId || '') !== String(pid || '') ||
      (st.updatedAt && Date.now() - new Date(st.updatedAt).getTime() > 120000);
    if (pid && stale && typeof window.refreshRadarNdviStatus === 'function') {
      window.refreshRadarNdviStatus().catch(() => {});
    }
  }

  // Lee el último resultado de enmienda disponible, priorizando el cálculo en pantalla
  getLiveAmendmentResult() {
    // 1) Resultado recién calculado (seteado por dashboard.js)
    const fromRuntime = window.__nutriplantLastAmendmentResult || null;
    if (fromRuntime && (fromRuntime.type || fromRuntime.amount || fromRuntime.ca || fromRuntime.so4)) {
      const amt = String(fromRuntime.amount || '').trim();
      return {
        type: String(fromRuntime.type || '').trim(),
        amount: amt ? (amt.includes('kg') ? amt : `${amt} kg/ha`) : '',
        ca: String(fromRuntime.ca || '').trim(),
        so4: String(fromRuntime.so4 || '').trim(),
        source: 'runtime'
      };
    }

    // 2) Lectura del DOM "simple" (si existen esos campos)
    const typeEl = document.getElementById('amendment-type');
    const amountEl = document.getElementById('amendment-amount');
    if (typeEl || amountEl) {
      const type = String(typeEl?.textContent || '').trim();
      const amount = String(amountEl?.textContent || '').trim();
      if ((type && type !== '-') || (amount && amount !== '-')) {
        return { type, amount, ca: '', so4: '', source: 'dom-basic' };
      }
    }

    // 3) Lectura del DOM "detallado" (tabla de resultados)
    const resultsSection = document.getElementById('amendment-results');
    if (resultsSection) {
      const row = resultsSection.querySelector('table.results-table tbody tr');
      if (row) {
        const cells = row.querySelectorAll('td');
        const type = String(cells[0]?.textContent || '').replace(/^⚠️\s*/, '').trim();
        const amountRaw = String(cells[1]?.textContent || '').trim();
        const ca = String(cells[3]?.textContent || '').trim();
        const so4 = String(cells[5]?.textContent || '').trim();
        const amount = amountRaw && amountRaw !== '-' ? `${amountRaw} kg/ha` : '';
        if (type || amount || (ca && ca !== '-') || (so4 && so4 !== '-')) {
          return {
            type,
            amount,
            ca: ca !== '-' ? ca : '',
            so4: so4 !== '-' ? so4 : '',
            source: 'dom-table'
          };
        }
      }
    }

    return null;
  }

  // Captura en vivo de los 3 bloques clave de Enmienda para el prompt
  getLiveAmendmentScreenBlocks() {
    const out = {
      availableTable: '',
      soilReachPercent: '',
      calcResultsText: '',
      targetMeq: ''
    };

    // Meq a ajustar (K, Ca, Mg, H, Na, Al) — valores usados en el cálculo; NutriPlant sugiere pero el usuario puede modificarlos
    const kT = document.getElementById('k-target'), caT = document.getElementById('ca-target'), mgT = document.getElementById('mg-target');
    const hT = document.getElementById('h-target'), naT = document.getElementById('na-target'), alT = document.getElementById('al-target');
    const meqVals = [];
    if (kT && kT.value !== '') meqVals.push(`K:${kT.value}`);
    if (caT && caT.value !== '') meqVals.push(`Ca:${caT.value}`);
    if (mgT && mgT.value !== '') meqVals.push(`Mg:${mgT.value}`);
    if (hT && hT.value !== '') meqVals.push(`H:${hT.value}`);
    if (naT && naT.value !== '') meqVals.push(`Na:${naT.value}`);
    if (alT && alT.value !== '') meqVals.push(`Al:${alT.value}`);
    if (meqVals.length) out.targetMeq = meqVals.join(', ');

    // 1) 🧪 Enmiendas Disponibles (tabla de composiciones)
    const tbody = document.getElementById('amendments-table-body');
    if (tbody) {
      const rows = Array.from(tbody.querySelectorAll('tr'));
      if (rows.length > 0) {
        // Resumen compacto: Enmienda + %K/%Ca/%Mg/%SO4 (y bandera de selección)
        const parsed = rows.slice(0, 12).map((row) => {
          const cells = row.querySelectorAll('td');
          if (cells.length < 10) return null;
          const name = String(cells[0]?.textContent || '').trim();
          const k = String(cells[3]?.textContent || '').trim() || '-';
          const ca = String(cells[4]?.textContent || '').trim() || '-';
          const mg = String(cells[5]?.textContent || '').trim() || '-';
          const so4 = String(cells[6]?.textContent || '').trim() || '-';
          const actionBtn = row.querySelector('.btn-select-amendment');
          const isSelected = !!(actionBtn && actionBtn.classList.contains('selected'));
          if (!name) return null;
          return `${isSelected ? '[SEL]' : '[ ]'} ${name} | %K:${k} | %Ca:${ca} | %Mg:${mg} | %SO4:${so4}`;
        }).filter(Boolean);
        if (parsed.length) out.availableTable = parsed.join('\n');
      }
    }

    // 2) % Superficie de suelo considerada (input)
    const soilReachEl = document.getElementById('soil-reach-percent');
    if (soilReachEl) {
      const v = String(soilReachEl.value || '').trim();
      if (v) out.soilReachPercent = v;
    }

    // 3) 📊 Resultados del Cálculo de Enmiendas (bloque visible en pantalla)
    const resultsEl = document.getElementById('amendment-results');
    if (resultsEl) {
      const txt = String(resultsEl.innerText || '').replace(/\s+/g, ' ').trim();
      if (txt && txt.length > 30) out.calcResultsText = txt.slice(0, 2500);
    }

    return out;
  }

  getLiveGranularRequirementBlocks() {
    const out = { cultivo: '', rendimiento: '', tableSummary: '' };
    const cropEl = document.getElementById('granularRequerimientoCropType');
    const yieldEl = document.getElementById('granularRequerimientoTargetYield');
    if (cropEl) {
      const opt = cropEl.options[cropEl.selectedIndex];
      out.cultivo = (opt && opt.text) ? opt.text.trim() : (cropEl.value || '').trim();
    }
    if (yieldEl && yieldEl.value !== '') out.rendimiento = String(yieldEl.value).trim();
    const nutrients = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B'];
    const rows = [];
    const extract = [], total = [], adj = [], eff = [], real = [];
    nutrients.forEach(n => {
      const e = document.getElementById(`granular-extract-${n}`);
      const t = document.getElementById(`granular-extraccion-total-${n}`);
      const a = document.getElementById(`granular-adj-${n}`);
      const f = document.getElementById(`granular-eff-${n}`);
      const r = document.getElementById(`granular-req-${n}`);
      if (e && e.value) extract.push(`${n}:${e.value}`);
      if (t && t.textContent) total.push(`${n}:${t.textContent.trim()}`);
      if (a && a.value) adj.push(`${n}:${a.value}`);
      if (f && f.value) eff.push(`${n}:${f.value}%`);
      if (r && r.textContent) real.push(`${n}:${r.textContent.trim()}`);
    });
    if (extract.length) rows.push('Extracción por tonelada (kg/ton): ' + extract.join(', '));
    if (total.length) rows.push('Extracción total (kg/ha): ' + total.join(', '));
    if (adj.length) rows.push('Ajuste por suelo: ' + adj.join(', '));
    if (eff.length) rows.push('Eficiencia (%): ' + eff.join(', '));
    if (real.length) rows.push('Requerimiento real (kg/ha): ' + real.join(', '));
    if (rows.length) out.tableSummary = rows.join('\n');
    return out;
  }

  buildFertiSourceShareChatLine(prog) {
    if (!prog || !Array.isArray(prog.weeks) || !prog.weeks.length) return '';
    const keys = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B', 'Zn', 'Cu', 'Mo'];
    const ferti = { N: 0, P2O5: 0, K2O: 0, CaO: 0, MgO: 0, SO4: 0, Fe: 0, Mn: 0, B: 0, Zn: 0, Cu: 0, Mo: 0 };
    prog.weeks.forEach(w => {
      const t = (w && w.totals) || {};
      ferti.N += (parseFloat(t.N_NO3) || 0) + (parseFloat(t.N_NH4) || 0);
      keys.forEach(k => {
        if (k === 'N') return;
        if (k === 'SO4') ferti.SO4 += (parseFloat(t.SO4) || 0) + (parseFloat(t.S) || 0) * 3;
        else ferti[k] += parseFloat(t[k]) || 0;
      });
    });
    const base = (prog && prog.baseContribution) || {};
    const parts = keys.map(k => {
      const f = Math.max(0, ferti[k] || 0);
      const g = k === 'SO4'
        ? (parseFloat(base.SO4) || 0) + (parseFloat(base.S) || 0) * 3
        : (parseFloat(base[k]) || 0);
      const tot = f + Math.max(0, g);
      if (!(tot > 1e-12)) return null;
      const fp = Math.round((1000 * f) / tot) / 10;
      return `${k} ferti ${fp}% / granular ${Math.round((100 - fp) * 10) / 10}%`;
    }).filter(Boolean);
    if (!parts.length) return '';
    return 'Tabla % fertirriego vs granular de base (ciclo, sin agua; N granular = N total): ' + parts.join('; ') + '.';
  }

  getLiveFertirriegoBlocks() {
    const out = { subsection: '', cultivo: '', rendimiento: '', tableSummary: '', ionicEqSummary: '', macroIonicSummary: '', sourceShareSummary: '', waterContributionSummary: '', baseContributionSummary: '' };
    const activeBtn = document.querySelector('.fertirriego-tabs .tab-button.active');
    const tab = activeBtn && activeBtn.getAttribute('data-tab');
    if (tab === 'extraccion') out.subsection = 'Requerimiento Nutricional';
    else if (tab === 'programa') out.subsection = 'Programa de Nutrición';
    else if (tab === 'graficas') {
      out.subsection = 'Dinámica Nutricional';
      const share = document.getElementById('fertiChartsSourceShareWrap');
      if (share && !share.hidden && share.textContent) {
        out.sourceShareSummary = share.innerText.replace(/\s+/g, ' ').trim().slice(0, 700);
      }
      const insights = document.getElementById('fertiChartsStageInsightsWrap');
      if (insights && insights.textContent) {
        out.macroIonicSummary = insights.innerText.replace(/\s+/g, ' ').trim().slice(0, 1200);
      }
    }
    const cropEl = document.getElementById('fertirriegoCropType');
    const yieldEl = document.getElementById('fertirriegoTargetYield');
    if (cropEl) {
      const opt = cropEl.options[cropEl.selectedIndex];
      out.cultivo = (opt && opt.text) ? opt.text.trim() : (cropEl.value || '').trim();
    }
    if (yieldEl && yieldEl.value !== '') out.rendimiento = String(yieldEl.value).trim();
    const nutrients = ['N', 'P2O5', 'K2O', 'CaO', 'MgO', 'SO4', 'Fe', 'Mn', 'B'];
    const rows = [];
    const extract = [], total = [], adj = [], eff = [], real = [];
    nutrients.forEach(n => {
      const e = document.getElementById(`ferti-extract-${n}`);
      const t = document.getElementById(`extraccion-total-${n}`);
      const a = document.getElementById(`ferti-adj-${n}`);
      const f = document.getElementById(`ferti-eff-${n}`);
      const r = document.getElementById(`ferti-req-${n}`);
      if (e && e.value) extract.push(`${n}:${e.value}`);
      if (t && t.textContent) total.push(`${n}:${t.textContent.trim()}`);
      if (a && a.value) adj.push(`${n}:${a.value}`);
      if (f && f.value) eff.push(`${n}:${f.value}%`);
      if (r && r.textContent) real.push(`${n}:${r.textContent.trim()}`);
    });
    if (extract.length) rows.push('Extracción por tonelada (kg/ton): ' + extract.join(', '));
    if (total.length) rows.push('Extracción total (kg/ha): ' + total.join(', '));
    if (adj.length) rows.push('Ajuste por suelo: ' + adj.join(', '));
    if (eff.length) rows.push('Eficiencia (%): ' + eff.join(', '));
    if (real.length) rows.push('Requerimiento real (kg/ha): ' + real.join(', '));
    if (rows.length) out.tableSummary = rows.join('\n');
    const eqBlock = document.getElementById('fertiIonicEqBlock');
    if (eqBlock && eqBlock.textContent) {
      out.ionicEqSummary = eqBlock.innerText.replace(/\s+/g, ' ').trim().slice(0, 900);
    }
    const waterN = document.getElementById('fertiWaterN');
    const waterCl = document.getElementById('fertiWaterCl');
    const waterParts = [];
    if (waterN && waterN.value !== '' && parseFloat(waterN.value) !== 0) waterParts.push(`N-NO₃⁻:${waterN.value} kg/ha`);
    if (waterCl && waterCl.value !== '' && parseFloat(waterCl.value) !== 0) waterParts.push(`Cl⁻:${waterCl.value} kg/ha`);
    if (waterParts.length) out.waterContributionSummary = waterParts.join(', ');
    const baseParts = [];
    ['N','P2O5','K2O','CaO','MgO','SO4','Fe','Mn','B','Zn','Cu','Mo','SiO2','Cl'].forEach(n => {
      const el = document.getElementById(`fertiBase${n}`);
      if (el && el.value !== '' && parseFloat(el.value) !== 0) baseParts.push(`${n}:${el.value} kg/ha`);
    });
    if (baseParts.length) out.baseContributionSummary = baseParts.join(', ');
    return out;
  }

  getLiveHidroponiaBlocks() {
    const out = { subsection: '', volume: '', objectiveSummary: '', waterSummary: '', missingSummary: '', solutionMeqTable: '', solutionPercentTable: '', solutionPpmTable: '', nitrogenSummary: '', triangleInfo: '', fertMeqSummary: '', fertLegendSummary: '', acidVolumeLegend: '' };
    const activeBtn = document.querySelector('.hydroponia-tabs .tab-button.active');
    const tab = activeBtn && activeBtn.getAttribute('data-tab');
    if (tab === 'hidro-solucion') {
      out.subsection = 'Solución por etapa';
      const meqWrap = document.getElementById('hydroMeqTableWrap');
      const pctWrap = document.getElementById('hydroMeqPercentWrap');
      const ppmWrap = document.getElementById('hydroPpmTableWrap');
      const nSum = document.getElementById('hydroNitrogenSummaryText');
      const tri = document.getElementById('hydroTriangleInfoCombined');
      if (meqWrap && meqWrap.textContent) out.solutionMeqTable = meqWrap.innerText.replace(/\s+/g, ' ').trim().slice(0, 800);
      if (pctWrap && pctWrap.textContent) out.solutionPercentTable = pctWrap.innerText.replace(/\s+/g, ' ').trim().slice(0, 600);
      if (ppmWrap && ppmWrap.textContent) out.solutionPpmTable = ppmWrap.innerText.replace(/\s+/g, ' ').trim().slice(0, 800);
      if (nSum && nSum.textContent) out.nitrogenSummary = nSum.textContent.replace(/\s+/g, ' ').trim();
      if (tri && tri.textContent) out.triangleInfo = tri.textContent.replace(/\s+/g, ' ').trim().slice(0, 500);
    } else if (tab === 'hidro-calculo') {
      out.subsection = 'Cálculo de fertilizantes';
      const meqWrap = document.getElementById('hydroFertMeqWrap');
      const fertLegend = document.querySelector('.hydro-fert-split-legend');
      const acidBox = document.getElementById('hydroAcidSummary');
      if (meqWrap && meqWrap.textContent) out.fertMeqSummary = meqWrap.innerText.replace(/\s+/g, ' ').trim().slice(0, 700);
      if (fertLegend && fertLegend.textContent) out.fertLegendSummary = fertLegend.textContent.replace(/\s+/g, ' ').trim().slice(0, 500);
      if (acidBox && acidBox.textContent && acidBox.textContent.trim()) {
        out.acidVolumeLegend = acidBox.textContent.replace(/\s+/g, ' ').trim().slice(0, 700);
      }
      try {
        const raw = localStorage.getItem('hydroCustomMaterials_global_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          const items = Array.isArray(parsed?.items) ? parsed.items : [];
          if (items.length) {
            out.catalogSummary = items.map(m => {
              const name = m.name || m.id || '?';
              const pcts = ['N_NH4', 'N_NO3', 'P', 'K', 'Ca', 'Mg', 'S', 'Cl'].filter(n => m[n] != null && Number(m[n]) !== 0).map(n => `${n}:${m[n]}%`).slice(0, 8).join(', ');
              return pcts ? `${name} (${pcts})` : name;
            }).join('; ');
          }
        }
      } catch (_) {}
    }
    const vEl = document.getElementById('hydroVolumeWaterM3');
    const tEl = document.getElementById('hydroTankVolumeL');
    const rEl = document.getElementById('hydroInjectionRate');
    if (vEl && tEl && rEl) {
      const v = (vEl.value || vEl.getAttribute('value') || '').trim();
      const t = (tEl.value || tEl.getAttribute('value') || '').trim();
      const r = (rEl.value || rEl.getAttribute('value') || '').trim();
      if (v || t || r) out.volume = `${v || '—'} m³, tanque ${t || '—'} L, inyección ${r || '—'} L/m³`;
    }
    const objGrid = document.getElementById('hydroObjectiveGrid');
    if (objGrid && objGrid.querySelectorAll('.hydro-grid-item').length) {
      const items = Array.from(objGrid.querySelectorAll('.hydro-grid-item'));
      const parts = items.map(item => {
        const label = item.querySelector('.hydro-grid-label');
        const value = item.querySelector('.hydro-grid-value');
        if (label && value) return (label.textContent || '').trim() + ': ' + (value.textContent || '').trim();
        return '';
      }).filter(Boolean);
      if (parts.length) out.objectiveSummary = parts.join(', ');
    }
    const waterGrid = document.getElementById('hydroWaterGrid');
    if (waterGrid) {
      const inputs = waterGrid.querySelectorAll('input[data-water-nutrient]');
      const parts = Array.from(inputs).map(inp => {
        const n = inp.getAttribute('data-water-nutrient');
        const val = (inp.value || '').trim();
        if (n && (val || val === '0')) return `${n}: ${val}`;
        return '';
      }).filter(Boolean);
      if (parts.length) out.waterSummary = parts.join(', ');
    }
    const missGrid = document.getElementById('hydroMissingGrid');
    if (missGrid && missGrid.querySelectorAll('.hydro-grid-item').length) {
      const items = Array.from(missGrid.querySelectorAll('.hydro-grid-item'));
      const parts = items.map(item => {
        const label = item.querySelector('.hydro-grid-label');
        const value = item.querySelector('.hydro-grid-value');
        if (label && value) return (label.textContent || '').trim() + ': ' + (value.textContent || '').trim();
        return '';
      }).filter(Boolean);
      if (parts.length) out.missingSummary = parts.join(', ');
    }
    return out;
  }

  getLiveReportesBlocks() {
    const out = { reportCount: 0, reportTitles: [], hasNoReportsMessage: false };
    const listEl = document.getElementById('reportsList');
    if (!listEl) return out;
    const noReports = listEl.querySelector('.no-reports');
    if (noReports) {
      out.hasNoReportsMessage = true;
      return out;
    }
    const items = listEl.querySelectorAll('.report-item');
    out.reportCount = items.length;
    items.forEach(item => {
      const h4 = item.querySelector('h4');
      if (h4 && h4.textContent) out.reportTitles.push(h4.textContent.replace(/^📄\s*/, '').trim());
    });
    return out;
  }

  getLiveAnalisisSueloBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', physical: null, ph: null, fertilitySummary: null, soilFertilityLogic: null };
    const container = document.getElementById('soil-analysis-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('soil-analyses-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('soil-analysis-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('soil-meta-title');
      const dateInp = document.getElementById('soil-meta-date');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      const textural = document.getElementById('soil-physical-texturalClass');
      if (textural && textural.value) out.physical = { texturalClass: textural.value.trim() };
      const phInp = document.getElementById('soil-phSection-ph');
      if (phInp && phInp.value !== '') out.ph = { ph: phInp.value };
      const mo = document.getElementById('soil-fertility-mo');
      const p = document.getElementById('soil-fertility-p');
      const k = document.getElementById('soil-fertility-k');
      if (mo || p || k) {
        out.fertilitySummary = {};
        if (mo && mo.value !== '') out.fertilitySummary.mo = mo.value;
        if (p && p.value !== '') out.fertilitySummary.p = p.value;
        if (k && k.value !== '') out.fertilitySummary.k = k.value;
      }
      const gv = (id) => {
        const el = document.getElementById(id);
        if (!el) return '';
        const v = (el.value != null ? el.value : el.textContent) || '';
        return String(v).trim();
      };
      const cicInput = gv('soil-cations-cic');
      const cicSpan = gv('soil-cic-params');
      const cicStr = (cicInput && cicInput !== '—') ? cicInput : (cicSpan && cicSpan !== '—' ? cicSpan : '');
      const cicNum = parseFloat(String(cicStr).replace(',', '.'));
      const computedIdeal = (!isNaN(cicNum) && cicNum > 0) ? computeNutriPlantSoilKCaMgIdealPpmFromCic(cicNum) : null;
      const pMethEl = document.getElementById('soil-fertility-pMethod');
      const tdText = (id) => {
        const el = document.getElementById(id);
        if (!el) return '';
        const t = (el.textContent || '').trim();
        return t && t !== '—' ? t : '';
      };
      out.soilFertilityLogic = {
        cic: cicStr || null,
        formulaKCaMgPpm: computedIdeal,
        labK: gv('soil-fertility-k') || null,
        labCa: gv('soil-fertility-ca') || null,
        labMg: gv('soil-fertility-mg') || null,
        idealK: gv('soil-fertility-ideal-k') || null,
        idealCa: gv('soil-fertility-ideal-ca') || null,
        idealMg: gv('soil-fertility-ideal-mg') || null,
        idealP: gv('soil-fertility-ideal-p') || null,
        pMethod: (pMethEl && pMethEl.value) ? pMethEl.value : null,
        microMethod: (document.getElementById('soil-fertility-microMethod') || {}).value || null,
        bMethod: (document.getElementById('soil-fertility-bMethod') || {}).value || null,
        meqCa: gv('soil-cations-ca') || null,
        meqMg: gv('soil-cations-mg') || null,
        meqK: gv('soil-cations-k') || null,
        depthCm: gv('soil-fertility-depthCm') || null,
        reachPct: gv('soil-fertility-reachPct') || null,
        bulkDensityGcm3: gv('soil-physical-bulkDensity') || null,
        kgHaK: tdText('soil-kgha-k') || null,
        kgHaCa: tdText('soil-kgha-ca') || null,
        kgHaMg: tdText('soil-kgha-mg') || null
      };
    }
    return out;
  }

  getLiveSolucionNutritivaBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', general: null, cationsSummary: null, anionsSummary: null };
    const container = document.getElementById('solucion-nutritiva-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('solucion-nutritiva-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('solucion-nutritiva-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('sn-meta-title');
      const dateInp = document.getElementById('sn-meta-date');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      const ce = document.getElementById('sn-general-ce');
      const ph = document.getElementById('sn-general-ph');
      const ras = document.getElementById('sn-general-ras');
      if ((ce && ce.value !== '') || (ph && ph.value !== '') || (ras && ras.value !== '')) {
        out.general = {};
        if (ce && ce.value !== '') out.general.ce = ce.value;
        if (ph && ph.value !== '') out.general.ph = ph.value;
        if (ras && ras.value !== '') out.general.ras = ras.value;
      }
      const kPpm = document.getElementById('sn-k-ppm');
      const caPpm = document.getElementById('sn-ca-ppm');
      const no3Ppm = document.getElementById('sn-no3-ppm');
      if (kPpm || caPpm || no3Ppm) {
        out.cationsSummary = {};
        out.anionsSummary = {};
        if (kPpm && kPpm.value !== '') out.cationsSummary.k = kPpm.value;
        if (caPpm && caPpm.value !== '') out.cationsSummary.ca = caPpm.value;
        if (no3Ppm && no3Ppm.value !== '') out.anionsSummary.no3 = no3Ppm.value;
      }
    }
    return out;
  }

  getLiveExtractoPastaBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', general: null, cationsSummary: null, anionsSummary: null };
    const container = document.getElementById('extracto-pasta-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('extracto-pasta-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('extracto-pasta-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('ep-meta-title');
      const dateInp = document.getElementById('ep-meta-date');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      const cee = document.getElementById('ep-general-cee');
      const ras = document.getElementById('ep-general-ras');
      const phe = document.getElementById('ep-general-phe');
      if ((cee && cee.value !== '') || (ras && ras.value !== '') || (phe && phe.value !== '')) {
        out.general = {};
        if (cee && cee.value !== '') out.general.ce = cee.value;
        if (ras && ras.value !== '') out.general.ras = ras.value;
        if (phe && phe.value !== '') out.general.phe = phe.value;
      }
      const kPpm = document.getElementById('ep-k-ppm');
      const caPpm = document.getElementById('ep-ca-ppm');
      const no3Ppm = document.getElementById('ep-no3-ppm');
      if (kPpm || caPpm || no3Ppm) {
        out.cationsSummary = {};
        out.anionsSummary = {};
        if (kPpm && kPpm.value !== '') out.cationsSummary.k = kPpm.value;
        if (caPpm && caPpm.value !== '') out.cationsSummary.ca = caPpm.value;
        if (no3Ppm && no3Ppm.value !== '') out.anionsSummary.no3 = no3Ppm.value;
      }
    }
    return out;
  }

  getLiveAguaBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', m3Riego: '', general: null, cationsSummary: null, anionsSummary: null };
    const container = document.getElementById('agua-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('agua-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('agua-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('aw-meta-title');
      const dateInp = document.getElementById('aw-meta-date');
      const m3Inp = document.getElementById('aw-m3-riego');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      if (m3Inp && m3Inp.value !== '') out.m3Riego = m3Inp.value.trim();
      const ce = document.getElementById('aw-general-ce');
      const ras = document.getElementById('aw-general-ras');
      const ph = document.getElementById('aw-general-ph');
      if ((ce && ce.value !== '') || (ras && ras.value !== '') || (ph && ph.value !== '')) {
        out.general = {};
        if (ce && ce.value !== '') out.general.ce = ce.value;
        if (ras && ras.value !== '') out.general.ras = ras.value;
        if (ph && ph.value !== '') out.general.ph = ph.value;
      }
      const kPpm = document.getElementById('aw-k-ppm');
      const caPpm = document.getElementById('aw-ca-ppm');
      const no3Ppm = document.getElementById('aw-no3-ppm');
      if (kPpm || caPpm || no3Ppm) {
        out.cationsSummary = {};
        out.anionsSummary = {};
        if (kPpm && kPpm.value !== '') out.cationsSummary.k = kPpm.value;
        if (caPpm && caPpm.value !== '') out.cationsSummary.ca = caPpm.value;
        if (no3Ppm && no3Ppm.value !== '') out.anionsSummary.no3 = no3Ppm.value;
      }
    }
    return out;
  }

  getLiveFoliarBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', macrosSummary: null, microsSummary: null, ratiosSummary: null };
    const container = document.getElementById('foliar-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('foliar-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('foliar-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('f-meta-title');
      const dateInp = document.getElementById('f-meta-date');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      const nEl = document.getElementById('f-macro-N');
      const kEl = document.getElementById('f-macro-K');
      const pEl = document.getElementById('f-macro-P');
      if (nEl || kEl || pEl) {
        out.macrosSummary = {};
        if (nEl && nEl.value !== '') out.macrosSummary.N = nEl.value;
        if (pEl && pEl.value !== '') out.macrosSummary.P = pEl.value;
        if (kEl && kEl.value !== '') out.macrosSummary.K = kEl.value;
      }
      const feEl = document.getElementById('f-micro-Fe');
      const bEl = document.getElementById('f-micro-B');
      if (feEl || bEl) {
        out.microsSummary = {};
        if (feEl && feEl.value !== '') out.microsSummary.Fe = feEl.value;
        if (bEl && bEl.value !== '') out.microsSummary.B = bEl.value;
      }
      if (window.NpFoliarRatios && Array.isArray(window.NpFoliarRatios.RATIOS)) {
        const ratioParts = [];
        window.NpFoliarRatios.RATIOS.forEach((def) => {
          const actEl = document.getElementById('f-ratio-actual-' + def.id);
          const ideEl = document.getElementById('f-ratio-ideal-' + def.id);
          const dopEl = document.getElementById('f-ratio-dop-' + def.id);
          const actual = actEl && actEl.textContent && actEl.textContent !== '—' ? actEl.textContent.trim() : '';
          const ideal = ideEl && ideEl.textContent && ideEl.textContent !== '—' ? ideEl.textContent.trim() : '';
          const dop = dopEl && dopEl.textContent && dopEl.textContent !== '—' ? dopEl.textContent.trim() : '';
          if (actual || ideal) ratioParts.push({ label: def.label, actual, ideal, dop });
        });
        if (ratioParts.length) out.ratiosSummary = ratioParts;
      }
    }
    return out;
  }

  getLiveFrutaBlocks() {
    const out = { visible: false, reportTitles: [], currentId: '', currentTitle: '', currentDate: '', macrosSummary: null, calidadSummary: null };
    const container = document.getElementById('fruta-tab-container');
    if (!container) return out;
    out.visible = true;
    const listEl = document.getElementById('fruta-list');
    if (listEl) {
      listEl.querySelectorAll('.soil-analysis-card').forEach(card => {
        const titleEl = card.querySelector('.soil-analysis-card-title');
        if (titleEl && titleEl.textContent) out.reportTitles.push(titleEl.textContent.trim());
      });
    }
    const wrap = document.getElementById('fruta-form-wrap');
    if (wrap && wrap.style.display !== 'none') {
      out.currentId = wrap.getAttribute('data-current-id') || '';
      const titleInp = document.getElementById('fru-meta-title');
      const dateInp = document.getElementById('fru-meta-date');
      if (titleInp) out.currentTitle = (titleInp.value || '').trim();
      if (dateInp) out.currentDate = (dateInp.value || '').trim();
      const nEl = document.getElementById('fru-macro-N');
      const kEl = document.getElementById('fru-macro-K');
      const brixEl = document.getElementById('fru-calidad-brix');
      if (nEl || kEl) {
        out.macrosSummary = {};
        if (nEl && nEl.value !== '') out.macrosSummary.N = nEl.value;
        if (kEl && kEl.value !== '') out.macrosSummary.K = kEl.value;
      }
      if (brixEl && brixEl.value !== '') {
        out.calidadSummary = { brix: brixEl.value };
      }
    }
    return out;
  }

  getLiveVPDBlocks() {
    const out = { visible: false, envTemp: '', envHumidity: '', advAirTemp: '', advHumidity: '', mode: 'leaf', leafTemp: '', solarRadiation: '', hasLocation: false };
    const envTempEl = document.getElementById('vpd-env-temp');
    const advAirEl = document.getElementById('vpd-adv-air-temp');
    if (!envTempEl && !advAirEl) return out;
    out.visible = true;
    const envHumEl = document.getElementById('vpd-env-humidity');
    if (envTempEl && envTempEl.value !== '') out.envTemp = envTempEl.value.trim();
    if (envHumEl && envHumEl.value !== '') out.envHumidity = envHumEl.value.trim();
    if (advAirEl && advAirEl.value !== '') out.advAirTemp = advAirEl.value.trim();
    const advHumEl = document.getElementById('vpd-adv-humidity');
    if (advHumEl && advHumEl.value !== '') out.advHumidity = advHumEl.value.trim();
    const leafRadio = document.querySelector('input[name="vpd-mode"][value="leaf"]');
    const radRadio = document.querySelector('input[name="vpd-mode"][value="radiation"]');
    if (radRadio && radRadio.checked) {
      out.mode = 'radiation';
      const solarEl = document.getElementById('vpd-solar-radiation');
      if (solarEl && solarEl.value !== '') out.solarRadiation = solarEl.value.trim();
    } else {
      const leafEl = document.getElementById('vpd-leaf-temp');
      if (leafEl && leafEl.value !== '') out.leafTemp = leafEl.value.trim();
    }
    out.hasLocation = !!envTempEl;
    return out;
  }

  buildClimateAnalysisContext(project) {
    if (!project || !project.climateAnalysis || typeof project.climateAnalysis !== 'object') return '';
    const ca = project.climateAnalysis;
    let block = '--- CLIMA: LLUVIA, ET₀ Y BALANCE HÍDRICO ---\n';
    block += 'Pestaña Clima con subpestañas: VPD, Lluvia y ET₀, Tiempo actual. Coordenadas = centro del polígono en Ubicación.\n';
    if (ca.lastTab) {
      const tabLabel =
        ca.lastTab === 'climate-rainfall'
          ? 'Lluvia y ET₀'
          : ca.lastTab === 'climate-live'
            ? 'Tiempo actual'
            : 'VPD';
      block += `Última subpestaña usada: ${tabLabel}\n`;
    }
    const rolling = ca.rolling;
    if (rolling && typeof rolling === 'object') {
      block += 'Ventanas satélite (mm acumulados, Open-Meteo): ';
      const parts = [];
      if (rolling.et0_1d != null || rolling.rain_1d != null) {
        parts.push(`1d ETo ${rolling.et0_1d ?? '—'} / lluvia ${rolling.rain_1d ?? '—'}`);
      }
      if (rolling.et0_7d != null || rolling.rain_7d != null) {
        parts.push(`7d ETo ${rolling.et0_7d ?? '—'} / lluvia ${rolling.rain_7d ?? '—'}`);
      }
      if (rolling.et0_30d != null || rolling.rain_30d != null) {
        parts.push(`30d ETo ${rolling.et0_30d ?? '—'} / lluvia ${rolling.rain_30d ?? '—'}`);
      }
      if (rolling.fetchedAt) parts.push(`actualizado ${rolling.fetchedAt}`);
      block += parts.join('; ') + '\n';
    }
    const irr = ca.irrigationQuickCalc;
    if (irr && typeof irr === 'object') {
      let summary = null;
      try {
        if (typeof window.getClimateIrrigationQuickCalcSummary === 'function') {
          summary = window.getClimateIrrigationQuickCalcSummary();
        }
      } catch (e) {}
      const st = summary && summary.state ? summary.state : irr;
      const res = summary && summary.results ? summary.results : null;
      const period = st.periodDays === 1 || st.periodDays === 30 ? st.periodDays : 7;
      block += `Calculadora balance hídrico (periodo ${period} d): `;
      if (st.cropName) block += `cultivo «${st.cropName}»; `;
      if (st.kc != null) block += `Kc ${st.kc}; `;
      if (res) {
        block += `ETo ${res.et0 ?? '—'} mm (${res.et0Source || '—'}); lluvia ${res.rain ?? '—'} mm (${res.rainSource || '—'}); `;
        if (res.etc != null) block += `ETc ${res.etc} mm; `;
        if (res.deficitClimate != null) block += `déficit climático ${res.deficitClimate} mm; `;
        if (res.deficitCrop != null) block += `déficit cultivo ${res.deficitCrop} mm; `;
        if (res.irrigationMm != null && st.irrigationValue != null) {
          block += `riego aplicado ${st.irrigationValue} m³ en franja (${res.irrigationMm} mm en franja); `;
        } else if (res.irrigationMm != null) {
          block += `riego ${res.irrigationMm} mm en franja; `;
        }
        if (res.balance != null) block += `balance ${res.balance} mm; `;
        if (res.cropHa != null) block += `área cultivo ${res.cropHa} ha; `;
        if (res.irrigatedHa != null && res.hasSplitArea) {
          block += `franja regada ${res.irrigatedHa} ha; `;
          if (res.deficitCropVol && res.deficitCropVol.wettedMm != null) {
            block += `déficit cultivo en franja ${res.deficitCropVol.wettedMm} mm; `;
          }
          if (res.balanceVol && res.balanceVol.wettedMm != null) {
            block += `balance en franja ${res.balanceVol.wettedMm} mm; `;
          }
        }
        if (res.balanceVol && res.balanceVol.total != null) {
          block += `m³ total balance ${res.balanceVol.total}; `;
        }
      } else {
        if (st.useManualEt0 && st.manualEt0 != null) block += `ETo manual ${st.manualEt0} mm; `;
        if (st.macroTunnelNoRain) block += 'lluvia 0 (macrotúnel); ';
        else if (st.useManualRain && st.manualRain != null) block += `lluvia manual ${st.manualRain} mm; `;
        if (st.irrigationValue != null) {
          block += `riego ${st.irrigationValue} m³ en franja; `;
        }
      }
      if (st.rootReachPct != null) block += `% suelo explorado ${st.rootReachPct}%; `;
      block += 'Kc manual (tabla FAO solo referencia). Estimación rápida: no incluye almacenamiento en suelo, escurrimiento ni drenaje.\n';
    } else {
      block += 'Calculadora balance hídrico: sin datos guardados aún.\n';
    }
    if (ca.lastReading && ca.lastReading.fetchedAt) {
      const lr = ca.lastReading;
      block += `Tiempo actual guardado: T ${lr.temperature ?? '—'} °C, HR ${lr.humidity ?? '—'}%`;
      if (lr.windSpeedKmh != null) block += `, viento ${lr.windSpeedKmh} km/h`;
      block += ` (${lr.fetchedAt})\n`;
    }
    block += '\n';
    return block;
  }

  getProjectContext() {
    let context = '=== DATOS DEL PROYECTO ACTUAL (lo que el usuario tiene en NutriPlant PRO) ===\n';
    context += 'ÚNICO PROYECTO DEL QUE TIENES DATOS EN ESTE CONTEXTO. No uses ni mezcles información de otros proyectos.\n';
    context += 'IMPORTANTE: Usa este bloque como si el usuario te hubiera pegado su pantalla. Tu valor es dar respuestas CONCRETAS, con números y pasos claros que saquen de apuros; evita respuestas genéricas.\n\n';
    try {
      const snapshot = this.contextSnapshot || this.getUnifiedProjectSnapshot();
      const projectId = snapshot.projectId;
      if (!projectId) {
        context += 'No hay proyecto activo seleccionado.\n';
        if (snapshot.module === 'inicio') {
          context += '--- INICIO (vista de proyectos) ---\n';
          context += 'El usuario está en la sección Inicio (pantalla de proyectos recientes).\n';
          const loadProjects = typeof window.np_loadProjects === 'function' ? window.np_loadProjects() : [];
          const projectList = Array.isArray(loadProjects) ? loadProjects : [];
          if (projectList.length === 0) {
            context += 'El usuario no tiene proyectos aún. Para crear uno: botón "+ Nuevo NutriPlant" en la barra superior; luego completar nombre y opcionalmente cultivo, variedad, campo/sector y guardar.\n';
          } else {
            context += `Proyectos del usuario (${projectList.length}):\n`;
            projectList.slice(0, 15).forEach((p, i) => {
              const name = p.title || p.name || 'Sin nombre';
              const cultivo = p.cultivo || p.crop_type || '—';
              context += `  ${i + 1}. ${name} — Cultivo: ${cultivo}\n`;
            });
            if (projectList.length > 15) context += `  ... y ${projectList.length - 15} más.\n`;
            context += 'Para trabajar en un proyecto: pulsar "Abrir" en su tarjeta. Para crear uno nuevo: "+ Nuevo NutriPlant".\n';
          }
          context += '\n';
        }
        return context;
      }
      const project = snapshot.projectData;
      if (!project) {
        context += 'Proyecto no encontrado en la plataforma.\n';
        return context;
      }
      // Resumen ejecutivo (como el “contexto” que se pega en ChatGPT: situación en 2–3 líneas)
      const projName = project.name || project.title || 'Sin nombre';
      const cultivo = project.crop_type || project.cultivo || '—';
      const execSummary = this.buildExecutiveSummary(snapshot);
      context += '--- RESUMEN EJECUTIVO (situación actual en una lectura) ---\n';
      context += `Proyecto: ${projName}. Cultivo: ${cultivo}. Módulo visible: ${snapshot.module}.\n`;
      if (execSummary) context += execSummary + '\n';
      context += '\n';
      context += `Módulo activo: ${snapshot.module}\n`;
      context += `Estado de frescura de datos: ${snapshot.freshness.status}\n`;
      if (snapshot.openFreshness) {
        context += `Última apertura de proyecto: ${snapshot.openFreshness.source} (${snapshot.openFreshness.refreshedAt})\n`;
      }
      if (snapshot.freshness.cloudUpdatedAt || snapshot.freshness.localUpdatedAt) {
        context += `Tiempos de referencia: cloud=${snapshot.freshness.cloudUpdatedAt || 'N/A'}, local=${snapshot.freshness.localUpdatedAt || 'N/A'}\n`;
      }
      context += '\n';

      // --- INICIO (vista de proyectos recientes; útil cuando el usuario pide ayuda para crear/abrir/editar proyectos) ---
      if (snapshot.module === 'inicio' || snapshot.module === 'general') {
        context += '--- INICIO (vista de proyectos) ---\n';
        if (snapshot.module === 'inicio') context += 'El usuario está en la sección Inicio (pantalla de proyectos recientes).\n';
        const loadProjects = typeof window.np_loadProjects === 'function' ? window.np_loadProjects() : [];
        const projectList = Array.isArray(loadProjects) ? loadProjects : [];
        if (projectList.length === 0) {
          context += 'El usuario no tiene proyectos aún. Para crear uno: usar el botón "+ Nuevo NutriPlant" en la barra superior.\n';
        } else {
          context += `Proyectos del usuario (${projectList.length}):\n`;
          projectList.slice(0, 15).forEach((p, i) => {
            const name = p.title || p.name || 'Sin nombre';
            const cultivo = p.cultivo || p.crop_type || '—';
            const variedad = p.variedad || '—';
            const campo = p.campoOsector || '—';
            const isActive = p.id === projectId;
            context += `  ${i + 1}. ${name}${isActive ? ' [PROYECTO ACTIVO]' : ''} — Cultivo: ${cultivo}; Variedad: ${variedad}; Campo/Sector: ${campo}\n`;
          });
          if (projectList.length > 15) context += `  ... y ${projectList.length - 15} más.\n`;
          context += 'En cada tarjeta: Abrir (cargar como activo), Editar (nombre/cultivo/variedad/campo), Duplicar, Eliminar.\n';
        }
        context += '\n';
      }

      // --- Identificación (dejar claro qué proyecto es) ---
      context += '--- PROYECTO ACTUAL (solo este) ---\n';
      context += `ID: ${projectId}\n`;
      context += `Nombre: ${project.name || project.title || 'Sin nombre'}\n`;
      context += `Cultivo: ${project.crop_type || project.cultivo || 'No especificado'}\n`;
      context += `Campo/Sector: ${project.campoOsector || 'No especificado'}\n\n`;

      // --- Interconexiones entre pestañas (usa esto para cruzar datos y guiar al usuario) ---
      context += '--- INTERCONEXIONES ENTRE PESTAÑAS ---\n';
      context += 'Ubicación → VPD ("Obtener del Clima" y Serie VPD usan el centro del polígono; sin polígono no hay clima ni Radar). Ubicación → Radar NDVI/NDMI (Sentinel-2 ~10 m sobre el polígono; ver bloque RADAR y MANUAL RADAR). Reportes (incluyen mapa). Análisis de Suelo (CIC, cationes) → Enmienda. Análisis de Agua → Fertirriego y Hidroponía. Suelo, Foliar, Fruta, Solución/Extracto/Agua → diagnóstico integrado (priorizar suelo → foliar → programa). VPD y Radar → cruzar con riego, suelo y campo. Todas las pestañas → Reportes (PDF).\n\n';

      // --- Ubicación (polígono del predio: puntos en el mapa, superficie, perímetro, coordenadas) ---
      if (project.location) {
        context += '--- UBICACIÓN (polígono del predio en el mapa) ---\n';
        const loc = project.location;
        const hasPolygon = loc.polygon && Array.isArray(loc.polygon) && loc.polygon.length >= 3;
        if (hasPolygon) {
          const n = loc.polygon.length;
          context += `Polígono: ${n} vértices (puntos que el usuario colocó en el mapa).\n`;
          context += `Superficie/Área: ${loc.areaHectares != null ? loc.areaHectares + ' ha' : (loc.area != null ? loc.area + ' m²' : '—')}\n`;
          if (loc.perimeter != null) context += `Perímetro: ${loc.perimeter} m\n`;
          if (loc.center && typeof loc.center === 'object' && loc.center.lat != null && loc.center.lng != null) {
            context += `Coordenadas del centro (lat, lng): ${Number(loc.center.lat).toFixed(6)}, ${Number(loc.center.lng).toFixed(6)}\n`;
          } else if (loc.coordinates && typeof loc.coordinates === 'string' && loc.coordinates.trim()) {
            context += `Coordenadas: ${loc.coordinates.trim()}\n`;
          } else if (loc.polygon.length > 0 && Array.isArray(loc.polygon[0])) {
            const p = loc.polygon[0];
            context += `Primer vértice (lat, lng): ${Number(p[0]).toFixed(6)}, ${Number(p[1]).toFixed(6)}\n`;
          } else if (loc.polygon.length > 0 && typeof loc.polygon[0] === 'object' && loc.polygon[0].lat != null) {
            const p = loc.polygon[0];
            context += `Primer vértice (lat, lng): ${Number(p.lat).toFixed(6)}, ${Number(p.lng).toFixed(6)}\n`;
          }
        } else {
          context += 'Sin polígono definido aún (el usuario puede dibujar puntos en el mapa en la pestaña Ubicación para definir el predio).\n';
        }
        context += '\n';
      }

      context += this.getRadarNdviContext(projectId, project);

      // --- Análisis de suelo INICIAL (datos usados en Enmienda; no confundir con pestaña Análisis de Suelo) ---
      if (project.soilAnalysis) {
        context += '--- ANÁLISIS DE SUELO INICIAL (solo Enmienda: meq/100g = cmol_c/kg misma cifra, CIC — NO es la pestaña Análisis de Suelo) ---\n';
        context += 'Estos son los valores que el usuario usa en la pestaña Enmienda para el cálculo de enmiendas. Si pregunta por "datos de enmienda" o "lo que tengo en enmienda", usa ESTE bloque. Los reportes de la pestaña Análisis de Suelo son otro bloque ("ANÁLISIS DE SUELO (reportes)").\n';
        const ini = project.soilAnalysis.initial || {};
        const props = project.soilAnalysis.properties || {};
        const adj = project.soilAnalysis.adjustments || {};
        context += `Cationes (meq/100g, equiv. cmol_c/kg): K ${ini.k ?? '—'}, Ca ${ini.ca ?? '—'}, Mg ${ini.mg ?? '—'}, Na ${ini.na ?? '—'}, H ${ini.h ?? '—'}, Al ${ini.al ?? '—'}; CIC total: ${ini.cic ?? '—'}\n`;
        if (props.ph > 0) context += `pH: ${props.ph}; `;
        if (props.density > 0) context += `Densidad aparente: ${props.density} g/cm³; `;
        if (props.depth > 0) context += `Profundidad: ${props.depth} cm\n`;
        if (adj.k != null || adj.ca != null || adj.mg != null) {
          context += `Ajustes objetivo (meq a ajustar; NutriPlant sugiere valores pero el usuario puede modificarlos): K ${adj.k ?? '—'}, Ca ${adj.ca ?? '—'}, Mg ${adj.mg ?? '—'}\n`;
        }
        context += '\n';
        context += this.buildSoilConsistencyContext(ini, adj);
      }

      // --- Enmiendas ---
      if (project.amendments) {
        context += '--- ENMIENDAS ---\n';
        const sel = project.amendments.selected;
        if (Array.isArray(sel) && sel.length) context += `Seleccionadas: ${sel.join(', ')}\n`;
        const live = this.getLiveAmendmentResult();
        if (live && (live.type || live.amount || live.ca || live.so4)) {
          context += `Resultado en pantalla (prioridad alta, fuente=${live.source}): Enmienda ${live.type || '—'}; Cantidad ${live.amount || '—'}; Ca²⁺ ${live.ca || '—'}; SO₄²⁻ ${live.so4 || '—'}.\n`;
        } else if (project.amendments.results) {
          const r = project.amendments.results || {};
          context += `Resultados guardados: Enmienda ${r.type || '—'}; Cantidad ${r.amount || '—'}; Ca²⁺ ${r.caContribution || '—'}; Na removido ${r.naRemoval || '—'}.\n`;
        } else {
          context += 'Sin resultado de enmienda visible/guardado en este momento.\n';
        }

        context += '\n';
      }
      // BLOQUES EN VIVO DE PANTALLA (siempre intentar en Enmienda)
      if (snapshot.module === 'enmienda' || document.getElementById('soil-reach-percent') || document.getElementById('amendment-results')) {
        const liveBlocks = this.getLiveAmendmentScreenBlocks();
        context += '--- BLOQUES ENMIENDA (PANTALLA ACTUAL) ---\n';
        if (liveBlocks.targetMeq) context += `Meq a ajustar (valores usados en el cálculo; NutriPlant sugiere pero el usuario puede modificarlos): ${liveBlocks.targetMeq}\n`;
        context += '🧪 Enmiendas Disponibles:\n';
        context += liveBlocks.availableTable ? `${liveBlocks.availableTable}\n` : 'No disponible en pantalla.\n';
        context += '% Superficie de suelo considerada:\n';
        context += liveBlocks.soilReachPercent ? `${liveBlocks.soilReachPercent}%\n` : 'No disponible en pantalla.\n';
        context += '📊 Resultados del Cálculo de Enmiendas:\n';
        context += liveBlocks.calcResultsText ? `${liveBlocks.calcResultsText}\n` : 'No hay resultados visibles aún.\n';
        context += '\n';
      }
      if (project.customAmendments && Array.isArray(project.customAmendments) && project.customAmendments.length) {
        context += `Enmiendas personalizadas: ${project.customAmendments.length} producto(s). Nombres: ${project.customAmendments.map(a => a.name || a.id || '—').join(', ')}\n\n`;
      }

      // --- Nutrición granular (Requerimiento + Programa) ---
      if (project.granular) {
        const g = project.granular;
        context += '--- NUTRICIÓN GRANULAR (Requerimiento + Programa) ---\n';
        context += 'Las dos subsecciones están relacionadas: Requerimiento define la meta (kg/ha); Programa son las aplicaciones que la cubren. NO confundir con Fertirriego: son módulos distintos, cada uno con su propio requerimiento y programa. Los cultivos y fertilizantes personalizados que el usuario agrega aquí corresponden a la pestaña Nutrición Granular.\n';
        context += 'Subsección Requerimiento Nutricional (tabla: extracción/ton, extracción total, ajuste, eficiencia, requerimiento real):\n';
        context += `Cultivo (guardado): ${g.cropType || '—'}; Rendimiento objetivo: ${g.targetYield != null ? g.targetYield + ' ton/ha' : '—'}\n`;
        if (g.requirements && typeof g.requirements === 'object') {
          const req = g.requirements;
          const keys = Object.keys(req).filter(k => typeof req[k] === 'number' && req[k] !== 0);
          if (keys.length) context += `Requerimiento real (kg/ha) guardado: ${keys.map(k => `${k}: ${req[k]}`).join(', ')}\n`;
          if (req.adjustment && typeof req.adjustment === 'object') {
            const adj = Object.entries(req.adjustment).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}:${v}`).slice(0, 8).join(', ');
            if (adj) context += `Ajuste por suelo: ${adj}\n`;
          }
          if (req.efficiency && typeof req.efficiency === 'object') {
            const eff = Object.entries(req.efficiency).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}:${v}%`).slice(0, 8).join(', ');
            if (eff) context += `Eficiencia: ${eff}\n`;
          }
        }
        context += 'Subsección Programa (aplicaciones con dosis y materiales):\n';
        const prog = g.program;
        if (prog && Array.isArray(prog.applications) && prog.applications.length) {
          prog.applications.forEach((app, i) => {
            const title = app.title || `Aplicación ${i + 1}`;
            const dose = app.doseKgHa != null ? app.doseKgHa : '—';
            const mats = (app.materials && app.materials.length) ? app.materials.map(m => (m.name || m.id || '?') + (m.percentage != null ? ` ${m.percentage}%` : '')).join('; ') : 'sin materiales';
            context += `  • ${title}: ${dose} kg/ha. Materiales: ${mats}\n`;
          });
        } else context += '  Sin aplicaciones guardadas.\n';
        context += '\n';
      }
      // BLOQUES EN VIVO GRANULAR (pantalla actual: cultivo, rendimiento, tabla requerimiento)
      if (snapshot.module === 'granular') {
        const liveGranular = this.getLiveGranularRequirementBlocks();
        if (liveGranular.cultivo || liveGranular.rendimiento || liveGranular.tableSummary) {
          context += '--- BLOQUES GRANULAR (PANTALLA ACTUAL) ---\n';
          context += `Cultivo en pantalla: ${liveGranular.cultivo || '—'}\n`;
          context += `Rendimiento objetivo en pantalla: ${liveGranular.rendimiento || '—'} ton/ha\n`;
          if (liveGranular.tableSummary) context += `Tabla Requerimiento Nutricional (valores visibles):\n${liveGranular.tableSummary}\n`;
          context += '\n';
        }
      }

      // --- Fertirriego (Requerimiento + Programa + Gráficas) ---
      if (project.fertirriego) {
        const f = project.fertirriego;
        context += '--- FERTIRRIEGO (Requerimiento + Programa + Gráficas) ---\n';
        context += 'Las tres subsecciones están relacionadas: Requerimiento define la meta (kg/ha); Programa genera los aportes por etapa; Gráficas comparan aporte vs requerimiento. Nutrición Granular sigue siendo un módulo distinto, pero el usuario puede vincular su aporte total como "fertilización de base" dentro del balance de Fertirriego. Los cultivos y fertilizantes/materias personalizados que el usuario agrega aquí corresponden a la pestaña Fertirriego.\n';
        context += 'Subsección Requerimiento Nutricional (tabla: extracción/ton, extracción total, ajuste, eficiencia, requerimiento real):\n';
        context += `Cultivo (guardado): ${f.cropType || '—'}; Rendimiento objetivo: ${f.targetYield != null ? f.targetYield + ' ton/ha' : '—'}\n`;
        if (f.requirements && typeof f.requirements === 'object') {
          const req = f.requirements;
          const keys = Object.keys(req).filter(k => typeof req[k] === 'number' && req[k] !== 0);
          if (keys.length) context += `Requerimiento real (kg/ha) guardado: ${keys.slice(0, 12).map(k => `${k}: ${req[k]}`).join(', ')}${keys.length > 12 ? '...' : ''}\n`;
          if (req.adjustment && typeof req.adjustment === 'object') {
            const adj = Object.entries(req.adjustment).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}:${v}`).slice(0, 8).join(', ');
            if (adj) context += `Ajuste por suelo: ${adj}\n`;
          }
          if (req.efficiency && typeof req.efficiency === 'object') {
            const eff = Object.entries(req.efficiency).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}:${v}%`).slice(0, 8).join(', ');
            if (eff) context += `Eficiencia: ${eff}\n`;
          }
        }
        context += 'Subsección Programa de Nutrición (semanas o meses, fertilizantes, aporte programa + agua + fertilización de base granular):\n';
        const prog = f.program;
        if (prog && Array.isArray(prog.weeks) && prog.weeks.length) {
          const timeUnit = prog.timeUnit === 'mes' ? 'mes' : 'semana';
          const isElemental = prog.mode === true || prog.mode === 'elemental';
          context += `  Unidad de tiempo: ${timeUnit} (programa por ${timeUnit}s). Modo unidades: ${isElemental ? 'elemental (P, K, Ca, Mg, S...)' : 'óxido (P₂O₅, K₂O, CaO, MgO, SO₄...)'}\n`;
          context += `  ${timeUnit === 'mes' ? 'Meses' : 'Semanas'}: ${prog.weeks.length}. `;
          if (prog.columns && prog.columns.length) context += `Fertilizantes/materias: ${prog.columns.map(c => c.name || c.materialId || '?').join(', ')}\n`;
          else context += '\n';
          const nutTotals = { N_NO3: 0, N_NH4: 0, P2O5: 0, K2O: 0, CaO: 0, MgO: 0, S: 0, SO4: 0, Fe: 0, Mn: 0, B: 0 };
          prog.weeks.forEach(w => {
            const t = w.totals || {};
            Object.keys(nutTotals).forEach(n => { nutTotals[n] += parseFloat(t[n]) || 0; });
          });
          const aporteStr = Object.keys(nutTotals).filter(n => nutTotals[n] > 0).map(n => `${n}: ${Math.round(nutTotals[n] * 100) / 100}`).join(', ');
          if (aporteStr) context += `  Aporte total del programa (kg/ha): ${aporteStr}\n`;
        } else context += '  Sin programa guardado.\n';
        const waterOx = (prog && prog.waterContribution) ? prog.waterContribution : (f.program && f.program.waterContribution);
        if (waterOx && typeof waterOx === 'object') {
          const wParts = [];
          if (waterOx.N != null && parseFloat(waterOx.N) !== 0) wParts.push(`N-NO₃⁻(agua):${waterOx.N} kg/ha`);
          if (waterOx.Cl != null && parseFloat(waterOx.Cl) !== 0) wParts.push(`Cl⁻(agua):${waterOx.Cl} kg/ha`);
          if (wParts.length) context += `Aporte por agua guardado: ${wParts.join(', ')}\n`;
        }
        const baseOx = prog && prog.baseContribution;
        if (baseOx && typeof baseOx === 'object') {
          const baseParts = Object.entries(baseOx)
            .filter(([k, v]) => k !== 'S' && v != null && parseFloat(v) !== 0)
            .map(([k, v]) => `${k}:${Math.round(parseFloat(v) * 1000) / 1000} kg/ha`);
          if (baseParts.length) {
            context += `Aporte de fertilización de base traído de Nutrición Granular (valores canónicos en óxido): ${baseParts.join(', ')}. Vinculado: ${prog.granularProgramLinked === true ? 'sí' : 'no'}.\n`;
          }
        }
        const shareLine = this.buildFertiSourceShareChatLine(prog);
        if (shareLine) context += shareLine + '\n';
        context += 'Regla de N del balance: N total disponible = N-NO₃ del fertirriego + N-NH₄ del fertirriego + N-NO₃ del agua + N total de fertilización granular/base.\n';
        context += `Ajuste desde gráficas: disponible. Al arrastrar un punto se recalculan las dosis de fertilizantes y los totales de las semanas; los valores guardados arriba ya reflejan esos ajustes. Fertilizantes bloqueados para ajuste: ${prog && Array.isArray(prog.chartLockedColumnIds) && prog.chartLockedColumnIds.length ? prog.chartLockedColumnIds.join(', ') : 'ninguno'}.\n`;
        context += 'Subsección Gráficas: aportes vs requerimiento + tabla % fertirriego vs % granular de base (ciclo, sin agua) + Macro resumen iónico (% meq: triángulo N-P-S y K-Ca-Mg sin Cl/NH₄; ver MANUAL % meq) y diagrama ternario (fertilizante+agua).\n';
        context += '\n';
      }

      const extCtx = this.buildExtraccionEtapaChatContext(project, projectId);
      if (extCtx) context += extCtx;

      // BLOQUES EN VIVO FERTIRRIEGO (pantalla actual: subsección activa, cultivo, rendimiento, tabla requerimiento)
      if (snapshot.module === 'fertirriego') {
        const liveFerti = this.getLiveFertirriegoBlocks();
        if (liveFerti.cultivo || liveFerti.rendimiento || liveFerti.tableSummary || liveFerti.subsection || liveFerti.ionicEqSummary || liveFerti.macroIonicSummary || liveFerti.sourceShareSummary || liveFerti.waterContributionSummary || liveFerti.baseContributionSummary) {
          context += '--- BLOQUES FERTIRRIEGO (PANTALLA ACTUAL) ---\n';
          if (liveFerti.subsection) context += `Subsección visible: ${liveFerti.subsection}\n`;
          context += `Cultivo en pantalla: ${liveFerti.cultivo || '—'}\n`;
          context += `Rendimiento objetivo en pantalla: ${liveFerti.rendimiento || '—'} ton/ha\n`;
          if (liveFerti.tableSummary) context += `Tabla Requerimiento Nutricional (valores visibles):\n${liveFerti.tableSummary}\n`;
          if (liveFerti.ionicEqSummary) context += `Zona de equilibrio iónico (apoyo para armar el programa; no va en PDF; rangos % fijos; kg y % actuales se mueven con el req): ${liveFerti.ionicEqSummary}\n`;
          if (liveFerti.waterContributionSummary) context += `Aporte por agua (pantalla Programa, kg/ha): ${liveFerti.waterContributionSummary} (N del agua = N-NO₃⁻ en gráficas iónicas)\n`;
          if (liveFerti.baseContributionSummary) context += `Aporte de fertilización de base/granular (pantalla Programa, kg/ha): ${liveFerti.baseContributionSummary} (N granular = N total; no dividir artificialmente en NO₃/NH₄)\n`;
          if (liveFerti.sourceShareSummary) context += `Tabla % fertirriego vs granular (pantalla Dinámica; ciclo, sin agua): ${liveFerti.sourceShareSummary}\n`;
          if (liveFerti.macroIonicSummary) context += `Macro resumen iónico / ternario (etapa visible en Gráficas; interpretar % con MANUAL % meq): ${liveFerti.macroIonicSummary}\n`;
          context += '\n';
        }
      }

      // --- Hidroponía (Solución por etapa + Cálculo de fertilizantes) ---
      const hydro = project.hidroponia || (project.sections && project.sections.hidroponia);
      if (hydro) {
        context += '--- HIDROPONÍA / SOLUCIÓN NUTRITIVA (Proyecto; tag hidroponia — Solución por etapa + Cálculo de fertilizantes + Programa del ciclo) ---\n';
        context += 'En el menú este módulo se llama Solución Nutritiva (💧). Interno: hidroponia. Distinto de Análisis → Solución Nutritiva (laboratorio). Subsecciones relacionadas: Solución por etapa define el objetivo (ppm/meq por etapa); Cálculo de fertilizantes usa ese objetivo, resta el aporte del agua, y calcula fertilizantes y dosis. Aparte: botón «Programa del ciclo» abre plan multi-etapa (modal); se guarda en hidroponia.cycleProgram y puede ir al PDF (hydroCycle).\n';
        context += 'Subsección Solución por etapa: meq/L → % meq y ppm elemental. % meq: triángulo aniones N-NO₃⁻+P+S=100% (sin Cl); triángulo cationes K+Ca+Mg=100% (sin NH₄); NH₄ % sobre K+Ca+Mg+NH₄. Ver MANUAL % meq / BALANCE IÓNICO. Triángulo Steiner: aniones 20–80 / 1,25–10 / 10–70; cationes K 10–65, Ca 22,5–62,5, Mg 0,5–40.\n';
        context += 'Subsección Solución por etapa (datos): etapas con objetivo meq/L y ppm; triángulo de equivalentes.\n';
        if (Array.isArray(hydro.stages) && hydro.stages.length) {
          context += `Etapas (guardado): ${hydro.stages.map(s => s.name || s.id || '—').join(', ')}\n`;
          const active = hydro.stages.find(s => s.id === (hydro.activeStageId || hydro.stages[0]?.id));
          if (active && active.ppm && typeof active.ppm === 'object') {
            const ppm = Object.entries(active.ppm).filter(([, v]) => v != null && Number(v) !== 0).map(([k, v]) => `${k}:${v}`).slice(0, 12).join(', ');
            if (ppm) context += `Objetivo ppm (etapa activa): ${ppm}\n`;
          }
        }
        context += 'Subsección Cálculo de fertilizantes: objetivo (ppm), análisis de agua (ppm, incl. Cl⁻; selector Traer de análisis), requerimiento total (ppm), volumen, tanque, inyección; catálogo precargado + personalizado (% elemental, incl. Cl). Leyenda bajo pendiente: % sobre meq/L (N-NO₃/N-NH₄ y N-NO₃/Cl) solo fertilizantes y solución final (fert+agua). Leyenda de ácido: ácido del análisis, mL/m³, L del análisis vs L del volumen de hidroponía, aviso si los m³ coinciden o no (también en admin/PDF). Extracto de pasta (bloque final): Traer de análisis → comparar vs objetivo; no resta como agua; bajaría = exceso × f (editable); Aplicar sugerencia 1×/análisis.\n';
        if (hydro.waterAnalysisId) context += `Análisis de agua vinculado (waterAnalysisId): ${hydro.waterAnalysisId}\n`;
        if (hydro.acidDoseSummary && typeof hydro.acidDoseSummary === 'object') {
          const ads = hydro.acidDoseSummary;
          if (ads.hasAcid) {
            context += `Resumen ácido guardado: ${ads.acidNameEs || ads.acidId || '—'}; ${Number(ads.mlPerM3 || 0).toFixed(2)} mL/m³; volumen análisis ${ads.analysisVolumeM3 != null ? ads.analysisVolumeM3 : '—'} m³; volumen hidro ${ads.hydroVolumeM3 != null ? ads.hydroVolumeM3 : '—'} m³; L análisis ${ads.analysisTotalLiters != null ? Number(ads.analysisTotalLiters).toFixed(2) : '—'}; L hidro ${ads.totalLiters != null ? Number(ads.totalLiters).toFixed(2) : '—'}; volúmenes coinciden: ${ads.volumesMatch ? 'sí' : 'no'}\n`;
          } else if (ads.waterAnalysisId) {
            context += 'Hay análisis vinculado pero sin ácido válido calculado (revisar HCO₃/CO₃/residual/ácido en Análisis → Agua).\n';
          }
        }
        const catalog = (hydro.customMaterials && Array.isArray(hydro.customMaterials.items)) ? hydro.customMaterials.items : [];
        const hydroPctKeys = ['N_NH4', 'N_NO3', 'P', 'K', 'Ca', 'Mg', 'S', 'Cl'];
        if (catalog.length) {
          context += `Catálogo de fertilizantes disponibles (personalizados, % elemental): ${catalog.map(m => {
            const name = m.name || m.id || '?';
            const pcts = hydroPctKeys.filter(n => m[n] != null && Number(m[n]) !== 0).map(n => `${n}:${m[n]}%`).slice(0, 8).join(', ');
            return pcts ? `${name} (${pcts})` : name;
          }).join('; ')}\n`;
        }
        if (hydro.volumeWaterM3 != null) context += `Volumen agua: ${hydro.volumeWaterM3} m³; `;
        if (hydro.tankVolumeL != null) context += `Tanque: ${hydro.tankVolumeL} L; `;
        if (hydro.injectionRateLperM3 != null) context += `Relación inyección: ${hydro.injectionRateLperM3} L/m³`;
        const vNum = Number(hydro.volumeWaterM3), tNum = Number(hydro.tankVolumeL), rNum = Number(hydro.injectionRateLperM3);
        if (vNum > 0 && rNum > 0) {
          const concL = vNum * rNum;
          context += `. Volumen concentrado necesario: ${concL.toFixed(1)} L`;
          if (tNum > 0) context += `; recargas de tanque: ${Math.ceil(concL / tNum)}`;
          context += '\n';
        } else if (hydro.injectionRateLperM3 != null) context += '\n';
        if (Array.isArray(hydro.fertilizers) && hydro.fertilizers.length) {
          context += `Fertilizantes añadidos al cálculo (${hydro.fertilizers.length}): ${hydro.fertilizers.map(f => (f.name || f.materialId || '?') + (f.dose != null ? ` dosis ${f.dose}` : '')).join('; ')}\n`;
          if (hydro.fertilizerTotalsPpm && typeof hydro.fertilizerTotalsPpm === 'object') {
            const ppm = Object.entries(hydro.fertilizerTotalsPpm).filter(([, v]) => v && Number(v) !== 0).map(([k, v]) => `${k}: ${v}`).join(', ');
            if (ppm) context += `Totales aporte del cálculo (ppm): ${ppm}\n`;
          }
        }
        const cycleCtx = summarizeHydroCycleProgramForContext(hydro.cycleProgram);
        if (cycleCtx) context += cycleCtx;
        else context += 'Programa del ciclo: sin etapas guardadas aún (botón «Programa del ciclo» en Solución Nutritiva; se guarda en hidroponia.cycleProgram).\n\n';
      }
      // BLOQUES EN VIVO HIDROPONÍA (pantalla actual: subsección, volumen/tanque/inyección, objetivo/agua/requerimiento, solución por etapa)
      if (snapshot.module === 'hidroponia') {
        const liveHydro = this.getLiveHidroponiaBlocks();
        if (liveHydro.subsection || liveHydro.volume || liveHydro.objectiveSummary || liveHydro.waterSummary || liveHydro.missingSummary || liveHydro.nitrogenSummary || liveHydro.triangleInfo || liveHydro.fertMeqSummary || liveHydro.fertLegendSummary || liveHydro.acidVolumeLegend) {
          context += '--- BLOQUES HIDROPONÍA / SOLUCIÓN NUTRITIVA (PANTALLA ACTUAL) ---\n';
          if (liveHydro.subsection) context += `Subsección visible: ${liveHydro.subsection}\n`;
          if (liveHydro.volume) context += `Volumen/tanque/inyección: ${liveHydro.volume}\n`;
          if (liveHydro.objectiveSummary) context += `Objetivo de solución (ppm): ${liveHydro.objectiveSummary}\n`;
          if (liveHydro.waterSummary) context += `Análisis de agua (ppm): ${liveHydro.waterSummary}\n`;
          if (liveHydro.missingSummary) context += `Requerimiento total (ppm): ${liveHydro.missingSummary}\n`;
          if (liveHydro.subsection === 'Solución por etapa') {
            context += 'Solución nutritiva por etapa (valores en pantalla; úsalos como referencia principal):\n';
            if (liveHydro.nitrogenSummary) context += `  Nitrógeno: ${liveHydro.nitrogenSummary}\n`;
            if (liveHydro.solutionMeqTable) context += `  Tabla meq/L: ${liveHydro.solutionMeqTable}\n`;
            if (liveHydro.solutionPercentTable) context += `  Tabla % meq: ${liveHydro.solutionPercentTable}\n`;
            if (liveHydro.solutionPpmTable) context += `  Tabla ppm: ${liveHydro.solutionPpmTable}\n`;
            if (liveHydro.triangleInfo) context += `  Diagrama ternario (aniones/cationes): ${liveHydro.triangleInfo}\n`;
          }
          if (liveHydro.subsection === 'Cálculo de fertilizantes') {
            if (liveHydro.catalogSummary) context += `Catálogo de fertilizantes disponibles (personalizados, % elemental): ${liveHydro.catalogSummary}\n`;
            if (liveHydro.acidVolumeLegend) context += `Leyenda ácido / volumen (pantalla; mL/m³, L análisis vs L hidro, coincidencia de m³): ${liveHydro.acidVolumeLegend}\n`;
            if (liveHydro.fertMeqSummary) context += `Aporte fertilizantes (meq/L y % meq en pantalla; ver MANUAL % meq): ${liveHydro.fertMeqSummary}\n`;
            if (liveHydro.fertLegendSummary) context += `Leyenda N-NO₃/NH₄ y N-NO₃/Cl (meq/L, distinto a tabla % meq de etapa): ${liveHydro.fertLegendSummary}\n`;
          }
          context += '\n';
        }
      }

      // --- Reportes (generar y gestionar reportes PDF) ---
      if (snapshot.module === 'reportes') {
        context += '--- REPORTES (generar y gestionar reportes PDF) ---\n';
        context += 'Pestaña para generar y gestionar reportes PDF. Cómo hacerlo: botón "Generar Nuevo Reporte PDF" → se abre un modal donde el usuario selecciona qué secciones incluir (Ubicación, Enmiendas, Nutrición granular, Fertirriego, Solución Nutritiva / Hidroponía, **Programa del ciclo** / hydroCycle, Análisis de lab, Extracción por etapa, VPD); marca las que quiera y genera; el PDF se crea solo con esas secciones. «Programa del ciclo» usa hidroponia.cycleProgram (multi-etapa) y es independiente de la sección Hidroponía (diseño activo + fertilizantes). También se puede abrir el mismo flujo desde la sección de enmiendas. Lista de reportes generados: cada uno con Descargar (PDF) y Eliminar; se guardan en el proyecto y se sincronizan a la nube.\n';
        const liveReportes = this.getLiveReportesBlocks();
        if (liveReportes.hasNoReportsMessage) {
          context += 'En pantalla: No hay reportes generados aún. El usuario puede pulsar "Generar Nuevo Reporte PDF" y en el modal elegir las secciones a incluir para crear el primero.\n';
        } else if (liveReportes.reportCount > 0) {
          context += `Reportes generados en pantalla: ${liveReportes.reportCount}. `;
          if (liveReportes.reportTitles.length) context += `Títulos: ${liveReportes.reportTitles.slice(0, 10).join('; ')}${liveReportes.reportTitles.length > 10 ? '...' : ''}. `;
          context += 'Cada reporte tiene Descargar (PDF) y Eliminar.\n';
        }
        context += '\n';
      }

      // --- Análisis (Análisis de Suelo y otras subpestañas: Solución Nutritiva, Extracto de Pasta, Agua, Foliar, Fruta) ---
      if (snapshot.module === 'analisis') {
        context += '--- ANÁLISIS (pestaña actual) ---\n';
        context += 'El usuario está en la sección Análisis. Subpestañas: Análisis de Suelo, Solución Nutritiva, Extracto de Pasta, Agua, Foliar (DOP), Fruta (ICC). Cuando está aquí y habla de "análisis de suelo", se refiere a los REPORTES de esta pestaña (bloque "ANÁLISIS DE SUELO (reportes)" más abajo), no al Análisis Inicial de Enmienda.\n';
        const liveSuelo = this.getLiveAnalisisSueloBlocks();
        if (liveSuelo.visible) {
          context += 'ORIGEN "Ideal (referencia)" en Fertilidad (NutriPlant): K/Ca/Mg ppm por defecto = CIC (suma meq/100g Ca+Mg+K+Na+Al+H del mismo reporte) × saturación objetivo (K 5 %, Mg 13 %, Ca 70 %) → meq ideal; luego ppm = meq×(K 391, Mg 121,5, Ca 200,4). Un ppm de P/micros/B no es universal: leer pMethod, microMethod y bMethod. P: Bray 40 / Olsen 25 / Merich 40. Fe/Mn/Zn/Cu: DTPA 20-20-3-1,5 o Merich 50-20-3-2 (un selector; Otro no pisa). B: agua caliente 1 o Merich 1,2 (selector propio). Al cambiar método se pisan esos ideales; si el usuario editó, usar lo de pantalla. No comparar extractantes 1:1. MO, N-NO3, Na, S, Mo, Al: referencias fijas (botón recargar). kg/ha diff = (lab−ideal)×0,1×prof(cm)×densidad aparente(g/cm³)×(%raíz/100).\n';
          if (liveSuelo.reportTitles.length === 0) {
            context += 'Análisis de Suelo en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Análisis de Suelo en pantalla: ${liveSuelo.reportTitles.length} reporte(s): ${liveSuelo.reportTitles.slice(0, 15).join('; ')}${liveSuelo.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveSuelo.currentId && liveSuelo.currentTitle) {
              context += `Reporte seleccionado: "${liveSuelo.currentTitle}"${liveSuelo.currentDate ? ` (${liveSuelo.currentDate})` : ''}. `;
              if (liveSuelo.physical && liveSuelo.physical.texturalClass) context += `Clase textural: ${liveSuelo.physical.texturalClass}. `;
              if (liveSuelo.ph && liveSuelo.ph.ph !== '') context += `pH (1:2 agua): ${liveSuelo.ph.ph}. `;
              if (liveSuelo.fertilitySummary && Object.keys(liveSuelo.fertilitySummary).length) {
                const f = liveSuelo.fertilitySummary;
                context += `Fertilidad (laboratorio): ${f.mo != null ? 'MO% ' + f.mo : ''}${f.p != null ? ', P ' + f.p + ' ppm' : ''}${f.k != null ? ', K ' + f.k + ' ppm' : ''}. `;
              }
              if (liveSuelo.soilFertilityLogic) {
                const L = liveSuelo.soilFertilityLogic;
                const bits = [];
                if (L.cic) bits.push(`CIC ${L.cic} meq/100g`);
                if (L.formulaKCaMgPpm) bits.push(`fórmula NutriPlant K/Ca/Mg ideal ppm = ${L.formulaKCaMgPpm.k} / ${L.formulaKCaMgPpm.ca} / ${L.formulaKCaMgPpm.mg}`);
                if (L.meqCa || L.meqMg || L.meqK) bits.push(`cationes meq/100g Ca ${L.meqCa || '—'} Mg ${L.meqMg || '—'} K ${L.meqK || '—'}`);
                if (L.labK || L.labCa || L.labMg) bits.push(`lab ppm K ${L.labK || '—'} Ca ${L.labCa || '—'} Mg ${L.labMg || '—'}`);
                if (L.idealK || L.idealCa || L.idealMg) bits.push(`Ideal fila K/Ca/Mg ppm ${L.idealK || '—'} / ${L.idealCa || '—'} / ${L.idealMg || '—'}`);
                if (L.idealP) bits.push(`P ideal ${L.idealP} ppm`);
                if (L.pMethod) bits.push(`método P ${L.pMethod}`);
                if (L.microMethod) bits.push(`método Fe/Mn/Zn/Cu ${L.microMethod}`);
                if (L.bMethod) bits.push(`método B ${L.bMethod}`);
                if (L.depthCm || L.reachPct || L.bulkDensityGcm3) bits.push(`kg/ha factor: prof ${L.depthCm || '—'} cm, raíz ${L.reachPct || '—'} %, dens.ap. ${L.bulkDensityGcm3 || '—'} g/cm³`);
                if (L.kgHaK || L.kgHaCa || L.kgHaMg) bits.push(`kg/ha diff K/Ca/Mg ${L.kgHaK || '—'} / ${L.kgHaCa || '—'} / ${L.kgHaMg || '—'}`);
                if (bits.length) context += 'En pantalla (reporte abierto): ' + bits.join('; ') + '. ';
              }
            }
            context += 'Cada reporte tiene Propiedades físicas, pH y salinidad, Fertilidad del suelo (nivel e ideal), Cationes y CIC.\n';
          }
        }
        const liveSolucionNutritiva = this.getLiveSolucionNutritivaBlocks();
        if (liveSolucionNutritiva.visible) {
          if (liveSolucionNutritiva.reportTitles.length === 0) {
            context += 'Solución Nutritiva en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Solución Nutritiva en pantalla: ${liveSolucionNutritiva.reportTitles.length} reporte(s): ${liveSolucionNutritiva.reportTitles.slice(0, 15).join('; ')}${liveSolucionNutritiva.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveSolucionNutritiva.currentId && liveSolucionNutritiva.currentTitle) {
              context += `Reporte seleccionado: "${liveSolucionNutritiva.currentTitle}"${liveSolucionNutritiva.currentDate ? ` (${liveSolucionNutritiva.currentDate})` : ''}. `;
              if (liveSolucionNutritiva.general) {
                const g = liveSolucionNutritiva.general;
                const parts = [];
                if (g.ce != null) parts.push(`CE: ${g.ce} dS/m`);
                if (g.ph != null) parts.push(`pH: ${g.ph}`);
                if (g.ras != null) parts.push(`RAS: ${g.ras}`);
                if (parts.length) context += parts.join(', ') + '. ';
              }
              if (liveSolucionNutritiva.cationsSummary && Object.keys(liveSolucionNutritiva.cationsSummary).length) {
                const c = liveSolucionNutritiva.cationsSummary;
                context += `Cationes (ppm): ${c.k != null ? 'K ' + c.k : ''}${c.ca != null ? (c.k ? ', ' : '') + 'Ca ' + c.ca : ''}. `;
              }
              if (liveSolucionNutritiva.anionsSummary && liveSolucionNutritiva.anionsSummary.no3 != null) {
                context += `NO3: ${liveSolucionNutritiva.anionsSummary.no3} ppm. `;
              }
            }
            context += 'Cada reporte tiene Características generales (CE, pH, RAS), Cationes, Aniones y Micronutrimentos (con ref. e ideal).\n';
          }
        }
        const liveExtractoPasta = this.getLiveExtractoPastaBlocks();
        if (liveExtractoPasta.visible) {
          if (liveExtractoPasta.reportTitles.length === 0) {
            context += 'Extracto de Pasta en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Extracto de Pasta en pantalla: ${liveExtractoPasta.reportTitles.length} reporte(s): ${liveExtractoPasta.reportTitles.slice(0, 15).join('; ')}${liveExtractoPasta.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveExtractoPasta.currentId && liveExtractoPasta.currentTitle) {
              context += `Reporte seleccionado: "${liveExtractoPasta.currentTitle}"${liveExtractoPasta.currentDate ? ` (${liveExtractoPasta.currentDate})` : ''}. `;
              if (liveExtractoPasta.general) {
                const g = liveExtractoPasta.general;
                const parts = [];
                if (g.ce != null) parts.push(`CE: ${g.ce} dS/m`);
                if (g.ras != null) parts.push(`RAS: ${g.ras}`);
                if (g.phe != null) parts.push(`pH: ${g.phe}`);
                if (parts.length) context += parts.join(', ') + '. ';
              }
              if (liveExtractoPasta.cationsSummary && Object.keys(liveExtractoPasta.cationsSummary).length) {
                const c = liveExtractoPasta.cationsSummary;
                context += `Cationes (ppm): ${c.k != null ? 'K ' + c.k : ''}${c.ca != null ? (c.k ? ', ' : '') + 'Ca ' + c.ca : ''}. `;
              }
              if (liveExtractoPasta.anionsSummary && liveExtractoPasta.anionsSummary.no3 != null) {
                context += `NO3: ${liveExtractoPasta.anionsSummary.no3} ppm. `;
              }
            }
            context += 'Cada reporte tiene CE/RAS/pH, Cationes, Aniones, Micronutrimentos y Relación nutrimental (ratios NO3/K, K/Ca, K/Mg, Ca/Mg, Ca/Na).\n';
          }
        }
        const liveAgua = this.getLiveAguaBlocks();
        if (liveAgua.visible) {
          if (liveAgua.reportTitles.length === 0) {
            context += 'Análisis de Agua en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Análisis de Agua en pantalla: ${liveAgua.reportTitles.length} reporte(s): ${liveAgua.reportTitles.slice(0, 15).join('; ')}${liveAgua.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveAgua.currentId && liveAgua.currentTitle) {
              context += `Reporte seleccionado: "${liveAgua.currentTitle}"${liveAgua.currentDate ? ` (${liveAgua.currentDate})` : ''}. `;
              if (liveAgua.m3Riego) context += `Volumen de referencia (m³): ${liveAgua.m3Riego}. `;
              if (liveAgua.general) {
                const g = liveAgua.general;
                const parts = [];
                if (g.ce != null) parts.push(`CE: ${g.ce} dS/m`);
                if (g.ras != null) parts.push(`RAS: ${g.ras}`);
                if (g.ph != null) parts.push(`pH: ${g.ph}`);
                if (parts.length) context += parts.join(', ') + '. ';
              }
              if (liveAgua.cationsSummary && Object.keys(liveAgua.cationsSummary).length) {
                const c = liveAgua.cationsSummary;
                context += `Cationes (ppm): ${c.k != null ? 'K ' + c.k : ''}${c.ca != null ? (c.k ? ', ' : '') + 'Ca ' + c.ca : ''}. `;
              }
              if (liveAgua.anionsSummary && liveAgua.anionsSummary.no3 != null) {
                context += `NO3: ${liveAgua.anionsSummary.no3} ppm. `;
              }
            }
            context += 'Cada reporte tiene m³ riego, CE/RAS/pH, Cationes (kg elemento y óxido), Aniones (kg elemento; P₂O₅ y SO₃ donde aplica), Micronutrimentos y Ácido para neutralizar HCO3/CO3.\n';
          }
        }
        const liveFoliar = this.getLiveFoliarBlocks();
        if (liveFoliar.visible) {
          if (liveFoliar.reportTitles.length === 0) {
            context += 'Análisis Foliar (DOP) en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Análisis Foliar (DOP) en pantalla: ${liveFoliar.reportTitles.length} reporte(s): ${liveFoliar.reportTitles.slice(0, 15).join('; ')}${liveFoliar.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveFoliar.currentId && liveFoliar.currentTitle) {
              context += `Reporte seleccionado: "${liveFoliar.currentTitle}"${liveFoliar.currentDate ? ` (${liveFoliar.currentDate})` : ''}. `;
              if (liveFoliar.macrosSummary && Object.keys(liveFoliar.macrosSummary).length) {
                const m = liveFoliar.macrosSummary;
                const parts = [];
                if (m.N != null) parts.push(`N ${m.N}%`);
                if (m.P != null) parts.push(`P ${m.P}%`);
                if (m.K != null) parts.push(`K ${m.K}%`);
                if (parts.length) context += `Macros (% MS): ${parts.join(', ')}. `;
              }
              if (liveFoliar.microsSummary && Object.keys(liveFoliar.microsSummary).length) {
                const u = liveFoliar.microsSummary;
                const parts = [];
                if (u.Fe != null) parts.push(`Fe ${u.Fe}`);
                if (u.B != null) parts.push(`B ${u.B}`);
                if (parts.length) context += `Micros (ppm): ${parts.join(', ')}. `;
              }
              if (liveFoliar.ratiosSummary && liveFoliar.ratiosSummary.length) {
                const rtxt = liveFoliar.ratiosSummary.map((r) => {
                  let s = r.label;
                  if (r.actual) s += ` real:${r.actual}`;
                  if (r.ideal) s += ` ideal:${r.ideal}`;
                  if (r.dop) s += ` ${r.dop}`;
                  return s;
                }).join('; ');
                context += `Relaciones nutrimentales (real vs ideal): ${rtxt}. `;
              }
            }
            context += 'Cada reporte tiene Macronutrientes (% MS), Micronutrientes (ppm) y Relaciones nutrimentales (real, ideal, desviación; mismo semáforo 🟢🔶🟠🔴 que DOP). No hay ideales de relación aparte: salen de los óptimos.\n';
          }
        }
        const liveFruta = this.getLiveFrutaBlocks();
        if (liveFruta.visible) {
          if (liveFruta.reportTitles.length === 0) {
            context += 'Análisis de Fruta (ICC) en pantalla: lista "Reportes en este proyecto" vacía; el usuario puede usar "+ Agregar análisis" para crear el primer reporte.\n';
          } else {
            context += `Análisis de Fruta (ICC) en pantalla: ${liveFruta.reportTitles.length} reporte(s): ${liveFruta.reportTitles.slice(0, 15).join('; ')}${liveFruta.reportTitles.length > 15 ? '...' : ''}. `;
            if (liveFruta.currentId && liveFruta.currentTitle) {
              context += `Reporte seleccionado: "${liveFruta.currentTitle}"${liveFruta.currentDate ? ` (${liveFruta.currentDate})` : ''}. `;
              if (liveFruta.macrosSummary && Object.keys(liveFruta.macrosSummary).length) {
                const m = liveFruta.macrosSummary;
                const parts = [];
                if (m.N != null) parts.push(`N ${m.N}%`);
                if (m.K != null) parts.push(`K ${m.K}%`);
                if (parts.length) context += `Macros (%): ${parts.join(', ')}. `;
              }
              if (liveFruta.calidadSummary && liveFruta.calidadSummary.brix != null) {
                context += `°Brix: ${liveFruta.calidadSummary.brix}. `;
              }
            }
            context += 'Cada reporte tiene Macronutrientes, Micronutrimentos, Calidad de fruta (materia seca, °Brix, firmeza, acidez) y Calcio en fruta (Ca total, % soluble/ligado/insoluble), con ICC y Estado (regla 🟢🟡🟠🔴).\n';
          }
        }
        context += '\n';
      }

      // --- VPD (pestaña actual: Déficit de Presión de Vapor) ---
      if (snapshot.module === 'vpd' || snapshot.module === 'clima') {
        context += '--- VPD (pestaña actual) ---\n';
        context += 'El usuario está en la pestaña Clima (subpestañas VPD, Lluvia y ET₀, Rendimiento hídrico / ISH, Tiempo actual). Los datos de clima ("Obtener del Clima" y Serie VPD por rango) provienen de la ubicación del predio (centro del polígono en Ubicación). Dos calculadoras VPD: Ambiental Simple (temp. aire, humedad; manual o "Obtener del Clima"; "Calcular VPD") y Avanzada (temp. aire, humedad + Temperatura de Hoja °C o Radiación Solar W/m²). En Lluvia y ET₀: tablas mensuales + **Calculadora de balance hídrico** (periodo 1/7/30 d, Kc manual, déficit climático/cultivo sobre ha cultivo, riego en franja **solo m³**, bloque **🪨 Referencia almacén suelo** desde Agua en suelo, balance m³ = déficit m³ cultivo − riego m³ franja, mm en resultados/franja, % suelo explorado, tablas Kc y % suelo explorado, Criterio NutriPlant). En **Rendimiento hídrico (ISH)**: índice de ciclo semanal ISH=100×[1−Σ Déficit/ΣETc] (máx. 52 sem.; criterio FAO, el exceso drena y no resta; riego mm↔m³/ha + % efectivo; curva techo por agua solo baja con el déficit; ≠ lámina de periodo). Serie por rango VPD: vistas Hora, Diario, Semanal, Mensual y Un año; tablas guardadas. En Diario, Semanal, Mensual y Un año la gráfica usa el % de horas de cada zona y cada barra llega a 100%; la tabla sigue en horas. Un año resume por mes. Vista Hora es la curva hora a hora. PDF y admin muestran la misma gráfica.\n';
        const liveVPD = this.getLiveVPDBlocks();
        if (liveVPD.visible) {
          if (!liveVPD.hasLocation) {
            context += 'En pantalla: no hay polígono en Ubicación; se muestra aviso para agregar polígono antes de usar la calculadora ambiental y la serie por rango.\n';
          } else {
            if (liveVPD.envTemp || liveVPD.envHumidity) {
              context += `Calculadora Ambiental: Temp. aire ${liveVPD.envTemp || '—'} °C, Humedad ${liveVPD.envHumidity || '—'}% (pueden ser manuales o de "Obtener del Clima"). `;
            }
            if (liveVPD.advAirTemp || liveVPD.advHumidity || liveVPD.leafTemp || liveVPD.solarRadiation) {
              context += `Calculadora Avanzada: Temp. aire ${liveVPD.advAirTemp || '—'} °C, Humedad ${liveVPD.advHumidity || '—'}%; modo ${liveVPD.mode === 'radiation' ? 'Radiación Solar' : 'Temperatura de Hoja'}`;
              if (liveVPD.mode === 'radiation' && liveVPD.solarRadiation) context += `, Radiación ${liveVPD.solarRadiation} W/m² (T hoja se calcula a partir de esto)`;
              else if (liveVPD.mode === 'leaf' && liveVPD.leafTemp) context += `, T hoja ${liveVPD.leafTemp} °C`;
              context += '.\n';
            } else {
              context += 'Calculadora Avanzada: valores sin rellenar o por defecto.\n';
            }
          }
        }
        context += '\n';
      }

      // --- VPD (datos guardados: relación con Ubicación, calculadoras, series por rango) ---
      if (project.vpdAnalysis && typeof project.vpdAnalysis === 'object') {
        const vpd = project.vpdAnalysis;
        const calc = vpd.calculations || {};
        const env = vpd.environmental || {};
        const adv = vpd.advanced || {};
        const temp = vpd.temperature || {};
        const hum = vpd.humidity || {};
        const hasLoc = project.location && project.location.polygon && Array.isArray(project.location.polygon) && project.location.polygon.length >= 3;
        context += '--- DÉFICIT DE PRESIÓN DE VAPOR (VPD) ---\n';
        context += `Ubicación del predio para clima: ${hasLoc ? 'tiene polígono (Obtener del Clima y Serie por Rango usan el centro del polígono)' : 'sin polígono (definir en pestaña Ubicación para usar clima)'}\n`;
        const rangeState = vpd.rangeState || {};
        const rangeTables = Array.isArray(vpd.rangeTables) ? vpd.rangeTables : [];
        if (rangeState.granularity || rangeState.startDate || rangeState.endDate) {
          const gran = rangeState.granularity === 'weekly' ? 'semanal' : (rangeState.granularity === 'monthly' ? 'mensual' : 'diario');
          context += `Serie por rango (última configuración): vista ${gran}`;
          if (rangeState.startDate || rangeState.endDate) context += `, fechas ${rangeState.startDate || '—'} a ${rangeState.endDate || '—'}`;
          context += '\n';
        }
        if (rangeTables.length > 0) {
          const last = rangeTables[rangeTables.length - 1];
          const meta = last && last.meta ? last.meta : {};
          const gran = meta.granularity === 'weekly' ? 'semanal' : (meta.granularity === 'monthly' ? 'mensual' : 'diario');
          context += `Series de rangos guardadas: ${rangeTables.length}. Última: ${gran}`;
          if (meta.startDate || meta.endDate) context += `, ${meta.startDate || ''} a ${meta.endDate || ''}`;
          if (last.summaryRows && last.summaryRows.length) context += `, ${last.summaryRows.length} filas`;
          context += '\n';
        }
        if (calc.vpd != null || env.vpd != null || adv.vpd != null) {
          if (calc.vpd != null) context += `VPD calculado: ${calc.vpd} kPa\n`;
          if (env.vpd != null) context += `VPD ambiental (calculadora simple): ${env.vpd} kPa\n`;
          if (adv.vpd != null) context += `VPD avanzado: ${adv.vpd} kPa\n`;
          if (temp.air != null || temp.leaf != null) context += `Temperatura: aire ${temp.air ?? '—'}, hoja ${temp.leaf ?? '—'} °C\n`;
          if (hum.air != null) context += `Humedad aire: ${hum.air}%\n`;
          if (calc.recommendation) context += `Recomendación: ${calc.recommendation}\n`;
        }
        context += '\n';
      }

      if (project.climateAnalysis) {
        context += this.buildClimateAnalysisContext(project);
      }

      // --- Análisis guardados (reportes suelo, solución nutritiva, extracto pasta, agua, foliar, fruta) ---
      const summariseFoliar = (a) => {
        const mac = (a.macros && typeof a.macros === 'object') ? a.macros : {};
        const mic = (a.micros && typeof a.micros === 'object') ? a.micros : {};
        const optMacro = (a.optimalMacro && typeof a.optimalMacro === 'object') ? a.optimalMacro : {};
        const optMicro = (a.optimalMicro && typeof a.optimalMicro === 'object') ? a.optimalMicro : {};
        const defMacro = { N: 3, P: 0.275, K: 2.5, Ca: 1.25, Mg: 0.4, S: 0.325 };
        const defMicro = { Fe: 150, Mn: 160, Zn: 60, Cu: 15, B: 62.5, Mo: 2.55 };
        const dop = (val, opt) => { const v = parseFloat(val); const o = opt != null && opt !== '' ? parseFloat(opt) : NaN; if (isNaN(v) || isNaN(o) || o === 0) return null; return ((v - o) / o) * 100; };
        const parts = [];
        ['N','P','K','Ca','Mg','S'].forEach(n => {
          const v = mac[n]; const o = optMacro[n] != null && optMacro[n] !== '' ? optMacro[n] : defMacro[n];
          if (v != null && v !== '') { const d = dop(v, o); parts.push(`${n}:${v}%${o != null ? ` opt:${o}%` : ''}${d != null ? ` DOP:${d >= 0 ? '+' : ''}${d.toFixed(1)}%` : ''}`); }
        });
        ['Fe','Mn','Zn','Cu','B','Mo'].forEach(n => {
          const v = mic[n]; const o = optMicro[n] != null && optMicro[n] !== '' ? optMicro[n] : defMicro[n];
          if (v != null && v !== '') { const d = dop(v, o); parts.push(`${n}:${v}${o != null ? ` opt:${o}` : ''}${d != null ? ` DOP:${d >= 0 ? '+' : ''}${d.toFixed(1)}%` : ''}`); }
        });
        if (typeof window !== 'undefined' && window.NpFoliarRatios && typeof window.NpFoliarRatios.evaluateAnalysis === 'function') {
          const ratioParts = [];
          window.NpFoliarRatios.evaluateAnalysis(a).forEach((r) => {
            if (!isFinite(r.actual) || !isFinite(r.ideal)) return;
            const fmt = window.NpFoliarRatios.formatRatio;
            ratioParts.push(`${r.label} real:${fmt(r.actual)} ideal:${fmt(r.ideal)}${isFinite(r.dop) ? ` DOP:${r.dop >= 0 ? '+' : ''}${r.dop.toFixed(1)}%` : ''}`);
          });
          if (ratioParts.length) parts.push('relaciones: ' + ratioParts.join(', '));
        }
        const t = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '');
        return t + (parts.length ? ' — ' + parts.join('; ') : '');
      };
      const summariseExtractoPasta = (a) => {
        const g = (a.general && typeof a.general === 'object') ? a.general : {};
        const cat = (a.cations && typeof a.cations === 'object') ? a.cations : {};
        const an = (a.anions && typeof a.anions === 'object') ? a.anions : {};
        const ideal = (a.ideal && typeof a.ideal === 'object') ? a.ideal : {};
        const parts = [];
        if (g.cee != null && g.cee !== '') parts.push(`CE:${g.cee}`);
        if (g.phe != null && g.phe !== '') parts.push(`pH:${g.phe}`);
        if (g.ras != null && g.ras !== '') parts.push(`RAS:${g.ras}`);
        if (cat.k_ppm != null && cat.k_ppm !== '') parts.push(`K:${cat.k_ppm}`);
        if (cat.ca_ppm != null && cat.ca_ppm !== '') parts.push(`Ca:${cat.ca_ppm}`);
        if (cat.mg_ppm != null && cat.mg_ppm !== '') parts.push(`Mg:${cat.mg_ppm}`);
        if (an.no3_ppm != null && an.no3_ppm !== '') parts.push(`NO3:${an.no3_ppm}`);
        const idealParts = [];
        ['k','ca','mg','no3','b','fe','mn','zn','cu','mo'].forEach(k => { const v = ideal[k] != null && ideal[k] !== '' ? ideal[k] : null; if (v !== null) idealParts.push(`${k.toUpperCase()} ideal:${v}`); });
        const micros = (a.micros && typeof a.micros === 'object') ? a.micros : {};
        ['b','fe','mn','zn','cu','mo'].forEach(k => { const v = micros[k]; if (v != null && v !== '') parts.push(`${k.toUpperCase()}:${v} ppm`); });
        const diffParts = [];
        ['k','ca','no3'].forEach(k => {
          const p = k === 'no3' ? (an.no3_ppm != null && an.no3_ppm !== '' ? parseFloat(an.no3_ppm) : NaN) : (cat[k + '_ppm'] != null && cat[k + '_ppm'] !== '' ? parseFloat(cat[k + '_ppm']) : NaN);
          const i = ideal[k] != null && ideal[k] !== '' ? parseFloat(ideal[k]) : NaN;
          if (!isNaN(p) && !isNaN(i)) { const d = p - i; diffParts.push(`${k.toUpperCase()} ${d >= 0 ? '+' : ''}${d.toFixed(0)}`); }
        });
        ['b','fe','mn','zn','cu','mo'].forEach(k => {
          const p = micros[k] != null && micros[k] !== '' ? parseFloat(micros[k]) : NaN;
          const i = ideal[k] != null && ideal[k] !== '' ? parseFloat(ideal[k]) : NaN;
          if (!isNaN(p) && !isNaN(i)) { const d = p - i; diffParts.push(`${k.toUpperCase()} ${d >= 0 ? '+' : ''}${d.toFixed(2)}`); }
        });
        let line = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '') + (parts.length ? ' — ' + parts.join(', ') : '');
        if (idealParts.length) line += ' | ' + idealParts.join(', ');
        if (diffParts.length) line += ' | diff: ' + diffParts.join(', ');
        return line;
      };
      const summariseSoilReport = (a) => {
        const ph = (a.phSection && a.phSection.ph != null && a.phSection.ph !== '') ? a.phSection.ph : null;
        const fert = (a.fertility && typeof a.fertility === 'object') ? a.fertility : {};
        const ideal = (fert.ideal && typeof fert.ideal === 'object') ? fert.ideal : {};
        const cat = (a.cations && typeof a.cations === 'object') ? a.cations : {};
        const parts = [];
        if (ph != null) parts.push(`pH:${ph}`);
        if (fert.pMethod) parts.push(`P_método:${fert.pMethod}`);
        if (fert.microMethod) parts.push(`micros_método:${fert.microMethod}`);
        if (fert.bMethod) parts.push(`B_método:${fert.bMethod}`);
        if (fert.p != null && fert.p !== '') parts.push(`P_lab:${fert.p}`);
        if (fert.k != null && fert.k !== '') parts.push(`K_lab:${fert.k}`);
        if (fert.ca != null && fert.ca !== '') parts.push(`Ca_lab:${fert.ca}`);
        if (fert.mg != null && fert.mg !== '') parts.push(`Mg_lab:${fert.mg}`);
        if (cat.cic != null && cat.cic !== '') parts.push(`CIC:${cat.cic}`);
        const meqBits = [];
        if (cat.ca != null && cat.ca !== '') meqBits.push(`Ca${cat.ca}`);
        if (cat.mg != null && cat.mg !== '') meqBits.push(`Mg${cat.mg}`);
        if (cat.k != null && cat.k !== '') meqBits.push(`K${cat.k}`);
        if (meqBits.length) parts.push(`meq/100g:${meqBits.join(',')}`);
        const idealBits = [];
        if (ideal.k != null && ideal.k !== '') idealBits.push(`K${ideal.k}`);
        if (ideal.ca != null && ideal.ca !== '') idealBits.push(`Ca${ideal.ca}`);
        if (ideal.mg != null && ideal.mg !== '') idealBits.push(`Mg${ideal.mg}`);
        if (ideal.p != null && ideal.p !== '') idealBits.push(`P${ideal.p}`);
        if (idealBits.length) parts.push(`Ideal_ref_ppm:${idealBits.join(',')}`);
        const cicN = parseFloat(String(cat.cic).replace(',', '.'));
        const form = (!isNaN(cicN) && cicN > 0) ? computeNutriPlantSoilKCaMgIdealPpmFromCic(cicN) : null;
        if (form) parts.push(`fórmula_defecto_K/Ca/Mg_ppm:${form.k}/${form.ca}/${form.mg}`);
        let line = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '') + (parts.length ? ' — ' + parts.join(', ') : '');
        return line;
      };
      const summariseSolucionNutritiva = (a) => {
        const t = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '');
        const cat = (a.cations && typeof a.cations === 'object') ? a.cations : {};
        const an = (a.anions && typeof a.anions === 'object') ? a.anions : {};
        const ideal = (a.ideal && typeof a.ideal === 'object') ? a.ideal : {};
        const micros = (a.micros && typeof a.micros === 'object') ? a.micros : {};
        const ppmVal = (key, isCat) => { const o = isCat ? cat : an; const v = o[key + '_ppm']; return (v != null && v !== '') ? parseFloat(v) : NaN; };
        const idealVal = (key) => { const v = ideal[key]; return (v != null && v !== '') ? parseFloat(v) : NaN; };
        const parts = [];
        ['k','ca','mg','na'].forEach(k => { const v = ppmVal(k, true); if (!isNaN(v)) parts.push(`${k.toUpperCase()}:${v}`); });
        ['no3','so4','po4'].forEach(k => { const v = ppmVal(k, false); if (!isNaN(v)) parts.push(`${k === 'no3' ? 'NO3' : k.toUpperCase()}:${v}`); });
        ['b','fe','mn','zn','cu','mo'].forEach(k => { const v = micros[k]; if (v != null && v !== '') parts.push(`${k.toUpperCase()}:${v} ppm`); });
        const idealParts = [];
        ['k','ca','mg','no3','b','fe','mn','zn','cu','mo'].forEach(k => { const v = idealVal(k); if (!isNaN(v)) idealParts.push(`${k.toUpperCase()} ideal:${v}`); });
        const diffParts = [];
        ['k','ca','no3'].forEach(k => {
          const isCat = k !== 'no3';
          const p = ppmVal(k, isCat);
          const i = idealVal(k);
          if (!isNaN(p) && !isNaN(i)) { const d = p - i; diffParts.push(`${k.toUpperCase()} ${d >= 0 ? '+' : ''}${d.toFixed(0)}`); }
        });
        ['b','fe','mn','zn','cu','mo'].forEach(k => {
          const p = micros[k] != null && micros[k] !== '' ? parseFloat(micros[k]) : NaN;
          const i = idealVal(k);
          if (!isNaN(p) && !isNaN(i)) { const d = p - i; diffParts.push(`${k.toUpperCase()} ${d >= 0 ? '+' : ''}${d.toFixed(2)}`); }
        });
        let line = t;
        if (parts.length) line += ' — ' + parts.join(', ');
        if (idealParts.length) line += ' | ' + idealParts.join(', ');
        if (diffParts.length) line += ' | diff: ' + diffParts.join(', ');
        return line;
      };

      if (Array.isArray(project.soilAnalyses) && project.soilAnalyses.length) {
        context += '--- ANÁLISIS DE SUELO (reportes en pestaña Análisis — NO es el Análisis Inicial de Enmienda) ---\n';
        project.soilAnalyses.forEach(a => { context += `• ${summariseSoilReport(a)}\n`; });
        context += '\n';
      }
      if (Array.isArray(project.solucionNutritivaAnalyses) && project.solucionNutritivaAnalyses.length) {
        context += '--- ANÁLISIS SOLUCIÓN NUTRITIVA ---\n';
        context += 'En cada reporte: valores (ppm), ideales (editables por el usuario) y diff = nivel − ideal; (−) falta, (+) exceso.\n';
        project.solucionNutritivaAnalyses.forEach(a => { context += `• ${summariseSolucionNutritiva(a)}\n`; });
        context += '\n';
      }
      if (Array.isArray(project.extractoPastaAnalyses) && project.extractoPastaAnalyses.length) {
        context += '--- ANÁLISIS EXTRACTO DE PASTA ---\n';
        context += 'En cada reporte: valores (ppm), ideales (editables por el usuario) y diff = nivel − ideal; (−) falta, (+) exceso.\n';
        project.extractoPastaAnalyses.forEach(a => { context += `• ${summariseExtractoPasta(a)}\n`; });
        context += '\n';
      }
      const summariseAgua = (a) => {
        const cat = (a.cations && typeof a.cations === 'object') ? a.cations : {};
        const an = (a.anions && typeof a.anions === 'object') ? a.anions : {};
        const g = (a.general && typeof a.general === 'object') ? a.general : {};
        const micros = (a.micros && typeof a.micros === 'object') ? a.micros : {};
        const parts = [];
        if (a.m3Riego != null && a.m3Riego !== '') parts.push(`vol_ref:${a.m3Riego}`);
        if (g.ce != null && g.ce !== '') parts.push(`CE:${g.ce}`);
        if (g.ph != null && g.ph !== '') parts.push(`pH:${g.ph}`);
        if (g.ras != null && g.ras !== '') parts.push(`RAS:${g.ras}`);
        if (cat.ca_ppm != null && cat.ca_ppm !== '') parts.push(`Ca:${cat.ca_ppm}`);
        if (cat.mg_ppm != null && cat.mg_ppm !== '') parts.push(`Mg:${cat.mg_ppm}`);
        if (cat.k_ppm != null && cat.k_ppm !== '') parts.push(`K:${cat.k_ppm}`);
        if (cat.na_ppm != null && cat.na_ppm !== '') parts.push(`Na:${cat.na_ppm}`);
        if (an.no3_ppm != null && an.no3_ppm !== '') parts.push(`NO3:${an.no3_ppm}`);
        if (an.so4_ppm != null && an.so4_ppm !== '') parts.push(`SO4:${an.so4_ppm}`);
        if (an.hco3_meq != null && an.hco3_meq !== '') parts.push(`HCO3:${an.hco3_meq}meq`);
        if (an.co3_meq != null && an.co3_meq !== '') parts.push(`CO3:${an.co3_meq}meq`);
        if (a.acidResidualMeq != null && a.acidResidualMeq !== '') parts.push(`residual:${a.acidResidualMeq}meq/L`);
        if (a.acidId != null && a.acidId !== '') parts.push(`ácido:${a.acidId}`);
        ['b','fe','mn','cu','zn'].forEach(k => { if (micros[k] != null && micros[k] !== '') parts.push(`${k}:${micros[k]}ppm`); });
        const t = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '');
        return t + (parts.length ? ' — ' + parts.join(', ') : '');
      };
      if (Array.isArray(project.aguaAnalyses) && project.aguaAnalyses.length) {
        context += '--- ANÁLISIS DE AGUA ---\n';
        context += 'Valores que el usuario ha ingresado en cada reporte (m³, CE/pH/RAS, cationes y aniones en ppm o meq, residual objetivo, ácido seleccionado, micronutrientes).\n';
        project.aguaAnalyses.forEach(a => { context += `• ${summariseAgua(a)}\n`; });
        context += '\n';
      }
      if (Array.isArray(project.foliarAnalyses) && project.foliarAnalyses.length) {
        context += '--- ANÁLISIS FOLIAR (DOP) ---\n';
        context += 'En cada reporte: resultado (laboratorio), óptimo (% o mg/kg, editable por el usuario) y DOP % = ((Valor−Óptimo)/Óptimo)×100. Si el usuario editó óptimos, aparecen en "opt"; el DOP se calcula con ese óptimo.\n';
        project.foliarAnalyses.forEach(a => { context += `• ${summariseFoliar(a)}\n`; });
        context += '\n';
      }
      const summariseFruta = (a) => {
        const mac = (a.macros && typeof a.macros === 'object') ? a.macros : {};
        const mic = (a.micros && typeof a.micros === 'object') ? a.micros : {};
        const calidad = (a.calidad && typeof a.calidad === 'object') ? a.calidad : {};
        const calcio = (a.calcio && typeof a.calcio === 'object') ? a.calcio : {};
        const optMacro = (a.optimalMacro && typeof a.optimalMacro === 'object') ? a.optimalMacro : {};
        const optMicro = (a.optimalMicro && typeof a.optimalMicro === 'object') ? a.optimalMicro : {};
        const optCalidad = (a.optimalCalidad && typeof a.optimalCalidad === 'object') ? a.optimalCalidad : {};
        const optCalcio = (a.optimalCalcio && typeof a.optimalCalcio === 'object') ? a.optimalCalcio : {};
        const defMacro = { N: 1.8, P: 0.25, K: 1.5, Ca: 0.25, Mg: 0.2, S: 0.18 };
        const defMicro = { Fe: 80, Mn: 40, Zn: 35, Cu: 10, B: 50, Mo: 0.5 };
        const defCalidad = { materiaSeca: 15, brix: 12, firmeza: 5, acidezTitulable: 0.5 };
        const defCalcio = { caTotal: 20, caSolublePct: 18, caLigadoPct: 25, caInsolublePct: 55 };
        const icc = (val, opt) => { const v = parseFloat(val); const o = opt != null && opt !== '' ? parseFloat(opt) : NaN; if (isNaN(v) || isNaN(o) || o === 0) return null; return ((v - o) / o) * 100; };
        const getOpt = (obj, def, k) => (obj[k] != null && obj[k] !== '') ? obj[k] : def[k];
        const parts = [];
        ['N','P','K','Ca','Mg','S'].forEach(n => {
          const v = mac[n]; const o = getOpt(optMacro, defMacro, n);
          if (v != null && v !== '') { const i = icc(v, o); parts.push(`Macro ${n}:${v}%${o != null ? ` opt:${o}%` : ''}${i != null ? ` ICC:${i >= 0 ? '+' : ''}${i.toFixed(1)}%` : ''}`); }
        });
        ['Fe','Mn','Zn','Cu','B','Mo'].forEach(n => {
          const v = mic[n]; const o = getOpt(optMicro, defMicro, n);
          if (v != null && v !== '') { const i = icc(v, o); parts.push(`Micro ${n}:${v} opt:${o != null ? o : '—'}${i != null ? ` ICC:${i >= 0 ? '+' : ''}${i.toFixed(1)}%` : ''}`); }
        });
        ['materiaSeca','brix','firmeza','acidezTitulable'].forEach(k => {
          const v = calidad[k]; const o = getOpt(optCalidad, defCalidad, k);
          if (v != null && v !== '') { const i = icc(v, o); parts.push(`Calidad ${k}:${v} opt:${o != null ? o : '—'}${i != null ? ` ICC:${i >= 0 ? '+' : ''}${i.toFixed(1)}%` : ''}`); }
        });
        ['caTotal','caSolublePct','caLigadoPct','caInsolublePct'].forEach(k => {
          const v = calcio[k]; const o = getOpt(optCalcio, defCalcio, k);
          if (v != null && v !== '') parts.push(`Ca ${k}:${v} opt:${o != null ? o : '—'}`);
        });
        const t = (a.title || 'Sin título') + (a.date ? ` (${a.date})` : '');
        return t + (parts.length ? ' — ' + parts.join('; ') : '');
      };
      if (Array.isArray(project.frutaAnalyses) && project.frutaAnalyses.length) {
        context += '--- ANÁLISIS DE FRUTA (ICC) ---\n';
        context += 'En cada reporte: resultado (laboratorio), óptimo (editable) e ICC % = ((Valor−Óptimo)/Óptimo)×100. Incluye macros/micros en fruta, parámetros de calidad (materia seca, °Brix, firmeza, acidez) y calcio en fruta (Ca total, % soluble, % ligado, % insoluble). Si el usuario editó óptimos, aparecen en "opt".\n';
        project.frutaAnalyses.forEach(a => { context += `• ${summariseFruta(a)}\n`; });
        context += '\n';
      }

      if (snapshot.signals && snapshot.signals.length) {
        context += '--- SEÑALES CRUZADAS ENTRE MÓDULOS ---\n';
        snapshot.signals.forEach(signal => {
          context += `• ${signal}\n`;
        });
        context += '\n';
      }

      // Volcado completo: toda la información del proyecto en un bloque para que la IA la interprete con su conocimiento agronómico (no hace falta dar contexto pantalla por pantalla).
      const fullDump = this.getFullProjectDump(project);
      if (fullDump) {
        context += '--- VOLCADO COMPLETO DEL PROYECTO (toda la información disponible; usa tu conocimiento agronómico para interpretarla y responder) ---\n';
        context += fullDump + '\n\n';
      }

      context += '=== FIN DATOS DEL PROYECTO ===\n';
    } catch (error) {
      console.warn('⚠️ Error obteniendo contexto del proyecto:', error);
      context += 'Error al leer los datos del proyecto.\n';
    }
    return context;
  }

  scrollToBottom() {
    if (this.messagesContainer) {
      this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }
  }
}

// Inicializar el chat inmediatamente
console.log('📄 chat-simple.js cargado');
console.log('🔍 typeof NutriPlantChat:', typeof NutriPlantChat);

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 DOMContentLoaded - Inicializando chat simple...');
    try {
      window.nutriPlantChat = new NutriPlantChat();
      console.log('✅ Chat simple inicializado correctamente');
      console.log('🔍 window.nutriPlantChat existe:', !!window.nutriPlantChat);
      console.log('🔍 window.nutriPlantChat.toggleChat es función:', typeof window.nutriPlantChat.toggleChat);
    } catch (error) {
      console.error('❌ Error al inicializar chat simple:', error);
      console.error('❌ Stack:', error.stack);
    }
  });
} else {
  console.log('🚀 DOM ya cargado - Inicializando chat simple inmediatamente...');
  try {
    window.nutriPlantChat = new NutriPlantChat();
    console.log('✅ Chat simple inicializado correctamente');
  } catch (error) {
    console.error('❌ Error al inicializar chat simple:', error);
    console.error('❌ Stack:', error.stack);
  }
}

// Exponer función de inicialización
window.initializeNutriPlantChat = function() {
  if (window.nutriPlantChat) {
    console.log('✅ Chat ya inicializado');
    return window.nutriPlantChat;
  }
  
  try {
    window.nutriPlantChat = new NutriPlantChat();
    console.log('✅ Chat inicializado bajo demanda');
    return window.nutriPlantChat;
  } catch (error) {
    console.error('❌ Error al inicializar:', error);
    return null;
  }
};

console.log('✅ chat-simple.js completamente cargado');





















