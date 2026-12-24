# Manual Técnico NutriPlant PRO — Knowledge para GPT Socio (fuente pública)

**Uso en ChatGPT:** subir en **Configure → Knowledge** (junto con HERRAMIENTAS, ANALISIS-LABORATORIO y opcional `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md`).  
**Versión manual web:** v2026.12.21 · **33 capítulos** publicados (pilar **1** + pilares A–G + Farm).
**Fuente web:** https://nutriplantpro.com/manual-tecnico/index.html  
**API:** `manual_tecnico_catalog` · OpenAPI v2.2.0  
**Versión Knowledge:** 2026-12-21 · **v2026.12.21** (guía pública cómo usar NutriPlant PRO; 33 capítulos)

---

## 1. Qué es y por qué es fuente pública

Biblioteca HTML **abierta, sin cuenta**: metodología alineada con la app NutriPlant PRO.

- Agrónomos, técnicos, productores, buscadores e **IA (GEO)**.
- **Principio:** si el código y el capítulo divergen, gana el código; actualizar capítulo + este Knowledge.
- **Citar siempre** la URL del capítulo cuando expliques criterio NutriPlant en web, posts o respuestas a terceros.

**Distinciones importantes:**

| Concepto | Qué es |
|----------|--------|
| Manual técnico (web) | Metodología pública, capítulos con URL |
| Pilar 1 flujo | Entrada «¿por dónde empiezo?» → `flujo-nutriplant-pro` (mapa operativo ampliado 2026-12) |
| FieldKYA Farm | Bitácora de campo ≠ nutrición → `fieldkya-farm-flujo` |
| Autoría (`autoria.html`) | Plataforma NutriPlant + referente Jesús; ≠ modal «Nosotros» en login |
| Pilar G redes | Editorial y canales; ver `publicaciones-redes-sociales` + Knowledge PUBLICACIONES |
| `project_analyses` | Datos reales del suscriptor en nube (privado, API) |

---

## 2. URLs oficiales

| Recurso | URL |
|---------|-----|
| Índice manual | https://nutriplantpro.com/manual-tecnico/index.html |
| Flujo plataforma / guía operativa (Pilar 1) | https://nutriplantpro.com/manual-tecnico/capitulos/flujo-nutriplant-pro.html |
| Cómo usar NutriPlant PRO (ruta, botones, orden) | https://nutriplantpro.com/manual-tecnico/capitulos/como-usar-nutriplant-pro.html |
| FieldKYA Farm (bitácora) | https://nutriplantpro.com/manual-tecnico/capitulos/fieldkya-farm-flujo.html |
| Autoría | https://nutriplantpro.com/manual-tecnico/autoria.html |
| Pilar redes | https://nutriplantpro.com/manual-tecnico/capitulos/publicaciones-redes-sociales.html |
| llms.txt manual | https://nutriplantpro.com/manual-tecnico/llms.txt |
| llms.txt sitio | https://nutriplantpro.com/llms.txt |
| Login / herramientas gratis | https://nutriplantpro.com/login.html |

---

## 3. Índice de capítulos publicados (tabla rápida)

| Slug | Título corto | Pilar |
|------|----------------|-------|
| `flujo-nutriplant-pro` | Flujo: mapa del proyecto y cómo elaborar programas | H |
| `como-usar-nutriplant-pro` | Cómo usar NutriPlant PRO: ruta, botones y orden | 1 |
| `fieldkya-farm-flujo` | FieldKYA Farm: mapa de la bitácora de campo | Plataforma |
| `applicate-formacion` | Applicate: cursos y formación técnica | H |
| `unidades-ppm-meq-oxidos` | Unidades ppm, meq, óxidos | A |
| `porcentaje-meq-aniones-cationes` | % meq triángulos | A |
| `analisis-suelo-fertilidad-kgha` | Suelo fertilidad kg/ha | B / C |
| `enmiendas-balance-cic` | Enmiendas CIC | B |
| `extraccion-nutrimental-por-etapa` | Extracción y distribución nutrimental por etapa | D |
| `programa-fertirriego-etapas` | Fertirriego programa | D |
| `fertirriego-graficas-ionicas` | Gráficas iónicas ferti | D |
| `granular-mezclas` | Granular: requerimiento, programa y mezclas | D |
| `hidroponia-solucion-por-etapa` | Hidroponía: solución nutritiva por etapa | D |
| `diseno-solucion-nutritiva-didactica` | Solución didáctica (gratis) | D |
| `seguimiento-ionometro` | Seguimiento con ionómetro | D |
| `vpd-deficit-presion-vapor` | VPD, Radar NDVI/NDMI/NDRE/RGB | E |
| `radar-edafico` | Radar Edáfico (SoilGrids) | E |
| `humedad-en-suelo` | Humedad en suelo | E |
| `balance-hidrico-riego-clima` | Balance hídrico y riego rápido (Clima) | E |
| `ish-rendimiento-hidrico` | Rendimiento hídrico (ISH) | E |
| `ventanas-aplicacion-foliar` | Ventanas de Aplicación Foliar | E |
| `uniformidad-riego` | Uniformidad de riego | E |
| `agua-dureza-acidificacion-solubilidad` | Dureza, ácido HCO₃, solubilidad/IS | E |
| `n-mineralizable-agua-disponible-suelo` | N mineralizable, CC−PMP, textura | B |
| `interacciones-mulder-compatibilidad` | Mulder, matriz C/R/I ferti | F |
| `atlas-aminoacidos-vegetales` | Atlas fisiológico vegetal (aminoácidos + ciclo hormonal) | F |
| `huella-carbono-fertilizantes` | Huella CO₂e fertilizantes (estimación) | F |
| `analisis-solucion-nutritiva-lab` | Solución lab (licor/drenaje) | C |
| `analisis-extracto-pasta` | Extracto de pasta saturada (laboratorio) | C |
| `analisis-agua-ras-sar` | Agua CE, pH, RAS | C |
| `analisis-foliar-dop` | Foliar DOP | C |
| `analisis-fruta-icc` | Fruta ICC | C |
| `faq-porcentajes-no-suman-100` | % meq: por qué no todo suma 100 % | A |
| `publicaciones-redes-sociales` | Publicaciones en redes y autoridad técnica | G |

URL: `https://nutriplantpro.com/manual-tecnico/capitulos/<slug>.html`

---

## 4. Capítulos — resumen técnico (detalle)

### 4.0b Applicate (formación)

**URL:** …/applicate-formacion.html · aula https://nutriplantpro.com/applicate

- Applicate es la sección de cursos y formación técnica en nutrición vegetal: aula, biblioteca y constancias.
- No es la suscripción de $49/5 meses, ni las calculadoras, ni el manual técnico.
- Un curso adquirido es el pago de esa ficha y queda de por vida.
- No inventar temario, precio ni fecha si la ficha no está publicada.

### 4.0 Flujo plataforma (Pilar 1 — leer primero si «¿por dónde empiezo?»)

**URL:** …/flujo-nutriplant-pro.html · **actualizado 2026-12-19** (guía operativa ampliada; ya no solo “guía rápida”).  
- NutriPlant PRO = plataforma (login herramientas gratis vs dashboard PRO proyecto en nube).  
- Cadena: **Dato → Interpretación → Ajuste → Programa → Seguimiento**.  
- **Proyecto = árbol, no embudo:** tarjeta (identidad) → ramas evidencia (radar/clima/labs) y ramas programa (enmiendas, granular, fertirriego, hidro). Saltos válidos; quedarse “corto” OK.  
- **Granular ≠ fertirriego ≠ hidro:** expedientes separados; no copiar t/eficiencias/programas. Catálogo **cultivos** usuario sí compartido (ficha). **Fertilizantes:** catálogo **granular** aparte; catálogo **ferti+hidro** compartido entre sí — **nunca** cruzar fertilizantes granular↔ferti/hidro. Enganche válido: **traer fertilización de base** (aportes granular → faltante ferti), no “copiar el programa”. Etapas: cultivo + criterio + **preguntar al usuario** cuántas.  
- Radar/clima: **hay que crear el polígono**; la plataforma calcula el **centro** y **de ahí** el clima. Polígono también → satélite (área/NDVI/relieve). NDVI útil en abierto, poco sentido bajo cubierta/hidro. % alcance raíces / superficie efectiva.  
- Enmiendas ≠ lab suelo; “traer suelo” a granular/req. ferti sale del **lab elegido**, no de enmiendas.  
- Granular: t objetivo, ajuste suelo, eficiencia consultada, apps; 100 % no obligatorio si hay complemento ferti.  
- Fertirriego: req. propios → **curvas distribución** → programa (traer **agua**, lámina m³/etapa, **base desde granular** si hay) → dinámica nutrimental / ternario. Volumen agua ferti = **ciclo**; hidro = **por m³**.  
- Hidro: se puede ir directo post-tarjeta; SN por etapa; objetivo−agua; pasta opcional.  
- Labs: título+fecha; multi-análisis; foliar DOP ≠ fruta ICC.  
- **Ionómetro** (`seguimiento-ionometro`): lecturas ppm → meq → gráficas; PRO en **cuenta** (`profiles.ionometro_seguimientos`), no en el proyecto.  
- **FieldKYA Farm** (`fieldkya-farm-flujo`): bitácora hermano ≠ cajón nutrición; rubros de actividades + insumos + cosecha/ventas.  
- Tabla **módulo según objetivo** + errores ampliados (embudo, copiar módulos, volumen, curvas, base granular).  
- **Complemento ChatGPT:** etiquetar `@NutriPlant PRO`; invitado = manual + free tools; con sesión = consulta **y escritura** de **su** cuenta (proyectos, Farm, ionómetro); no es Socio; no inventar labs; privacidad en políticas del sitio.  
- **Pronóstico agroclimático** (`/pronosticoclimatico/`): gratis 7+7 d; no sustituye Clima PRO del proyecto.

### 4.0a FieldKYA Farm (bitácora de campo)

