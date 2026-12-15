# FieldKYA Farm — documento maestro de conceptualización

**FieldKYA Farm by NutriPlant PRO**  
**Know Your Activities. Grow Your Crops.**

Marca madre: NutriPlant PRO  
Logotipo: el mismo archivo oficial `assets/Logo FieldKYA.png` (no rediseñar, no deformar, no cambiar proporciones). La palabra que acompaña al logo pasa de **SALES** a **FARM**.  
Producto hermano, no una variante de ventas: FieldKYA Sales sigue siendo el CRM comercial.  
Fecha de captura: 2026-12-14  
Estado: **Pasos 1–4 listos.** App `/fieldkya-farm/`, SQL 1–4 (`paso4-insumos-cantidad`). Teams e IA después. Checklist: `docs/PASOS-SUPABASE-FIELDKYA-FARM.md`.

Este archivo es la fuente de la idea. NutriPlant PRO y FieldKYA Sales no se alteran de oficio.

---

## 0. Qué no se hace todavía

| Pieza | Ahora |
|--------|--------|
| Botón en el dashboard de NutriPlant PRO | **En código** (mismo renglón que + Nuevo NutriPlant). Requiere deploy + SQL Paso 1. |
| App FieldKYA Farm | **En código** (`/fieldkya-farm/`). |
| SQL Paso 1 (tablas base) | **Script listo** — correr en Supabase. |
| Costos desglose, cosechas, reportes PDF | **Después** (Pasos 2–4). |
| Inteligencia artificial sobre los registros | **Después.** |
| FieldKYA Farm Teams (multiusuario) | **Segunda etapa.** |
| Cobro aparte | **No.** Entra en la suscripción individual de NutriPlant PRO. |

---

## 0.1 Decisiones cerradas (2026-12-14)

1. **Nombre — cerrado.** **FieldKYA Farm by NutriPlant PRO.** No Farmer. **KYA** = *Know Your Activities*. Eslogan: **Know Your Activities. Grow Your Crops.**
2. **Producto aparte de Sales — cerrado.** Farm es otro producto. No es módulo de Sales. No comparte datos, menú, cobro ni empresas de Sales. Solo reutiliza la **cáscara visual** (barra, chips, formularios). La marca FieldKYA es común; el oficio no.
3. **Alineado a NutriPlant PRO — cerrado.** Farm es para el **usuario suscriptor de NutriPlant PRO**. Entra desde el dashboard de PRO con la misma sesión. Incluido en esa suscripción. No pide licencia de Sales.
4. **Unidades de producción propias — cerrado.** Farm **no** usa los proyectos de nutrición de NutriPlant PRO como su estructura. El usuario crea en Farm sus propias **unidades de producción** (rancho, lote, predio, invernadero…), con el título que quiera. Puede tener 1, 3, 4, 5 o las que necesite. También puede registrar una actividad **sin** unidad (general / para cualquier campo) y vincularla después si quiere. El lote o la unidad **no son obligatorios**.
5. **Monedas — cerrado el criterio.** Base: **USD** y **MXN**, más el resto de monedas de los países que NutriPlant ya atiende (~52). Ver §0.3. Tipo de cambio capturable a mano. Historial de precios y tipos de cambio: no se reescribe el pasado.
6. **Categorías — cerrado el criterio.** Catálogo propio de Farm: las necesarias para labores de campo, sin saturar la barra. El usuario puede añadir las suyas. Lista de sistema en §8; el primer corte no tiene que implementar todas a la vez, pero el catálogo es el de Farm, no el de Sales.
7. **Mapa — cerrado: no.** Farm no lleva mapa de predios ni panel cartográfico en el Inicio. El mockup de ChatGPT lo mostraba por parecido con Sales; aquí no aplica. Ver §3 e §12.
8. **Referencia visual de Inicio — orientativa.** Mockup en `docs/assets/fieldkya-farm-inicio-mockup.jpg` (agenda + costos + categorías + chips; sin mapa al construir).
9. **Menú — cerrado: 6 secciones.** Inicio · Actividades · Unidades de producción · Mis insumos · Producción · Inteligencia (+ Configuración). Ver §5. Ref: `docs/assets/fieldkya-farm-menu-6-secciones.png`.
10. **Cuenta — cerrado.** Mismo registro, mismo usuario, misma contraseña, misma suscripción de NutriPlant PRO. No hay alta aparte ni PayPal de Farm. Quien ya entra a PRO, entra a Farm.
11. **Puerta de entrada — cerrado.** Farm **no** va en el **login** junto a Applicate y FieldKYA Sales. Se abre **desde adentro** del dashboard de NutriPlant PRO, cuando el producto esté pulido. Ver §4.
12. **Lugar del botón en Inicio — cerrado (propuesta de Jesús, 2026-12-14).** En la pantalla **Inicio** del dashboard, **mismo renglón** que **+ Nuevo NutriPlant**: un acceso FieldKYA Farm (logo + texto tipo «Ingresar» / FARM). No va en la fila de iconos de calculadoras ni como tarjeta mezclada en «Proyectos recientes». Ver §4.

