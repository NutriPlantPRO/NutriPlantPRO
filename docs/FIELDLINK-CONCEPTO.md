# FieldLink — documento maestro de conceptualización

**FieldLink by NutriPlant PRO**  
**Connect. Manage. Grow.** · Conecta. Gestiona. Crece.

Marca madre: NutriPlant PRO  
Logotipo: `assets/FieldLink.png` (PNG oficial; no rediseñar, no deformar, no cambiar proporciones)  
Ruta prevista, aún no publicada: `https://nutriplantpro.com/fieldlink`  
Fecha de captura: 2026-12-10  
Estado: **solo concepto.** No hay botón, ruta, registro, tablas ni cobro.

Este archivo es la fuente de la idea. El producto se construye cuando estas decisiones queden cerradas y se pida ejecutar por etapas.

---

## 0. Qué no se hace todavía

| Pieza | Ahora |
|--------|--------|
| Botón en el login | **No.** Cuando se ponga, va debajo del acceso de Applicate, con el mismo tipo de tarjeta: logotipo + frase corta. |
| Página `/fieldlink` | **No.** |
| Registro y empresas | **No.** |
| Suscripción PayPal | **No.** Montos base ya definidos (§25); plan aún no creado. |
| Tablas, permisos, Live, mapa | **No.** |

NutriPlant PRO, Applicate y sus cobros actuales se quedan como están.

---

## 0.1 Decisiones por cerrar antes de construir

1. **Nombre visible.** El producto se llama **FieldLink by NutriPlant PRO**. La categoría, por si hace falta decirla, es *Customer Relationship Management* (CRM = gestión de la relación con el cliente). En pantalla manda FieldLink. La definición comercial es más precisa que la sigla: plataforma de gestión e inteligencia técnico-comercial agrícola.
2. **Quién paga — cerrado (2026-12-10).** Paga **quien registra la empresa** (administrador pagador). Ese registro abre la organización y la suscripción. Los ingenieros **no pagan** por su cuenta: el administrador los invita hasta el cupo de asientos comprados. Un asesor independiente también puede registrarse: él es la empresa y compra 1 asiento (o los que quiera). Ver §25.
3. **Cómo se cobra — base cerrada (2026-12-10).** Todo por **PayPal**, misma app que NutriPlant PRO, con **plan(es) nuevos** de FieldLink. Modelo: **Pago de alta** (una sola vez) + **suscripción anual por asiento**. Montos base: **USD 399** de alta + **USD 59 / asiento / año**. Al registrar elige cuántos asientos. Después, desde FieldLink, puede **agregar asientos** y pagar el incremento sin salir del producto. Detalles menores (mínimo de asientos, prorrateo al ampliar, caso de 1 asiento) se afinan al final. Ver §25.
4. **Primer corte de código.** La fase 1 de este documento (identidad, acceso, empresas, roles, licencias, equipos) es el techo inicial. Live, mapa, oportunidades, demostrativas, cobranza e inteligencia artificial quedan para fases posteriores.

Cuando una decisión se cierre, se anota en esta sección y no se reabre sin motivo.

---

## 0.2 Cómo encaja con lo que ya existe

- **Login.** Applicate ya tiene una tarjeta compacta con su logotipo (`assets/Applicate Logo.png`) que lleva a `/applicate/`. FieldLink, el día que se publique, usa ese mismo gesto, debajo de esa tarjeta, con `assets/FieldLink.png`.
- **Cuenta.** Se evalúa el mismo inicio de sesión de NutriPlant PRO. Una suscripción de un producto no enciende el otro. Una persona puede tener los dos si tiene las dos licencias.
- **PayPal.** Misma app y mismas llaves que ya están en Netlify. El plan `PAYPAL_PLAN_ID` es solo la suscripción de NutriPlant PRO. Applicate no usa ese plan: es un cobro único por curso. FieldLink, cuando haya precio, necesita **un plan de suscripción nuevo**, con su propio identificador. No se reutiliza el plan de PRO ni el cobro de Applicate.
- **Datos.** Tablas propias, con prefijo `fieldlink_`, aislamiento por empresa y permisos en base de datos. No se alteran tablas ni políticas de NutriPlant PRO ni de Applicate sin revisar antes sus dependencias.

