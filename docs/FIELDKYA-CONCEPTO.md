# FieldKYA — documento maestro de conceptualización

**FieldKYA by NutriPlant PRO**  
**Know Your Activities. SALES** · Conoce tus actividades. Ventas.

Marca madre: NutriPlant PRO  
Logotipo: `assets/Logo FieldKYA.png` (PNG oficial; no rediseñar, no deformar, no cambiar proporciones)  
Ruta prevista, aún no publicada: `https://nutriplantpro.com/fieldkya`  
Fecha de captura: 2026-12-10  
Estado: **Fase 1 arrancada (2026-12-14).** Login dual Applicate|FieldKYA + `/fieldkya` prelanzamiento solo admin. Sin registro público ni PayPal aún.

Este archivo es la fuente de la idea. El producto se construye cuando estas decisiones queden cerradas y se pida ejecutar por etapas.

---

## 0. Qué no se hace todavía

| Pieza | Ahora |
|--------|--------|
| Botón en el login | **Hecho.** Fila a mitades: Applicate izquierda, FieldKYA derecha → `/fieldkya/`. |
| Página `/fieldkya` | **Prelanzamiento.** Login; solo `admin@nutriplantpro.com` (o `profiles.is_admin`) entra. |
| Registro y empresas | **No** (registro público bloqueado; empresas después). |
| Suscripción PayPal | **No.** Al final. Montos base §25. |
| Tablas, permisos, Live, mapa | Pasos **1–3 hechos.** Mismo panel FieldKYA por rol (alcance distinto). Login: NutriPlant admin + admin empresa + vendedor invitado. Alta de vendedores/clientes: admin empresa y NutriPlant (asignable a vendedor). Admin NutriPlant: filtro global. Live completo después. |

NutriPlant PRO, Applicate y sus cobros actuales se quedan como están.

---

## 0.1 Decisiones por cerrar antes de construir

1. **Nombre visible — cerrado (2026-12-14).** El producto se llama **FieldKYA by NutriPlant PRO**. **KYA** = *Know Your Activities*. Eslogan: **Know Your Activities. SALES** (**SALES** en azul, destacado tras el logo). ES: Conoce tus actividades. Ventas. Se retiró *FieldLink* por registro de marca ajeno. Logotipo: `assets/Logo FieldKYA.png`. Categoría CRM / plataforma de gestión e inteligencia técnico-comercial agrícola.
2. **Quién paga — cerrado (2026-12-10).** Paga **quien registra la empresa** (administrador pagador). Ese registro abre la organización y la suscripción. Los ingenieros **no pagan** por su cuenta: el administrador los invita hasta el cupo de asientos comprados. Un asesor independiente también puede registrarse: él es la empresa y compra 1 asiento (o los que quiera). Ver §25.
3. **Cómo se cobra — base cerrada (2026-12-10); PayPal al final.** Modelo: **Pago de alta** **USD 399** + **asiento anual USD 59**. Todo por PayPal (misma app, plan nuevo). **Crear el plan y cablear cobro va al final** de la primera entrega útil, no al arrancar. Mientras tanto: activación manual / piloto desde superadmin. Ver §25.
4. **Primer corte de código.** La fase 1 (identidad, acceso, empresas, roles, licencias, equipos) es el techo inicial. El **panel del administrador del cliente** (ver seguimientos de 10–20 vendedores) se apoya en dashboard gerencial + Live + agenda; se profundiza en fases 2–3. PayPal Live al final.

Cuando una decisión se cierre, se anota en esta sección y no se reabre sin motivo.

---

## 0.2 Cómo encaja con lo que ya existe

- **Login.** Applicate ya tiene una tarjeta compacta con su logotipo (`assets/Applicate Logo.png`) que lleva a `/applicate/`. FieldKYA, el día que se publique, usa ese mismo gesto, debajo de esa tarjeta, con `assets/Logo FieldKYA.png`.
- **Cuenta.** Se evalúa el mismo inicio de sesión de NutriPlant PRO. Una suscripción de un producto no enciende el otro. Una persona puede tener los dos si tiene las dos licencias.
- **PayPal.** Misma app y mismas llaves que ya están en Netlify. El plan `PAYPAL_PLAN_ID` es solo la suscripción de NutriPlant PRO. Applicate no usa ese plan: es un cobro único por curso. FieldKYA, cuando haya precio, necesita **un plan de suscripción nuevo**, con su propio identificador. No se reutiliza el plan de PRO ni el cobro de Applicate.
- **Datos.** Tablas propias, con prefijo `fieldkya_`, aislamiento por empresa y permisos en base de datos. No se alteran tablas ni políticas de NutriPlant PRO ni de Applicate sin revisar antes sus dependencias.

---

# 1. Concepto general

FieldKYA by NutriPlant PRO es una plataforma de gestión e inteligencia técnico-comercial del sector agrícola.

Conecta en un mismo entorno:

- Empresas.
- Equipos comerciales.
- Ingenieros agrónomos.
- Asesores técnicos.
- Productores.
- Clientes.
- Unidades de producción.
- Actividades técnico-comerciales.
- Generación de demanda.
- Parcelas demostrativas.
- Cotizaciones.
- Cobranza.
- Oportunidades comerciales.
- Agendas y compromisos.
- Territorios comerciales.

La información se relaciona en una base de datos relacional.

FieldKYA incorpora funciones de un CRM y su alcance es el trabajo real del sector agrícola: la actividad técnica y la comercial viven juntas.

**Definición comercial:** plataforma de gestión e inteligencia técnico-comercial agrícola.

**Definición en inglés:** Agricultural Business & Field Management Platform.

**Referencia de categoría:** Customer Relationship Management (CRM).

---

# 2. Filosofía del producto

Los sistemas tradicionales de gestión comercial suelen contar visitas, imponer citas y supervisar de forma constante al vendedor.

FieldKYA organiza el trabajo de otra forma.

Una actividad técnico-comercial puede ser una llamada, un mensaje de WhatsApp, una recomendación técnica, una negociación, una evaluación demostrativa o un seguimiento de cobranza. La visita presencial es un medio, no la unidad obligatoria del sistema.