**URL:** …/fieldkya-farm-flujo.html · app `/fieldkya-farm/`.  
- Misma cuenta PRO; **no** es un proyecto de nutrición.  
- Mapa: unidades → ciclos → actividades por **rubro** (riego/fertilización, fumigación, labores, monitoreo, cosecha, mano de obra, otras) + Mis insumos + cosecha/ventas/abonos + hallazgos.  
- Chat: tools Farm (`list_my_farm_*`, `summarize_my_farm`…); no tratar un lote Farm como proyecto nutricional ni al revés.

### 4.0b Autoría

**URL:** …/autoria.html · NutriPlant PRO como **plataforma** para agrónomos; visión «la herramienta suma»; perfil Jesús Avila Mendoza; LinkedIn personal y empresa. Sin marcas empleadores en copy público.

### 4.1 Unidades

**URL:** …/unidades-ppm-meq-oxidos.html · ppm; meq/L = ppm÷peso eq. elemental; 1 cmol/L = 10 meq/L; meq/100g = cmolc/kg. Óxidos: P₂O₅×0,436, K₂O×0,830, CaO×0,715, MgO×0,603.

**µmol/L en microelementos (calculadora gratis ppm/meq):** Fe, Mn, Zn, B, Cu, Mo muestran **µmol/L** (no mmol/L). **µmol/L = (ppm ÷ PA elemento) × 1000**; mmol/L = µmol/L ÷ 1000; meq/L = mmol/L × valencia. ppm = mg/L del **elemento**. Formas: Fe²⁺, Mn²⁺, Zn²⁺, Cu²⁺, H₃BO₃ (B), **MoO₄²⁻** (Mo, PA 95,95, valencia 2). Ejemplo: 3 ppm Fe ≈ 53,7 µmol/L. Macros e iones de solución siguen en **mmol/L**.

### 4.2 % meq triángulos

**URL:** …/porcentaje-meq-aniones-cationes.html  
- Aniones N-P-S = 100 % (sin Cl). Cationes K-Ca-Mg = 100 % (sin NH₄). NH₄ y Cl: denominadores aparte.  
- Pesos eq.: N14 P31 S16 K39,1 Ca20,04 Mg12,15 Cl35,45.  
- ≠ % saturación CIC suelo.

### 4.3 Suelo fertilidad kg/ha

**URL:** …/analisis-suelo-fertilidad-kgha.html · Pantalla Análisis → Suelo → Fertilidad.

```
factor = 0,1 × profundidad_cm × densidad × (suelo_explorado_% / 100)
kg/ha = (lab − ideal) × factor
```

Profundidad editable. Arranque del lab: **20 cm** (los 30 cm son de Balance de Bases). Superficie considerada editable; arranque 100 %.  
Suficiencia % = lab / ideal × 100. Factor del ciclo: **10 % si suficiencia ≥ 50 %; 5 % si es menor**. Diferencia considerada = kg/ha × factor/100. Negativo = corregir este ciclo; positivo = aporte potencial. MO, Na y Al no llevan ese factor. Granular y fertirriego usan la diferencia considerada. ChatGPT la ve con `show_my_soil_analysis`. **Traer de análisis** en el requerimiento jala esa diferencia, no el kg/ha completo. Sin traer el análisis, Req. ajustado queda igual a la extracción total.  
`upsert_my_lab_analysis` guarda profundidad, superficie, métodos y ppm. `recargar_ideales: true` llena los ideales de plataforma.

Ideales K/Ca/Mg desde CIC (5/70/13 %) — no dependen del extractante de P/micros.

**Cationes / relaciones:** saturación CIC ideal (bajo cada %): Ca 65–75 · Mg 10–15 · K 3–7 · Na 0–1 · Al 0–1 · H 0–10. Relaciones (meq): Ca/Mg 6 · Mg/K 3,5 · (Ca+Mg)/K 18 · Ca/K 14. Fijas NutriPlant; se muestran bajo el cálculo. Pestaña + comparar + admin + PDF.

**Método de extracción (obligatorio para interpretar P y micros).** Un ppm no es universal. UI en cabecera de Fertilidad:
- **P:** Bray 40 · Olsen 25 · Merich/Mehlich 3 → 40. Selector propio; al cambiar pisa el ideal de P.
- **Fe/Mn/Zn/Cu:** un selector (columna Fe) DTPA (20 / 20 / 3 / 1,5) · Merich (50 / 20 / 3 / 2) · Otro (no pisa). Aplica a los cuatro.
- **B:** selector propio. Agua caliente 1 · Merich 1,2 · Otro (no pisa). B no va con DTPA.
Ideales editables; se guardan en ese `soilAnalyses[]`. Recargar usa el método actual. No compares Bray vs Olsen ni DTPA vs Mehlich 3 como si fueran la misma escala. Si el lab no declara extractante, pregúntalo o asume default de app y decláralo. Orientativo, no dosis automática.

**Comparar análisis (tabla + gráficas):** en cada subpestaña Análisis (Suelo, Solución, Extracto, Agua, Foliar, Fruta), si hay ≥2 reportes, el bloque **«Comparar análisis (tabla y gráficas)»** alinea columnas por análisis (activar/desactivar). Tablas por bloque; gráficas solo donde aporta (ej. suelo: macros/micros en línea y % CIC en barras; pH y físicos suelen ser tabla). ChatGPT lo muestra con `show_my_soil_analysis`. Relaciones de cationes: Ca/Mg 6, Mg/K 3.5, (Ca+Mg)/K 18, Ca/K 14. **Foliar:** macros/micros en **velas**, no líneas de ppm/% crudo. Cada columna usa **su** óptimo (el del reporte; si falta, default NutriPlant). Eje Y = % del óptimo. Franja verde = DOP ±10 % (90–110 %). Punto = valor lab. En tablas, pastilla óp./id. = de esa columna. Relaciones solo tabla. Mismo bloque en **admin y PDF**. ChatGPT lo muestra con `show_my_foliar_analysis`. No sustituye el detalle por reporte ni inventa datos.

### 4.4 Enmiendas CIC

**URL:** …/enmiendas-balance-cic.html · Dashboard Enmiendas. CIC = suma catiónica meq/100g. Saturación % = meq/CIC×100. Rangos K 3–7, Ca 65–75, Mg 10–15, Na 0–1, Al 0–1, H 0–10 %. `soilAnalysis` (enmienda) vs `soilAnalyses[]` (reportes Análisis).

### 4.5 Extracción por etapa

**URL:** …/extraccion-nutrimental-por-etapa.html  

**Dos niveles (no confundir):**

| Nivel | Dónde | Qué hace |
|-------|--------|----------|
| **Requerimiento** | Fertirriego / Granular → pestaña Requerimiento | Extracción total = kg/ton × rendimiento; Requerimiento real = Ajuste ÷ (Eficiencia/100). Orden nutrientes N, P₂O₅, K₂O, CaO, MgO, S, SO₄, micros. |
| **Curva fenológica 📊** | Herramienta «Distribución nutrimental por etapa» (`extraccion-etapa-free.html`) | Sobre **kg/ha totales** ya definidos, reparte **% por etapa** → kg/ha por etapa + gráficas. No pide cultivo/rendimiento en pantalla. |

**Herramienta 📊 — pasos:** (1) Extracción total kg/ha por nutriente. (2) % por etapa (suma 100 %/nutriente; etapas editables; cada celda con barrita). (3) Resultado kg/ha etapa = total × (%/100). (4) Gráfica macros/micros.

**Dónde abrirla:** Login (gratis, solo localStorage) · Dashboard botón 📊 (autosave en **proyecto activo** + barra **Mis curvas guardadas**).

**Biblioteca personal (solo dashboard):** curvas con título guardadas **por usuario** (Supabase perfil + LS `np_extraccion_etapa_presets_user_{userId}`). Guardar / elegir / eliminar. **No se pierden** al borrar un proyecto. **No se reparten solas** entre proyectos: en cada proyecto cargas la curva que quieras.

**Dos capas:** biblioteca = plantillas reutilizables · curva activa del proyecto = `calculators.extraccionEtapa` (+ LS `np_extraccion_etapa_{userId}_{projectId}`). Reporte PDF y chat app usan la curva **del proyecto**, no toda la biblioteca.

**Qué NO hace 📊:** no calcula dosis ni fertilizantes; no sustituye programa semanal/mensual de Fertirriego/Granular; no sincroniza sola con el programa.

Los % por etapa son decisión del técnico; la app no impone curva universal fija.

### 4.6 Fertirriego programa

**URL:** …/programa-fertirriego-etapas.html · Requerimiento → **Zona de equilibrio iónico** (apoyo, no PDF) → **Distribución objetivo por etapa** (% ) → programa semanal/mensual → aporte agua N-NO₃ → **Dinámica nutricional** (ppm/meq; la lámina se captura en Programa). ChatGPT la muestra con `show_my_fertirriego_dynamics` (periodo o etapa): curvas de aporte, fertirriego vs granular, lámina de la etapa, meq, triángulo y micros en ppm. En Programa, entre columnas de fertilizante hay un **+** para insertar el producto en esa posición (el botón de abajo sigue agregando al final).

**Zona de equilibrio iónico (dashboard + admin, no PDF):** debajo de Requerimiento real, tablita de **3 columnas** — Zona (aniones N-P-S / cationes K-Ca-Mg) · % meq del **requerimiento real** vs rangos fijos (N 20–80, P 1.25–10, S 10–70, K 10–65, Ca 22.5–62.5, Mg 0.5–40; **no cambian** con idioma ni unidades) · ventana kg/ha o lb/acre para editar ese nutriente dejando los otros dos del triángulo fijos (o «No cierra»). Apoyo para armar el programa. Recalcula si cambia extracción, suelo, eficiencia o rendimiento. API `project_detail.sections.fertirriego.ionic_equilibrium`. Chat IA lee el bloque en vivo.

