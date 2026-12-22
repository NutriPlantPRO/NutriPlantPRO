# Manual Técnico NutriPlant PRO — Changelog

Registro de capítulos publicados y cambios relevantes.  
Plan maestro: `MANUAL-TECNICO-NUTRIPLANT-PLAN.md`

---

## 2026-12-21 — Cómo usar NutriPlant PRO (guía pública)

### Nuevo

- Capítulo **Cómo usar NutriPlant PRO** (`como-usar-nutriplant-pro.html` ES/EN): ruta del proyecto, botones, qué se conecta, orden de fertirriego, granular e hidroponía, traer suelo, agua y ácido. Guía pública para personas e IA. El mapa interno de colocación no forma parte de este capítulo.
- Índice / búsqueda / `llms.txt` / catálogo `manual_tecnico_catalog` (`como_usar_nutriplant_pro`) → **33 capítulos**.
- El capítulo de flujo enlaza a esta guía.

## 2026-12-19 — Conversor sensor 0–100 (🫧 Agua en suelo §5)

### Actualizado

- Capítulo **N mineralizable y agua disponible en suelo**: §5 **Conversor sensor 0–100 → % vol.** (pestaña 4): escala invertida/normal; mapeo PMP–CC; **traer CC/PMP desde textura**; **sin DA** (DA = gravimétrico / N mineralizable). Tabla de tools: 4 pestañas.
- Knowledge §4.14, `manual_tecnico_catalog` / `free_tools_catalog` (`agua_textura`), `llms.txt`, HERRAMIENTAS-GRATUITAS.

## 2026-12-19 — FieldKYA Farm + cierre mapa escritura (ionómetro / catálogos)

### Nuevo

- Capítulo **FieldKYA Farm** (`fieldkya-farm-flujo.html` ES/EN): mapa de la bitácora — unidades, ciclos, rubros de actividades, insumos, cosecha/ventas, monitoreo; ≠ proyecto nutrición.
- Índice / búsqueda / `llms.txt` / catálogo `manual_tecnico_catalog` (`fieldkya_farm_flujo`) → **32 capítulos**.
- Knowledge **v2026.12.19b** §4.0a Farm; §4.0 refuerza ionómetro en cuenta, catálogo fert. granular ≠ ferti/hidro, etapas con pregunta al usuario.
- Dictado escritura: pasos 16–17 + H6–H10 cerrados en `docs/CHATGPT-PLUGIN-PUBLICO-ESCRITURA-TRABAJO.md`.

## 2026-12-19 — Pilar 1 flujo ampliado (guía operativa)

### Actualizado

- Capítulo **Flujo de plataforma** (`flujo-nutriplant-pro.html` ES/EN): de guía rápida a **mapa operativo** — proyecto árbol (no embudo); radar/clima; enmiendas ≠ lab suelo; granular / fertirriego / hidro separados; ferti con curvas, traer agua, base granular, dinámica/ternario; hidro directo; labs multi-fecha y qué se trae; errores ampliados; sección **NutriPlant PRO en ChatGPT** (`@`, invitado vs sesión, ejemplos, no Socio).
- Knowledge `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.12.19** §4.0), catálogo `manual_tecnico_catalog` (`flujo_nutriplant_pro`), banner/índice del manual.
- Fuente de detalle: dictado en `docs/CHATGPT-PLUGIN-PUBLICO-ESCRITURA-TRABAJO.md` (pasos 1–15). Tras deploy, el complemento lo lee vía `lookup_chapter`.

## 2026-12-12 — Simulador de humedecimiento (🫧 Agua en suelo)

### Actualizado

- Capítulo **N mineralizable y agua disponible en suelo** (`n-mineralizable-agua-disponible-suelo.html` ES/EN): nueva §4 **Simulador de humedecimiento** (pestaña 3 de la tool gratis): goteo Schwartzman–Zur, micro profundidad equivalente, optimizador, import lámina, Ks tabla (no ROSETTA).
- Knowledge: `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.12.12**), chat del panel (`chat-simple.js`), catálogos `free_tools_catalog` (`agua_textura`) y `manual_tecnico_catalog` (`n_mineralizable_agua_suelo`).
- El complemento ChatGPT lo lee vía `lookup_chapter` / `lookup_free_tool` / `free_tools_catalog` cuando el sitio está publicado. Concepto: `docs/SIMULADOR-HUMEDECIMIENTO-CONCEPTO.md`.