El valor de una actividad sale de su propósito, su resultado y lo que aporta a la relación comercial.

Principios:

- Facilitar el trabajo del ingeniero.
- Reducir la carga administrativa.
- Evitar registros duplicados.
- Organizar la información comercial.
- Dar continuidad a las relaciones con los productores.
- Generar conocimiento empresarial.
- Facilitar la colaboración del equipo.
- Dar visibilidad a las actividades relevantes.
- Promover decisiones basadas en información.
- Cuidar que la herramienta se sienta como apoyo y no como vigilancia.

No hay geolocalización permanente del personal ni check-in y check-out obligatorios.

---

# 3. Identidad visual

## Nombre oficial

FieldKYA by NutriPlant PRO

Field es el campo, el territorio y el trabajo agrícola. **KYA** = **Know Your Activities** (conoce tus actividades).

**Cambio de marca (2026-12-14):** el nombre anterior *FieldLink* se retiró porque ya existía registro de marca. El logotipo oficial pasa a ser `assets/Logo FieldKYA.png`. El archivo `FieldLink.png` quedó eliminado.

## Eslogan

Know Your Activities. **SALES**

Conoce tus actividades. Ventas.

**SALES** va en azul FieldKYA (`#0B3EA8`), con más peso tipográfico, para dejar claro que el producto es de ventas / gestión comercial.

## Logotipo

Archivo oficial: `assets/Logo FieldKYA.png`.

El símbolo junta un marcador de ubicación, un nodo de conexión, una hoja y líneas de cultivo. Se usa tal cual.

## Paleta

| Color | Código HEX | Aplicación |
|---|---|---|
| Azul principal | #0B3EA8 | Identidad, navegación y botones principales |
| Azul marino | #0A205F | Encabezados y textos destacados |
| Turquesa | #14B8A6 | Innovación, conexión y elementos secundarios |
| Verde | #22C55E | Crecimiento e indicadores positivos |
| Blanco | #FFFFFF | Tarjetas y superficies |
| Gris claro | #F5F8FA | Fondos de interfaz |

Los hex se pueden acercar a las variables CSS ya usadas en NutriPlant PRO para que el ecosistema se vea de la misma familia.

## Interfaz

Profesional, minimalista, moderna, tecnológica, corporativa, limpia, intuitiva, responsive y mobile-first.

Tarjetas, iconografía consistente, bordes suaves, espacios equilibrados y degradados discretos de azul a verde. La interfaz evita tablas saturadas, botones de más y formularios largos.

Idiomas desde el inicio: español e inglés, con el sistema de internacionalización que ya tiene NutriPlant PRO cuando se pueda reutilizar.

---

# 4. Lugar en el ecosistema

FieldKYA es un producto hermano de NutriPlant PRO. Vive junto a la nutrición vegetal, con su propia entrada, sus propios permisos y su propia licencia.

**NutriPlant PRO:** inteligencia agronómica, nutrición vegetal, fertirriego, análisis y gestión técnica de cultivos.

**FieldKYA:** inteligencia comercial, relaciones con productores, actividades, equipos, territorios y oportunidades.

**Applicate:** capacitaciones. Su tarjeta del login es la referencia visual del acceso futuro de FieldKYA.

## Acceso previsto

`https://nutriplantpro.com/fieldkya`

La página pública de NutriPlant PRO podrá mostrar el logotipo y una descripción breve. Al elegirlo, la persona llega a la presentación y al acceso de FieldKYA.

## Autenticación

Misma base de usuarios, si el análisis del proyecto lo confirma. Permisos y licencias separados.

- Una suscripción a NutriPlant PRO no activa FieldKYA.
- Una licencia de FieldKYA no activa NutriPlant PRO.
- La misma persona puede tener los dos.

---

# 5. Arquitectura organizacional

Multiempresa y multiusuario desde el diseño. Cada empresa tiene su espacio aislado.

```text
Empresa
→ Administradores
→ Coordinadores o gerentes
→ Equipos comerciales
→ Ingenieros o asesores
→ Clientes
→ Unidades de producción
→ Actividades y oportunidades
```

Una empresa puede tener regiones, zonas, sucursales o unidades de negocio. La jerarquía es flexible: una empresa chica puede operar con un administrador y sus ingenieros, sin niveles de más.

---

# 6. Roles y permisos

Los permisos se validan en servidor y en base de datos.

## Superadministrador de FieldKYA

Rol del propietario de la plataforma.

- Administrar empresas.
- Crear y activar licencias.
- Configurar planes.
- Consultar usuarios y estados de suscripción.
- Gestionar límites de usuarios.
- Suspender o reactivar accesos.
- Administrar configuración global.
- Consultar indicadores generales de uso.
- Gestionar soporte.

La información comercial privada de cada empresa queda restringida y auditada.

## Administrador empresarial (panel del cliente)

Es el **panel de administración del CRM dentro de su empresa**: quien pagó / registra y dirige a 10 o 20 vendedores. No es el superadmin de NutriPlant.

Gestiona gente y cupo:

- Invitar / desactivar usuarios hasta el cupo de asientos.
- Crear equipos y asignar roles.
- Reasignar carteras de clientes.
- (Al final) comprar más asientos y ver la suscripción.

Ve el trabajo del equipo (lo que más importa con 10–20 vendedores):

- **Seguimientos pendientes y vencidos** de toda la empresa o por vendedor.
- Quién atendió a quién esta semana / este mes.
- Clientes **sin seguimiento** (cuántos días sin actividad).
- Próximos compromisos de agenda del equipo.
- Live del equipo (qué se está registrando hoy).
- Cobertura por vendedor (clientes atendidos vs asignados).
- Actividades por categoría (demanda, cobranza, cotización, etc.).
- Comparar vendedores o equipos sin armar un “ranking de castigo”: prioridad a continuidad y resultados.

Configura la empresa:

- Territorios, categorías de actividades, permisos.
- Reportes y exportaciones.