## 0.1b Aún por cerrar al ejecutar (pixel / ruta)

1. **Orden exacto en el renglón** (Farm a la izquierda / Nuevo NutriPlant a la derecha, o al revés) y copy final del botón — se pule al ejecutar.
2. **Color de la palabra FARM** — propuesta: verde `#22C55E` (Sales usa azul en SALES).
3. **Ruta — cerrado:** `/fieldkya-farm/` (Sales en `/fieldkya/`). Misma sesión de PRO (`getSupabaseClient`); si no hay sesión, formulario de login con la misma cuenta NutriPlant.
4. **Prefijo de tablas — cerrado:** `fieldkya_farm_`.

---

## 0.2 Cómo encaja con lo que ya existe

Cuatro productos. Farm y Sales no se mezclan. Farm cuelga del usuario de NutriPlant PRO.

| Producto | Para qué | Cómo se paga | Relación con Farm |
|----------|----------|--------------|-------------------|
| NutriPlant PRO | Nutrición, análisis, programas, polígonos | Suscripción individual | Farm entra con esa sesión y esa suscripción |
| FieldKYA Farm | Bitácora de campo, costos, rentabilidad | Incluido en PRO | Este producto |
| FieldKYA Sales | CRM y equipos comerciales | Alta + asiento, aparte | **Ninguna.** Producto total aparte |
| Community PRO | Comunidad | Como ya está | Independiente |

Farm **no** convierte un proyecto de nutrición de PRO en su unidad de producción. Son mundos distintos: en PRO diseña el programa; en Farm anota lo que hizo en el campo y cuánto costó. Más adelante se podrá *opcionalmente* relacionar una actividad o un nutriente con un programa de PRO; eso no es requisito para usar Farm.

De NutriPlant PRO, Farm reutiliza al inicio: **usuario, sesión y derecho de acceso por suscripción.** La cáscara visual se toma de Sales solo como plantilla de interfaz. Datos, tablas y lógica: propias de Farm.

---

## 0.3 Monedas (recomendación cerrada)

NutriPlant ya sigue usuarios en muchos países. Lo sano no es inventar códigos de moneda a mano ni limitarse a dos.

**Qué sí**

- Lista de monedas **ISO 4217** (las oficiales: USD, MXN, COP, CLP, PEN, EUR, ARS, BRL, GTQ, CRC, HNL, NIO, PAB, DOP, UYU, BOB, PYG, etc.).
- El usuario elige **moneda preferida** de la cuenta y, si quiere, **moneda base por unidad de producción**.
- En cada gasto o precio puede usar otra moneda (ej. fertilizante en USD, jornal en MXN) y anotar el **tipo de cambio** que usó (manual).
- Destacar al inicio las más usadas (USD, MXN y las de LatAm / Europa que ya vean en PRO).
- Conservar historial: cambiar la preferida no altera costos ya guardados.

**Qué no**

- No dejar que inventen un código tipo «MI_PESO» o «TOKEN». Eso rompe reportes y conversiones.
- No obligar tipo de cambio automático de internet en el primer corte (puede venir después como ayuda; la fuente de verdad del costo es el tipo que el usuario registró).

Si en los ~52 países aparece una moneda rara, casi siempre ya está en ISO. Si hiciera falta una excepción, se agrega a la lista del producto; no es un campo libre de texto.

---

# 1. Concepto general

FieldKYA Farm es un CRM agrícola dentro del ecosistema de NutriPlant PRO. KYA significa Know Your Activities.

Está pensado para ingenieros agrónomos, productores, asesores técnicos, administradores de ranchos y gerentes de producción.

Cubre, en un mismo lugar:

- Actividades de campo.
- Gestión agronómica.
- Operaciones agrícolas.
- Control de costos de producción.
- Rentabilidad.

La plataforma debe sentirse moderna, dinámica, interactiva, intuitiva y visualmente atractiva, con la identidad y los colores oficiales de NutriPlant PRO y de FieldKYA.

El usuario tiene que poder responder, sin armar la cuenta en otro lado:

- Qué actividades ha realizado, cuáles tiene pendientes, cuáles programadas y cuáles vencidas.
- Cuánto está gastando en producir.
- Cuánto le cuesta una hectárea y cuánto un kilogramo.
- Cuánto ha invertido en fertilizantes y cuánto ha aplicado de cada nutriente.
- Cuánto combustible, cuántos jornales y cuánta agua ha usado.
- Cuánto ha cosechado y cuánto ha vendido.
- Cuál es su rentabilidad y qué unidad de producción es más rentable.

