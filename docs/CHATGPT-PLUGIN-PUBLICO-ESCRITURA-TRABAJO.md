# NutriPlant PRO en ChatGPT — escritura (crear / editar) — doc de trabajo

**Estado:** **implementado en código** (MCP `0.8.1`) · falta deploy + Actualizar conector + listing OpenAI  
**Complemento:** el mismo plugin público (`/mcp`, `@NutriPlant PRO`). No es un plugin nuevo. No es el Socio.  
**Relacionado:** lectura en [`CHATGPT-PLUGIN-PUBLICO-TRABAJO.md`](./CHATGPT-PLUGIN-PUBLICO-TRABAJO.md); escritura en `public-mcp-write.js` / `public-mcp-farm-write.js` / `public-mcp-ionometro.js`.

Última actualización: 2026-12-19 — tools de escritura nutrición + Farm + ionómetro.

---

## 0b. Revisión de claridad (2026-12-19) — qué está firme vs qué falta

### Firme (no hace falta reabrir)

- Norte, A1–A14, vertientes consulta↔escritura, mapa árbol.
- Pasos 1–17 de lógica de uso (tarjeta → radar/clima → enmiendas → granular → ferti req/programa/dinámica → hidro → labs → ionómetro → Farm).
- Separaciones duras: granular ≠ fertirriego; suelo ≠ enmiendas; foliar ≠ fruta; volumen agua ciclo ≠ m³ hidro; catálogo fert. granular ≠ ferti/hidro; Farm ≠ nutrición.
- Captura PDF/foto en chat con validación; Pilar 1 del manual ya ampliado.

### Huecos / dudas para cerrar con Jesús (producto escritura)

#### H1 — CERRADO (2026-12-19)

**Metáfora (Jesús):** NutriPlant = **locker**. Cada **cajón** = un **proyecto** (hay que crearlo / nombrarlo primero). Dentro del cajón hay **carpetas**: radar satelital, radar gráfico, clima, enmiendas, programas de nutrición, análisis, etc.

**Orden de entrada al chat (producto):**

1. **Siempre** crear o editar la **tarjeta del cajón** (título, lote/campo, cultivo, variedad, t/ha identidad — lo del paso 1). Ej.: “quiero un programa de aguacate” → armar la tarjeta de ese proyecto.
2. **Polígono** — preguntar según contexto (no regla ciega): campo abierto (aguacate, etc.) suele convenir; invernadero/macro túnel → preguntar si interesa al menos para **clima ambiental** / referencia afuera (lluvia bajo tapa puede no ayudar; condiciones afuera sí pueden).
3. **Labs** — **opcionales**. No toda la gente tiene análisis; se puede armar programa sin ellos.
4. **Camino de programa** — el que el usuario pida: **granular** y/o **fertirriego** y/o **hidro** (ya dictado; no es “elegir uno y matar los otros”).

**Nota implementación (no confundir con producto):** al programar tools se puede subir por capas (tarjeta → labs → programas), pero el **producto** ya contempla las tres ramas de programa. H1 no pedía dejar solo una rama para siempre.

| # | Tema | Estado | Pregunta restante (simple) |
|---|------|--------|----------------------------|
| H1 | Orden / locker / oleada producto | **Cerrado** | — |
| H2 | Cómo / cuándo guardar | **Cerrado** (afinado) | Ver §5: guardar por unidad / al salir de carpeta; avisar “quedó guardado”; no “¿guardo?” rutinario; no por tecla. |
| H3 | Borrar (y ediciones fuertes) | **Cerrado** | Sí puede borrar; **confirmación textual explícita** (no basta un “sí” suelto). Igual espíritu al editar algo sensible (ej. “dime: quiero editar el proyecto X”). Ver §5. |
| H4 | Mínimo tarjeta | **Cerrado** (afinado) | Pedir campos del paso 1. Lote/etc. si no recuerda → no bloquea, se completa después. **Título:** debería darlo; si no, fallback «Proyecto elaborado de ChatGPT · YYYY-MM-DD · …» (clave reconocible). |
| H5 | Polígono | **Cerrado** (corregido) | Para clima/radar en plataforma: **hay que crear el polígono**. La plataforma calcula el **centro** del polígono y **de ahí** toma el clima. No inventar “solo un punto suelto” como sustituto del flujo NutriPlant. Cómo obtener vértices: deep link web / pegar coords / (investigar mapa en ChatGPT). |
| H6 | Farm | **Cerrado** | FieldKYA Farm = bitácora (menos lógica que nutrición). **Sí** entra al mapa; estructura en manual (§ Farm). ≠ proyecto nutrición. Escritura chat: misma lógica que la app Farm. |
| H7 | Ionómetro | **Cerrado** | **Sí** en el mapa: cargar lecturas → graficar. Capítulo `seguimiento-ionometro` + § abajo. PRO: tablas en cuenta (`profiles.ionometro_seguimientos`), no en el proyecto. |
| H8 | Catálogos fertilizantes | **Cerrado** | **Granular** = catálogo propio (granulados). **Fertirriego e hidro** = catálogo **compartido** entre sí (lógica plataforma). **Prohibido** mezclar fertilizantes granular ↔ ferti/hidro. Chat solo opera como la plataforma. |
| H9 | “Copiar” granular↔ferti | **Cerrado — no existe** | Aberración. No se copia programa/extracción entre módulos. Solo enganche explícito: **traer fertilización de base** (aportes granular → faltante ferti). Cada módulo arma su extracción/req. Cultivo del **catálogo de cultivos** (compartido) orienta etapas; el chat investiga + **pregunta al usuario** cuántas etapas (granular o ferti). |
| H10 | t tarjeta vs t objetivo | **Cerrado** | Siguen siendo campos distintos (identidad vs cálculo del módulo). Si el usuario solo da una cifra, el chat puede **proponer** usarla también en el otro y confirmar — no fusionar en silencio. |

### No son dudas de producto (se resuelven al implementar)

- Fórmula exacta eficiencia (× o ÷) → leer código UI.
- Fuente exacta rangos extracto pasta → código/capítulo.
- Cómo serializar ternario/gráficas en el chat → diseño de tools de lectura.

---

## 0. Para qué existe este trabajo (norte)

No es solo “más botones en ChatGPT”. Es **reconectar la telaraña de lógica** con la que Jesús diseñó NutriPlant: criterio técnico de nutrición vegetal, orden de secciones, correlaciones, cálculos y decisiones de agrónomo.

Hoy esa lógica vive mucho en **su cabeza** y en la plataforma. El objetivo es dejarla **explícita y conectada** (este doc → manual → skill/tools) para que una IA pensante pueda **operar con el mismo criterio**, no depender de que Jesús sepa “por dónde está todo”.

Escritura en el complemento + manual de uso = dos caras de la misma reconexión de contexto.

---

## 1. Objetivo (producto ChatGPT)

Que el **suscriptor** pueda, desde ChatGPT, **crear y editar proyectos e información de nutrición que le pertenecen**, además de consultarlos.

Hoy: consulta (lectura) funciona y se mantiene.  
Siguiente: vertiente de **creación / edición**, en el mismo complemento.

---

## 2. Acuerdos cerrados (no reabrir sin motivo)

| # | Acuerdo |
|---|--------|
| A1 | Mismo complemento público (`/mcp`). No otro producto ni el Socio. |
| A2 | Puede editar **todos los proyectos suyos** (creados en web o en ChatGPT). No solo los nacidos en chat. |
| A3 | Muro por usuario: solo `user_id` de su JWT/OAuth. **No cruza** a otros usuarios ni a backoffice/admin. |
| A4 | Dos vertientes: **consulta** y **crear/editar**. No son modos cerrados: se cruzan en el mismo chat según la intención del usuario. |
| A5 | Si está en consulta, no se empuja a construir ni editar. Solo entra a escritura si lo pide (“edita X”, “guarda esto”, “arma un proyecto”). |
| A6 | Desde edición de un proyecto puede consultar otro (u otra sección) en el mismo chat, y volver. |
| A7 | Checklist **flexible**, no embudo obligatorio hacia fertirriego (ni hacia programa completo). |
| A8 | Proyecto = **cascarón/contenedor**. Se puede crear y usarlo solo para clima/radar, un lab, o ir hasta programa — válido quedarse “corto”. |
| A9 | Labs y bases opcionales: sin suelo / sin agua / sin foliar no bloquea. Si existen, se correlacionan donde aplique. |
| A10 | ChatGPT guía y pide lo que ocupa; **no inventa** análisis ni cifras que el usuario no dio. |
| A11 | Decisión del agrónomo: palomear / omitir / continuar es del usuario (explícito o confirmado). |
| A12 | Público ≠ Socio: nada de panel admin, Plan PRO privado, Nutri PRO privado, Invest PRO, AirCI, roster, pagos. |
| A13 | **Granular ≠ requerimientos nutricionales (fertirriego).** Expedientes y escrituras separados. Prohibido “igual que…”. Prohibido copiar programas/extracciones/eficiencias entre módulos. Enganche válido: **traer base granular** al programa ferti (aportes), no “copiar el programa”. **Catálogo cultivos** del usuario: **sí compartido**. **Fertilizantes:** catálogo **granular** aparte; catálogo **ferti+hidro** compartido entre esos dos — nunca cruzar fertilizantes granular↔ferti/hidro. |
| A14 | **Mapa en árbol, no embudo.** Proyecto nutrición = raíz de carpetas PRO. Farm = producto hermano (bitácora). Correlación programa solo si el manejo la declara (base granular + ferti). Labs/radar/clima = evidencia. |
| A15 | **Etapas de aplicación:** el chat usa el **cultivo** (catálogo) + criterio web/manual y **pregunta al usuario** cuántas etapas / cómo parte el ciclo (granular o fertirriego). No inventar el calendario solo. |

---

## 3. Vertientes en el mismo chat

```
Usuario habla
    │
    ├─ intención consulta  → leer / explicar / correlacionar en voz (sin guardar)
    │         │
    │         └─ “quiero editar esto” → pasa a escritura de ese objeto
    │
    └─ intención crear/editar → checklist / guardar con confirmación
              │
              └─ “¿qué tiene el proyecto B?” → consulta de B; el chat aclara el foco
```

**Regla práctica:** seguir la intención del último mensaje; dejar claro **sobre qué proyecto** se consulta vs se guarda; no escritura silenciosa mientras solo mira.

---

## 4. Mapa mental del proyecto (genealogía)

**Metáfora acordada:** el **proyecto es la cabeza / raíz**. De ahí se **ramifican** módulos. No es una cola única obligatoria.

**Metáfora locker (Jesús, 2026-12-19):** NutriPlant = locker; cada **cajón** = un proyecto (se crea/nombra primero); dentro, **carpetas** (radar, clima, enmiendas, programas, labs…). Sin cajón no hay dónde guardar las carpetas.