---

# 1. Concepto general

FieldLink by NutriPlant PRO es una plataforma de gestión e inteligencia técnico-comercial del sector agrícola.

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

FieldLink incorpora funciones de un CRM y su alcance es el trabajo real del sector agrícola: la actividad técnica y la comercial viven juntas.

**Definición comercial:** plataforma de gestión e inteligencia técnico-comercial agrícola.

**Definición en inglés:** Agricultural Business & Field Management Platform.

**Referencia de categoría:** Customer Relationship Management (CRM).

---

# 2. Filosofía del producto

Los sistemas tradicionales de gestión comercial suelen contar visitas, imponer citas y supervisar de forma constante al vendedor.

FieldLink organiza el trabajo de otra forma.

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

FieldLink by NutriPlant PRO

Field es el campo, el territorio y el trabajo agrícola. Link es la conexión entre productores, ingenieros, empresas, información y oportunidades.

## Eslogan

Connect. Manage. Grow.

Conecta. Gestiona. Crece.

## Logotipo

Archivo oficial: `assets/FieldLink.png`.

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

FieldLink es un producto hermano de NutriPlant PRO. Vive junto a la nutrición vegetal, con su propia entrada, sus propios permisos y su propia licencia.

**NutriPlant PRO:** inteligencia agronómica, nutrición vegetal, fertirriego, análisis y gestión técnica de cultivos.

**FieldLink:** inteligencia comercial, relaciones con productores, actividades, equipos, territorios y oportunidades.

**Applicate:** capacitaciones. Su tarjeta del login es la referencia visual del acceso futuro de FieldLink.

## Acceso previsto

`https://nutriplantpro.com/fieldlink`

La página pública de NutriPlant PRO podrá mostrar el logotipo y una descripción breve. Al elegirlo, la persona llega a la presentación y al acceso de FieldLink.

## Autenticación

Misma base de usuarios, si el análisis del proyecto lo confirma. Permisos y licencias separados.

- Una suscripción a NutriPlant PRO no activa FieldLink.
- Una licencia de FieldLink no activa NutriPlant PRO.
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

## Superadministrador de FieldLink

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

## Administrador empresarial

- Crear equipos.
- Invitar usuarios.
- Asignar roles.
- Configurar territorios.
- Administrar clientes.
- Personalizar categorías de actividades.
- Ver dashboards de la empresa.
- Gestionar permisos.
- Consultar reportes.
- Reasignar carteras.

## Coordinador o gerente

- Ver su equipo y las carteras.
- Consultar Live, actividades, compromisos y agendas.
- Comentar actividades.
- Ver territorios y oportunidades.
- Identificar dónde hace falta apoyo.
- Consultar indicadores de resultados.

## Ingeniero, asesor o vendedor

Usuario operativo principal.

- Crear y administrar los clientes que tiene autorizados.
- Registrar actividades e historiales.
- Organizar su agenda.
- Gestionar oportunidades.
- Consultar sus indicadores.
- Ver sus clientes en el mapa.
- Adjuntar fotografías y documentos.
- Participar en Live según sus permisos.

---

# 7. Gestión de clientes

Cada cliente tiene un perfil con su información y su historia.

## Datos generales

Nombre comercial, productor o empresa, tipo, contacto principal, teléfono, WhatsApp, correo, país, estado, municipio, localidad, dirección, coordenadas, ingeniero responsable, equipo, territorio, segmentación, estado, fecha de registro y observaciones.

## Tipos

Productor, empresa agrícola, distribuidor, comercializadora, vivero, consultor, asociación de productores, prospecto y otros.

## Segmentación

La configura cada empresa. Ejemplos: estratégico, alto potencial, desarrollo, mantenimiento, prospecto.

## Estado comercial

Prospecto, en desarrollo, activo, inactivo.

## Vistas

Tabla, tarjetas, buscador, filtros y mapa.