Eso se consulta con indicadores, gráficas, tarjetas, calendarios y tablas dinámicas.

---

# 2. Filosofía del producto

Registrar tiene que ser sencillo. Consultar tiene que ser extraordinariamente útil.

El registro no puede volverse una carga. Cada agrónomo elige su ritmo: por evento, diario, semanal, mensual, por ciclo agrícola o por un periodo propio. Un productor que fertirriega todos los días puede anotar solo el acumulado mensual de fertilizante. Otro anota la semana. Otro, el día. El sistema se adapta a esa forma de trabajo.

La programación de actividades recurrentes es independiente de la frecuencia con la que se capturan cantidades y costos.

Principios:

- El usuario usa solo las funciones que necesita.
- No está obligado a capturar finanzas, técnica o administración que no le interesen.
- Los campos extra aparecen cuando elige el tipo de actividad, no todos de golpe.
- Se puede guardar un registro parcial y completarlo después.
- Si faltan datos para un indicador, la pantalla dice que la información es parcial o insuficiente.
- No se duplican cantidades ni costos entre una compra, el consumo de un insumo y el registro de una actividad.
- Si un acumulado mensual y un registro semanal caen en el mismo periodo, el sistema advierte antes de sumar dos veces.

Cuatro dimensiones del trabajo:

| Dimensión | Pregunta |
|-----------|----------|
| Planificación | Qué voy a realizar. |
| Ejecución | Qué actividades he realizado. |
| Seguimiento | Cómo está evolucionando mi cultivo. |
| Rentabilidad | Cuánto estoy invirtiendo y qué resultado económico obtengo. |

La meta de producto es que NutriPlant PRO se use en el día a día del campo, no solo cuando se diseña un programa nutricional.

---

# 3. Identidad visual

## Nombre oficial

FieldKYA Farm by NutriPlant PRO

## Eslogan

Know Your Activities. Grow Your Crops.

## Logotipo

El mismo `assets/Logo FieldKYA.png` de Sales. Cambia únicamente la palabra de producto: **FARM** en lugar de **SALES**.

## Paleta

La de FieldKYA, ya cerrada en Sales:

| Color | Código HEX | Aplicación |
|---|---|---|
| Azul principal | #0B3EA8 | Identidad, navegación y botones principales |
| Azul marino | #0A205F | Encabezados y textos destacados |
| Turquesa | #14B8A6 | Innovación y elementos secundarios |
| Verde | #22C55E | Crecimiento, indicadores positivos y, si se confirma, la palabra FARM |
| Blanco | #FFFFFF | Tarjetas y superficies |
| Gris claro | #F5F8FA | Fondos |

## Interfaz

La misma familia visual que `fieldkya/`: barra lateral, encabezado de sección, tarjetas, chips, botones y formularios. Profesional, limpia, responsive y usable en computadora, tableta y teléfono.

**Referencia visual de Inicio (mockup ChatGPT, 2026-12-14):** `docs/assets/fieldkya-farm-inicio-mockup.jpg`. Orientación, no pixel-perfect: saludo, chips, agenda, costos del mes, actividades por categoría, **+ Nueva actividad**, filtros de periodo y de unidad. El mockup aún dice «Proyectos»; en producto son **unidades de producción**.

**Mapa — fuera de Farm.** En Sales el mapa sirve para clientes en territorio. En Farm **no** hace falta un mapa de predios en el Inicio ni un apartado de mapa de actividades: no aporta el mismo sentido operativo. GPS / foto en una actividad pueden existir después como dato opcional; no como tarjeta del dashboard.

En campo se registra rápido desde el celular. En la computadora se consulta el conjunto.

---

# 4. Acceso: dónde vive la puerta

## Cuenta

Mismo registro NutriPlant, mismo correo, misma contraseña, misma suscripción PRO. Farm no tiene alta propia ni cobro propio.

## Login público (afuera) — qué va y qué no

Hoy en el login ya hay:

| Puerta afuera | Por qué sí está ahí |
|---------------|---------------------|
| **Applicate** | Producto aparte (cursos). |
| **FieldKYA Sales** | Producto aparte (CRM comercial, cobro propio). |

**Farm no se suma ahí.** Tres tarjetas hermanas (Applicate + Sales + Farm) saturan y confunden: el usuario no sabe qué es nutrición, qué es ventas y qué es bitácora de campo. Farm va **incluido en PRO**, así que su puerta natural es **después del login**, ya dentro.

## Dentro de NutriPlant PRO — la puerta de Farm

Cuando Farm esté pulido y listo:

1. El usuario entra a NutriPlant PRO como siempre.
2. En **Inicio** del dashboard, en el **mismo renglón** que **+ Nuevo NutriPlant**, ve el acceso a FieldKYA Farm (logo oficial + «Ingresar» / FARM). Esa fila queda como acciones de producto; debajo sigue «Proyectos recientes» sin mezclar Farm con un predio.
3. Abre `/fieldkya-farm/` con la misma sesión.
4. No necesita abrir un proyecto de nutrición antes.

```text
[ + Nuevo NutriPlant ]     [ Logo FieldKYA  Ingresar · FARM ]
Proyectos recientes
┌──────────────┐ ┌──────────────┐
│ Aguacate …   │ │ Fertirriego… │ …
└──────────────┘ └──────────────┘
```

No va entre los iconos 💧 🔬 ⏱️ de arriba. Una sola puerta, no en el login.

Al abrirlo:

- Conserva la sesión de NutriPlant PRO.
- Ve sus **unidades de producción de Farm** (las que él creó y tituló), no los proyectos de nutrición.
- Puede trabajar una unidad, varias, o el consolidado.
- Puede registrar una actividad **sin** unidad (general) y vincularla después si quiere.

Las herramientas gratuitas del dashboard no se mueven ni se sustituyen. Sales no interviene.

## Resumen de puertas (para no perderse)

```text
Login NutriPlant
├── Entra a PRO (cuenta + suscripción) ──► Dashboard PRO ──► [Farm] ──► /fieldkya-farm/
├── Applicate (afuera, producto cursos)
└── FieldKYA Sales (afuera, CRM comercial aparte)
```

Farm = beneficio de estar dentro de PRO.  
Sales / Applicate = productos que se anuncian afuera porque se pagan o se usan aparte.

---

# 5. Cáscara visual (la de Sales) y menú (el de Farm)

Se conserva la estructura de `fieldkya/index.html`: panel lateral con logo, palabra de producto, navegación con separadores, botón Salir, barra de contenido con título y un botón permanente **+ Nueva actividad**.

Ese botón está en todos los apartados. En computadora abre ventana o panel lateral. En celular, formulario a pantalla completa.

El menú de Sales no se copia. **Seis secciones principales** (propuesta ChatGPT + ajustes cerrados). Referencia: `docs/assets/fieldkya-farm-menu-6-secciones.png`.

| Menú lateral | Qué incluye |
|--------------|-------------|
| **Inicio** | Dashboard, agenda, pendientes y resumen de costos. **Sin mapa.** |
| **Actividades** | Calendario, bitácora, registro de labores y seguimientos. |
| **Unidades de producción** | Ranchos / predios / lotes que el usuario titula, superficies e historial. (ChatGPT decía «Proyectos»; en Farm **no** son los proyectos de nutrición de PRO.) |
| **Mis insumos** | Productos, marcas, presentaciones, proveedores y precios. |
| **Producción** | Costos, presupuestos, cosechas, ventas e ingresos. |
| **Inteligencia** | Gráficas, tablas dinámicas, rentabilidad, estadísticas y reportes. La IA va **después**. |

Más **Configuración** abajo (moneda, preferencias, categorías propias), como en Sales.

Botón permanente **+ Nueva actividad** (esquina superior / barra), en todos los apartados.

Inicio resume. Inteligencia profundiza. No son dos dashboards iguales. Las funciones largas del concepto original viven **dentro** de estas seis; no abren una barra de 15 ítems.

Composición del **Inicio** (sin mapa):

1. Saludo + fecha.
2. Filtros: unidad (o «Todas») + periodo (mes / ciclo).
3. Chips: unidades · por hacer · en proceso · realizadas · vencidas.
4. **Mi agenda** (Hoy / Semana / Mes / Todo).
5. **Costos del mes** (o del periodo filtrado): total + distribución (insumos / mano de obra / operación…).
6. **Actividades por categoría.**
7. Botón permanente **+ Nueva actividad**.

---

# 6. Dashboard general (Inicio)

Resumen de todas las operaciones. Todo el tablero filtra por unidad de producción, cultivo, actividad, responsable, semana, mes, año, ciclo agrícola o periodo personalizado.

Al elegir una gráfica o un indicador se abre el detalle de esos registros.

El usuario puede elegir qué indicadores ve, reordenar tarjetas y guardar esa preferencia.

## Indicadores operativos (chips del Inicio)

Unidades de producción, por hacer, en proceso, realizadas, vencidas. Después: superficie total, próximos seguimientos, porcentaje de cumplimiento, últimas registradas.

## Indicadores económicos

Inversión acumulada, costos de producción, costo por hectárea, costo por kilogramo, costo de fertilización, de fitosanidad, de mano de obra, de combustibles y de maquinaria, presupuesto disponible, ingresos, utilidad estimada, margen, rentabilidad, relación beneficio/costo.