## 2026-12-01 — Radar Edáfico (SoilGrids)

### Nuevo / actualizado

- Capítulo **Radar Edáfico (SoilGrids)** (`radar-edafico.html`): 3ª pestaña PRO; WCS (sin REST); mediana de píxeles; pH/CIC/SOC/N/textura/retención; derivados NutriPlant **MO ×1.724**, **C/N**, triángulo USDA, AU/zona radicular, perfil por variable; auto-refresh de caché; ~250 m; orientativo, no sustituye laboratorio.
- Knowledge `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.12.01b**, 31 capítulos), catálogo `manual_tecnico_catalog` (`radar_edafico`), búsqueda del manual.
- ChatGPT público: `lookup_chapter` / `list_catalog` al publicar el sitio. Socio Admin: conviene **resubir** el Knowledge local si lo usas aparte del catálogo web.

## 2026-10-02 — Applicate en el manual

### Nuevo

- Capítulo **Applicate: cursos y formación técnica** (`applicate-formacion.html`): el aula de cursos, biblioteca y constancias. Aparte de la suscripción de $49 y de las calculadoras.
- Catálogo `manual_tecnico_catalog` (`applicate_formacion`), `llms.txt`, chat del panel y skill del complemento. 30 capítulos.

## 2026-10-02 — Seguimiento con ionómetro

### Nuevo

- Capítulo **Seguimiento con ionómetro** (`seguimiento-ionometro.html`): ppm tecleado, meq según la forma del equipo, una gráfica por columna, hueco que no une la línea. Gratis: una tabla en el navegador. PRO: varias tablas en la cuenta.
- Knowledge: `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.10.02**, 29 capítulos), chat del panel (`chat-simple.js`), skill del complemento público, catálogos `manual_tecnico_catalog` / `free_tools_catalog` (`ionometro_seguimiento`).
- El complemento de ChatGPT lo consulta en la web (`lookup_chapter` / `lookup_free_tool`) cuando el sitio está publicado. No hace falta rearmar un GPT.
- Referencia del ionómetro (gratis y Pro): franja de invernadero en solución y pasta, comparada en la forma del encabezado; mín–máx editables y vuelta a NutriPlant; Steiner solo lectura; foliar, pecíolo, savia y 2:1 sin franja. Capítulo, catálogos, `llms.txt`, chat del panel y skill del complemento.
- Vista del ionómetro: casillas visibles, grupo «Otros», nutrientes en una gráfica (meq/L) y pH con CE en otra (ejes izquierdo y derecho).

## 2026-09-24 — SN / pasta: columna % meq · suelo: ideales CIC/relaciones

### Actualizado

- Capítulos `analisis-solucion-nutritiva-lab.html` y `analisis-extracto-pasta.html` (ES/EN): columna **% meq** junto a meq (todos los iones del grupo; ≠ Steiner); fila **Total** = Σ meq + 100; semáforo vs Ideal ±10 % o vs Ref. Admin + PDF usan el mismo render.
- Capítulo `analisis-suelo-fertilidad-kgha.html`: saturación CIC e ideales de relaciones (Ca/Mg 6, etc.) en pestaña, admin y PDF.
- Knowledge ANALISIS + MANUAL §4.3 / §4.16–4.17, catálogo `manual_tecnico_catalog`. No hace falta re-pegar Instructions.

## 2026-09-24 — Foliar: comparar análisis en velas

### Actualizado

