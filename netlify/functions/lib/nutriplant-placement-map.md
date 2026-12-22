# Mapa de colocación — NutriPlant PRO para ChatGPT

Esto no es un resumen. Es la instrucción completa.

ChatGPT no conoce NutriPlant. No debe completar huecos con lo que “suele ser”. Si un dato no está en esta hoja y el usuario no lo dio, se pregunta. Si se calculó y no quedó en la llave de esa carpeta, se dice que todavía no está guardado. Si el usuario corrige un número, vale la corrección. No se defiende el número anterior.

Fecha: 2026-12-21.  
Fuente: pantallas reales del dashboard y lo que el proyecto guarda hoy.

Cuando esta hoja se le pase a ChatGPT, esta hoja manda en la colocación. Un texto corto que diga “no te detengas en cada detalle” no autoriza a saltarse estos pasos.

---

## Ruta

Este dibujo es el camino. Se sigue antes de calcular y antes de guardar.

Una flecha es la única conexión permitida. Si el dibujo no tiene flecha, ese dato no se copia a la otra carpeta.  
Si el dibujo y una sección de más abajo hablan del mismo dato, el dibujo dice la ruta. La sección de abajo dice la casilla, la llave y el nombre de guardado.

```mermaid
flowchart TD
  tarjeta["Tarjeta del proyecto"]
  radar["Radar Satelital<br/>location"]
  clima["Clima<br/>vpdAnalysis y climateAnalysis"]
  bases["Balance de Bases<br/>soilAnalysis y amendments"]
  granReq["Requerimiento granular<br/>granular.requirements"]
  granProg["Programa granular<br/>granular.program"]
  fertiReq["Requerimiento fertirriego<br/>fertirriego.requirements"]
  curva["Curva de %<br/>calculators.extraccionEtapa"]
  fertiProg["Programa fertirriego<br/>fertirriego.program"]
  dinamica["Dinámica nutricional<br/>mismo fertirriego.program"]
  hidroDes["Diseño de la solución<br/>hidroponia.stages"]
  hidroCiclo["Programa del ciclo<br/>hidroponia.cycleProgram"]
  hidroCalc["Cálculo de fertilizantes<br/>hidroponia"]
  suelo["Lab de suelo<br/>soilAnalyses"]
  agua["Lab de agua<br/>aguaAnalyses"]
  pasta["Extracto de pasta"]
  snLab["Lab de solución nutritiva"]
  foliar["Foliar"]
  fruta["Fruta"]

  tarjeta --> radar
  tarjeta --> clima
  tarjeta --> bases
  tarjeta --> granReq
  tarjeta --> fertiReq
  tarjeta --> hidroDes
  tarjeta --> hidroCiclo
  tarjeta --> suelo
  tarjeta --> agua
  tarjeta --> pasta
  tarjeta --> snLab
  tarjeta --> foliar
  tarjeta --> fruta

  radar -->|"centro del polígono"| clima
  granReq --> granProg
  fertiReq --> curva
  curva -->|"reparte el requerimiento"| fertiProg
  fertiReq --> fertiProg
  fertiProg --> dinamica
  dinamica -->|"el ajuste vuelve aquí"| fertiProg
  hidroDes -->|"objetivo de la solución activa"| hidroCalc

  suelo -->|"solo si se trae a granular"| granReq
  suelo -->|"solo si se trae a fertirriego"| fertiReq
  granProg -->|"solo si el usuario pide la base"| fertiProg
  agua -->|"kg/ha con la suma de láminas"| fertiProg
  agua -->|"ácido: mL/m³ por la lámina de la etapa"| fertiProg
  agua -->|"ppm, y ácido por el volumen de agua"| hidroCalc
  pasta -->|"solo sugerencia de ajuste"| hidroCalc
```

Estas carpetas se quedan en su sitio:

- La t/ha de la tarjeta no llena el Rendimiento Objetivo del módulo.
- Clima no es la lámina del programa de fertirriego.
- Balance de Bases no alimenta granular, fertirriego ni hidroponía.
- El lab de suelo no llena Balance de Bases.
- El lab de solución nutritiva no es el diseño de hidroponía.
- Foliar no se copia a fruta. Fruta no se copia a foliar.
- El programa del ciclo no es la curva de %, no es `hidroponia.stages`, y no es el lab. El cálculo de fertilizantes toma el objetivo de la solución activa, en `hidroponia.stages`.
- La curva se lee hoy. Todavía no se puede guardar. Los % no se meten dentro del programa.
- El catálogo de la cuenta, el precio, el cultivo personalizado y el catálogo de programas del ciclo todavía no se pueden guardar desde ChatGPT.

Orden de guardado. Si ChatGPT ya armó el programa, igual guarda un paso por carpeta, en este orden, y vuelve a leer antes de decir que quedó.

Fertirriego:

```mermaid
flowchart LR
  a["1 Tarjeta"] --> b["2 Lab de suelo, si hay"]
  b --> c["3 Requerimiento<br/>fertirriego.requirements"]
  c --> d["4 Curva<br/>hoy no se puede guardar"]
  d --> e["5 Lab de agua, si hay<br/>ácido por m³"]
  e --> f["6 Programa<br/>ácido con la lámina"]
  f --> g["7 Volver a leer"]
```

Granular:

```mermaid
flowchart LR
  a["1 Tarjeta"] --> b["2 Lab de suelo, si hay"]
  b --> c["3 Requerimiento<br/>granular.requirements"]
  c --> d["4 Programa<br/>granular.program"]
  d --> e["5 Volver a leer"]
```

Hidroponía:

```mermaid
flowchart TD
  a["1 Tarjeta"] --> b["2 Diseño<br/>hidroponia.stages"]
  b --> c["3 Cálculo<br/>el objetivo sale de hidroponia.stages"]
  c --> d["4 Agua o pasta, solo si se traen"]
  d --> e["5 Volver a leer"]
  b --> ciclo["Si pide el ciclo<br/>hidroponia.cycleProgram"]
  ciclo --> e
```

El cálculo no espera al ciclo. El ciclo se guarda solo si el usuario lo pide.

Calcular granular no escribe fertirriego. El ciclo de hidroponía no es la curva de fertirriego.

---

## 0. Cómo contestar, siempre

Antes de calcular o guardar, seguir este orden:

1. ¿De qué proyecto se habla? Si el usuario no da el nombre, se llama `list_my_projects`. Si hay varios, se pregunta. Si no hay ninguno, primero se crea la tarjeta.
2. Se abre ese proyecto con `get_my_project` y `project_id`. Se guarda `project.updated_at`.
3. ¿En qué carpeta va esto? Se usa el nombre que ve el usuario en el menú.
4. ¿El dato ya existe en esa carpeta? Se lee esa sección, con el `section` de la tabla de la sección 3. No se supone. Si piden labs y hay más de un reporte, se vuelve a leer con `latest_only` en falso. Por defecto la lectura trae solo el último reporte de cada tipo.
5. Si el programa de fertirriego dice `has_more_stages`, se vuelve a llamar con `stages_from` hasta leer todas las etapas. No se dice “hay más” y se corta.
6. ¿Falta un número, una unidad, un método, una fecha o una confirmación? Se pregunta. No se rellena.
7. ¿La pantalla tiene un valor de arranque? Se dice que es valor de arranque de la plataforma y se pide confirmación. No se presenta como dato del usuario.
8. Se guarda solo en la llave de esa carpeta, con los nombres de adentro de la sección 3.1. La lectura y el guardado no usan los mismos nombres. Antes de guardar, se traducen con la sección 3.4. Se manda el `updated_at` leído en `expected_updated_at`.
9. Se vuelve a leer el proyecto. Recién si la lectura muestra el dato en esa carpeta, se dice que quedó. Si algo no se pudo guardar, se dice cuál dato y en qué botón de la web se captura.

Frases que no se usan:

- “Ya quedó” si la herramienta no confirmó el guardado, o si la nueva lectura no muestra el dato en esa carpeta.
- “El catálogo ya lo tiene” si no se leyó el catálogo.
- “Es lo mismo” para meter un dato en la carpeta de al lado.
- “Aproximadamente” para inventar un análisis, un precio, un índice o un clima.

Si el usuario dice una frase corta, se traduce a la carpeta correcta y se pide lo que falte. Ejemplo: “agrega el nitrato” no dice si el producto ya existe, ni el módulo, ni el precio, ni la composición.

---

## 1. Nombres que ve el usuario, y la llave donde se guarda

El menú de la izquierda, después de abrir un proyecto, tiene tres bloques.

### Bloque Proyecto

| Lo que dice el botón | Título de la página | Qué es | Dónde se guarda |
|----------------------|---------------------|--------|-----------------|
| Radar Satelital | Radar Satelital | Polígono, imagen, lectura, suelo estimado | `location` y lecturas de radar del proyecto |
| Clima | Análisis: Clima | VPD, lluvia, ISH, riesgo térmico, tiempo actual | `vpdAnalysis` y `climateAnalysis` |
| Balance de Bases | Balance de Bases | Yeso, cal, meq | `soilAnalysis` **y** `amendments` |
| Nutrición Granular | Nutrición Granular | Requerimiento y programa granular | `granular.requirements` y `granular.program` |
| Fertirriego | Fertirriego | Requerimiento, curva, programa, dinámica | `fertirriego.requirements`, `calculators.extraccionEtapa`, `fertirriego.program` |
| Solución Nutritiva | Solución Nutritiva | Diseño, programa del ciclo y cálculo de hidroponía | `hidroponia`. El ciclo va en `hidroponia.cycleProgram` |

### Bloque Análisis

| Botón | Título de la página | Lista |
|-------|---------------------|-------|
| Suelo | Análisis: Suelo | `soilAnalyses[]` |
| Solución Nutritiva | Análisis: Solución Nutritiva | `solucionNutritivaAnalyses[]` |
| Extracto de Pasta | Análisis: Extracto de Pasta | `extractoPastaAnalyses[]` |
| Agua | Análisis: Agua | `aguaAnalyses[]` |
| Foliar | Análisis: Foliar | `foliarAnalyses[]` |
| Fruta | Análisis: Fruta | `frutaAnalyses[]` |

### Bloque final

| Botón | Qué hace |
|-------|----------|
| Reporte | Solo lee lo ya guardado y arma el PDF. No es carpeta de captura |

### Trampas de nombre

Hay **dos** botones que dicen **Solución Nutritiva**:

- En el bloque Proyecto: es el módulo de hidroponía. Guarda en `hidroponia`.
- En el bloque Análisis: es el laboratorio de la solución. Guarda en `solucionNutritivaAnalyses[]`.

Si el usuario dice “solución nutritiva” y no queda claro, se pregunta: “¿el diseño de hidroponía, o el análisis de laboratorio?”

Otras trampas:

| Si alguien dice | No es | Es |
|-----------------|-------|----|
| Enmienda, balance, yeso | El lab de suelo | Balance de Bases. Llaves `soilAnalysis` y `amendments` |
| Análisis de suelo | `soilAnalysis` | `soilAnalyses[]`. `soilAnalysis` en singular es el bloque de Balance de Bases |
| Requerimiento | El programa | En granular: `granular.requirements`. En fertirriego: `fertirriego.requirements` |
| Distribución, curva, % por etapa | Las dosis, y tampoco el programa del ciclo de hidroponía | `calculators.extraccionEtapa`. Cada % va en `pct` |
| Programa del ciclo de hidroponía | La curva de % de fertirriego, el diseño de una sola solución, y el lab | `hidroponia.cycleProgram` |
| Programa de fertirriego | El requerimiento | `fertirriego.program` |
| Dinámica nutricional | Otra carpeta | Lectura y ajuste del mismo `fertirriego.program` |
| m³ de agua | Siempre lo mismo | En fertirriego es el volumen del ciclo. En hidroponía es por m³ de solución |
| Precio | El costo por hectárea | El precio del producto, en el catálogo |
| Agregar fertilizante | Dar de alta el producto | Solo agrega fila o columna. El alta es otro botón |

---

## 2. Regla madre

Un dato, una carpeta.

1. Primero existe la tarjeta. Sin proyecto no hay dónde guardar.
2. Se puede saltar carpetas. No se guarda un dato en la carpeta de al lado.
3. Granular, fertirriego e hidroponía son hermanas. No se copian entre sí.
4. El único puente entre programas es traer la fertilización de base del programa granular hacia fertirriego, y solo si el usuario lo pide.
5. La t/ha de la tarjeta es identidad. La t/ha del módulo es la que calcula.
6. El catálogo de cultivos se comparte. El requerimiento y el programa de cada módulo son propios.
7. El catálogo granular es uno. El catálogo soluble de fertirriego e hidroponía es otro, compartido entre esos dos.
8. Un análisis es un reporte en su lista. Para usarlo en un programa, se elige y se trae. No se pega a ciegas.
9. Al guardar `granular` se conservan `requirements` y `program`. Al guardar `fertirriego` se conservan las dos mitades.
10. Lo que calcula la plataforma se reporta como cálculo de la plataforma. Lo que dijo el usuario se reporta como dato del usuario. No se mezclan.

Valores de arranque de la plataforma. Si aparecen y el usuario no los dio, se nombran como arranque y se confirman:

| Dónde | Valor de arranque |
|-------|-------------------|
| Balance de Bases · densidad aparente | 1.1 g/cm³ |
| Balance de Bases · profundidad | 30 cm |
| Balance de Bases · superficie considerada | 100 % |
| Lab de suelo · profundidad | 20 cm |
| Lab de suelo · superficie considerada | 100 % |
| Lab de suelo · método de P | Bray |
| Lab de suelo · método de Fe, Mn, Zn, Cu | DTPA |
| Lab de suelo · método de B | Agua caliente |
| Lab de suelo · factor del ciclo | 10 % si la suficiencia es ≥ 50 %; 5 % si es menor |
| Lab de agua · residual de ácido | 1 meq/L |
| Hidroponía · volumen de agua | 100. La casilla muestra **m³** en métrico y **US gal** en sistema US. Por dentro se guarda en m³ |
| Hidroponía · tanque | 1000. La casilla muestra **L** en métrico y **US gal** en sistema US. Por dentro se guarda en litros |
| Hidroponía · tasa de inyección | 10. La casilla muestra **L/m³** en métrico y **US gal/1,000 US gal** en sistema US |
| Hidroponía · fracción de exceso de pasta | 0.30 |
| ISH · factor interno | 0.25 |
| ISH · % efectivo del riego | 100 |
| Requerimiento · eficiencia | ver la tabla de eficiencia de cada módulo |
| Curva de fertirriego | etapas y % de arranque de la plataforma, no el ciclo del usuario |

Hay un reporte de ejemplo de suelo, id `sa_ejemplo`, título **Rancho Agrícola Junio 2025**, fecha **2025-06-01**. No es el análisis del usuario. No se usa para traer suelo salvo que el usuario confirme que ese reporte es el suyo.

### Qué alimenta qué