**Asigna tareas al vendedor:** crea una actividad de las categorías del sistema (cobranza, demanda, venta, asesoría, etc.), la asigna a un vendedor concreto, con **fecha y hora** (la hora puede ser opcional si solo importa el día). Queda en la agenda y el semáforo del vendedor como **Por hacer**. El admin ve si la atendió, la reprogramó o la cerró.

## Coordinador o gerente

Misma lógica de visión de seguimientos, pero limitada a **su(s) equipo(s)**, no a toda la empresa.

- Ver su equipo y las carteras.
- Consultar Live, actividades, compromisos y agendas.
- **Asignar tareas categorizadas** a su equipo, con fecha y hora.
- Comentar actividades.
- Ver territorios y oportunidades.
- Identificar dónde hace falta apoyo.
- Consultar indicadores de resultados.

## Ingeniero, asesor o vendedor

Usuario operativo principal.

- Crear y administrar los clientes que tiene autorizados.
- Registrar actividades e historiales.
- Organizar su agenda: al categorizar una actividad, **poner fecha y hora** (programar o registrar cuándo ocurrió / cuándo la hará).
- Recibir tareas asignadas por admin/coordinador y cambiarles semáforo, fecha u hora si las reprograma.
- Gestionar oportunidades.
- Consultar sus indicadores.
- Ver sus clientes en el mapa.
- Adjuntar fotografías y documentos.
- Participar en Live según sus permisos.

---

# 7. Gestión de clientes

El **vendedor / ingeniero da de alta** a su cliente o prospecto. No depende del superadmin de FieldKYA ni de un alta central obligatoria.

Cada ficha concentra información e historial. Si cambia el responsable, **no se duplica**: se conserva el mismo perfil.

## Alta por el vendedor — clasificación

Al crear, lo primero es categorizar:

| Clasificación | Uso |
|---------------|-----|
| **Prospecto** | Aún no compra / en desarrollo comercial |
| **Cliente** | Relación comercial activa o ya consolidada |

Esa clasificación se puede **cambiar después** (prospecto → cliente cuando cierre, o al revés si queda inactivo). Es distinta del tipo de negocio (productor, distribuidor…) y del semáforo de actividades.

## Datos clave de la empresa / ficha (al registro)

Campos pensados para captura rápida en campo:

| Campo | Notas |
|-------|--------|
| Nombre de la empresa / razón comercial | Obligatorio |
| Identificador fiscal o clave de cliente | **Etiqueta flexible por país**: en México *RFC*; en otros puede llamarse NIT, RUC, CIF, tax ID, clave interna, etc. La empresa FieldKYA puede configurar el nombre del campo. Opcional al inicio si aún no lo tienen |
| Dirección | Calle / referencia, más país, estado, municipio, localidad cuando se puedan llenar |
| Teléfono de contacto | Principal; WhatsApp si es distinto |
| Correo | Opcional pero recomendado |
| Persona clave / tomador de decisión | Nombre y rol (dueño, gerente agrícola, etc.) — el contacto principal de la ficha |
| Ubicación | Ver §7.1 |
| Comentarios del vendedor | Libres: gustos, horarios en que lo encuentra, temas de interés, cuidados al visitar, etc. |

También quedan en la ficha (sistema o después): ingeniero responsable (quien da de alta), equipo, territorio, segmentación, fecha de registro.

## 7.1 Ubicación (coordenadas y mapa)

El vendedor puede ubicar al cliente de tres formas (combinables):

1. **Escribir coordenadas** (latitud / longitud) y **buscar / ubicar** en el mapa.
2. **Elegir un punto en el mapa** (tocar o arrastrar el marcador) y que se rellenen las coordenadas.
3. **Buscar dirección / lugar** en el mapa (si el proveedor cartográfico lo permite) y fijar el punto.

La ubicación es del **cliente o de su unidad**; no es tracking del vendedor.

## Tipos de negocio (además de prospecto / cliente)

Productor, empresa agrícola, distribuidor, comercializadora, vivero, consultor, asociación de productores, otros.

## Segmentación comercial

La configura cada empresa. Ejemplos: estratégico, alto potencial, desarrollo, mantenimiento.

## Estado comercial (ciclo)

Prospecto, en desarrollo, activo, inactivo — alineado con la clasificación prospecto/cliente y refinable por la empresa.

## Vistas

Tabla, tarjetas, buscador, filtros y mapa. Filtro claro: solo prospectos / solo clientes / todos.

---

# 8. Contactos y unidades de producción

## Contactos — agregar solo si hace falta

En el **registro inicial no se obliga** a llenar compras, pagos ni logística. El formulario pide lo mínimo (empresa + persona clave).

Después, o en el mismo alta si quiere, el vendedor pulsa **Agregar contacto** y elige el **tipo**:

| Tipo de contacto | Ejemplo |
|------------------|---------|
| Tomador de decisión / persona clave | Dueño, gerente |
| Contacto de compras | Quien pide / negocia producto |
| Contacto de pagos / cobranza | Quien autoriza o programa pagos |
| Contacto de logística | Entregas, almacén, rutas |
| Gerente agrícola / ingeniero | Campo |
| Producción | Encargado de rancho |
| Otro | Libre |

De cada contacto: nombre, puesto, teléfono, WhatsApp, correo, notas. Se pueden agregar **varios** del mismo tipo.

## Notas del vendedor (gustos e info clave)

En comentarios / notas de la ficha (y opcionalmente por contacto):

- Horarios en que sí lo encuentran.
- Gustos, formas de trato, temas sensibles.
- Intereses de producto o cultivo.
- Cualquier info que ayude al siguiente seguimiento.

Eso es conocimiento del vendedor, no un formulario rígido.

## Unidades de producción

Un cliente puede tener varios ranchos/unidades: nombre, ubicación, coordenadas (mismo gesto de mapa), cultivo, variedad, superficie, sistema de producción, riego, observaciones.

Ejemplo: Agrícola del Sur → Rancho Los Pinos (30 ha aguacate), La Esperanza (15 ha frambuesa), El Mirador (20 ha aguacate).

Polígonos de parcela: versión posterior.

---

# 9. Perfil del cliente

Centro de información del cliente, en pestañas:

- Resumen.
- Actividades.
- Contactos.
- Unidades de producción.
- Oportunidades.
- Documentos.
- Agenda.
- Ubicación.

El resumen muestra responsable, estado, cultivos, superficie total, última actividad, próximo seguimiento, oportunidades abiertas, demostrativas activas e historial reciente.

La línea del tiempo lista las actividades con color, icono y título, por ejemplo: cobranza, cotización, generación de demanda, evaluación demostrativa, asesoría técnica.

---

# 10. Actividades técnico-comerciales

La actividad es la unidad principal de información. La visita no es obligatoria.

## Categorías

| Categoría | Color sugerido | Iconografía |
|---|---|---|
| Generación de demanda | Verde | Crecimiento vegetal |
| Asesoría técnica | Azul | Planta o herramienta técnica |
| Parcelas demostrativas | Morado | Experimentación |
| Cotización | Naranja | Documento |
| Seguimiento comercial | Turquesa | Conversación |
| Venta | Verde esmeralda | Confirmación |
| Cobranza | Amarillo ámbar | Cartera |
| Prospección | Índigo | Objetivo |
| Capacitación | Azul claro | Libro |
| Otras actividades | Gris | Actividad general |

Cada empresa puede personalizar categorías.

La **categoría** dice *qué tipo* de trabajo es (cobranza, demanda, asesoría…). Se elige al crear y **se puede cambiar después** si se clasificó mal.

## Estado del seguimiento (semáforo)

Además de la categoría, cada actividad o compromiso de seguimiento lleva un **estado** que se ve como semáforo y **se puede cambiar en cualquier momento**:

| Estado | Semáforo | Significa |
|--------|----------|-----------|
| **Por hacer** | Rojo / ámbar fuerte | Todavía no se atiende; está en la cola |
| **En proceso** (pendiente activa) | Ámbar | Ya se empezó o está en seguimiento |
| **Hecha** | Verde | Cerrada; quedó registrada como realizada |

Reglas:

- Al crear una actividad **programada** (agenda / próxima acción), el estado inicial es **Por hacer**.
- Al registrar una actividad **ya ocurrida** en el momento, puede nacer directo en **Hecha**.
- El ingeniero o el admin puede pasar de Por hacer → En proceso → Hecha, o corregir si se marcó mal.
- Si la fecha acordada pasó y sigue en Por hacer o En proceso → se muestra **Vencida** (rojo) encima del semáforo, sin borrar el estado base hasta que la cierren o reprogramen.
- Pasar a **Hecha** es el mismo cierre que ya une historial, Live y dashboard: un solo registro, sin duplicar.

Así el panel del cliente con 10–20 vendedores filtra de un vistazo: ¿cuántas en rojo, cuántas en ámbar, cuántas en verde? por persona o por equipo.

**Categoría ≠ estado.** Categoría = tipo de actividad (colores de negocio). Semáforo = avance del seguimiento.

## Resultado del objetivo (al cerrar la actividad)

El semáforo solo dice si la actividad se **atendió**. No dice si el **objetivo comercial o de la visita** se cumplió.

Al pasar a **Realizada / Hecha**, en **todas las categorías** (no solo venta/cobranza/cotización), el vendedor declara con transparencia (obligatorio en el cierre):

| Resultado del objetivo | Significa |
|------------------------|-----------|
| **Se logró el objetivo** | La actividad cumplió lo que se buscaba (aunque no haya venta todavía) |
| **No se logró el objetivo** | Se hizo el trabajo, pero no se obtuvo lo buscado (ej. no hubo interés, no cobró, no aceptaron demo) |

Eso alimenta métricas de **objetivos logrados vs no logrados** en todas las tareas realizadas. **No** es “ganada / perdida” de una oportunidad: es el cierre honesto de *esa* actividad. En **Venta** o **Cobranza**, “no se logró” puede ir con monto estimado y aun así quedar claro que no se vendió o no se cobró.

Al mismo cierre se pide:

1. **Qué se realizó** (texto breve).
2. **Resultado del objetivo** (se logró / no se logró).
3. **Próxima acción** (opcional pero recomendada): qué sigue → puede **abrir una nueva actividad**.
4. La nueva actividad puede nacer **con fecha** o **sin fecha** (queda en la cola “sin agendar”; el vendedor la acomoda después).

## Actividades sin fecha (sin agendar)

Hay un lugar en la agenda para actividades **pendientes sin día fijo**: seguimiento dejado al cerrar otra, o tarea asignada por el admin sin fecha aún. No desaparecen: se listan aparte hasta que se les pone fecha o se cierran.

## Subcategorías de partida

**Generación de demanda:** presentación de producto, desarrollo de mercado, promoción, recomendación, reunión con productor, desarrollo de portafolio, identificación de necesidades.

**Asesoría técnica:** nutrición vegetal, fertirriego, interpretación de análisis, diagnóstico, recomendación, evaluación de cultivo.

**Parcelas demostrativas:** planeación, establecimiento, aplicación, evaluación, seguimiento, resultados, cierre.

**Cotización:** elaboración, envío, seguimiento, negociación, aceptación, rechazo.

**Cobranza:** recordatorio, seguimiento de factura, compromiso de pago, confirmación de pago, negociación de adeudo.

**Venta:** planeación de venta, pendiente de cierre, pedido, confirmación, seguimiento de entrega, cierre / concretada.

### Campos propios de la categoría Venta

Al elegir **Venta**, el formulario muestra (opcionales pero recomendados):

| Campo | Qué captura |
|-------|-------------|
| **Estimado de venta — dinero** | Monto y moneda (USD, MXN, etc.) |
| **Estimado de venta — volumen** | Cantidad de producto: toneladas, litros, galones, kg, u otra unidad que elija |
| Se puede llenar **uno, el otro, o ambos** | Ej. “$12,000 USD” y/o “5 t” / “2,000 L” |
| Producto(s) relacionado(s) | Del portafolio de la empresa, si ya existe |
| **Estado comercial de la venta** | Independiente del semáforo de seguimiento |

**Estado comercial de la venta** (se elige y se puede cambiar):

