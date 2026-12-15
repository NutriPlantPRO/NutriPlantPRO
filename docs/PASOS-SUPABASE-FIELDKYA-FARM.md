# Pasos en Supabase — FieldKYA Farm

Checklist. Si algo falla, anota el mensaje exacto de Supabase.

Concepto: `docs/FIELDKYA-FARM-CONCEPTO.md`.  
Mismo proyecto que NutriPlant PRO (`auth` + `profiles`).  
**No** toca tablas de PRO nutrición, Applicate, Community ni `fieldkya_*` de Sales.

Farm reutiliza la **sesión y suscripción** de NutriPlant PRO. Sin empresas ni PayPal propio.

## Estado

| Paso | Contenido | Estado |
|------|-----------|--------|
| **1** | Fundamentos (`supabase-fieldkya-farm-paso1-fundamentos.sql`) | **Hecho (2026-12-14)** |
| **2** | Costos desglosados (`supabase-fieldkya-farm-paso2-costos.sql`) | **Hecho (2026-12-14)** |
| **3** | Cosechas e ingresos (`supabase-fieldkya-farm-paso3-cosechas-ventas.sql`) | **Hecho (2026-12-14)** |
| **4** | Inteligencia (gráficas) + reportes CSV/PDF | **Hecho (2026-12-14) — sin SQL nuevo** |

---

## 0. Qué crea el Paso 1

| Tabla | Para qué |
|--------|----------|
| `fieldkya_farm_units` | Unidades de producción del usuario |
| `fieldkya_farm_categories` | Categorías sistema + propias |
| `fieldkya_farm_activities` | Labores / agenda / bitácora |
| `fieldkya_farm_supplies` | Mis insumos (catálogo mínimo) |
| `fieldkya_farm_prefs` | Preferencias (moneda) |

Helpers: `fieldkya_farm_set_updated_at`, `fieldkya_farm_seed_categories_for_user`.

---

## 1. Proyecto correcto

1. Entra a [https://supabase.com](https://supabase.com).  
2. Mismo proyecto que NutriPlant PRO.

---

## 2. Comprobar `is_admin_user()`

En **SQL** → **New query**:

```sql
SELECT public.is_admin_user();
```

- Si falla con *function does not exist* → corre antes `supabase-fix-rls-recursion.sql`.

**Al terminar:** di “listo comprobación Farm”.

---

## 3. Correr el SQL del Paso 1

1. **SQL** → **New query**.  
2. Abre **`supabase-fieldkya-farm-paso1-fundamentos.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Debe terminar en **Success. No rows returned** (normal).

El script es **idempotente**.

**Al terminar:** di “listo Paso 1 FieldKYA Farm”.

---

## 4. Verificar tablas

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name LIKE 'fieldkya_farm_%'
ORDER BY table_name;
```

Deben salir las 5 tablas del §0. RLS Enabled en cada una.

**Al terminar:** di “tablas Farm OK”.

---

## 5. Probar en la app

1. Despliega / abre dashboard NutriPlant (logueado).  
2. En Inicio, botón FieldKYA Farm → `/fieldkya-farm/`.  
3. Sembrar categorías (la app llama `fieldkya_farm_seed_categories_for_user` al entrar).  
4. Crear una unidad, una actividad rápida, un insumo, moneda en Configuración.

---

## 6. Correr el SQL del Paso 2 (costos)

1. **SQL** → **New query**.  
2. Abre **`supabase-fieldkya-farm-paso2-costos.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Success. No rows returned = bien.

Crea: `fieldkya_farm_activity_costs` + `fieldkya_farm_owns_activity` + RLS.

Verificación:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name = 'fieldkya_farm_activity_costs';
```

En la app: **+ Nueva actividad** → **+ Agregar costo** (concepto, monto, moneda, insumo opcional). La suma llena el costo total.

**Al terminar:** di “listo Paso 2 FieldKYA Farm”.

---

## 7. Correr el SQL del Paso 3 (cosechas / ventas)

1. **SQL** → **New query**.  
2. Abre **`supabase-fieldkya-farm-paso3-cosechas-ventas.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Success. No rows returned = bien.

Crea: `fieldkya_farm_harvests`, `fieldkya_farm_sales` + RLS.

Verificación:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('fieldkya_farm_harvests', 'fieldkya_farm_sales')
ORDER BY table_name;
```

En la app: panel **Producción** → nueva cosecha / nueva venta. Resumen: kg, costos, ingresos, cobrado, utilidad estimada.

**Al terminar:** di “listo Paso 3 FieldKYA Farm”.

---

## 8. Paso 4 — Inteligencia (sin SQL nuevo)

No hay script SQL: agrega en la app con los datos de Pasos 1–3.

En **Inteligencia**:
- KPIs (actividades, kg, costos, ingresos, utilidad est.)
- Barras: costos por categoría, estados, ingresos vs costos, cosecha por cultivo
- Tabla resumen (incl. costo/kg y beneficio/costo si hay datos)
- **Exportar CSV (Excel)** y **Imprimir / PDF** (diálogo de impresión del navegador)

Filtros: los mismos de Inicio (unidad + periodo).

**Al terminar de probar:** di “listo Paso 4 FieldKYA Farm”.

---

## Después de Paso 4

Teams (multiusuario) e IA sobre registros: etapas posteriores del concepto; no van en estos pasos SQL aún.

---

## Notas

- Prefijo `fieldkya_farm_`.  
- Dueño = `user_id` / `auth.uid()`.  
- Unidad de producción **opcional** en actividades.  
- Sin mapa.  
- Ruta app: `/fieldkya-farm/`.