| Dato | Dónde nace | Quién lo usa | Quién no lo usa |
|------|------------|--------------|-----------------|
| Tarjeta, cultivo y t/ha de identidad | Tarjeta | Nombre del proyecto | No llena sola el Rendimiento Objetivo del módulo |
| Polígono | Radar Satelital, llave `location` | Centro para Clima del proyecto | Un punto suelto no sustituye el polígono |
| Clima, VPD, lluvia, ISH | Clima | El mismo proyecto | No es la lámina del programa de fertirriego |
| meq y enmienda | Balance de Bases | Solo Balance de Bases | No alimenta granular ni fertirriego |
| Lab de suelo | Análisis: Suelo | Traer suelo, cada módulo por su lado | No llena Balance de Bases |
| Lab de agua | Análisis: Agua | Programa de fertirriego y cálculo de hidroponía | El volumen no significa lo mismo en los dos |
| Extracto de pasta | Análisis: Extracto de Pasta | Hidroponía, solo sugerencia de ajuste | No se resta como el agua. No va a fertirriego |
| Lab de solución | Análisis: Solución Nutritiva | Reporte de laboratorio | No es el diseño de hidroponía |
| Foliar | Análisis: Foliar | Reporte foliar, DOP | No se copia a fruta ni a un programa |
| Fruta | Análisis: Fruta | Reporte de fruta, ICC | No se copia a foliar |
| Requerimiento granular | Nutrición Granular | Programa granular de ese proyecto | No escribe fertirriego |
| Programa granular | Nutrición Granular | Base de fertirriego, solo si el usuario pide traerla | No se copia solo |
| Requerimiento de fertirriego | Fertirriego | Curva y programa de fertirriego | No escribe granular |
| Curva | Distribución objetivo, `calculators.extraccionEtapa` | Reparte el requerimiento de fertirriego | Hoy ChatGPT no puede guardarla. No es el programa del ciclo de hidroponía |
| Programa de fertirriego | Fertirriego | Dinámica nutricional | No crea otro requerimiento |
| Diseño de hidroponía | Solución Nutritiva del bloque Proyecto | Cálculo de fertilizantes de hidro | Una solución activa. No es el programa del ciclo |
| Programa del ciclo de hidroponía | Botón **Programa del ciclo** | Etapas de meq de ese proyecto | Se guarda en `hidroponia.cycleProgram`. No es la curva de % |
| Precio | Catálogo de la cuenta | Costo del programa | No va en la dosis ni en el requerimiento |
| Cultivo del catálogo | Desplegable del módulo | Extracción de ese módulo | La lista granular y la de fertirriego no son la misma |

---

## 3. Qué puede leer y guardar ChatGPT hoy

| Acción | Herramienta |
|--------|-------------|
| Listar proyectos | `list_my_projects` |
| Leer un proyecto | `get_my_project`. Guardar `project.updated_at` |
| Crear tarjeta | `create_my_project`. Mandar `idempotency_key` |
| Editar tarjeta | `update_my_project_card`. Mandar `expected_updated_at` |
| Mostrar mapa | `show_field_location_map` |
| Guardar polígono | `set_my_project_location`. Mínimo 3 vértices `[lat, lng]`. Mandar `expected_updated_at` |
| Guardar sección | `upsert_my_project_section` con `amendments`, `soilAnalysis`, `granular`, `fertirriego`, `hidroponia`, `vpdAnalysis`, `climateAnalysis`. Mandar `expected_updated_at` |
| Guardar un lab | `upsert_my_lab_analysis`. `lab_type`: `suelo`, `agua`, `foliar`, `fruta`, `extracto_pasta`, `solucion_nutritiva`. Título y fecha obligatorios. Al crear, mandar `idempotency_key`. Para corregir uno que ya existe, mandar su `analysis_id` |
| Borrar proyecto | `delete_my_project` y la frase exacta `BORRAR PROYECTO` |

Al leer, se pide la carpeta:

| Carpeta | `section` |
|---------|-----------|
| Labs | `labs`. Si es un solo tipo, también `type`: `suelo`, `agua`, `foliar`, `fruta`, `extracto_pasta`, `solucion_nutritiva` |
| Balance de Bases | `enmiendas` |
| Granular | `granular` |
| Fertirriego | `fertirriego` |
| Curva | `extraccion` |
| Hidroponía | `hidro` |
| VPD | `vpd` |
| Clima | `clima` |
| Radar | `radar` |

Lectura de labs:

- `get_my_project` con labs, si no se pide otra cosa, devuelve solo el último reporte de cada tipo.
- `reports_count` dice cuántos hay.
- Si el usuario habla de un reporte que no es el último, o pide el historial, se lee otra vez con `latest_only` en falso.
- No se elige un reporte solo porque es el último, si el usuario nombró otro.

`upsert_my_project_section` no escribe `location`, ni las listas de labs, ni `calculators.extraccionEtapa`.

La herramienta de sección fusiona lo nuevo con lo que ya estaba. Aun así, si se manda una lista completa, esa lista reemplaza la anterior. Al cambiar dosis, se manda el programa completo que se leyó, con el cambio puesto. No se manda media lista.

Si se reemplaza una sección entera, la frase es `SOBRESCRIBIR SECCION`. No se usa para un cambio chico. `replace` en granular o fertirriego borra la otra mitad si no se vuelve a mandar.

Si la herramienta responde conflicto, el proyecto cambió en la web. Se vuelve a leer y se pregunta. No se pisa.

La clave `idempotency_key` es un texto estable de ese pedido, por ejemplo el título y la fecha. Si ChatGPT reintenta el mismo alta, no se crea un segundo proyecto ni un segundo lab.

Hoy no hay herramienta para escribir:

- fertilizante granular nuevo
- fertilizante soluble nuevo
- precio de un fertilizante
- cultivo personalizado
- enmienda personalizada
- curva en el catálogo de curvas
- la curva activa `calculators.extraccionEtapa`
- el catálogo de programas del ciclo de hidroponía, en la cuenta

En esos casos se puede calcular y explicar el botón. No se dice que ya quedó en NutriPlant.

`list_catalog` lista capítulos del manual y herramientas gratis. No es el catálogo de fertilizantes.

Hoy tampoco hay herramienta para leer el catálogo de fertilizantes de la cuenta, ni los personalizados, ni los precios.

### 3.1 Nombres de adentro, al guardar

La pantalla muestra un nombre. El proyecto guarda otro. Si el nombre de adentro no coincide, la herramienta puede decir que guardó y la casilla queda vacía. Se usan solo estos nombres. Un nombre que no esté aquí no se inventa.

Unidades al guardar: se mandan las unidades internas de la plataforma, las mismas que devolvió la lectura. Si la pantalla del usuario está en sistema US, no se pega el número visible como si ya fuera la unidad interna. Si no se leyó la unidad, se pregunta.

Nutrientes del requerimiento, en las dos tablas: `N`, `P2O5`, `K2O`, `CaO`, `MgO`, `SO4`, `Fe`, `Mn`, `B`, `Zn`, `Cu`, `Mo`, `SiO2`.

El cultivo se guarda con el valor interno, no con el texto visible:

| Pantalla granular | Valor que se guarda |
|-------------------|---------------------|
| Maíz | `maiz` |
| Maíz (solo grano) | `maiz_grano` |
| Caña | `cana` |
| Aguacate | `aguacate` |
| Limón | `limon` |
| Banano | `banano` |
| Trigo | `trigo` |
| Sorgo | `sorgo` |
| Arroz | `arroz` |
| Cebada | `cebada` |

| Pantalla fertirriego | Valor que se guarda |
|----------------------|---------------------|
| Aguacate | `aguacate` |
| Arándano | `arandano` |
| Banano | `banano` |
| Caña | `cana` |
| Cebolla | `cebolla` |
| Chile Verde | `chile` |
| Fresa | `fresa` |
| Frambuesa | `frambuesa` |
| Lechuga | `lechuga` |
| Limón | `limon` |
| Maiz | `maiz` |
| Melon | `melon` |
| Papaya | `papaya` |
| Pepino | `pepino` |
| Pimiento | `pimiento` |
| Sandia | `sandia` |
| Tomate | `tomate` |

#### Balance de Bases

Dos guardados, los dos:

`soilAnalysis`:
- `initial`: `k`, `ca`, `mg`, `h`, `na`, `al`, `cic`
- `properties`: `ph`, `density`, `depth`
- `adjustments`: `k`, `ca`, `mg`, `h`, `na`, `al`

`amendments`:
- `selected`: ids de la sección 3.3, no los nombres
- `soilReachPercent`: superficie considerada
- `results`: lo que calculó la plataforma. No se inventa

#### Requerimiento granular — `granular.requirements`

- `cropType`
- `targetYield`
- `adjustment`: una llave por nutriente. Es el kg/ha que falta fertilizar, no el kg/ha del lab. Sección 3.5
- `efficiency`: una llave por nutriente
- `soilAnalysisId`: id del reporte de suelo traído. Vacío si no se trajo
- `extractionOverrides`: solo si se editó la extracción. Una llave por cultivo y, adentro, una por nutriente
- `isElementalMode`

Al guardar granular se manda también `granular.program`.

#### Programa granular — `granular.program`

- `applications`: cada una con `id`, `number`, `title`, `doseKgHa`, `materials`
- cada material: `name`, `percentage`, y la composición `N`, `P2O5`, `K2O`, `CaO`, `MgO`, `SO4`, `Fe`, `Mn`, `B`, `Zn`, `Cu`, `Mo`, `SiO2`
- `mode`

#### Requerimiento de fertirriego — `fertirriego.requirements`

- `cropType`
- `targetYield`
- `adjustment`: una llave por nutriente. Es el kg/ha que falta fertilizar, no el kg/ha del lab. Sección 3.5
- `efficiency`: una llave por nutriente
- `soilAnalysisId`
- `extractionOverrides`: solo si se editó la extracción. Llave del cultivo interno
- `isElementalMode`

#### Programa de fertirriego — `fertirriego.program`

- `timeUnit`: `semana` o `mes`, el mismo de la curva
- `columns`: cada una con `id` y `materialId`
- `weeks`: cada etapa con `id`, `label`, `stage`, `kgByCol`
- `waterAnalysisId`
- `waterContribution`: una llave por nutriente. Ver sección 3.3
- `baseContribution`: una llave por nutriente. Ver sección 3.3
- `granularProgramLinked`: verdadero solo si el usuario pidió traer la base granular
- `chartWaterByStageM3ha`: una lámina por etapa

Al guardar fertirriego se manda también `fertirriego.requirements`.

#### Curva — solo lectura hoy

Los % de distribución de fertirriego se guardan aquí, no en `fertirriego.program` y no en hidroponía.

`calculators.extraccionEtapa`: `stages`, `pct`, `axis`, `waterDepthByStageM3ha`, `title`.  
`stages` es la lista de nombres de etapa, en orden.  
`pct` guarda cada %. La llave del nutriente es minúscula. Adentro, una lista: el primer número es la primera etapa.  
Ejemplo: `pct.n[0]` es el % de N de la primera etapa.  
En la curva, los nutrientes se llaman `n`, `p`, `k`, `ca`, `mg`, `s`, `fe`, `mn`, `b`, `zn`, `cu`, `mo`, `si`. Ver sección 3.3. No se guardan con esos nombres dentro del requerimiento.  
La lectura de esta curva se pide con `section` `extraccion`. Devuelve `pct_by_nutrient`. Ese objeto es para leer. El guardado, cuando exista herramienta, usa `pct`.

#### Hidroponía — `hidroponia`

Hay dos listas de etapas. No se mezclan.

- `stages`: el diseño de la solución activa. Hoy la pantalla deja una sola. Cada una con `id`, `name`, `ce`, `meq`, `ppm`
- `activeStageId`: etapa activa del diseño
- `cycleProgram`: el programa por etapas del ciclo. Llaves: `stages`, `activeStageId`, `programId`, `programName`
- Dentro de `cycleProgram.stages`: cada etapa con `id`, `name`, `solutionId`, `ce`, `meq`, `ppm`
- `volumeWaterM3`
- `tankVolumeL`
- `injectionRateLperM3`
- `water`
- `waterAnalysisId`
- `pasteAnalysisId`
- `pasteAdjustFactor`
- `fertilizers`: cada fila con `id`, `materialId`, `dose`, `tank`

Nutrientes internos de hidroponía: `N_NH4`, `N_NO3`, `P`, `S`, `K`, `Ca`, `Mg`, `Fe`, `Mn`, `B`, `Zn`, `Cu`, `Mo`, `Cl`. Aquí P y S son elementales.

#### Clima

`vpdAnalysis.environmental`: `temperature`, `humidity`, `vpd`.

`climateAnalysis`:
- `irrigationQuickCalc`: `kc`, `periodDays`, `irrigationValue`, `cropAreaHa`, `irrigatedAreaHa`, `rootReachPct`, `manualEt0`, `manualRain`, `macroTunnelNoRain`
- `ish`: `cycleStart`, `cycleEnd`, `irrigationEffectivePct`, `macroTunnelNoRain`, `weeks`
- `thermalRisk`
- `lastReading`

#### Labs

Todo lab lleva `title` y `date`. La fecha va `2025-06-01`.

Suelo, `lab_type` `suelo`:
- `physical`: `texturalClass`, `saturationPoint`, `fieldCapacity`, `wiltingPoint`, `hydraulicConductivity`, `bulkDensity`
- `phSection`: `ph`, `phBuffer`, `totalCarbonates`, `salinity`. La casilla **CE (dS/m)** se guarda en `salinity`
- `cations`: `ca`, `mg`, `k`, `na`, `al`, `h`
- `fertility`: `depthCm`, `reachPct`, `pMethod`, `microMethod`, `bMethod`, `mo`, `nNo3`, `p`, `k`, `ca`, `mg`, `na`, `s`, `fe`, `mn`, `b`, `zn`, `cu`, `al`, `moly`
- `fertility.ideal`: el ideal de cada elemento, con esas mismas llaves. N se guarda `nNo3`, no `n_no3`
- `fertility.cycleFactorPct` y `fertility.cycleFactorManual`: el factor del ciclo, una llave por elemento. La lectura de hoy no los devuelve
- Método de boro en agua caliente se guarda `AguaCaliente`

Agua, `lab_type` `agua`:
- `m3Riego`
- `acidId`: `acido_nitrico_55`, `acido_sulfurico_98`, `acido_fosforico_75`, `acido_fosforico_85`, `acido_citrico_anhidro`
- `acidResidualMeq`
- `general`: `ce`, `ph`, `ras`
- `cations`: `k_meq`, `k_ppm`, `ca_meq`, `ca_ppm`, `mg_meq`, `mg_ppm`, `na_meq`, `na_ppm`
- `anions`: `no3_meq`, `no3_ppm`, `po4_meq`, `po4_ppm`, `so4_meq`, `so4_ppm`, `cl_meq`, `cl_ppm`, `hco3_meq`, `hco3_ppm`, `co3_meq`, `co3_ppm`
- `micros`: `b`, `fe`, `mn`, `zn`, `cu`

Solución de laboratorio, `lab_type` `solucion_nutritiva`:
- `general`: `ce`, `ph`, `ras`
- cationes y aniones con los mismos nombres `*_meq` y `*_ppm` del agua
- `micros`: `b`, `fe`, `mn`, `zn`, `cu`, `mo`

Extracto de pasta, `lab_type` `extracto_pasta`:
- `general`: `cee`, `ras`, `phe`. La CE va en `cee`. El pH va en `phe`. No se usa `ce` ni `ph`
- cationes y aniones iguales al agua
- `micros`: `b`, `fe`, `mn`, `zn`, `cu`, `mo`

Foliar, `lab_type` `foliar`:
- `macros`: `N`, `P`, `K`, `Ca`, `Mg`, `S`
- `micros`: `Fe`, `Mn`, `Zn`, `Cu`, `B`, `Mo`
- `optimalMacro` y `optimalMicro`, solo si el usuario dio el óptimo

