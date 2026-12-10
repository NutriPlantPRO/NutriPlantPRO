# Community PRO desde el login — spec de producto

## Estado del documento

- Tipo: propuesta de producto / UX — **Fase 1 en código (2026-12-10)**.
- Pendiente ops: correr `supabase-community-pro-public-read.sql` en Supabase + deploy.
- Fecha: 2026-12-10 (refinado mismo día: sesión única, copy registro, WhatsApp, sin CTAs auth en dashboard).
- Origen: idea dictada en chat Mac (FAB Community PRO en `login.html` + acceso con cuenta sin PayPal solo para mirar).
- Relacionado: `docs/COMUNIDAD-PRO-PLAN.md` (v1 actual = solo suscriptores activos).
- Inbox: `docs/INBOX-MOVIL.md` (entrada 2026-12-10).

**Objetivo de este doc:** dejar la idea fina antes de tocar código, para no romper el valor “exclusivo PRO”, el registro con PayPal, ni el RLS de Supabase. Principio UX: **que no se confundan** — una sola sesión NutriPlant; CTAs de entrar/registrarse solo donde hace falta (login / overlay Community), no en el dashboard.

---

## 1. Qué se quiere (intención)

Hoy Community PRO solo se descubre **después** de entrar al dashboard (o Plan PRO / Admin): dock flotante con **Chat IA + Community PRO**.

La idea:

1. En la **pantalla de login** también haya un botón flotante de **Community PRO** (mismo lenguaje visual que el dashboard).
2. En el login **solo** Community PRO — **sin** el botón del Chat IA (el chat sigue siendo cosa de sesión / dashboard).
3. Cualquiera ve el FAB y **puede mirar todo el muro sin cuenta**.
4. **Interactuar** (publicar / comentar / reaccionar) = hace falta **cuenta** NutriPlant. PayPal **no** es el candado del muro; PayPal sigue siendo el candado del **dashboard**. Desde Community se puede registrar omitiendo PayPal.

En corto: **Community PRO como escaparate + embudo**, no solo como muro cerrado detrás del dashboard.

### Una sola cuenta (no duplicar usuarios) — acordado 2026-12-10

| Idea incorrecta | Regla correcta |
|-----------------|----------------|
| “Usuario de Community” distinto al de NutriPlant | **No.** Es el **mismo** registro (`profiles` / auth Supabase), mismo correo, misma contraseña, misma data. |
| Registrarse en Community crea otra ficha | **No.** Un solo `user id`. Community solo es otra puerta de entrada a esa cuenta. |
| Para el dashboard hace falta otro usuario | **No.** El mismo correo/contraseña en el login del dashboard / Plan PRO. |
| Sin cuenta | **Ve** Community; no publica ni reacciona. |
| Sin PayPal (con cuenta) | **Participa** en Community. **No** entra al dashboard hasta PayPal. |

Flujo mental: *miro sin cuenta → me registro para participar → mismo usuario luego en el dashboard; si no pagué, el dashboard pide suscripción.*

---

## 2. Cómo está hoy (baseline técnico)

| Pieza | Estado actual |
|-------|----------------|
| FAB en `login.html` | **No existe.** Login = calculadoras + auth; no carga `np-community-pro.js/css`. |
| FAB en dashboard / Plan PRO / Admin | Dock `#npFabDock`: Chat IA + `#npCommunityFab`. |
| Quién lee el muro | Solo **suscriptor activo** (o admin / gracia de cancelación). UI: `hasCommunityAccess()` en `assets/np-community-pro.js`. |
| Si no hay acceso | Se abre el overlay pero `showGate()`: “exclusivo para suscriptores”. Mismo mensaje si no hay sesión o si hay cuenta `pending`. |
| Supabase RLS | `community_can_access()` = admin **o** `community_is_active_subscriber()`. Sin eso, **ni SELECT**. |
| MCP Community | Misma regla: sesión + suscriptor activo (`public-mcp-community.js`). |
| Registro en login | Modal “Crear Nueva Cuenta”; paso 4 PayPal con checkbox **obligatorio** (no se puede desmarcar). Cuenta nace en `subscription_status: 'pending'` hasta PayPal. |
| Acuerdo v1 en plan | “¿Sin suscripción? No lee ni escribe.” (`COMUNIDAD-PRO-PLAN.md` § Modelo de visibilidad). |

