# AirCI — Criterio fijo de cobertura foliar (dejar de “jalar de un lado”)

**Por qué existe este doc:** los ajustes eternos (rellenar huecos ↔ soldar calles ↔ sombra) se pelean entre sí. Sin regla congelada no hay producto.

Última actualización: 2026-12-07

---

## Diagnóstico honesto (Campo 1)

Lo que tenemos **sí es una grieta válida**:

- Orto + predio
- DeepForest FT (`airci-campo1.pt`) sabe “hay árbol”
- SAM da contorno de copa mejor que “todo lo verde”
- KPI = % / m² / m³ dentro del predio

Lo que **rompe el criterio** si lo usamos como tornillo mágico:

| Movimiento | Qué gana | Qué afloja |
|------------|----------|------------|
| Morph-close / merge grande | Cierra huecos | Mancha **calle** entre hileras |
| SAM en bbox de huecos grandes | Rellena claros | Mete **sombra** / se sale del dosel |
| ExG / color solo | Rápido | Confunde pasto, sombra, cortina |
| Rellenar “un poco más” sin prueba | Sensación de avance | Pierde la capa que ya estaba bien |

**Conclusión:** el problema no es “falta un click más”. Es que estábamos **optimizando dos objetivos opuestos con la misma herramienta geométrica**.

---

## Criterio congelado (no negociar en chat)

### Definición de cobertura

```
cobertura = unión de máscaras de INSTANCIA de dosel de aguacate
            ∩ predio
            − (calle | sombra de piso | no-cultivo | fuera)
```

- **Unión** = donde dos copas **se tocan de verdad** (hoja contra hoja).
- **No** = buffer/morph “porque se ve un huequito”.
- Hueco real de árbol faltante = **nueva instancia**, no dilatación.

### Reglas operativas

1. **Baseline oficial** = última capa que pasa el juicio visual en 3 zooms (denso / medio / borde). Hoy: `crown_foliar_union_v1_clean` ~35.6 % (backup prefill). El experimento `fill_local` queda en `airci-coverage-REJECT-fill-local.json`.
2. **Cualquier cambio** se prueba en copia. Solo sustituye oficial si gana en las 3 vistas **sin** mancha nueva de calle/sombra.
3. **Prohibido** en cobertura: merge_gap ≳ 1.2 m, morph-close agresivo, ExG como verdad, soldar surcos.
4. **Pino / cortina / fuera** = fuera del verde (predio o filtro). No son “huecos a rellenar”.

### Juicio visual “listo”

- Verde sigue **borde de hoja**, no sombra alargada.
- Calle entre hileras se ve (pasto/suelo), no tapada.
- Claros grandes de aguacate faltante se tratan después con **instancias**, no con mancha.

---

## Qué dice la investigación (dirección real)

En huerta UAV/RGB, el estado del arte para dosel preciso no es “detectar + dilatar”:

1. **Instance segmentation** de dosel (Mask R-CNN + refinamiento de borde tipo PointRend) — mejor en bordes y sombra que cajas sueltas + morph ([Frontiers 2022, orchard canopy](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2022.1041791/full)).
2. **Prior de hilera / calle**: máscara de surco para que el modelo no pinte entre filas (común en fenotipado UAV).
3. Datasets de aguacate UAV existen (p. ej. Avo-AirDB) — sirven de referencia, no de copy-paste.

Nuestro DF+SAM es un **buen proxy de instancia**. El error fue tratar la **cobertura** como operación de morfología después, en vez de **suma de máscaras de instancia bien recortadas**.

---

## Arquitectura de aquí en adelante (una sola lógica)

```
Orto + predio
    → DF FT (propuesta: hay árbol)
    → máscara de instancia por propuesta (SAM o Mask head)
         + freno de sombra/calle DENTRO de la máscara
         + clip predio / no-cultivo
    → cobertura = unión de máscaras (sin morph-close)
    → KPI % m² m³
    → (opcional) lista de huecos = claros DENTRO del footprint de hilera
         → solo entonces nueva instancia, A/B vs baseline
```

**Freno de sombra/calle (siguiente implementación seria, no parche):**  
dentro del contorno SAM, quedarse con píxeles “copa” (verdor + no-sombra) **solo como recorte de esa instancia**, nunca como capa global ExG del predio.

---

## Qué NO hacer en el próximo chat

- “Rellena un poco más los huecos”
- “Sube el merge a 1.2 a ver”
- “Soldar y luego limpiar calle”
- Cambiar oficial sin A/B en 3 zooms

## Qué SÍ hacer

1. Trabajar siempre sobre **baseline oficial** restaurada.
2. Implementar **recorte intra-máscara** (sombra/calle) + unión pura.
3. Si hace falta cerrar claros: **nuevas instancias** con score; merge solo si A/B gana.

---

## Archivos

| Archivo | Rol |
|---------|-----|
| `airci-coverage-result.json` | **Oficial** (baseline limpia) |
| `airci-coverage-REJECT-fill-local.json` | Experimento de relleno (no usar) |
| `airci-coverage-backup-prefill-*.json` | Copia de seguridad del baseline |
| `AIRCI-COBERTURA-FOLIAR.md` | Método / SÍ-NO |
| Este doc | **Criterio y arquitectura** — leer antes de tocar cobertura |
