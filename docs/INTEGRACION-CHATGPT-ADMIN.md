# Integración ChatGPT + NutriPlant (solo admin, solo lectura)

**Estado:** plan acordado — implementación paso a paso.  
**Para quién:** solo el administrador (Jesús).  
**Suscripción ChatGPT:** Plus (~395 MXN/mes) — suficiente para Custom GPT privado con Actions.  
**Regla de oro:** el chat **consulta** datos reales; **no modifica** usuarios, proyectos ni Plan PRO.

---

## 1. Visión en una frase

Un **GPT personalizado privado** en la app ChatGPT que, al hablar en natural (“oye socio…”), llama **una API en Netlify** y lee **Supabase** igual que el panel admin, los proyectos de suscriptores y **Plan PRO** (cerebro digital).

---

## 2. Qué NO es

| No es | Sí es |
|-------|--------|
| Aparecer en el menú “Apps” junto a Outlook | Tu propio GPT + Actions a `nutriplantpro.com` |
| Editar datos desde ChatGPT | Solo lectura (GET / consultas) |
| Acceso para suscriptores | Solo tú (token secreto + GPT privado) |
| Sustituir `admin/index.html` o `planpro/` | Complemento para preguntas rápidas y resúmenes |

---

## 3. Arquitectura

```text
┌─────────────────┐     Actions (OpenAPI)      ┌──────────────────────────────┐
│  ChatGPT Plus   │ ─────────────────────────► │  Netlify Function            │
│  GPT privado    │     Bearer ADMIN_TOKEN     │  nutriplant-admin-assistant  │
│  "Socio Admin"  │ ◄───────────────────────── │  (solo lectura)              │
└─────────────────┘     JSON resúmenes         └──────────────┬───────────────┘
                                                              │
                    ┌─────────────────────────────────────────┼─────────────────────────┐
                    ▼                     ▼                   ▼                         ▼
              profiles            projects              dashboard_visits          plan_pro_*
              (suscriptores)      (data JSONB)          (última conexión)         (cerebro)
                    │                     │                   │                         │
                    └─────────────────────┴───────────────────┴─────────────────────────┘
                                              Supabase
```

**Opcional en la misma API:** llamada a **Open-Meteo** para VPD “ahora” (usa `location.center` del proyecto; no requiere que el usuario haya actualizado la pestaña VPD).

---

## 4. Seguridad (obligatorio)

