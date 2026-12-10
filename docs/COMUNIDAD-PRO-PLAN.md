# Comunidad PRO — NutriPlant PRO

## Estado del documento

- Tipo: definición de producto + spec técnico + plan por etapas.
- Estado: **v1 lista para deploy/prueba** — Fases 0–5 en repo (2026-12-04). SQL ya corrido en Supabase.
- Fecha: 4 de diciembre de 2026 (actualizado mismo día).
- SQL: `supabase-community-pro.sql`
- Pasos: `docs/PASOS-SUPABASE-COMMUNITY-PRO.md`
- Origen: conversación ChatGPT + capturas de propuesta UI; capturado y estructurado en chat Mac.
- **Post-v1 (2026-12-10):** FAB Community PRO en `login.html` + lectura pública / escritura con cuenta — `docs/COMMUNITY-PRO-LOGIN-FAB.md`. SQL: `supabase-community-pro-public-read.sql` (correr en Supabase). Actualiza el § Modelo de visibilidad (ya no “solo suscriptores leen”).
- Mockups de referencia (ChatGPT → refinados aquí):
  - `docs/assets/comunidad-pro-fab-mock.png` — barra flotante vertical (IA + Comunidad).
  - `docs/assets/comunidad-pro-feed-mock.png` — ventana / muro Comunidad PRO.

Producto e idea cerrados para v1. Siguiente paso: Fase 1 (SQL + RLS) y luego UI. Este archivo sigue siendo la fuente de verdad.

---

## 1. Objetivo y pilares

Incorporar **Comunidad PRO**: red privada de conocimiento agronómico, exclusiva para suscriptores activos.

No es una red social general. Es un espacio de intercambio técnico (experiencias de campo, aportes, preguntas, criterios nutricionales) que complementa las herramientas actuales.

Con esta pieza, NutriPlant PRO queda en tres pilares:

1. Herramientas de cálculo y análisis agronómico.
2. Inteligencia artificial especializada (Chat IA + complemento ChatGPT).
3. Comunidad profesional de conocimiento colectivo.

**Valor estratégico:** retención, interacción entre suscriptores, biblioteca de conocimiento propio, diferenciación frente a “solo calculadoras + chat”.

### Modelo de visibilidad (acordado 2026-12-04)

**Una sola comunidad compartida** para todos los suscriptores activos (quien entra al dashboard PRO).

| Qué | Cómo |
|-----|------|
| ¿Quién ve el muro? | **Cualquiera** (panel login/dashboard; lectura pública). Interactuar = cuenta NutriPlant. |
| ¿Límite de usuarios en la comunidad? | **No** en v1. Crece con la base. Más adelante se mide uso y, si hace falta, se ponen topes o rate limits. |
| ¿Es privada por usuario? | **No.** No es como los proyectos (eso sí es de cada quien). El muro es colectivo. |
| ¿Dónde vive? | En la nube: tablas en **Supabase**, no en `localStorage` ni en el proyecto del usuario. |
| ¿Cuánto pesa? | v1 = **solo texto** + reacciones/comentarios. Ocupa poco frente a imágenes o proyectos. Se revisa consumo cuando haya volumen real. |
| ¿Un usuario nuevo ve el historial? | **Sí.** |
| ¿Sin cuenta? | **Lee**; no publica/comenta/reacciona. |
| ¿Cuenta sin PayPal? | **Participa** en Community. **No** entra al dashboard hasta suscribirse. |
| ¿Canceló suscripción? | Puede seguir con cuenta en Community; dashboard según reglas de gracia/PayPal. |

Eso es distinto al Chat IA o a un proyecto: ahí cada quien ve lo suyo. Aquí todos los PRO miran el **mismo** muro.

### Cómo se sincroniza con la nube (acordado 2026-12-04)

