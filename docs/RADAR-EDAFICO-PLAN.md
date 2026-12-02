# Integración de Radar Edáfico – NutriPlant PRO

## Estado del documento

- Tipo: definición de producto + spec técnico + implementación v1.
- Estado: **v1.1 en código** — **WCS principal** (sin REST); caché `projects.data.radarEdafico`; enrich background 12×6×Q05/Q50/Q95.
- Fecha: 1 de diciembre de 2026.
- Origen: conversación ChatGPT + documentación ISRIC SoilGrids; capturado en chat Mac.
- Implementación: `assets/np-radar-edafico.js`, `netlify/functions/radar-edafico.js`, `netlify/functions/lib/soilgrids.js`.

---

## 1. Objetivo

Integrar **SoilGrids** (ISRIC – World Soil Information) como proveedor externo de información edáfica global.

Crear una nueva pestaña interna denominada **Radar Edáfico**, ubicada al lado de **Radar Satelital**, dentro del Dashboard de NutriPlant PRO.

Esta funcionalidad estará disponible **exclusivamente para usuarios PRO** y no formará parte de las herramientas gratuitas.

Se deberá aprovechar el **mismo polígono** que actualmente utiliza el Radar Satelital para generar índices espectrales, altitud, pendientes e inclinación, sin necesidad de delimitar nuevamente la superficie.

SoilGrids únicamente será el proveedor de datos. NutriPlant PRO realizará el procesamiento, almacenamiento, interpretación y visualización mediante su propia interfaz.

**Visión final:** que NutriPlant PRO pueda caracterizar la vegetación, la topografía y las propiedades estimadas del suelo utilizando un mismo proyecto georreferenciado, con almacenamiento e interpretación propios.

---

## 2. Fuente de información

| Aspecto | Detalle |
|---|---|
| Proveedor | SoilGrids – ISRIC |
| Cobertura | Mundial |
| Costo de los datos | Gratuito |
| Resolución espacial | 250 × 250 m (~6.25 ha por píxel) |
| Licencia | CC BY 4.0 (uso comercial con atribución) |
| Acceso en código | **WCS** `maps.isric.org` (ventana EPSG:4326, mediana de píxeles del polígono) |
| Alternativa futura | WebDAV VRT + GDAL (no requerido mientras WCS funcione) |
| REST | **Eliminado** del Radar Edáfico (huecos graves en MX) |

**NoData:** se ignoran `-32768` (oficial Int16) y `0` (relleno típico WCS→4326 en huecos Homolosine). Bbox WCS mínimo ~0.1° para no caer en ventanas todo-cero.

### Documentación oficial

- https://docs.isric.org/globaldata/soilgrids/
- https://docs.isric.org/globaldata/soilgrids/wcs.html
- https://docs.isric.org/globaldata/soilgrids/WebDav.html
- https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html
- https://maps.isric.org/
- WebDAV root: https://files.isric.org/soilgrids/latest/data/

---

## 3. Variables a consultar

| Variable | Identificador | Unidad final |
|---|---|---|
| pH en agua | `phh2o` | pH |
| CIC a pH 7 | `cec` | cmol(+)/kg |
| Carbono orgánico | `soc` | % |
| Nitrógeno total | `nitrogen` | % |
| Arena | `sand` | % |
| Limo | `silt` | % |
| Arcilla | `clay` | % |
| Densidad aparente | `bdod` | g/cm³ |
| Fragmentos gruesos | `cfvo` | % volumétrico |
| Retención de agua a 10 kPa | `wv0010` | % volumétrico |
| Retención de agua a 33 kPa | `wv0033` | % volumétrico |
| Retención de agua a 1500 kPa | `wv1500` | % volumétrico |

> Nota: en el texto fuente aparecía `wv003`; conviene confirmar el identificador real (`wv0033` u otro) en GetCapabilities antes de implementar.

### Factores de conversión (valor SoilGrids → unidad final)

| Variable | Dividir entre |
|---|---:|
| pH | 10 |
| CIC | 10 |
| Carbono orgánico (%) | 100 |
| Nitrógeno total (%) | 1,000 |
| Arena | 10 |
| Limo | 10 |
| Arcilla | 10 |
| Densidad aparente | 100 |
| Fragmentos gruesos | 10 |
| Retención de agua | 10 |

**Pendiente de validación:** contrastar estos factores contra los metadatos del servicio antes de implementar las conversiones.

---

## 4. Profundidades disponibles