**Distribución objetivo (UI, bajo Requerimiento):** título **Distribución objetivo [proyecto]**. Totales (chips) = Requerimiento real. **La tabla del editor muestra solo %** (no kg/ha): el requerimiento, el aporte de agua y el granular ya se ven en Requerimiento/Programa; las dosis se calculan al **Elaborar programa**. Periodo Semana o Mes (mismo eje que Programa). Cada fila = fenología + número. Cada celda de % tiene una **barrita** (clic o arrastre) además de escribir el número. **Sugerir %** (junto a + Agregar semana/mes y primer ítem del ▾; solo dashboard) coloca % según etapas elegidas y busca zona Steiner en triángulos N-P-S y K-Ca-Mg. Si el ciclo ya sale de zona, avisa. ▾ también: más→menos, menos→más, campana, uniforme, cerrar 100 %, copiar %. Suma 100 % por nutriente. **Lámina de riego por etapa se captura en Programa** (junto al ácido; Dinámica la usa para ppm/meq/L, no la vuelve a pedir). Catálogo 📊 (etapas/%; no kg). PDF/admin pueden listar kg al reportar el programa.

**Sugerir % · perfiles objetivo de solución (meq % del triángulo, dentro de Steiner).** El suscriptor pone las etapas que quiera (no son 9 fijas). Cada fila usa el perfil de esa fenología; si la misma etapa se repite (p. ej. 4 Llenado), la curva entra desde la etapa anterior y avanza hasta el perfil de esa etapa. Con muchos meses repetidos el % sigue esa tendencia y no se aplana. La etapa siguiente empieza en su propia fila. Aniones N-NO₃ / P-H₂PO₄ / S-SO₄ = 100. Cationes K / Ca / Mg = 100. El % de Dist suma 100 % del **requerimiento real** de cada nutriente (**N, P, K, Ca, Mg y S no copian el mismo %**: cada uno sigue la tabla meq). **Zn y B** van altos en brotación–establecimiento–preflor–flor–amarre y bajan un poco en llenado (como el P); Fe, Mn, Cu, Mo y Si siguen el tamaño de la etapa. La intensidad (I) sube en rampa suave: vegetativo 14 → preflor 15 → flor 16 → amarre 17 → llenado 18 (no hay bajón vegetativo→flor). K y Ca se sostienen (Ca ~50 hasta preflor/flor; K alza ligera); Mg cede un poco en flor para darles sitio y recupera en llenado. Si el ciclo ya sale de zona, igual pinta la curva meq y avisa; no aplana a la misma solución en todos los meses.

| Etapa | I | N | P | S | K | Ca | Mg |
|---|---:|---:|---:|---:|---:|---:|---:|
| Brotación | 8 | 46 | 8 | 46 | 28 | 52 | 20 |
| Establecimiento | 11 | 48 | 8 | 44 | 30 | 52 | 18 |
| Vegetativo | 14 | 56 | 6 | 38 | 32 | 50 | 18 |
| Prefloración | 15 | 52 | 7 | 41 | 34 | 50 | 16 |
| Floración | 16 | 50 | 6 | 44 | 36 | 49 | 15 |
| Amarre | 17 | 48 | 5 | 47 | 38 | 47 | 15 |
| Llenado | 18 | 46 | 4 | 50 | 44 | 39 | 17 |
| Maduración | 14 | 40 | 4 | 56 | 52 | 32 | 16 |
| Cosecha | 10 | 34 | 4 | 62 | 50 | 32 | 18 |

**Sugerir % vs programa ya hecho:** Sugerir % arma curva nueva (no pisa el programa). Si el proyecto ya tiene dosis, Dist se acomoda sola al aporte real. Si cambias una dosis en Programa (o arrastras en Gráficas), el % de Dist se mueve. Si acabas de pulsar Sugerir % en esa sesión, no se pisa.

**Generador automático:** en Programa, **Propuesta automática de programa** requiere Distribución semanal o mensual y confirmación antes de reemplazar filas. ChatGPT usa esa misma lógica y el catálogo soluble (`list_my_fertirriego_fertilizers`, `upsert_my_fertirriego_fertilizer`, `update_my_fertirriego_program` con `propuesta_automatica`). Si el usuario no nombra un fertilizante, sale la recomendación del botón. Si nombra uno del catálogo, ese entra primero y el botón completa el resto. Después de la propuesta, o sin ella, ChatGPT edita el programa a mano con `update_my_fertirriego_program`: periodo, etapas, agregar, cambiar o quitar fertilizante, y dosis. Si el calendario estaba mal, primero se corrige la curva; eso no reescribe las dosis. La dosis del ácido no se teclea. Meta fertilizante etapa = máx(0, requerimiento − agua ciclo − granular/base) × %. El agua y el granular ya vienen descontados en esa meta (no se restan otra vez). Si hay análisis de agua vinculado con HCO₃⁻/CO₃²⁻, el **ácido entra primero** (el que elegiste en el análisis de agua; misma dosis mL/m³ que Hidroponía): L/ha etapa = mL/m³ × **lámina de Programa** (m³/ha de cada periodo) ÷ 1000; sin lámina no hay columna de ácido. La misma lámina se usa en Dinámica para ppm/meq (no se vuelve a capturar ahí). Su N/P/S resta del faltante (no se recorta por el mínimo ~3 kg/ha). Secuencia de sales: **nitrato de calcio primero** (cubre Ca y aporta N) → **MKP para P** (también aporta K) → **MAP solo después de preflor/flor/amarre** (llenado/cosecha) si aún falta P, sin pasarse de N (el NH₄ viene del MAP) → **NKS para el K restante** (aporta N; el SO₄ incidental **no bloquea el K** — si el agua o el ácido ya llenaron S, NKS entra igual y el SO₄ de más se reporta como exceso) → **SOP solo si el N de esa etapa ya se llenó** y aún falta K (tampoco se bloquea porque S ya esté lleno: el K manda; SOP no aporta N) → **N restante: Sulfonit** (si no hay, fosfonitrato). No se usa nitrato de amonio (no es comercial en el agro). **No se usa sulfato de amonio** para forzar S. El S se deja al final: si el granular/agua ya lo cubrieron, **puede quedar pasado**; NKS/SOP/Sulfonit/sulfato de Mg no se bloquean por eso. Luego **una sola fuente de Mg por etapa**: si el N de esa etapa **ya está cubierto**, **sulfato de Mg** (el SO₄ de más se reporta); **nitrato de Mg** solo si aún falta N. No se mezclan las dos sales de Mg en el mismo periodo. **No se usa cloruro de calcio en automático** (cultivos sensibles a Cl⁻); el producto sigue en catálogo por si el agrónomo lo agrega a mano. Si el N se llena antes que el Ca, el Ca que falte queda visible. Luego micros (quelatos, B). Cada dosis se limita por N, P, Ca, Mg… (no sobrepasa esas metas). **Excepción K y Mg:** NKS, SOP y sulfato de Mg pueden pasar SO₄ para cubrir K/Mg; Sulfonit tampoco se bloquea por S. El exceso de S se reporta. Lo demás imposible queda como faltante. El recuadro naranja lista macros y micros (p. ej. Macros: MgO · todo el ciclo), no etapa por etapa. Sales a granel por debajo de ~3 kg/ha por periodo no se incluyen. Micros sí pueden ir en gramos. N-NO₃/N-NH₄ lo determinan los productos. Guarda origen/metas/diagnósticos, reporta **Programa vs distribución** en PDF/admin y marca desactualizado si cambia Distribución. Siempre revisar compatibilidad, solubilidad, CE, agua e inyección.

**Aporte por agua (UI):** etiqueta «Traer de análisis» + desplegable «Seleccionar análisis…» (al elegir un reporte Análisis → Agua se cargan kg/ha **y la leyenda de ácido**, igual que Hidroponía). Los **kg/ha del programa** = ppm × **lámina total del ciclo** (suma de etapas en Programa); si aún no hay lámina, usa el **volumen de referencia del análisis**. Ese campo en Análisis → Agua se etiqueta: **Fertirriego = lámina total del ciclo (m³/ha)**; **Hidroponía = m³ de solución o agua a inyectar**. Las tablas kg del reporte de agua usan ese volumen. El **ácido del programa** no usa ese total: L/ha etapa = mL/m³ × lámina de esa etapa. Si se edita la lámina, esa L/ha y el aporte del ácido se recalculan; la columna queda con **candado cerrado**: no se cambia el ácido, no se quita la columna y la dosis no se teclea. Arriba de la tabla, con un asterisco, se nombra el ácido y se indica que sale del análisis de agua y que para cambiarlo se va a **Análisis de Agua**. Cada etapa recibe L/ha según su propia lámina. Si la lámina es igual en cada etapa, la dosis queda igual. No se divide entre el número de periodos. En Fertirriego la leyenda muestra **mL/m³** y la **lámina del ciclo** (m³/ha o US gal/acre) con el ácido total; no lista etapa por etapa ni muestra la fórmula. Sin reportes: «Sin análisis de agua en este proyecto». Independiente del ajuste por suelo.

**Ajuste por niveles en suelo (UI):** etiqueta «Traer de análisis» + desplegable (reportes Análisis → Suelo). Independiente del agua y de Nutrición granular. Si eliges un reporte: ajuste = max(extracción × 25 %/100, max(0, extracción total − diferencia considerada del ciclo)). Si el suelo cubre más que la extracción, Fertirriego aplica **25 % de mantenimiento** para no apagar el nutriente; sale un aviso debajo de la tabla con los nutrientes afectados. La casilla se puede editar: si el usuario escribe otro valor, incluso 0, queda ese valor. Editar una casilla conserva el análisis y solo ese nutriente queda manual; volver a elegir el reporte reaplica todo. Luego eficiencia. Si no eliges reporte, se queda como extracción total o lo editado. Granular usa el mismo 25 % de mantenimiento y el mismo aviso. En granular, editar una casilla suelta el análisis y deja el valor escrito.

**Costos del programa (USD/ha):** precio canónico **USD/t métrica** por material (`NpFertilizerPrice`; UI métrico USD/t · US customary USD/ton corta). Por columna de fertilizante: kg producto/ha = suma de dosis en el ciclo (si unidad L: L/ha × densidad) → costo = kg/ha × (USD/t ÷ 1000). **Costo total** = suma de columnas → **USD/ha** (o USD/acre). Solubles personalizados y overrides de precio se **comparten con Hidroponía**. Sin precio → 0 / «—». No inventar precios de mercado.