**Choque explícito:** esta propuesta **modifica** el acuerdo v1 de exclusividad de lectura. Hay que decidirlo a propósito, no “de paso” en UI.

---

## 3. Propuesta refinada: capas de acceso (**acordado 2026-12-10 — M2**)

| Capa | Quién | Qué puede hacer en Community PRO |
|------|--------|-----------------------------------|
| **A. Visitante** (sin cuenta) | Abrió login, tocó el FAB | **Ve el feed completo** (lo publicado). **No** puede publicar, comentar ni reaccionar. Al intentar interactuar → pedir **Iniciar sesión** o **Registrarte**. |
| **B. Con cuenta** (misma NutriPlant; con o sin PayPal) | Se registró o inició sesión | **Sí** puede interactuar (publicar / comentar / reaccionar), según lo acordado: el candado de interacción es **tener cuenta**, no el PayPal. |
| **Dashboard / Plan PRO** | Suscripción PayPal activa | **Sin cambio:** sin PayPal no entra al dashboard; mismo usuario/contraseña cuando se suscriba. |

**Regla en una frase:** *mirar no pide cuenta; participar pide cuenta; el dashboard pide PayPal.*

**Nota:** esto **relaja** el v1 (“solo suscriptores leen/escriben”). PayPal ya no es el candado del muro; sigue siendo el candado del **dashboard**. Spam: rate limit + cuenta real (email) al escribir.

---

## 4. UX en el login (detalle)

### 4.1 FAB

- Un solo botón flotante: **Community PRO** (ícono personas, misma marca / CSS que ya existe).
- Posición: mismo patrón visual que el dock del dashboard, pero **sin** slot de Chat IA (dock de un solo FAB o clase `np-login-fab-dock`).
- Visible aunque el registro esté cerrado (`NUTRIPLANT_REGISTRATION_OPEN = false`): en ese caso, al pedir “crear cuenta” se muestra el mensaje de registro cerrado ya existente — no inventar otro flujo.
- No mostrar puntito de “novedades” en login sin sesión (no hay `np_user` fiable). Con sesión B/C se puede evaluar después; **v1 de esta feature: sin puntito en login** para simplificar.

### 4.2 Al tocar el FAB (máquina de estados)

```
[Toca FAB Community PRO en login]
        │
        ▼
  Cargar feed en modo lectura (todo el mundo ve lo publicado)
        │
  ¿Hay sesión (cuenta NutriPlant)?
        │
   no ──┤── sí ──► Composer + reaccionar + comentar habilitados
        │
        ▼
  Feed visible; al tocar Publicar / Reaccionar / Comentar
  → sheet o franja: Iniciar sesión | Registrarte (+ WhatsApp si olvidó clave)
```

### 4.3 Auth cuando quiere **interactuar** (no para mirar)

El visitante **ya está viendo** el muro. No hace falta muro de login al abrir el FAB.

Cuando intenta participar (o toca un CTA “Únete para publicar”):

| Elemento | Contenido |
|----------|-----------|
| Mensaje | *“Para publicar, comentar o reaccionar crea tu cuenta o inicia sesión. Es la misma cuenta NutriPlant PRO.”* |
| Formulario mini | Correo + contraseña + **Iniciar sesión** |
| CTA | **Registrarte** → mismo modal del login, variante Community |
| Ayuda | WhatsApp si no recuerda correo/contraseña |

Misma sesión NutriPlant (`np_user` + Supabase). Queda abierta; no es otra cuenta.