```
                    PROYECTO (cascarón)
                           │
     ┌─────────┬───────────┼───────────┬────────────┬────────────┐
     │         │           │           │            │            │
  Radar     Clima     Balance     Nutrición    Fertirriego    Hidro /
 satelital            bases       granular   (requerimientos  solución
 + gráfico            /enmiendas              + programa)     / ciclo
```

**Ramas de programa / nutrición** (hermanas; ver A13):

- Pueden vivir **solas**.
- **Correlación granular ↔ fertirriego** solo si el manejo lo pide (ej. granular = fertilización de **base** y fertirriego = **complemento**). Si no hay ese manejo, **no hay correlación** entre esas ramas.
- Hidro/solución: otra rama (pendiente de dictado fino).

**Ramas / bloques de evidencia** (alimentan decisiones hacia **cualquiera** de las ramas de nutrición u otras):

- Análisis: **suelo** (10; ≠ enmiendas), **SN** (11), **pasta** (12), **agua** (13), **foliar** (14; DOP), **fruta** (15; ICC ≠ foliar)…
- Radar satelital / edáfico + radar gráfico  
- Clima (VPD, lluvia/riego, etc.)

**Enganche explícito lab suelo → programas:** el “traer análisis de suelo” en **granular** y en **requerimientos fertirriego** lee el análisis de suelo **elegido** (diferencia considerada / exceso-déficit), no el bloque de enmiendas.

Esos no “pertenecen” a una sola rama de programa: el chat (y el agrónomo) **toman información de ahí** para decidir en granular, fertirriego, enmiendas, clima, etc., cuando aplique.

**Regla para el complemento:** pensar en **árbol**, no en embudo. Preguntar en qué rama está el usuario; correlacionar solo con criterio explícito o manejo declarado (base+complemento, lab→ajuste, coords→clima…).

---

## 4b. Checklist (mapa, no peaje)

### 4.1 Estados por módulo

| Estado | Significado |
|--------|-------------|
| Vacío | No hay dato en la nube / no se cargó |
| Con dato | Hay análisis, curva, programa, etc. guardado |
| Omitido | Usuario dijo que no aplica o no lo tiene; no es error |
| No tocado en este chat | Puede existir en nube; el chat no lo empujó en esta conversación |

Omitido ≠ fallo. No hay barra de “te falta fertirriego”.

### 4.2 Módulos candidatos (alineados al dashboard / doc de lectura)

Lista viva — se afina con el recorrido de Jesús:

- [x] Base del proyecto (tarjeta: título, campo/finca, cultivo, variedad, t/ha) — dictado paso 1
- [x] Polígono / coords — dictado paso 2
- [x] Radar satelital (lectura, periodos, NDVI/NDMI/NDRE/RGB, relieve) + radar gráfico — dictado paso 2
- [x] Clima (VPD guardado, series, actual, histórico) + lluvia/riego (Kc, % alcance raíces) — dictado paso 3
- [x] Balance de bases / enmiendas (meq → CIC, DA, profundidad, pH, % superficie, dosis) — dictado paso 4 · **independiente** del lab suelo
- [x] Análisis de suelo (PDF/manual, métodos, kg exceso/déficit, ajuste agronómico, multi-fecha) — dictado paso 10
- [x] Análisis de solución nutritiva (PDF/foto, meq↔ppm, referencia, multi-fecha) — dictado paso 11
- [x] Análisis de agua (volumen ciclo/m³, kg/óxidos, ácidos, enganches ferti/hidro) — dictado paso 13
- [x] Extracto de pasta (PDF/foto, relaciones, rangos, multi-fecha) — dictado paso 12
- [x] Foliar (DOP, % macros / ppm micros, relaciones) — dictado paso 14
- [x] Fruta (ICC, calidad, Ca fracciones) — dictado paso 15 · independiente de foliar
- [x] Requerimientos nutricionales / curvas distribución (camino fertirriego) — dictado paso 6
- [x] Granular (cultivo, t objetivo, extr., ajuste suelo, eficiencia, programa/mezclas) — dictado paso 5
- [x] Fertirriego — programa de nutrición (lámina, agua, base granular, propuesta auto) — dictado paso 7
- [x] Fertirriego — dinámica nutrimental (curvas ciclo, % granular/ferti, ternario) — dictado paso 8
- [ ] Fertirriego — más pestañas si las hay (pendiente)
- [x] Hidro / solución / ciclo (programa ciclo, SN ref., fert., pasta) — dictado paso 9
- [x] Ionómetro — paso 16
- [x] FieldKYA Farm (bitácora / rubros) — paso 17
- [x] Catálogo cultivos usuario (compartido) — A13
- [x] Catálogo fert. granular **≠** catálogo fert. ferti/hidro (compartido entre esos dos) — H8

**Bloques pueden vivir solos** (ej. solo clima). **Correlación** = si hay dato, úsalo al entrar al módulo que lo consume; si no hay, se sigue.

### 4.3 Cómo marcar en chat (sin burocracia)

Al cerrar un tramo, una línea de estado, por ejemplo:

> Proyecto *Tomate Norte* — creado · clima OK · suelo vacío · agua omitida · fertirriego no tocado.

Eso es el “estado del flujo” hablado.

---

## 5. Confirmaciones y seguridad

### Guardar (H2 — Jesús + criterio acordado)

Como en la web: cuando terminas una pestaña/carpeta (ej. nutrición granular) y ya no vas a agregar más ahí, **antes de “cerrar” esa carpeta se guarda**. En chat no hay pestaña física, entonces:

| Momento | Qué hace el chat |
|---------|------------------|
| Mientras arma la carpeta | Puede ir acumulando el tramo; **no** dispara un save por cada tecla/número suelto. |
| Unidad cerrada | Lab ya **validado**, coords confirmadas, una aplicación armada, un cálculo disparado, campos de tarjeta listos → **persiste**. |
| Cambio de carpeta / tema | Si el usuario pasa a otra cosa (“ahora el clima”, “ya con granular”) → **guardar** lo pendiente de la carpeta anterior. |
| Aviso | Mensaje corto tipo: «Quedó guardado en *Proyecto X* · nutrición granular.» — **informa**, no pide permiso. |
| No hacer | Preguntar «¿lo guardo?» en cada dato rutinario; ni save por tecla (funde la nube). |

Si no está claro si seguirá agregando en la misma carpeta, el chat **sigue en esa carpeta** hasta que el usuario cambie de tema o diga que ya.

Consulta nunca muta.

### Borrar y ediciones fuertes (H3 — Jesús)

- El chat **sí puede borrar** (lab, aplicación, etapa, proyecto, etc.).
- **No** ejecutar borrado (ni edición sensible del proyecto) con un «sí» suelto / posible error de dedo.
- Flujo de confirmación:
  1. Chat: «Para confirmar, escribe exactamente: **borra el análisis [nombre/fecha] del proyecto [X]**» (o la frase que corresponda).
  2. Usuario debe **repetir la intención en texto claro** («borra el análisis…», «borra el proyecto…», «quiero editar el proyecto…»).
  3. Si no coincide / dice que no → no borra / no aplica el cambio fuerte.
- Mismo espíritu al **editar algo sensible** del cajón (no cada tipito de un ppm): confirmar con frase explícita cuando el alcance sea grande (renombrar/reemplazar proyecto, vaciar programa, etc.).

---

## 6. Recorrido NutriPlant (lógica de Jesús)

**Fuente de verdad:** cómo Jesús arma un programa / usa la plataforma.  
**Uso:** esta lógica guía la vertiente crear/editar del complemento.  
**Estado del dictado:** en curso (2026-12-19). Ejemplo camino fertirriego + correlaciones (agua, etc.) — se sigue adelante.

### Formato por sección

1. Qué se pide / qué se decide  
2. Qué se puede saltar  
3. Dónde engancha un dato opcional  
4. Si el dato llega a destiempo, qué se correlaciona  

---

### Paso 1 — Crear el proyecto (tarjeta “Nuevo Nutriplant”)

**En la web (hoy):** Dashboard → botón **Nuevo Nutriplant** → ventana/tarjeta de alta.

**Campos de la tarjeta:**

| Campo | Notas |
|-------|--------|
| Título del proyecto | Como el usuario quiera nombrarlo |
| Campo / sector / finca | Ej. lote 1–2–3, finca X — libre |
| Cultivo | Aguacate, tomate, maíz, limón, etc. |
| Variedad | Libre |
| Rendimiento esperado | t/ha |

**Qué implica / qué no:**

- Esto es **información de la tarjeta** (identidad del proyecto).
- **No marca** selección ni alimenta cálculos hacia adelante por sí sola.
- Al crear → queda la **tarjeta** → se **abre el proyecto** y ahí empieza el trabajo real.

**En el complemento (escritura):** al crear, el chat **pide** los campos del paso 1 (título, lote/campo, cultivo, variedad, t/ha). Si falta un dato menor (ej. lote), no bloquea; se completa después. **Título:** debe pedirlo; si el usuario no lo da o queda vacío/malo → fallback automático tipo **«Proyecto elaborado de ChatGPT · YYYY-MM-DD · [clave corta]»** para que lo reconozca en el locker.

**Se puede saltar después (módulos):** sí — con el proyecto creado ya se puede ir solo a clima, solo a un lab, etc. (acuerdo A8).

---

### Paso 2 — Polígono + Radar satelital (opcional; Jesús suele al inicio)

**Orden preferido de Jesús (no regla):** tras abrir el proyecto, ir primero a polígono/radar porque así ya ve **condiciones de clima**. El usuario puede ir a otro módulo; el chat **sugiere** inicio por aquí si encaja el contexto, no obliga.

**Polígono — cuándo tiene sentido:**

- **Campo abierto** — conviene mucho (satélite + clima).
- **Campo cerrado / macro túnel / invernadero** — el polígono igual puede servir: da **coords de centro → clima**. Los índices de vegetación satelital (NDVI, etc.) suelen **no tener sentido** bajo cubierta / hidroponía (el chat debe saberlo y platicarlo; la decisión final es del usuario).

**En la web — Radar satelital:**

1. Trazar polígono y **guardar** (o ver/editar coords en el apartado; también se traza desde ahí).
2. Botón para **calcular / obtener** la lectura satelital del predio.
3. Lectura satelital por **periodos** + productos:
   - Índices / vistas: **NDVI, NDMI, NDRE, RGB** (vista natural).
   - **Relieve**: pendiente y altura (colorimetría).
   - Métricas: **superficie**, **coordenadas del centro**.
4. Gráficas asociadas en esa zona (p. ej. series de **VPD**, **mm de lluvia**, etc. — lo que la pestaña ya expone).
5. Pestaña / bloque **Radar gráfico** — otra consulta de la misma familia; el chat debe poder **consultar** esa lógica junto con la lectura satelital.

**Criterio de conversación (complemento):**

- Si el cultivo es **campo abierto** → tiene sentido ofrecer NDVI / índices / radar gráfico.
- Si es **macro túnel, invernadero, hidroponía** → el chat puede decir que generar NDVI “no aporta” en ese sistema; igual profundiza en clima vía coords si hay polígono.
- El usuario manda: puede pedir la imagen/índice igual; el chat orienta, no bloquea.