## Indicadores agronómicos

Nutrientes aplicados, fertilizantes utilizados, volumen de agua, lámina de riego, aplicaciones fitosanitarias, consumo de agroquímicos, consumo de combustibles, jornales, horas de maquinaria, producción acumulada, rendimiento por hectárea, productividad del agua.

## Gráficas

- Distribución porcentual de costos.
- Evolución mensual de gastos.
- Ingresos contra costos.
- Presupuesto contra gasto real.
- Actividades realizadas por categoría.
- Consumo de fertilizantes.
- Consumo de combustibles.
- Nutrición programada contra aplicada.
- Producción mensual.
- Rentabilidad por proyecto.
- Comparación entre cultivos.
- Comparación entre ciclos agrícolas.

---

# 7. Registro de actividades

**+ Nueva actividad** abre un formulario que cambia según el tipo elegido.

## Campos generales

Nombre, fecha, hora, periodo, **unidad de producción** (opcional), rancho, lote, sector, cultivo, variedad, ciclo agrícola, superficie, responsable, categoría, subcategoría, prioridad, estado, descripción, observaciones, recomendaciones, ubicación GPS, fotografías, documentos, costos asociados, próximo seguimiento.

La unidad de producción puede ir vacía. La actividad queda general hasta que se vincule. Eso no es un proyecto de nutrición de NutriPlant PRO.

## Estados

Borrador, programada, en proceso, completada, suspendida, cancelada.

Pendiente y vencida se identifican solas a partir de la fecha y el estado, igual que el semáforo de Sales.

## Prioridades

Baja, normal, alta, urgente.

## Dos modos de captura

**Registro rápido.** Actividad, fecha, unidad de producción (opcional), descripción y costo total opcional.

**Registro detallado.** Información técnica, económica y operativa, productos, cantidades, fotografías y lo demás que haya.

## Frecuencia flexible

Por evento, diario, semanal, mensual, por ciclo agrícola o periodo personalizado.

También:

- Duplicar un registro anterior.
- Guardar plantillas.
- Editar acumulados.
- Guardar registros parciales.
- Configurar recordatorios.
- Recordar la frecuencia preferida de cada categoría.
- Detectar posibles duplicados.
- Avisar si un mensual y un semanal cubren el mismo periodo, para no duplicar cantidades y costos.

Las actividades recurrentes del calendario no obligan a capturar con esa misma frecuencia.

---

# 8. Categorías de actividades

Catálogo **de Farm**, no el de Sales. Las necesarias para el campo, sin saturar. El usuario puede crear categorías, subcategorías y actividades propias. Las de sistema son estas (el primer corte puede activar un subconjunto; el mapa completo es este).

## Riego

Método, tiempo, número de eventos, caudal, volumen aplicado, volumen por hectárea, lámina, humedad inicial y final, conductividad eléctrica, pH, consumo energético, costos de bombeo.

## Fertilización y nutrición

Fertirriego, granular, foliar, hidroponía, enmiendas, fertilización orgánica.

Varios fertilizantes en la misma actividad. De cada uno: producto, marca, presentación, cantidad, dosis, composición nutricional, precio, moneda y costo.

El sistema calcula los nutrientes aportados por producto, por hectárea, por periodo y por ciclo.

## Fitosanidad

Fungicidas, insecticidas, herbicidas, acaricidas, nematicidas, bactericidas, productos biológicos, coadyuvantes.

Nombre comercial, marca, ingrediente activo, concentración, formulación, presentación, cantidad, dosis, superficie tratada, volumen de agua, problema objetivo, operador, costo, observaciones.

## Monitoreo

Plagas, enfermedades, deficiencias nutricionales, estrés hídrico, salinidad, incidencia, severidad, plantas evaluadas, fotografías, diagnóstico, recomendaciones.

## Manejo cultural

Poda, deshierbe, aclareo, tutorado, trasplante, siembra, preparación de terreno, deshoje, mantenimiento, otras labores.

## Fenología

Brotación, crecimiento vegetativo, inducción floral, floración, polinización, cuajado, desarrollo de fruto, maduración, cosecha, poscosecha, etapas personalizadas.

## Muestreos y análisis

Suelo, agua, extracto de pasta, solución del suelo, solución nutritiva, foliar, fruta.

Fecha, ubicación, profundidad, laboratorio, identificador de muestra, resultados, costos, documentos, interpretación. Si el análisis ya está en NutriPlant PRO, se relaciona; no se vuelve a teclear.

## Visitas técnicas

Diagnóstico, recomendaciones, compromisos, fotos, ubicación, productor, responsable, próximos seguimientos.

## Mano de obra

Trabajadores, cuadrillas, jornales, horas, precio por jornal, precio por hora, pago por actividad, costo total.