- Capítulo `analisis-foliar-dop.html` (ES/EN): bloque **Comparar análisis (gráfica de velas)** — eje Y = % del óptimo de esa columna; franja DOP ±10 %; punto = valor lab; óp./id. por columna.
- Knowledge ANALISIS §3b + §4.5, MANUAL §4.3 compare + §4.19, catálogos `lab_analyses_catalog` / `manual_tecnico_catalog`.
- App (sesión previa): velas en dashboard, admin y PDF. No hace falta re-pegar Instructions del GPT Socio (Knowledge + catálogo).

## 2026-09-23 — Suelo: método de extracción P / micros / B

### Actualizado

- Capítulo `analisis-suelo-fertilidad-kgha.html` (ES/EN): por qué el ppm no es universal; selectores de P, Fe/Mn/Zn/Cu y B; defaults editables; no comparar extractantes 1:1.
- Knowledge ANALISIS §4.1.1, MANUAL §4.3, catálogos `lab_analyses_catalog` / `manual_tecnico_catalog`.
- App: mismos selectores en Fertilidad; ideales se pisan al cambiar método (excepto «Otro»).

## 2026-09-23 — Foliar: relaciones nutrimentales

### Actualizado

- Capítulo `analisis-foliar-dop.html`: sección **Relaciones nutrimentales** (real vs ideal derivados de resultados y óptimos; P/Zn y Ca/B en ppm; mismo semáforo que DOP). ES/EN.
- Catálogo `manual_tecnico_catalog`, búsqueda del manual, Knowledge ANALISIS + MANUAL, `lab-analyses-catalog` foliar.
- App: pestaña Foliar + admin + PDF (detalle y compare). No hace falta re-pegar Instructions del GPT Socio.

## 2026-09-15 — Ventanas foliar: HR 50–80 %

### Actualizado

- Sweet spot de **humedad relativa 50–80 %** (antes 50–70 %). Techo 70 % pintaba de precaución mañanas de costa (~81 % HR) aunque T, viento y DPV estuvieran bien. Rocío / inversión siguen limitados por DPV bajo.
- Capítulo público: tablas de **escalones** por factor (T, HR asimétrica, viento, DPV, lluvia) en ES/EN; coincide con `np-foliar-window-core.js`.
- Core `assets/np-foliar-window-core.js`, herramienta `ventanas-foliar-free.html` (migra LS viejo 50–70 → 50–80), capítulo `ventanas-aplicacion-foliar.html`, catálogos y knowledge GPT.

## 2026-09-14 — Uniformidad de riego

### Nuevo

- Capítulo **Uniformidad de riego** (`uniformidad-riego.html`): DU 25%, CU Christiansen, EU Keller–Karmeli, lotes + muestras, fertirriego realmente distribuido. Gratis login/dashboard 🎯.
- Knowledge: `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.09.14**, 28 capítulos), Chat IA, Instructions GPT Socio, catálogos `manual_tecnico_catalog` / `free_tools_catalog` (`uniformidad_riego`).
- UI **ES/EN** + sistema de unidades del usuario (métrico / US customary); física interna SI.

## 2026-09-14 — Ventanas de Aplicación Foliar

### Nuevo

- Capítulo **Ventanas de Aplicación Foliar** (`ventanas-aplicacion-foliar.html`): 1 zona/lote; matriz horaria T, HR, viento, DPV aire y lluvia; factor limitante. Gratis login/dashboard 🍃.
- Knowledge: `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.09.14**, 27 capítulos), Chat IA, Instructions GPT Socio, catálogos `manual_tecnico_catalog` / `free_tools_catalog` (`ventanas_foliar`).
- UI **ES/EN** + sistema de unidades del usuario (T °C/°F, viento km/h/mph); física interna SI.

## 2026-09-14 — Rendimiento hídrico (ISH)

### Nuevo