Si cambia el ingeniero responsable, el cliente no se duplica. El historial se queda en el perfil. Puede haber un responsable principal y colaboradores.

---

# 8. Contactos y unidades de producción

Un cliente puede tener varios contactos y varias unidades.

**Contactos:** propietario, gerente agrícola, ingeniero, compras, administrador, producción, otros.

**Unidad de producción:** nombre del rancho, ubicación, coordenadas, cultivo, variedad, superficie, sistema de producción, sistema de riego, observaciones.

Ejemplo: Agrícola del Sur, con Rancho Los Pinos (30 ha de aguacate), Rancho La Esperanza (15 ha de frambuesa) y Rancho El Mirador (20 ha de aguacate).

Cada unidad puede tener su ubicación y sus actividades. En una versión posterior se podrán dibujar polígonos.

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

## Subcategorías de partida

**Generación de demanda:** presentación de producto, desarrollo de mercado, promoción, recomendación, reunión con productor, desarrollo de portafolio, identificación de necesidades.

**Asesoría técnica:** nutrición vegetal, fertirriego, interpretación de análisis, diagnóstico, recomendación, evaluación de cultivo.

**Parcelas demostrativas:** planeación, establecimiento, aplicación, evaluación, seguimiento, resultados, cierre.

**Cotización:** elaboración, envío, seguimiento, negociación, aceptación, rechazo.

**Cobranza:** recordatorio, seguimiento de factura, compromiso de pago, confirmación de pago, negociación de adeudo.

**Venta:** pedido, confirmación, seguimiento de entrega, cierre.

## Medio de interacción

Independiente de la categoría: presencial, WhatsApp, llamada, correo, videollamada u otro.

## Registro

Cliente, unidad de producción (opcional), categoría, subcategoría, medio, fecha de la actividad, título u objetivo, comentarios, resultado, productos, fotografías, documentos, oportunidad, próxima acción, fecha de seguimiento y responsable.

El sistema guarda solo: empresa, autor, fecha de creación y fecha de modificación.

La fecha real de la actividad y la fecha de captura pueden ser distintas.

## Captura rápida

Obligatorios mínimos: cliente, categoría, fecha y una descripción o comentario. Lo demás aparece según la categoría.

Ejemplos: cobranza puede pedir monto, moneda y fecha de compromiso; cotización, monto estimado y productos; demostrativa, el vínculo a una demostrativa existente.

---

# 11. FieldLink Live

Feed privado de la empresa. Al registrar una actividad, aparece en Live para quien tenga permiso.

Cada publicación muestra avatar, nombre, fecha de la actividad, hora de publicación, categoría, subcategoría, cliente, cultivo si aplica, descripción, resultado, fotos y próxima acción, con acceso al cliente y al detalle.

Las categorías se distinguen de inmediato. Arriba, un resumen del periodo (demanda, asesorías, demostrativas, cotizaciones, cobranza, ventas, seguimientos) que también filtra el feed.

Se puede comentar, reconocer, mencionar y abrir el detalle. Esos actos pueden avisar.

Filtros: ingeniero, cliente, categoría, subcategoría, cultivo, territorio, equipo, medio y periodo. Actualización dinámica, de preferencia en tiempo real.

Live no cruza empresas. Cobranza y otros datos sensibles pueden ocultar montos o documentos según el rol.

---

# 12. Agenda

Agenda personal y, con permiso, agenda de equipo. Vistas de día, semana, mes y lista.

Se pueden programar visitas, reuniones, llamadas, seguimientos, generación de demanda, evaluaciones, cotizaciones, cobranza, capacitaciones y compromisos. Hay actividades de día completo, sin hora obligatoria.

Campos: título, cliente, categoría, fecha, hora opcional, duración opcional, prioridad, comentarios, recordatorio y responsable.

Estados: pendiente, en proceso, completada, reprogramada, cancelada. Lo pendiente con fecha pasada se ve vencido.