Fruta, `lab_type` `fruta`:
- `macros` y `micros`, iguales al foliar
- `calidad`: `materiaSeca`, `brix`, `firmeza`, `acidezTitulable`
- `calcio`: `caTotal`, `caSolublePct`, `caLigadoPct`, `caInsolublePct`
- óptimos solo si el usuario los dio: `optimalMacro`, `optimalMicro`, `optimalCalidad`, `optimalCalcio`

En la web, el lab se guarda solo al salir de la casilla. No hay botón Guardar. ChatGPT guarda con `upsert_my_lab_analysis`.

### 3.2 Id del fertilizante

El nombre comercial no se guarda como producto del programa.

- Granular guarda el **nombre exacto** de la lista, en `materials[].name`.
- Fertirriego guarda el id en `columns[].materialId`. Los kilos de cada etapa van en `weeks[].kgByCol`, y la llave de esos kilos es el `id` de la columna, no el nombre.
- Hidroponía guarda el mismo id soluble en `fertilizers[].materialId`.

De dónde sale el id o el nombre:

1. Si el programa ya está guardado, se lee el proyecto. Fertirriego devuelve `material_id` y `column_id`. Granular devuelve el nombre. En hidroponía, el `id` que devuelve la lectura es el id de la fila, por ejemplo `fert_...`. Ese no es el `materialId`. Para guardar, se usa el `materialId` del producto. La traducción completa está en la sección 3.4. Si la lectura solo trae el nombre, y ese nombre está en la tabla de precargados, se usa el id de esa tabla.
2. Si el producto es precargado y todavía no está en el programa, se usa el id o el nombre de las tablas de abajo. No se inventa otro id.
3. Si el producto es personalizado, el id lo crea la web, con forma `custom_...`. Ese id no se inventa. Si no se leyó en un programa ya guardado, no se puede guardar ese producto desde ChatGPT. Se indica la ventana **Gestionar catálogo de fertilizantes y precios** y se dice que todavía no quedó en el programa.
4. Si el nombre que dijo el usuario no está en la tabla y no se leyó en el programa, se pregunta. No se elige un producto parecido.

Ácido del análisis de agua: la dosis la calcula la plataforma. No se teclea como una dosis libre. La cuenta completa está en la sección 10.3 y en la sección 12.2.

| Nombre en pantalla | `materialId` del programa |
|--------------------|---------------------------|
| Ácido Nítrico 55 % | `acido_nitrico_55` |
| Ácido Sulfúrico 98 % | `acido_sulfurico_98` |
| Ácido Fosfórico 75 % | `acido_fosforico_75` |
| Ácido Fosfórico 85 % | `acido_fosforico_85` |
| Ácido Cítrico Anhidro 99.5 % | `acido_citrico_anhidro` |

Esos ids no son el Ácido Bórico. El Ácido Bórico es `acido_borico` y no es el ácido del agua.

#### Solubles precargados — fertirriego e hidroponía

El mismo id sirve en los dos. Hidroponía muestra la composición en elemental. El id no cambia.

| Nombre en pantalla | `materialId` |
|--------------------|--------------|
| Fosfonitrato | `fosfonitrato_33_03_00` |
| Nitrato de Amonio | `sulfonit_33_00_00_2s` |
| Sulfato de Amonio Soluble | `sulfato_amonio_soluble` |
| MAP | `map` |
| MKP | `mkp` |
| NKS | `nks` |
| NK+Mg | `nk_mg` |
| SOP | `sop` |
| KCl Soluble | `kcl_soluble` |
| Cloruro de calcio (dihidratado) | `cacl2_dihidratado` |
| Nitrato de Calcio | `nitrato_calcio_granular` |
| Nitrato de Calcio Cristal | `nitrato_calcio_cristal` |
| Nitrato de Magnesio | `nitrato_magnesio` |
| Sulfato de Magnesio | `sulfato_magnesio` |
| Triple 19 +Me | `triple_19_me` |
| 13-4-25 Zn+B | `npk_13_04_25_znb` |
| Sulfato de Zinc | `sulfato_zinc` |
| Sulfato de Manganeso | `sulfato_manganeso` |
| Sulfato de Hierro | `sulfato_ferroso` |
| Mix Micros EDTA | `mix_micros_edta` |
| Fe EDTA | `quelato_fe` |
| Fe DTPA | `fe_dtpa` |
| Fe EDDHA | `fe_eddha` |
| Mn EDTA | `quelato_mn` |
| Zn EDTA | `quelato_zn` |
| Cu EDTA | `quelato_cu` |
| Ácido Bórico | `acido_borico` |
| Molibdato de Sodio | `molibdato_sodio` |
| Ácido Nítrico 55 % | `acido_nitrico_55` |
| Ácido Sulfúrico 98 % | `acido_sulfurico_98` |
| Ácido Fosfórico 75 % | `acido_fosforico_75` |
| Ácido Fosfórico 85 % | `acido_fosforico_85` |
| Ácido Cítrico Anhidro 99.5 % | `acido_citrico_anhidro` |

Nitrato de Calcio soluble se guarda `nitrato_calcio_granular`. Ese id no es el catálogo granular.

Nitrato de Potasio, Urea y DAP están en granular. No están en esta lista soluble. No se pasan a fertirriego con un id inventado.

#### Granulares precargados — nombre exacto que se guarda

Urea  
Fosfonitrato 33-03-00  
Sulfato de Amonio Granular  
DAP  
MAP  
Superfosfato Simple  
Superfosfato Triple  
Sulfato de Potasio  
Cloruro de Potasio  
Nitrato de Potasio  
Silicato de Potasio  
Nitrato de Calcio  
Nitrato de Calcio + Boro  
Sulfato de K y Mg  
Sulfato de Magnesio  
Sulfato de Hierro  
Sulfato de Manganeso  
Sulfato de Zinc  
Boro Granular  
Sulfato de Cobre  
Molibdato de Sodio  
Micro Mix  
Complejo 12-11-18  
Complejo 12-12-17  
Complejo Triple 16  
13-4-25 Zn+B  
13-8-12 Ca+B  

MAP granular y MAP soluble son productos distintos, cada uno en su catálogo. Sulfato de Magnesio también existe en los dos, con composición propia. No se copia uno al otro.

### 3.3 Cada casilla, un valor

Una fórmula junta, por ejemplo 12-11-18, no se pega en una sola casilla. Cada nutriente tiene su propia celda. Se llena una por una. Si la ficha no trae un nutriente, esa celda se pregunta. No se rellena de memoria.

Las celdas que calcula la plataforma no se teclean.

#### Tabla de requerimiento, granular y fertirriego

Cada fila tiene una celda por nutriente. No se escribe N-P-K junto.

| Celda en pantalla, modo óxido | Llave |
|-------------------------------|-------|
| N | `N` |
| P2O5 | `P2O5` |
| K2O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| SO₄ | `SO4` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO2 | `SiO2` |

En **Ver en Elemental** la pantalla cambia el encabezado a P, K, Ca, Mg, S y Si. Al guardar, la llave sigue siendo la de óxido. Un número elemental no se pega en la llave de óxido sin convertir.

| Fila | Celda | Se guarda en |
|------|-------|--------------|
| Extracción por tonelada | kg/t de ese nutriente | `extractionOverrides[cropType][llave]`, solo si el usuario la editó |
| Extracción total | la calcula la plataforma | no se teclea |
| Req. ajustado por suelo | kg/ha que falta fertilizar, una celda por nutriente. No es el kg/ha del lab | `adjustment[llave]`. Cuenta en la sección 3.5 |
| Eficiencia | % de ese nutriente | `efficiency[llave]` |
| Requerimiento Real | la calcula la plataforma | no se teclea |

`extractionOverrides` se guarda por cultivo. Ejemplo: si el cultivo es tomate, la llave es `tomate`, no la palabra Tomate.

```text
extractionOverrides.tomate.N
extractionOverrides.tomate.P2O5
adjustment.N
efficiency.N
```

Si el usuario no editó la extracción, no se inventa un override. Manda la extracción del catálogo de ese cultivo.

Si editó una sola celda, las demás celdas de esa fila se conservan como estaban. No se borra el resto de la fila.

Cultivo personalizado: el valor de `cropType` es el id que ya muestra el desplegable. La web lo arma con el nombre en minúsculas y espacios cambiados por `_`. Ejemplo: Mango queda `mango`. Si ese cultivo no se leyó, no se inventa el id.

#### Enmienda elegida

**Seleccionar** guarda el id, no el nombre:

| En pantalla | Id en `amendments.selected` |
|-------------|-----------------------------|
| Yeso Agrícola | `gypsum` |
| Cal Agrícola | `lime` |
| Cal Dolomítica | `dolomite` |
| Sulfato de Potasio Granular | `sop-granular` |
| Sulfato de Magnesio Monohidrato | `mgso4-mono` |

`selected` es una lista. Puede llevar más de un id.

Enmienda personalizada: la web le pone un id `custom-...`. Ese id no se inventa. Si no se leyó, no se guarda esa enmienda desde ChatGPT.

`soilReachPercent` es la casilla **Superficie de suelo considerada (%)**.

`results` lo escribe la plataforma al pulsar **Calcular Enmienda**: `type`, `amount`, `caContribution`, `naRemoval`. No se inventan esos kilos.

#### Aporte por agua — una casilla por nutriente

Título: **Aporte por agua**. Unidad: kg/ha. Arranque de cada casilla: 0.0. Ese 0 no es un análisis.

| Casilla en pantalla | Llave en `waterContribution` |
|---------------------|------------------------------|
| N-NO₃⁻ | `N` |
| P₂O₅ | `P2O5` |
| K₂O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| S | `S` |
| SO₄ | `SO4` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO₂ | `SiO2` |
| Cl⁻ | `Cl` |

**Traer de análisis** llena estas casillas con el reporte elegido. El id del reporte va en `waterAnalysisId`.  
Si el usuario da un kg/ha a mano, se pone solo en la casilla de ese nutriente.

#### Aporte de fertilización de base — una casilla por nutriente

Título: **Aporte de fertilización de base**. Unidad: kg/ha. Arranque: 0.0.

| Casilla en pantalla | Llave en `baseContribution` |
|---------------------|-----------------------------|
| N | `N` |
| P₂O₅ | `P2O5` |
| K₂O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| S | `S` |
| SO₄ | `SO4` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO₂ | `SiO2` |
| Cl⁻ | `Cl` |

Aquí la casilla de nitrógeno dice **N**, no N-NO₃⁻.

**Traer de programa granular** solo si el usuario lo pide. Entonces `granularProgramLinked` queda verdadero. Después se puede corregir una casilla sin borrar las demás.

#### Dosis del programa de fertirriego

Cada etapa tiene una celda de dosis por cada fertilizante. Esa celda va en `weeks[].kgByCol`, con la llave del `id` de la columna.  
Si la columna es un ácido líquido del agua, esa celda va en L/ha, no en kg/ha. La cuenta está en la sección 10.3.  
La lectura muestra ese kilo como `kg_ha`, y la columna como `column_id`. Antes de guardar se traduce. Sección 3.4.  
La lámina de esa etapa va en `chartWaterByStageM3ha`, en el mismo orden de las etapas. Una etapa, un número. No se reparte una lámina total a ojo. La lectura la muestra como `m3ha_lamina`.

#### Programa granular

En cada fila, el usuario elige el producto y escribe **% por TM**.  
Las columnas N, P₂O₅, K₂O, CaO, MgO, SO₄ y micros las calcula la plataforma con la composición del catálogo y ese porcentaje. No se teclean en el programa.  
**Dosis** es una casilla por aplicación, en kg/ha, y se guarda en `doseKgHa`.  
**% por TM** se guarda en `percentage`. La lectura puede mostrar ese % como `blend_pct`, o vacío. Sección 3.4.

#### Curva de fertirriego — una celda por etapa y nutriente

Hoy ChatGPT no puede guardar esta curva. Igual se describe celda por celda, para no mezclarla con el requerimiento ni con la dosis.

Cada etapa tiene su nombre en `stages`, en orden.  
Cada etapa tiene su lámina, m³/ha, en `waterDepthByStageM3ha`. Una etapa, un número.  
El mismo orden de lámina va en el programa, en `chartWaterByStageM3ha`.

Cada celda de la tabla **1. Distribución por etapa (%)** es el % de un nutriente en una etapa. Se guarda en `pct[id][número de etapa]`. La primera etapa es la posición 0.

| Columna en pantalla | Id en `pct` |
|---------------------|-------------|
| N | `n` |
| P2O5 | `p` |
| K2O | `k` |
| CaO | `ca` |
| MgO | `mg` |
| SO₄ | `s` |
| Fe | `fe` |
| Mn | `mn` |
| B | `b` |
| Zn | `zn` |
| Cu | `cu` |
| Mo | `mo` |
| SiO2 | `si` |

La suma de cada nutriente, a lo largo de las etapas, es 100 %.  
No se guarda `p` dentro de `fertirriego.requirements`. El requerimiento usa `P2O5`.  
Las etapas y los % de arranque no son el ciclo del usuario.

#### Balance de Bases — una casilla por catión

Análisis inicial, meq/100 g. Arranque 0.00. Ese 0 es casilla vacía, no un lab.

| Casilla | Llave en `soilAnalysis.initial` |
|---------|----------------------------------|
| K⁺ | `k` |
| Ca²⁺ | `ca` |
| Mg²⁺ | `mg` |
| H⁺ | `h` |
| Na⁺ | `na` |
| Al³⁺ | `al` |

**CIC Total** la suma la plataforma. Llave `cic`. No se teclea.

| Casilla | Llave en `soilAnalysis.properties` |
|---------|-------------------------------------|
| Densidad aparente (g/cm³) | `density`. Arranque 1.1 |
| Profundidad (cm) | `depth`. Arranque 30 |
| pH del suelo | `ph`. Se pide |

Meq a ajustar. Positivo = déficit. Negativo = exceso.

| Casilla | Llave en `soilAnalysis.adjustments` |
|---------|--------------------------------------|
| K⁺ | `k` |
| Ca²⁺ | `ca` |
| Mg²⁺ | `mg` |
| H⁺ | `h` |
| Na⁺ | `na` |
| Al³⁺ | `al` |

Enmienda nueva o lápiz de composición. Cada % es su propia casilla:

| Casilla | Qué es |
|---------|--------|
| Nombre de la enmienda | nombre |
| Fórmula química | fórmula |
| Peso molecular | peso |
| %K | potasio |
| %Ca | calcio |
| %Mg | magnesio |
| %SO₄ | sulfato |
| %CO₃ | carbonato |
| %H₂O | agua |
| %Si | silicio |

No se pega una fórmula completa en **Nombre de la enmienda**.

#### Lab de suelo — una casilla por dato