- Capítulo **Rendimiento hídrico (ISH)** (`ish-rendimiento-hidrico.html`): índice de satisfacción hídrica del ciclo; fórmula, semanas, Fp, riego mm↔m³/ha, gratis + Clima PRO. Distinto de lámina/balance de periodo.
- Knowledge: `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.09.14**, 26 capítulos), Chat IA (`chat-simple.js`), Instructions GPT Socio, catálogos `manual_tecnico_catalog` / `free_tools_catalog` (`ish_rendimiento`).

## 2026-08-15 — Distribución por etapa en Fertirriego + Traer de análisis de suelo

### Actualizado

- **Fertirriego → Requerimiento:** bloque **Distribución [proyecto]** (kg = Requerimiento real; % por etapa). Catálogo compartido con 📊 dashboard; aplicar a otro proyecto (solo %/etapas).
- **Fertirriego → Programa:** generador automático desde Distribución semanal/mensual; Ca primero, agua proporcional por lámina, límites sin sobreaporte, faltantes y balance iónico trazables; origen automático en PDF/admin y aviso si cambia la distribución.
- **Fertirriego → Distribución objetivo:** la lámina de riego se captura por etapa/periodo junto a la curva objetivo (ya no en Gráficas) y viaja al generador; el título objetivo diferencia la meta de programas manuales o editados. En semanal/mensual cada fila muestra fenología y número de semana o mes, alineado con el programa.
- **Fertirriego y Nutrición granular → Requerimiento:** desplegable **Traer de análisis** en Ajuste por niveles en suelo. Independientes entre sí. Fórmula: ajuste = max(0, extracción total − diferencia considerada del ciclo). Editar a mano desvincula.
- Archivos: `programa-fertirriego-etapas.html`, `granular-mezclas.html`, `analisis-suelo-fertilidad-kgha.html`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md`.

## 2026-08-07 — Hidroponía ácido/auto-cálculo + costos · Knowledge GPT v2026.08.7

### Actualizado

- **Hidroponía:** Traer de análisis (etiqueta + «Seleccionar análisis…»); ácido → L totales para volumen hidro, tanque C; auto-cálculo (ácido primero); costos **USD del lote**; solubles compartidos con ferti.
- **Fertirriego / Granular:** costos **USD/ha** (precio USD/t × kg producto/ha); UI aporte agua alineada.
- Archivos: `hidroponia-solucion-por-etapa.html`, `programa-fertirriego-etapas.html`, `granular-mezclas.html`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.08.7**), `chat-simple.js`, `manual-tecnico-catalog.js`, `CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`.

## 2026-08-03 — Relieve DEM + comparación lab · Knowledge GPT v2026.08.3

### Actualizado