| Momento | Qué pasa |
|---------|----------|
| Abrir Comunidad (tocar el botón) | Se **consulta** Supabase: primeras ~10 publicaciones (+ estado del puntito / novedades). No hay que bajar todo el historial. |
| Scroll / “cargar más” | Se piden las siguientes 10. |
| Publicar, comentar o reaccionar | Se **guarda en la nube al momento** (insert/update). Los demás lo verán al abrir o al refrescar el muro. |
| Cerrar la ventana | No hace falta “subir un lote”; lo escrito ya quedó guardado en cada acción. |

En v1 no hace falta un sync en vivo tipo chat permanente; con **fetch al abrir** + **guardar en cada acción** alcanza. (Realtime Supabase queda como mejora opcional después.)

### Idioma: interfaz vs lo que escribe la gente (acordado 2026-12-04)

El dashboard ya tiene preferencia **es / en** (`np-i18n`). En Comunidad hay que separar dos cosas:

| Pieza | ¿Se traduce con el idioma del usuario? | Nota |
|-------|------------------------------------------|------|
| Botones, títulos, “Leer más”, “Publicar”, filtros, vacíos, errores | **Sí** | Igual que el resto del producto: textos nuestros en el catálogo i18n. |
| Categorías fijas del sistema | **Sí** (etiqueta UI) | En BD puede ir un `slug`; en pantalla se muestra traducido. |
| **Publicaciones y comentarios** (texto del suscriptor) | **No en v1** | Se guardan y se muestran **tal como los escribió** la persona. |

**Por qué no autotraducir el muro en v1:** traducir al vuelo cada post inglés→español (y al revés) según el idioma de quien mira es caro, imperfecto en jerga agronómica (meq/L, VPD, etc.) y otra capa de producto (API, costos, disclaimers). No es lo mismo que cambiar el idioma de la app.

**Experiencia v1:** entra en inglés → ve la **cáscara** en inglés; si alguien publicó en español, lee el post en español (y viceversa). Como un grupo técnico mixto.

**No confundir con el idioma de Google/Chrome:**

| Qué | Quién lo controla | ¿Traduce el muro? |
|-----|-------------------|-------------------|
| Idioma **dentro de NutriPlant** (es/en) | Preferencia del usuario en la app | Solo botones/textos **nuestros**. Los posts se quedan como los escribió el autor. |
| Idioma de la **cuenta Google / Chrome** | Ajustes del navegador o del teléfono | **No** es NutriPlant. Si Chrome (u otro) traduce la página y la persona acepta, **sí puede traducir** posts y comentarios ajenos **solo en su pantalla**. No quedan “bloqueados” por defecto. |
| API Translate / botón Traducir nuestro | Futuro, si lo activamos | Traducción a propósito, bajo demanda. |

**Chrome / traductor del navegador (duda aclarada):**

- **Sí se traducen** en la práctica: el traductor del buscador reescribe el texto visible del muro para ese usuario.
- **No cambia la nube:** en Supabase el post sigue en el idioma original; solo cambia lo que *ese* navegador muestra.
- Calidad uneven (a veces traduce mal términos técnicos). No es la experiencia “oficial” de NutriPlant; es un extra del navegador.

**Decisión producto (2026-12-04) — Comunidad PRO:**

- **No hace falta “desbloquear”** el muro: si el post/comentario no lleva `notranslate`, el traductor del navegador **ya puede** traducirlo. Eso es lo que queremos para el texto en lenguaje natural.
- **Sí seguir respetando** el criterio actual del producto: fórmulas, iones, óxidos, símbolos químicos (P₂O₅, NO₃⁻, meq, etc.) van con `notranslate` / `translate="no"` porque son **independientes del idioma** y se usan igual en todo el mundo.
- En la UI de Comunidad (chips, etiquetas nuestras con fórmulas, si las hay): mismo patrón que el dashboard.
- En el cuerpo libre que escribe el usuario: **no** envolver el post entero en `notranslate` (si no, Chrome no traduce el párrafo). Si más adelante detectamos símbolos conocidos y los envolvemos solo a ellos, mejor; no es obligatorio para v1.
- **No** tocar el i18n ya armado del resto del producto.
- Cómo está **hoy**: la página no está bloqueada entera; solo piezas técnicas llevan `notranslate`. Idioma oficial de la app = `np-i18n` (es/en).
- No hace falta API de Google Translate; lo hace el traductor del buscador en la pantalla de cada quien.