- 0–5 cm
- 5–15 cm
- 15–30 cm
- 30–60 cm
- 60–100 cm
- 100–200 cm

Permitir seleccionar, visualizar y comparar las diferentes profundidades para que el usuario vea cómo cambian las propiedades físicas y químicas a lo largo del perfil del suelo.

---

## 5. Funcionamiento

1. Aprovechar las coordenadas y el polígono existente del proyecto.
2. Consultar SoilGrids desde el backend.
3. Identificar los píxeles que intersectan el polígono.
4. Extraer las propiedades edáficas correspondientes.
5. Convertir y normalizar las unidades.
6. Calcular estadísticas ponderadas por la superficie de intersección de cada píxel.
7. Guardar los resultados en Supabase, vinculados al proyecto.
8. Mostrar los datos almacenados en las siguientes visitas, sin repetir innecesariamente las consultas.

En superficies menores a un píxel, mostrar los valores de los píxeles intersectados y aclarar la limitación de resolución espacial.

### Metadatos a guardar

- Coordenadas y polígono consultado
- Superficie evaluada
- Número de píxeles utilizados
- Fuente y versión de los datos
- Fecha de consulta
- Profundidad
- Valores originales y convertidos
- Cuantiles Q05, Q50 y Q95 disponibles

Usar **Q50** como valor central de referencia. Q05 y Q95 representan los límites del intervalo predictivo del 90% **por píxel**.

No interpretar un promedio de estos cuantiles como un intervalo de predicción estadísticamente válido para toda la parcela.

---

## 6. Diseño e integración de interfaz

Mantener el diseño visual, componentes y funcionamiento actual de NutriPlant PRO.

### Ubicación en la UI (decisión)

En la sección **Radar Satelital / Ubicación** del Dashboard ya existen subpestañas internas. **Radar Edáfico** será la **tercera pestaña**, al lado derecho de **Lectura Satelital**, mismo estilo (icono + título, estados activo/inactivo).

Orden acordado:

1. **Radar del cultivo** — polígono, índices espectrales, relieve (actual).
2. **Lectura Satelital** — histórico del predio (actual).
3. **Radar Edáfico** — caracterización digital del suelo (nueva). Título exacto en UI: **Radar Edáfico**. Icono distinto (suelo/capas), no satélite.

Las tres comparten el proyecto activo y el mismo polígono georreferenciado (`projects.data.location`). No hay que delimitar de nuevo.

### Secciones del Radar Edáfico

#### Indicadores principales

Tarjetas visuales con pH, CIC, carbono orgánico, nitrógeno total, textura, densidad aparente y demás propiedades disponibles.

#### Perfil vertical del suelo

Representación gráfica de los seis estratos de profundidad, con selección de propiedades a visualizar.

#### Caracterización textural

- Porcentaje de arena, limo y arcilla
- Triángulo textural USDA
- Clasificación textural por profundidad
- Comparación entre estratos

Validar coherencia de las tres fracciones. Si hace falta normalización por redondeo o por medianas individuales, documentar el ajuste.

#### Propiedades hídricas

Retención volumétrica a 10, 33 y 1500 kPa.

Indicadores derivados (cálculo NutriPlant PRO, no SoilGrids):

- Agua potencialmente disponible entre 10 y 1500 kPa
- Agua potencialmente disponible entre 33 y 1500 kPa
- Lámina estimada de agua disponible por estrato (espesor × base volumétrica)

Diferenciar siempre valores originales de SoilGrids vs. cálculos propios.

#### Mapas edáficos

Seleccionar propiedad y profundidad sobre el polígono. Incluir:

- Escala de colores
- Leyenda de valores y unidades
- Límites del polígono
- Resolución espacial
- Consulta de valores por píxel
- Estadísticas de la superficie

No generar mapas suavizados que aparenten precisión superior a la resolución original.

#### Gráficas e interpretación agronómica

Gráficas comparativas por profundidad e interpretaciones NutriPlant PRO sobre:

- Acidez y alcalinidad
- Capacidad de intercambio catiónico
- Características texturales
- Carbono orgánico
- Propiedades físicas
- Retención y disponibilidad potencial de agua
- Posibles limitantes edáficas

Mostrar rangos de incertidumbre disponibles.

---

## 7. Consideraciones agronómicas

Los datos de SoilGrids son **estimaciones predictivas** de cartografía digital de suelos. No son necesariamente mediciones hechas dentro del proyecto.

### Limitaciones a comunicar