**Polígono — regla de plataforma (H5 corregido, no diluir):**

- Para usar **clima** (y radar) como en NutriPlant: **hay que crear el polígono**.
- La plataforma, con el polígono, calcula el **punto central** y **de ese centro** toma el clima.
- No sustituir ese flujo con “solo un punto suelto” como si fuera el diseño de la plataforma. El centro **sale del polígono**.
- Sin polígono: se puede seguir a nutrición/labs (A8), pero **no** fingir clima de predio NutriPlant sin polígono generado.

**Cómo obtener vértices → generar polígono en la sección radar:**

1. Deep link al mapa web del proyecto → usuario traza → chat confirma.  
2. Usuario pega coords de vértices → chat las coloca en radar satelital → **genera el polígono** en plataforma.  
3. **Mapa en ChatGPT (MCP Apps UI):** tool `show_field_location_map` → widget (buscar / GPS / coords / punto|polígono). Polígono ≥3 + `project_id` → `set_my_project_location` (misma geometría en NutriPlant). Punto = consulta free (VPD etc.), **no** sustituye Clima PRO.

**Deseo consulta:** lectura satelital + radar gráfico tras existir polígono.

---

### Paso 3 — Clima (tras coords; puede vivir casi solo)

**Enganche / regla de plataforma (corregida — Jesús):**

- **Hay que crear el polígono** (sección radar / ubicación del proyecto).
- Con el polígono, la plataforma calcula el **centro**.
- El **clima del proyecto (Clima PRO)** se toma de ese centro.
- Polígono también alimenta satélite (área, NDVI, relieve…). Preferible temprano cuando el usuario quiere clima/radar del cajón.

**Distinto — herramienta gratuita VPD (punto OK):**

- Existe calculadora free de **VPD** (`vpd-free` / catálogo free tools): mapa + **punto** (GPS/coords) → VPD de referencia.
- Sirve si el usuario (invitado o suscriptor) solo quiere **conocer VPD por un punto**, sin armar el clima del proyecto.
- El chat puede usar esa lógica (tools free / misma física) desde web o catálogo.
- **No confundir:** free VPD por punto ≠ pestaña **Clima del proyecto** (esa va con polígono → centro). Igual: pronóstico agroclimático free por punto ≠ Clima PRO.

**Free tools en general:** ya documentadas en `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md` + `free_tools_catalog` (el complemento público ya las usa en modo invitado). El chat debe conocerlas y citarlas (volumen agua, VPD, conversores, etc.), no inventar fórmulas.

**Diferenciación (Jesús):** si el usuario está **en un proyecto** y quiere clima/radar “de verdad” del cajón → **polígono + Clima/Radar PRO**. Free tools = referencia/cálculo (VPD por punto, lámina, etc.) **sin** sustituir esa carpeta del proyecto.

**Última free tool revisada (2026-12-19):** **🫧 Agua en suelo** = 4 pestañas (`agua_textura`): Agua; Textura; Simulador de humedecimiento (§4); **Conversor sensor 0–100 → % vol.** (§5: traer CC/PMP desde textura; sin DA). **Sí está** en HERRAMIENTAS-GRATUITAS, `free_tools_catalog`, capítulo `n-mineralizable-agua-disponible-suelo`, skill del complemento.

**En la web — sección Clima:**

| Capacidad | Notas |
|-----------|--------|
| VPD ambiental | Obtener/descargar según coords del campo; **importante tomarlo en plataforma para que se guarde** en el proyecto (ChatGPT debe usar la misma vía de la plataforma, no un clima “suelto” que no persista). |
| Series / rangos de VPD | Periodos sugeridos: día, semana, mes, año; también por hora. Respetar límites de la plataforma (p. ej. no series absurdas; pronóstico futuro climático ~**7 días**). |
| Datos clima actual | Temperatura, humedad, momento, etc. |
| Rendimiento / balance histórico | Cálculos de déficit u otros que la UI ya muestra. |
| Pestaña **Lluvia y riego** | Mm, evapotranspiración; pide **coeficiente de cultivo (Kc)** — tabla FAO según cultivo o **ajustable**; y **% alcance de raíces / superficie efectiva de riego**. |

**Profundizar con el usuario (valor del chat):**

- Si no sabe qué es **alcance de raíces / cobertura de riego**: el chat **explica y sugiere** cómo definirlo.
- Motivo agronómico (Jesús): no siempre se riega el 100% de la hectárea. Franjas (aguacate), camas, etc. → a menudo ~40–60–80% según desarrollo. Eso cambia mm / riego / déficit.
- Kc FAO: sugerir por cultivo; permitir ajuste si el usuario lo conoce mejor.

**Correlación clave (pasos 2–3):**

```
Proyecto abierto
    → [ideal al inicio] Polígono
         → Radar satelital (calcular lectura, periodos, NDVI/NDMI/NDRE/RGB, relieve)
         → Radar gráfico (consulta)
         → centro / superficie
    → Clima (VPD guardado, series, actual, histórico)
         → Lluvia y riego (mm, ET, Kc, % alcance raíces)
```

**En el complemento:**

- **Consulta:** profundizar todo lo que ya hay (lectura, gráficas, radar gráfico, clima, lluvia/riego).
- **Escritura:** guardar polígono/coords; obtener y **persistir** VPD y parámetros de lluvia/riego (Kc, % alcance) en el proyecto; sugerir valores cuando el usuario no los sepa.
- Chat **agrega valor** por sección: explica, sugiere, no inventa lecturas satelitales/climáticas fuera de la plataforma.

---

### Paso 4 — Balance de bases / enmiendas (opcional; orden de pestañas, no regla)

**No es obligatorio.** Jesús lo toca aquí porque sigue el orden de pestañas; el usuario puede saltarlo.

**Para qué sirve:** calcular **enmiendas** o **balancear bases** de la **CIC** (capacidad de intercambio catiónico / bases intercambiables). No es el análisis de suelo “completo” del proyecto: es un bloque **dedicado** a llenar lo necesario para el cálculo de balance/enmienda.

**Independencia (reforzada en paso 10):** este bloque **no se sincroniza** con el lab de suelo general. Ceros aquí no significan que el lab diga cero. El “traer a granular/fertirriego” **no** sale de aquí.

**Entradas — meq del análisis (suelo inicial para este cálculo):**

| Campo (meq) | Notas |
|-------------|--------|
| Potasio (K) | Ideal mínimo |
| Calcio (Ca) | Ideal mínimo |
| Magnesio (Mg) | Ideal mínimo |
| Hidrógeno (H) | Según lab / si reporta |
| Sodio (Na) | Según lab / si reporta |
| Aluminio (Al) | Según lab / si reporta |

- No hace falta llenar todos: pueden quedar en **cero** si el laboratorio no reporta ese ion.
- Ideal: al menos **K, Ca, Mg**.
- La **suma** de esos meq → **CIC total**.
- La plataforma convierte meq → **ppm** equivalentes (ej. 1 meq K ≈ **391 ppm K**, base 100 g de suelo / cmol de carga por kg).

**Parámetros de cálculo (muy importantes):**

| Parámetro | Default en plataforma (hoy) | Criterio |
|-----------|----------------------------|----------|
| Densidad aparente | **1.1** si el usuario no pone nada | Conviene **consultar y confirmar** con el usuario |
| Profundidad de suelo | **30 cm** | El usuario debe saber/confirmar (15, 20, 30… según cómo quiera calcular) |
| pH del suelo | Lo que indique (ej. 5, 6, 7, alcalino…) | Influye en **qué enmienda** conviene |

**Criterio de pH → elección de enmienda (lógica de Jesús):**

- Si falta **Ca** en el balance y el suelo es **alcalino** → **cal** suele no convenir (alcaliniza más la solución del suelo); mejor orientar a **yeso**.
- Si el suelo es **ácido** → **cal** puede tener sentido (carbonato → medio menos ácido / más alcalino).
- **Yeso** también se usa a veces en ácidos: no acidifica más; el sulfato puede ayudar a lavar/mover cationes.
- Tras meter meq + parámetros, la plataforma calcula la **diferencia** (déficit/exceso respecto al criterio de balance).
- Luego se **elige enmienda** (yeso, cal, etc. de la lista) o se **agrega** una en los campos disponibles.

**Superficie del suelo considerada:**

- Mismo concepto que el **% alcance / cobertura** del clima-riego: no siempre 100% de la ha (10 000 m²).
- Ej.: 50% → 5 000 m² × profundidad (ej. 30 cm) entra al cálculo de dosis.
- Seleccionar superficie considerada → **Calcular** → dosis de enmienda para ajustar bases.

**Correlación / enganches:**

```
Lab o dictado de meq (K, Ca, Mg, ± H, Na, Al)
    → CIC total (suma)
    + densidad aparente + profundidad + pH
    → diferencia de bases (plataforma)
    → elegir / agregar enmienda
    + % superficie considerada (alcance raíz / camas / franjas)
    → dosis de enmienda
```

- Enganche con **clima/riego:** el % de superficie efectiva es el mismo tipo de criterio.
- Enganche con **análisis de suelo general:** puede nutrir estos meq si existen; este paso igual puede vivir con meq dictados solo para enmienda.
- **No bloquea** fertirriego ni otros módulos si se omite.

**En el complemento:**

- **Consulta:** leer meq, CIC, diferencia, enmienda elegida, dosis, defaults usados.
- **Escritura / guía:** pedir o confirmar meq (mín. K-Ca-Mg); avisar defaults (DA 1.1, 30 cm); **explicar pH → cal vs yeso**; confirmar % superficie; guardar cálculo/dosis en el proyecto con confirmación.
- No inventar meq de un lab que el usuario no dio.

---

### Paso 5 — Nutrición granular (opcional; salto libre)

**Módulo propio.** No confundir con requerimientos nutricionales / fertirriego (paso 6). Ver **A13**.

**No es obligatorio ni encadenado.** El usuario puede llegar aquí desde crear proyecto, desde radar, desde balance de bases, o saltarse todo lo anterior. Depende de lo que quiera armar.

#### 5.1 Cultivo, rendimiento y extracción

1. Entrar a **Nutrición granular**.
2. **Seleccionar cultivo** (catálogo de la plataforma) **o agregar cultivo personalizado** si no está.
3. **Rendimiento objetivo (t/ha del ciclo)** — **sí es necesario** para que calcule (a diferencia de la t/ha de la tarjeta del paso 1, que era solo identidad).
4. La plataforma tiene **extracción por tonelada** por elemento (cultivos cargados + fórmulas).
5. Cultivo personalizado: pedir extracción por t de cada elemento (pasos marcados en UI; el chat debe entender qué ocupa la plataforma).
6. Cultivos ya cargados: se puede **editar** la extracción por t; el chat **consulta** al usuario, propone/confirma, y solo sigue si está de acuerdo.

