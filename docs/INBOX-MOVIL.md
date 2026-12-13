# Inbox móvil

Bandeja de ideas desde **Cursor iPhone**. No es producto. No es el Cerebro Digital.

La Mac baja esto con `git pull` (o abriendo el PR) y se trabaja en el chat local.

---

## Cómo usarlo (iPhone)

En el chat del agente, dicta o escribe. Ejemplos:

- `Anota: …`
- `Inbox: …`
- `Se me ocurrió … no implementes`
- Solo tira la idea. Si no pediste código, va aquí.

El agente **añade una entrada** (arriba = más reciente), **no toca código**, y abre un **PR** hacia `main`. El PR vive en GitHub:

https://github.com/NutriPlantPRO/NutriPlantPRO/pulls

---

## Cómo seguirlo (Mac)

1. Abrir el PR o `git pull` si ya está mergeado.
2. En el chat local: `lee docs/INBOX-MOVIL.md y sigue con la idea de …`

---

## Entradas

<!-- El agente inserta cada idea DEBAJO de este heading, más reciente primero. -->

### 2026-12-12 19:15 — Simulador de humedecimiento (3ª pestaña en Agua en suelo)

- **Estado:** Fases 1–2 en código + escenarios locales Fase 3 (2026-12-12) — falta deploy + prueba visual; ROSETTA/Radar PRO pendiente
- **Fuente:** Mac (brief largo + 4 capturas prototipo goteo/micro)
- **Tema:** NutriPlant / herramientas free

Ampliar **Agua en suelo y textura** con pestaña **3 · Simulador de humedecimiento**: goteo + micro, gráfica, optimizador, import lámina, vista superior micro, escenarios locales.

**Documento:** `docs/SIMULADOR-HUMEDECIMIENTO-CONCEPTO.md`  
**Código:** `assets/np-wetting-sim-core.js`, `assets/np-wetting-sim-ui.js`, pestaña 3 en `agua-disponible-textura-suelo-free.html`  
**Refs visuales:** `docs/assets/simulador-humedecimiento/`

### 2026-12-10 09:59 — Community PRO: FAB en login + ver sin cuenta / participar con cuenta

- **Estado:** en código (2026-12-10) — falta SQL Supabase `supabase-community-pro-public-read.sql` + deploy
- **Fuente:** Mac
- **Tema:** NutriPlant / Community PRO

FAB Community PRO en login (sin Chat). Ver muro sin cuenta; interactuar con cuenta; PayPal solo dashboard. Registro desde Community puede omitir PayPal. Fase web/SEO después.

**Documento:** `docs/COMMUNITY-PRO-LOGIN-FAB.md`

### 2026-12-01 13:39 — Radar Edáfico (SoilGrids) junto al Radar Satelital

- **Estado:** en curso (v1 en código 2026-12-01) — falta deploy Netlify + prueba real en dashboard
- **Fuente:** Mac (idea platicada con ChatGPT + docs ISRIC)
- **Tema:** NutriPlant / Dashboard PRO

Integrar SoilGrids (ISRIC) como proveedor de datos edáficos globales y crear la pestaña **Radar Edáfico** al lado de Lectura Satelital, reutilizando el mismo polígono del proyecto. Solo PRO; NutriPlant procesa, guarda e interpreta.

**Documento:** `docs/RADAR-EDAFICO-PLAN.md`

**Hecho en Mac (v1):** 3ª pestaña + `/api/radar-edafico` + `lib/soilgrids.js` (REST + caché `projects.data.radarEdafico`). Pendiente: deploy y mapas WCS/vs-lab.

### 2026-11-07 13:04 — ChatGPT: primer prompt / subtítulo con alcance de data del usuario

- **Estado:** hecha (repo 2026-11-08) — falta deploy + Actualizar/rescan en OpenAI
- **Fuente:** iPhone → PR #2
- **Tema:** plugin / ChatGPT

Al llamar el complemento NutriPlant en ChatGPT, a veces hay que insistir para que “sepa” y se adentre a la data del usuario; después ya nota hasta dónde puede llegar.

Idea: que desde el **primer prompt** o un **subtítulo / intent** del complemento en ChatGPT quede claro que puede acceder a la data del usuario (cuando hay sesión), para no depender de insistir.

**Hecho en Mac:** skill + `PUBLIC_INSTRUCTIONS` + subtítulo listing + `defaultPrompt` + MCP `prompts/*` declaran modos invitado vs sesión desde el inicio. Paquete: `chatgpt-plugins/nutriplant-pro/`.

### 2026-11-07 12:51 — ChatGPT complemento: acceso gratis con Manual + free

- **Estado:** hecha (repo 2026-11-08) — falta deploy + Actualizar/rescan en OpenAI
- **Fuente:** iPhone → PR #1
- **Tema:** plugin / ChatGPT

Hoy el complemento de ChatGPT pide usuario y contraseña: solo quien es usuario/suscriptor entra y ve proyectos + contexto. Quien no tiene cuenta no puede usarlo.

Idea: que **cualquiera** pueda interactuar al menos sin suscripción, con contexto y criterio NutriPlant PRO basado en el **Manual técnico** y lo **gratuito** (herramientas free). Quien sí esté suscrito inicia sesión y ve sus proyectos / contexto completo.

**Hecho en Mac:** MCP `0.7.0` con `securitySchemes` por tool (`noauth` free / `oauth2` suscriptor) + challenge OAuth solo en tools de cuenta. Login deja de ser muro de entrada.