- [ ] GPT guardado como **Private** (no publicar en GPT Store).
- [ ] Variable Netlify `NUTRIPLANT_ADMIN_GPT_TOKEN` — token largo aleatorio; ChatGPT lo envía en header `Authorization: Bearer …`.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` **solo** en Netlify (nunca en ChatGPT ni en el navegador).
- [ ] Código de la función: **sin** `.insert()`, `.update()`, `.delete()` en ninguna tabla.
- [ ] No devolver `password_plain` ni datos sensibles innecesarios.
- [ ] Rate limit básico (opcional fase 2): máx. N peticiones/minuto por IP o por token.

---

## 5. Fuentes de datos (mapa rápido)

### 5.1 Panel admin / negocio

| Pregunta tipo | Tablas / campos |
|---------------|-----------------|
| Usuarios activos 30 días | `profiles.last_login` + `dashboard_visits.visited_at` (misma lógica que `getActiveUsers()` en admin) |
| Pendientes / activos / cancelados | `profiles.subscription_status` |
| Teléfono, ubicación registrada | `profiles.phone`, `profiles.location` (texto) |
| Última conexión + coords | `dashboard_visits` (`lat`, `lng`, `visited_at`) — última por `user_id` |
| Retención / estadísticas | Calcular en API: altas `created_at`, churn por `subscription_status`, días sin login |

### 5.2 Proyecto de un suscriptor (`projects.data`)

| Sección | Ruta JSON (típica) | Notas |
|---------|-------------------|--------|
| Ubicación | `location` | `polygon`, `center`, `elevationM`, `areaHectares` — **ya guardado** |
| Análisis suelo / enmiendas | `soilAnalysis`, `amendments` | meq, pH, ajustes (pestaña Enmiendas) |
| **Análisis laboratorio (6 pestañas)** | `soilAnalyses[]`, `solucionNutritivaAnalyses[]`, `extractoPastaAnalyses[]`, `aguaAnalyses[]`, `foliarAnalyses[]`, `frutaAnalyses[]` | API: `project_analyses` o `project_detail` → `sections.analyses` |
| Fertirriego programa | `fertirriego.program.weeks[]`, `chartWaterByStageM3ha[]` | kg/ha por etapa |
| Fertirriego gráficas (ppm, meq, %) | **No guardado como %** | API **recalcula** con misma lógica que `getFertiStageIonicSummary()` en `fertirriego-program-functions.js` |
| VPD guardado | `vpdAnalysis` | historial, rangos, máximos por fecha/hora |
| VPD **ahora** | — | API: Open-Meteo + `getVPDLocation()` + fórmulas `calculateVPDSimple` / `calculateVPDAdvanced` |
| Granular / hidro | `granular`, `hidroponia` | según exista en el proyecto |

### 5.3 Plan PRO (cerebro digital)

| Tabla | Contenido |
|-------|-----------|
| `plan_pro_areas` | Pilares (Personal, Yara, NutriPlant…) |
| `plan_pro_categories` | Categorías |
| `plan_pro_items` | `title`, `body_plain`, `body_html`, `body_blocks` (mini-tablas inversión/gastos), `priority`, `status`, `due_at`, `relation_tags` |
| `plan_pro_invest_watchlist` | **Invest PRO** — favoritos/Mi portafolio (symbol, asset_name, asset_type…) |

**Módulos UI Plan PRO:** Notebook PRO · Nutri PRO · Neuron PRO · **Invest PRO** (TradingView + listas ★; Knowledge `docs/INVEST-PRO-CONOCIMIENTO-GPT.md`).

Solo filas con `owner_id` / `user_id` = tu usuario admin.

---

## 6. Acciones de la API (catálogo MVP)

Una función router: `POST /.netlify/functions/nutriplant-admin-assistant`  
Body: `{ "action": "...", "params": { ... } }`  
(o varias rutas OpenAPI — lo definimos en implementación).

| `action` | Para qué sirve | Ejemplo de pregunta en ChatGPT |
|----------|----------------|--------------------------------|
| `admin_stats` | Totales: usuarios, activos 30d, pendientes, proyectos, **billing** (vencidos / próximos 30 días) | “Oye socio, ¿cuántos activos en 30 días?” |
| `subscription_roster` | Lista compacta: estado + último pago + próximo pago | “¿Cuántos usuarios tengo, cuándo pagaron y cuándo les toca?” |
| `list_users` | Lista filtrada (status, búsqueda nombre/email) + fechas de cobro | “Lista pendientes de suscripción” |
| `user_summary` | Perfil + última visita + nº proyectos + fechas de cobro | “¿Última conexión de Francisco Jiménez?” |
| `search_projects` | Por usuario, cultivo, nombre | “Proyectos de aguacate de Francisco” |
| `project_summary` | Resumen: ubicación, cultivo, suelo, programas | “¿Qué programa de nutrición tiene en NutriPlant?” |
| `project_analyses` | Reportes de las 6 pestañas Análisis | “¿Qué análisis foliares tiene y cómo va el N vs óptimo?” |
| `project_detail` | Resumen completo (incl. `sections.analyses`) | “Dame todo el proyecto X” |
| `project_fertirriego_stage` | kg/ha + ppm + meq + % por etapa | “Mes 5: relación % meq cationes/aniones” |
| `project_location` | Centro, msnm, ha, vértices opcionales | “Coordenadas y altitud del predio” |
| `project_vpd_saved` | Último / máximo VPD guardado en rangos | “¿Cuál fue el VPD máximo el 5 de mayo?” |
| `project_vpd_live` | VPD actual vía clima (requiere polígono) | “¿Qué VPD tiene ahora su predio?” |
| `plan_pro_week` | Ítems con `due_at` / prioridad esta semana | “En Plan PRO, ¿qué plan tengo esta semana?” |
| `plan_pro_search` | Buscar por texto/tags/área | “Notas sobre inversión NutriPlant” |
| `plan_pro_item` | Detalle de un apunte (incl. mini-tablas) | “Resume mi apunte de proyección X” |
| `free_tools_catalog` | Catálogo calculadoras gratis (fórmulas, archivos, persistencia local) | “¿Cómo funciona la calculadora de solución nutritiva gratis?” |
| `lab_analyses_catalog` | Flujo y criterios de las 6 pestañas Análisis (sin datos de proyecto) | “¿Cómo se calcula kg/ha en análisis de suelo?” |
| `manual_tecnico_catalog` | **Manual web público** — capítulos, URLs, reglas GEO (sin cuenta) | “¿Qué dice el manual público sobre % meq?” |
| `project_analyses` | **Valores reales** en nube: suelo, solución, pasta, agua, foliar, fruta | “¿Qué foliar tiene el proyecto Limón?” |

**Paquete de actualización GPT (Knowledge + Instructions + OpenAPI 1.9):** ver `docs/CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`.  
**Manual público en web:** https://nutriplantpro.com/manual-tecnico/ · Knowledge: `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md`

**Fase 2 (opcional):** geocodificación inversa de `lat/lng` → estado/región; más acciones granulares.

---

## 7. Cálculos que hace la API (no ChatGPT)

Para no alucinar números, la función Netlify debe replicar lógica existente en el repo:

| Cálculo | Referencia en código |
|---------|----------------------|
| Usuarios activos 30 días | `admin/index.html` → `getActiveUsers()` |
| ppm / meq / % fertirriego | `fertirriego-program-functions.js` → `getFertiStageIonicSummary()` |
| VPD en vivo | `dashboard.js` → `getWeatherData`, `calculateVPDSimple`, `calculateVPDAdvanced` |
| Centro del predio | `dashboard.js` → `getVPDLocation()` |

ChatGPT solo **presenta** tablas y explica; la API **devuelve números**.

---

## 8. Variables de entorno (Netlify)

| Variable | Uso |
|----------|-----|
| `SUPABASE_URL` | Ya usada en otras functions |
| `SUPABASE_SERVICE_ROLE_KEY` | Lectura admin (bypass RLS controlado en código) |
| `NUTRIPLANT_ADMIN_GPT_TOKEN` | Secreto que valida ChatGPT Actions |
| `OPENAI_API_KEY` | **No** obligatoria para esta función si ChatGPT hace el razonamiento; solo si más adelante quieres resúmenes largos server-side |

---

## 9. Configuración en ChatGPT (cuando la API exista)

1. [chatgpt.com](https://chatgpt.com) → **My GPTs** → **Create**.
2. **Nombre:** ej. `NutriPlant Socio Admin (solo Jesús)`.
3. **Instructions (borrador):**
   - Eres asistente del administrador de NutriPlant PRO y Plan PRO.
   - Usa siempre las Actions para datos; no inventes cifras.
   - Solo lectura: no ofrezcas modificar usuarios ni proyectos.
   - Responde en español; tono cercano si el usuario dice “socio”.
   - NutriPlant: proyectos en `projects.data`; Plan PRO: tablas `plan_pro_*`.
   - **Análisis de laboratorio (6 pestañas):** datos en nube → **siempre** `project_analyses` con `project_name` o `project_id`. Knowledge: `docs/ANALISIS-LABORATORIO-CONOCIMIENTO-GPT.md`. Criterios: `lab_analyses_catalog`. No confundir Enmiendas (`soilAnalysis`) con reportes Suelo (`soilAnalyses[]`).
   - **Calculadoras gratuitas:** Knowledge `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md` y/o `free_tools_catalog`. Solo localStorage; no sustituyen reportes del suscriptor.
   - **Manual técnico público (GEO/web):** Knowledge `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` y/o `manual_tecnico_catalog`. Citas: https://nutriplantpro.com/manual-tecnico/ — no sustituye `project_analyses`.
   - **Guía paso a paso:** `docs/CHATGPT-SOCIO-PAQUETE-ACTUALIZACION.md`.
   - **Radar NDVI/NDMI/NDRE/RGB + relieve DEM:** `radar_project` con `project_name` o `project_id`. Lee `radar_history` (fechas: `created_at`, `sentinel_period`, `id`). `latest_radar` trae URLs firmadas de la **más reciente** (índices + RGB si existen); si pide fecha antigua, repite con `params.request_id`. Di siempre la **fecha**. **Cómo se arma:** Pilot y Lectura = **1 pasada** más clara (sin mediana/relleno entre fechas); guarda ≥~15% útiles. **Relieve:** capas Pendiente/Altura Copernicus DEM ~30 m (**Generar relieve**, **0 créditos**; no son Sentinel). Índices: colorimetría **relativa al predio**. RGB: verde≈planta, rojo/café≈suelo (no Menor/Mayor). Máx. **250 ha**. Ver cap. `vpd-deficit-presion-vapor` / Knowledge MANUAL §4.11 (**v2026.08.3**). No analices píxeles: pasa enlaces firmados (~1 h).
   - **Radar Edáfico (SoilGrids):** `radar_edafico_project` (o bloque `radar_edafico` dentro de `radar_project`). Solo lectura de lo guardado en el proyecto: propiedades por profundidad, Q05/Q50/Q95, unidades, área/puntos/resolución ~250 m, fecha de consulta, derivados NutriPlant, atribución ISRIC CC BY 4.0. Opcional `params.depth` (ej. `0-5cm`). Orientativo; no sustituye laboratorio. Cap. `radar-edafico` / MANUAL §4.11a. API **v2.17.0**.
   - **Análisis lab (comparar):** varios reportes del mismo tipo → UI/PDF «Comparar análisis (tabla y gráficas)»; datos vía `project_analyses` / Knowledge `ANALISIS-LABORATORIO`.
4. **Knowledge (obligatorio para criterios):** sube los tres archivos:
   - `docs/HERRAMIENTAS-GRATUITAS-CONOCIMIENTO-GPT.md`
   - `docs/ANALISIS-LABORATORIO-CONOCIMIENTO-GPT.md`
   - `docs/MANUAL-TECNICO-CONOCIMIENTO-GPT.md` (fuente pública del manual web)
5. **Actions** → Import OpenAPI → `docs/openapi-nutriplant-admin.json` (v1.9+) o `/.netlify/functions/nutriplant-admin-assistant`.
6. **Authentication:** API Key → Header `Authorization` → `Bearer <NUTRIPLANT_ADMIN_GPT_TOKEN>`.
7. **Save → Only me (Private)**.

---

## 10. Plan de implementación (paso a paso)

Marca cada paso cuando lo terminemos juntos.

### Fase 0 — Preparación
- [ ] **0.1** Generar `NUTRIPLANT_ADMIN_GPT_TOKEN` y añadirlo en Netlify (Production).  
  En terminal: `openssl rand -hex 32` (copiar resultado a Netlify → Site → Environment variables).
- [ ] **0.2** Confirmar que `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` están en Netlify.

### Fase 1 — API mínima (admin)
- [x] **1.1** Crear `netlify/functions/nutriplant-admin-assistant.js` (router + auth).
- [x] **1.2** Implementar `admin_stats`, `list_users`, `user_summary`, `search_projects`.
- [x] **1.3** Redirect en `netlify.toml`: `/api/admin-assistant` → función.
- [x] **1.4** Probar con `curl` y ChatGPT (GPT privado + Bearer).

### Fase 2 — Proyectos (detalle)
- [x] **2.1** `project_detail` — ubicación, suelo, fertirriego (etapas + ppm/meq si hay m³/ha), granular, VPD guardado.
- [x] **2.2** `project_vpd_live` — VPD ahora vía Open-Meteo + polígono.
- [ ] **2.3** Deploy + actualizar esquema OpenAPI en el GPT (`docs/openapi-nutriplant-admin.json`).
- [ ] **2.4** Probar: “Produccion Limon Ejercicio, ¿tiene fertirriego?”

**Probar en local (con `netlify dev` y variables en `.env` o panel):**
```bash
export NUTRIPLANT_ADMIN_GPT_TOKEN="tu-token"
curl -s -X POST http://localhost:8888/api/admin-assistant \
  -H "Authorization: Bearer $NUTRIPLANT_ADMIN_GPT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"admin_stats","params":{}}' | jq .
