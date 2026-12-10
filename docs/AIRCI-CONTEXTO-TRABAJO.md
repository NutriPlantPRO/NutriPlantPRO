# AirCI — Contexto de trabajo (vivo)

Documento interno para chats / agentes. **Actualizar** cuando cambie algo importante (huerta, modelo, umbral, decisión).  
**Método de cobertura foliar:** `docs/AIRCI-COBERTURA-FOLIAR.md` (léelo primero si el tema es % / m² / dosel).

Última actualización: 2026-12-09 (faltante = límite de copa; cajas DF ya hechas)

---

## Prioridad de producto (2026-12-07)

1. **Cobertura foliar de cultivo** = unión del dosel delimitado por copas (DF FT + SAM).
2. Métricas: **% cobertura → m² → m³** (altura default 4 m).
3. **NO** mancha entre hileras (calle/pasto). Puente corto (~0.85 m), anclado a contorno de copa.
4. **Conteo de copas / semáforo / filtros por árbol = stand-by** (UI `COVERAGE_FOCUS`).
5. Densidad productor = dato de campo; **no es el KPI**.

Prohibido: peinar color (ExG/suelo) como verdad; soldar con buffers grandes; empatar conteo vs 404/ha.

---

## Huerta activa: Ojo Zarco — Campo 1 (13 Nov 2026)

| Qué | Dónde |
|-----|--------|
| Carpeta | `~/Desktop/AirCI/Ojo Zarco/Campo 1 (13Nov26)/` |
| Orto | `Task-of-2026-11-19T190356705Z-orthophoto.tif` (GSD ~5 cm) |
| Predio | `airci-predio.geojson` (~4.45 ha) |
| **Import cobertura** | `airci-coverage-result.json` (modo `coverage`) |
| Copas (ref.) | `airci-canopy-result-light.json` |
| Checkpoint FT | `label-set-campo1/model/airci-campo1.pt` |
| Tmp / logs | `MI PROYECTO/tmp/airci-ojo-zarco-campo1/` |

### Último estado cobertura (2026-12-07)

- Método: `crown_foliar_union_v1` (unión de ~1292 contornos SAM, merge_gap **0.85 m**)
- **coverPct ~35.6 %** · ~**15 827 m²** · m³ ≈ m² × 4
- Evitar la corrida “dense weld” (~57 %) — rellenaba calle entre surcos

### Densidad (referencia solamente)

- Productor: ~404 árboles/ha. No usar para juzgar la capa de cobertura.

---

## Código clave

- `scripts/airci_canopy/run_local.py` — DF + SAM + franjas
- `scripts/airci_canopy/sam_contour.py` — contorno SAM por caja
- `scripts/airci_canopy/fill_gaps.py` — SAM solo en huecos
- `scripts/airci_canopy/franjas_engine.py` — copas → cobertura % / m² / m³
- `scripts/airci_canopy/expand_coverage.py` — expandir cobertura (cuidado con merge agresivo)
- `scripts/airci_canopy/refine_layer.py` — fusionar dobles sin re-detectar
- `admin/airci.{html,js,css}` — Import Cursor; `setCoverageFocusMode`

---

## Qué YA está (no repetir)

- [x] Cajas DF + fine-tune Campo 1 → `airci-campo1.pt`
- [x] Pipeline DF → SAM → unión → %/m²/m³
- [x] Oficial cobertura ~35.6 % congelada
- [x] Prior de hilera / previews scrub+re-SAM (sin promote)

## Qué FALTA (una cosa)

**Afinar el LÍMITE de la copa** (máscara SAM): llegar al borde de hoja, no marcar sombra de piso, no soldar calle.  
**NO** volver a etiquetar cajas en Campo 1. Las cajas ya enseñaron “hay árbol”; el hueco es el contorno.

Frase al retomar: «retoma AirCI: afinar límite de copa».

## Decisiones abiertas / siguientes

- [ ] Afinar contorno SAM / anti-sombra / borde (preview QA → promote si gana)
- [ ] Validar visual: hoja sí, calle/sombra no
- [ ] Ajustar altura media de copa por huerta (m³)
- [ ] Otras huertas: ahí sí puede hacer falta FT de cajas DF **nuevo** (no Campo 1 otra vez)

---

## Bitácora corta

- **2026-12-09** — Aclaración: doc NO pedía otra ronda de cajas. Faltante = **límite de copa**. Cajas Campo 1 = HECHO. Corregido mensaje confuso “etiquetas” de la pausa.
- **2026-12-07** — **PAUSA** (texto viejo decía “etiquetas”; OBSOLETO). Oficial ~35.6 %. Scrub/re-SAM/row-prior en preview sin promote.
- **2026-12-07** — **Prior de calle/hilera v2** (`union_crowns_row_prior`: enlaces solo a lo largo del azimut). Preview ~33.0 % en `preview-row-prior/`. Menos soldadura entre surcos; borde/sombra siguen del SAM. **No promote.** Oficial ~35.6 %.
- **2026-12-07** — Re-SAM desde copas (`refine_sam_from_crowns.py`, pad+anti-sombra en máscara). Preview ~38.9 % en `preview-resam-v2/`. QA visual **aún no gana** (borde/calle/sombra). Oficial intacta. Quién hace el trabajo técnico: el agente; Jesús solo importa cuando diga “oficial listo”.
- **2026-12-07** — Ajuste método v2 (`scrub_crown_leaf_v2` + merge 0.45 + `preview_coverage_qa.py`). Preview ~34.4 %; QA visual **no gana** vs oficial (sombra/calle/borde). Sin promote.
- **2026-12-07** — **Plan acción** `AIRCI-PLAN-ACCION-COBERTURA.md`. Oficial **congelada** ~35.6 % (`crown_foliar_union_v1_clean`). Scrub 33.9 % archivado (se comía árboles). No desarmar postura; huerta 2 = mismo pipeline.
- **2026-12-07** — Scrub `finish_coverage.py` probado y **rechazado** vs baseline (preview QA). Relleno local REJECT.
- **2026-12-07** — Experimento relleno local: ~36.7 % pero peor criterio visual → archivado `REJECT-fill-local`.
- **2026-12-07** — Capa **Huecos / sin dosel** (`build_coverage_gaps.py`). Restaurado dosel izq. (no era pino); cortina este sí fuera.
- **2026-12-07** — Afinado Campo 1: cortina este fuera; JSON limpio ~35.6 %. UI clipa cobertura al predio naranja. Script `clean_coverage_predio.py`.
- **2026-12-07** — Doc método `AIRCI-COBERTURA-FOLIAR.md`. UI foco cobertura (stand-by copas). Cobertura foliar ~35.6 % (unión copas 0.85 m). Rechazo weld ~57 % (mancha entre hileras).
- **2026-12-07** — Socio: KPI = cobertura foliar; copas entrenadas delimitan dosel; no rellenar surcos.
- **2026-12-07** — `fill_gaps.py`: +huecos SAM sin tocar buenas. `expand_coverage` / dense weld → demasiado agresivo.
- **2026-11-21** — SAM por caja DF. Franjas v4. Corte a color. Campo 1 FT `airci-campo1.pt`.

---

## Cómo enriquecer

Al final de una sesión útil: 2–5 líneas en **Bitácora** + actualizar tablas si cambió la verdad operativa. Si cambió la **definición** de cobertura, actualizar también `AIRCI-COBERTURA-FOLIAR.md`.