## Maquinaria

Tipo, equipo, horas, horómetro, kilometraje, renta, mantenimiento, refacciones, operador, costo total.

## Combustibles

Gasolina, diésel, lubricantes, equipo relacionado, litros, precio por litro, consumo por hectárea, consumo por hora, gasto acumulado.

## Cosecha

Producción, volumen, rendimiento, calidad, calibres, número de cortes, descartes, costos. El apartado Cosechas (§12) es el registro completo; esta categoría deja la labor en la bitácora.

## Otros

Categorías libres del usuario.

---

# 9. Mis insumos

Catálogo personal de lo que esa cuenta usa: fertilizantes, agroquímicos, bioestimulantes, combustibles, materiales, herramientas y otros suministros.

Cada producto puede tener nombre comercial, marca, fabricante, categoría, subcategoría, composición, ingrediente activo, concentración, densidad cuando haga falta, presentación, contenido neto, unidad, proveedor, precio, unidad de cotización, moneda, tipo de cambio, fecha de compra, historial de precios, facturas, fichas técnicas y observaciones.

Un mismo producto puede tener varias presentaciones y varios precios según el proveedor. La presentación comercial no es la unidad de cotización.

Al registrar una actividad se elige un producto ya guardado, sin recapturar la ficha.

### Ejemplo de fertilizante

Producto: YaraLiva Calcinit. Marca: Yara. Presentación: saco de 25 kg. Precio: 650 USD. Unidad de cotización: tonelada métrica. Tipo de cambio: 20 MXN/USD.

El sistema calcula:

- Precio por tonelada: 650 USD.
- Precio por kilogramo: 0.65 USD.
- Precio por saco: 16.25 USD.
- Precio por kilogramo en MXN: 13 pesos.
- Precio por saco en MXN: 325 pesos.

### Ejemplo de agroquímico

Categoría: fungicida. Ingrediente activo: azoxistrobina. Concentración: 250 g/L. Presentación: garrafa de 5 litros. Precio: 2,500 MXN.

- Precio por litro: 500 MXN.
- Precio por mililitro: 0.50 MXN.

## Unidades y conversiones

Cotización: tonelada, kilogramo, gramo, libra, litro, mililitro, galón, saco, bolsa, caja, envase, garrafa, tambor, contenedor, pieza, presentación personalizada.

Operación: hectárea, acre, metro cuadrado, metro cúbico, jornal, hora, día, kilómetro, planta, servicio, evento.

La conversión peso–volumen exige la densidad de ese producto.

## Multimoneda

Criterio cerrado en §0.3: lista ISO (USD, MXN y el resto de países que atiende NutriPlant), no códigos inventados.

Cada usuario elige su moneda de preferencia y puede definir una moneda base por **unidad de producción**.

Ejemplo de mezcla en una misma unidad: fertilizantes en USD por tonelada, fungicidas en MXN por litro, jornales en moneda local, combustible en moneda local por litro. La conversión usa el tipo de cambio registrado. Se puede capturar a mano el tipo de cambio del proveedor.

Precios y tipos de cambio históricos se conservan. Actualizar el catálogo no reescribe el costo de una actividad ya guardada.

---

# 10. Costos de producción

Cada actividad puede llevar costos. También existen gastos que no nacen de una actividad: electricidad, renta de terreno, mantenimiento, administración, factura mensual de combustible.

Categorías: fertilizantes, agroquímicos, bioestimulantes, semillas, material vegetal, mano de obra, combustibles, lubricantes, maquinaria, riego, electricidad, mantenimiento, refacciones, herramientas, materiales, servicios técnicos, análisis de laboratorio, transporte, fletes, cosecha, empaque, administración, renta de terreno, otros.

Un botón **+ Agregar costo** suma conceptos. El usuario puede anotar un total o desglosarlo.

El sistema calcula el total y el costo por hectárea.

### Ejemplo de aplicación fitosanitaria

Superficie: 10 hectáreas.

| Concepto | Importe |
|----------|--------:|
| Fungicida | 4,500 |
| Coadyuvante | 750 |
| Mano de obra | 1,600 |
| Diésel | 780 |
| Tractor | 1,750 |
| **Total** | **9,380** |
| **Por hectárea** | **938** |

Un gasto se puede repartir entre proyectos por porcentaje, por superficie, en partes iguales o con cantidades propias.

Hay que evitar que la compra del insumo, su consumo y la actividad sumen tres veces el mismo dinero. El usuario elige en qué capa vive el costo.

---

# 11. Presupuestos

Presupuesto por proyecto, cultivo, rancho, lote, ciclo agrícola, mes, categoría o actividad.

Se muestra presupuesto inicial, costo ejecutado, costo programado, presupuesto disponible, porcentaje utilizado y desviación.