Al completar un compromiso, un solo proceso guarda la actividad, la suma al historial del cliente, la publica en Live si aplica, actualiza el dashboard y marca el compromiso. Una actividad también se puede registrar sin haberla programado. Un compromiso no cuenta como actividad realizada hasta que se cierra.

---

# 13. Territorio (FieldMap)

Mapa de clientes y unidades de producción.

Marcadores, agrupación, mapa y satélite si el proveedor lo permite, búsqueda, coordenadas manuales, geolocalización puntual autorizada, ficha del cliente y abrir la ruta en una app de navegación.

Filtros: ingeniero, equipo, territorio, cultivo, tipo, segmentación, estado, última actividad, seguimientos pendientes y oportunidades.

El marcador muestra nombre, ubicación, cultivo, superficie, responsable, última actividad, próximo compromiso y oportunidades abiertas.

El mapa describe la cartera y la cobertura. Describe clientes y unidades, no la ubicación permanente de las personas. Rutas optimizadas y polígonos quedan para después.

---

# 14. Dashboard personal

Indicadores del propio ingeniero, calculados de sus actividades y su cartera: clientes asignados, activos, atendidos en el periodo, pendientes de seguimiento, actividades, demanda, asesorías, demostrativas, cotizaciones, ventas, cobranza, oportunidades, próximos compromisos y vencidas.

Gráficas de categoría, evolución semanal y mensual, cobertura, cultivos, territorio, oportunidades, próximos compromisos y últimas piezas de Live.

Periodos: hoy, semana, mes, trimestre, año y rango. Cada número abre los registros que lo forman. No hay capturas paralelas para “llenar indicadores”.

---

# 15. Dashboard gerencial

Visión de la organización según el permiso: clientes por ingeniero, cobertura, atendidos, sin seguimiento, demanda, actividades, demostrativas, cotizaciones, oportunidades, ventas, cobranza, compromisos y territorio.

Comparaciones por ingeniero, equipo, territorio, cultivo, periodo y categoría.

Cobertura = clientes únicos atendidos en el periodo / clientes asignados en ese alcance × 100. Cinco actividades con el mismo cliente cuentan como un cliente atendido.

La lectura prioriza cobertura, resultados, continuidad, oportunidades, calidad del seguimiento y cumplimiento. El número de registros no se convierte en un ranking de personas.

---

# 16. Oportunidades

Nacen del perfil del cliente o de una actividad de generación de demanda.

Datos: cliente, unidad, responsable, nombre, cultivo, producto o solución, superficie potencial, volumen, valor estimado, moneda, probabilidad opcional, fecha estimada, etapa, próxima acción y comentarios.

Etapas: identificada, en desarrollo, propuesta presentada, en negociación, ganada, perdida, en pausa.

Más adelante, vista Kanban. Una oportunidad puede tener varias actividades. La generación de demanda no se cuenta sola como venta. El sistema separa montos potenciales, cotizados, vendidos y cobrados.

---

# 17. Parcelas demostrativas

Cliente, rancho, cultivo, variedad, superficie, producto, tratamiento, testigo, objetivo, fecha de establecimiento, responsable, estado, fotografías, observaciones y resultados.

Estados: planeación, establecida, en evaluación, finalizada, cancelada.

Cada demostrativa tiene su línea del tiempo. Esas actividades son el mismo registro que alimenta el historial del cliente y Live. Una integración técnica con NutriPlant PRO se evalúa después.

---

# 18. Cobranza

FieldLink organiza compromisos y seguimientos comerciales. No sustituye un ERP ni un sistema contable.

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

Exportación a considerar: PDF, Excel y CSV, con identidad FieldLink y, si se quiere, el logotipo de la empresa. Las exportaciones respetan permisos y aislamiento.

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

`fieldlink_organizations`, `fieldlink_memberships`, `fieldlink_teams`, `fieldlink_team_members`, `fieldlink_territories`, `fieldlink_customers`, `fieldlink_customer_assignments`, `fieldlink_contacts`, `fieldlink_production_units`, `fieldlink_crops`, `fieldlink_activity_categories`, `fieldlink_activity_subcategories`, `fieldlink_activities`, `fieldlink_activity_attachments`, `fieldlink_activity_comments`, `fieldlink_activity_reactions`, `fieldlink_agenda_events`, `fieldlink_opportunities`, `fieldlink_demonstrations`, `fieldlink_collections`, `fieldlink_products`, `fieldlink_activity_products`, `fieldlink_notifications`, `fieldlink_licenses`, `fieldlink_audit_logs`.