```

### Fase 2 — Proyectos de suscriptores
- [ ] **2.1** `search_projects` + `user_summary`.
- [ ] **2.2** `project_summary`, `project_soil`, `project_location`.
- [ ] **2.3** `project_fertirriego_stage` (portar `getFertiStageIonicSummary`).
- [ ] **2.4** `project_vpd_saved` + `project_vpd_live` (Open-Meteo).

### Fase 3 — Plan PRO
- [x] **3.1** `plan_pro_week`, `plan_pro_search`, `plan_pro_item` (resumen `body_blocks`).
- [x] **3.2** Filtrar siempre por `owner_id` del admin.
- [ ] **3.3** Deploy + pegar OpenAPI 1.2.0 en el GPT.
- [ ] **3.4** Probar: “¿Qué tengo esta semana en Plan PRO?”

### Fase 4 — Radar (NDVI / NDMI)
- [x] **4.1** `radar_project` — último snapshot, URLs NDVI+NDMI, historial por `month_key` / fechas Sentinel, créditos usuario.
- [x] **4.2** `radar_search` — proyectos con polígono, filtro cultivo/usuario, `has_radar_only`.
- [x] **4.3** `radar_overview` — totales por cultivo y generaciones del mes.
- [ ] **4.4** Deploy + OpenAPI 1.4.0 en GPT.
- [ ] **4.5** Probar: “Radar del proyecto Limon: NDVI y fechas”.

### Fase 5 — ChatGPT (config)
- [x] GPT privado + Actions + Bearer.
- [ ] **5.1** Actualizar instrucciones del GPT mencionando Radar y Plan PRO.
- [ ] **5.2** Pruebas de conversación (checklist abajo).

### Fase 5 — Pulido (opcional)
- [ ] **5.1** Logs de uso (sin datos sensibles).
- [ ] **5.2** Límites de tamaño de respuesta (truncar listas largas).
- [ ] **5.3** Documentar en este archivo la URL final del schema OpenAPI.

---

## 11. Checklist de pruebas en ChatGPT

Cuando el GPT esté conectado, probar en un mismo hilo:

- [ ] “¿Cuántos usuarios activos en los últimos 30 días?”
- [ ] “¿Cuántos pendientes de suscripción?”
- [ ] “¿Qué programa de fertirriego tiene Francisco Jiménez?” (ajustar nombre real)
- [ ] “¿Qué análisis de suelo tiene y qué niveles de K y Ca?”
- [ ] “Mes 3 del proyecto X: ppm y % meq de aniones y cationes” (con m³/ha guardado)
- [ ] “Coordenadas del centro y metros sobre el nivel del mar”
- [ ] “¿Qué VPD tiene ahora en el predio?” (proyecto con polígono)
- [ ] “En Plan PRO, ¿qué tengo esta semana?”
- [ ] Confirmar que **no** puede “cambiar” un valor aunque se lo pidas.

---

## 12. Ejemplos de conversación (referencia)

```
Tú: Oye socio, para admin: ¿cuántos activos en 30 días?
GPT: [llama admin_stats] Tienes 12 usuarios activos…