| Estado | Significa |
|--------|-----------|
| **Planeación de venta** | Se está armando / proyectando; aún no es un cierre en puerta |
| **Pendiente de cerrar** | Hay negocio a la vista; falta concretar |
| **Concretada** | Ya se cerró / se confirmó la venta |
| **No concretada** (opcional) | Se perdió o se descartó; no cuenta como vendido |

Reglas de lectura para dashboards y reportes:

- Solo lo **Concretado** suma a “ventas cerradas”.
- Planeación y Pendiente de cerrar alimentan **pipeline / estimado**, no se mezclan con lo ya vendido.
- El **semáforo** (Por hacer / En proceso / Hecha) sigue siendo el avance de la *actividad* (¿ya la registré / seguí?). El **estado comercial** dice si el *negocio* está planeado, pendiente o cerrado.

## Medio de interacción

Independiente de la categoría: presencial, WhatsApp, llamada, correo, videollamada u otro.

## Registro

Cliente, unidad de producción (opcional), categoría, subcategoría, **estado (semáforo)**, medio, **fecha** y **hora** (opcionales según el caso), título u objetivo, comentarios, resultado, productos, fotografías, documentos, oportunidad, próxima acción, fecha de seguimiento, responsable, y si aplica **asignada por** (admin/coordinador).

El sistema guarda solo: empresa, autor, fecha de creación y fecha de modificación.

La fecha real de la actividad y la fecha de captura pueden ser distintas.

## Captura rápida

Obligatorios mínimos: cliente, categoría, estado (o se asume Por hacer / Hecha según el contexto), fecha y una descripción o comentario. Lo demás aparece según la categoría.

Ejemplos: cobranza puede pedir monto, moneda y fecha de compromiso; cotización, monto estimado y productos; **venta**, estimado en dinero y/o volumen (t, L, gal) más estado comercial (planeación / pendiente de cerrar / concretada); demostrativa, el vínculo a una demostrativa existente.

---

# 11. FieldKYA Live

Feed privado de la empresa. Al registrar una actividad, aparece en Live para quien tenga permiso.

Cada publicación muestra avatar, nombre, fecha de la actividad, hora de publicación, categoría, subcategoría, cliente, cultivo si aplica, descripción, resultado, fotos y próxima acción, con acceso al cliente y al detalle.

Las categorías se distinguen de inmediato. Arriba, un resumen del periodo (demanda, asesorías, demostrativas, cotizaciones, cobranza, ventas, seguimientos) que también filtra el feed.

Se puede comentar, reconocer, mencionar y abrir el detalle. Esos actos pueden avisar.

Filtros: ingeniero, cliente, categoría, subcategoría, cultivo, territorio, equipo, medio y periodo. Actualización dinámica, de preferencia en tiempo real.

Live no cruza empresas. Cobranza y otros datos sensibles pueden ocultar montos o documentos según el rol.

---

# 12. Agenda y asignación de tareas

Agenda personal y, con permiso, agenda de equipo. Vistas de día, semana, mes y lista.

Las piezas de la agenda son las **mismas actividades categorizadas** (demanda, asesoría, venta, cobranza, etc.), no un tipo aparte de “tarea genérica”.

## Quién programa

| Quién | Qué hace |
|-------|----------|
| **Administrador / coordinador** | **Asigna** al vendedor una actividad categorizada, con cliente (si aplica), categoría, título, **fecha y hora**, comentarios. El responsable es el vendedor. |
| **Vendedor** | Al crear o categorizar su actividad, **coloca también fecha y hora** (cuándo la hará o cuándo ocurrió). Puede reprogramar las suyas y, si la empresa lo permite, ajustar fecha/hora de una tarea que le asignaron. |

Hay actividades de día completo **sin hora obligatoria**; si hay cita, se pone hora.

## Campos

Título, cliente (opcional según el caso), categoría, subcategoría, **fecha**, **hora** (opcional), duración opcional, prioridad, comentarios, recordatorio, responsable, y si fue **asignada por** admin/coordinador.

Estados alineados al semáforo: **Por hacer**, **En proceso**, **Hecha**; más **Reprogramada** y **Cancelada**. Lo Por hacer / En proceso con fecha pasada se ve **Vencida** (rojo).

Al completar un compromiso, un solo proceso guarda la actividad, la suma al historial del cliente, la publica en Live si aplica, actualiza el dashboard y marca el compromiso. Una actividad también se puede registrar sin haberla programado. Un compromiso no cuenta como actividad realizada hasta que se cierra.

El vendedor ve en su panel y agenda: **mis tareas** (las que él creó + las que le asignaron). El admin filtra por vendedor y ve el estado de lo que asignó.

---

# 13. Territorio (FieldMap)

Mapa de clientes y unidades de producción.

**En el dashboard (Inicio), desde 2026-12-14:** espacio al lado de los indicadores con mapa de pines de clientes que tengan lat/lng. Al pasar el cursor: ventanita con nombre (y prospecto/cliente). Al hacer clic en el pin: abre **Actividades** filtradas a ese cliente (como un filtro). El admin ve la cartera de la empresa; el vendedor, la suya cuando tenga acceso operativo.

Marcadores, agrupación, mapa y satélite si el proveedor lo permite, búsqueda, coordenadas manuales, geolocalización puntual autorizada, ficha del cliente y abrir la ruta en una app de navegación.

Filtros: ingeniero, equipo, territorio, cultivo, tipo, segmentación, estado, última actividad, seguimientos pendientes y oportunidades.

El marcador muestra nombre, ubicación, cultivo, superficie, responsable, última actividad, próximo compromiso y oportunidades abiertas.

El mapa describe la cartera y la cobertura. Describe clientes y unidades, no la ubicación permanente de las personas. Rutas optimizadas y polígonos quedan para después.

---

# 14. Dashboard personal (panel del vendedor)

Cada ingeniero / vendedor tiene **su propio panel**, con la misma lógica visual que el del administrador, pero **solo de lo que él generó** y de **su cartera**.

Responde: **¿cómo van mis seguimientos, mis clientes y mis ventas?**