## Principios

Relacional, identificadores únicos, llaves foráneas, aislamiento por empresa, roles, integridad, auditoría, paginación, índices, archivos privados, consultas contenidas y borrado lógico cuando corresponda.

Cada registro de negocio cuelga de su organización. Si se usa Supabase, las políticas de Row Level Security impiden leer o escribir datos de otra empresa. El filtro de la pantalla no es la seguridad.

## Una sola actividad

Un registro de actividad alimenta Live, el historial del cliente, los dos dashboards, los reportes y, si aplica, la oportunidad o la demostrativa. Live se arma con esas actividades autorizadas. No hay copias por módulo.

## Seguridad

Permisos en servidor y base de datos, archivos privados, enlaces temporales, auditoría, revocación al salir alguien del equipo, licencias separadas por producto, historial de la empresa conservado, y pruebas de que una organización no ve a la otra.

---

# 24. FieldLink Intelligence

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

**Quién crea usuarios.** Tú (superadmin de FieldLink) **no** creas a mano a los ingenieros de cada cliente. Quien registra queda como **administrador de su empresa**. Desde FieldLink invita por correo (o genera accesos) hasta el cupo pagado. Si quiere más gente, compra más asientos y después invita.

**Asesor solo.** También cabe: se registra, paga el **Pago de alta** + 1 asiento, y trabaja solo. Si después contrata a alguien, agrega asientos.

## 25.2 Cómo cobra PayPal en este esquema

Misma app Live de NutriPlant. **No** se reutiliza `PAYPAL_PLAN_ID` de PRO. FieldLink lleva su propio plan (o planes) de suscripción.

Flujo de alta (ejemplo con 5 usuarios):

1. En el registro elige **5 asientos**.
2. PayPal cobra en el mismo checkout:
   - **Setup fee** = **Pago de alta** = **399 USD**, una sola vez.
   - **Primer ciclo anual** = 5 × 59 = **295 USD**.
3. Total del primer cobro: **694 USD**.
4. Al año siguiente PayPal cobra solo la renovación: **5 × 59 = 295 USD** (sin volver a cobrar el Pago de alta).

Eso es lo que PayPal permite de forma natural: **cargo de configuración (setup fee) + suscripción recurrente**, con **cantidad (quantity)** = número de asientos.

## 25.3 Agregar asientos después

Desde FieldLink → Equipo / Facturación, el administrador pide, por ejemplo, **pasar de 5 a 7**.

Comportamiento deseado:

1. FieldLink pide a PayPal **revisar la suscripción** y subir la cantidad a 7.
2. PayPal cobra el tramo de los **2 asientos nuevos** (prorrateo del año en curso, o cobro inmediato del año completo de esos 2 — detalle menor, se fija al implementar).
3. Cuando el cobro confirma (webhook), FieldLink sube el cupo a 7.
4. El administrador invita a las dos personas nuevas.
5. En la siguiente renovación anual PayPal cobra ya **7 × 59**.

Bajar asientos: se puede permitir solo hacia la siguiente renovación (no reembolso automático del año pagado), para no pelear con PayPal ni con la contabilidad del cliente.

## 25.4 Qué administra el cliente desde FieldLink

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

## 25.6 Fuera de la primera versión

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
- La licencia de FieldLink y la de NutriPlant PRO se encienden por separado.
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

FieldLink by NutriPlant PRO conecta personas, productores, actividades, territorios y oportunidades, y convierte el trabajo de los equipos agrícolas en inteligencia comercial.

Sirve para que el ingeniero gestione mejor, la relación con el cliente tenga continuidad y la empresa pueda crecer.

**Connect. Manage. Grow.**