**Extracción total** = rendimiento objetivo × extracción por tonelada (por elemento).

#### 5.2 Requerimiento ajustado por suelo → requerimiento real

Bloque de **ajuste por suelo** (se profundiza cuando se dicte el análisis de suelo general):

- Se puede **traer** desde el análisis de suelo el exceso/déficit calculado por elemento.
- Lógica:
  - **Déficit** en suelo → **suma** a la extracción (hay que aportar más).
  - **Exceso** en suelo → **resta** a la extracción (el suelo ya aporta).
- Ejemplo Jesús: extracción 100 kg; suelo en exceso aporta 10 → queda ~**90** como base ajustada.

Eso se multiplica por la **eficiencia del sistema** (fertilizante / sistema agrícola) — **crítico que el chat lo entienda y lo consulte con el usuario**:

- Default de ejemplo en plataforma: **fósforo ~50%** (se fija fácil en suelo).
- Suelo alcalino → eficiencia de P puede ser aún más baja.
- Medio más disponible / otro sistema (ej. comparado con fertirriego) → el usuario puede subir eficiencia (ej. 60%); granular vs fertirriego no es lo mismo.
- **No asumir en silencio:** preguntar / confirmar eficiencias por elemento o sistema.

**Fórmula (concepto):**

```
Extracción total (rendimiento × extr./t)
    ± ajuste por suelo (déficit suma / exceso resta)
    ÷ o × eficiencia del sistema   [según cómo esté modelado en UI; el chat sigue la fórmula de plataforma]
    → Requerimiento real por elemento
```

(Al implementar: anclar a la fórmula exacta del código/UI; aquí queda la lógica agronómica de Jesús.)

#### 5.3 Programa granular (aportes vs requerimiento)

Con el **requerimiento real** por elemento:

- Apartado **programa granular**: aportes del programa (van sumando) vs requerimiento real → **diferencia** (cuánto falta / cuánto se aporta). La **plataforma calcula** el aporte al poner % y dosis; el chat lee/arrastra esa diferencia, no la inventa.
- Armado **aplicación por aplicación** (1ª, 2ª, 3ª…): número y tipo **libres** según cultivo y criterio del agrónomo.

**Por cada aplicación — qué se define:**

| Entrada | Notas |
|---------|--------|
| Tipo de producto | Mezcla física de materias primas **o** un complejo/NPK (uno solo) **o** varias fuentes |
| % por fuente | Si es **una sola** fuente/complejo → **100%** de esa. Si es combinación → % de cada materia prima que sumen **100%** |
| Dosis | **kg/ha** de esa aplicación (ej. 300, 400…) |
| Fertilizantes | Del **catálogo**; se puede **agregar nuevo** con **composición** y **precio** (manejar precios por fertilizante) |

**NPK / complejos — habilidad del chat:**

- Usuario: “quiero una aplicación de **triple 16**” (u otro NPK).
- El chat debe **integrar / sugerir los % de cada materia prima** (o el producto de catálogo) para armar esa formulación en la app, y luego la dosis kg/ha.
- Complejos de ejemplo en manejo real: **12-12-17**, **12-11-18**, **13-4-25**, etc. — si va **solo** en esa app → 100% + kg/ha.
- Segunda app: otro complejo al 100% + kg; tercera: mezcla combinada con % + kg — o el patrón que el agrónomo diga.

**Mezclas físicas (materias primas) — orden práctico:**

- % por tonelada de cada fuente → **100%**.
- Orden tipo **N-P-K** luego micros:
  1. Nitrogenados (urea, fosfonitrato, …)
  2. Fósforo
  3. Potasio (KCl, sulfato de K, …)
  4. Micros si aplica
- La plataforma deriva composición y aporte elemental de la combinación.

**Patrones de manejo (ejemplos, no reglas fijas):**

- **Maíz / caña (y similares):** 1ª fertilización granular al inicio con NPK/complejo; 2ª a menudo **reabono** con **puro N**, o 2–3 fuentes — libertad del agrónomo.
- El chat **va mostrando lo que falta por cubrir** vs requerimiento real conforme se agregan apps.

**¿Hay que llegar al 100% del requerimiento en granular?** — **No siempre.** Criterio del agrónomo / sistema:

| Situación | Expectativa en granular |
|-----------|-------------------------|
| Fertilización de **base** que se **complementará en fertirriego** | Puede **no** cubrir el 100% en granular |
| Cultivo **solo granular** (ej. temporal de lluvias; o aspersión pero nutrición solo granular, sin fertirriego) | Sí conviene cubrir el **aporte total** / acercarse al 100% |
| Mixto / otro criterio | Lo define el agrónomo; el chat informa el faltante, **no obliga** a cerrar la brecha |

**En el complemento:**

- **Consulta:** cultivo, t objetivo, extracciones, ajuste suelo, eficiencias, requerimiento real, apps, %/dosis, catálogo, precios, diferencia aporte vs requerimiento.
- **Escritura / guía:** crear/editar apps; sugerir % para un NPK pedido (ej. triple 16); alta de fertilizante (composición + precio); dosis kg/ha; guardar; reportar faltante **sin forzar** el 100% si el usuario va a complementar en fertirriego u otro criterio.
- Entender los pasos que la UI marca para cultivo personalizado / edición de extracción / catálogo.

**Enganches:**

```
[opcional] Análisis de suelo → exceso/déficit → ajusta extracción
Eficiencia sistema (consultar) → requerimiento real
Programa (apps: NPK | complejo 100% | mezcla % + kg/ha) → aportes (plataforma)
    → diferencia vs requerimiento (chat informa; 100% opcional según manejo)
[opcional] complemento posterior en fertirriego
```

- Independiente de satélite/clima/enmiendas si el usuario salta.
- **Cierre del dictado de nutrición granular** (paso 5 completo, incl. afinado de aplicaciones). Fertirriego / lab suelo / agua = siguientes cuando Jesús dicte.

---

### Paso 6 — Requerimientos nutricionales (módulo fertirriego / fertilidad)

**Módulo propio.** No es un atajo del paso 5. Ver **A13**: desglosar siempre; no escribir aquí datos del programa granular ni al revés.

**Para qué:** armar el **requerimiento real y la distribución en el ciclo** para el camino de **fertirriego / fertilidad en solución** (después viene el programa de fertirriego). Opcional; el usuario puede llegar directo aquí.

#### 6.0 Separación dura vs nutrición granular

| | **Nutrición granular (paso 5)** | **Requerimientos nutricionales / fertirriego (paso 6)** |
|--|--------------------------------|------------------------------------------------------|
| Dónde vive | Sección / expediente **granular** | Sección / expediente **requerimientos / fertirriego** |
| Salida típica | Programa de **aplicaciones granuladas** (kg/ha, mezclas, NPK) | **Curvas de distribución** + luego programa fertirriego (sales/solución) |
| Eficiencias | Las de **este** bloque granular; consultar | Las de **este** bloque fertirriego; consultar (suelen ser otras cifras) |
| Requerimiento real | Se guarda y usa en **granular** | Se guarda y usa en **fertirriego** — **otro** cálculo/persistencia |
| Chat | Si el usuario está en fertirriego, **no** rellenar ni “sincronizar” el programa granular salvo que lo pida explícito | Idem al revés |

**Sí se comparte:** catálogo de **cultivos del usuario** (ficha + extr./t). Elegir el mismo cultivo **no** copia t/eficiencias/programas.

**Fertilizantes (H8):** catálogo **granular** aparte. Catálogo de **fertirriego e hidroponía** compartido entre ferti e hidro. **Nunca** usar fertilizantes del catálogo granular en ferti/hidro ni al revés.

#### 6.1 Cultivo, rendimiento, extracción (en este módulo)

Desglose completo (no remitir al paso 5):

1. Entrar a **Requerimientos nutricionales**.
2. Seleccionar **cultivo** del catálogo plataforma **o** del **catálogo personalizado del usuario**.
3. Si no está: **agregar cultivo personalizado** (extracción por t por elemento) → queda en el catálogo usuario (también visible luego en granular al seleccionar cultivo, no al copiar el programa).
4. Se puede **editar** extracción por t del cultivo; el chat consulta y confirma con el usuario.
5. **Meta de rendimiento (t del ciclo)** — necesaria **en este módulo** para calcular la extracción de fertirriego/requerimientos.
6. **Extracción total (este módulo)** = rendimiento objetivo × extracción por tonelada (por elemento).

#### 6.2 Ajuste por suelo + eficiencia (en este módulo)

- Traer, si existe, exceso/déficit del **análisis de suelo** hacia **este** bloque de requerimientos.
- **Déficit** → suma a la extracción de **este** cálculo. **Exceso** → resta.
- **Eficiencia del sistema de fertirriego / edáfico** — consultar siempre con el usuario. Referencias de práctica de Jesús (orientativas, no fijas):
  - N en fertirriego ~**70%** (orden de magnitud que él usa).
  - P y demás: subir/bajar según sistema, fijación, pH, etc.
- Esas eficiencias se aplican al **requerimiento de este módulo**. No reutilizar en silencio las eficiencias guardadas del programa granular (aunque el usuario tenga N~75% allá).

**Cadena de este módulo:**

```
Cultivo + t (requerimientos)
    → extracción total (requerimientos)
    ± ajuste suelo
    × eficiencia fertirriego (consultar)
    → requerimiento real (requerimientos / fertirriego)
```

#### 6.3 Equilibrio iónico (solo este camino; dato visual)

Tras el requerimiento real de **requerimientos nutricionales**, la plataforma muestra **equilibrio iónico** / distribución óptima (rangos de solución activa; diagrama ternario de **% meq**, etc.):

- Orientativo: ¿el requerimiento queda dentro o fuera de rangos “óptimos”?
- Fuera de rango (mucho K, mucho Ca, etc.) puede ser válido: suelo pobre → sobredosis → “rompe” relaciones de SN; el agrónomo decide.
- El chat explica; **no** obliga a encajar en el triángulo.
- Este panel **no** pertenece al flujo granular de aplicaciones.

#### 6.4 Distribución objetivo — curvas (solo fertirriego / este módulo)

1. Elegir o **crear y guardar** curva de distribución del **proyecto** para este camino.
2. Programa **semanal** o **mensual**.
3. Agregar semanas/meses del ciclo de fertirriego.
4. Por etapa: fenología + número (semana/mes) + **%** de cada elemento (macros y micros).
5. Suma de % por elemento = **100%** en el ciclo.
6. Alinear a absorción por etapa; la UI puede sugerir; el agrónomo segmenta (establecimiento → vegetativo → prefloración → floración → amarre → llenado…; ciclos largos pueden arrancar en prefloración con varios “llenado”).

Las curvas y % **no** se escriben en el programa granular.

**En el complemento (este módulo):**