No ve el detalle de otros vendedores (salvo lo que Live de la empresa permita comentar, según permisos).

## Misma idea que el admin, alcance propio

| Bloque | En el panel del vendedor |
|--------|---------------------------|
| Semáforo | Sus actividades: Por hacer / En proceso / Hecha / Vencidas |
| Seguimientos vencidos | Solo los suyos |
| Sin seguimiento | Sus clientes/prospectos sin actividad en X días |
| Próximos 7 días | Su agenda (propias + asignadas por admin) |
| Cobertura del periodo | Sus clientes atendidos / asignados |
| Actividad por categoría | Demanda, asesoría, cotización, venta, cobranza… de lo suyo |
| Ventas | Sus estimados (planeación / pendiente) vs **concretadas** (dinero y/o volumen) |
| Live resumido | Sus últimas publicaciones (y el feed de empresa si tiene permiso) |
| Alertas suaves | Su cobranza, sus oportunidades, sus demostrativas |

También: total de clientes y prospectos asignados, activos, atendidos en el periodo, oportunidades abiertas.

Gráficas de categoría, evolución semanal/mensual, cultivos y territorio **de su cartera**.

Periodos: hoy, semana, mes, trimestre, año y rango. Cada número abre **sus** registros. No hay capturas paralelas para “llenar indicadores”.

**Una sola familia de paneles:** admin/coordinador = equipo (o empresa); vendedor = yo. Mismos bloques, distinto filtro de datos.

---

# 15. Dashboard gerencial (panel del administrador / cliente)

Pantalla principal del administrador o coordinador cuando la empresa tiene muchos vendedores (10, 20…). Responde: **¿cómo van los seguimientos del equipo?**

Misma estructura de bloques que el dashboard personal (§14), ampliada a toda la empresa o al equipo, con filtro por vendedor.

## Bloques que debe tener

| Bloque | Para qué |
|--------|----------|
| Semáforo del equipo | Conteos Por hacer / En proceso / Hecha / Vencidas, global y por vendedor |
| Seguimientos vencidos | Compromisos/actividades en rojo (fecha pasada sin cerrar), filtrable por vendedor |
| Sin seguimiento | Clientes asignados sin actividad en X días (7, 15, 30) |
| Próximos 7 días | Agenda consolidada del equipo |
| Cobertura del periodo | % clientes únicos atendidos / asignados, global y por vendedor |
| Actividad por vendedor | Resumen: cuántas actividades, categorías, estados, últimos registros |
| Ventas del equipo | Estimados vs concretadas, por vendedor (dinero y/o volumen) |
| Live resumido | Últimas publicaciones del equipo |
| Alertas suaves | Cobranza comprometida, oportunidades sin movimiento, demostrativas por evaluar |

Filtros: vendedor, equipo, territorio, periodo, categoría. Al tocar un número, abrir la lista de registros.

Comparaciones por ingeniero, equipo, territorio, cultivo, periodo y categoría.

Cobertura = clientes únicos atendidos en el periodo / clientes asignados en ese alcance × 100. Cinco actividades con el mismo cliente cuentan como un cliente atendido.

La lectura prioriza cobertura, resultados, continuidad, oportunidades, calidad del seguimiento y cumplimiento. El número de registros no se convierte en un ranking de personas.

**No es vigilancia GPS.** Es ver compromisos, historial y huecos de seguimiento para apoyar al equipo.

---

# 16. Oportunidades

*(Definición acordada 2026-12-14 — v1 a construir.)*

Una **oportunidad** es el hilo del **negocio posible** con un cliente (pipeline), no el semáforo de una visita. Puede vivir varias actividades (cotización, demo, seguimiento, venta).

## Tres capas (no mezclar)

| Capa | Pregunta | Valores |
|------|----------|---------|
| **Semáforo** (actividad) | ¿Ya la atendí? | Por hacer · En proceso · Realizada |
| **Resultado del objetivo** (actividad) | ¿Se logró lo que buscaba esa actividad? | Se logró · No se logró |
| **Etapa de oportunidad** (negocio) | ¿Dónde va el deal? | Identificada · En desarrollo · Propuesta presentada · En negociación · **Ganada** · **Perdida** · **En pausa** |

“Ganada / perdida” aplica al **negocio (oportunidad)**. “Se logró / no se logró” aplica al **cierre de la actividad**. Se puede marcar Realizada + no se logró el objetivo, sin mentir que hubo venta.

## Datos mínimos v1

| Campo | Notas |
|-------|--------|
| Cliente | Obligatorio |
| Nombre | Ej. “Paquete fertirriego · rancho X” |
| Etapa | Lista de arriba |
| Valor estimado + moneda | Opcional al inicio; útil en negociación |
| Responsable | Por defecto el vendedor que crea; el admin / NutriPlant / admin de empresa puede **asignar** a otro |
| Próxima acción | Texto + enlace a actividad (con o sin fecha) |
| Comentarios | Opcional |

## Cómo nace (v1)

- **Manual** desde Oportunidades o desde la ficha del cliente.
- Al **cerrar una actividad**, el vendedor decide (criterio propio) si eso abre o mueve una oportunidad; el sistema pregunta de forma simple, no inventa deals solos.
- Cotización / venta pueden **vincularse** a una oportunidad existente o crear una.
- Al dejar la oportunidad en **Ganada / Perdida / En pausa**, o al cerrar la actividad ligada, se pide **próxima acción** → puede abrir actividad nueva (con fecha o sin agendar).

## Vista

Lista + columnas por etapa (mismo espíritu que Semáforo, pero de negocio). Una oportunidad agrupa varias actividades; la generación de demanda sola no cuenta como venta. Montos: potenciales / cotizados / estimados (planeación·pendiente) / **vendidos (ganada·concretada)** / cobrados se leen aparte.

---

# 17. Parcelas demostrativas

Cliente, rancho, cultivo, variedad, superficie, producto, tratamiento, testigo, objetivo, fecha de establecimiento, responsable, estado, fotografías, observaciones y resultados.

Estados: planeación, establecida, en evaluación, finalizada, cancelada.