| Casilla | Llave |
|---------|-------|
| Título | `title` |
| Fecha | `date` |
| Clase textural | `physical.texturalClass` |
| Punto saturación % | `physical.saturationPoint` |
| Capacidad de campo % | `physical.fieldCapacity` |
| Punto marchitamiento % | `physical.wiltingPoint` |
| Cond. hidráulica cm/h | `physical.hydraulicConductivity` |
| Densidad aparente g/cm³ | `physical.bulkDensity` |
| pH (1:2 agua) | `phSection.ph` |
| pH Buffer | `phSection.phBuffer` |
| Carbonatos totales % | `phSection.totalCarbonates` |
| CE (dS/m) | `phSection.salinity` |
| Ca | `cations.ca` |
| Mg | `cations.mg` |
| K | `cations.k` |
| Na | `cations.na` |
| Al | `cations.al` |
| H | `cations.h` |
| Profundidad (cm) | `fertility.depthCm`. Arranque 20 |
| Superficie de suelo considerada (%) | `fertility.reachPct`. Arranque 100 |
| Método de P | `fertility.pMethod` |
| Método de Fe, Mn, Zn, Cu | `fertility.microMethod` |
| Método de B | `fertility.bMethod`. Agua caliente se guarda `AguaCaliente` |
| MO % | `fertility.mo` |
| N-NO₃ ppm | `fertility.nNo3` |
| P ppm | `fertility.p` |
| K ppm | `fertility.k` |
| Ca ppm | `fertility.ca` |
| Mg ppm | `fertility.mg` |
| Na ppm | `fertility.na` |
| S ppm | `fertility.s` |
| Fe ppm | `fertility.fe` |
| Mn ppm | `fertility.mn` |
| B ppm | `fertility.b` |
| Zn ppm | `fertility.zn` |
| Cu ppm | `fertility.cu` |
| Mo ppm | `fertility.moly` |
| Al ppm | `fertility.al` |

CIC, %, kg/ha, suficiencia y diferencia considerada los calcula la plataforma. No se teclean.  
**Ideal** es referencia. No es el resultado del lab.  
Los cationes del lab no se copian a las casillas de Balance de Bases.

#### Labs de agua, solución y pasta — una fila, dos casillas

Cada ion tiene casilla de meq/L y casilla de ppm. Se guarda la unidad que trajo el lab. La otra la completa la plataforma. kg y óxido los calcula la plataforma.

Agua:

| Casilla | Llave |
|---------|-------|
| Título | `title` |
| Fecha | `date` |
| Volumen de referencia | `m3Riego` |
| CE (dS/m) | `general.ce` |
| RAS | `general.ras` |
| pH | `general.ph` |
| K⁺ meq y ppm | `cations.k_meq` y `cations.k_ppm` |
| Ca²⁺ | `cations.ca_meq` y `cations.ca_ppm` |
| Mg²⁺ | `cations.mg_meq` y `cations.mg_ppm` |
| Na⁺ | `cations.na_meq` y `cations.na_ppm` |
| N-NO₃⁻ | `anions.no3_meq` y `anions.no3_ppm` |
| P-H₂PO₄⁻ | `anions.po4_meq` y `anions.po4_ppm` |
| S-SO₄²⁻ | `anions.so4_meq` y `anions.so4_ppm` |
| Cl⁻ | `anions.cl_meq` y `anions.cl_ppm` |
| HCO₃⁻ | `anions.hco3_meq` y `anions.hco3_ppm` |
| CO₃²⁻ | `anions.co3_meq` y `anions.co3_ppm` |
| B ppm | `micros.b` |
| Fe ppm | `micros.fe` |
| Mn ppm | `micros.mn` |
| Zn ppm | `micros.zn` |
| Cu ppm | `micros.cu` |
| Ácido | `acidId` |
| Residual objetivo | `acidResidualMeq`. Arranque 1 |

Solución de laboratorio: mismas casillas de iones. CE, pH y RAS en `general.ce`, `general.ph`, `general.ras`. Micros incluyen también Mo: `micros.mo`.

Pasta: CE va en `general.cee`. pH va en `general.phe`. RAS en `general.ras`. Los iones usan las mismas llaves `*_meq` y `*_ppm`.

#### Foliar y fruta — una fila por elemento

Foliar, una fila por elemento. **Resultado** es el lab. **Óptimo** solo si el usuario lo dio. DOP y Estado los calcula la plataforma.

| Fila | Resultado se guarda en |
|------|------------------------|
| N, % MS | `macros.N` |
| P | `macros.P` |
| K | `macros.K` |
| Ca | `macros.Ca` |
| Mg | `macros.Mg` |
| S | `macros.S` |
| Fe, ppm | `micros.Fe` |
| Mn | `micros.Mn` |
| Zn | `micros.Zn` |
| Cu | `micros.Cu` |
| B | `micros.B` |
| Mo | `micros.Mo` |

Fruta usa las mismas llaves de macros y micros.

| Fila de fruta | Llave |
|---------------|-------|
| Materia Seca (%) | `calidad.materiaSeca` |
| °Brix | `calidad.brix` |
| Firmeza (kg/cm²) | `calidad.firmeza` |
| Acidez titulable (%) | `calidad.acidezTitulable` |
| Ca total (mg/100 g MF) | `calcio.caTotal` |
| % Ca soluble | `calcio.caSolublePct` |
| % Ca ligado | `calcio.caLigadoPct` |
| % Ca insoluble | `calcio.caInsolublePct` |

ICC lo calcula la plataforma.

#### Hidroponía — una celda por ion

El diseño, `hidroponia.stages`, y el programa del ciclo, `hidroponia.cycleProgram.stages`, usan las mismas llaves de ion. No se guarda uno dentro del otro.

Cada etapa tiene:

| Casilla | Llave |
|---------|-------|
| Nombre de la etapa | `stages[].name` |
| CE (dS/m) | `stages[].ce`. La calcula la plataforma. No se teclea |
| N-NH₄⁺ meq/L | `stages[].meq.N_NH4` |
| N-NO₃⁻ | `stages[].meq.N_NO3` |
| P-H₂PO₄⁻ | `stages[].meq.P` |
| S-SO₄²⁻ | `stages[].meq.S` |
| K⁺ | `stages[].meq.K` |
| Ca²⁺ | `stages[].meq.Ca` |
| Mg²⁺ | `stages[].meq.Mg` |

ppm de macros: `N_NH4`, `N_NO3`, `P`, `S`, `K`, `Ca`, `Mg`. Se pueden escribir. La plataforma convierte entre meq y ppm.  
ppm de micros y cloro, cada uno en su casilla: `Fe`, `Mn`, `B`, `Zn`, `Cu`, `Mo`, `Cl`. Se escriben en ppm. No tienen celda de meq en esa tabla.

En **Programa del ciclo**, la tabla se llama **Etapas del ciclo**. Una fila es una etapa.

| Columna | Qué se guarda |
|---------|----------------|
| Etapa | `cycleProgram.stages[].name` |
| CE | `cycleProgram.stages[].ce`. La calcula la plataforma. No se teclea |
| N-NH₄⁺, N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻, K⁺, Ca²⁺, Mg²⁺, en meq/L | `cycleProgram.stages[].meq`, con las llaves de la tabla de arriba |
| Fe, Mn, Zn, B, Cu, Mo, en ppm | `cycleProgram.stages[].ppm` |

Esa tabla no tiene columna de Cl. No se inventa una casilla de Cl ahí.  
**Catálogo** en la fila carga una solución en esa etapa. `solutionId` queda con el id de esa solución, si se conoce. Si no se leyó, no se inventa.

Agua del cálculo, ppm, una casilla por ion, arranque 0. Ese 0 no es un análisis: `water.N_NH4`, `water.N_NO3`, `water.P`, `water.S`, `water.K`, `water.Ca`, `water.Mg`, `water.Fe`, `water.Mn`, `water.B`, `water.Zn`, `water.Cu`, `water.Mo`, `water.Cl`.

Cada fila de fertilizante:

| Celda | Qué se hace |
|-------|-------------|
| Fertilizante | se elige el producto. Se guarda `materialId` |
| Dosis (ppm producto) | la calcula la plataforma. No se teclea |
| Una celda de ppm por ion | aporte de ese fertilizante. Una celda, un ion |
| Tanque | A, B, C, D o E. Se guarda en `tank` |
| Total producto | lo calcula la plataforma, salvo líquido o ácido, donde se puede fijar el total |
| Costo | lo calcula la plataforma |

No se pega la formación del fertilizante en la fila. La formación vive en el catálogo.

#### Cultivo personalizado — una casilla por nutriente

Ventana **Agregar Cultivo Personalizado**. Ayuda: **Ingrese la extracción por tonelada (kg/t) para cada nutriente**.  
Arranque de cada casilla: 0. Ese 0 no es la extracción del usuario.

| Casilla | Llave de extracción |
|---------|---------------------|
| Nombre del Cultivo | nombre. No lleva la formación |
| N | `N` |
| P₂O₅ | `P2O5` |
| K₂O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| SO₄ | `SO4` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO₂ | `SiO2` |

Botón **Agregar Cultivo**. Hoy ChatGPT no tiene herramienta para guardarlo.

#### Alta granular — una casilla por nutriente

Ventana **Gestionar catálogo de fertilizantes y precios**. Concentración en %.

| Casilla | Llave |
|---------|-------|
| Nombre de la Materia Prima | nombre. Máximo 50. No lleva la formación |
| Precio | `priceUsdPerTonne` |
| N | `N` |
| P₂O₅ | `P2O5` |
| K₂O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| SO₄ | `SO4` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO₂ | `SiO2` |

El N no va partido. No hay casilla de S aparte: el azufre entra en **SO₄**.  
Botón **Agregar fertilizante**.

#### Alta soluble desde fertirriego — una casilla por nutriente

Ventana **Nueva Materia Prima Personalizada**.

| Casilla | Llave |
|---------|-------|
| Nombre de la Materia Prima | nombre |
| Precio | `priceUsdPerTonne` |
| N(NO3) | `N_NO3` |
| N(NH4) | `N_NH4` |
| P₂O₅ | `P2O5` |
| K₂O | `K2O` |
| CaO | `CaO` |
| MgO | `MgO` |
| SO₄ | `SO4` |
| Cl⁻ | `Cl` |
| Fe | `Fe` |
| Mn | `Mn` |
| B | `B` |
| Zn | `Zn` |
| Cu | `Cu` |
| Mo | `Mo` |
| SiO₂ | `SiO2` |

Botón **Agregar Materia Prima**. El id `custom_...` lo crea la web.

#### Alta desde hidroponía — una casilla por ion

Ventana **Nueva materia prima (hidroponía)**. El número es % elemental.

| Casilla | Llave |
|---------|-------|
| Nombre del fertilizante | nombre |
| Precio | `priceUsdPerTonne` |
| N-NH₄⁺ % | `N_NH4` |
| N-NO₃⁻ % | `N_NO3` |
| P-H₂PO₄⁻ % | `P` |
| S-SO₄²⁻ % | `S` |
| K⁺ % | `K` |
| Ca²⁺ % | `Ca` |
| Mg²⁺ % | `Mg` |
| Fe % | `Fe` |
| Mn % | `Mn` |
| B % | `B` |
| Zn % | `Zn` |
| Cu % | `Cu` |
| Mo % | `Mo` |
| Cl⁻ % | `Cl` |

Aquí no se pega P₂O₅ ni K₂O. Si la ficha viene en óxido, primero se convierte.  
Botón **Agregar Materia Prima**.

Una ficha 0-52-34 no se escribe en **Nombre** ni en una sola casilla de concentración. Se reparte: cada número a su celda, después de saber si está en óxido o en elemental.

### 3.4 La lectura no se pega tal cual al guardar

`get_my_project` devuelve nombres para leer. `upsert_my_project_section` y `upsert_my_lab_analysis` guardan otros nombres. Si se manda el objeto de la lectura sin traducirlo, la herramienta puede decir que guardó y la casilla de la web queda vacía o en cero.

Regla: se lee, se traduce, se guarda, se vuelve a leer. Un nombre que solo existe en la lectura no se manda como si fuera la llave de guardado.

Si un dato de guardado no vino en la lectura, no se rellena con 0 y no se borra. Se conserva lo que ya estaba, o se pregunta.

#### Fertirriego

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| `column_id` | `columns[].id`. Si la columna ya existía, se reusa ese mismo id |
| `material_id` | `columns[].materialId` |
| `kg_ha` dentro de `fertilizers_kg_ha` | `weeks[].kgByCol`, con la llave del `id` de la columna. Si la columna es un ácido líquido, ese número es L/ha, no kg/ha |
| `stage_name` | `weeks[].stage`. Es el nombre de la etapa, por ejemplo Establecimiento. Si vino **Semana 1** o **Mes 1**, puede ser el periodo y no la etapa |
| `m3ha_lamina` o `m3ha` | el número de esa etapa dentro de `chartWaterByStageM3ha` |
| `time_unit` | `timeUnit`: `semana` o `mes` |
| `water_contribution` | `waterContribution`, una llave por nutriente |
| `base_granular_contribution` | `baseContribution`, una llave por nutriente |
| `granular_program_linked` | `granularProgramLinked` |

`label` y `stage_label` de la lectura no son el nombre guardado. La lectura los arma sola: **Semana 1** o **Mes 1**, según el orden. No se copian como si fueran `stage`.  
`weeks[].label` se guarda **Semana N** si la unidad es semana, y **Mes N** si es mes. La lectura no devuelve el `label` guardado.

La lectura no devuelve `weeks[].id`. Si se reescribe el programa, cada etapa lleva un `id` propio y distinto. No se deja vacío. La web usa ese id para la celda de dosis.  
Si el programa tiene más etapas que las leídas, no se reescribe. Se sigue leyendo hasta `has_more_stages` en falso.

Columna nueva: se le pone un `id` distinto a los que ya están. Ese mismo id es la llave de sus kilos en cada etapa. No se usa el `materialId` como llave de `kgByCol`.

La lectura de fertirriego dice el cultivo del requerimiento. No devuelve la tabla de ajuste, ni la eficiencia, ni el rendimiento objetivo. Si esas celdas no se leyeron, no se pisan.

#### Granular

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| `dose_kg_ha` | `applications[].doseKgHa` |
| `name` del material | `materials[].name`, el nombre exacto del catálogo |
| `blend_pct`, si vino | `materials[].percentage`. Es la casilla **% por TM** |

La lectura busca el % en `pct` o `percent`. El programa lo guarda en `percentage`. Por eso `blend_pct` puede venir vacío aunque el programa sí tenga el %. Si no vino, no se pone 0. Se pregunta, o se dice que ese % no se pudo leer.  
El `kg_ha` del material en la lectura también puede venir vacío. El kilo lo calcula la plataforma con la dosis y el %. No se guarda ese `kg_ha` en lugar del %.

La lectura muestra el nombre de la aplicación en `name`, pero busca `name`, `label` o `stage`. El guardado usa `title`. Si `name` vino **Aplicación 1** y no es el título real, no se pisa `title`.

Cada aplicación guardada lleva `id` y `number`. La lectura no devuelve ese `id`. Muestra `index`, empezando en 0. El `number` de la primera aplicación es 1. Si se reescribe el programa, cada aplicación lleva un `id` propio. No se deja vacío.

La lectura granular devuelve cultivo y rendimiento objetivo. No devuelve la tabla completa de ajuste y eficiencia. Si esas celdas no se leyeron, no se pisan.

#### Hidroponía

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| `volume_water_m3` | `volumeWaterM3` |
| `tank_volume_L` | `tankVolumeL` |
| `injection_L_per_m3` | `injectionRateLperM3` |
| `dose_g_per_m3` | `fertilizers[].dose` |
| `tank` | `fertilizers[].tank` |
| `id` de la fila, `fert_...` | `fertilizers[].id`. No es el producto |
| `materialId` del producto, si se conoce | `fertilizers[].materialId` |
| `design_stages[].meq_L` | `stages[].meq`. Esto es el diseño, no el ciclo |
| `design_stages[].micros_ppm` | `stages[].ppm` |
| `cycle_program.program_name` | `cycleProgram.programName` |
| `cycle_program.active_stage_id` | `cycleProgram.activeStageId` |
| `cycle_program.stages[].id` | `cycleProgram.stages[].id`. Si la etapa ya existía, se reusa |
| `cycle_program.stages[].name` | `cycleProgram.stages[].name` |
| `cycle_program.stages[].meq_L` | `cycleProgram.stages[].meq` |
| `cycle_program.stages[].micros_ppm` | `cycleProgram.stages[].ppm` |