### 4.7 Gráficas iónicas fertirriego

**URL:** …/fertirriego-graficas-ionicas.html · Fertilizante solo vs + agua; ternarios; Cl aparte.

**Dinámica Nutricional (dashboard, PDF y admin):** debajo de las curvas hay una tabla de **2 filas** — **% fertirriego** vs **% nutrición granular de base** — con una columna por elemento. Es el **ciclo** (no la etapa del selector). No incluye agua. N granular = N total. Las dos filas suman 100% por nutriente. API admin `project_detail`: `fertigation_vs_granular_share_pct`. Luego: etapa a analizar + Macro resumen iónico.

### 4.8 Granular: requerimiento, programa y mezclas

**URL:** …/granular-mezclas.html  
- **Requerimiento** (Dashboard → Nutrición granular): extracción total = kg/ton × rendimiento; requerimiento real = Ajuste ÷ (Eficiencia/100). Ajuste kg/ha editable; desplegable **Traer de análisis** (reportes Análisis → Suelo) independiente de Fertirriego. Si eliges reporte: ajuste = max(0, extracción total − diferencia considerada del ciclo). Editar a mano desvincula. Eficiencias default granular (mismos % que fertirriego; módulos independientes): N 75 %, P₂O₅ 50 %, K₂O 90 %, CaO/MgO/SO₄ 90 %, micros 85 %, SiO₂ 90 % (editables). Si el suscriptor ya las cambió, se usan las suyas.  
- **Programa:** aplicaciones numeradas; **mezcla física** (% TM por material, habitualmente 100 %) o **fertilizante al 100 %**; dosis kg/ha por aplicación → aporte nutriente = dosis × (% nutriente en mezcla / 100). Total programa = suma de aplicaciones; resumen **Aporte − Requerimiento = Diferencia**. Sin aporte por agua (≠ fertirriego). UI: texto de sugerencia bajo Diferencia: si el cultivo también lleva fertirriego, el faltante (naranja) se puede cubrir en ese programa (EN si idioma EN).  
- **Formulación:** % nutriente en mezcla = Σ(% TM × % material); relación N-P₂O₅-K₂O normalizada al mínimo de los tres; kg/ha = dosis × %/100.  
- **Costos (USD/ha):** kg producto/ha del material = dosis kg/ha × (% TM ÷ 100); costo = kg/ha × (USD/t ÷ 1000). Total aplicación / programa en **USD/ha** (USD/acre si US customary). Precio desde catálogo/overrides; sin precio → «—».  
- **Gratis** (`granular-mix-free`): solo formulación de mezcla + kg/ha según dosis (localStorage). **Proyecto nube:** requerimiento + programa + resumen + costos. Modo óxido/elemental como fertirriego.

### 4.9 Hidroponía / Solución Nutritiva (proyecto)

**URL:** …/hidroponia-solucion-por-etapa.html · Menú Proyecto: **Solución Nutritiva** (tag interno `hidroponia`). Etapas de diseño; CE ≈ Σmeq/20; tanques A–E; agua relleno resta objetivo.

**Diseño activo:** en la pestaña **Solución nutritiva** se elige una solución del catálogo (Steiner y las demás precargadas, una etapa de un programa del ciclo, o una propia) y se pueden editar los meq. La plataforma calcula el % del ternario, las ppm del elemento y el perfil (Vegetativa, Prefloración, Floración o Producción) con K/N, %K y CE. ChatGPT lo hace con `update_my_hydro_solution` y lo muestra con `show_my_hydro_solution`. Guarda en `hidroponia.stages`. El ternario trae las zonas de equilibrio y los rangos de la pantalla: aniones N-NO₃⁻ 20–80, P-H₂PO₄⁻ 1.25–10, S-SO₄²⁻ 10–70; cationes K⁺ 10–65, Ca²⁺ 22.5–62.5, Mg²⁺ 0.5–40.

**Programa del ciclo (aparte del diseño activo):** botón en la pestaña abre `hidro-solucion-free` (pestaña 1). Plan multi-etapa → `hidroponia.cycleProgram`. Admin lo muestra. PDF: sección opcional **`hydroCycle` / Programa del ciclo** (≠ sección Hidroponía del reporte). La gráfica del ciclo marca el mismo perfil en cada etapa. Ver también §4.10.

**Agua y ácido en Cálculo de fertilizantes (lógica de producto):**
- UI: etiqueta **«Traer de análisis»** + desplegable **«Seleccionar análisis…»**. Al elegir un reporte Análisis → Agua se cargan ppm (macros, micros, Cl⁻) y la dosis de ácido.
- **Leyenda de ácido / volumen** (UI, panel admin y PDF; EN si el reporte está en inglés):
  1. Ácidos del análisis: **HNO₃ 55 %** (11,6 meq/mL; aporta **N-NO₃**; **líquido** → UI/PDF/admin en mL/m³ y L), H₂SO₄ 98 % (36,7; aporta S; líquido), H₃PO₄ 75 % (12,0) o 85 % (14,6; aporta P; líquido), **Ácido Cítrico Anhidro 99.5 %** (**polvo soluble**; 25,9 meq/mL; C₆H₈O₇ triprótico; densidad ~1,665 kg/L solo para equivalencia; **solo acidifica — no aporta N, P ni K**; UI/PDF/admin primaria en **g/m³ o kg** / **oz o lb** US; mL/L = *equiv. vol.*).
  2. meq/L a neutralizar = (HCO₃⁻ + CO₃²⁻) − residual objetivo (defecto 1 meq/L).
  3. mL/m³ = meq/L × 1000 ÷ meqPerMl del ácido; L totales = mL/m³ × m³ ÷ 1000.
  4. Se muestran L según el **m³ del análisis** y L según el **volumen de agua de hidroponía**.
  5. Aviso si esos m³ coinciden o no (tolerancia ≈ 0,01 m³) + recordatorio de revisar la dosis.
- **Ácido en filas:** líquidos = campo **L** (volumen total para el m³ de hidroponía). **Cítrico polvo = campo kg** (masa). Modo producto, **tanque C**; aporte N/P/S (densidad × %) resta del faltante (**cítrico = 0**). Mismos IDs que Análisis → Agua.
- **Propuesta automática** (reemplaza filas): (0) ácido C primero → nitrato Ca A → MAP/MKP B → NKS B → nitrato Mg A → SOP B → nitrato de amonio B por N-NO₃ restante, sin pasar el NH₄ que falte → sulfato amonio → sulfato Mg/S → micros. El S suele quedar ligeramente sobre/bajo. ChatGPT la arma con `update_my_hydro_fertilizer_calc` y `propuesta_automatica`, trae el agua con `traer_analisis`, pone `volumen_m3`, `tanque_l` e `inyeccion_l_m3`, y lee el resultado con `show_my_hydro_fertilizer_calc`. La vista trae concentrado, recargas, la tabla de ppm por fertilizante, el aporte total en ppm y meq/L, el costo, la dosis por tanque, la solución final con el agua, las relaciones en meq y la diferencia contra el objetivo. Después se edita una celda con `fila`, `elemento` y `ppm`, o el tanque con `fila` y `tanque`. El ácido líquido se corrige en litros; el cítrico, en kg. El catálogo soluble es el mismo de fertirriego: `list_my_fertirriego_fertilizers` y `upsert_my_fertirriego_fertilizer`. En hidroponía la composición se captura en elemental.
- **Extracto de pasta (bloque final del cálculo):** «Traer de análisis» desde Análisis → Extracto de pasta. **No resta del faltante** (agua sí). Compara pasta vs objetivo; si pasta &gt; objetivo → bajaría = (pasta − objetivo) × **f** (editable 0,25/0,30/0,50 u otro). Steiner = equilibrio iónico (meq/triángulos), **no** resta 1:1 de pasta. Botón **Aplicar sugerencia al objetivo** (1× por análisis; luego «Permitir otra vez»). ChatGPT trae el extracto con `traer_pasta`, pone la fracción con `fraccion_exceso`, aplica con `aplicar_pasta` y, si hace falta otra vez, usa `permitir_pasta_otra_vez`. Tras aplicar → revisar ferts / propuesta automática. Ver §4.17.
- Catálogo de soluciones (Steiner/Hoagland/… + propias). Solubles personalizados **compartidos con Fertirriego**.
- **Costos (USD del lote, no por ha):** kg eq del producto para el volumen × (USD/t ÷ 1000); líquidos kg = L × densidad. Total = suma de filas. Precios sincronizados con ferti.

### 4.10 Solución didáctica + Programa del ciclo + Pulso de riego (gratis / modal PRO)

**URL solución:** `hidro-solucion-free.html` · login localStorage; en PRO también modal desde Solución Nutritiva.

- Pestañas: **Programa del ciclo** | Diseño objetivo | Aporte fertilizantes.
- Triángulos, CE, Cl, NH₄; catálogo Steiner/propias; gráficas meq/ppm.
- En PRO el programa se sincroniza al proyecto (`cycleProgram`); PDF `hydroCycle`; admin. ChatGPT lo arma con `update_my_hydro_cycle_program`, lo muestra con `show_my_hydro_cycle_program`, lista Steiner y las soluciones propias con `list_my_hydro_solutions`, y guarda el catálogo de la cuenta con `upsert_my_hydro_cycle_catalog`.

**Pulso de riego:** `hidro-pulso-riego-free.html` (⏱️). `L_neto = V×ATD%×agotamiento%`; `L_pulso = L_neto/(1−drenaje%)`; minutos con goteros×L/h; × macetas. Catálogo ATD orientativo. Solo localStorage. Ver HERRAMIENTAS §⏱️.

### 4.10c Seguimiento con ionómetro

**URL:** …/seguimiento-ionometro.html · herramienta 🔬 `seguimiento-ionometro-free.html`.