Cada demostrativa tiene su línea del tiempo. Esas actividades son el mismo registro que alimenta el historial del cliente y Live. Una integración técnica con NutriPlant PRO se evalúa después.

---

# 18. Cobranza

FieldKYA organiza compromisos y seguimientos comerciales. No sustituye un ERP ni un sistema contable.

Datos opcionales: cliente, referencia de factura, importe, moneda, vencimiento, fecha de compromiso, responsable, estado y comentarios.

Estados: pendiente, compromiso de pago, pago parcial, pagado, vencido.

Un compromiso de pago no es dinero cobrado. Los importes son seguimiento comercial, salvo una integración contable posterior que los valide. Los datos financieros tienen permisos propios.

---

# 19. Productos

Cada empresa carga su portafolio: nombre, categoría, fabricante, presentación, unidad, descripción y estado.

Se pueden vincular a actividades, demanda, cotizaciones, demostrativas, oportunidades y ventas. Sirve para ver qué se está promoviendo o evaluando. Inventario y facturación no entran en la primera versión.

---

# 20. Notificaciones

Centro interno: próximo compromiso, actividad vencida, seguimiento pendiente, comentario, mención, cliente asignado, oportunidad actualizada, evaluación demostrativa y compromiso de cobranza.

Preferencias por persona. El feed del equipo no dispara un aviso por cada actividad.

---

# 21. Reportes

Semanal de actividades, mensual comercial, demanda, cobertura, demostrativas, oportunidades, cobranza, por cliente, territorial, por ingeniero y por equipo.

Exportación a considerar: PDF, Excel y CSV, con identidad FieldKYA y, si se quiere, el logotipo de la empresa. Las exportaciones respetan permisos y aislamiento.

---

# 22. Navegación

Menú: Dashboard, Live, Clientes, Actividades, Agenda, Territorio, Oportunidades, Demostrativas, Cobranza, Productos, Equipo, Reportes, Configuración. Se recorta según el rol.

En teléfono, primero: Inicio, Live, registrar actividad, Clientes y Agenda. Un botón flotante registra una actividad desde cualquier sección.

---

# 23. Arquitectura técnica

Antes de escribir código, revisar el repositorio: autenticación, usuarios, suscripciones, base de datos, políticas, componentes, estilos, idiomas, almacenamiento y mapas.

Aprovechar Supabase, Netlify y lo que ya sirve. Sin cambios destructivos.

## Entidades propuestas

Nombres de trabajo, a ajustar tras revisar el esquema real:

`fieldkya_organizations`, `fieldkya_memberships`, `fieldkya_teams`, `fieldkya_team_members`, `fieldkya_territories`, `fieldkya_customers`, `fieldkya_customer_assignments`, `fieldkya_contacts`, `fieldkya_production_units`, `fieldkya_crops`, `fieldkya_activity_categories`, `fieldkya_activity_subcategories`, `fieldkya_activities`, `fieldkya_activity_attachments`, `fieldkya_activity_comments`, `fieldkya_activity_reactions`, `fieldkya_agenda_events`, `fieldkya_opportunities`, `fieldkya_demonstrations`, `fieldkya_collections`, `fieldkya_products`, `fieldkya_activity_products`, `fieldkya_notifications`, `fieldkya_licenses`, `fieldkya_audit_logs`.

## Principios

Relacional, identificadores únicos, llaves foráneas, aislamiento por empresa, roles, integridad, auditoría, paginación, índices, archivos privados, consultas contenidas y borrado lógico cuando corresponda.

Cada registro de negocio cuelga de su organización. Si se usa Supabase, las políticas de Row Level Security impiden leer o escribir datos de otra empresa. El filtro de la pantalla no es la seguridad.

## Una sola actividad

Un registro de actividad alimenta Live, el historial del cliente, los dos dashboards, los reportes y, si aplica, la oportunidad o la demostrativa. Live se arma con esas actividades autorizadas. No hay copias por módulo.

## Seguridad

Permisos en servidor y base de datos, archivos privados, enlaces temporales, auditoría, revocación al salir alguien del equipo, licencias separadas por producto, historial de la empresa conservado, y pruebas de que una organización no ve a la otra.

---

# 24. FieldKYA Intelligence

Fase posterior. Posible uso: resumir un cliente, armar el reporte semanal, señalar clientes sin seguimiento, sugerir la siguiente acción, detectar oportunidades, ver tendencias por territorio o producto, resumir demostrativas, revisar compromisos de cobranza y consultar indicadores en lenguaje natural.

Ejemplos: clientes de aguacate sin seguimiento en 30 días; oportunidades abiertas en Jalisco; demanda del equipo esta semana; cobranza de los próximos siete días; productos con más desarrollo este trimestre.

La consulta respeta el permiso de quien pregunta y solo ve datos autorizados. No inventa cifras ni modifica registros por su cuenta. Una unión con el complemento de NutriPlant PRO para ChatGPT se evalúa después.

---

# 25. Licencia y cobro

Producto comercial independiente. Mercado: organizaciones agrícolas con equipos técnico-comerciales.

Fabricantes de fertilizantes, distribuidores de agroinsumos, protección vegetal, bioestimulantes, semillas, consultorías, asesores independientes y organizaciones de productores.

## 25.1 Modelo comercial (base cerrada)

Un solo camino comercial para la primera versión: **empresa + asientos**, cobrado entero por PayPal.

Nombre comercial del cobro único: **Pago de alta**.

| Pieza | Qué es | Quién la paga | Monto base |
|--------|--------|----------------|------------|
| **Pago de alta** | Cobro **único** al abrir la empresa (implementación / activación) | Quien registra | **USD 399** una vez |
| **Asiento anual** | Derecho de un usuario activo durante 12 meses | La misma suscripción | **USD 59 / asiento / año** |
| Cupo | Número de personas que pueden entrar a esa empresa | Lo elige el administrador | Ej. empieza con 5; luego puede subir a 7 |

**Quién crea usuarios.** Tú (superadmin de FieldKYA) **no** creas a mano a los ingenieros de cada cliente. Quien registra queda como **administrador de su empresa**. Desde FieldKYA invita por correo (o genera accesos) hasta el cupo pagado. Si quiere más gente, compra más asientos y después invita.