Experiencia oficial = idioma de la app + texto original del autor; el traductor del navegador es un plus voluntario.

### Nombre de marca: Community PRO (acordado 2026-12-04)

Tratar **Community PRO** como nombre de producto / marca (como NutriPlant PRO), no como frase a traducir.

| Aspecto | Decisión |
|---------|----------|
| Texto visible | Siempre **Community PRO** (español, inglés o cualquier idioma de la UI). |
| i18n | No cambia con `es`/`en`. Botones (“Publicar”, “Comentar”…) sí se traducen. |
| Traductor del navegador | Marcar el nombre con `notranslate` / `translate="no"` para que no lo conviertan a “Comunidad PRO” u otra variante. |
| Estilo | Tipografía con carácter de marca; tono **azul** alineado al plantón / identidad NutriPlant PRO (no verde genérico del mock si choca). |
| Uso | FAB, header de la ventana, referencias en copy. Subtítulos y microcopy alrededor sí van en el idioma del usuario. |

**Más adelante (opcional):** botón **Traducir** por publicación/comentario (bajo demanda), o avisar el idioma del post. No es bloqueante para lanzar.

#### Si algún día se añade “Traducir” — qué se ocupa (nota técnica)

| Enfoque | ¿Es “lógica nuestra”? | Complejidad | Calidad en agronomía |
|---------|------------------------|-------------|----------------------|
| Diccionario / reglas propias (if/else) | Sí | Baja de código, **inútil** para textos libres | Mala: nadie puede listar todo lo que escriben |
| API de traducción (DeepL, Google Translate, etc.) | No: servicio externo | **Media**: botón → llamar API → mostrar texto | Buena en general; unidades/fórmulas a veces se rompen |
| IA (p. ej. OpenAI, como el Chat IA) | Prompt + API que ya usamos | **Media**: similar a una llamada de chat corta | Mejor control (“no traduzcas meq/L, fórmulas, nombres de nutrientes”) |

- El **botón** en UI es simple.
- Lo que **no** es simple “con lógica sola nuestra” es entender y traducir bien un párrafo técnico libre: hace falta un **motor** (API MT o IA).
- Lo razonable: traducir **bajo demanda** (solo si pican Traducir), guardar opcionalmente la traducción en caché, y dejar claro que es traducción automática.
- **Fuera de v1.** No bloquea Comunidad.
- **Google Translate API ≠ Maps:** es otro producto de Google Cloud (Cloud Translation). Cobran por caracteres; hay cupo gratis mensual (~500 000 caracteres) y luego ~US$20 / millón. Hay que activar billing en Cloud; no viene con la API de Maps. Si algún día se traduce, valorar **reusar OpenAI** (ya en el stack) vs abrir esa factura nueva.

---

## 2. Integración visual en el dashboard

### Situación actual (repo)

- Botón flotante: `#chatBubble` / `.chat-bubble` en `dashboard.html` (texto “AI” + hoja).
- Panel overlay: `#chatPanel` / `.chat-panel` — no navega fuera del dashboard.
- Lógica: `chat-simple.js` / `chat.js` (`toggleChat`, `openChat`, etc.).

### Propuesta UI

Conservar el Chat IA. Unificar accesos en **una sola barra flotante vertical** (cápsula), para no saturar con varios FABs circulares.

| Zona | Acción | Notas visuales |
|------|--------|----------------|
| Superior | Asistente IA | Bloque azul NutriPlant + ícono sparkle / hoja existente |
| Inferior | Community PRO | Fondo claro + ícono de comunidad (dos personas); etiqueta marca fija |
| Indicador | Notificaciones | **Solo un puntito verde** mínimo en el acceso Comunidad (sin número) |

Referencia visual (acordada — así va el FAB):