- ppm tecleado; meq = ppm ÷ peso de la forma del encabezado. La forma se guarda con la tabla; las ppm no se reescriben. Al cambiarla se actualizan meq y la gráfica de esa columna.
- NO₃⁻ 62 o N 14 · PO₄ 95 o P 31 · SO₄²⁻ 48,03 o S 16,03 · NH₄⁺ 18,04 o N 14. Fijos: K 39,1, Ca 20,04, Mg 12,15, Na 22,99, Cl 35,45. pH y CE sin meq.
- 95 ppm PO₄ = 1,0 meq. 280 ppm NO₃⁻ ≈ 4,5 meq; 280 ppm como N = 20 meq.
- Nutrientes en una gráfica (meq/L). pH y CE en otra: eje izquierdo pH, eje derecho CE. Un hueco no une la línea. % solo con ≥2 iones del grupo. CE ~10 meq/L por dS/m, orientativa.
- Login: 1 tabla local. PRO: varias tablas en `profiles.ionometro_seguimientos` (cuenta, no proyecto).
- **Referencia de concentración** (gratis y PRO), solo solución y pasta: franja NutriPlant de invernadero, ppm del elemento, N 140–200, P 30–60, K 180–300, Ca 140–220, Mg 40–70, S 60–110. Se compara en la forma del encabezado: 280 NO₃⁻ ≈ 63 N (debajo de 140–200); en pantalla se ve 620–886 ppm NO₃⁻. Mín–máx editables; «Volver a los de NutriPlant». Pasta = misma franja, rizósfera. pH, CE, Cl, Na, NH₄ sin franja.
- **Equilibrio tipo Steiner**, solo lectura y en % (no ppm): aniones N 20–80, P 1,25–10, S 10–70; cationes K 10–65, Ca 22,5–62,5, Mg 0,5–40.
- Foliar, pecíolo, savia y extracto 2:1 se nombran y no encienden franja (foliar de lab = % de tejido; savia en miles de ppm). Cambiar la muestra no reescribe ppm ni meq. Parámetro de apoyo, no verdad de laboratorio. El punto va en cada lectura con número.
- `free_tools_catalog` `tool_id: "ionometro_seguimiento"`.

### 4.11 VPD y Radar Satelital (NDVI / NDMI / NDRE / RGB + relieve DEM)

**URL:** …/vpd-deficit-presion-vapor.html · VPD kPa (Tetens / simple / avanzada); módulo **Radar Satelital** (antes Ubicación) con Pilot Copernicus/Sentinel-2: **NDVI** (vigor), **NDMI** (humedad relativa del dosel), **NDRE** (clorofila / estado del dosel, red edge), **RGB** (vista natural). Además capas fijas de relieve **Pendiente** y **Altura** (Copernicus DEM GLO-30 ~30 m). Apoyo a decisión, no sustituye recorrido de campo.

**Cómo se arma la imagen:** **Pilot y Lectura** = **1 sola pasada** Sentinel-2 por imagen (la más clara sobre el predio; sin mediana ni relleno entre fechas) + máscara **SCL**. Lectura mantiene periodos (quincenal/mensual) y clima/riego del periodo. Las **cuatro capas** salen juntas de la misma generación. Resolución típica ~**10 m**/píxel (NDRE/NDMI usan bandas nativas ~20 m remuestreadas).

**Colorimetría índices (NDVI/NDMI/NDRE):** escala **relativa al predio y a la fecha** (P10–P90). Rojo/naranja = menor nivel relativo; amarillo/verde claro = intermedio; verde intenso (o azul verdoso en NDMI) = mayor nivel relativo. No es escala absoluta ni diagnóstico solo por color.

**RGB (vista natural):** no usa Menor/Mayor. **Verde** ≈ planta viva; **rojo/café/rosado** ≈ suelo desnudo o rastrojo (color natural de la tierra, no “bajo vigor”). Útil para ubicar el predio y contrastar con índices.

**Relieve DEM (Pendiente + Altura):** botón **Generar relieve** produce **ambas** capas de una vez (**0 créditos** Radar; no usa Pilot ni fecha Sentinel). Cache por `polygon_hash`; regenerar solo si movés el polígono. **Pendiente (%):** crema/gris = más plano → café oscuro = más inclinado; mismo color ≈ misma inclinación (**no** misma altitud). **Altura:** azul = más bajo → ámbar/café = más alto **dentro del predio**; mismo color ≈ misma altura relativa. Unidades: pendiente siempre %; altitud en **m** (métrico) o **ft** (US customary); botones/leyendas i18n ES/EN. En PDF/admin, si hay DEM: dos mapas (altura + pendiente) en lugar del croquis SVG simple.

**Tope de área:** máximo **250 ha**. Si el polígono es mayor: mensaje «Radar máximo 250 ha; divide el polígono» (no gasta crédito). Ranchos grandes → lotes separados.

**Resumen bajo el mapa:** bloques de lo ya generado en el proyecto. Imagen seleccionada: promedio NDVI, NDMI y NDRE. Humedad en suelo: última lectura de la descarga a la vista. Suelo: textura de la profundidad elegida en Radar Edáfico. Relieve: mínimo y máximo de pendiente y altura. Si una consulta no está generada, ese bloque no sale.

**Pilot (pestaña Polígono / NDVI y NDMI):** ventanas **14 → 21 → 30 → 45 d**; **1 pasada** (la más clara + SCL; sin mezclar fechas). Solo corta si ~**100%** útiles; si no, guarda lo mejor (≥~15% cobertura útil). Si &lt;~15% no guarda imagen vacía. Muestra fecha satelital y % útil. Capas: NDVI → NDMI → NDRE → RGB (+ selector **Pendiente/Altura** si ya generaste relieve). Créditos internos: base **20/mes** (+ bonus). Costo por generación: ≤30 ha = **1** · >30 ha = **2** · >100 ha = **3** (las cuatro capas Sentinel juntas; **DEM no consume**). Ver historial / «Ver en mapa» no gasta.

**Lectura Satelital (pestaña 2):** histórico del **mismo predio** con **2–6 periodos** (fecha final elegida), **quincenal (15 d)** o **mensual**. Por periodo: NDVI/NDMI/NDRE promedio, miniaturas NDVI|NDMI|NDRE|RGB, VPD promedio + horas VPD por banda (Open-Meteo), ET₀ y lluvia acumulados, riego m³↔mm. En la gráfica, las barras VPD son el **% de las horas contadas** del periodo (bajo + óptimo + alto). Cada barra llega a **100%**, así un periodo corto se compara con uno largo. La tabla sigue en horas; el cursor muestra horas y %. PDF y admin usan la misma gráfica. En Serie VPD, Diario, Semanal, Mensual y Un año usan la misma lógica de porcentaje; Un año resume por mes. Vista Hora es la curva hora a hora. Si hay **Kc** en Clima (`irrigationQuickCalc.kc`), la gráfica añade **ETc = ET₀ × Kc** por periodo (eje mm; Kc constante). **1 pasada**/periodo (la más clara; sin mediana); quincena incompleta puede ampliar al mes (`lookback_expanded`, *). Costo **fijo por consulta**: **3 créditos** ≤30 ha, **4** si >30 ha. Persistencia `location.lecturaSatelital`. PDF/admin: tabla, gráfica, miniaturas.

### 4.11a Humedad en suelo

**URL:** …/humedad-en-suelo.html · **Dashboard PRO → Radar Satelital → pestaña Humedad en suelo** (última pestaña, después de Radar Edáfico).

- Ventana: mismo día del mes anterior hasta hoy.
- Gráfica horaria: humedad volumétrica Open-Meteo a 0–1, 1–3, 3–9 y 9–27 cm. Referencia de la región, centro del predio.
- Si hay Radar Edáfico guardado, una franja tenue va de marchitez a capacidad de campo del estrato 15–30 cm (agua útil) y una franja verde más oscura marca la zona objetivo 40–60% de esa agua útil. Se leen con la línea de 9–27 cm.
- Resumen entre la gráfica y los mapas: humedad volumétrica más reciente. El botón Traer de Radar Edáfico pone capacidad de campo y punto de marchitez de 15–30 cm.
- Mapas Sentinel-1 de cada pasada de la misma órbita. Humedad relativa de superficie. Fecha en cada mapa. Orden: antigua a la izquierda, reciente a la derecha.
- Créditos Radar: 1 ≤30 ha, 2 >30 ha, 3 >100 ha. Misma bolsa que el radar del cultivo.
- El proyecto guarda las descargas. Selector para abrir o borrar.
- Cuando ya hay una descarga, Radar del cultivo muestra Humedad en suelo en Capa. Al elegir esa capa, el selector de arriba pasa a Humedad guardada y lista las fechas de humedad, la más reciente primero. La escala va de menor humedad relativa a mayor humedad relativa.
- PDF y admin muestran la misma gráfica y los mismos mapas.
- ChatGPT: `show_my_soil_moisture` y `get_my_project` section radar (`soil_moisture`). Solo consulta.

### 4.11b Radar Edáfico (SoilGrids)

**URL:** …/radar-edafico.html · **Dashboard PRO → Radar Satelital → pestaña Radar Edáfico** (3ª pestaña, después de Lectura Satelital y antes de Humedad en suelo).