**Asesor solo.** También cabe: se registra, paga el **Pago de alta** + 1 asiento, y trabaja solo. Si después contrata a alguien, agrega asientos.

## 25.2 Cómo cobra PayPal en este esquema

Misma app Live de NutriPlant. **No** se reutiliza `PAYPAL_PLAN_ID` de PRO. FieldKYA lleva su propio plan (o planes) de suscripción.

Flujo de alta (ejemplo con 5 usuarios):

1. En el registro elige **5 asientos**.
2. PayPal cobra en el mismo checkout:
   - **Setup fee** = **Pago de alta** = **399 USD**, una sola vez.
   - **Primer ciclo anual** = 5 × 59 = **295 USD**.
3. Total del primer cobro: **694 USD**.
4. Al año siguiente PayPal cobra solo la renovación: **5 × 59 = 295 USD** (sin volver a cobrar el Pago de alta).

Eso es lo que PayPal permite de forma natural: **cargo de configuración (setup fee) + suscripción recurrente**, con **cantidad (quantity)** = número de asientos.

## 25.3 Agregar asientos después

Desde FieldKYA → Equipo / Facturación, el administrador pide, por ejemplo, **pasar de 5 a 7**.

Comportamiento deseado:

1. FieldKYA pide a PayPal **revisar la suscripción** y subir la cantidad a 7.
2. PayPal cobra el tramo de los **2 asientos nuevos** (prorrateo del año en curso, o cobro inmediato del año completo de esos 2 — detalle menor, se fija al implementar).
3. Cuando el cobro confirma (webhook), FieldKYA sube el cupo a 7.
4. El administrador invita a las dos personas nuevas.
5. En la siguiente renovación anual PayPal cobra ya **7 × 59**.

Bajar asientos: se puede permitir solo hacia la siguiente renovación (no reembolso automático del año pagado), para no pelear con PayPal ni con la contabilidad del cliente.

## 25.4 Qué administra el cliente desde FieldKYA

Sin pedirte a ti un alta manual por cada ingeniero:

- Ver cupo comprado vs usuarios activos.
- Invitar / desactivar integrantes.
- Asignar roles (admin, coordinador, ingeniero).
- Comprar más asientos (PayPal).
- Ver estado de suscripción, próximo cobro y recibos que PayPal exponga.

Tú conservas el superadmin: ver empresas, suspender, soporte, y activación manual solo como excepción (cortesía, piloto, falla de webhook).

## 25.5 Montos base (cerrados)

| Concepto | Nombre en producto | Monto |
|----------|--------------------|-------|
| Cobro único al abrir | **Pago de alta** | **USD 399** |
| Renovación / derecho de usuario | **Asiento anual** | **USD 59 / usuario / año** |

Detalles menores para afinar al final (antes de crear el plan en PayPal Live):

- Mínimo de asientos al registrar (1, 3, 5…).
- Regla exacta de prorrateo al agregar asientos a mitad de año.
- Si el asesor de 1 asiento paga el mismo **Pago de alta** de 399 (por defecto: sí).

## 25.6 Orden de cobro en la ejecución

1. Construir producto (acceso, empresas, roles, cupo, panel del cliente).
2. Activar empresas a mano / piloto si hace falta.
3. **Al final:** crear plan PayPal Live (setup fee 399 + 59 × asiento / año) y cablear registro + ampliación de asientos.

## 25.7 Fuera de la primera versión

Planes con inteligencia artificial, packs fijos (10 / 25 / 50) sin cantidad variable, o cobro mensual pueden existir después. La primera versión apunta a: **Pago de alta + anual por asiento + ampliar cupo desde la app**.

---

# 26. Etapas

## Fase 1 — Fundamentos

Identidad, página de presentación, acceso propio, autenticación, empresas, roles, licencias y equipos. El botón del login entra en esta fase, no antes.

## Fase 2 — Núcleo

Clientes, contactos, unidades, categorías, actividades, historial y Live.

## Fase 3 — Organización

Agenda, territorio, dashboards, notificaciones y filtros.

## Fase 4 — Especialización

Oportunidades, demostrativas, cobranza, portafolio, reportes y exportaciones.

## Fase 5 — Expansión

Inteligencia artificial, puente con NutriPlant PRO y con ChatGPT, polígonos, rutas e integraciones.

---

# 27. Criterios de la primera versión útil

- Dos empresas no se ven entre sí.
- Un ingeniero crea clientes y registra lo que su permiso permite.
- Un coordinador ve solo sus equipos.
- Una actividad aparece en Live, historial y dashboard sin duplicarse.
- Cobranza y generación de demanda se distinguen a simple vista.
- Se puede registrar una actividad sin cita previa.
- Cerrar un compromiso de agenda crea un solo registro.
- El cliente conserva su historia si cambia el responsable.
- El mapa marca clientes y unidades.
- Reportes, documentos y consultas obedecen los mismos permisos.
- El flujo principal funciona en teléfono.
- La licencia de FieldKYA y la de NutriPlant PRO se encienden por separado.
- Lo que ya hace NutriPlant PRO sigue igual.

---

# 28. Cuando se pida construir

Primero un análisis del repositorio y una propuesta con:

1. Arquitectura actual.
2. Qué se reutiliza.
3. Qué es nuevo.
4. Rutas.
5. Modelo de datos.
6. Autenticación.
7. Aislamiento por empresa.
8. Roles.
9. Licencias.
10. Interfaz.
11. Plan por etapas.
12. Riesgos de tocar NutriPlant PRO.

Después se implementa por fases. El logotipo oficial y la paleta azul, turquesa y verde se respetan. Español e inglés desde el diseño de las pantallas nuevas.

---

# Visión

FieldKYA by NutriPlant PRO conecta personas, productores, actividades, territorios y oportunidades, y convierte el trabajo de los equipos agrícolas en inteligencia comercial.

Sirve para que el ingeniero gestione mejor, la relación con el cliente tenga continuidad y la empresa pueda crecer.

**Know Your Activities. SALES**