![Botón flotante vertical IA + Comunidad](assets/comunidad-pro-fab-mock.png)

- **Una cápsula vertical** (pill), angosta, a la derecha: ocupa poco ancho.
- **Arriba:** acceso IA (bloque azul + ícono sparkle / hoja).
- **Abajo:** acceso Community PRO (ícono de personas, fondo claro).
- Solo íconos, sin texto en el FAB; minimalista.
- El puntito verde de novedad va en el ícono de Community PRO, no un número.

**Criterios de diseño**

- Colores azul / blanco de marca (y verdes del feed según mock de comunidad).
- Minimalista, discreto, usable en desktop y móvil.
- El FAB actual de IA no se elimina: se **evoluciona** a esta barra dual vertical.
- En móvil, la ventana Community PRO puede ocupar casi toda la pantalla (mismo patrón mental que el chat).

---

## 3. Ventana Comunidad PRO

Al tocar Comunidad PRO se abre un **overlay** sobre la herramienta actual (mismo patrón que `#chatPanel`): el usuario no abandona el módulo en el que trabaja.

### Contenido mínimo de la ventana

- Encabezado con identidad NutriPlant PRO + título marca **Community PRO** (igual en es/en; ver nombre de marca abajo).
- Subtítulo tipo: “Espacio exclusivo para suscriptores” (ese sí va en i18n).
- Cerrar (X).
- Buscador de publicaciones.
- Filtros por categoría (chips) y, cuando aplique, cultivo.
- Caja para crear publicación.
- Muro (feed) con carga progresiva.
- Dentro de la ventana: lista de actividad / avisos si hace falta (sin badge numérico en el FAB).
- En móvil: layout casi fullscreen.

Referencia visual:

![Muro Comunidad NutriPlant PRO](assets/comunidad-pro-feed-mock.png)

### Notas sobre el mock

El mock de ChatGPT usa verdes en chips/botones; al implementar, alinear con tokens reales del dashboard (azul marca + acentos ya usados) sin copiar el mock al pie de la letra si choca con el design system actual.

---

## 4. Publicaciones (v1 = solo texto)

Suscriptores activos pueden crear publicaciones de **texto** (sin imágenes en v1 — menos storage y complejidad).

### Campos por publicación

| Campo | Notas |
|-------|--------|
| Autor | Nombre visible; **avatar = iniciales** en círculo (color de fondo + letras contrastadas, paleta NutriPlant). Sin foto de perfil en v1. |
| Fecha / hora | Relativa en UI (“Hace 25 min”) + absoluta en datos |
| Título | Obligatorio o muy recomendado |
| Categoría | Ver §5 |
| Cultivo | Opcional (aguacate, tomate, berries, etc.) |
| Contenido | Saltos de línea, fórmulas, unidades, símbolos, emojis |
| Reacciones | Conteos por tipo |
| Comentarios | Hilo bajo la publicación |

El autor puede **editar** y **eliminar** sus propias publicaciones (ver permisos §9).

### Truncado en muro — “Leer más” (acordado 2026-12-04)

Si el texto de la publicación es **largo**, en el feed **no** se muestra entero de golpe:

1. Se reserva un **bloque compacto** que quepa bien en pantalla (unas cuantas líneas / altura máxima fija).
2. Al final del recorte: enlace **Leer más**.
3. Al tocarlo, el post **se expande in-place** y se ve el contenido completo.
4. Opcional al expandir: **Ver menos** para volver a compactar (útil en móvil).

Posts cortos (como el ejemplo del mock) se muestran completos, sin “Leer más”.

Ejemplo de tono (no es recomendación nutricional validada):

> **Balance iónico en soluciones nutritivas para tomate**  
> Durante la etapa productiva estoy trabajando con 8 meq/L K, 9 meq/L Ca y 4 meq/L Mg. ¿Qué relaciones usan ustedes y qué resultados han visto?

---

## 5. Categorías y etiquetas

### Categorías iniciales

