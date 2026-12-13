# Simulador de humedecimiento del suelo — documento de concepto

**NutriPlant PRO · Herramientas gratuitas**  
Integración prevista dentro de: **Agua en suelo y textura**  
URL actual de la herramienta madre:  
https://nutriplantpro.com/agua-disponible-textura-suelo-free.html  
Archivo en repo: `agua-disponible-textura-suelo-free.html`

**Nombre de la pestaña:** Simulador de humedecimiento  
**Título interno:** Simulador de humedecimiento y profundidad objetivo  
**Subtítulo:** Visualiza cómo se distribuye el agua en el suelo y evalúa el caudal y tiempo de riego según tus condiciones.

Fecha de captura: **2026-12-12**  
Estado: **Fases 1–2 en código + base Fase 3 local (2026-12-12).** Pendiente: deploy + prueba visual; ROSETTA auténtico; Radar Edáfico / proyectos PRO.  
Origen: brief técnico completo + 4 capturas de prototipo visual (goteo y microaspersión).  
Implementación: `assets/np-wetting-sim-core.js`, `assets/np-wetting-sim-ui.js`, pestaña 3 en `agua-disponible-textura-suelo-free.html`.

---

## 0. Qué queda fuera (aún)

| Pieza | Ahora |
|--------|--------|
| Página o herramienta free independiente | **No.** (y no se quiere) |
| ROSETTA / pedotransferencia real (API/librería auténtica) | **No.** — hay tabla de referencia + banda de incertidumbre etiquetada |
| Radar Edáfico / horizontes / guardado en proyecto PRO | **No.** — hay guardar/cargar escenario local en el navegador |
| i18n completo EN del simulador | **No.** (cuando se homogeneice la tool free) |

---

## 0.1 Decisiones cerradas (criterio NutriPlant · 2026-12-12)

Criterio general: **Fase 1 usable y “super PRO” en lo que se ve**, sin inventar física ni meter PRO/Radar. Lo que no aporte al loop “caudal → tiempo → gráfica → objetivo” se deja para después.

| # | Tema | Decisión | Por qué |
|---|------|----------|---------|
| 1 | **Alcance Fase 1** | Sí: pestaña 3, importar suelo, goteo + micro, balance, modelo empírico goteo, Z objetivo + línea fija, gráfica dinámica, slider tiempo + play básico, KPIs, barra de avance, “Simular tiempo objetivo”, comparador simple (hasta 3 caudales), validaciones, metodología/refs, mensajes automáticos. **No en Fase 1:** ROSETTA, optimizador de caudales, vistas micro superiores complejas al 100 %, i18n completo EN, Radar Edáfico. | El brief y las capturas viven de ese loop. Optimizador y PTF son fase 2. |
| 2 | **Ks por defecto** | Campo editable etiquetado **ilustrativo**, default **0.50 cm/h** (como el prototipo). Tabla corta de referencia por clase textural (documentada, no ROSETTA) para “sugerir según textura”. Badge permanente si no es medido. | El modelo de goteo necesita Ks; 0.50 es el caso de validación del brief; no fingir ROSETTA. |
| 3 | **Caudales ultrabajos** | **Visibles** en el selector rápido, agrupados, con badge **Estimación experimental: requiere validación en campo** cuando q esté fuera del rango típico de calibración. | El brief los pide; ocultarlos esconde el caso de uso; el aviso cumple el rigor. |
| 4 | **Persistencia** | Ampliar snapshot `agua_disponible_textura` con estado del simulador (sistema, caudales, tiempos, Ks, etc.). Botón **Importar datos de Agua en suelo y textura** copia CC/PMP/θ/profundidad/textura al simulador **sin sobrescribir en silencio** si el usuario ya editó en la pestaña 3 (pedir confirmación o marcar “origen: importado / editado”). | Una sola tool free; mismo patrón `NpFreePersist`; el brief exige importación explícita y no pisar datos. |
| 5 | **Importar lámina** | **Fase 2.** En Fase 1 solo texto/enlace suave a Lámina de riego si encaja; sin puente de datos. | Primero suelo + gráfica estables; el puente con lámina ya existe entre tools y se puede cablear después. |
| 6 | **Look** | **Base = CSS free actual** (pills, variables, tipografía, watermark). La gráfica y el bloque protagonista se acercan al **mood de las capturas** (perfil suelo, bulbo/zona azul, línea objetivo, KPIs 2×2, barra, CTA). No clonar pixel a pixel el prototipo blanco suelto. | Coherencia con 🫧 Agua en suelo; las capturas son el norte visual del simulador, no otra marca. |