- Consultar y editar **solo** campos de requerimientos nutricionales / fertirriego.
- Acceso al catálogo de cultivos usuario (compartido de ficha).
- Explicar equilibrio iónico; armar curvas; confirmar antes de guardar.
- Si el usuario pide “pásalo a granular” o al revés → acción **explícita** y separada, nunca implícita por “es lo mismo”.

---

### Paso 7 — Programa de nutrición **en fertirriego** (no es granular)

**Nombre claro:** sección **programa de nutrición** dentro de **fertirriego**.  
No confundir con el programa de aplicaciones del paso 5 (granular). Ver **A13**.

**Precondiciones útiles (de paso 6, mismo módulo fertirriego):**

- Requerimiento real / total de **este** camino.
- Equilibrio iónico (orientativo; fuera de rango puede valer — depende del aporte vs extracción).
- **Distribución objetivo (curvas)** — **imprescindible** para que el chat entienda cómo se **reparte y calcula el aporte** de cada elemento por etapa.

Sin curvas, el chat no debe improvisar la distribución del programa.

#### 7.1 Qué se ve en el programa de fertirriego

- Apartado de **aporte nutricional del programa** de fertirriego: cómo se va cubriendo vs requerimiento / distribución.
- Diferencia / faltante hacia el aporte real.

#### 7.2 Aporte del agua (análisis de agua — detalle luego)

- Se puede **traer desde análisis de agua** (paréntesis: se dictará esa sección).
- Calcula cuántos elementos aporta el agua según **m³ de riego**.
- Campo **aporte por agua**: editable; o traído del lab de agua (análogo a cómo el requerimiento trae ajuste desde suelo, pero aquí la fuente es **agua**).

#### 7.3 Lámina de riego por etapa

- Misma estructura de etapas que la curva (semanal o mensual: semana/mes 1, 2, 3… + etapa fenológica).
- Por etapa: **m³** (lámina) de esa semana/mes.
- Importante para:
  - Cálculo ligado al **equilibrio iónico** / solución.
  - Aporte de elementos del **agua** por etapa.
- En el flujo de plataforma, la lámina se relaciona con la sección de **análisis de agua** (por eso agua aparece “antes” en los pasos de UI). El chat debe respetar ese enganche.

#### 7.4 Fertilización de base (enganche **explícito** con granular)

Aquí **sí** puede haber correlación granular → fertirriego (mapa A14), solo si hay base:

- Sección para **fertilización de base / fondo**.
- Si existe programa **granular** en el proyecto: **seleccionar programa** y **traerlo** (aportes de ese programa granular).
- Si no hay base granular → no se trae nada; no inventar correlación.

Luego la UI muestra: **aporte agua + aporte base** → cuánto falta vs requerimiento/distribución (**diferencia / aporte real**).

#### 7.5 Armar el programa (automático vs manual)

| Camino | Qué hace |
|--------|----------|
| **Propuesta automática del programa** (botón) | Lógica NutriPlant: genera el programa para llegar al **requerimiento distribuido por etapa** (según curvas). Rellena la tabla: fertilizantes + distribución por etapas. |
| Fertilizante / complejo de base en fertirriego | Ej. NPK tipo 3-19 (o el que use el usuario siempre): se selecciona y entra al cálculo total; luego se ajusta. |
| Manual | Agregar semana/mes, elegir fertilizantes, dosis; ir editando. |
| Mixto (preferencia Jesús / recomendación para el chat) | Empezar por **propuesta automática** → usuario (o chat) **ajusta** dosis/fuentes hasta cubrir demanda con agua + base (si hay) + fertirriego. |

**Catálogo de fertilizantes (en este módulo):** gestionar precios, agregar fertilizante nuevo si no está — **expediente de uso en fertirriego**; no mezclar con el armado de apps granulares salvo el traer **aportes de base** del §7.4.

**Meta del bloque:** cubrir lo que el cultivo demanda en fertirriego según **curvas + requerimiento**, contando agua y base si aplican. No obligar a un único estilo (auto/manual); el chat **prioriza propuesta automática** y luego ajuste.

**En el complemento:**

- Entender curvas → aporte por etapa.
- Traer/editar aporte agua; lámina m³/etapa; traer programa granular como base **solo si el usuario lo pide / existe**.
- Disparar o replicar lógica de **propuesta automática**; permitir ajuste fino de fertilizantes/dosis.
- Mostrar faltante (agua + base + programa vs requerimiento distribuido).
- No escribir este programa en la sección granular.

**Enganches:**

```
Paso 6: req. real + equilibrio (visual) + curvas distribución
    → Programa fertirriego
         ← lámina m³/etapa ← (enganche análisis de agua)
         ← aporte elementos agua ← (análisis de agua)
         ← [opcional] fertilización base ← programa granular del proyecto
         → faltante
         → propuesta automática (lógica NutriPlant) o manual / complejo base
         → tabla programa (fertilizantes × etapas)
         → ajuste hasta cubrir demanda
```

---

### Paso 8 — Dinámica nutrimental (pestaña interna de fertirriego)

**Dónde:** dentro de fertirriego, pestaña **Dinámica nutrimental** (después del programa de nutrición del paso 7).  
Sigue siendo el módulo fertirriego — no granular (A13).

#### 8.1 Gráficas / curvas del aporte en el ciclo

- Se ven gráficas de cómo queda la **distribución de macros y micros** en el ciclo, por **cantidad del elemento** aportado a lo largo del tiempo.
- Deben **parecerse** a las **curvas de distribución objetivo** (paso 6.4), pero **no es regla rígida**.
- Motivos para desviarse: fuentes elegidas (ej. ir más alto en **sulfato**); en suelo el S a veces es “comodín” (se lava / ayuda a desplazar Na) y no estorba.
- **Uso fino de Jesús:** el programa del paso 7 es el **plan**; aquí, **viendo estas curvas**, decide “subo K al final”, etc., y **ajusta kilos** de los fertilizantes ya elegidos (o cambia fuente).

#### 8.2 Aporte de fertilizantes — % granular vs fertirriego

- Bloque gráfico de aporte: **qué %** vino de **nutrición granular** y qué % de **fertirriego**.
- Si hubo fertilización de base granular → aparece ese %; si no → puede ser **100% fertirriego**.
- Enganche con el traer base del paso 7.4 (mapa A14).

#### 8.3 Equilibrio iónico / mapa ternario (por lámina m³)

- Con los **m³ por etapa** del programa (paso 7.3), la plataforma calcula el **equilibrio iónico** de la solución (meq de cada elemento en la masa de agua) y lo **dibuja en el mapa ternario**.
- Otro criterio de ajuste, además de las curvas de dinámica.
- Igual que antes: a veces **no cabe** en rango (ej. mucho Ca por suelo pobre → sobredosis vs extracción → relación rota → punto siempre fuera). Sirve de **panorama**, no de candado.
- **Micros:** en función del volumen de agua, se expresan en **ppm**.

**Deseo explícito para el complemento (consulta + guía):**

- Hoy el complemento **no ha mostrado** bien el **mapa ternario** (dónde caen los puntos, contexto de m³).
- Debe poder **checar y mostrar** ese ternario / equilibrio (puntos, m³, lectura), no solo hablar de números sueltos.

#### 8.4 Ciclo de ajuste fino (dónde “aterriza” el programa)

1. Mirar curvas de dinámica (macros/micros en el ciclo).  
2. Mirar % granular vs fertirriego.  
3. Mirar ternario / meq / ppm micros.  
4. Subir/bajar kilos, cambiar fuente, reeditar programa.  
5. Repetir hasta que el agrónomo acepte relaciones por etapa.

**Punto fino de Jesús:** aterriza el programa **aquí** — curvas de dinámica + relaciones de elementos por etapa en el ciclo.

**En el complemento:**

- Consultar gráficas/series de dinámica; comparar (sin forzar igualdad) con curvas objetivo.
- Explicar desviaciones (S, fuentes, lavado/Na).
- Mostrar % granular/fertirriego; ternario + m³; ppm micros.
- Guiar ajustes de dosis/fuentes con confirmación al guardar.

---

### Paso 9 — Hidroponía / solución nutritiva (rama propia)

**Nombres:** el usuario puede decir **hidroponía** o **solución nutritiva** (misma área).  
**No es fertirriego ni granular.** Rama aparte en el mapa (A14). Se puede llegar **directo** tras crear la tarjeta del proyecto (paso 1), sin pasar por clima, enmiendas ni fertirriego.

#### 9.1 Programa de ciclo (arriba)

Botón **Programa de ciclo** — crear la(s) solución(es) nutritiva(s) del ciclo:

- Una **solución nutritiva por etapa** (establecimiento, vegetativo, etc. — nombres libres del usuario).
- Por etapa: aporte en **meq** de cada elemento → la plataforma **grafica** proporciones / dinámica de cationes, N, etc. a lo largo del ciclo.
- Lógica NutriPlant puede **pintar** si la etapa se lee más **vegetativa / productiva / generativa**.
  - El chat **puede sugerir** ese norte.
  - **No es regla fija:** depende del cultivo; a veces “vegetativa” en etiqueta es productiva en la práctica.
- **Deseo complemento:** **mostrar** la distribución/gráficas del programa de ciclo (meq por etapa, proporciones), no solo narrarlas.

Al cerrar/crear: queda el programa de ciclo disponible. (Hay vínculo/redirección con lógica de **herramientas gratuitas** en UI — el chat debe conocer ese puente.)

#### 9.2 Elegir solución nutritiva

Tras el programa de ciclo (o sin crear uno nuevo):

- Elegir la SN **creada** **o** una de **referencia** (Steiner, Hoagland, otras cargadas).
- Ver **equilibrio**; pasar a **ppm**.
- De nuevo **mapa ternario** / equilibrio de la SN.
- **Deseo complemento:** mostrar ternario, ppm, **%**, **CE**, etc. de esa solución (como en dinámica fertirriego — hoy el ternario en chat ha estado débil).

#### 9.3 Cálculo de fertilizantes

| Bloque | Qué hace |
|--------|----------|
| Objetivo en ppm | Trae lo calculado de la SN elegida (pestaña anterior de hidro). |
| Análisis de agua (ppm) | Botón **traer** análisis de agua → ppm por elemento. |
| Requerimiento | Objetivo ppm − aporte del agua. |
| Agregar fertilizantes | Armar programa; orden típico manual de Jesús: empezar por **nitrato de calcio** (cubre Ca, deja resto de N) → Mg (nitrato/sulfato; resto N o S) → seguir cubriendo. |
| Catálogo | Agregar fertilizante personalizado, composición, **precios** (calcular costo). |
| **Propuesta automática** | Misma lógica de cierre de elementos: Ca → Mg → P (MAP / MKP / etc. según caso) → K → micros; **ácido** según lo indicado en el análisis de agua (ácido a usar, por m³). Arroja cantidades para llegar al objetivo ppm neto (menos agua). |

#### 9.4 Extracto de pasta (referencia / ajuste)