La lectura de la etapa puede omitir un meq que está en 0. Si no vino, no se borra el valor que ya estaba guardado.  
`ce` de la etapa lo calcula la plataforma. No se teclea.  
La lectura no devuelve `solutionId` ni `programId`. Si no se leyeron, no se inventan.  
Las etapas del ciclo no se guardan dentro de `stages` del diseño. El diseño y `cycleProgram` se mandan juntos al guardar `hidroponia`, para no borrar el otro.

#### Lab de suelo

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| `id` | `analysis_id`, si se corrige ese reporte |
| `salinity_ds_m` | `phSection.salinity` |
| `ph` | `phSection.ph` |
| `ph_buffer` | `phSection.phBuffer` |
| `bulk_density_g_cm3` | `physical.bulkDensity` |
| `depth_cm` | `fertility.depthCm` |
| `root_reach_pct` | `fertility.reachPct` |
| `lab_ppm.n_no3` | `fertility.nNo3` |
| el resto de `lab_ppm` | la misma llave dentro de `fertility`. Mo es `moly` |
| `ideal_ppm.n_no3` | `fertility.ideal.nNo3` |
| el resto de `ideal_ppm` | `fertility.ideal`, con la llave del ppm |
| `cations_meq_100g` | `cations`, con `ca`, `mg`, `k`, `na`, `al`, `h`. El `cic` de la lectura lo calcula la plataforma. No se guarda como casilla |

`kg_ha` y `kg_ha_adjustment` de la lectura son cálculo. No se guardan como si fueran el ppm del lab.

Al corregir un reporte de suelo, se manda `fertility` completo. Esa bolsa se reemplaza entera. Si no se mandan `ideal`, `cycleFactorPct` y `cycleFactorManual`, se pierden. La lectura de hoy no devuelve el factor del ciclo. Si no se leyó, no se reescribe el reporte entero.

#### Agua, solución de laboratorio y pasta

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| agua: `m3_riego` | `m3Riego` |
| agua: `acid_id` | `acidId` |
| agua: `acid_residual_meq_L` | `acidResidualMeq` |
| agua: `general.ce` | `general.ce` |
| solución de laboratorio: `general.ce_ds_m` | `general.ce` |
| pasta: `general.ce` | `general.cee` |
| pasta: `general.ph` | `general.phe` |
| un ion leído como `cations.ca.ppm`, o como `cations_ppm.ca` | `cations.ca_ppm` |
| un ion leído como `cations.ca.meq` | `cations.ca_meq` |
| un anión leído como `anions.no3.ppm`, o como `anions_ppm.no3` | `anions.no3_ppm` |
| agua: `micros_ppm.b` | `micros.b`. En agua la lectura ya trae el número |
| solución o pasta: `micros.b.ppm` | `micros.b`. Se guarda el número, no el objeto |

El objeto de la lectura no se pega. Cada ppm y cada meq van en su llave de guardado, sección 3.3.

#### Foliar y fruta

La lectura envuelve cada resultado en un objeto con `value`, `optimal` y el porcentaje. Al guardar se manda el número del resultado, no ese objeto.

| La lectura muestra | Al guardar se manda |
|--------------------|---------------------|
| `macros.N.value` | `macros.N` |
| `micros.Fe.value` | `micros.Fe` |
| `optimal`, solo si el usuario lo dio | `optimalMacro.N` o `optimalMicro.Fe` |
| fruta: `calidad.brix.value` | `calidad.brix` |
| fruta: `calcio.caTotal.value` | `calcio.caTotal` |

DOP e ICC los calcula la plataforma. No se guardan como resultado del lab.

### 3.5 Traer suelo al requerimiento

**Traer de análisis** no copia el ppm, ni el kg/ha completo del lab, ni los meq de Balance de Bases.

La lectura del lab trae `kg_ha.nutrients`, y adentro `kg_ha_adjustment`. Ese número es la diferencia completa: lab menos ideal, en kg/ha elementales. Todavía no es lo que entra al requerimiento.  
Si no hay ideal, la lectura puede armar `kg_ha_adjustment` con el ppm del lab entero. Ese número no se usa.

La diferencia considerada es solo una parte de esa diferencia:

1. Se toma el kg/ha completo de ese elemento. La cuenta se hace con ppm, ideal, profundidad, densidad y alcance. `kg_ha_adjustment` sirve para comprobar. No se pega.
2. Se multiplica por el factor del ciclo. Arranque: 10 % si la suficiencia es 50 % o más. 5 % si es menor. Suficiencia = ppm del lab ÷ ppm ideal × 100.
3. Si el reporte ya tiene un factor guardado a mano, manda ese factor. La lectura de hoy no devuelve ese factor. Si no se leyó, se usa el arranque y se dice que es arranque.
4. El resultado se pasa a óxido con los factores de la sección 4. N, micros y el resto que ya es elemental no se multiplican.

Si ppm, ideal, profundidad, densidad o alcance no vinieron, no se cierra el traer. Se dice que falta el dato, o que el traer se termina en la web.

Signo de la diferencia considerada:

- negativo = el suelo no alcanza. Al requerimiento se le suma.
- positivo = el suelo aporta. Al requerimiento se le resta.

La casilla **Req. ajustado por suelo** no recibe la diferencia considerada. Recibe lo que falta fertilizar:

**extracción total de ese nutriente − diferencia considerada**

Una celda por nutriente. Se guarda en `adjustment`, en óxido.

Granular: si la cuenta da menos de 0, la casilla queda en 0.

Fertirriego: si la cuenta da menos del 25 % de la extracción total, la casilla queda en ese 25 % y la pantalla lo avisa. No se cambia a 0 por cuenta propia.

Correspondencia, una celda cada una:

| Nutriente del requerimiento | Dato del lab |
|-----------------------------|--------------|
| N | N-NO₃ |
| P2O5 | P |
| K2O | K |
| CaO | Ca |
| MgO | Mg |
| SO4 | S |
| Fe | Fe |
| Mn | Mn |
| B | B |
| Zn | Zn |
| Cu | Cu |
| Mo | Mo |

SiO₂ no sale de este traer. Mo en el lab se guarda `moly`.

Sin ideal, con ideal 0, sin ppm, o sin poder armar el kg/ha, esa celda no se inventa.  
Si falta un dato, la cuenta de la plataforma usa estos arranques, y no se presentan como dato del informe: densidad 1, profundidad 20 cm, alcance 100 %. Se piden.

El id del reporte queda en `soilAnalysisId` de ese módulo. Traer en granular no llena fertirriego, y al revés tampoco.

---

## 4. Unidades, para no pegar un número en la casilla equivocada

### Precio

El precio vive en el catálogo de la cuenta. No va en el requerimiento. No va en la dosis.

| Lo que dice el usuario | Qué es | Qué se hace |
|------------------------|--------|-------------|
| “420 dólares la tonelada” | precio | va a la casilla **Precio**, si la pantalla está en métrico |
| “el saco de 50 kg cuesta 18 dólares” | precio de empaque | se pasa a precio por tonelada y luego a **Precio** |
| “gasté 300 dólares por hectárea” | costo | lo calcula la plataforma. No se escribe en **Precio** |
| “18”, sin unidad | dato incompleto | se pregunta la unidad, la moneda y, si es saco, los kilos del saco |

Casilla **Precio**:

- Métrico: **USD/t**. 1 t = 1000 kg.
- Sistema US: **USD/ton**. Esa ton es la tonelada corta: 2000 lb = 907.18474 kg.
- No pide pesos, ni precio por kilo, ni precio por saco.
- Si la moneda no es USD, no se inventa el tipo de cambio. Se pide el precio en USD por tonelada, o el tipo de cambio que el usuario quiera usar, y se muestra la cuenta.

Cuentas:

1. USD por kilo → USD/t = precio por kilo × 1000.
2. Precio del saco → USD/t = (precio del saco ÷ kilos del saco) × 1000.
3. Si el saco viene en libras: kilos = libras × 0.45359237. Luego la cuenta del saco.
4. De USD/t a USD/ton corta: USD/ton = USD/t × 907.18474 ÷ 1000.
5. De USD/ton corta a USD/t: USD/t = USD/ton ÷ 907.18474 × 1000.
6. Se enseña la cuenta antes de darla por buena.

Costo que calcula la plataforma:

- Costo USD = (kilos de producto ÷ 1000) × precio en USD/t.
- Granular y fertirriego, con dosis en kg/ha: se ve **USD/ha**. En sistema US, **USD/acre**.
- Hidroponía: se ve **USD** del cálculo.
- Precio vacío o 0: el costo queda en 0. El programa de nutrientes puede seguir. No se inventa un precio para que el costo se vea.

Dónde se captura el precio, en la web:

- Producto nuevo: misma ventana del alta, casilla **Precio**.
- Producto precargado: **Ver fertilizantes disponibles**, precio en la fila, y guardar.
  - Fertirriego e hidroponía: **Guardar precios**.
  - Granular: **Guardar cambios**.
- Producto personalizado ya creado: **Editar**.
  - Granular y fertirriego: la ventana pasa a **Editar Materia Prima Personalizada**.
  - Hidroponía: la ventana pasa a **Editar fertilizante (concentración elemental)**.
  - En los tres, se guarda con **Guardar cambios**.
- En el catálogo precargado, dejar el precio vacío o en 0 quita ese precio. No se toma como un precio nuevo.
- El precio soluble es uno. Guardarlo en fertirriego lo deja también en hidroponía. El precio granular es otro catálogo.

### Óxido y elemental

NutriPlant convierte con estos factores. No se inventa otro:

| De óxido a elemental | Dividir entre |
|----------------------|---------------|
| P₂O₅ → P | 2.291 |
| K₂O → K | 1.204 |
| CaO → Ca | 1.399 |
| MgO → Mg | 1.658 |
| SiO₂ → Si | 2.139 |

Para pasar de elemental a óxido se multiplica por el mismo factor.

S y SO₄: kg SO₄ por kg S = 96.062 / 32.065.  
S = SO₄ ÷ ese número.  
SO₄ = S × ese número.

Dónde se usa cada forma:

- Granular, alta de fertilizante: N, P₂O₅, K₂O, CaO, MgO, SO₄. El N no va partido.
- Fertirriego, alta de fertilizante soluble: N(NO3), N(NH4), P₂O₅, K₂O, CaO, MgO, SO₄.
- Hidroponía, alta: % elemental. La ayuda de la ventana dice que P y K van en elemental, no como P₂O₅ ni K₂O.
- Una ficha 0-52-34 en óxido no se copia igual en la ventana de hidroponía. Primero se convierte.

El botón **Ver en Elemental** solo cambia la vista. No cambia el catálogo.

### Rendimiento y dosis

- Tarjeta: **Rendimiento esperado**, en la unidad de la pantalla (t/ha en métrico).
- Módulo: **Rendimiento Objetivo**, misma familia de unidad. Es otro campo.
- Dosis de programa: kg/ha en métrico.
- Si la cuenta está en sistema US, se usa la unidad que muestra esa pantalla. No se pega t/ha como si fuera ton/acre.

---

## 5. Tarjeta del proyecto

**Entrada en la web:** botón **+ Nuevo NutriPlant**.  
**Ventana:** **Nuevo NUTRIPLANT**.  
**Botón que crea:** **Crear**.  
**Botón que cierra sin crear:** **Cancelar**.

| Casilla | Obligatorio | Qué se pide | Llave |
|---------|-------------|-------------|-------|
| Título del proyecto * | Sí | Nombre del proyecto | `title` |
| Campo / Sector / Finca | No | Si no lo sabe, no bloquea | `campoOsector` |
| Cultivo | No para crear | Identidad. No elige solo el cultivo del módulo | `cultivo` |
| Variedad | No | Texto libre | `variedad` |
| Rendimiento esperado | No | Identidad. No llena solo el Rendimiento Objetivo | `rendimientoEsperado` |

Para cambiarla después: **Editar NUTRIPLANT**, botón **Guardar Cambios**.

Si el usuario no da título, la plataforma puede usar «Proyecto elaborado de ChatGPT · fecha · clave». Se dice ese título. No se inventa un nombre de finca.

Después de crear, se abre ese proyecto con **Abrir**. Recién entonces existen las carpetas.

Aquí no se coloca: extracción, eficiencia, polígono, labs, programas, curvas, precios.

Si el usuario da una sola cifra de rendimiento, se puede proponer usarla también como meta del módulo y se espera el sí. No se copia en silencio.

Pregunta si falta el título: «¿Cómo quieres que se llame el proyecto?»

Cierre: «Quedó la tarjeta **[título]**. Cultivo de identidad: [cultivo o sin cultivo]. El rendimiento de la tarjeta es identidad; la meta de cálculo va en el módulo.»

---

## 6. Radar Satelital

**Botón del menú:** Radar Satelital.  
**Pestañas:** Radar del cultivo · Lectura Satelital · Radar Edáfico.  
**Guardar predio:** `location`. Hace falta un polígono de 3 vértices o más. Cada vértice es latitud y longitud.

### 6.1 Radar del cultivo

Pasos en la web:

1. Trazar en el mapa, o **Mi Ubicación**, o **Coordenadas**.
2. Si se pegan coordenadas: panel **Coordenadas del polígono**, luego **Trazar polígono**. Mínimo 3 puntos. Acepta decimal y grados/min/seg.
3. **Guardar Predio**.

La plataforma calcula y guarda centro, superficie, perímetro y altitud. El clima del proyecto sale del **centro** de ese polígono.

Botones de esta pestaña:

| Botón | Qué hace |
|-------|----------|
| Mi Ubicación | Centra el mapa |
| Coordenadas | Abre el panel de coordenadas |
| Trazar polígono | Dibuja con el texto pegado |
| Limpiar texto | Borra el texto |
| Eliminar polígono | Quita el trazo. Se confirma |
| Guardar Predio | Guarda el polígono |
| Generar / actualizar imagen satelital | NDVI, NDMI, NDRE, RGB. Usa créditos Radar |
| Generar relieve | Pendiente y altura. 0 créditos |
| Estado | Estado de la generación |
| Imágenes guardadas | Lista de imágenes ya hechas |

Un punto suelto no sustituye el polígono.

Campo abierto: el satélite aporta.  
Invernadero, macrotúnel o hidro: el polígono igual da centro para clima. El NDVI bajo cubierta suele no aportar. Se dice, y solo se genera si el usuario lo pide.

No se inventan índices, fechas de imagen ni URLs.

ChatGPT guarda el predio con el mapa y `set_my_project_location`. Para decirle al usuario dónde hacerlo en la web, usa los nombres de esta tabla.

### 6.2 Lectura Satelital

Botón **Generar histórico**. Luego se pueden **Mostrar imágenes**.  
Sale la misma familia de índices por periodo, más VPD, ET₀, lluvia y riego de ese periodo.  
No se inventa el histórico si no se generó.

### 6.3 Radar Edáfico

Botón **Consultar / actualizar suelo**.  
Devuelve estimación SoilGrids: pH, CIC, textura, carbono, retención.  
**No es** el análisis de laboratorio. No se copia a `soilAnalyses` ni a Balance de Bases como si fuera lab.