Alertas cuando el gasto alcanza un porcentaje configurado.

---

# 12. Calendario y bitácora

## Calendario y agenda

Vistas diaria, semanal, mensual, agenda y pendientes.

Permite programar, crear recurrentes, recordatorios, reprogramar, arrastrar entre fechas, marcar completada, ver vencidas, generar el próximo seguimiento y filtrar por unidad y actividad.

Desde una actividad hecha se crea el seguimiento siguiente. El calendario, la bitácora y el inicio leen los mismos registros.

## Bitácora y línea de tiempo

Cada unidad de producción tiene su historial del ciclo: fotos, recomendaciones, productos, cantidades, costos y resultados. También hay vista consolidada (todas las unidades) y actividades generales sin unidad.

Vistas: tarjetas, tablas, línea de tiempo, por unidad, por categoría.

Cada actividad se abre, edita, duplica, reprograma o sirve de base para un seguimiento. Hay buscador, filtros y orden.

## Mapa — no aplica en Farm

Decisión (2026-12-14): **no** hay mapa de predios en el Inicio ni apartado «Mapa de actividades». En Sales el mapa tiene sentido (clientes en territorio). En Farm el valor está en agenda, bitácora, costos y categorías. Si más adelante se quiere una foto con GPS en el registro, es un campo opcional de la actividad, no un panel cartográfico.

---

# 13. Cosechas, ventas y rentabilidad

## Cosechas

Por corte o acumuladas en un periodo.

Proyecto, rancho, lote, cultivo, variedad, fecha, periodo, número de corte, superficie, kilogramos, toneladas, número de cajas, peso por caja, calibres, calidad, producción comercial, descartes, merma, destino, mano de obra, costo de cosecha, transporte, empaque.

Calcula producción acumulada y rendimiento por hectárea.

## Ventas e ingresos

Fecha, proyecto, cultivo, variedad, comprador, cantidad vendida, calidad, calibre, precio unitario, moneda, tipo de cambio, descuentos, comisiones, transporte, ingreso bruto, ingreso neto comercial, estado de cobro, fecha de pago, facturas, observaciones.

Cobranza: pendiente, parcialmente cobrada, cobrada, cancelada.

Se distinguen cuatro cosas: lo cosechado, lo vendido, el ingreso registrado y el dinero cobrado.

## Rentabilidad

Cálculo automático de costo por hectárea, costo por kilogramo producido, precio promedio ponderado de venta, ingresos, resultado económico estimado, margen, rentabilidad sobre costos, relación beneficio/costo, productividad del agua, precio de equilibrio y producción de equilibrio.

Si faltan registros, el indicador se marca parcial o insuficiente.

### Ejemplo

| Dato | Valor |
|------|------:|
| Superficie | 10 ha |
| Inversión | 400,000 |
| Producción | 150 t |
| Rendimiento | 15 t/ha |
| Costo por kilogramo | 2.67 |
| Precio de venta | 8.00 /kg |
| Ingresos | 1,200,000 |
| Utilidad estimada | 800,000 |
| Margen | 66.67 % |
| Rentabilidad sobre costos | 200 % |
| Relación beneficio/costo | 3.00 |

Comprobación: 150 t = 150,000 kg; 400,000 / 150,000 = 2.67 por kg; 150,000 × 8 = 1,200,000; utilidad 800,000; margen 800,000 / 1,200,000; beneficio/costo 1,200,000 / 400,000.

---

# 14. Estadísticas (tablas dinámicas)

Análisis al estilo de una tabla dinámica de Excel. Agrupar y comparar por proyecto, rancho, lote, cultivo, responsable, actividad, producto, marca, proveedor, ingrediente activo, semana, mes, año y ciclo agrícola.

Preguntas que esta sección debe poder responder:

- Cuánto he gastado en fertilizantes por mes.
- Qué marca concentra el mayor gasto.
- Cuánto combustible consume cada proyecto.
- Cuánto cuesta cada aplicación.
- Qué cultivo tiene mayor costo por hectárea.
- Cuántos jornales requiere cada actividad.
- Qué proyecto tiene mejor relación beneficio/costo.

---

# 15. Integración con NutriPlant PRO

Ventaja principal frente a un cuaderno o un Excel suelto: Farm lee lo que NutriPlant PRO ya calcula y guarda.

Integraciones previstas:

- Nutrición granular, fertirriego, hidroponía y enmiendas.
- Catálogo de fertilizantes.
- Radar satelital, radar climático y radar edáfico.
- Análisis de suelo, agua, foliares y de solución.
- Polígonos y ubicación.
- Herramientas de inteligencia artificial, en una etapa posterior.

Nutrición programada contra la realmente aplicada.