- Sección de **extracto de pasta** de referencia (ej. fracción ~**20–25%**).
- Botón/lógica que **ajusta** la solución nutritiva según el extracto.
- Si hay análisis de extracto de pasta (maceta / rizosfera / medio): el chat debe **tener acceso a esa lógica** y **sugerir** si ajustar o no la SN (criterio del agrónomo; no automático ciego).

#### 9.5 Cierre hidroponía

Con SN (ciclo o referencia) + ppm + agua + fertilizantes (auto o manual) + posible ajuste por pasta → programa de hidro/solución listo.

**En el complemento:**

- Rama independiente: no mezclar escrituras con fertirriego/granular.
- Crear/editar programa de ciclo (meq/etapa); elegir SN referencia o propia.
- Mostrar gráficas de distribución, ternario, ppm, %, CE.
- Traer agua; requerimiento; propuesta automática o armado manual (orden Ca→…); catálogo/precios.
- Ajuste sugerido por extracto de pasta con confirmación.

**Enganches:**

```
Tarjeta proyecto (mínimo)
    → [opcional saltar todo lo demás]
    → Hidro / solución nutritiva
         → Programa de ciclo (SN por etapa, meq, gráficas, tip vegetativa/productiva/generativa)
         → Elegir SN (propia | Steiner | Hoagland | …) → ppm + ternario + CE
         → Cálculo fertilizantes: objetivo ppm − agua → req.
              → auto (Ca→Mg→P→K→micros + ácido) | manual
         → [opcional] ajuste por extracto de pasta
```

---

### Paso 10 — Análisis de suelo (rama **evidencia / análisis**)

**Dónde en el mapa:** ramificación de **análisis** (no es una rama de programa). Alimenta decisiones en granular, fertirriego, etc. cuando el usuario **trae** o elige un análisis (A14).

#### 10.1 Alta del análisis

- Agregar análisis de suelo.
- **Obligatorio cuidar:** **título/nombre del análisis** + **fecha** (identidad del lab en el proyecto; multi-análisis se elige por esto).
- **Adjuntar PDF** (desde el equipo) → la IA de NutriPlant **extrae** y relaciona: textura, pH, CE, nombre, fecha, valores, etc.
- O carga **manual** de cada campo (pH, CE, % / bases / cationes, meq, CIC, nutrientes…).
- Vía chat (§10.7): tras extraer, pedir/confirmar **título + fecha** si no vinieron claros en el PDF/foto.

#### 10.2 Independencia total vs balance de bases / enmiendas (paso 4)

**Regla dura (no confundir):**

| | Análisis de suelo (este paso) | Balance de bases / enmiendas (paso 4) |
|--|------------------------------|----------------------------------------|
| Rol | Lab / expediente de fertilidad y evidencia | Cálculo dedicado de enmienda/CIC |
| ¿Se sincronizan solos? | **No** | **No** |
| Uso típico | Traer exceso/déficit a granular o requerimientos fertirriego | Dosis de yeso/cal/etc. |

- Llenar el lab de suelo **no** llena enmiendas (y al revés).
- A veces solo se usa el lab para el programa de fertilidad y **nunca** se abre enmiendas.
- Si se usan **ambos**, el agrónomo debe cuidar coherencia de bases a mano; a menudo enmiendas queda en **ceros** y **no** debe interpretarse como “el lab dice cero”.
- Chat: **prohibido** mezclar o copiar en silencio entre estos dos bloques.

#### 10.3 Niveles de nutrientes y método de extracción

- Por nutriente (ej. **P**): método **Bray / Olsen / Mehlich** (u otros según UI).
- **Micros:** DTPA / Mehlich / otro.
- **Boro:** agua caliente / Mehlich / otro.
- El método es **referencia**: cambia el criterio de nivel óptimo / jugo de referencia. El chat debe entender esa lógica.
- Botón para **traer / colocar valores óptimos ideales**.

#### 10.4 Exceso / déficit en kg (fórmula de plataforma)

Con **profundidad**, **densidad aparente** y **superficie considerada** (alcance de raíz), la plataforma calcula **kg del elemento** en exceso o déficit:

- Compara ppm de laboratorio vs referencia/óptimo → diferencia (+ exceso / − déficit); a veces salen **números enormes** (ej. cientos o >1000 kg) según el lab.

#### 10.5 Ajuste agronómico por ciclo (criterio, no regla)

Debajo: **ajuste agronómico por ciclo** — factor (ej. considerar solo el **10%** de lo calculado arriba: 100 kg → 10 kg “considerados” para sumar/restar al requerimiento del programa).

- Sale la **diferencia considerada** (más usable en programa).
- Ejemplo Jesús: exceso absurdo (~500 kg) → 10% aún alto → bajó a **1%** (~5 kg). Eso es **criterio del agrónomo**, no regla fija.
- ChatGPT debe **conocer la lógica**, poder **proponer/ajustar el %**, y dejar claro que es criterio.

#### 10.6 De dónde “traen” granular y fertirriego

**Paréntesis cerrado** (pasos 5.2 y 6.2): el botón **traer de análisis de suelo** en nutrición granular y en requerimientos nutricionales (fertirriego) jala de **este** expediente — en particular la lógica de exceso/déficit / diferencia considerada del análisis **elegido**.

- Un proyecto puede tener **varios** análisis (fechas distintas); se **grafican**; arriba se **elige cuál considerar** para el programa.
- Si no hay análisis, no hay nada que traer.

**En el complemento:**

- Crear/editar análisis (manual); si hay pipeline PDF/OCR en plataforma, usarlo o deep-link (definir en implementación).
- No cruzar con enmiendas.
- Métodos de extracción → óptimos; calcular/mostrar kg y diferencia considerada; ayudar a elegir % de ajuste agronómico.
- Al “traer a granular/fertirriego”, identificar **qué análisis** (fecha/nombre) se está usando.

#### 10.7 Captura desde ChatGPT (foto / PDF) — deseo de producto

**Sí, es viable y deseable** como camino paralelo (o complemento) al adjuntar PDF en la web:

1. Usuario **adjunta foto o PDF** del lab en el chat (o el chat pide: “mándame foto/PDF”).
2. ChatGPT **extrae** borrador estructurado: ppm por elemento, pH, CE, nombre/fecha si vienen, método de extracción si está escrito, etc.
3. **Validación en chat (obligatoria):** muestra lo leído; el usuario corrige (ej. leyó 3 y era 8).
4. Tras confirmar → **escritura** al análisis de suelo del proyecto (mismos campos que la plataforma).

**Notas de diseño:**

- Visión/OCR falla en tablas, fotos borrosas, PDFs raros → por eso el paso de validar/corregir no es opcional.
- Si falta método de extracción u otro dato, el chat **pregunta**; no inventa.
- Convive con el extractor de la web: dos entradas, **mismo expediente** de análisis.
- El lab pasa por el proveedor del chat (privacidad): aviso breve al usuario si hace falta en skill/UX.

---

### Paso 11 — Análisis de solución nutritiva (rama evidencia)

**Misma familia de captura que suelo:** agregar análisis; **título/nombre + fecha**; adjuntar **PDF** en web **o** foto/PDF en ChatGPT → extraer → **validar en chat** → escribir.  
La lógica de **importar PDF / visión** debe ser la misma idea de producto (§10.7), con campos propios de SN.

#### 11.1 Campos / características (distintos al suelo)

- Salinidad, conductividad (CE), pH, **razones / ratios** (las que exponga la UI).
- **Macros:** en **meq** o en **ppm** — la plataforma convierte:
  - Si pones meq → calcula ppm.
  - Si pones ppm → calcula meq.
- **Micros:** en **ppm**.
- **Ideal / óptimo de referencia:** hay parámetros de plataforma; el usuario puede poner **su** referencia si la conoce.
- Contra esa referencia: marca **diferencia** (cuánto trae de más/menos).

#### 11.2 Multi-análisis

- Varios análisis de SN en el mismo proyecto (fechas) → se **grafican**; se elige cuál considerar cuando aplique.

**En el complemento:**

- Extraer de foto/PDF con el mismo cuidado (título, fecha, pH, CE, salinidad, ratios, macros meq/ppm, micros ppm, referencia).
- Validar conversiones meq↔ppm; no inventar referencia si el usuario no la dio (usar la de plataforma solo si está claro / confirmado).
- Mostrar diferencias vs referencia; listar/graficar historial si hay varios.

---

### Paso 12 — Extracto de pasta (rama evidencia)

**Misma captura que suelo / SN:** agregar análisis; **título + fecha**; PDF en web **o** foto/PDF en ChatGPT → extraer → validar → escribir.

#### 12.1 Valores

- Conductividad, pH, ratios/razones, etc. (campos de la UI).
- **Macros:** meq **o** ppm (con conversión como en análisis SN, según plataforma).
- **Micros:** **ppm**.

#### 12.2 Relaciones y rangos

- Con los valores, la plataforma calcula **relaciones** (ej. nitrato vs potasio, Ca/Mg, K/Mg, y las demás que muestre la UI).
- **Niveles ideales / rangos** de referencia (parámetros de plataforma; criterio tipo relaciones óptimas de solución / extracto — p. ej. línea Steiner u otra fuente cargada; confirmar fuente exacta en código al implementar).
- Objetivo agronómico: buscar que el extracto quede **en esos rangos** (óptimo relativo).
- Enganche con hidro (§9.4): este lab puede alimentar el **ajuste de SN** por extracto de pasta.

#### 12.3 Multi-análisis

- Varios extractos en el proyecto (fechas) → se **grafican**.

**En el complemento:** misma lógica de importación PDF/foto; mostrar relaciones y posición vs rangos; no inventar rangos fuera de plataforma; sugerir ajuste de SN solo con confirmación si el usuario está en hidro.

---

### Paso 13 — Análisis de agua (rama evidencia)

**Captura:** agregar análisis; **título + fecha**; PDF en plataforma (botón adjuntar/extraer por análisis) **o** foto/PDF en ChatGPT → extraer → **corroborar/validar en chat** → escribir a los mismos campos.

**Sobre el botón PDF de la web vs ChatGPT:** no hace falta que el chat “pulse” el botón de la UI. Son **dos entradas al mismo expediente**: la plataforma extrae en web; el chat extrae, valida y guarda por tools. Misma lógica de importación (§10.7).

#### 13.1 Volumen de referencia (m³) — crítico

| Uso | Qué volumen |
|-----|-------------|
| **Fertirriego** | Lámina / **m³ del ciclo completo** de fertirriego (8 semanas, 30 semanas, 7–8 meses… lo que sea el ciclo). Sirve para calcular **aporte** del agua al programa. |
| **Hidroponía / SN** | Por **m³ de agua** de solución (marcado así en plataforma). |

**Cuidado fuerte para el chat:** un volumen mal leído o mal interpretado genera **disparates** de aporte. No quedarse con el primer número: contrastar contexto (¿ciclo entero vs por etapa vs por m³?), pedir confirmación, revisar si la foto/PDF se leyó mal.