**Copy de badges (cerrado):**

- Geometría goteo: *Estimación empírica (Schwartzman–Zur). No es el frente húmedo medido en campo.*
- Fuera de calibración / ultrabajo: *Estimación experimental: requiere validación en campo.*
- Micro profundidad: *Profundidad equivalente de reposición (modelo volumétrico simplificado).*
- Continuidad bulbos: *Criterio geométrico preliminar; no garantiza perfil radicular continuo.*
- Pie fijo: el del brief (§31 del doc / metodología).

**i18n:** español primero en Fase 1; enganchar `np-i18n` en fase 2 o cuando el resto de la tool free se homogeneice EN.

**Comparador vs optimizador:** comparador visual + tabla en Fase 1; botón **Evaluar caudales compatibles** en Fase 2.

---

## 0.2 Cómo encaja con lo que ya existe

- **Herramienta madre (hoy):** dos pestañas (`tab1` / `tab2`), paneles `panel1` / `panel2`, persistencia `NpFreePersist.bind('agua_disponible_textura', …)`, i18n/units (`np-i18n`, `np-units-core`, `np-water-climate-ui`), watermark free.
- **Datos ya calculables / editables en pestaña 1:** CC, PMP, humedad actual, profundidad, superficie, % franja humedecida, lámina/volumen útil, etc.
- **Datos de textura en pestaña 2:** arena, limo, arcilla, clase USDA, rangos ilustrativos CC/PMP.
- **Hermana free:** Lámina de riego (`lamina-riego-free.html`) — candidato a “Importar requerimiento hídrico” vía el mismo mecanismo de intercambio que ya une Agua en suelo ↔ Lámina.
- **Regla de producto:** ampliar la herramienta **existente**. No crear página principal nueva ni tool free separada. Mantener acceso **gratuito** y sin suscripción.

---

## 1. Contexto y problema

NutriPlant PRO ya responde bien **cuánta agua** hace falta (capacidad útil, déficit, lámina, volumen en franja).

Todavía no responde con la misma claridad **cómo se aplica esa agua** en riego localizado:

- ¿Cuánto tiempo regar para llegar a una profundidad objetivo?
- ¿Qué profundidad / diámetro de humedecimiento esperar con el caudal actual?
- ¿Qué caudal es compatible con el objetivo y el tiempo disponible?
- ¿Hay continuidad entre bulbos? ¿Se pasa la zona radicular?

El simulador cierra ese hueco: **matemática + gráfica dinámica** dentro de la misma herramienta gratuita de suelo.

Mensaje de producto deseado:

> NutriPlant PRO no solo calcula cuánta agua aplicar: permite evaluar **cómo** aplicarla y visualizar su distribución estimada en el suelo.

---

## 2. Objetivo principal

Desarrollar un simulador agronómico interactivo de humedecimiento del suelo bajo **goteo** y **microaspersión**, integrado como **3ª pestaña** de Agua en suelo y textura.

Debe combinar:

1. Resultados numéricos del modelo elegido.
2. Representación visual dinámica (SVG/Canvas) cuyas dimensiones **salgan del modelo**, no de una ilustración decorativa fija.

No es un dibujo bonito. Si el modelo dice 18.6 cm, la zona azul llega a 18.6 cm en la escala del perfil.

---

## 3. Referencia visual (prototipo)

Capturas de referencia guardadas en el repo (ejemplo de tono “PRO”, no diseño final cerrado):

| # | Archivo | Sistema | Qué muestra |
|---|---------|---------|-------------|
| 1 | `docs/assets/simulador-humedecimiento/01-goteo-controles.png` | Goteo | Selector Goteo/Micro, profundidad objetivo, caudal, tiempo, bulbo + raíz + línea objetivo |
| 2 | `docs/assets/simulador-humedecimiento/02-goteo-resultados.png` | Goteo | Diámetro estimado, KPIs, barra de avance, “Simular tiempo objetivo”, pie metodológico |
| 3 | `docs/assets/simulador-humedecimiento/03-microaspersion-controles.png` | Micro | Microaspersor, zona rectangular equivalente, proyección de gotas, línea objetivo |
| 4 | `docs/assets/simulador-humedecimiento/04-microaspersion-resultados.png` | Micro | Diámetro superficial, profundidad equivalente, KPIs, avance, CTA |