- Resolución ~250 m: no identifica variabilidad entre árboles, camas o surcos.
- Nitrógeno total ≠ nitrógeno disponible para el cultivo.
- Carbono orgánico ≠ materia orgánica directamente.
- CIC estimada = CIC a pH 7.
- No entrega P, K, Ca o Mg disponibles.
- Densidad aparente sola no diagnostica compactación.
- No refleja necesariamente fertilización, fertirriego, encalado o enmiendas recientes.
- **No usar directamente** estas estimaciones para formular programas de fertilización o enmiendas.

La herramienta es una **caracterización edáfica preliminar**, aplicable a terrenos agrícolas, huertas de frutales y proyectos de establecimiento de nuevos cultivos.

Contemplar una futura comparación con los análisis reales de suelo registrados en NutriPlant PRO.

### Leyenda permanente (obligatoria)

> Caracterización edáfica predictiva basada en SoilGrids – ISRIC, CC BY 4.0. Datos procesados por NutriPlant PRO. Los resultados son orientativos y no sustituyen un análisis de suelo en laboratorio.

---

## 8. Seguridad, almacenamiento y eficiencia

- Acceso exclusivo PRO dentro del Dashboard
- Validar permisos de suscripción desde el backend
- Reutilizar autenticación actual
- Guardar resultados por proyecto
- Políticas RLS
- Evitar consultas repetitivas; caché
- Consultar propiedades/profundidades bajo demanda cuando convenga
- Controlar concurrencia, timeouts y errores
- Identificar NoData correctamente (no sustituir por ceros)
- Conservar resultados previos si el proveedor no está disponible

No hace falta actualizar diariamente.

### Cuándo reconsultar

- Cambia la ubicación o el polígono
- Hay nueva versión de SoilGrids
- El usuario pide actualización
- Faltan propiedades o profundidades

---

## 9. Instrucciones de desarrollo (checklist previo)

Aprovechar arquitectura, UI, cloud, auth y storage existentes. **No modificar ni afectar** el Radar Satelital.

Antes de implementar:

1. [ ] Revisar funcionamiento actual del Radar Satelital y sus polígonos
2. [ ] Prueba real de conectividad SoilGrids vía WCS
3. [ ] Identificar capas y cuantiles con GetCapabilities
4. [ ] Verificar CRS, resolución, formatos y factores de conversión
5. [ ] Validar extracción con un polígono de prueba
6. [ ] Definir estructura de almacenamiento en Supabase (eficiente + RLS)
7. [ ] Integrar pestaña Radar Edáfico siguiendo el diseño existente

Reglas duras:

- No descargar mapas mundiales completos; solo la extensión del proyecto
- No inventar datos cuando no existan
- No tocar funcionalidades del Radar Satelital

---

## 10. Notas abiertas / por aclarar

Espacio para ir dejando clara la idea antes de ejecutar:

- [x] **UI:** 3ª pestaña junto a Lectura Satelital, título **Radar Edáfico** (2026-12-01)
- [x] **Spike pH WebDAV/WCS vs REST** (2026-12-01) — ver §11
- [x] **Backend WCS** (2026-12-01): `lib/soilgrids.js` sin REST; fast + enrich; 12 props × 6 depths × cuantiles
- [ ] Confirmar identificadores exactos de capas (`wv003` vs `wv0033`, etc.)
- [ ] Validar factores de conversión con metadatos ISRIC
- [ ] Definir schema Supabase (tablas / JSON por proyecto / por profundidad)
- [ ] Decidir UX de “primera consulta” vs caché (loading, errores, reintento)
- [ ] Alcance del MVP: ¿solo indicadores + perfil, o también mapas en v1?
- [ ] Relación futura con análisis de laboratorio reales en NutriPlant PRO
- [ ] Copy de atribución CC BY 4.0 en UI y exportaciones

---

## 11. Spike proveedor (2026-12-01) — pH real

Contexto: 504 en producción + ChatGPT reportó `maps.isric.org` lento desde su egress; WebDAV `files.isric.org` respondía.

### Conectividad desde esta Mac

| Endpoint | Resultado |
|---|---|
| `files.isric.org/.../phh2o_0-5cm_mean.vrt` | **200 OK** (~3.5 MB VRT) |
| `rest.isric.org` query punto | Responde en <1 s (pero muchos `null` en MX) |
| `maps.isric.org` WCS GetCoverage | **200** GeoTIFF pequeño |