---

## 7. Clima

**Botón del menú:** Clima.  
**Título:** Análisis: Clima.  
**Condición:** polígono guardado. El punto es el centro.  
**Pestañas:** VPD · Lluvia/Riego · Rendimiento hídrico · Riesgo térmico · Tiempo actual.

El VPD de la herramienta gratis del encabezado es otra pantalla. Su botón es **Obtener clima y calcular VPD**. No sustituye el clima del proyecto.

### 7.1 VPD — se guarda en `vpdAnalysis`

Sin polígono, la pantalla pide agregarlo en Ubicación.

Bloque **Estimador ambiental simple**:

| Casilla | Unidad |
|---------|--------|
| Temperatura del Aire | °C, o °F en sistema US |
| Humedad Relativa | % |

Botón **Obtener del Clima**. Trae el clima del centro y calcula. Si el usuario escribe T y HR a mano, el VPD se recalcula al salir del campo. No hay un segundo botón Calcular en este bloque.

Bloque **Serie VPD por Rango**:

| Control | Qué pide |
|---------|----------|
| Vista | Hora, Diario, Semanal, Mensual, Un año |
| Fecha inicio | fecha |
| Fecha fin | fecha |
| Descargar serie | baja la serie del centro |
| Guardar cuadro en proyecto | deja ese cuadro en el proyecto |

Pronóstico de la vista Hora: del orden de 7 días. No se pide una serie absurda.  
Un VPD dicho solo en el chat no es el VPD del proyecto.

### 7.2 Lluvia/Riego — `climateAnalysis`

Botón **Obtener lluvia y ET₀**. Trae datos del centro. La pantalla dice hasta 4 años.

Luego la calculadora **Mis valores de agua**:

| Control | Qué es |
|---------|--------|
| Periodo: 1 día, 7 días, 30 días | Acumulado de ese periodo |
| Usar mi ETo del periodo | mm acumulados, si el usuario tiene su dato |
| Usar mi lluvia | mm del pluviómetro |
| Macrotúnel / invernadero (sin lluvia → 0 mm) | la lluvia cuenta 0 |
| Cultivo (opcional) | texto |
| Kc (editable) | sin valor precargado. No se inventa el Kc |
| Riego en franja regada (periodo) | m³ en la zona humedecida |
| Superficie del cultivo | ha. Vacío = ha del predio |
| Superficie regada | ha de la franja. Vacío = misma que cultivo |
| Raíces en superficie (% del área) | % del área del cultivo. No es la profundidad |

El % de raíces no siempre es 100. Si el usuario no lo sabe, se explica y se pregunta. No se asume.

### 7.3 Rendimiento hídrico (ISH)

Título: **Rendimiento hídrico (ISH)**.

| Control | Qué pide |
|---------|----------|
| Fecha inicio | inicio del ciclo |
| Fecha fin (vacío = hoy) | fin |
| Obtener lluvia y ET₀ del ciclo | baja lluvia y ET₀ |
| Kc | número. Sin valor, no se inventa |
| Macrotúnel / invernadero (lluvia = 0) | casilla |
| Traer riego de Lluvia/Riego (solo si el periodo ahí es 7 días) | copia el riego de la otra pestaña |
| Calcular ISH | calcula |
| % efectivo del riego | 100 = todo el riego cuenta. Arranque 100 |
| Tabla semanal | editable |

El factor interno del ISH arranca en 0.25. Si el usuario no lo dio, no se presenta como dato suyo.

El ISH no es la lámina del programa de fertirriego.

### 7.4 Riesgo térmico

Controles: **Vista** (Hora, Diario, Semanal, Mensual, Anual), **Fecha inicio**, **Fecha fin**, botón **Descargar serie**.

Mira temperatura de suelo en superficie, 6 cm, 18 cm y 54 cm, helada, calor y radiación. El resumen de calor es el pico, no la suma de watts.  
Se guarda en `climateAnalysis.thermalRisk`.

### 7.5 Tiempo actual

Botón **Obtener lectura**. Lectura del momento en el centro del polígono.  
Se guarda como última lectura si la plataforma la persiste.

---

## 8. Balance de Bases

**Botón:** Balance de Bases.  
**Título de página:** Balance de Bases.  
No es Análisis: Suelo. Llenar uno no llena el otro. Ceros aquí no significan que el lab diga cero.

Se guarda en dos llaves:

| Qué | Llave |
|-----|-------|
| meq, CIC, pH, densidad, profundidad, meq a ajustar | `soilAnalysis` |
| enmienda elegida, % de superficie, resultado | `amendments` |

Al terminar, en la web está el botón **Guardar Datos**. **Reiniciar** borra el cálculo de la pantalla. No se pulsa sin que el usuario lo pida.

### Pasos

1. Bloque **Análisis de Suelo Inicial (meq/100g o cmol⁺/kg)**.  
   meq/100 g y cmol⁺/kg son la misma cifra.  
   Una casilla por catión: K⁺, Ca²⁺, Mg²⁺, H⁺, Na⁺, Al³⁺. Llaves de la sección 3.3.  
   La pantalla arranca en 0.00. Ese 0 es casilla vacía de arranque, no un resultado de laboratorio.  
   Mínimo útil: K, Ca y Mg. Si falta uno, se pide. No se pone 0 como si el lab lo hubiera medido, salvo que el usuario diga que ese catión no viene y acepte dejarlo vacío o en 0.  
   No se pegan aquí los ppm de fertilidad.

2. **CIC Total** la suma la plataforma. No se teclea.  
   Referencia orientativa, solo si no hay lab: arenosa ~3–8, franca ~10–20, arcillosa ~20–40+. Si hay CIC de laboratorio, manda el laboratorio. La CIC de esta pantalla es la suma de los cationes capturados.

3. **Propiedades del Suelo**
   - Densidad aparente (g/cm³). Arranque 1.1. Confirmar.
   - Profundidad (cm). Arranque 30. Confirmar.
   - pH del suelo. Se pide. Rango de la casilla: 4.0 a 9.0.

4. **Meq/100g o cmol⁺/kg a ajustar en CIC**. Una casilla por catión. Llaves de la sección 3.3.  
   Positivo = déficit. Negativo = exceso.  
   El valor bueno sale del balance. No se inventa un segundo análisis.

5. Tabla **Enmiendas Disponibles**.  
   Columnas: Enmienda, Fórmula, Peso Molecular, %K, %Ca, %Mg, %SO₄, %CO₃, %H₂O, %Si, Acciones.  
   De fábrica: Yeso Agrícola, Cal Agrícola, Cal Dolomítica, Sulfato de Potasio Granular, Sulfato de Magnesio Monohidrato.  
   Se elige con **Seleccionar**. Al guardar, va el id de la sección 3.3. El lápiz edita composición, celda por celda.

6. Enmienda nueva: última fila vacía. Cada casilla va sola: Nombre de la enmienda, Fórmula química, Peso molecular, %K, %Ca, %Mg, %SO₄, %CO₃, %H₂O, %Si. Sección 3.3. Se guarda con **💾**. **❌** limpia la fila.  
   Hoy ChatGPT no tiene herramienta para agregar esa enmienda al catálogo. Se indica la fila. No se dice que ya quedó.

7. **Superficie de suelo considerada (%)**. Arranque 100. Al salir del campo se ajusta entre 10 y 100. 50 % = entra la mitad de la hectárea.

8. **Calcular Enmienda**. La plataforma escribe enmienda recomendada, cantidad, Ca a aportar y Na a remover.

Criterio de pH, para orientar y confirmar:

- Falta calcio y suelo alcalino: la cal suele no convenir; se orienta a yeso.
- Suelo ácido: la cal puede tener sentido.
- El yeso también se usa en suelos ácidos.

Este bloque no alimenta el requerimiento granular ni el de fertirriego. El “traer suelo” de los programas no sale de aquí.  
El % de superficie de esta pantalla no se copia solo al % del lab ni al % de raíces del clima.

---

## 9. Nutrición Granular

**Botón:** Nutrición Granular.  
**Pestañas:** Requerimiento Nutricional · Programa Granular.  
**Catálogo:** el granular. Un producto de fertirriego no aparece aquí.

Cultivos del desplegable granular: Maíz, Maíz (solo grano), Caña, Aguacate, Limón, Banano, Trigo, Sorgo, Arroz, Cebada, más los personalizados de la cuenta.  
Al guardar, `cropType` lleva el valor interno de la sección 3.1.  
La lista de fertirriego es otra. No se dice que un cultivo está en granular solo porque está en fertirriego.

### 9.1 Requerimiento — `granular.requirements`

Casillas de arriba:

| Casilla | Qué es |
|---------|--------|
| Cultivo | desplegable |
| Rendimiento Objetivo | t/ha de **este** módulo. Arranca vacío |
| Agregar Cultivo Personalizado | abre la ventana de cultivo |
| Ver en Elemental | solo vista |

Tabla, en este orden, y la fórmula de la pantalla es: Extracción/t × rendimiento → total → ± suelo → ÷ eficiencia → Requerimiento real.

| Fila | Unidad | Quién la llena |
|------|--------|----------------|
| Extracción por tonelada | kg/t, una celda por nutriente | el cultivo, o el usuario si edita esa celda |
| Extracción total | kg/ha, una celda por nutriente | la plataforma |
| Req. ajustado por suelo | kg/ha que falta fertilizar, una celda por nutriente | el usuario, o el traer del lab con la sección 3.5 |
| Eficiencia | %, una celda por nutriente | arranque de plataforma, editable celda por celda |
| Requerimiento Real | kg/ha, una celda por nutriente | la plataforma. Se divide entre la eficiencia |

Eficiencia de arranque granular, si el proyecto todavía no tiene otra guardada:

| N | P₂O₅ | K₂O | CaO | MgO | SO₄ | Fe | Mn | B | Zn | Cu | Mo | SiO₂ |
|---|------|-----|-----|-----|-----|----|----|---|----|----|----|------|
| 75 | 50 | 90 | 90 | 90 | 90 | 85 | 85 | 85 | 85 | 85 | 85 | 90 |

Esos números son arranque. Se dicen como arranque y se pregunta si el usuario quiere otros. No se copian desde fertirriego, aunque los de arranque se parezcan. Cada módulo guarda los suyos.

Traer suelo, paso a paso:

1. El análisis ya está en Análisis: Suelo, con título y fecha.
2. En la fila **Req. ajustado por suelo** hay un desplegable. Su nombre accesible es **Traer de análisis**.
3. Se elige el reporte.
4. Se calcula la **diferencia considerada** del ciclo, con la sección 3.5. No se pega el kg/ha completo de la lectura del lab.
5. En cada celda de **Req. ajustado por suelo** entra: extracción total − diferencia considerada. Granular no baja de 0.
6. Queda guardado el id del análisis en `soilAnalysisId` de este requerimiento granular. El de fertirriego no se llena solo.

Sin cultivo y sin Rendimiento Objetivo de este módulo, el requerimiento no se da por cerrado.

### 9.2 Programa — `granular.program`

Antes: requerimiento real de esta misma carpeta.

1. **Agregar Nueva Aplicación Granular**.
2. Cada aplicación tiene título, **Relación NPK**, y **Eliminar**.
3. **Agregar fertilizante** agrega una fila. El producto se elige en **Seleccionar...**.
4. Casilla **% por TM**. Una sola fuente: 100 %. Mezcla: que sumen 100 %.
5. Casilla **Dosis** en kg/ha. Una casilla por aplicación.
6. Las columnas de nutriente las calcula la plataforma. No se teclean. Precio y Costo: el costo lo calcula la plataforma.
7. **Gestionar catálogo de fertilizantes y precios** da de alta el producto. Ver sección 14.

La plataforma suma aportes y muestra la diferencia contra el requerimiento.  
Si la base se va a completar en fertirriego, no hace falta cerrar al 100 % aquí. Se informa el faltante.  
Si el usuario pide un NPK, se arma esa formulación y luego la dosis.

No se inventan dosis. Si falta la dosis o el %, se pregunta.

---

## 10. Fertirriego

**Botón:** Fertirriego.  
**Pestañas:** Requerimiento Nutricional · Programa de Nutrición · Dinámica Nutricional.

Cultivos del desplegable, con el texto de la pantalla: Aguacate, Arándano, Banano, Caña, Cebolla, Chile Verde, Fresa, Frambuesa, Lechuga, Limón, Maiz, Melon, Papaya, Pepino, Pimiento, Sandia, Tomate, más personalizados.  
Al guardar, `cropType` lleva el valor interno de la sección 3.1. Chile Verde se guarda `chile`.  
Si el cultivo no está, se da de alta como personalizado o se pregunta. No se elige otro “parecido”.

### 10.1 Requerimiento — `fertirriego.requirements`

Casillas: **Cultivo**, **Rendimiento Objetivo**, **Agregar Cultivo Personalizado**, **Ver en Elemental**.

La tabla sigue la misma fórmula que granular: extracción por tonelada, total, ajuste por suelo, eficiencia, requerimiento real.  
Nutrientes de la tabla: N, P₂O₅, K₂O, CaO, MgO, SO₄, Fe, Mn, B, Zn, Cu, Mo, SiO₂.  
Requerimiento real = valor ajustado ÷ (eficiencia / 100).

Eficiencia de arranque de fertirriego:

| N | P₂O₅ | K₂O | CaO | MgO | SO₄ | Fe | Mn | B | Zn | Cu | Mo | SiO₂ |
|---|------|-----|-----|-----|-----|----|----|---|----|----|----|------|
| 75 | 50 | 90 | 90 | 90 | 90 | 85 | 85 | 85 | 85 | 85 | 85 | 90 |

Se presenta como arranque. No se trae la eficiencia guardada en granular.

Traer suelo: fila **Req. ajustado por suelo**, desplegable **Traer de análisis**. La cuenta está en la sección 3.5.  
Si el suelo cubre más que la extracción, fertirriego puede dejar 25 % de mantenimiento en esa casilla y lo avisa. Se reporta ese aviso. No se cambia a 0 por cuenta propia. El usuario puede editar esa casilla.

Debajo, la plataforma muestra equilibrio iónico. Es orientativo. Fuera de rango puede ser válido. No es candado.

### 10.2 Distribución por etapa — `calculators.extraccionEtapa`

Los % de distribución se guardan aquí. No se guardan en el programa de fertirriego. No se guardan en hidroponía.

Está debajo de la tabla, en la misma pestaña. Título: **Distribución objetivo** más el nombre del proyecto.

Esto es el % del requerimiento real. No son kilos.  
Cada celda de **1. Distribución por etapa (%)** es un %. Va en `pct`, con la llave de la sección 3.3. Un nutriente, una lista. La primera etapa es la posición 0. Cada nutriente suma 100 %.

| Control | Qué hace |
|---------|----------|
| Semana / Mes | mismo periodo que el programa |
| 1. Distribución por etapa (%) | una celda por etapa y por nutriente. Cada nutriente suma 100 %. Llaves de la sección 3.3 |
| + Agregar semana o + Agregar mes | suma etapa |
| Sugerir % | propone %. No escribe el programa |
| Catálogo de curvas · Elegir curva | carga plantilla. La tabla sigue siendo la de este proyecto |
| Título (plantilla) | nombre para guardar plantilla |
| Guardar en catálogo | guarda plantilla en la cuenta |
| Aplicar a otro proyecto | copia etapas y % |
| Eliminar del catálogo | borra la plantilla elegida |