**Tras login/registro ok:** el feed sigue abierto y se habilita la interacción. Sin PayPal igual puede participar en Community; **sin PayPal no entra al dashboard**.

### 4.4 Si no tiene cuenta → mismo registro, copy distinto

- CTA **Registrarte** abre el **mismo** lugar de suscripción/registro que ya existe en el login (no un segundo funnel).
- Flag `registrationSource = 'community_pro'`.
- **Texto de explicación al entrar por Community** (arriba del modal o bien visible en el paso de PayPal), para que no se confundan:

  > Llegaste desde Community PRO. Primero **regístrate** (correo y contraseña). Al terminar **ya tienes tu cuenta**: con eso puedes **publicar y participar** en el muro.  
  > **PayPal no es obligatorio** para Community. PayPal sí hace falta si quieres entrar al **dashboard PRO** (herramientas de pago).

- Permitir **omitir PayPal** en este camino (“Continuar sin suscribirme ahora” / checkbox no forzado).
- Al terminar sin PayPal: cuenta `pending`, sesión iniciada, **Community con interacción**; no fingir acceso al dashboard.
- Quien **sí** quiera suscribirse en ese momento: mismo PayPal de siempre.
- El camino **normal** “Crear Nueva Cuenta” desde el footer del login **sigue igual**: crear usuario + PayPal obligatorio. **No se cambia** ese funnel.

### 4.5 Dónde sí / no aparecen botones de auth (anti-confusión)

| Superficie | Iniciar sesión / Registrarte / “suscríbete para entrar” |
|------------|---------------------------------------------------------|
| Overlay Community en **login** (sin sesión) | Feed visible; CTAs de auth al **intentar interactuar** (o banner discreto “registrate para participar”). |
| Overlay Community en **login** (ya con sesión) | Feed + interacción; **sin** panel de login. |
| **Dashboard** (ya entraste) | Sin CTAs de iniciar sesión / registrarte. FAB = muro directo. |

Regla: **mirar libre; auth al participar.** En dashboard la sesión ya está.

### 4.6 Qué **no** va en el login

- Botón / dock del **Chat IA**.
- Composer, reacciones, “Publicar”, campana (en capa A/B).
- Prometer “ya eres PRO” solo por haberse registrado desde Community.
- Pedir login otra vez en Community si la sesión del login ya está viva.

---

## 5. Registro sin PayPal (solo vía Community)

| Tema | Regla propuesta |
|------|-----------------|
| Quién puede saltarse PayPal | Solo flujo desde FAB Community (`registrationSource = 'community_pro'`). |
| Estado en BD | `subscription_status: 'pending'` hasta que pague. |
| Dashboard / Plan PRO | Bloqueados para `pending` (**sin cambio**). |
| Community lectura | **Pública en el panel** (también sin cuenta). |
| Community escritura | Con **cuenta** autenticada (aunque `pending`). Ya no exige suscriptor activo. |
| Copy | Registro = participar en Community; PayPal = dashboard PRO. |
| Ya registrado sin PayPal | Mismo correo/contraseña; interactúa en Community; dashboard pide suscripción. |
| Olvidé clave | WhatsApp junto al auth al interactuar. |
| Registro cerrado | No cuentas nuevas; visitante sigue **viendo**; no puede registrarse hasta reabrir. |

---

## 6. Cambios técnicos (mapa, sin implementar aún)

Orden sugerido cuando se construya:

1. **Producto / copy / i18n** — textos gate, banner solo-lectura, variante registro.
2. **UI login** — markup FAB + CSS dock single; incluir `np-community-pro.css/js` en `login.html` con modo `loginSurface: true` (o data-attribute) para:
   - no buscar chat bubble;
   - montar mini-auth en lugar del gate genérico cuando `!user`;
   - modo read-only UI cuando user sin `hasCommunityAccess`.