Tú: En NutriPlant, ¿qué programa de nutrición tiene Francisco?
GPT: [search_user → project_summary] Tiene fertirriego por meses, etapa 1…

Tú: ¿Qué análisis de suelo tiene?
GPT: [project_soil] K 1.2 meq, Ca 8.5 meq, pH 6.8…

Tú: En Plan PRO, ¿qué plan tengo esta semana?
GPT: [plan_pro_week] 3 ítems alta prioridad: …
```

---

## 13. Archivos del repo relacionados

| Archivo | Rol |
|---------|-----|
| `netlify/functions/nutriplant-admin-mcp.js` | MCP privado `/mcp-admin` (complemento ChatGPT) |
| `netlify/functions/openai-assistant.js` | Chat de usuarios en la app (referencia de proxy) |
| `admin/index.html` | Lógica admin + chat interno (`getAdminPanelContext`) |
| `fertirriego-program-functions.js` | Cálculo ppm/meq/% |
| `dashboard.js` | VPD, ubicación, `getVPDLocation` |
| `map.js` | Guardado polígono + `elevationM` |
| `supabase-plan-pro-tables.sql` | Esquema Plan PRO |
| `docs/PLAN-PRO-CEREBRO-DIGITAL.md` | Visión producto Plan PRO |

---

## 14. Siguiente paso inmediato

API admin + MCP Socio están en repo. Guía del complemento: `docs/CHATGPT-SOCIO-MCP.md`.

1. `NUTRIPLANT_ADMIN_GPT_TOKEN` en Netlify + deploy.
2. Probar `curl` contra `/api/admin-assistant` y `/mcp-admin`.
3. GPT (hasta 11 dic 2026): Actions → OpenAPI v2.15.0 + Bearer.
4. Complemento: conector Developer mode → `https://nutriplantpro.com/mcp-admin` (misma tool, sin Action OpenAPI).

---

*Última actualización: septiembre 2026 — documento vivo; ir marcando checkboxes según avancemos.*