### Lectura de las capturas (intención UX)

**Goteo**

![Goteo — controles y bulbo](assets/simulador-humedecimiento/01-goteo-controles.png)

- Toggle **Goteo | Microaspersión**.
- Sliders: profundidad objetivo, caudal (select rápido), tiempo.
- Perfil de suelo marrón, bulbo azul semielipsoidal desde el gotero, raíces beige, escala 0–40+ cm.
- Línea discontinua amarilla permanente: **Objetivo: XX cm**.
- La gráfica es protagonista; resultados debajo.

![Goteo — resultados](assets/simulador-humedecimiento/02-goteo-resultados.png)

- KPIs en rejilla 2×2 (profundidad empírica, tiempo al objetivo, agua por emisor, % avance).
- Barra de avance + mensaje tipo “Faltan X cm…”.
- Botón **Simular tiempo objetivo**.
- Pie: CC, humedad inicial, Ks ilustrativa + nota de geometría esquemática / modelo empírico.

**Microaspersión**

![Micro — controles](assets/simulador-humedecimiento/03-microaspersion-controles.png)

- Misma carcasa UX; cambia emisor, caudal típico (decenas de L/h) y geometría: zona azul **rectangular / lámina equivalente**, no bulbo puntual.
- Gotas esquemáticas sobre el microaspersor.

![Micro — resultados](assets/simulador-humedecimiento/04-microaspersion-resultados.png)

- “Diámetro superficial” en metros.
- Profundidad **equivalente** (no frente empírico tipo goteo).
- Mismos patrones de avance / CTA / pie metodológico.

**Nivel visual esperado:** “super PRO” — limpio, agronómico, legible en móvil, coherente con NutriPlant; las capturas son el **norte de sensación**, no un pixel-perfect obligatorio si choca con la identidad free actual.

---

## 4. Integración en la herramienta existente

Mantener:

1. **Agua en suelo**
2. **Triángulo de textura**
3. **Simulador de humedecimiento** ← nueva

Reglas:

- Misma identidad visual (colores, bordes, tipografía, iconografía, estilo free).
- En móvil: tabs con scroll horizontal si hacen falta, sin overflow feo.
- **Estado común** entre las 3 pestañas (o importación explícita) para: CC, PMP, θ actual, profundidad, superficie, % humedecido, arena/limo/arcilla, clase USDA.
- Botón: **Importar datos de Agua en suelo y textura**.
- Valores importados siguen editables y muestran procedencia.
- Si el usuario edita dentro del simulador, **no sobrescribir en silencio** los datos originales de las otras pestañas.

Antes de tocar código: analizar arquitectura actual (tabs, cálculos, persistencia, estilos, comunicación con Lámina). Reutilizar lo posible.

---

## 5. Estructura de la tercera pestaña (bloques)

1. Selección del sistema de riego.
2. Propiedades del suelo.
3. Configuración de emisores.
4. Profundidad y humedad objetivo.
5. **Simulación gráfica dinámica** (protagonista; poca fricción para verla).
6. Resultados agronómicos.
7. Comparador de caudales.
8. Interpretación técnica (mensajes dinámicos, sin IA generativa).
9. Metodología y referencias.

---

## 6. Sistemas de riego

Selector visual con dos modos independientes:

| Modo | Representación | Notas |
|------|----------------|-------|
| **Goteo** | Gotero + bulbo húmedo | Fase 1: solo goteo superficial |
| **Microaspersión** | Microaspersor + superficie circular/sector | Modelo volumétrico simplificado |

Al cambiar de sistema:

- Actualizar campos específicos y gráfica.
- Conservar suelo y profundidad objetivo.
- **No** copiar caudal de un sistema al otro.
- Guardar configuración de cada sistema por separado.

---

## 7. Propiedades del suelo

### Modo básico

- Arena / limo / arcilla (%); clasificación USDA (reutilizar triángulo existente).
- O clase textural de referencia si no hay % completos.
- CC, PMP, humedad volumétrica actual, profundidad objetivo.
- Diferenciar **medido** vs **ilustrativo/estimado**.