1. Aportes técnicos  
2. Preguntas técnicas  
3. Nutrición vegetal  
4. Fertirriego  
5. Fisiología vegetal  
6. Suelos y calidad de agua  
7. Experiencias de campo  
8. Investigación  
9. Otros temas agronómicos  

### Cultivos / etiquetas

Etiquetas libres o catálogo corto inicial: aguacate, tomate, arándano, frambuesa, fresa, maíz, etc. Sirven para filtrar y para búsquedas MCP futuras.

---

## 6. Interacción

### Reacciones (v1) — set cerrado (acordado 2026-12-04)

**No** teclado libre de emojis. Solo estas opciones fijas (botones nuestros):

| Emoji | Significado |
|-------|-------------|
| 👍 | Me gusta |
| 🌱 | Excelente aporte |
| 💡 | Interesante |
| 👏 | Buen trabajo |
| 🤔 | Para reflexionar |

- Una reacción por usuario por publicación (cambiar o retirar).
- Mostrar conteo por tipo.
- En base de datos se guarda el **código** de la reacción (`like`, `sprout`, etc.), no un emoji arbitrario del usuario.
- El texto del post/comentario sí puede llevar símbolos técnicos; las **reacciones** van solo por este menú.

### Comentarios

- Comentar publicaciones.
- Responder a comentarios (hilos; profundidad a definir en implementación — v1 puede ser 1 nivel de reply).
- Cargar comentarios **bajo demanda** al abrir el hilo (no con el feed completo).

### Vista parcial + “Ver más” (acordado 2026-12-04)

Misma lógica de no saturar la pantalla:

| Pieza | Comportamiento |
|-------|----------------|
| **Publicación larga** | Preview truncado → **Leer más** → se expande todo el texto. |
| **Comentarios** | Mostrar primero un **puñado** (p. ej. 2–3, como en el mock). Si hay más: enlace **Ver más comentarios** → carga / revela el siguiente bloque. Así se puede ir pidiendo más sin tirar el hilo completo de una vez. |
| **Comentario muy largo** | Mismo patrón que el post: truncar + **Leer más** dentro del comentario. |

Conteo visible tipo “2 comentarios” / “N comentarios” sigue indicando cuántos hay en total.

---

## 7. Carga progresiva y rendimiento

- Primera carga: **10** publicaciones.
- Scroll / “cargar más”: +10.
- Orden: cronológico descendente (recientes primero); posts **fijados** por admin arriba.
- No descargar historial completo.
- Comentarios lazy + paginados (“ver más comentarios”).
- Cuerpo de post/comentario largo: truncado en UI; el texto completo sí puede venir en el payload del post o pedirse al expandir (decidir en Fase 2; v1 puede truncar solo en cliente).
- Búsqueda sobre histórico (consulta servidor / Supabase, no solo lo cargado en DOM).

Objetivo: UI rápida y consultas acotadas.

---

## 8. Notificaciones (internas, v1)

Eventos:

- Comentario en publicación propia.
- Respuesta a un comentario propio.
- Reacciones a publicación propia (agrupar para no spamear).
- Anuncio importante del administrador.

### Indicador en el FAB (acordado 2026-12-04)

**No** mostrar número de notificaciones (nada de “3”, “12”, etc.).

En el acceso **Comunidad** de la barra flotante:

- Si hay algo nuevo **sin abrir**: un **puntito verde** muy pequeño, leve, minimalista (esquina del ícono comunidad).
- Al **entrar** a Comunidad PRO (tocar ese acceso / abrir la ventana): el puntito **desaparece** (se marcan como vistas / leídas a nivel de “hay novedad”).
- Sin novedades: sin puntito; el botón se ve limpio.

Opcional más adelante: campanita *dentro* de la ventana para revisar el detalle de avisos. El FAB se queda solo con el puntito.

Fuera de v1: email / push.

---

## 9. Administración y permisos de edición (acordado 2026-12-04)

### Quién puede qué