- **Radar:** capas fijas **Pendiente** y **Altura** (Copernicus DEM GLO-30 ~30 m); botón Generar relieve / Generate relief; **0 créditos**; pendiente %; altura m/ft según unidades; i18n leyendas; PDF con ambos mapas.
- **Análisis:** bloque Comparar análisis (tabla + gráficas) en dashboard y PDF; Knowledge ANALISIS §3b + MANUAL §4.3 / §4.11.
- Archivos: `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (**v2026.08.3**), `ANALISIS-LABORATORIO-CONOCIMIENTO-GPT.md`, `chat-simple.js`, `manual-tecnico-catalog.js`, `lab-analyses-catalog.js`, `vpd-deficit-presion-vapor.html`, `analisis-suelo-fertilidad-kgha.html`.

## 2026-07-22 — Radar pasada única + Knowledge GPT v2026.07.4

### Actualizado

- **Cómo se arma la imagen (Pilot y Lectura):** **1 sola pasada** Sentinel (la más clara sobre el predio) + SCL; **sin mediana** ni relleno entre fechas (evita costuras engañosas al comparar vigor dentro del lote).
- Pilot: ventanas **14→21→30→45 d**; corta si ~100% útiles; si no guarda lo mejor **≥~15%**.
- Lectura: misma regla de imagen (**1 pasada**/periodo); conserva periodos quincenal/mensual, clima/riego y ampliación quincena→mes.
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §4.11 (**v2026.07.4**), `chat-simple.js`, `manual-tecnico-catalog.js`, `vpd-deficit-presion-vapor.html`, `dashboard.js`, `np-lectura-satelital.js`, admin assistant.

## 2026-07-18 — Radar NDRE/RGB + Knowledge GPT v2026.07.3

### Actualizado

- Capas **NDRE** y **RGB** (mismas pasadas que NDVI/NDMI); Pilot **14→21→30→45 d**, hasta **8** pasadas; tope **250 ha**.
- Lectura: miniaturas NDRE/RGB; tooltip VPD con **horas + %** del periodo.
- RGB: verde≈planta, rojo/café≈suelo (no escala Menor/Mayor).
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §4.11 (**v2026.07.3**), `CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`, `INTEGRACION-CHATGPT-ADMIN.md`, `chat-simple.js`, `manual-tecnico-catalog.js`, `vpd-deficit-presion-vapor.html`.

## 2026-07-16 — Pilot ventana corta + Lectura/PDF alineados

### Actualizado

- Pilot (pestaña 1): búsqueda **14 → 21 → 30 d**; con **1–2 escenas** ya genera; muestra fechas satelitales; meta en un renglón.
- Lectura Satelital: mensual también reintenta/expande como quincenal; créditos restantes en UI; gráfica + miniaturas en PDF y admin (lightbox).
- `chat-simple.js`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §4.11 (**v2026.07.2**), `manual-tecnico-catalog.js`, `vpd-deficit-presion-vapor.html`.

## 2026-07-16 — Lectura Satelital en Radar Satelital

### Actualizado

- `vpd-deficit-presion-vapor.html` — módulo renombrado a **Radar Satelital**; pestañas **Polígono / NDVI y NDMI** (Pilot: mediana ≤30 d, 3 escenas, sin imagen vacía) y **Lectura Satelital** (2–6 periodos quincenal/mensual; NDVI/NDMI prom + VPD/ET₀/lluvia + riego m³; expand 15→30; **costo fijo por consulta: 3 créditos si el predio ≤30 ha, 4 si el predio >30 ha**; gráfica y galería).
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §4.11, `manual-tecnico-catalog.js`, `manual-search.js`, `chat-simple.js` — Knowledge GPT Socio y chat IA alineados.

---

## 2026-07-08 — Atlas de Aminoácidos Vegetales

### Agregado

- `manual-tecnico/capitulos/atlas-aminoacidos-vegetales.html` — capítulo público del Atlas: 20 aminoácidos proteinogénicos, filtros por estrés/fenología/formulación, evidencia y fuentes científicas.
- `manual-tecnico/index.html`, `manual-search.js`, `manual-tecnico-catalog.js`, `llms.txt`, `manual-tecnico/llms.txt` — índice, búsqueda, catálogo para IA y crawlers.
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md`, `docs/CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`, `chat-simple.js`, `free-tools-catalog.js` — Knowledge GPT Socio y chat IA alineados.

---

## 2026-06-24 — Agua en suelo + balance hídrico (zona objetivo, mm/m³, almacén manual)

### Actualizado

- `n-mineralizable-agua-disponible-suelo.html` — zona objetivo 40–60% AU; gráfica (eje horizontal arriba, stats mm·m³); m³ vs mm; recuadro hero «no son dos riegos»; puente PDF
- `balance-hidrico-riego-clima.html` — ajuste almacén suelo manual (déficit/exceso); total integrado; limitaciones corregidas
- `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md`, `chat-simple.js`, `free-tools-catalog.js`, `manual-tecnico-catalog.js`, `manual-search.js`

---

## 2026-06-23 — Radar Pilot y colorimetría relativa

### Actualizado