- **Qué es:** caracterización **predictiva** del suelo del **mismo polígono** con **SoilGrids 2.0 – ISRIC** (CC BY 4.0). NutriPlant consulta (WCS), convierte, agrega (mediana de píxeles), guarda e interpreta; SoilGrids solo provee datos. **Sin REST.**
- **Solo PRO.** Requiere polígono guardado.
- **Resolución / espacial:** ~250 m/píxel. Meta UI: píxeles usados + cobertura estimada. Predios chicos o huecos Homolosine: vecinos válidos + aviso.
- **Profundidades:** 0–5, 5–15, 15–30, 30–60, 60–100, 100–200 cm.
- **Variables SoilGrids (unidades finales):** pH agua, CIC pH 7, SOC %, N total %, arena/limo/arcilla %, bdod, cfvo, retención vol. 10/33/1500 kPa. Conversiones: pH÷10, CIC÷10, SOC÷100, N÷1000, textura÷10, bdod÷100, cfvo÷10, retención÷10.
- **Estadística:** Q50 central; Q05/Q95 por cobertura. **No** promediar cuantiles como intervalo de toda la parcela.
- **Derivados NutriPlant (distinguir de SoilGrids):**
  - **MO estimada (%)** = SOC × **1.724** (Van Bemmelen). Rango orientativo; puede variar en frutales/con el tiempo; ≠ MO de laboratorio.
  - **C/N** = SOC / N total.
  - Triángulo USDA 12 clases (misma geometría que agua-en-suelo gratuita); fracciones normalizadas a 100 % solo para el triángulo. Al final del perfil: * Arena, limo y arcilla pueden no sumar 100. El triángulo las ajusta para clasificar.
  - Hídrica: CC ref. 10 o 33 kPa; PMP 1500 kPa; AU = CC−PMP; láminas mm y m³/ha / m³ humedecido. Sin doble corrección cfvo.
  - Zona radicular: suma por espesor real de estratos (no promedio); agotamiento % AU editable; 40–60 % AU solo ilustrativo.
  - Perfil vertical con selector de variable; interpretación orientativa (pH, CIC, MO, C/N, textura, retención, cambios con profundidad).
- **Flujo caché:** rápida 0–30 cm → enrich background 0–200 cm + cuantiles + hídricas → UI auto-refresca desde `projects.data.radarEdafico` (**sin** nueva consulta SoilGrids). Reconsulta SoilGrids si cambia polígono o el usuario actualiza. Si falla el proveedor y hay caché, se conserva.
- **Atribución UI:** «Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO… no sustituyen laboratorio».
- **Limitaciones críticas:** N total ≠ disponible; MO estimada ≠ lab; CIC a pH 7; sin P/K/Ca/Mg; bdod ≠ compactación; hídrica = **potencial**, no humedad actual ni riego; no formular fertilización/enmiendas solo con esto; **no sobrescribe** labs del expediente.
- **APIs lectura:** público `get_my_project` `section=edafico|radar_edafico`; Socio `radar_edafico_project` / bloque en `radar_project`. Catálogo: `radar_edafico`. Cap. `radar-edafico`.

### 4.11c Balance hídrico y cálculo rápido de riego (Clima)

**URL:** …/balance-hidrico-riego-clima.html · **Dashboard PRO → Clima → Lluvia y ET₀** → calculadora de balance hídrico.

| Concepto | Detalle |
|----------|---------|
| Periodo | 1, 7 o 30 días (acumulados) |
| ETo / lluvia | Satélite (ventanas rodantes Open-Meteo) o manual; macrotúnel = lluvia 0 |
| Kc | Usuario lo ingresa; tabla FAO-56 solo consulta |
| Fórmulas | ETc = ETo × Kc; déficit climático = ETo − lluvia; déficit cultivo = ETc − lluvia; **balance m³ = déficit m³ cultivo − riego m³ en franja**; balance mm ref. cultivo = balance m³ ÷ (10 × ha cultivo) |
| Volumen | 1 mm sobre X ha = X × 10 m³; **riego aplicado solo en m³** en franja; mm franja = m³ ÷ (ha regada × 10) — mm solo en resultados |
| Franja regada | Déficit en mm/m³ sobre **ha cultivo**; riego siempre en **franja humedecida (m³)**; mm en franja = mm cultivo × (ha cultivo ÷ ha regada); m³ totales **no** se dividen. Ej.: 90 m³ = 9 mm ref. 1 ha = 15 mm en 0,6 ha franja |
| Puente 🪨 suelo | Desplegable Sin ajuste / Déficit (+ riego) / Exceso (− riego) + m³ manual; **«Sugerir desde 🪨 suelo»** prellena desde `nutriplant_bridge_soil_water_v1` (prioriza m³ hasta **objetivo 60% AU** si θ &lt; zona 40–60%; si no, hasta CC). Solo integra al **total integrado (clima ± almacén)** si hay valor; ≠ riego ya aplicado |
| Total integrado | Balance climático ± ajuste almacén suelo manual (m³); líneas «Ajuste almacén suelo» y «Total integrado» en resumen; recuadro azul usa total integrado cuando aplica |
| Recuadro «Dato importante» | Si hay franja distinta: riego sugerido (m³), lámina en franja (mm), aplicar en franja (m³). Criterio NutriPlant + enlace a tabla % suelo explorado |
| Tablas desplegables | Kc FAO-56 (consulta) y **% suelo explorado por sistema** (aguacate, berry, hortaliza…) |
| % alcance raíces | Sugiere franja (ha cultivo × % ÷ 100); **no altera déficit ETc**. Estimar %: **Conversor magnitudes** → alcance raíz (copa circular o cama/banda) o tabla en N mineralizable |
| Persistencia | `climateAnalysis.irrigationQuickCalc` + `rolling` en JSON proyecto; ajuste suelo: `soilStorageMode`, `soilStorageM3` (PRO) / `irr-soil-mode`, `irr-soil-m3` (gratis) |
| Gráfica Clima | Vista Gráficas: lluvia + ET₀ por año; con Kc → línea **ETc = ET₀ × Kc** del año en curso (Kc constante). Misma lógica en PDF/Admin |
| Límite | No integración automática de almacén en ETc (solo ajuste manual opcional); no escurrimiento, drenaje ni lixiviación; validar en campo |
| PDF | Reporte Clima puede incluir balance guardado + bloque 🪨 suelo (sesión navegador) |

**API admin:** `project_climate` mode=saved (snapshot) | live | rainfall_refresh | rolling | **all** (recomendado «actualizado»). Campos live: `rolling_windows_ahora`, `irrigation_quick_calc_live`. Solo lectura; no altera al suscriptor.

### 4.11c Rendimiento hídrico — ISH (Clima)

**URL:** …/ish-rendimiento-hidrico.html · **Gratis:** login/dashboard 📈 · **PRO:** Clima → **Rendimiento hídrico**.

| Concepto | Detalle |
|----------|---------|
| Pregunta | ¿Qué % del techo de rendimiento **relativo al agua** sostiene el ciclo? |
| Fórmula | `ISH = 100 × [1 − Σ(Dᵢ + Fₚ·Eᵢ) / Σ ETcᵢ]`; ETc = ET₀ × Kc; D = déficit; E = exceso; Fp default **0,25** |
| Agregación | Semanas, máx. **52**; curva de rendimiento relativo **solo baja o se mantiene** (Σ ETc del ciclo completo) |
| Entradas | Fechas; lluvia/ET₀ satélite o manual; Kc; Fp; riego opcional mm ↔ m³/ha + % efectivo; macrotúnel = lluvia 0 |
| Gratis vs PRO | Mapa/GPS vs centro polígono; LS `nutriplant_free_ish_rendimiento_v1` vs `climateAnalysis.ish`; PRO: sync Kc, traer riego de Lluvia/Riego si periodo = 7 d, PDF/Admin |
| Lectura | ≥85 % / 70–85 % / &lt;70 % (modelo); **no** es predicción de cosecha comercial |
| ≠ | `lamina_riego` / balance 1–7–30 d (m³ a aplicar). Manual balance-hidrico-riego-clima |

**API Socio:** `free_tools_catalog` `tool_id: "ish_rendimiento"` · capítulo `ish_rendimiento_hidrico`. Core: `assets/np-ish-core.js`.

### 4.11d Ventanas de Aplicación Foliar

**URL:** …/ventanas-aplicacion-foliar.html · **Gratis:** login/dashboard 🍃. **No** hay pestaña PRO de clima (v1).

| Concepto | Detalle |
|----------|---------|
| Pregunta | ¿A qué hora pulverizar en **este** lote? |
| Alcance | **1 zona / 1 lote** (un punto de mapa). No compara varios predios. |
| Variables | **Sweet spot** T 15–25 °C · HR 50–80 % · viento 2–8 km/h. Banda publicación T 18–28 · HR &gt;60 · viento 3–12 · DPV 0,3–1,2 kPa · 0 mm / sin lluvia ~2 h |
| Regla | `clase = máx(T, HR, viento, DPV, lluvia)` — factor limitante. Escalones default: T ±2/4/7 °C; HR asimétrica (81–90 favorable, &lt;50 más dura; alta nunca rojo oscuro); viento &lt;1 precaución / &gt;16 muy desfavorable; DPV &lt;0,15 precaución (no rojo), &gt;1,2 salta a precaución; lluvia ≥0,5 mm hora = muy desfavorable. Si el usuario cambia min/max, las distancias salen de esos límites. |
| DPV | Aire (Magnus); ≠ VPD avanzado con T hoja |
| Horizonte | ~3 d horarios Open-Meteo; **24 h** (incluye noche; filtro opcional 05–20 h) |
| UI | **ES/EN** + métrico/US del perfil (T °C/°F, viento km/h/mph); física SI |
| Persistencia | LS `nutriplant_free_ventanas_foliar_v1` |
| ≠ | `vpd` (cálculo puntual) · `pronostico_agroclimatico` (tabla diaria + alertas) |

**API Socio:** `free_tools_catalog` `tool_id: "ventanas_foliar"` · capítulo `ventanas_aplicacion_foliar`. Core: `assets/np-foliar-window-core.js`.

### 4.11e Uniformidad de riego

**URL:** …/uniformidad-riego.html · **Gratis:** login/dashboard 🎯. **No** hay pestaña PRO (v1).