| Acción | Suscriptor (autor) | Admin (`is_admin`) |
|--------|--------------------|--------------------|
| Crear post / comentario / reacción | Sí (suscripción activa) | Sí |
| Editar **su** publicación | Sí | Sí |
| Eliminar **su** publicación | Sí | Sí |
| Editar **su** comentario | Sí | Sí |
| Eliminar **su** comentario | Sí | Sí |
| Cambiar o quitar **su** reacción | Sí | Sí |
| Editar publicación o comentario **de otro** | No | **Sí** (único perfil) |
| Eliminar publicación o comentario **de otro** | No | **Sí** |
| Quitar / moderar reacciones ajenas | No | Sí (si hace falta) |

Solo el **perfil admin** puede tocar el contenido de terceros. No será el día a día, pero debe estar por si las dudas (spam, error, contenido inadecuado). El usuario normal solo gestiona lo suyo.

Desde la cuenta admin además:

- Publicaciones oficiales con distintivo **NutriPlant PRO / Admin** (o marca Community PRO).
- Fijar posts arriba.
- Gestionar categorías.
- Revisar reportes de usuarios.
- Restringir participación (mute / ban suave).
- Estadísticas básicas de participación.

**Arranque de la comunidad:** el admin publica primero (debates, casos, interpretaciones, criterios) para romper el hielo hasta que los suscriptores generen contenido solos.

---

## 10. Infraestructura (propuesta — adaptar al esquema real)

Aprovechar **Supabase** actual. Tablas candidatas (nombres orientativos):

| Tabla | Rol |
|-------|-----|
| `community_posts` | Publicaciones |
| `community_comments` | Comentarios |
| `community_reactions` | Reacciones (user + post + tipo, unique) |
| `community_categories` | Catálogo de categorías |
| `community_notifications` | Notificaciones por usuario |
| `community_reports` | Reportes de moderación |

**Reglas de diseño de datos**

- FK a `profiles.id` (o el id de usuario actual); no duplicar email/pago/perfil.
- Índices: `created_at`, `category_id`, `crop_tag`, `author_id`, `pinned`.
- Paginación por cursor (`created_at` + `id`) preferible a `OFFSET` grande.
- Módulo **independiente** de proyectos, radar, fertirriego, etc. (sin leer `projects.data` de otros usuarios).

Antes de SQL definitivo: revisar migraciones existentes, RLS patterns y cómo se valida `subscription_status` hoy (`active` / `cancelled` con gracia vía `next_payment_date`, ver `netlify/functions/lib/chat-credits.js` y Chat IA).

---

## 11. Seguridad y acceso

Exclusivo para **suscripción activa** (misma lógica de acceso PRO que el resto del producto).

| Regla | Detalle |
|-------|---------|
| Lectura / escritura | Solo suscriptores activos (+ admin) |
| Edición / borrado propio | Autor de post, comentario o reacción |
| Edición / borrado de terceros | **Solo admin** |
| Moderación extra (fijar, ban, reportes) | Solo admin |
| Privacidad | No exponer emails, pagos ni datos de proyectos/análisis privados |
| Antispam | Rate limits, validación de longitud, reportes |
| Baja de suscripción | Pierde acceso; aportes pueden permanecer en el historial colectivo (definir política de borrado en Términos) |
| Transparencia | Avisar que el contenido es visible para otros suscriptores y consultable vía complemento ChatGPT (solo lectura) |

Validar en: frontend, Netlify/API si aplica, y **RLS Supabase**.

---

## 12. Integración MCP (complemento NutriPlant PRO en ChatGPT)

Componente estratégico. Arquitectura lista desde v1 de datos; tools MCP pueden ir en una fase posterior.

Hoy el MCP público vive en `netlify/functions/nutriplant-public-mcp.js` + `lib/public-mcp-tools.js` (proyectos propios, calculadoras, catálogos). Comunidad = **nuevo conjunto de tools de solo lectura**.

### Tools orientativas

- `searchCommunityPosts`
- `getCommunityPost`
- `getCommunityComments`
- `getRecentCommunityPosts`
- `getCommunityCategories`