### Prueba pH 0–5 cm (÷10)

| Punto | REST Q0.5 | WebDAV (warp EPSG:4326, vecino) | WCS (mediana píxeles > 0) |
|---|---|---|---|
| Wageningen 5.666, 51.985 | 5.7 | ~5.4–5.7 | 5.2 |
| Guadalajara -103.35, 20.66 | 6.4 | 6.5 | 6.4 |
| **Aguascalientes -102.291, 21.885** | **`null`** | **7.4** | **7.4** |
| CDMX -99.13, 19.43 | `null` | sparse / ~6.4 | sparse / ~6.2–6.4 |

Rejilla REST México (18 ciudades): **solo GDL** devolvió valor; el resto `null` en <0.3 s (no es timeout: es hueco del servicio REST).

Mosaico WebDAV México grueso (−118…−86, 14…33, paso 0.1°): **~45 % píxeles válidos**, pH ~4.6–9.2 — hay suelo en el ráster.

### Lectura operativa

1. **REST no sirve como fuente única para predios MX** (caso NutriPlant).
2. **WebDAV VRT es la fuente de verdad** (docs ISRIC; `/vsicurl` + GDAL/`gdalwarp`).
3. **WCS puede aproximar el mismo pH** si se toma la mediana/vecino de valores > 0 en una ventana (el centroide a veces cae en 0 por el Homolosine interrumpido).
4. En Netlify: preferir **WCS + parse GeoTIFF** (sin binario GDAL). WebDAV completo implica worker con GDAL o capa nativa.
5. Los 504 actuales mezclan lentitud ISRIC + gateway Netlify; cambiar de REST a ventana WCS/WebDAV ataca el problema de **datos nulos en MX**, no solo el timeout.

### Implementado (WCS)

- `queryPolygonSoilGridsFast`: 9 props núcleo × 0–30 cm × Q50 (~4 s local).
- `queryPolygonSoilGrids` (background): 12 props × 6 depths × Q05/Q50/Q95 (~30 s local).
- Validación local 2026-12-01: Aguas pH **7.4** (Q05 5.3 / Q95 8.8); GDL 6.4; CDMX 6.2; Wageningen 5.65; Ghana 6.2. **0 missing** en full Aguas.
- Caché por proyecto intacta. Sin GDAL extra.

**Deploy:** el usuario debe publicar Netlify (`radar-edafico` + `radar-edafico-background` + `geotiff`) y re-probar «Consultar / actualizar suelo» en producción.

---

## Historial

| Fecha | Cambio |
|---|---|
| 2026-12-01 | Captura inicial de la idea (ChatGPT + ISRIC) en documento de plan. |
| 2026-12-01 | Decisión UI: 3ª pestaña al lado de Lectura Satelital, título Radar Edáfico. |
| 2026-12-01 | v1 implementada: pestaña + `/api/radar-edafico` (REST SoilGrids, caché `projects.data.radarEdafico`, gate PRO). |
| 2026-12-01 | APIs: complemento `get_my_project` → `radar_edafico` / `section=edafico`; Socio Admin `radar_edafico_project` (+ bloque en `radar_project`); OpenAPI/describe_api **v2.17.0**. |
| 2026-12-01 | Spike: WebDAV/WCS pH Aguas **7.4**; REST `null` en casi todo MX. Plan §11. |
| 2026-12-01 | **v1.1 WCS:** REST eliminado; mediana de píxeles; NoData -32768/0; fast+enrich; pruebas MX/NL/GH. |
| 2026-12-01 | Fix Netlify 502: `geotiff`/`quick-lru` ESM → `import()` dinámico en `soilgrids.js` (no `require`). |
| 2026-12-01 | UI v1.2: MO (×1.724), C/N, triángulo USDA, hídrica/radicular, perfil por variable, auto-estado, meta píxeles (`np-edafico-viz.js`). WCS intacto. |
| 2026-12-01 | **Sampling v1.3:** fallback externos ≤500 m al borde; `sampling` en caché (coords, dist min/máx, int/ext); minimapa en Edáfico; ChatGPT ve `sampling`; 0 no es NoData metadatos (preferir ≠0). |
| 2026-12-01 | **Sampling UI:** minimapa con trazo azul tipo Radar + vértices; lightbox Abrir = satélite Google (mismo polígono, franja 500 m, píxeles). |
| 2026-12-01 | **Reporte/Admin:** mapita compacto al lado de las cards (como dashboard), no mapa grande arriba. |