Nutrientes acumulados: nitrógeno total, nítrico, amoniacal y ureico, P2O5, K2O, CaO, MgO, azufre, hierro, manganeso, zinc, cobre, boro, molibdeno. Se pueden ver en forma elemental o en óxidos, con las conversiones que NutriPlant PRO ya tiene.

Las actividades se pueden leer junto al clima del periodo: VPD, precipitación, temperatura y evapotranspiración. También junto a la evolución de NDVI, NDMI, HDMI y NDRE, y junto a los análisis de laboratorio.

---

# 16. Inteligencia artificial (ChatGPT — lectura)

Conectada en el complemento **NutriPlant PRO** (`/mcp`, tools `list_my_farm_*` / `summarize_my_farm`) y en **Socio Admin** (`farm_*` vía `nutriplantAdminQuery`). Misma cuenta NutriPlant; solo lectura; no inventa cifras. Cruce con programas/NDVI = oleada posterior.

Ejemplos de pregunta:

- ¿Cuánto he gastado en fertilizantes este año?
- ¿Cuántos kilogramos de nitrógeno he aplicado?
- ¿Qué actividades tengo pendientes?
- ¿Cuál es mi costo de producción por hectárea?
- ¿Cuánto combustible he consumido?
- ¿Cuál de mis proyectos es más rentable?
- ¿Qué actividades realicé antes de que disminuyera el NDVI?
- ¿Cómo está mi nutrición aplicada respecto a lo programado?
- ¿Qué hice en los últimos 30 días?
- ¿Cómo ha evolucionado mi costo de producción?

---

# 17. Reportes

PDF y Excel, eligiendo proyectos, periodos, categorías, indicadores, gráficas, fotografías y observaciones.

Tipos: bitácora general, actividades por proyecto, visitas técnicas, historial de fertilización, nutrientes aplicados, aplicaciones fitosanitarias, historial de riego, consumo de agua, consumo de combustible, mano de obra, consumo de insumos, costos de producción, presupuestos, cosechas, ventas, rentabilidad, resumen integral del ciclo.

Sirven para presentar resultados a productores, propietarios, administradores o gerentes.

---

# 18. Experiencia de uso

Moderna, dinámica e intuitiva, en computadora, tableta y teléfono, con los colores de NutriPlant PRO y FieldKYA.

Piezas de interfaz: tarjetas, gráficas, menús desplegables, botones rápidos, formularios que crecen según la opción elegida, calendarios, tablas dinámicas, indicadores, ventanas y filtros. Sin mapa de predios.

Formularios cortos. Lo adicional aparece al elegir categoría, modo detallado o un costo desglosado.

---

# 19. Arquitectura y almacenamiento

NutriPlant PRO usa Supabase y Netlify. Farm se integra ahí.

Reutilizar al inicio: **usuarios, sesión y suscripción** de NutriPlant PRO, más la **cáscara visual** tomada de Sales como plantilla. Unidades de producción, actividades, costos e insumos son tablas propias de Farm.

No mezclar con proyectos de nutrición de PRO ni con empresas/clientes de Sales. Una integración opcional con programas o polígonos de PRO puede venir después; no es el modelo base.

Guardar en la nube, disponible en varios dispositivos. Cada usuario ve solo sus registros. Se conservan historiales de precios, costos, monedas, composiciones y actividades.

Preparar el modelo para multiusuario futuro (Teams) sin construirlo ahora.

No modificar el funcionamiento actual de NutriPlant PRO ni el de FieldKYA Sales.

---

# 20. Modelo comercial y ecosistema

**Ahora.** FieldKYA Farm entra en la suscripción individual de NutriPlant PRO. No es un producto de pago aparte como Sales.

**Después.** FieldKYA Farm Teams: un administrador o gerente crea equipos, agrega colaboradores, asigna actividades, supervisa operadores, administra ranchos, consulta avances, consolida costos, evalúa cumplimiento, genera reportes por trabajador y administra permisos y niveles de acceso.

Ecosistema:

| Producto | Oficio |
|----------|--------|
| NutriPlant PRO | Nutrición y tecnología agrícola |
| FieldKYA Farm | Gestión agrícola, operativa y financiera |
| FieldKYA Sales | CRM y gestión de equipos comerciales |
| Community PRO | Comunidad y conexión profesional |

---

# 21. Visión

NutriPlant PRO hoy ayuda a calcular, diseñar programas, interpretar análisis y consultar el cultivo. FieldKYA Farm acompaña la ejecución y el resultado.

Planificar, ejecutar, seguir y medir rentabilidad, en la misma sesión de NutriPlant PRO, con las unidades de producción que el usuario arma en Farm.

FIELDKYA FARM  
by NutriPlant PRO  

Know Your Activities. Grow Your Crops.