### Casos de uso

- ¿Qué han publicado sobre nutrición en aguacate?
- Resume la comunidad de esta semana.
- Busca experiencias de balances iónicos en tomate.
- Discusiones sobre bicarbonatos / Ca y VPD / fertirriego en berries.

### Requisitos

- Auth + suscripción activa en servidor.
- Diferenciar **opinión/experiencia de usuarios** vs recomendaciones científicas validadas.
- Citar autor visible, fecha y enlace profundo a la publicación cuando exista.
- **No** publicar ni comentar desde ChatGPT en la primera integración.
- No entrenar un modelo con el muro: retrieval directo a BD.
- No devolver contenido eliminado, restringido o privado.

---

## 13. Visión a largo plazo (fuera de v1)

- Fotos en publicaciones.
- Encuestas técnicas.
- Favoritos / guardados.
- Perfiles profesionales y seguimiento.
- Búsqueda semántica / embeddings.
- Resúmenes semanales automáticos.
- Destacados editoriales.
- Grupos por cultivo.
- Referencias científicas.

Prioridad v1: comunidad **funcional, estable, limpia y fácil**, sin sobrecargar el primer release.

---

## 14. Anclaje al código actual (checklist de análisis previo)

Antes de escribir SQL o UI:

1. [ ] Revisar `#chatBubble` / `#chatPanel` y estilos asociados (hoy “AI” circular).
2. [ ] Revisar gating de suscripción en dashboard + `chat-credits` / perfiles.
3. [ ] Revisar `is_admin` y panel admin para reutilizar patrones de moderación.
4. [ ] Revisar RLS existentes en Supabase (proyectos, profiles).
5. [ ] Revisar MCP público (`public-mcp-tools.js`) para el contrato de tools nuevas.
6. [ ] Definir deep links a una publicación (URL o query en dashboard).
7. [ ] Decidir: ¿queries directas Supabase desde el cliente con RLS, o Netlify Functions?

---

## 15. Plan de implementación por etapas

Las “fases 0 a 5” **no son cinco comunidades distintas**. Son el **orden de construcción** del mismo módulo: primero acordamos, luego base de datos, luego pantalla, luego admin/avisos, luego ChatGPT, luego pulido. Se hace de una en una para no romper lo que ya funciona.

| Fase | En criollo | Qué entregamos |
|------|------------|----------------|
| **0** | Platicar y cerrar idea | **Hecho** — este doc + mockups. |
| **1** | Guardar en la nube | **Hecho** — SQL corrido en Supabase. |
| **2** | Que se vea y se use | **Hecho** — FAB + overlay en dashboard. |
| **3** | Moderarte a ti y avisos | **Hecho** — 🔔 avisos, menú admin fijar/oficial/borrar, puntito. |
| **4** | ChatGPT solo lee | **Hecho** — tools MCP `search_community_posts`, etc. (requiere deploy Netlify). |
| **5** | Brillar | **Hecho (mínimo v1)** — i18n UI, disclaimer, rate limit cliente, empty states. |

### Fase 0 — Diseño y acuerdo (este documento)

- Cerrar copy, categorías, política de retención al cancelar, y si el FAB es vertical u horizontal en móvil.
- Alinear mock con identidad real (azul vs verdes del mock).
- **No** migraciones ni UI de producto todavía.

### Fase 1 — Datos + RLS (sí: hay que correr SQL en Supabase)

**Entregado en repo (2026-12-04):**

| Archivo | Uso |
|---------|-----|
| `supabase-community-pro.sql` | Tablas + RLS + triggers + seed de 9 categorías |
| `docs/PASOS-SUPABASE-COMMUNITY-PRO.md` | Checklist para correrlo en Supabase |

Incluye: `community_is_active_subscriber()` / `community_can_access()`, posts/comentarios/reacciones/notificaciones/reportes, soft-delete, admin edita cualquiera, notificaciones al comentar/reaccionar.

