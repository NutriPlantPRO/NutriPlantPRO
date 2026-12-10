# Plan de acción — cobertura AirCI (construir sobre lo construido)

Fecha: 2026-12-07

## Postura fija (ya no se desacomoda)

| Pieza | Estado |
|--------|--------|
| Orto + predio | Hecho |
| DF FT Campo 1 | Hecho |
| SAM → copas | Hecho |
| Cobertura oficial Campo 1 | **Congelada** ~35.6 % (`crown_foliar_union_v1_clean`) |
| KPI % / m² / m³ | Hecho |
| UI Import Cursor | Hecho |

**Prohibido:** relleno morph, scrub que baje cobertura a costa de árboles, parches esquina por esquina, otro mes por huerta.

## Qué hacer ahora (orden)

### 1. Congelar oficial Campo 1 — HECHO / en curso
- JSON oficial = baseline ~35.6 %
- Scrub/fill = ARCHIVE/REJECT, no oficiales

### 2. Empaquetar el pipeline — HECHO
- Comando: `scripts/airci_canopy/run_coverage_pipeline.py`
- orto + predio + weights → `airci-coverage-result.json` (merge 0.85)
- Smoke OK ~35.6 % (sin tocar oficial Campo 1)

### 3. Gate de calidad (yo, sin quemarte deploy)
- `preview_coverage_qa.py` → 3 PNG (denso/medio/borde)
- Solo si el método nuevo gana vs oficial → `--promote`
- **Estado:** v2preview corrido; **no gana** aún → oficial intacta

### 4. Campo 1 — afinar LÍMITE de copa (lo que falta)
- Cajas DF Campo 1 = **ya hechas** (`airci-campo1.pt`). No repetir.
- Trabajo: contorno SAM (borde hoja / anti-sombra / no calle) → preview QA → promote solo si gana a ~35.6 %

### 5. Generalizar (cuando haya 2º vuelo)
- Mismo pipeline
- FT de cajas DF solo si esa huerta **nueva** lo necesita — no re-etiquetar Campo 1

### 6. Producto
- Deploy UI solo cuando haya cambio de producto
- Tú importas cuando yo diga: “oficial listo para mirar”

## Éxito

- Campo 1: capa oficial estable + límite de copa aceptable en QA
- Huerta N: mismo pipeline, días no un mes de vueltas