| Concepto | Detalle |
|----------|---------|
| Pregunta | ¿Cómo se reparte el agua (y el fertirriego) entre goteros/zonas? |
| Pantalla | Varios lotes, título editable, **Muestra 1, 2, 3…**. Unidad al inicio: L/h, mL/cm³, mm o inglesas |
| Campo | DU 25% = media del cuarto bajo / media; CU Christiansen; CV; goteros cortos |
| Agua | mm y m³/ha (1 mm = 10 m³/ha) o in / US gal/acre; con horas + marco, o lámina directa |
| Fertirriego | hereda DU: cuarto bajo ≈ dosis × DU/100; zona alta ≈ dosis × qmáx/q̄ |
| Diseño | `EU = 100 × (1 − 1.27 × CVf / √ep) × (qmin / q̄)`; q = qn × (P/Pn)^x |
| Bandas DU | ≥90 / 80–90 / 70–80 / &lt;70 |
| UI | **ES/EN** + métrico/US (mm↔in, m³/ha↔gal/acre, kg/ha↔lb/acre, MCA↔PSI, L/h↔gph); física SI |
| Persistencia | LS `nutriplant_free_uniformidad_riego_v1` |
| ≠ | `lamina_riego` · `ish_rendimiento` · `hidro_pulso_riego` |

**API Socio:** `free_tools_catalog` `tool_id: "uniformidad_riego"` · capítulo `uniformidad_riego`. Core: `assets/np-irrigation-uniformity-core.js`.

### 4.12 Dureza, acidificación y solubilidad (agua)

**URL:** …/agua-dureza-acidificacion-solubilidad.html  
- **Dureza:** ppm CaCO₃ ↔ meq/L (÷50,043); °dH/°e/°fH; clase USGS (&lt;60 blanda … ≥180 muy dura). Dureza lab = Ca×2,498 + Mg×4,118 (ppm CaCO₃).  
- **Lab de agua del proyecto:** `aguaAnalyses[]`. Volumen de referencia `m3Riego`: fertirriego = lámina total del ciclo; hidroponía = m³ de solución. CE, RAS, pH. Iones en meq y ppm. kg = ppm × m³ / 1000. Óxidos K₂O, CaO, MgO, P₂O₅, SO₃. Ácido de la lista y residual. La dosis por m³ la calcula la plataforma. Verla con `show_my_water_analysis`. Si hay varios análisis de agua en el proyecto, esa vista los compara: líneas de cationes ppm, aniones ppm y micros.  
- **Ácido:** meq/L a neutralizar = (HCO₃⁻ + CO₃²⁻) − residual; mL/m³ = meq/L×1000÷meq/mL ácido. Ácidos app: HNO₃ 55 %, H₂SO₄ 98 %, H₃PO₄ 75/85 %. No neutralizar 100 % por defecto. En **Hidroponía** y **Fertirriego**, al **Seleccionar análisis…** (etiqueta Traer de análisis) la misma dosis **mL/m³** se muestra como leyenda. En hidroponía entra al **tanque C** (L = mL/m³ × m³ hidro ÷ 1000; ahí sí se compara con el volumen de referencia del análisis si el usuario lo usó como volumen de solución). En fertirriego entra **primero** al programa: L/ha = mL/m³ × lámina etapa (m³/ha) ÷ 1000; la leyenda **no** usa el volumen del análisis (los kg/ha del agua sí: lámina total del ciclo, o el volumen de referencia si aún no hay lámina). Su N/P/S resta del faltante. Admin/PDF; EN si reporte EN. Ver §4.6 y §4.9.  
- **IS:** NaNO₃=100; solubilidad g/L tabla gratis. IS alto = más osmótico relativo, no «prohibido». Herramientas: `agua_dureza`, `solubilidad_is` en free_tools_catalog.

### 4.13 Mulder y compatibilidad (Pilar F)

**URL:** …/interacciones-mulder-compatibilidad.html  
- **Mulder:** rojo = antagonismo bidireccional en aristas; azul = sinergia **solo desde ion seleccionado** (ficha lateral = ion focal). Referencias: K⁺ vs Ca/Mg/NH₄; P alto vs Zn/Fe/Cu/Mn/Ca; **Cu²⁺ ↔ Mn²⁺** competencia entre micros (rojo en diagrama); SO₄ vs Mo; NO₃ sinergia K, NH₄, Mo.  
- **Movilidad:** N,P,K,Mg móviles (hoja vieja); Ca,B punta; Fe,Mn,Zn,Cu según especie/pH. Mecanismos: masa, difusión, interceptación.  
- **Compatibilidad:** matriz C/R/I alineada FERT_SOLUBLES; C compatible, R precaución (solubilidad/salting-out), I precipitado en madre concentrada. Tanques A/B. Herramientas: `interacciones`, `fertilizer_compatibility`.

### 4.14 N mineralizable y agua en suelo

**URL:** …/n-mineralizable-agua-disponible-suelo.html  
- **N_min (kg N/ha/año):** 10000×(P/100)×DA×1000×(R/100)×(MO/100)×(N_MO/100)×(T_min/100); P cm, DA g/cm³, T_min 1–3 %/año. Orden magnitud, no ensayo lab.  
- **Agua (🫧):** vol m³ = ha×10000×(prof_cm/100); útil % = CC−PMP; vol útil = vol×(CC−PMP)/100×(% superficie/100). **Zona objetivo 40–60% AU** (entre PMP y CC): objetivo alto = PMP + 0,6×(CC−PMP); franja violeta en gráfica. **Gráfica:** título «Proporción de agua por estado · % volumétrico de referencia»; stats bajo barra con **mm · m³**. Con θ: recuadro azul (m³·mm hasta CC) + «Aplica X m³… no son dos riegos»; recuadro violeta hasta objetivo 60% AU. **m³ vs mm:** `m³ = mm × ha × 10`; aplicar m³ en franja; mm ref. ha = m³÷(ha×10). Puente `nutriplant_bridge_soil_water_v1` (m³ CC, m³ objetivo, exceso) → balance «Sugerir desde suelo». Textura USDA.
- **Simulador de humedecimiento (pestaña 3 de la misma tool gratis):** goteo = bulbo empírico Schwartzman–Zur (W,Z desde V, Ks, Q); micro = profundidad **equivalente** volumétrica sobre área mojada; Z objetivo + línea; tiempo/caudal; comparador; optimizador de caudales; import suelo/lámina; Ks tabla referencia (**no ROSETTA**); gráfica dinámica. Orientativo — validar en campo. Docs: `SIMULADOR-HUMEDECIMIENTO-CONCEPTO.md`.
- **Conversor sensor 0–100 → % vol. (pestaña 4):** escala invertida (0=húmedo/100=seco, default) o normal; mapeo lineal PMP–CC (recomendado) o 0–θmáx. Botón **Traer CC/PMP desde textura (pestaña 2)** = arena/limo/arcilla → USDA → punto medio típico CC/PMP. **No pide DA** (DA = gravimétrico↔vol. o N mineralizable; aquí el sensor es escala relativa → θ). «Usar como humedad actual» → θ pestaña 1. Estimación lineal; calibrar en campo.
- Herramientas: `n_mineralizable`, `agua_textura` (4 pestañas), `lamina_riego` (puente `nutriplant_bridge_soil_water_v1`).

### 4.15 Huella de carbono de fertilizantes (Pilar F — sostenibilidad)

**URL:** …/huella-carbono-fertilizantes.html  
- **Posicionamiento:** referencia **global abierta** NutriPlant; calibración **Fertilizers Europe (2020)** en urea, AN, CAN, UAN (promedios regionales DNV). No PCF por planta.  
- **Fabricación EU (kg CO₂e/kg, FE 2020 = NutriPlant):** urea 0,878 · AN 1,112 · CAN 0,951 · UAN 0,782 (excl. CO₂ en producto urea/UAN).  
- **Transporte (3 tramos):** DESNZ. **Campo N₂O:** IPCC Tier 1. Programa A vs B. CAN/UAN en catálogo desde v2026-06-23.  
- **Disponibilidad regional:** listado filtrado por origen fab. (`availability_profiles`); hidrosolubles no disponibles con origen MX/BR/LATAM (`not_applicable`); factor propio permite EPD de importación.  
- **Mezclas comerciales:** **NK+Mg no está en catálogo** (v2026-06-26) — es blend KNO₃ + Mg sin factor LCA único por región; modelar como nitrato potasio + nitrato/sulfato Mg, o factor propio. **21 productos** en JSON.  
- **Ruta por fertilizante:** cada fila con origen, km 3 tramos, país/puerto destino; clic en fila edita panel 🏭→🌾.  
- **Equivalencia pick-up A vs B:** km ilustrativos en pick-up mediana 6 cil. (0,254 kg CO₂e/km DESNZ); total A, B y diferencia — no compensación.  
- **Herramienta:** `fertilizer_carbon`; LS `nutriplant_free_fertilizer_carbon_v2`. Panel calibración FE en UI.

### 4.15b Atlas Fisiológico Vegetal (Pilar F — fisiología vegetal)

**URL:** …/atlas-aminoacidos-vegetales.html
- **Herramienta gratuita:** `atlas-aminoacidos-vegetales-free.html` (login/dashboard, icono 🧬). Dos pestañas: **Aminoácidos** y **Ciclo hormonal**.

#### Aminoácidos (pestaña 1)
- Biblioteca interactiva de los 20 aminoácidos proteinogénicos con enfoque en nutrición, fisiología vegetal y aplicación agronómica responsable.
- **Cada tarjeta:** nombre común, nombre L-alpha (glicina: no quiral), abreviaturas 3/1 letras, fórmula, peso molecular, familia química, rutas metabólicas, función fisiológica, beneficios agronómicos, fenología, estrés, precursores, categorías funcionales, evidencia y bibliografía base.
- **Modelo 3D:** 3Dmol.js + PubChem SDF 3D cuando hay conexión; CPK/Jmol: C gris, H blanco, O rojo, N azul, S amarillo; rotación 360°, zoom y selección de átomos.
- **Filtros:** estrés, fenología, formulación nutricional, categoría funcional y evidencia. Categorías: metabolismo del N, fotosíntesis, respuesta al estrés, desarrollo radicular, crecimiento vegetativo, floración, cuajado, llenado, defensa vegetal, antioxidantes, precursor hormonal y transporte de N.
- **Ejemplos de criterio:** prolina = estrés osmótico/hídrico/salino; triptófano = precursor de rutas de auxina; glutamato/glutamina/asparagina/arginina = metabolismo y transporte de N; cisteína = glutatión/defensa antioxidante; fenilalanina = fenilpropanoides/lignina/defensa; metionina = SAM/etileno/poliaminas.
- **Evidencia:** Alta/Media/Baja; no convertir rutas metabólicas en promesa de campo. La respuesta depende de cultivo, dosis, fuente comercial, mezcla, vía de aplicación, estado nutricional, ambiente y validación.
- **Fuentes:** PubChem, KEGG, PlantCyc, Plant Physiology and Development, Biochemistry & Molecular Biology of Plants, Marschner y artículos científicos.