En fertirriego, además: ese volumen de ciclo se **distribuye en el ciclo** (no tratarlo como un bloque lineal mal aplicado a cada etapa). Respetar la lógica de plataforma.

#### 13.2 Macros, aniones, micros → kg

- **Macros / aniones:** el usuario pone **ppm o meq** → la plataforma calcula la otra unidad y la **cantidad en kg** (elemental y, donde corresponda, **óxido**: K, Ca, Mg; P como **P** elemental o **P₂O₅**, etc.).
- **Micros:** **ppm** → también kg del elemento.
- Al **traer** a programas: respetar **cómo está expresado** en UI (elemental vs óxido vs P₂O₅); no convertir a ciegas.

#### 13.3 Ácido a usar

- Selección: nítrico, sulfúrico, fosfórico, cítrico (según catálogo UI).
- **Meq residuales de bicarbonatos** objetivo (Jesús suele ~**1**; a veces **0.5** — criterio del agrónomo; el chat consulta).
- Con volumen de riego → calcula **cantidad de ácido** para esos m³ y también **por m³**.

#### 13.4 Enganches (paréntesis cerrados)

```
Análisis de agua (elegido)
    → Fertirriego programa (§7.2): aporte por agua / kg (elem./óxido) + lámina;
         volumen = ciclo; distribuir en etapas con lógica plataforma
    → Hidro cálculo fert. (§9.3): ppm cationes/aniones/micros por m³
    → Ácido en propuesta automática hidro / necesidades de acidificación
```

**En el complemento:** importar con validación; confirmar volumen y su significado (ciclo vs m³); mostrar kg/óxidos; ácido + residual HCO₃⁻; al traer a ferti/hidro, etiquetar unidades y análisis fuente; **desconfiar de aportes absurdos** y preguntar.

---

### Paso 14 — Análisis foliar / nutrición foliar (rama evidencia)

**Captura:** agregar análisis; **título + fecha**; PDF/foto (web o ChatGPT) → validar → escribir.  
**Independiente** del análisis de fruta (paso 15).

#### 14.1 Valores y unidades

- **Macros:** en **%**.
- **Micros:** en **ppm**.
- Rangos / valores **óptimos** (precargados en plataforma; el usuario **puede editarlos**).

#### 14.2 DOP — desviación del óptimo porcentual

- Método **DOP**: desviación del óptimo porcentual = lab vs óptimo (editables).
- La plataforma calcula DOP por elemento y muestra **gráficamente** lab vs óptimo.
- También calcula una serie de **relaciones ideales** entre elementos (las de la UI).

**En el complemento:** importar %/ppm; confirmar/editar óptimos; calcular o leer DOP y relaciones; explicar la gráfica; no mezclar con fruta.

---

### Paso 15 — Análisis de fruta (rama evidencia; ≠ foliar)

**Similar en captura, distinto en expediente y métricas.** Independiente del foliar: no compartir ni copiar análisis entre sí.

#### 15.1 Captura y nutrientes

- Agregar análisis; **título + fecha**; PDF/foto → validar → escribir.
- **Macros:** **%**. **Micros:** **ppm**.
- Óptimos editables / precargados.

#### 15.2 Índice comparativo de calidad (ICC)

- Análogo en espíritu al DOP foliar, pero aquí se llama **índice comparativo de calidad** (desviación vs óptimo con esa lógica).
- Parámetros de **calidad** además de nutrientes: materia seca, °Brix, firmeza, acidez; calcio total, calcio soluble, calcio ligado/insoluble — con óptimos y desviación vía ICC.
- Multi-análisis → gráficas.

**En el complemento:** misma importación; manejar ICC + parámetros de calidad; **nunca** tratar fruta como foliar ni al revés.

---

### Paso 16 — Seguimiento con ionómetro (cuenta / free)

**Sí entra al mapa** (H7). No es “gran cosa”: el usuario carga lecturas (ppm) → la plataforma calcula meq según forma del encabezado → **grafica** (nutrientes meq/L; pH/CE aparte).

- Capítulos: `seguimiento-ionometro` · free tool `ionometro_seguimiento`.
- Gratis: 1 tabla local. **PRO:** varias tablas en **cuenta** (`profiles.ionometro_seguimientos`), **no** dentro del proyecto de nutrición.
- Franja referencia invernadero solo solución/pasta; foliar/savia/etc. sin franja. Steiner solo lectura en %.
- Escritura chat: crear/editar tablas y lecturas con validación; no inventar ppm; no confundir con lab foliar del proyecto.

---

### Paso 17 — FieldKYA Farm (bitácora; producto hermano)

**Menos lógica** que armar un programa de nutrición, pero **hay que tener la estructura clara** (H6).  
**Farm ≠ proyecto NutriPlant** (cajón de nutrición). Misma cuenta/suscripción; unidades de producción propias.

Fuente viva app: `/fieldkya-farm/`. Concepto: `docs/FIELDKYA-FARM-CONCEPTO.md`.  
**Manual operativo (estructura):** `manual-tecnico/capitulos/fieldkya-farm-flujo.html`.

**Mapa mental Farm:**

```
Cuenta NutriPlant PRO
    → FieldKYA Farm
         → Unidades de producción (lotes; opcionales)
         → Ciclos
         → Actividades (por rubro) + costos/insumos
         → Cosecha / ventas / abonos
         → Monitoreo (hallazgos)
         → Catálogo «Mis insumos»
```

**Rubros del campo (carpetas de actividades):**

| Rubro | Para qué |
|-------|----------|
| Riego y fertilización | Riego, fertirriego, granular, foliar nutricional… |
| Fumigación / foliares | Fitosanitario |
| Labores culturales | Poda, deshierbe, etc. |
| Monitoreo | Recorridos, umbrales, hallazgos |
| Cosecha | Corte, recolección… |
| Mano de obra | Jornales, cuadrilla… |
| Otras actividades | Visitas, mantenimiento… |

**General:** Inicio · Actividades · Unidades · Inteligencia · Config.  
**Escritura chat:** crear/editar actividades, unidades, insumos, cosechas/ventas según tools Farm; **nunca** tratar un lote Farm como proyecto de nutrición ni al revés. Lectura ya existe en el complemento; escritura sigue las mismas entidades.

---

### Cierre de maduración producto (2026-12-19)

Pasos **1–17** + H1–H10 cerrados + A13–A15.  
Listo de **criterio** para implementar escritura; el código sigue siendo trabajo aparte.

---

## 7. Tools implementadas (MCP 0.8.1)

**Nutrición:** `create_my_project`, `update_my_project_card`, `set_my_project_location`, `upsert_my_project_section`, `upsert_my_lab_analysis`, `delete_my_project`  
**Farm:** `list_my_farm_categories`, `list_my_farm_cycles`, `create_farm_unit`, `create_farm_activity`, `update_farm_activity`, `create_farm_supply`, `create_farm_harvest`, `create_farm_sale`, `soft_delete_farm_activity`  
**Ionómetro:** `list_my_ionometro_tables`, `create_ionometro_table`, `add_ionometro_reading`, `update_ionometro_table_meta`

## 7b. Fuera de alcance (sigue)

- Motor auto de propuesta ferti/hidro en servidor
- OCR/vision server-side (ChatGPT extrae → valida → upsert lab)
- Cambios al Socio / `/mcp-admin`
- Escritura cross-usuario o admin
- Obligar orden de módulos o “completar programa” para validar el proyecto

---

## 8. Bitácora de maduración