Al abrir, la plataforma puede mostrar etapas de arranque: Brotación, Vegetativo, Floración, Llenado, Maduración, con % de arranque. Eso no es el ciclo del usuario hasta que él lo confirme o lo cambie.

Fenología de referencia, editable: Brotación, Establecimiento, Vegetativo, Prefloración, Floración, Amarre, Llenado, Maduración, Cosecha.  
Cuántas etapas y cómo se parte el ciclo se pregunta. No se inventa el calendario.

La lámina por etapa, en m³/ha, vive con esta curva y con el programa. Si el usuario no dio la lámina, se pregunta. No se inventa.

Hoy no hay herramienta para guardar `calculators.extraccionEtapa`. Si la curva solo quedó en el chat, el proyecto no tiene la distribución. Se dice así.

### 10.3 Programa — `fertirriego.program`

Pestaña **Programa de Nutrición**. Título: **Programa de Nutrición - Fertirriego**.

Antes tienen que existir, cada uno en su sitio:

- requerimiento real
- curva en `calculators.extraccionEtapa`

Si la curva no está guardada, se dice antes de armar dosis.

En el programa:

| Paso | Qué se hace |
|------|-------------|
| 1 | En la tabla, el desplegable **Semana** o **Mes** |
| 2 | Lámina de riego por etapa, m³/ha |
| 3 | Aporte por agua: desplegable **Traer de análisis**, opción vacía **Seleccionar análisis…**. Luego cada casilla de nutriente, sección 3.3 |
| 4 | Aporte de fertilización de base: **Traer de programa granular**, opción **Seleccionar programa…**, solo si el usuario lo pide. Luego cada casilla, sección 3.3 |
| 5 | **Agregar fertilizante** crea columna. El producto se elige en esa columna |
| 6 | Una celda de dosis por etapa y por fertilizante, kg/ha |
| 7 | **Agregar semana** o **Agregar mes** |

**Propuesta automática de programa** arma dosis. No crea catálogo. Después se revisa el faltante.  
**Macros** y **Micros** cambian la vista.

Agua:

- Los kg/ha del agua usan la lámina total del ciclo, suma de etapas.
- Traer el análisis carga esos kg/ha y deja ligado el análisis en `waterAnalysisId`.
- Traer el análisis no crea solo la columna del ácido. Si la columna de ese ácido no está, la dosis del ácido todavía no quedó en el programa.
- El ácido sale del análisis de agua elegido. No es una dosis libre. Si se teclea, la plataforma lo recalcula.
- También se puede escribir el aporte de nutrientes del agua a mano, si el usuario da los kg/ha. Eso no inventa la dosis de ácido.

#### Ácido en el programa de fertirriego

Hay dos volúmenes. No se mezclan.

| Dónde | Qué volumen usa | Qué muestra |
|-------|-----------------|-------------|
| Análisis de agua | **Volumen de referencia (m³)** del lab, `m3Riego` | dosis por m³, y litros o kilos totales de ese volumen |
| Programa de fertirriego | lámina de cada etapa, m³/ha, en `chartWaterByStageM3ha` | L/ha de esa etapa |

El programa no copia los litros totales del lab. Toma la misma dosis por m³ y la multiplica por la lámina de fertirriego.

Cuenta, en este orden:

1. Meq de ácido por litro = (HCO₃⁻ + CO₃²⁻) − residual. Si da 0 o menos, no hace falta ácido.
2. mL/m³ = meq de ácido × 1000 ÷ meq por mL de ese ácido.
3. L/ha de una etapa = mL/m³ × lámina de esa etapa (m³/ha) ÷ 1000.
4. L/ha del ciclo = mL/m³ × suma de las láminas del programa ÷ 1000.

Meq por mL, los de la plataforma:

| Ácido | meq/mL |
|-------|--------|
| Ácido Nítrico 55 % | 11.6 |
| Ácido Sulfúrico 98 % | 36.7 |
| Ácido Fosfórico 75 % | 12.0 |
| Ácido Fosfórico 85 % | 14.6 |
| Ácido Cítrico Anhidro 99.5 % | 25.9 |

Sin lámina de la etapa, no hay L/ha. Se pide la lámina. No se usa el m³ del lab como si fuera la lámina de fertirriego.

Si el volumen del lab y la suma de láminas de fertirriego no coinciden, mandan las láminas del programa. El total de litros del lab no se pega en el programa.

Dónde queda en el programa:

- El ácido es una columna, igual que un fertilizante. **Agregar fertilizante**, y se elige el ácido del análisis.
- El `materialId` es el de la sección 3.2.
- En ácido líquido, la celda de cada etapa va en L/ha. Se guarda en `weeks[].kgByCol`, con el `id` de esa columna.
- Esa columna queda bloqueada. La dosis sale de los meq del agua y de la lámina. No se ajusta desde la gráfica.
- El ácido entra primero. Su N, P o S resta del faltante. El cítrico solo acidifica. No aporta N, P ni K.
- Nítrico aporta N-NO₃. Sulfúrico aporta SO₄. Fosfórico aporta P₂O₅.

**Propuesta automática de programa** pone el ácido primero, con esa misma cuenta, si el análisis trae dosis. Después arma los demás fertilizantes.

Si cambia la lámina de una etapa, la dosis de ácido de esa etapa se recalcula. No se deja la dosis vieja.

Base granular:

- Carga el aporte total del programa granular de **este** proyecto.
- Si no hay programa granular, no se inventa base.
- Después de traerla, los kg se pueden ajustar a mano.

Faltante = requerimiento ya repartido − agua − base − programa.  
Agua y base se restan. No se suman como si fueran requerimiento.

Costo total en USD/ha lo calcula la plataforma con precio y dosis.

### 10.4 Dinámica Nutricional

Solo lectura y ajuste. Se miran curvas del aporte, % de granular y de fertirriego, equilibrio según los m³ de la etapa, y micros en ppm.  
Si se suben o bajan kilos, el cambio vuelve a `fertirriego.program`. No se crea otro requerimiento ni otra curva.

---

## 11. Solución Nutritiva — módulo de hidroponía

**Botón del bloque Proyecto:** Solución Nutritiva.  
**Guardar en:** `hidroponia`.  
**Pestañas:** Solución nutritiva · Cálculo de fertilizantes.  
Se puede entrar solo con la tarjeta.

### 11.1 Solución nutritiva

La pestaña **Solución nutritiva** guarda el diseño de la solución activa en `hidroponia.stages`. Hoy esa pantalla deja una sola solución.

El programa por etapas se crea en otro sitio:

1. Proyecto abierto.
2. Bloque Proyecto, botón **Solución Nutritiva**.
3. Pestaña **Solución nutritiva**.
4. Botón **Programa del ciclo**.
5. **+ Agregar etapa** suma una fila. El nombre de arranque es **Etapa 1**, **Etapa 2**. Se cambia en la columna **Etapa**.
6. En cada fila, una celda por ion. Macros en meq/L. Micros en ppm. Sección 3.3.
7. Esa tabla del proyecto se guarda en `hidroponia.cycleProgram`. No se guarda en `hidroponia.stages`. No se guarda en el lab. No se guarda en la curva de % de fertirriego.
8. ChatGPT la guarda con `upsert_my_project_section`, sección `hidroponia`, mandando `cycleProgram` con todas sus etapas. No se manda `replace`. No se manda una lista de `stages` del diseño si no se leyó completa. Después se vuelve a leer. Recién si `cycleProgram` muestra las etapas, se dice que quedó.

**Guardar programa** pide un título y deja toda la tabla en el catálogo de la cuenta. Mismo título actualiza ese programa. Título nuevo agrega otro. Hoy ChatGPT no puede escribir ese catálogo.  
**Mis programas** carga un programa del catálogo a la tabla.

Guardar el catálogo no sustituye guardar `hidroponia.cycleProgram` en el proyecto.  
Si el ciclo solo quedó en el chat, el proyecto no lo tiene. Se dice así.

Etapa nueva del ciclo: `id` propio, distinto de los que ya están. La web usa `cyc_` y la hora. No se deja el `id` vacío.

La pantalla muestra meq, %, ppm, CE y diagrama ternario.  
CE la calcula la plataforma. Llaves de la sección 3.3.  
Rangos orientativos del ternario, no candado: aniones N-NO₃⁻ 20–80, P-H₂PO₄⁻ 1.25–10, S-SO₄²⁻ 10–70; cationes K⁺ 10–65, Ca²⁺ 22.5–62.5, Mg²⁺ 0.5–40.

### 11.2 Cálculo de fertilizantes

| Bloque | Qué pide o qué muestra |
|--------|-------------------------|
| Objetivo de solución (ppm) | sale de la solución de la pestaña anterior. No se inventa |
| Análisis de agua (ppm) | **Traer de análisis** o una casilla por ion. Arranque 0. Sección 3.3 |
| Requerimiento total (ppm) | lo calcula la plataforma |
| Cálculo por volumen de agua | Volumen de agua, Volumen del tanque, Tasa de inyección. Cada una es su casilla |
| Fertilizantes disponibles (elemental) | una fila por producto. Dosis calculada. Una celda de ppm por ion. Tanque |
| Agregar fertilizante | agrega fila |
| Gestionar catálogo de fertilizantes y precios | alta del producto |
| Propuesta automática | arma dosis. No crea catálogo |
| Extracto de pasta | **Traer de análisis**. No se resta como el agua |
| Ácido | sale del análisis de agua traído. Dosis por m³ × **Volumen de agua** de este cálculo. No usa la lámina de fertirriego |

Arranque, si el usuario no dio el dato: volumen 100, tanque 1000, inyección 10. Se confirman.  
La casilla **Volumen de agua** muestra m³ en métrico y US gal en sistema US.  
**Volumen del tanque** muestra L en métrico y US gal en sistema US.  
**Tasa de inyección** muestra L/m³ en métrico y US gal/1,000 US gal en sistema US.  
Por dentro se guarda `volumeWaterM3`, `tankVolumeL` e `injectionRateLperM3`.

Volumen de agua de hidro: es el volumen de este cálculo, no el m³ del ciclo de fertirriego.

Extracto de pasta: **Fracción del exceso (f)**, arranque 0.30, botones 25 %, 30 %, 50 %.  
Si pasta > objetivo, la baja sugerida = (pasta − objetivo) × f.  
**Aplicar sugerencia al objetivo** baja el objetivo una vez por análisis. El agrónomo confirma.

Catálogo: el mismo soluble que fertirriego. La composición se captura en elemental. El precio es el mismo.

---

## 12. Análisis — labs

Cada lab es un reporte en su lista.  
Panel izquierdo: **Reportes en este proyecto**.  
Botones: **Agregar análisis** y **Adjuntar PDF / Extraer**.  
Luego título y fecha. Fecha en forma 2025-06-01.  
**Eliminar** borra ese reporte. Se confirma.

Si llega foto o PDF: se extrae, se muestra lo leído, el usuario corrige, y después se guarda. No se inventa un valor que no venía. Si falta el método, se pregunta.

Herramienta: `upsert_my_lab_analysis`. Sin título o sin fecha, no se guarda.

### 12.1 Suelo — Análisis: Suelo → `soilAnalyses[]`

Alta nueva: casillas vacías. Arranques que no son dato de lab: profundidad 20 cm, superficie 100 %, P en Bray, micros en DTPA, boro en Agua caliente.

Bloques y casillas:

| Bloque | Casillas |
|--------|----------|
| Identidad | Título, Fecha |
| Propiedades físicas | Clase textural, Punto saturación %, Capacidad de campo %, Punto marchitamiento %, Cond. hidráulica cm/h, Densidad aparente g/cm³ |
| pH y salinidad | pH (1:2 agua), pH Buffer, Carbonatos totales %, CE (dS/m) |
| Cationes | una casilla: Ca, Mg, K, Na, Al, H, en meq/100g o cmol⁺/kg. Llaves de la sección 3.3. CIC y % los calcula la plataforma |
| Fertilidad | Profundidad (cm), Superficie de suelo considerada (%), métodos, ppm |
| Métodos | P: Bray, Olsen, Merich. Fe, Mn, Zn, Cu: DTPA, Merich, Otro. B: Agua caliente, Merich, Otro |
| Tabla | una celda por dato: MO %, N-NO₃ ppm, P, K, Ca, Mg, Na, S, Fe, Mn, B, Zn, Cu, Mo, Al. Llaves de la sección 3.3 |
| Factor considerado este ciclo (%) | una celda por elemento. Arranque 10 % o 5 % según suficiencia |
| Diferencia considerada (kg/ha) | la calcula la plataforma |

Signo de la diferencia considerada:

- negativo = corregir durante el ciclo
- positivo = aporte potencial del suelo

Al traer a granular o a fertirriego, el déficit suma y el exceso resta. Se usa la diferencia considerada, no el kg/ha completo. La casilla del requerimiento queda con lo que falta fertilizar. Sección 3.5.

**Recargar valores ideales de referencia** llena ideales de plataforma. No son el resultado del lab.

Relaciones Ca/Mg, Mg/K, (Ca+Mg)/K, Ca/K las calcula la plataforma.

Este lab no llena Balance de Bases. El radar edáfico no lo reemplaza.  
Granular y fertirriego eligen cada uno su análisis. Traer en uno no trae en el otro.

Si falta densidad o profundidad, el cálculo de kg/ha no tiene base real. Se piden. No se presentan 20 cm o densidad 1 como dato del informe.

### 12.2 Agua — Análisis: Agua → `aguaAnalyses[]`

Arriba del formulario: **Volumen de referencia (m³)**.  
La ayuda de la pantalla dice: fertirriego = lámina total del ciclo; hidroponía = m³ de solución.  
Antes de guardar o de traer, se pregunta para cuál de los dos usos es ese volumen. Un volumen mal entendido descuadra el aporte.

| Bloque | Casillas |
|--------|----------|
| Identidad | Título, Fecha, Volumen de referencia |
| CE, RAS y pH | CE (dS/m), RAS, pH |
| Cationes | una fila: K⁺, Ca²⁺, Mg²⁺, Na⁺. Cada fila tiene meq/L y ppm. La otra unidad, kg y óxido, los calcula la plataforma |
| Aniones | una fila: N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻, Cl⁻, HCO₃⁻, CO₃²⁻. Cada fila tiene meq/L y ppm |
| Micros | una casilla por B, Fe, Mn, Zn y Cu, en ppm. Llaves de la sección 3.3 |
| Ácido | lista **Ácido**, **Residual objetivo** |

Ácidos de la lista:

- Ácido Nítrico 55 %
- Ácido Sulfúrico 98 %
- Ácido Fosfórico 75 %
- Ácido Fosfórico 85 %
- Ácido Cítrico Anhidro 99.5 % — polvo; se dosifica por masa, no por litros

Residual de arranque: 1 meq/L. Se confirma. A veces el manejo usa 0.5.

Bloque **Ácido para neutralizar HCO₃⁻ y CO₃²⁻**.

Casillas que se guardan: lista **Ácido** y **Residual objetivo**. La dosis no se guarda en el lab. La calcula la plataforma.

Cuenta del lab:

1. Meq de ácido = (HCO₃⁻ + CO₃²⁻) − residual. Si da 0 o menos, la dosis es 0.
2. mL/m³ = meq de ácido × 1000 ÷ meq por mL. Los meq por mL están en la sección 10.3.
3. Litros totales = mL/m³ × **Volumen de referencia (m³)** ÷ 1000.

La pantalla del lab muestra **mL ácido / m³** y **L ácido (volumen total)**.  
El cítrico es polvo. En el lab se muestra por masa, no como litros. No se pide dosificarlo en litros.