### Modo avanzado

- Densidad aparente (g/cm³).
- Ks (cm/h o mm/h) — no confundir con infiltración básica.
- Infiltración básica (mm/h).
- θ saturación y parámetros hidráulicos adicionales si hay.
- Origen por valor: medido · pedotransferencia · referencia por textura.

### Pedotransferencia (fase 2+)

Evaluar ROSETTA u otra PTF **real y documentada**.  
Si no hay implementación auténtica: **tabla de referencia documentada**, etiquetada como tal.  
No inventar coeficientes “tipo ROSETTA”.

---

## 8. Configuración — goteo

Parámetros:

- Caudal nominal (L/h).
- Separación entre goteros (cm).
- Distancia entre líneas (m).
- Nº de líneas por surco.
- Superficie total (ha).
- Tiempo de riego (h y min).
- Eficiencia de aplicación (%).
- Tiempo máximo disponible por evento (opcional).

### Selector rápido de caudales (orientativo NutriPlant, no norma universal)

| Clasificación | Caudales (L/h) |
|---------------|----------------|
| Ultrabajo | 0.26, 0.30, 0.34, 0.38 |
| Bajo | 0.50, 0.60, 0.76, 1.00 |
| Medio | 1.20, 1.60, 2.00 |
| Alto | 2.50, 3.00, 4.00 |
| Muy alto | 6.00, 8.00 |
| + | Personalizado |

No afirmar que ultrabajo “siempre es mejor”. El comportamiento depende del modelo, volumen, tiempo y suelo.

---

## 9. Configuración — microaspersión

- Caudal nominal (L/h).
- Diámetro de mojado superficial (m) — de ficha o medición; **no** deducirlo solo del caudal.
- Radio, ángulo de cobertura (90 / 180 / 270 / 360 / personalizado).
- Distancia entre plantas e hileras (m).
- Nº de microaspersores por planta.
- Superficie (ha), tiempo, eficiencia (%).
- Infiltración básica (mm/h).

Caudales comunes sugeridos: 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120 L/h + personalizado.

---

## 10. Profundidad objetivo (elemento central)

Bloque destacado:

**¿Hasta qué profundidad deseas humedecer el suelo?**

- Campo numérico + slider sincronizados.
- Rango slider inicial: 5–100 cm, paso 5 cm; permitir valores manuales válidos.
- Default sugerido: 30 cm o valor importado de Agua en suelo.
- Línea horizontal discontinua **siempre visible** en el perfil.

Separar:

- **Profundidad objetivo del riego** (lo que se quiere alcanzar en el evento).
- **Profundidad máxima radicular** (límite inferior considerado; editable; inicia igual al objetivo).

### Humedad objetivo

**A.** Reposición hasta CC.  
**B.** Fracción del agua útil (reutilizar lógica NutriPlant):

\[
\theta_{\text{obj}} = \text{PMP} + f \times (\text{CC} - \text{PMP})
\]

No confundir % de agua útil con % de humedad volumétrica.

---

## 11. Modos de operación

### Modo A — Simular tiempo de riego

Usuario: caudal + tiempo.  
Sistema: volumen, lámina, profundidad estimada/equivalente, diámetro (si aplica), avance vs objetivo, compatibilidad con límites.

### Modo B — Alcanzar profundidad objetivo

Usuario: profundidad + caudal + suelo + sistema.  
Sistema: tiempo según modelo.

Mostrar **por separado**:

1. Tiempo para que el frente/geometría alcance el objetivo (si hay modelo geométrico).
2. Tiempo teórico para reponer el déficit hídrico de la zona.

No asumir que coinciden.

Botón: **Simular tiempo objetivo** → actualiza slider de tiempo, perfil e indicadores.

### Modo C — Comparar caudales

3+ caudales; bases de comparación explícitas:

1. Igual tiempo.
2. Igual volumen por emisor.
3. Igual volumen por m lineal o ha.
4. Igual profundidad objetivo.

Identificar siempre la base: cambiar caudal a tiempo fijo ≠ a volumen fijo.

---

## 12. Fundamentos matemáticos comunes

Unidades internas consistentes; θ % → fracción decimal antes de operar.