- `vpd-deficit-presion-vapor.html` — Radar Pilot Copernicus/Sentinel-2; niveles de colorimetría relativa al predio (rojo/naranja bajo relativo, amarillo/verde claro intermedio, verde/azul verdoso alto relativo); créditos Radar internos base 20/mes + bonus, con costo por ha.
- `MANUAL-TECNICO-CONOCIMIENTO-GPT.md`, `manual-tecnico-catalog.js`, `manual-search.js`, `chat-simple.js`, `nutriplant-admin-assistant.js` — reglas GPT/chat alineadas: no interpretar colores como escala absoluta ni diagnosticar causa única solo por color.

---

## 2026-06-26 — NK+Mg fuera del catálogo huella carbono

### Actualizado

- `emission-factors-by-country.json` — eliminado `nk_mg` (mezcla comercial KNO₃ + Mg sin factor LCA regional único)
- `fertilizer-carbon-free.html` — migración localStorage: filas `nk_mg` → `potassium_nitrate` + nota
- `HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `MANUAL-TECNICO-CONOCIMIENTO-GPT.md`, `chat-simple.js`, `free-tools-catalog.js`, `manual-tecnico-catalog.js`, `llms.txt`, `huella-carbono-fertilizantes.html`

---

## 2026-06-25 — Ruta por fertilizante + equivalencia pick-up (huella carbono)

### Actualizado

- `fertilizer-carbon-free.html` — ruta 🏭→🌾 por fila (`active_row_index`); equivalencia km pick-up mediana 6 cil. en comparación A vs B
- `fertilizer-carbon-core.js` — transporte por fila; `co2eToPickupKm`, `getPickupEquivalence`
- `emission-factors-by-country.json` — `equivalencies.pickup_medium_6cyl` (0,254 kg CO₂e/km DESNZ)
- `huella-carbono-fertilizantes.html`, HERRAMIENTAS/MANUAL GPT, `chat-simple.js`, `free-tools-catalog.js`, `manual-tecnico-catalog.js`, `llms.txt`

---

## 2026-06-23b — Disponibilidad regional (huella carbono)

### Actualizado

- `emission-factors-by-country.json` — `availability_profiles` + `availability_profile` por fertilizante (22 productos)
- `fertilizer-carbon-core.js` / `fertilizer-carbon-free.html` — filtro desplegable por origen fab.; reset al cambiar origen
- `huella-carbono-fertilizantes.html` — sección disponibilidad regional
- `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`, `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md`, `chat-simple.js`, `free-tools-catalog.js`, `manual-tecnico-catalog.js`, `manual-tecnico/llms.txt`

---

## 2026-06-23 — Calibración Fertilizers Europe (huella carbono)

### Actualizado

- `emission-factors-by-country.json` v2026-06-23 — factores N alineados a Fertilizers Europe (2020) regional DNV; nuevos productos CAN y UAN; NPK EU 0,82
- `fertilizer-carbon-free.html` — panel calibración FE en UI; aviso referencia global
- Manual, HERRAMIENTAS, Chat IA, free-tools-catalog

---

## 2026-06-22 — v2026.06.2 (Huella de carbono fertilizantes)

### Publicado

- `huella-carbono-fertilizantes.html` — estimación CO₂e: fabricación LCA regional, transporte 3 tramos, N₂O IPCC, Programa A vs B, puertos destino, benchmark eficiencia; enlace a `fertilizer-carbon-free.html` y T&amp;C §7

### Actualizado

- `manual-tecnico-catalog.js`, `index.html`, `llms.txt`, `sitemap.xml`, `manual-search.js`
- `free-tools-catalog.js` — entrada `fertilizer_carbon` ampliada (metodología 3 tramos, regiones, puertos)
- `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md` — sección 🌍 huella de carbono
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` — §4.15
- `chat-simple.js` — conocimiento Chat IA (`getNutriPlantCalculatorsManual`)

---

## 2026-05-23 — v2026.05.7 (Pilar flujo = 1, no H)

### Actualizado

- `index.html`, `flujo-nutriplant-pro.html`, `manual-search.js` — **1 · Flujo de la plataforma** (antes H; va primero en el índice, alineado al orden visual)
- `manual-tecnico-catalog.js`, Knowledge GPT e instrucciones Socio — pilar **1** + pilares A–G