**Supabase:** corrido con Success (2026-12-04).  
**Participantes:** no hay tabla de “miembros”. Entran los mismos usuarios de `profiles` con suscripción activa (o admin); al publicar/comentar se guarda `author_id` / `user_id` → `profiles.id`. Nuevos y actuales: mismos criterios, sin alta aparte.  
**Siguiente código:** Fase 2 (FAB + overlay).

### Fase 2 — UI overlay + FAB dual

**Entregado (2026-12-04):**

| Archivo | Rol |
|---------|-----|
| `assets/np-community-pro.js` | Overlay, feed, publicar, reacciones, comentarios, gate, puntito |
| `assets/np-community-pro.css` | Dock vertical + panel |
| `dashboard.html` | Dock IA + Community PRO + scripts |
| `assets/np-i18n.js` | Textos UI `community.*` (es/en); marca fija Community PRO |

Incluye: leer más, ver más comentarios, admin/autor eliminar (menú ⋯), set cerrado de reacciones, carga 10+10.

**Probar:** recargar dashboard (hard refresh), tocar ícono personas, publicar un post de prueba.

### Fase 3 — Notificaciones + admin

**Entregado:** campana 🔔 + lista de avisos; puntito verde en FAB; menú ⋯ admin (fijar / oficial / eliminar). Stats/reportes UI avanzados: después si hace falta.

### Fase 4 — MCP solo lectura

**Entregado en repo:**

- Plugin **público** (`/mcp`): `netlify/functions/lib/public-mcp-community.js` + tools `search_community_posts`, etc. (suscriptor).
- Complemento **Socio Admin** (`/mcp-admin` / `nutriplantAdminQuery`): actions `community_search`, `community_recent`, `community_post`, `community_comments`, `community_categories`, `community_stats` — API **v2.18.0**. Solo lectura; puedes preguntar por posts/comentarios del muro (y ver email del autor en `community_post`).

Disclaimer en respuestas. **Activo tras deploy Netlify.**

### Fase 5 — Pulido

**Entregado (v1):** búsqueda, i18n UI, disclaimer en pie del overlay, rate limit publicar/comentar, empty/gate states.
Autotraducción de posts: **fuera de v1.**

---

## 16. Decisiones (cerradas para v1 — 2026-12-04)

| # | Pregunta | Acuerdo |
|---|----------|---------|
| D1 | FAB | Vertical en desktop y móvil (mock). |
| D2 | Título del post | Obligatorio. |
| D3 | Respuestas | 1 nivel (comentar / responder). |
| D4 | Usuario cancela suscripción | Sus aportes permanecen en el historial (salvo borrado). |
| D5 | Acceso a datos | Al implementar: mismo patrón que features similares con RLS (cliente Supabase si basta; Netlify si hace falta). |
| D6 | Moderación admin | Acciones en el overlay de Community PRO; reforzar en `admin/` después si hace falta. |
| D7 | Nombre | Marca fija **Community PRO** (no se traduce). |

Nada más bloquea el arranque de Fase 1. Detalles finos de UI/SQL se resuelven al implementar sin reabrir el producto.

---

## 17. Instrucciones de trabajo (para el agente / Mac)

1. Tratar este archivo como spec viva; actualizar estado al avanzar fases.
2. **No** eliminar ni romper Chat IA, proyectos, radar, MCP existente.
3. Implementación modular: archivos nuevos preferibles a mezclar lógica de comunidad dentro de `chat-simple.js`.
4. Antes de cambios estructurales: presentar diff de plan (fases) y esperar OK.
5. Cualquier mock nuevo o decisión de producto se anota aquí.

---

## 18. Resumen en una frase

**Community PRO** es un muro técnico privado para suscriptores (nombre de marca fijo en todos los idiomas), abierto como overlay desde un FAB compartido con el Chat IA, respaldado en Supabase con RLS, y preparado para consulta de solo lectura desde el complemento MCP de ChatGPT — sin convertir NutriPlant en una red social genérica.