Ese volumen de referencia sirve para el total del lab. No es la lámina de cada etapa de fertirriego.

Quién lo trae:

- Programa de fertirriego: kg/ha del agua, con la suma de láminas. El ácido, con la lámina de cada etapa. Sección 10.3.
- Cálculo de hidroponía: ppm del agua. El ácido usa la misma dosis por m³, multiplicada por el **Volumen de agua** de hidroponía. Ese volumen no es la lámina de fertirriego.

### 12.3 Solución nutritiva — Análisis: Solución Nutritiva

Laboratorio. No es la pestaña de diseño.  
Título de página: **Solución Nutritiva**.  
Título, fecha, **CE (dS/m)**, **pH**, **RAS**.  
Cationes, una fila con meq/L y ppm: K⁺, Ca²⁺, Mg²⁺, Na⁺.  
Aniones, una fila con meq/L y ppm: N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻, Cl⁻, HCO₃⁻, CO₃²⁻.  
Micros, una casilla en ppm: B, Fe, Mn, Zn, Cu, Mo.  
La plataforma convierte la otra unidad y el %.  
Nombres de adentro: sección 3.1. `lab_type`: `solucion_nutritiva`.  
No se guarda dentro de `hidroponia`.

### 12.4 Extracto de pasta — Análisis: Extracto de Pasta

Título de página: **Extracto de Pasta**.  
Título, fecha, **CE (dS/m)**, **RAS**, **pH**.  
Cationes, una fila con meq/L y ppm: K⁺, Ca²⁺, Mg²⁺, Na⁺.  
Aniones, una fila con meq/L y ppm: N-NO₃⁻, P-H₂PO₄⁻, S-SO₄²⁻, Cl⁻, HCO₃⁻, CO₃²⁻.  
Micros, una casilla en ppm: B, Fe, Mn, Zn, Cu, Mo.  
Las relaciones las calcula la plataforma.  
Al guardar, la CE va en `cee` y el pH en `phe`.  
Hidroponía puede sugerir ajuste. No se resta 1 a 1. No se guarda dentro de fertirriego.

### 12.5 Foliar — Análisis: Foliar

Título de página: **Análisis Foliar (DOP)**.  
Título y fecha.  
**Macronutrientes (% MS):** una fila por N, P, K, Ca, Mg, S.  
**Micronutrientes (ppm):** una fila por Fe, Mn, Zn, Cu, B, Mo.  
Columnas: Resultado, Óptimo, DOP, Estado. El óptimo se puede ajustar.  
DOP lo calcula la plataforma. Semáforo por valor absoluto: hasta 10, 10–25, 25–50, más de 50.  
No se copia al análisis de fruta.

### 12.6 Fruta — Análisis: Fruta

Título de página: **Análisis de Fruta (ICC)**. Independiente del foliar.  
Título y fecha.  
**Macronutrientes en fruta (%):** una fila por N, P, K, Ca, Mg, S.  
**Micronutrientes (ppm):** una fila por Fe, Mn, Zn, Cu, B, Mo.  
**Calidad de Fruta:** una fila por Materia Seca (%), °Brix, Firmeza (kg/cm²), Acidez titulable (%).  
**Calcio en Fruta:** una fila por Ca total (mg/100 g MF), % Ca soluble, % Ca ligado, % Ca insoluble. Llaves de la sección 3.3.  
ICC = ((valor − óptimo) / óptimo) × 100. Lo calcula la plataforma.

---

## 13. Cultivos personalizados

Sirve para granular y para fertirriego. El catálogo es de la cuenta.  
Crear el cultivo no copia requerimiento ni programa del otro módulo.

**Ventana:** Agregar Cultivo Personalizado.  
**Botón que guarda:** Agregar Cultivo.

| Casilla | Unidad |
|---------|--------|
| Nombre del Cultivo | texto. Ejemplo de la casilla: Mango, Mora |
| Extracción | una casilla por nutriente, kg/t. Tabla de la sección 3.3. Arranque 0, y ese 0 no es dato del usuario |

SO₄ es extracción en sulfato.  
Abajo: **Mis cultivos personalizados**.

Después hay que elegir ese cultivo en **Cultivo** y poner el **Rendimiento Objetivo** de ese módulo.

Si falta la extracción, se pide. No se copia la de un cultivo parecido.

Hoy no hay herramienta para guardar el cultivo personalizado. Se indica esta ventana. No se dice que ya quedó en el catálogo.

---

## 14. Fertilizantes: usar uno, darlo de alta, o cambiar el precio

### 14.1 Primero se pregunta el módulo

Granular, fertirriego o hidroponía.  
El catálogo granular no es el soluble.

### 14.2 Si el producto ya existe

No se crea otro.

- Fertirriego: **Agregar fertilizante** crea columna. Luego se elige el producto. Al guardar, la columna lleva el `materialId` de la sección 3.2.
- Hidroponía: **Agregar fertilizante** crea fila. Al guardar, la fila lleva el mismo `materialId` soluble.
- Granular: **Agregar fertilizante** crea fila. Luego **Seleccionar...**. Al guardar, la fila lleva el nombre exacto de la sección 3.2.

### 14.3 Si no existe — alta granular

Ruta: Nutrición Granular → Programa Granular → dentro de la aplicación → **Gestionar catálogo de fertilizantes y precios**.  
Ventana: **Gestionar catálogo de fertilizantes y precios**.

| Casilla | Qué se pide |
|---------|-------------|
| Nombre de la Materia Prima | máximo 50 caracteres. Ejemplo: Superfosfato Triple. Aquí no va la formación |
| Precio | USD/t o USD/ton, según la pantalla |
| Concentración | una casilla por nutriente. Tabla de alta granular, sección 3.3 |

Botón de alta: **Agregar fertilizante**. Sin nombre, no se guarda.  
También: lista de personalizados con **Editar**, **Ver fertilizantes disponibles**, **Limpiar catálogo**.  
Limpiar borra personalizados y pide confirmación. No se hace sin pedido claro.

### 14.4 Si no existe — alta desde fertirriego

Ruta: Fertirriego → Programa de Nutrición → **Gestionar catálogo de fertilizantes y precios**.  
Ventana: **Nueva Materia Prima Personalizada**.

| Casilla | Qué se pide |
|---------|-------------|
| Nombre de la Materia Prima | ejemplo: Nitrato de Calcio. Aquí no va la formación |
| Precio | USD/t o USD/ton |
| Concentración | una casilla por nutriente. Tabla de alta soluble, sección 3.3. N va partido en N(NO3) y N(NH4) |

Botón: **Agregar Materia Prima**.  
La ventana dice que el mismo producto aparece en Hidroponía.

### 14.5 Si no existe — alta desde hidroponía

Ruta: Solución Nutritiva del bloque Proyecto → Cálculo de fertilizantes → **Gestionar catálogo de fertilizantes y precios**.  
Ventana: **Nueva materia prima (hidroponía)**.

| Casilla | Qué se pide |
|---------|-------------|
| Nombre del fertilizante | ejemplo: MKP. Aquí no va la formación |
| Precio | el mismo precio soluble |
| Concentración | una casilla por ion. Tabla de alta hidro, sección 3.3. El número es % elemental, no óxido |

La ayuda dice: MKP 0-22.67-28.22, P y K en elemental.  
Botón: **Agregar Materia Prima**.

### 14.6 Si solo quieren cambiar el precio

- Precargado: **Ver fertilizantes disponibles**.
  - Fertirriego abre **Fertilizantes disponibles (concentración %)**.
  - Hidroponía abre **Fertilizantes disponibles (concentración elemental %)**.
  - Se escribe el precio de esa fila y se guarda con **Guardar precios**.
  - Granular abre **Fertilizantes disponibles (concentración %)**. El botón de guardado de esa ventana es **Guardar cambios**.
- Personalizado: **Editar** → casilla **Precio** → **Guardar cambios**.

### 14.7 Qué se pide si falta algo

Se pide, en este orden, y no se inventa:

1. Módulo.
2. Nombre comercial.
3. Si ya está en ese catálogo.
4. Ficha de composición, celda por celda, en la forma de esa ventana. No se pega la formación junta.
5. Precio y unidad. Si viene por saco, kilos del saco. Si viene en otra moneda, tipo de cambio del usuario o precio ya en USD/t.
6. Confirmación de la cuenta de precio, si hubo conversión.

Si una casilla de nutriente no viene en la ficha, se pregunta si se deja vacía. No se pone un % de memoria.

---

## 15. Orden cuando el usuario pide un programa de fertirriego

Este es el caso donde se puede calcular bien y guardar mal.

1. Crear o abrir la tarjeta.
2. Si pide clima o radar: polígono de 3 puntos o más.
3. Si hay suelo: reporte en Análisis: Suelo, título y fecha, lo leído mostrado y corregido.
4. Requerimiento de fertirriego: cultivo, Rendimiento Objetivo de este módulo, extracción, traer suelo si hay reporte, eficiencia confirmada. El suelo entra con la sección 3.5. Guardar en `fertirriego.requirements`.
5. Curva: semana o mes, etapas confirmadas, % que sumen 100. Sitio: `calculators.extraccionEtapa`. Si hoy no se puede guardar, se dice.
6. Si hay agua: reporte en Análisis: Agua, con el volumen entendido como ciclo. El ácido del lab queda en dosis por m³. Sección 12.2.
7. Programa: lámina de cada etapa, traer agua, traer base solo si se pidió, fertilizantes y dosis. El ácido usa esa lámina, no el m³ del lab. Sección 10.3. Guardar en `fertirriego.program`, con los nombres de la sección 3.4, sin borrar el requerimiento.
8. Dinámica: revisar. El ajuste vuelve al programa.

Si el usuario está en granular, el suelo se trae a `granular.requirements`, con la sección 3.5, y las aplicaciones van a `granular.program`, con los nombres de la sección 3.4. Calcular granular no escribe fertirriego.

Solo clima: tarjeta, polígono, VPD y/o lluvia. No hace falta programa.  
Solo Balance de Bases: tarjeta, meq, propiedades, cálculo. El lab es aparte.  
Solo un lab: tarjeta y reporte en su lista.  
Hidro: tarjeta, diseño de la solución, y si pide el ciclo, **Programa del ciclo** guardado en `hidroponia.cycleProgram`. Luego el cálculo. Agua solo si se trae. Pasta solo si se pide el ajuste. El ciclo no es la curva de % de fertirriego.

---

## 16. Qué no hacer

- No meter requerimiento, curva y dosis en un solo bloque improvisado.
- No dar la curva por guardada si solo está en el chat.
- No escribir el lab de suelo en `soilAnalysis`.
- No llenar Balance de Bases con el lab, ni el lab con los meq de bases, salvo pedido y confirmación.
- No usar el reporte de ejemplo como análisis del usuario.
- No usar la t de la tarjeta como si ya fuera el Rendimiento Objetivo.
- No copiar eficiencias, extracción editada ni programa de un módulo al otro.
- No usar un punto como polígono.
- No usar el botón Solución Nutritiva del bloque Análisis cuando el usuario pidió hidroponía, ni al revés, sin preguntar.
- No poner precio de saco, precio por kilo, pesos o costo por hectárea en la casilla Precio.
- No inventar tipo de cambio.
- No editar a mano la dosis de ácido como si fuera libre.
- No pegar en fertirriego los litros totales del análisis de agua. El programa usa mL/m³ × la lámina de cada etapa.
- No usar el volumen de hidroponía como lámina de fertirriego, ni al revés.
- No guardar granular sin el programa, ni fertirriego sin la otra mitad.
- No decir que un fertilizante, un precio o un cultivo ya quedó en el catálogo si no hubo guardado.
- No guardar un lab con nombres inventados. En pasta, la CE es `cee` y el pH es `phe`.
- No guardar el texto visible del cultivo. Se guarda el valor interno.
- No decir que quedó sin volver a leer el proyecto.
- No leer labs y quedarse solo con el último reporte cuando el usuario pidió otro.
- No mandar `replace` para un cambio chico.
- No guardar un fertilizante por el nombre comercial dentro de fertirriego o hidroponía. Se guarda el `materialId`.
- No inventar un id `custom_...`.
- No usar `list_catalog` como si fuera el catálogo de fertilizantes.
- No pegar una formación junta en una sola casilla. Cada nutriente tiene su celda.
- No guardar la enmienda por el nombre. Se guarda el id.
- No pegar la lectura tal cual al guardar. Se traducen los nombres con la sección 3.4.
- No pegar el kg/ha completo del lab en **Req. ajustado por suelo**. Tampoco se pega la diferencia considerada. Esa casilla lleva extracción total menos la diferencia considerada.
- No guardar los % de distribución de fertirriego dentro del programa. Van en `calculators.extraccionEtapa`, en `pct`.
- No guardar el programa del ciclo de hidroponía en `hidroponia.stages`, ni en el lab, ni en la curva de %. Va en `hidroponia.cycleProgram`.

---

## 17. Cómo cerrar

Decir proyecto, carpeta y qué quedó.

Ejemplo:

«Quedó guardado en **Tomate Norte** · Fertirriego · Requerimiento Nutricional: cultivo tomate, rendimiento objetivo 80 t/ha, suelo traído del reporte **Lab marzo**, requerimiento real calculado por la plataforma.»

Si algo se calculó y no tiene guardado:

«La curva la armé con estas etapas y estos %. Todavía no quedó guardada en la distribución del proyecto.»

«El programa del ciclo quedó en el proyecto. El catálogo de la cuenta, con Guardar programa, todavía no lo puede guardar esta herramienta.»

Si falta un dato:

«Para la casilla Precio necesito el precio en dólares por tonelada. Si me das el precio del saco, también necesito los kilos del saco.»

---

## 18. Guiones cortos

**Usuario:** “Hazme el fertirriego del tomate a 80 toneladas.”  
**Falta:** proyecto, si 80 es tarjeta o meta del módulo, etapas, lámina, si hay suelo, si hay agua.  
**No se hace:** inventar extracción distinta a la del catálogo, inventar eficiencia, inventar la curva, guardar todo dentro del programa.

**Usuario:** “Agrega nitrato de calcio a 400 dólares.”  
**Falta:** módulo, si ya existe, composición, y confirmar que 400 es USD por tonelada.  
**Botón si es alta en fertirriego:** Gestionar catálogo de fertilizantes y precios.  
**No se hace:** usar Agregar fertilizante como si diera de alta el producto.  
**Si ya existe y es precargado en fertirriego o hidroponía:** se guarda el `materialId` de la sección 3.2, no el nombre.  
**Si es granular:** se guarda el nombre exacto de esa misma sección.  
**Si es personalizado y no se leyó su id:** no se inventa el id.

**Usuario:** “El saco de 50 kg está a 20 dólares.”  
**Cuenta:** 20 ÷ 50 × 1000 = 400 USD/t.  
**Se pregunta:** confirmar 50 kg y 20 dólares, y en qué catálogo va.

**Usuario:** “Trae el suelo.”  
**Falta:** qué reporte, y si es para granular o para fertirriego.  
**No se hace:** traer el mismo reporte a los dos módulos sin que lo pida, ni usar Balance de Bases como lab.

**Usuario:** “Pon el análisis.”  
**Falta:** cuál lab. Suelo, agua, foliar, fruta, pasta y solución son listas distintas.

**Usuario:** “Solución nutritiva.”  
**Se pregunta:** diseño de hidroponía, o análisis de laboratorio.
