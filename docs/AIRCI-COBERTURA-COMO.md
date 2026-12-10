# Cómo (paso a paso) — cobertura foliar AirCI

Plan vivo: `AIRCI-PLAN-ACCION-COBERTURA.md` (postura fija + qué sigue).

Sin teoría larga. Esto es el **cómo**.

## Lo que ya tenemos (no tirar)

1. Orto GeoTIFF + predio  
2. DeepForest FT (`airci-campo1.pt`) → caja “hay árbol” (**HECHO; no repetir cajas en Campo 1**)  
3. SAM por caja → contorno de copa ← **aquí está el faltante: afinar el LÍMITE**  
4. Unión corta / prior hilera → `% / m² / m³`  
5. `finish_coverage` / scrub = herramientas de preview; no sustituyen un buen borde SAM

## Cómo se termina (método fijo — investigación + lo construido)

```
1. DF propone árbol
2. SAM pinta máscara de ESA copa
3. scrub_crown_leaf_v2: quita sombra de piso; borde solo a follaje claro
4. Unir con **prior de hilera** (enlaces solo a lo largo del surco; no soldar calle) · merge ~0.55 m
5. ∩ predio; fuera pino/cortina
6. preview_coverage_qa.py → 3 PNG; yo los leo
7. Si pasan → --promote. Si no → umbrales del paso 3/4, NO mil scripts
```

**2026-12-07 v2preview:** ~34.4 % (`airci-coverage-result-v2preview.json`).  
QA aún muestra borde corto / calle junta / sombra. **No promote.** Oficial sigue ~35.6 %.

Eso es lo mismo que papers de huerta UAV: **detectar → segmentar instancia → restar sombra → unir**  
(mango YOLO+SAM; olivo corona vs sombra; Mask R-CNN + borde fino).

## Cómo NO

- Rellenar huecos con morph  
- Subir merge “un poco”  
- ExG de todo el predio  
- Deploy/import para que tú descubras lo que yo ya sé que falla  

## Cómo yo me convoco (sin quemarte el deploy)

```bash
# Generar overlay PNG denso/medio/borde del JSON vs orto
# (siguiente script: preview_coverage_qa.py)
# Yo leo esos PNG con la herramienta de imagen → sí/no
```

## Comando oficial hoy

```bash
cd scripts/airci_canopy
./.venv/bin/python finish_coverage.py \
  --crowns ".../airci-canopy-result-light.json" \
  --tif ".../orthophoto.tif" \
  --predio ".../airci-predio.geojson" \
  --out "..." \
  --min-keep-frac 0.78 \
  --merge-gap-m 0.85
```

## Otras huertas

Mismo pipeline. Solo cambia: orto + predio + (si hace falta) fine-tune DF en esa huerta.  
No otro invento por chat.
