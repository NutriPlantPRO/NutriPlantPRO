# AirCI — Cobertura foliar de cultivo (cómo se determina)

Documento de **método** para cualquier chat/agente. Complementa `AIRCI-CONTEXTO-TRABAJO.md` (bitácora viva).

Última actualización: 2026-12-07

**Criterio fijo / no jalar eterno:** lee primero `AIRCI-COBERTURA-CRITERIO.md`.

---

## Qué es el producto (ahora)

**KPI principal = cobertura foliar del aguacate dentro del predio**, no el conteo de árboles.

| Salida | Significado |
|--------|-------------|
| `% cobertura` | Área de dosel / área del predio |
| `m²` | Superficie de cultivo (dosel) |
| `m³` | m² × altura media de copa (default 4 m; ajustar por huerta) |

**Stand-by:** conteo de copas, semáforo por árbol, filtros Δ/feno/color, IDs. Sirven después; no son el foco.

---

## Qué SÍ / qué NO pintar

**SÍ**

- Dosel real de aguacate (copa / área foliar).
- Donde las copas **sí se tocan**, la unión es válida (sigue siendo hoja).

**NO**

- Mancha general que rellena **calle entre hileras** (pasto/suelo).
- Sombra en el piso como si fuera hoja.
- Inventar masa con buffers grandes (“soldar” el predio entero).
- Pelear el número de árboles vs densidad del productor.
- Vegetación **fuera del predio** (cortina, camino, vecino).
- Árboles no cultivo dentro del predio (p. ej. un **pino** suelto).

Limpieza: `scripts/airci_canopy/clean_coverage_predio.py` (clip predio + drop ids / este / pino sur). En el visor, la cobertura se filtra al polígono naranja al importar.

**Huecos locales:** `scripts/airci_canopy/build_coverage_gaps.py` mete `coverage.gaps` (claros concretos dentro de la masa de cultivo, no la calle). En AirCI: capa **Huecos / sin dosel** (ámbar) + filas en el resumen.

**Relleno:** no es tornillo libre. Ver `AIRCI-COBERTURA-CRITERIO.md`. Experimento `fill_local` quedó en REJECT; oficial = baseline limpia ~35.6 %.

---

## Cómo se llega (pipeline)

```
Orto GeoTIFF + predio
        │
        ▼
DeepForest fine-tuned (cajas: ¿hay árbol?)
        │
        ▼
SAM por caja → contorno de copa (no ExG/color)
        │
        ▼
(Opcional) fill_gaps: SAM solo en huecos, sin tocar copas buenas
        │
        ▼
Unión de contornos de copa → franjas/cobertura
   (puente corto ~0.85 m; anclado al borde de copa)
        │
        ▼
% / m² / m³  →  airci-coverage-result.json  →  Import Cursor
```

### Por qué las “copas” siguen existiendo

El entrenamiento (etiquetas + DF FT + SAM) enseña **qué es una copa**.  
Esa delimitación es el criterio para la cobertura:  
**cobertura = unión del dosel que el modelo ya sabe reconocer**, no “todo lo verde del predio”.

---

## Archivos Campo 1 (Ojo Zarco)

Carpeta: `~/Desktop/AirCI/Ojo Zarco/Campo 1 (13Nov26)/`

| Archivo | Uso |
|---------|-----|
| `Task-of-2026-11-19T190356705Z-orthophoto.tif` | Orto (~5 cm) |
| `airci-predio.geojson` | Contorno predio (~4.45 ha) |
| `label-set-campo1/model/airci-campo1.pt` | Checkpoint DeepForest FT |
| `airci-coverage-result.json` | **Importar Cursor** (modo cobertura; KPI) |
| `airci-canopy-result-light.json` | Copas + cobertura (referencia; conteo en stand-by) |

Copia de trabajo / logs: `MI PROYECTO/tmp/airci-ojo-zarco-campo1/`

---

## Comandos útiles (Mac / venv)

```bash
cd "scripts/airci_canopy"
source .venv/bin/activate   # o ./.venv/bin/python

# Detección + SAM + franjas
python run_local.py "$TIF" --weights "$WTS" --predio "$PREDIO" \
  --out "$OUT" --contour sam --score-thresh 0.10

# Huecos: SAM solo donde no hay copa (conserva las buenas)
python fill_gaps.py --json "$OUT/airci-canopy-result-light.json" \
  --tif "$TIF" --weights "$WTS" --predio "$PREDIO" --out "$OUT"

# Cobertura foliar = unión de copas (sin mancha entre hileras)
# Preferir franjas_engine merge_gap ~0.85 m; NO weld agresivo (>2 m)
```

UI: Import Cursor → `airci-coverage-result.json` → capa **Franjas / cobertura**.  
Modo UI `COVERAGE_FOCUS`: oculta ruido de copas/filtros (`admin/airci.js`).

---

## Errores que ya aprendimos

1. **Color (ExG / suelo café)** como verdad → abandonado.
2. **Obsesión por conteo / 404 ha** → no es el KPI.
3. **Soldar con buffer grande** (merge ~2.2 m + morph) → mancha entre surcos; **prohibido** para cobertura.
4. **Cobertura por contraste de píxel sola** (`run_coverage.py`) → útil como experimento; el producto acordado es **anclado a copas SAM**.

---

## Criterio de “listo” (juicio visual)

- El verde sigue el **borde de la hoja**, no la calle.
- Casi no queda dosel de aguacate sin pintar **dentro del predio**.
- No hay manchón que tape pasto/suelo entre hileras.
- Métricas: % y m² creíbles vs lo que se ve en el orto.

---

## Relación con otros docs

| Doc | Rol |
|-----|-----|
| `AIRCI-COBERTURA-FOLIAR.md` (este) | Método / qué es cobertura |
| `AIRCI-CONTEXTO-TRABAJO.md` | Bitácora viva + rutas + estado Campo 1 |
| `AIRCI-CANOPY-DETECTION-ARCHITECTURE.md` | Arquitectura detección |
| `.cursor/rules/airci-contexto.mdc` | Obliga al agente a leer el contexto |