| Fecha | Qué quedó |
|-------|-----------|
| 2026-12-19 | Idea base + acuerdos A1–A12. Doc creado. |
| 2026-12-19 | Paso 1: alta tarjeta Nuevo Nutriplant (título, campo/finca, cultivo, variedad, t/ha) = identidad, no alimenta cálculos. Paso 2: polígono opcional → satélite (NDVI/NDMI/NDRE/RGB + relieve) + centro → clima; útil también en cerrado por coords; deseo chat: pegar coords → guardar polígono. |
| 2026-12-19 | Paso 2 ampliado: Jesús prefiere polígono al inicio (clima); botón calcular lectura satelital + periodos + gráficas; **radar gráfico** consultable; chat orienta cuándo NDVI tiene sentido (abierto sí; macro túnel/invernadero/hidro no). Paso 3 clima: VPD vía plataforma (persistir), series/rangos (límite ~7 días futuro), lluvia/riego con Kc FAO + % alcance raíces (explicar/sugerir); no siempre 100% de ha. |
| 2026-12-19 | Paso 4 balance de bases/enmiendas: opcional (orden pestañas); meq K-Ca-Mg (±H,Na,Al) → CIC; distinto del lab suelo general; DA default 1.1; profundidad default 30 cm (confirmar); pH guía cal vs yeso; % superficie como alcance; dosis enmienda. Chat explica defaults y criterio pH. |
| 2026-12-19 | Paso 5 nutrición granular: salto libre; cultivo (catálogo/personalizado/editar extr./t) + **t objetivo obligatoria**; extr. total; ajuste suelo (déficit+, exceso−); **eficiencia sistema consultada**; requerimiento real; programa por apps; mezclas físicas %→100% orden N-P-K+micros o NPK (ej. 16-16-16). |
| 2026-12-19 | Paso 5 afinado apps: chat sugiere % para NPK pedido (triple 16); catálogo + alta fertilizante (composición/precio); dosis kg/ha; complejo solo = 100%; patrones maíz/caña (NPK + reabono N); **no forzar 100%** si base+fertirriego; sí cubrir total si solo granular. **Cierre granular.** |
| 2026-12-19 | Paso 6 requerimientos nutricionales (fertirriego): cultivo/t/extr./ajuste suelo **desglosados en este módulo**; catálogo cultivos usuario compartido (solo ficha); eficiencias fertirriego propias; equilibrio iónico; curvas. |
| 2026-12-19 | **A13:** granular ≠ requerimientos/fertirriego — no ahorrar con “igual que…”; no cruzar escrituras (t, eficiencias, req. real, programas, curvas). Catálogo cultivos sí; cálculos/programas no. Paso 6 reescrito autónomo. |
| 2026-12-19 | **A14 + §4 mapa mental:** proyecto = cabeza; ramas independientes; granular↔fertirriego solo si base+complemento; labs/radar/clima correlacionan hacia cualquiera como evidencia. |
| 2026-12-19 | Paso 7 programa **fertirriego** (no granular): curvas guían aporte/etapa; aporte agua + lámina m³; traer base desde programa granular si hay; faltante; **propuesta automática** (preferida) luego ajuste; catálogo fertilizantes del módulo. |
| 2026-12-19 | Paso 8 **dinámica nutrimental**: gráficas aporte macro/micro en ciclo (~curvas objetivo, no regla; S comodín); ajuste fino de kg; % granular vs fertirriego; ternario desde m³/etapa (meq + ppm micros); **deseo: complemento muestre ternario**; aterrizaje fino del programa aquí. |
| 2026-12-19 | Paréntesis: **tarea manual** detallado (usuario +/o guía chat) — cómo elaborar programa / cada sección / botones / cálculos; se nutre de este dictado; no redactar hasta cerrar recorrido. |
| 2026-12-19 | Norte §0: reconectar telaraña de lógica/criterio de diseño de NutriPlant para que la IA opere con ese contexto, no solo Jesús. |
| 2026-12-19 | Paso 9 **hidro/SN**: rama directa post-tarjeta; programa de ciclo (meq/etapa + gráficas; tip veg/prod/gen no rígido); SN propia o Steiner/Hoagland; ternario/ppm/CE; fert. = objetivo−agua; auto Ca→Mg→P→K→micros+ácido; ajuste extracto pasta ~20–25%. **Cierre hidro.** |
| 2026-12-19 | Paso 10 **análisis suelo**: PDF/IA o manual; **≠ enmiendas**; métodos P/micros/B; óptimos; kg exceso/déficit (DA, prof., % superficie); **ajuste agronómico % (criterio)**; multi-análisis por fecha + elegir cuál; origen del “traer” en granular y req. fertirriego. |
| 2026-12-19 | §10.7: captura **foto/PDF en ChatGPT** → extrae → **valida/corrige en chat** → escribe al análisis del proyecto; paralelo al PDF web; no inventar método faltante. |
| 2026-12-19 | Paso 10: reforzar **título + fecha** del análisis. Paso 11 **análisis solución nutritiva**: misma importación PDF/foto; salinidad/CE/pH/razones; macros meq↔ppm; micros ppm; referencia + diferencia; multi-análisis. |
| 2026-12-19 | Paso 12 **extracto de pasta**: misma captura; macros meq/ppm, micros ppm; relaciones (NO₃/K, Ca/Mg, K/Mg…); rangos ideales (fuente a confirmar); multi-gráfica; enganche ajuste SN hidro. |
| 2026-12-19 | Paso 13 **análisis agua**: captura PDF/chat (sin “pulsar” botón UI); **volumen** ferti=ciclo / hidro=por m³; macros/aniones meq|ppm→kg (+óxidos/P₂O₅); micros ppm→kg; ácidos + HCO₃ residual (~1 o 0.5); enganches §7 y §9; cuidado disparates y distribución en ciclo. |
| 2026-12-19 | Paso 14 **foliar**: % macros / ppm micros; óptimos editables; **DOP** + relaciones + gráfica. Paso 15 **fruta**: independiente; ICC (análogo DOP); calidad (MS, Brix, firmeza, acidez, Ca total/soluble/ligado). **Cierre funciones dictadas hoy.** |
| 2026-12-19 | Nombre/encaje manual: preferir **Guía operativa de NutriPlant PRO** dentro del Manual técnico (Pilar 1; profundiza `flujo-nutriplant-pro`); una verdad usuario+IA; no confundir con Plan PRO. |
| 2026-12-19 | Ajuste: el flujo **ya está** y se ve bien → no otro manual; **revisión fina + detalle actualizado** (traer labs, base granular en fertirriego, etc.) sobre `flujo-nutriplant-pro` / Pilar 1. |
| 2026-12-19 | **Hecho:** `flujo-nutriplant-pro.html` ampliado (mapa, radar/clima, correlaciones ferti/granular/hidro, labs); Knowledge v2026.12.19; catálogo + changelog + índice. |
| 2026-12-19 | Flujo §12: **Complemento ChatGPT** — `@NutriPlant PRO`, modos, ejemplos, límites; nota para IA; Knowledge + catálogo. |
| 2026-12-19 | Maduración: §0b huecos H1–H10 (oleada 1, confirmaciones, borrar, mínimo tarjeta, polígono, Farm, pestañas, catálogo fert., copiar entre módulos, t tarjeta vs objetivo). |
| 2026-12-19 | **H1 cerrado:** metáfora locker/cajón/carpetas; siempre tarjeta primero; polígono según contexto; labs opcionales; programas = los que pida el usuario (no matar ramas). Preguntas H2–H10 reescritas en lenguaje simple. |
| 2026-12-19 | **H2 cerrado:** guardar como la web (unidad cerrada), no por tecla, no “¿guardo?” en cada dato; confirmación solo en peligroso (H3). |
| 2026-12-19 | **H2/H3 afinados:** save al cerrar carpeta/unidad + aviso “quedó guardado”; borrar sí con **frase textual** (no “sí” suelto); ediciones fuertes igual. |
| 2026-12-19 | **H4 cerrado:** tarjeta completa al crear (paso 1); no solo título y regresar después. |
| 2026-12-19 | **H4 afinado:** campos no obligatorios si no recuerda (ej. lote); se completa después. **H5:** punto=clima; polígono=radar; v1 deep link web + pegar coords; mapa clicable en ChatGPT = investigar, no bloquear. |
| 2026-12-19 | **Regla clima CORREGIDA:** hay que **crear el polígono**; plataforma calcula centro → clima. No “punto suelto” como atajo. Manual/flujo/Knowledge corregidos. Título fallback ChatGPT + fecha si falta. |
| 2026-12-19 | Distinción: **Clima PRO** = polígono→centro; **VPD free** = punto OK (referencia). Free tools ya en HERRAMIENTAS-GRATUITAS + catalog; chat debe documentar/usarlas. |
| 2026-12-19 | **H6–H10 cerrados:** Farm bitácora (paso 17 + capítulo `fieldkya-farm-flujo`); ionómetro (paso 16); catálogo fert. granular ≠ ferti/hidro; “copiar” entre módulos = no existe (solo traer base); t tarjeta ≠ t objetivo. **A15** etapas: cultivo + web + preguntar usuario. Manual 32 caps + Knowledge v2026.12.19b. |
| 2026-12-19 | **Código escritura MCP 0.8.0:** write + farm-write + ionometro; scopes read+write; skill; políticas §3; submission; tests. Pendiente: deploy + Actualizar conector + re-review listing. |
| 2026-12-19 | **Peinado pre-deploy:** Farm text `''` no null (NOT NULL); `cycle_id` ownership; ionómetro table_id estricto; SERVICE_ROLE obligatorio en writes; claim `sc` + `tokenHasWrite` (legacy sin sc sigue OK); tests 62 OK. |
| 2026-12-19 | **MCP 0.8.1 protecciones indispensables:** gate **suscriptor vigente** (misma regla Chat IA: `active` o `cancelled` con periodo pagado y no `cancelled_by_admin`) en toda tool de cuenta; tope **256 KB** JSON; `expected_updated_at` concurrencia optimista; `idempotency_key` en creates (proyecto/Farm/ionómetro/lab); tests 66 OK. |
| 2026-12-19 | **Socio Admin (sin mezclar productos):** skill `nutriplant-socio-admin` + bloque «MIS PROGRAMAS» con el dictado de criterio (árbol, polígono, no copiar módulos, t tarjeta≠objetivo, etapas, labs, Farm≠nutrición). Complementa my_program_*; no toca admin/Plan PRO. Falta re-empaquetar ZIP / Actualizar complemento Socio en ChatGPT. |

---

## 9. Pendientes de conversación

- [x] Dictado pasos 1–15 (sesión 2026-12-19 — ramas principales + labs)
- [x] Farm + ionómetro en mapa escritura / manual (pasos 16–17; H6–H7)
- [x] Catálogos fert. + no “copiar” granular↔ferti (H8–H9) + etapas (A15)
- [ ] Al implementar: confirmar fuente exacta de rangos extracto pasta (Steiner u otra)
- [ ] Complemento: mostrar mapa ternario + gráficas SN/ciclo / DOP / ICC (hoy débil o ausente)
- [ ] Regla doc: lab suelo ≠ enmiendas; foliar ≠ fruta (reforzar en skill)
- [ ] Escritura: tool(s) guardar labs tras validar extracción vision/PDF (§10.7+)
- [ ] Skill: cuidado volumen agua (ciclo vs m³) — no disparates de aporte
- [ ] Mapa módulo → qué alimenta / qué consume (sintetizar desde pasos)
- [x] Reglas de confirmación al guardar / editar / borrar (+ gate vigente + tamaño + concurrency + idempotency · 0.8.1)
- [ ] Detalle tool: coords → polígono; VPD/clima persistido desde chat
- [x] Farm escritura: tools en MCP 0.8.0/0.8.1
- [x] Skill + tools de escritura bajados (0.8.0); protecciones 0.8.1
- [ ] Tarea manual usuario/guía (ver §9 tarea aparte)

### Tarea aparte (paréntesis) — Actualizar / profundizar Pilar 1 (`flujo-nutriplant-pro`)

**Estado:** acordado el encaje · **no reescribir aún** el capítulo web.  
**Origen:** dictado pasos 1–15 de este doc.

**Diagnóstico (Jesús + acuerdo):** el capítulo actual de flujo **ya existe**, se ve bien y es visual/chido, pero **no está tan detallado ni al día** con la lógica plena de la plataforma (cosas que quizá no estaban cuando se escribió).

#### Qué hacer (no inventar otro manual paralelo)

1. **Conservar** `flujo-nutriplant-pro` como puerta del Pilar 1 (y el tono visual).  
2. **Revisión fina + ampliación** con el dictado de hoy: mapa en árbol, saltos, correlaciones, cuidados.  
3. Donde un solo HTML se vuelva enorme: **subcapítulos** del mismo pilar (o anclas/secciones) — misma familia “flujo / uso del proyecto”, no otro producto.  
4. Una verdad para usuario + IA (`manual_tecnico_catalog` + Knowledge).

#### Huecos explícitos a meter / actualizar (ejemplos del dictado)

- Traer / jalar **análisis de suelo** y **agua** (y pasta, etc.) hacia granular / req. fertirriego / hidro.  
- Fertirriego: **fertilización de base** desde programa **granular**.  
- Lab suelo **≠** enmiendas; foliar **≠** fruta.  
- Volumen de agua: **ciclo** vs **m³** hidro; no disparates.  
- Curvas → programa → **dinámica nutrimental** / ternario.  
- Hidro: programa de ciclo, propuesta auto, ajuste por extracto de pasta.  
- Captura PDF/foto (web y chat) + título/fecha.  
- Checklist flexible / proyecto cascarón (no embudo).

**Fuente de verdad para la revisión:** este doc (`CHATGPT-PLUGIN-PUBLICO-ESCRITURA-TRABAJO.md`) + UI/código si hay divergencia.

- [x] Encaje: **actualizar Pilar 1 / flujo**, no crear manual suelto con otro nombre de producto
- [x] Revisión + ampliación de `flujo-nutriplant-pro.html` (ES/EN) vs pasos 1–15 — 2026-12-19
- [x] Sync Knowledge §4.0 + `manual_tecnico_catalog` + changelog + índice
- [ ] Tras deploy: smoke `lookup_chapter` flujo; resubir Knowledge Socio si aplica
- [ ] Si el capítulo crece más: partir subcapítulos del mismo pilar (opcional)