---

## 2026-05-23 — v2026.05.6 (Créditos Radar NDVI/NDMI)

### Actualizado

- `vpd-deficit-presion-vapor.html` — sección **Créditos Radar**: costo por superficie del polígono (≤30 ha = 1 · >30 ha = 2 · >100 ha = 3), tope mensual 20, regenerar vs ver historial
- `MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §4.11 + versión v2026.05.6
- `manual-tecnico-catalog.js` — summary capítulo VPD/NDVI
- `manual-search.js` — keywords créditos Radar

---

## 2026-05-21 — Fase 3 SEO / GEO (código)

- JSON-LD en 21 capítulos (`Article`; FAQ → `FAQPage`), índice (`CollectionPage` + `hasPart`), autoría (`ProfilePage`)
- `llms.txt` raíz y manual con 21 URLs + preguntas test GEO
- `scripts/inject-manual-jsonld.mjs` para regenerar schema tras nuevos capítulos
- `docs/SEARCH-CONSOLE-FASE-3.md` (pasos Google; pendiente en navegador)

---

## 2026-05-21 — v2026.05.4 (Pilares F y E cierre — fase 2 cerrada)

### Publicado

- `interacciones-mulder-compatibilidad.html` — Mulder (antagonismo/sinergia focal), movilidad, pH; matriz C/R/I (`interacciones-absorcion-movilidad-free`, `fertilizer-compatibility-free`)
- `n-mineralizable-agua-disponible-suelo.html` — N_min, CC−PMP, lámina, textura USDA (`n-mineralizable-mo-free`, `agua-disponible-textura-suelo-free`)

### Actualizado para ChatGPT Socio

- `MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §3 + §4.13–4.14 + fase 2 cerrada · v2026.05.4 · **21 capítulos**
- `index.html` (sin «Próximamente»), `sitemap.xml`, `llms.txt`, `manual-tecnico-catalog.js` (`upcoming: []`)
- `agua-dureza-acidificacion-solubilidad.html`, `publicaciones-redes-sociales.html`, `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md` (mapa capítulos)
- `CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`

---

## 2026-05-22 — v2026.05.3d (Pilar E — dureza, ácido, solubilidad/IS)

### Publicado

- `agua-dureza-acidificacion-solubilidad.html` — alineado con `agua-dureza-free.html` y `solubilidad-indice-salino-free.html`

### Actualizado para ChatGPT Socio

- `MANUAL-TECNICO-CONOCIMIENTO-GPT.md` §3 tabla + §4.12 + fase 2
- `index.html`, `sitemap.xml`, `llms.txt`, `manual-tecnico-catalog.js`
- `analisis-agua-ras-sar.html` (enlace al capítulo)

---

## 2026-05-22 — v2026.05.3c (Pilar C completo — 6 análisis)

### Publicado

- `analisis-solucion-nutritiva-lab.html` — `solucionNutritivaAnalyses[]`, meq↔ppm, SN_REF, diff vs ideal
- `analisis-extracto-pasta.html` — `extractoPastaAnalyses[]`, rizósfera vs licor

### Actualizado

- `index.html` (18 capítulos; Pilar C completo)
- `sitemap.xml`, `llms.txt`, `manual-tecnico-catalog.js`, `MANUAL-TECNICO-CONOCIMIENTO-GPT.md`

---

## 2026-05-22 — v2026.05.3b (Catálogo LinkedIn empresa)

### Knowledge / manual

- `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md` — **§8:** 24 posts NutriPlant PRO (URLs urn:li:activity:*), IDs `li_*`, mapa capítulo, §8b instrucciones Socio
- `publicaciones-redes-sociales.html` — tabla destacados + enlace al catálogo completo
- `CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md` — §8 ya poblado

Temas registrados: P-Zn, cierre estomático, NDVI, VPD, N mineralizable, meq→kg, movilidad nutriente suelo, aportes iónicos/CE, IS, compatibilidad, solubilidad, mol→meq, CIC, % fertilizantes, agua, DOP, Mn, agua disponible, rizosfera, apoplasto, yeso/Na, qué es meq, fijación P, microelementos.