3. **JS Community** — separar:
   - `canReadCommunity` → **siempre true** en UI del panel (o fetch público);
   - `canWriteCommunity(user)` → hay sesión / cuenta (no hace falta `subscription_status === active`).
4. **Supabase RLS / API** — hoy SELECT exige suscriptor. Para M2:
   - SELECT del feed: política **pública** (anon) **o** Netlify function de lectura pública (evitar filtrar emails de autor de más);
   - INSERT posts/comentarios/reacciones: `auth.uid()` presente (cuenta); **quitar** el requisito de suscriptor activo para escribir;
   - Dashboard auth: **sin cambio**.
5. **Registro** — rama `community_pro` que no force PayPal; no romper el checkbox del registro estándar.
6. **MCP** — **no** abrir Community anónimo en ChatGPT en esta fase. MCP sigue suscriptor (o se discute aparte). Este doc solo cubre UI web login.
7. **Seguridad** — rate limit de lectura si abre a todos los `authenticated`; no exponer emails de autores de más en capa B (mismas columnas públicas del feed actual).
8. **Actualizar** `COMUNIDAD-PRO-PLAN.md` § visibilidad cuando se **apruebe** este cambio (dejar de decir “sin suscripción = no lee”).

---

## 7. Riesgos y cómo no fallar

| Riesgo | Mitigación |
|--------|------------|
| Devaluar “exclusivo PRO” | Lectura con cuenta ≠ participación. Mensajes claros. Escritura sigue de pago. |
| Cuentas fantasma solo para leer (y nunca pagan) | Aceptable como embudo; medir conversión B→C. Opcional después: tope de posts visibles sin sub. |
| Gente cree que con cuenta ya tiene dashboard PRO | Banner + bloqueos actuales del dashboard intactos. |
| Registro general deja de pedir PayPal por bug | Flag estricto `registrationSource`; tests manuales de ambos caminos. |
| RLS mal abierto | Nunca dar INSERT a no-suscriptores. Probar con usuario `pending` en SQL. |
| Login + overlay + modal pelean el scroll en móvil | Un solo modal a la vez; FAB `z-index` alineado al dashboard. |
| Scraping del muro | Exige auth; no endpoint público sin JWT. |
| Confusión con Chat en login | No montar FAB de chat; no cargar burbuja IA. |

---

## 8. Decisiones pendientes (para cerrar antes de code)

Marcar al acordar:

| # | Pregunta | Opciones | Recomendación |
|---|----------|----------|---------------|
| P1 | ¿Quién lee el muro en el FAB? | cuenta / anónimo | **Anónimo ve todo** (M2) — **acordado** |
| P2 | ¿Auth al abrir o al interactuar? | al abrir / al interactuar | **Al interactuar** — **acordado** |
| P3 | ¿Registro sin PayPal solo desde Community? | solo Community / también general | **Solo Community** — **acordado** |
| P4 | ¿Escribir con cuenta `pending` o solo PayPal activo? | cuenta / solo sub | **Con cuenta** (participar); PayPal = dashboard — **acordado** |
| P5 | ¿Actualizar acuerdo v1 del plan? | sí | **Sí**, al implementar |
| P6 | ¿CTAs auth en dashboard Community? | no | **No** — **acordado** |
| P7 | ¿Misma sesión NutriPlant? | sí | **Sí** — **acordado** |
| P8 | ¿WhatsApp si olvidó clave? | sí | **Sí** — **acordado** |

---

## 9. Criterios de aceptación (cuando se implemente)

- [ ] En `login.html` se ve FAB Community PRO y **no** FAB Chat IA.
- [ ] Visitante toca FAB → **ve el feed**; no puede publicar/reaccionar/comentar hasta cuenta.
- [ ] Al intentar interactuar → Iniciar sesión / Registrarte + WhatsApp.
- [ ] Con cuenta (aunque `pending`) → puede interactuar en Community.
- [ ] Misma sesión; reabrir no pide login otra vez.
- [ ] Registrarte desde Community puede omitir PayPal; footer normal **sigue** con PayPal obligatorio.
- [ ] `pending` **no** entra al dashboard.
- [ ] Dashboard Community **sin** CTAs de login/registro.
- [ ] RLS/API: lectura pública del feed; escritura solo autenticados.
- [ ] Registro cerrado: se ve el muro; no se crean cuentas nuevas.