| Concepto | Fórmula / nota |
|----------|----------------|
| Capacidad útil | \(AU = CC - PMP\) |
| Déficit volumétrico | \(\Delta\theta = \max(0,\ \theta_{\text{obj}} - \theta_{\text{actual}})\) |
| Lámina neta (mm) | \(\Delta\theta \times Z_{\text{obj}}(\text{cm}) \times 10\) |
| Volumen neto (m³) | lámina(mm) × superficie(ha) × 10 × fracción (0–1) |
| Volumen bruto | neto / eficiencia |
| Volumen por emisor (L) | \(q\ (\text{L/h}) \times t\ (\text{h})\) |
| Nº goteros | según marco / líneas; no doble-contar si ya hay distancia efectiva entre líneas |
| Q total (m³/h) | \(N \times q / 1000\) |
| Tiempo volumen requerido | bruto / Q total (usar emisores simultáneos si hay sectores) |

No aplicar dos veces la fracción de superficie si el área ya es solo zona humedecida.

---

## 13. Modelo geométrico — goteo (Fase 1)

Evaluar / implementar formulación empírica tipo Schwartzman y Zur (1986), con forma publicada:

\[
W = 1.82 \times V^{0.22} \times (Ks/Q)^{-0.17}
\]

\[
Z = 2.54 \times V^{0.63} \times (Ks/Q)^{0.45}
\]

Donde \(W,Z\) en m; \(V\) en m³; \(Ks,Q\) en m/s.

Conversiones (funciones unitarias + tests):

- \(V\ \text{m³} = L / 1000\)
- \(Q\ \text{m³/s} = L/h / 3{,}600{,}000\)
- \(Ks\ \text{m/s} = \text{cm/h} / 360{,}000\)
- m → cm: ×100

### Inverso a profundidad objetivo

\[
V_{\text{obj}} = \left[\frac{Z_{\text{obj}}}{2.54 \times (Ks/Q)^{0.45}}\right]^{1/0.63}
\]

\[
t_{\text{obj}}(\text{h}) = V_{\text{obj}}(\text{L}) / q(\text{L/h})
\]

### Advertencias científicas (obligatorias en UI)

- Modelo empírico con condiciones experimentales específicas.
- Caudales ultrabajos comerciales pueden estar **fuera de calibración** → badge: **Estimación experimental: requiere validación en campo.**
- No venderlo como movimiento real exacto del agua.
- Esta formulación **no** usa humedad inicial como predictor geométrico. No falsear coeficientes. θ inicial sí mueve el **balance** y tiempos de reposición; si la geometría no cambia, decirlo.
- Fase avanzada: modelos con condición inicial explícita o Richards + Van Genuchten–Mualem.

### Volumen geométrico del bulbo (solo visual / coherencia)

Semielipsoide:

\[
V_{\text{geom}} = \frac{2\pi}{3} \times (W/2)^2 \times Z
\]

Es volumen de suelo humedecido aproximado, **no** litros almacenados.  
Si choca fuerte con déficit × volumen aplicado → advertencia metodológica.  
No forzar coincidencia artificial entre modelos.

---

## 14. Continuidad entre goteros

- Índice de continuidad = diámetro bulbo / separación.
- \<1 sin contacto; =1 contacto teórico; \>1 posible traslape.
- Traslape lineal / hueco sin continuidad (cm).
- Vista **1 emisor | 3 emisores** con separación, traslape y unión visual cuando toquen.
- Criterio **geométrico preliminar**, no garantía de perfil radicular continuo.

---

## 15. Modelo simplificado — microaspersión

No usar el modelo de fuente puntual del goteo.

| Magnitud | Fórmula |
|----------|---------|
| Área mojada | \(A = \pi (D/2)^2 \times (\text{ángulo}/360)\) |
| Intensidad media (mm/h) | \(q\ (\text{L/h}) / A\ (\text{m²})\) |
| Lámina aplicada (mm) | \(I \times t\) |
| Z equivalente (cm) | lámina neta / \((10 \times \Delta\theta)\) · o · \(V(L) / (A \times \Delta\theta \times 10)\) |
| Tiempo a objetivo | lámina neta requerida / intensidad neta efectiva |

Supuestos a comunicar: distribución uniforme, suelo homogéneo, déficit uniforme, sin redistribución salvo modelo extra.  
Z equivalente ≠ profundidad real del frente húmedo sin medición.

---

## 16. Intensidad vs infiltración (micro)

Comparar \(I_{\text{media}}\) vs infiltración básica:

- Compatible en promedio.
- Cercano al límite (margen configurable, orientativo).
- Intensidad superior → posible acumulación / escurrimiento (sin estimar pérdidas reales solo con eso).

Sin infiltración: **Evaluación de infiltración no disponible.**  
No aplicar el mismo criterio al gotero con área arbitraria.

---

## 17. % superficie humedecida

**Goteo:** reutilizar % franja de Agua en suelo; además continuidad geométrica de bulbos. Diámetro máximo subterráneo ≠ diámetro superficial.

**Micro:** plantas/ha, emisores/ha, área nominal. Si hay traslape, no sumar a ciegas; ideal intersección en marco de plantación. Si no se puede resolver geometría: mostrar nominal y decir que el % real no está calculado. No tapar con “máx 100 %” en lugar de intersecciones.

---

## 18–20. Diseño visual del perfil (núcleo UX)

Preferir SVG o Canvas según arquitectura free actual. Nada de imagen estática como “simulador”.

### Elementos obligatorios

Superficie y perfil de suelo · textura visual · planta esquemática · raíces ilustrativas · gotero o micro · zona húmeda azul · escalas vertical/horizontal · línea objetivo · línea radicular si difiere · indicadores de Z y diámetro · leyenda.

### Paleta sugerida

| Elemento | Color |
|----------|-------|
| Suelo | Marrones |
| Zona húmeda | Azul |
| Contorno frente | Azul claro |
| Vegetación | Verde |
| Raíces | Beige |
| Objetivo | Amarillo/blanco discontinuo |
| Bajo límite radicular | Naranja |

Transformación física → gráfica con proporciones del modelo.  
Si escala H ≠ V (micro), decirlo.  
Auto-escala si Z sale del rango; no recortar en silencio.  
Raíces = esquema, no cobertura radicular real salvo modelo explícito.

### Goteo dinámico

Bulbo elipsoidal desde el emisor; al subir tiempo/volumen/Ks/caudal se redibuja con el modelo.  
Sin regla gráfica fija “arcilla=ancho / arena=profundo” desacoplada del modelo.

### Micro — dos vistas

1. **Lateral:** micro, gotas esquemáticas, zona equivalente bajo superficie mojada, objetivo, radicular.  
2. **Superior:** círculo/sector, radio, marco, vecinos, traslapes.  
Alternar o lado a lado en desktop.

### Simulación temporal

- Slider 0–12 h (ampliar si \(t_{\text{obj}}\) es mayor); pasos 5 min.
- Mostrar h decimal + h:min + volumen hasta ese instante.
- Play / pausa / reinicio / simular hasta objetivo / velocidad 1× 2× 5× 10× (solo animación).
- En t = 0: volumen 0, sin bulbo, Z y diámetro del evento = 0.
- El slider manual siempre manda; la animación recalcula con el modelo, no con morphing decorativo.

---

## 21–23. Indicadores, avance y exceso

### KPIs (mostrar solo los del sistema activo)

Profundidad objetivo · profundidad estimada/equivalente · tiempo al objetivo · diámetro · agua por emisor · volumen/ha · lámina (sobre mojado vs sobre ha) · Q total · superficie mojada · continuidad (goteo).

### Barra de avance

\[
\text{Avance \%} = Z_{\text{calc}} / Z_{\text{obj}} \times 100
\]

Barra visual puede caparse en 100 %; el número puede ir a 120 %+.  
Estados: en avance · próximo · alcanzado · superado · profundidad radicular superada.  
No confundir con “% de raíces humedecidas”.

### Exceso bajo zona radicular

Resaltar en naranja la porción bajo el límite; cm de exceso; estado “posible humedecimiento bajo zona radicular”.  
Excedente teórico de almacenamiento ≠ drenaje medido.  
En micro con Z equivalente: exceso = comparación volumétrica teórica.

---

## 24–25. Comparador y optimizador

**Compara diferentes caudales de riego** — hasta 3 escenarios visuales (goteo) con misma escala física + tabla.  
Micro: caudal, diámetro, intensidad, área, Z eq, tiempo, infiltración.

**Evaluar caudales compatibles** — clasificar: cumple / parcial / no cumple / info insuficiente / experimental fuera de calibración.  
Motivos siempre visibles. Sin “ganador” forzado. No recomendar solo por textura.