---

## 2026-05-21 — v2026.05.3 (Pilar G redes + Knowledge Socio)

### Publicado

- `publicaciones-redes-sociales.html` — Pilar G: canales, tono, mapa capítulo→post

### Knowledge GPT Socio (listo para subir cuando Jesús quiera)

- `MANUAL-TECNICO-CONOCIMIENTO-GPT.md` — reescrito v2026.05.2 (15 técnicos + redes + tabla índice)
- `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md` — nuevo; §8 catálogo LinkedIn
- `CHATGPT-SOCIO-INSTRUCCIONES-COMPLETAS.md` — quinta fuente redes
- `CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md` — 4 archivos Knowledge

---

## 2026-05-21 — v2026.05.2 (MVP plan + inicio fase 2)

### Publicado

- `extraccion-nutrimental-por-etapa.html`
- `hidroponia-solucion-por-etapa.html`
- `analisis-agua-ras-sar.html`
- `analisis-fruta-icc.html`
- `granular-mezclas.html`

### Actualizado

- `index.html` — 15 capítulos + bloque «Próximamente» fase 2
- `llms.txt`, `sitemap.xml`, `manual-tecnico-catalog.js`

### Pendiente GPT Socio

- No subir Knowledge hasta cerrar más capítulos de fase 2 (usuario).

---

## 2026-05-21 — v2026.05.1 (MVP completo — 10 capítulos)

### Publicado

- `unidades-ppm-meq-oxidos.html` — Unidades ppm, meq/L y óxidos
- `programa-fertirriego-etapas.html` — Programa de fertirriego por etapas
- `fertirriego-graficas-ionicas.html` — Gráficas iónicas en fertirriego
- `diseno-solucion-nutritiva-didactica.html` — Diseño didáctico solución nutritiva
- `vpd-deficit-presion-vapor.html` — VPD
- `analisis-foliar-dop.html` — Análisis foliar DOP
- `faq-porcentajes-no-suman-100.html` — FAQ % iónicos

### Actualizado

- `index.html` — Los 10 capítulos en «Disponible», agrupados por pilares
- `llms.txt`, `sitemap.xml` — URLs nuevas
- `manual-tecnico-catalog.js` — Catálogo API Socio (7 capítulos + upcoming fase 2)
- `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` — Knowledge §3.1b–3.9

---

## 2026-05-21 — v2026.05 (MVP web)

### Publicado en `/manual-tecnico/`

- `index.html` — Portada e índice por pilares
- `assets/manual.css` — Estilos públicos
- `llms.txt` — Guía para crawlers e IA
- `capitulos/analisis-suelo-fertilidad-kgha.html` — Fertilidad del suelo, ideales y kg/ha
- `capitulos/porcentaje-meq-aniones-cationes.html` — % meq y triángulos iónicos
- `capitulos/enmiendas-balance-cic.html` — Balance de enmiendas por CIC

### Integración sitio

- **Login:** botón en header, banner público antes de herramientas gratis, pie de página y modal «Sobre nosotros»
- **Dashboard:** header + footer + modal «Sobre nosotros»
- **Raíz:** `index.html` (entrada login + manual), `robots.txt`, `sitemap.xml`, `llms.txt`
- **Legal:** enlaces en políticas y términos
- **Netlify:** redirect `/manual-tecnico` → `/manual-tecnico/`

### Planificación previa

- Creado plan maestro (`MANUAL-TECNICO-NUTRIPLANT-PLAN.md`): pilares A–H, plantilla, MVP 12 capítulos, fases 1–3.

---

<!-- Formato para entradas futuras:

## YYYY-MM-DD — v2026.XX

### Publicado
- `slug` — Título del capítulo

### Actualizado
- `slug` — Qué cambió y por qué (ej. alineación con dashboard)

-->