---

## 10. Copy borrador (es; i18n después)

- Banner visitante (discreto): *“Estás mirando Community PRO. Regístrate o inicia sesión para publicar, comentar y reaccionar.”*
- Al tocar interactuar: *“Para participar necesitas tu cuenta NutriPlant (la misma del dashboard).”*
- Ayuda: *“¿No recuerdas tu correo o contraseña? Escríbenos por WhatsApp.”*
- Registro desde Community: *“Al terminar el registro ya puedes participar en Community PRO. PayPal es solo si quieres el dashboard PRO.”*
- CTA omitir PayPal: *“Continuar sin suscribirme (usar Community; dashboard después)”*
- Botones al interactuar sin sesión: **Iniciar sesión** | **Registrarte**

---

## 11. Anti-confusión — dudas e ideas (2026-12-10)

Para que el usuario no mezcle “cuenta”, “suscripción” y “Community”:

| # | Riesgo de confusión | Idea / regla |
|---|---------------------|--------------|
| C1 | Creen que Community = otra app / otra contraseña | Copy fijo: *“Usa tu misma cuenta NutriPlant PRO.”* En mini-auth, no inventar marca paralela. |
| C2 | Tras registrarse sin PayPal intentan el dashboard | Volver a Community **ya pudiendo interactuar**; no mandar al dashboard. Login principal si `pending`: mensaje “falta suscribirte para el dashboard”. |
| C3 | Dos “Crear cuenta” con reglas distintas | Misma pantalla; aviso visible si viene de Community. Footer = PayPal obligatorio. |
| C4 | Visitante no sabe por qué no puede publicar | Composer oculto o bloqueado; al tocar → auth. No errores crípticos. |
| C5 | FAB en login sin etiqueta = “¿qué es ese ícono?” | Tooltip / `title` **Community PRO** (ya); opcional micro-label la primera vez. No poner Chat al lado (evita “dos cosas raras”). |
| C6 | Sesión abierta en login pero el formulario de arriba sigue vacío | Tras login desde Community, sincronizar estado visual del login (ocultar form o mostrar “sesión activa / cerrar sesión”) para que no parezcan dos mundos. **Idea fuerte.** |
| C7 | Email de confirmación Supabase a medias | Si el signup pide confirmar correo antes de sesión: mensaje claro *“Revisa tu correo; luego inicia sesión aquí para ver Community.”* No dejarlos en limbo. |
| C8 | Palabras “suscribirte” vs “registrarte” | En overlay Community usar solo **Iniciar sesión** + **Registrarte**. “Suscribirte / PayPal” solo en el paso de pago o en el banner de capa B. |

**Dudas que aún conviene cerrar contigo (producto):**

1. **¿El formulario grande del login, con sesión ya abierta vía Community, se transforma** (mensaje “Ya iniciaste sesión” + cerrar sesión / ir a Community) o se deja igual? → Recomiendo transformarlo (C6).
2. **¿Capa B en dashboard?** **Acordado:** `pending` **no** entra al dashboard (como hoy). Mismo correo/contraseña; al intentar entrar, mensaje claro de que falta suscribirse con PayPal. Community en login = donde sí puede estar sin pagar.
3. **¿Ver sin cuenta?** **Sí, feed completo** (M2) — **acordado.** Interactuar = con cuenta.
4. **¿Usuarios duplicados?** **No** — **acordado.**

---

## 12. Community en la web / Google / IA — intención acordada (2026-12-10)

### Cómo lo quieres entender (claro)

Igual que el **Manual técnico** está publicado y cualquiera puede abrirlo en la web:

- Lo que se publica en **Community PRO** también debe poder estar **disponible en la web** (página pública, no solo dentro del panel).
- Si un técnico / “doctor” **busca** en Google (ej. lámina de riego, fracturas, etc.), que **pueda aparecer** Community como **alternativa** en los resultados — “un poco”, como a veces salen notas de LinkedIn o Facebook — no necesariamente ser el #1, pero **sí existir** como fuente.
- El contenido en esa página = **tal cual** lo que el usuario vería en Community (el texto del post), no un resumen vacío distinto.
- **Interactuar** (comentar, reaccionar, publicar) sigue pidiendo **cuenta** en NutriPlant; la web pública es para **leer / descubrir**.

Eso encaja con M2 (mirar sin cuenta) y lo extiende: no solo en el FAB, también en **URLs que Google e IAs puedan encontrar**.

### Hoy vs lo que falta

| Pieza | Hoy | Para tu idea |
|-------|-----|----------------|
| Guardado en Supabase | Sí | Ya está |
| Ver en el panel sin cuenta (M2) | Aún no (spec) | Fase FAB login |
| URL pública tipo manual (`/community/...` o similar) | **No** | Hace falta |
| Google / IA web encuentran el texto | **No** | Indexar esas URLs (`sitemap`, título, cuerpo) |
| Comentar desde Google | N/A | CTA → NutriPlant + cuenta |

### Cómo lo implementaría yo (sin enredar)

**Fase A — FAB + M2** (login): ver en panel; interactuar con cuenta.  
**Fase B — Web pública (esta idea):**

1. Una **página pública por publicación** (como una entrada del manual): título + cuerpo + autor display (sin email) + fecha + enlace “Abrir en Community PRO / Participar”.
2. Un **índice** o listado reciente opcional (`/community/` o bajo el sitio).
3. `sitemap.xml` + metadatos básicos para que Google las descubra “un poco” con el tiempo (no es magia inmediata).
4. Misma fuente de datos que el muro (no duplicar redacción a mano).
5. Moderación: si un post se borra o deja de ser público, la URL responde 404 o noindex.

**Arranque prudente (recomiendo):** al inicio indexar posts **oficiales** + los que el admin marque “visible en web”; luego, si quieres, **todo** el muro público de lectura. Así controlas calidad tipo manual antes de indexar todo el UGC.

Equivalente en la tabla vieja: intención = **O2** (contenido completo en web), con ramp-up tipo **O3→O2** y opcional **O5** (por post).

### Relación con el manual y la IA

- **Manual** = doctrina NutriPlant, estable.  
- **Community en web** = experiencias / notas de campo, otra voz; aparece como **alternativa** en búsqueda.  
- **IA (ChatGPT MCP):** puede seguir leyendo con tools; a medio plazo también podrá citar las URLs públicas como el manual.

**Estado Fase 2 (código 2026-12-10):**

| Pieza | Ruta |
|-------|------|
| Índice público | `/community/` → `community/index.html` |
| Post (SSR SEO) | `/community/p/:id` → Netlify `community-post` |
| Estilos / listado JS | `community/assets/*` |
| Sitemap | entrada `/community/` en `sitemap.xml` |
| Enlace en panel | “Ver en la web” por post |
| Footer login | enlace Community PRO |

Google tarda en indexar; el contenido ya es crawlable tras **deploy**. La función usa `SUPABASE_URL` + `SUPABASE_ANON_KEY` (o service role) en Netlify.

---

## 13. Extras hechos (2026-12-10) + siguiente paso

| Extra | Estado |
|-------|--------|
| C6 sesión visible en login | Hecho |
| Sitemap dinámico posts | `/community-sitemap.xml` + `robots.txt` |
| MCP Community lectura sin login | Hecho (`auth: false` + tools públicas) |

**Siguiente (tú):** deploy Netlify → probar login FAB, `/community/`, un post, `/community-sitemap.xml`. Search Console opcional.