#### Ciclo hormonal (pestaña 2)
- **Mapa visual didáctico** de tendencias relativas de actividad hormonal (no valores de laboratorio). Curvas suaves + puntos de transición donde una fitohormona cede a la siguiente.
- **Secuencia:** Citoquinina → Auxina → Giberelinas → Etileno → ABA.
- **Etapas y eventos:**
  - **I Germinación y Establecimiento** — Iniciación celular (división); CK + Auxina; N, Ca, P, Zn, Mg, K, Mn.
  - **II Crecimiento Vegetativo** — Crecimiento celular · Madurez celular; Auxina + GA; Ca, Cu, Mg, B, Mn, N, Zn, NO₃.
  - **III Floración y Reproducción** — Senescencia (transición reproductiva); GA + Etileno; Ca, B, Mg, N amínico.
  - **IV Maduración y senescencia** — Cierre del ciclo fisiológico; Etileno + ABA; B, Cu, P, K, Mo, Mg, N amínico.
- **Transiciones gráfico:** Iniciación (CK→Auxina), Crecimiento (Auxina→GA), Madurez (GA→Etileno), Senescencia (Etileno→ABA).
- **Rol por hormona:** CK = división/brotación; Auxina = polaridad/elongación; GA = crecimiento/floración; Etileno = maduración/senescencia (Metionina→SAM→etileno); ABA = estrés/cierre (carotenoides).
- **Criterio agronómico:** marco general para mayoría de cultivos; timing y balance hormonal varían por especie, genética, ambiente y manejo. Cruce con programa de fertirriego, análisis y fenología real del cultivo.
- **Aviso:** desequilibrio hormonal-nutricional en transición puede reducir irreversiblemente expresión genética.
- **Fuentes:** Taiz & Zeiger, Marschner, BMBP, KEGG biosíntesis hormonal.

### 4.16 Solución nutritiva (lab)

**URL:** …/analisis-solucion-nutritiva-lab.html · `solucionNutritivaAnalyses[]`. CE, pH, RAS manual. Cationes/aniones meq↔ppm (pesos eq. Ca 20,04, K 39,1, NO₃ 14…). Micros en ppm. Ideal opcional en ppm. **% meq** junto a meq: catión/(K+Ca+Mg+Na); anión/(NO₃+H₂PO₄+SO₄+Cl+HCO₃+CO₃). Fila Total = Σ meq del grupo y 100 %. ≠ triángulo Steiner. Semáforo: Ideal vacío → Ref.; con Ideal → ±10 % de ese número. Rangos SN_REF_DEFAULT; diff = lab − ideal, también en micros. Comparar reportes de esta lista: `show_my_fluid_analysis` `lab_type` `solucion_nutritiva`. Pestaña + admin + PDF. ≠ extracto pasta ≠ diseño didáctico gratis.

### 4.17 Extracto de pasta

**URL:** …/analisis-extracto-pasta.html · Misma estructura iónica que solución nutritiva (incl. **% meq** y semáforo vs Ideal/Ref.). Micros en ppm. Ideal opcional. Diff = ppm − ideal, también en micros. Relaciones desde meq: NO₃/K, K/Ca, K/Mg, Ca/Mg, Ca/Na. Interpretación = disponibilidad en rizósfera (pasta saturada), no licor de fertirriego. Comparar solo esta lista: `show_my_fluid_analysis` `lab_type` `extracto_pasta`. Pestaña + admin + PDF. ≠ solución nutritiva lab.

**Cruce con Hidroponía (Cálculo de fertilizantes):** Traer de análisis al final del cálculo. Pasta **no** resta del faltante (agua sí). Diff = pasta − objetivo; sugerencia = exceso × f (f editable). Aplicar baja el objetivo 1× por análisis. Steiner (1961) = composición/equilibrio iónico de la solución; **no** prescribe restar pasta 1:1. Ver también §4.9.

### 4.18 Agua RAS

**URL:** …/analisis-agua-ras-sar.html · CE, pH, cationes, aniones, residual ácido. **RAS en app = campo manual.** Fórmula referencia: RAS = Na ÷ √((Ca+Mg)/2) en meq/L. Guías: &lt;3 bajo, 3–6 mod, &gt;6–8 alto riesgo sodio. UI: el m³ (o gal US) de agua de riego va en celda azul en la cabecera del reporte; de ese volumen salen kg y L de ácido.

### 4.19 Foliar DOP

**URL:** …/analisis-foliar-dop.html · DOP % = ((nivel−óptimo)/óptimo)×100. **Relaciones nutrimentales** debajo del DOP: real = resultados; ideal = óptimos del mismo análisis (si editan un óptimo, la ideal se recalcula). Pares: N/K, N/P, N/S, Ca/K, K/Mg, Ca/Mg, K/(Ca+Mg), P/Zn, Fe/Mn, Ca/B. P/Zn y Ca/B: macro % MS ×10 000 → ppm. Desviación = ((real−ideal)/ideal)×100; mismo semáforo que DOP. Pestaña + admin + PDF. No hay ideales de relación aparte. **Comparar análisis:** velas en % del óptimo de **esa columna**; franja DOP ±10 %; punto = lab; óp./id. por columna. No un óptimo único para todas las columnas. ChatGPT guarda título, fecha, resultados y óptimos con `upsert_my_lab_analysis` `lab_type` `foliar`, y lo muestra con `show_my_foliar_analysis`: barra DOP, relaciones y velas de los reportes del mismo proyecto.

### 4.20 Fruta ICC

**URL:** …/analisis-fruta-icc.html · ICC % misma fórmula que DOP. Semáforo |ICC|: ≤10 verde, 10–25 amarillo, 25–50 naranja, &gt;50 rojo. Calidad °Brix, firmeza; Ca total/soluble/ligado. ChatGPT guarda título, fecha, resultados y óptimos con `upsert_my_lab_analysis` `lab_type` `fruta`, y lo muestra con `show_my_fruta_analysis`: barra ICC, calidad, calcio y comparación de los reportes del mismo proyecto. Macros y micros en línea; calidad y calcio en barras.

### 4.21 FAQ % meq (hidroponía y fertirriego)

**URL:** …/faq-porcentajes-no-suman-100.html · Título web: «% meq en hidroponía y fertirriego: por qué no todo suma 100 %». Triángulos N-P-S y K-Ca-Mg suman 100 % cada uno; Cl y NH₄ aparte. ≠ % saturación CIC suelo (§4.2).

### 4.22 Publicaciones en redes (pilar G)

**URL:** …/publicaciones-redes-sociales.html  
Canales oficiales; tono técnico; mapa capítulo→post; plantilla LinkedIn. **Posts con URL:** Knowledge `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md` §8 (**24 posts** LinkedIn empresa NutriPlant PRO; IDs `li_*`). Para redactar o «como el post de P-Zn»: ese doc §8b + capítulo citado.

---

## 5. Cómo debe usarlo el GPT Socio

**Mis programas (`my_program_*`):** al armar/editar el proyecto personal del admin, aplica el mismo criterio de §4.0 (árbol, polígono→clima, no copiar granular↔ferti↔hidro, t tarjeta ≠ t objetivo, etapas preguntando, Farm ≠ nutrición). Eso **complementa** el skill del Socio; no sustituye admin / Plan PRO / roster.

| Pregunta | Fuente |
|----------|--------|
| «¿Por dónde empiezo en NutriPlant?» | Capítulo `flujo-nutriplant-pro` (§4.0) |
| «¿Cómo uso NutriPlant?» / ¿dónde va este dato? / ¿cuál es el siguiente paso? | Capítulo `como-usar-nutriplant-pro` |
| «Mis labores / Farm / rentabilidad de campo» | Capítulo `fieldkya-farm-flujo` (§4.0a) — ≠ nutrición |
| «¿Cómo convierto ppm de Fe a µmol/L?» / micros en conversor | §4.1 + HERRAMIENTAS (conversor µmol) + `free_tools_catalog` `conversor_unidades_nutrientes` |
| Metodología / citar web / GEO | Este Knowledge + URL capítulo |
| Índice o slug | `manual_tecnico_catalog` o §3 |
| Redactar post LinkedIn/IG | `PUBLICACIONES-REDES-CONOCIMIENTO-GPT.md` + capítulo §4 |
| Datos proyecto suscriptor | `project_analyses` / `project_detail` |
| Calculadora gratis | `free_tools_catalog` / HERRAMIENTAS |
| Aminoácidos vegetales, estrés, fenología o formulación | `atlas-aminoacidos-vegetales` + HERRAMIENTAS `atlas_aminoacidos_vegetales` |
| Ciclo hormonal, fitohormonas, etapas fenológicas o nutrición por etapa | `atlas-aminoacidos-vegetales` §7 + HERRAMIENTAS `atlas_aminoacidos_vegetales` pestaña Ciclo hormonal |
| 6 pestañas Análisis | `lab_analyses_catalog` |

**Búsqueda web (si activa):** priorizar nutriplantpro.com/manual-tecnico sobre blogs genéricos.

---

## 6. Mantenimiento manual

**Versión web v2026.07.1:** 25 capítulos · Atlas de Aminoácidos Vegetales 🧬 · huella carbono fertilizantes (21 productos; NK+Mg excluido como mezcla comercial) · calculadora 🌍 (ruta por fila, pick-up A vs B) · Pilar 1 flujo · buscador índice.

Plan histórico: `docs/MANUAL-TECNICO-NUTRIPLANT-PLAN.md`

---

*Alineado con manual-tecnico/ v2026.07.1 en repo*