---

## 26. Vinculación con Lámina de riego

Evaluar botón **Importar requerimiento hídrico** desde  
https://nutriplantpro.com/lamina-riego-free.html  

Campos: lámina neta, volumen/ha, superficie, fracción, eficiencia si existe.  
No volver a sumar déficit ya metido en el balance.  
El simulador debe funcionar solo aunque no se use Lámina.  
Futuro PRO: suelo desde proyectos / Radar Edáfico.

---

## 27. Casos de validación (aceptación matemática)

### 27.1 Coherencia con Agua en suelo

| Dato | Valor |
|------|------:|
| CC | 42 % |
| PMP | 25 % |
| θ actual | 31 % |
| Z objetivo | 30 cm |
| Superficie | 1 ha |
| Franja | 60 % |
| Eficiencia (solo prueba neta) | 100 % |

Esperados:

- AU = 17 pp  
- Agua útil total (ha) = 51 mm → 510 m³  
- AU en franja = 306 m³  
- Déficit a CC = 11 pp  
- Lámina neta franja = 33 mm  
- Volumen neto franja = 198 m³/ha  
- Agua útil disponible actual ≈ 35.29 %  

Deben coincidir con la herramienta existente.

### 27.2 Microaspersión

65 L/h · D = 3.48 m · 360° · CC 42 % · θ 31 % · Z 30 cm · infil 15.5 mm/h · η 100 %.

| Resultado | ≈ |
|-----------|--:|
| Área mojada | 9.51 m² |
| Intensidad | 6.83 mm/h |
| Lámina req. | 33 mm |
| Tiempo objetivo | 4.83 h (≈ 4 h 50 min) |
| Volumen / emisor | 313.88 L |

Tabla tiempo → Z equivalente:

| t (h) | V (L) | Z eq (cm) |
|------:|------:|----------:|
| 1 | 65 | 6.21 |
| 2 | 130 | 12.43 |
| 3 | 195 | 18.64 |
| 4 | 260 | 24.85 |
| 4.83 | 313.95 | 30.00 |
| 6 | 390 | 37.28 |

A 4.83 h la gráfica debe tocar la línea de 30 cm.

### 27.3 Goteo (tests de implementación, no datos de campo)

Ks = 0.50 cm/h · t = 2 h:

| q (L/h) | V (L) | W (cm) | Z (cm) |
|--------:|------:|-------:|-------:|
| 0.26 | 0.52 | 20.86 | 8.20 |
| 0.76 | 1.52 | 31.69 | 9.94 |
| 2.00 | 4.00 | 46.22 | 11.84 |

Mostrar advertencia de extrapolación / fuera de calibración donde aplique.  
Dimensiones gráficas = números calculados.

---

## 28. Validaciones de entrada (obligatorias)

Arena+limo+arcilla ≈ 100 % · CC > PMP · θ en rango físico · CC ≤ θsat si existe · q, Ks, D, separaciones, Zobj > 0 · ángulo (0,360] · eficiencia (0,100] · superficie > 0 · t ≥ 0.

Si θ actual ≥ θ objetivo: déficit = 0, tiempo de reposición = 0, Z equivalente por déficit = N/A; sin división por cero; no confundir “sin déficit” con “el agua no se mueve”.

Nada de NaN / Infinity / negativos / estados visuales rotos.  
Máxima precisión interna; redondeo solo en UI.

---

## 29. UX responsiva

Mobile-first: 1–2 columnas, sliders táctiles, gráfica full width, KPIs compactos, tabs accesibles.  
Desktop/tablet: config | simulador+resultados; comparador hasta 3 paneles.  
Respetar estilos free actuales (incl. modo oscuro si ya existe en la tool).

---

## 30. Interpretación agronómica automática

Mensajes dinámicos a partir de números (sin LLM), por ejemplo:

- Profundidad equivalente X cm vs objetivo Y cm.
- Diámetro vs separación → posible traslape geométrico.
- Intensidad vs infiltración.
- Tiempo requerido vs tiempo máximo disponible.
- Z estimada vs límite radicular.
- Condiciones fuera del rango de calibración.

Sin afirmaciones categóricas de pérdidas, estrés o cobertura radicular real no respaldadas por el cálculo.

---

## 31. Metodología y referencias

Desplegable: **¿Cómo se realizan los cálculos?**  
Pie fijo:

> Simulación agronómica de referencia. Los resultados estimados dependen de las propiedades hidráulicas del suelo y de las condiciones de aplicación del agua. Se recomienda su validación mediante mediciones de campo.

Referencias a incorporar según la implementación real:

- Schwartzman y Zur (1986). Emitter Spacing and Geometry of Wetted Soil Volume. https://doi.org/10.1061/(ASCE)0733-9437(1986)112:3(242)
- Low-Cost Open-Source Platform for Smart Irrigation Systems. https://www.mdpi.com/2073-4395/12/12/2909
- Schaap, Leij y van Genuchten (2001). ROSETTA. https://catalog.data.gov/dataset/rosetta
- FAO Irrigation and Drainage Paper 56. https://www.fao.org/4/X0490E/x0490e0e.htm

Documentar unidades, rangos, ecuaciones y supuestos por modelo.

---

## 32. Arquitectura de código (cuando se construya)

Separar matemática de UI. Funciones independientes para:

normalización/unidades · suelo · balance · emisores · geometría goteo · inverso t objetivo · micro · intensidad · continuidad · cobertura · escenarios · compatibilidad · mensajes · gráfica.

Convenciones alineadas al repo. Sin dependencias innecesarias.  
Un solo origen de verdad para sliders / resultados / gráfica.  
Tests unitarios de ecuaciones + regresión de pestañas 1 y 2.

---

## 33. Fases

### Fase 1 — Simulador free funcional ✅ (2026-12-12)

3ª pestaña · importación suelo · goteo + micro · balance · modelo empírico goteo · Z objetivo · gráfica interactiva · controles temporales · KPIs · comparación · validaciones · referencias · gratis.

### Fase 2 — Mejoras agronómicas ✅ parcial (2026-12-12)

- ✅ Optimizador **Evaluar caudales compatibles** (clasifica, no fuerza ganador)
- ✅ Importar requerimiento hídrico (Lámina persist + puente suelo)
- ✅ Vista superior micro (cobertura esquemática)
- ✅ Comparador micro (igual tiempo / mismo Ø)
- ✅ Tabla Ks por textura + banda de incertidumbre (documentada, no ROSETTA)
- ✅ Tiempo máximo disponible + continuidad exigida en optimizador
- ⏳ ROSETTA auténtico / calibración con mediciones de campo

### Fase 3 — PRO / proyectos 🟡 base local

- ✅ Guardar / cargar escenario local (navegador)
- ✅ Bloque UI “preparado para PRO”
- ⏳ Radar Edáfico · horizontes · guardado en proyecto · parcelas · pulsos / redistribución real

---

## 34. Criterios de aceptación (Fase 1)

- [ ] Existe pestaña 3 dentro de Agua en suelo y textura.
- [ ] Pestañas 1 y 2 siguen correctas.
- [ ] Importar datos de suelo.
- [ ] Goteo y microaspersión.
- [ ] Profundidad objetivo + línea siempre visible.
- [ ] Caudales y tiempos editables; gráfica al día.
- [ ] Números = dibujo.
- [ ] Tiempo requerido según modelo + “Simular tiempo objetivo”.
- [ ] Comparar escenarios.
- [ ] Objetivo superado / radicular identificables.
- [ ] Geometría vs balance diferenciados + limitaciones claras.
- [ ] Móvil OK · gratis · look NutriPlant PRO.
- [ ] Casos §27 pasan.

---

## 35. Checklist cerrado (mismo criterio que §0.1)

| Tema | Cerrado como |
|------|----------------|
| Look capturas | Moodboard de la gráfica + KPIs; shell = tool free actual |
| Fase 1 | Comparador sí · optimizador no |
| Ks | 0.50 cm/h ilustrativa + tabla por textura + badge |
| Badges | Textos del §0.1 |
| i18n | ES primero |
| Persistencia | Mismo `NpFreePersist` + importación explícita sin pisar en silencio |

Detalle y motivos: **§0.1**.

---

## 36. Resumen en una frase

Tercera pestaña gratis en **Agua en suelo y textura** que simula **cómo** se humedece el suelo con goteo o microaspersión, con modelo documentado, profundidad objetivo permanente en pantalla y gráfica dinámica a nivel NutriPlant PRO — sin inventar física ni separar la herramienta del ecosistema free actual.
