# Pasos en Supabase — FieldKYA

Checklist. Si algo falla, anota el mensaje exacto de Supabase.

Concepto: `docs/FIELDKYA-CONCEPTO.md`.  
Mismo proyecto que NutriPlant PRO (`auth` + `profiles`).  
**No** toca tablas de PRO, Applicate ni Community.

## Estado

| Paso | Contenido | Estado |
|------|-----------|--------|
| **1** | Fundamentos (`supabase-fieldkya-paso1-fundamentos.sql`) | **Hecho (2026-12-14)** |
| **2** | Clientes, contactos, unidades (`supabase-fieldkya-paso2-clientes.sql`) | **Hecho (2026-12-14)** |
| **3** | Categorías, actividades, semáforo, agenda (`supabase-fieldkya-paso3-actividades.sql`) | **Hecho (2026-12-14)** |

---

## 0. Qué vamos a crear (Paso 1)

| Tabla | Para qué |
|--------|----------|
| `fieldkya_organizations` | Empresas |
| `fieldkya_memberships` | Usuarios en cada empresa + rol (`admin` / `coordinator` / `seller`) |
| `fieldkya_teams` | Equipos comerciales |
| `fieldkya_team_members` | Quién va en cada equipo |
| `fieldkya_licenses` | Cupo de asientos (PayPal después; ahora activación manual) |

Clientes, actividades, semáforo, etc. → **Paso 2** (otro SQL, cuando digamos).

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
- Si eres admin y estás logueado en el SQL con el rol adecuado, puede devolver `true`/`false`; lo importante es que **exista** la función.

**Al terminar:** di “listo Paso 2 FieldKYA” (o “existe is_admin_user”).

---

## 3. Correr el SQL del Paso 1

1. **SQL** → **New query**.  
2. Abre en el repo **`supabase-fieldkya-paso1-fundamentos.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Debe terminar en **Success. No rows returned** (normal: solo crea tablas/políticas).

El script es **idempotente** (se puede volver a correr).

**Al terminar:** di “listo Paso 3 FieldKYA”.

---

## 4. Verificar tablas

**Table Editor** (o SQL):

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name LIKE 'fieldkya_%'
ORDER BY table_name;
```

Deben salir las 5 tablas del §0.

RLS Enabled en cada una.

**Al terminar:** di “listo Paso 4 FieldKYA”.

---

## 5. Correr el SQL del Paso 2 (clientes)

1. **SQL** → **New query**.  
2. Abre **`supabase-fieldkya-paso2-clientes.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Success. No rows returned = bien.

Crea: `fieldkya_customers`, `fieldkya_contacts`, `fieldkya_production_units` + RLS.

Verificación:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'fieldkya_customers',
    'fieldkya_contacts',
    'fieldkya_production_units'
  )
ORDER BY table_name;
```

**Al terminar:** di “listo Paso 2 FieldKYA”.

---

## 6. Correr el SQL del Paso 3 (actividades)

1. **SQL** → **New query**.  
2. Abre **`supabase-fieldkya-paso3-actividades.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Success. No rows returned = bien.

Crea: `fieldkya_activity_categories`, `fieldkya_activity_subcategories`, `fieldkya_activities` + función `fieldkya_seed_default_categories` + RLS.

Verificación:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name LIKE 'fieldkya_activ%'
ORDER BY table_name;
```

**Al terminar:** di “listo Paso 3 FieldKYA”.

---

## 7. Probar en la app

1. Despliega / abre `https://nutriplantpro.com/fieldkya` (o local).  
2. Entra con **admin**.  
3. **Empresas** → crea una (licencia manual + tú admin; si Paso 3 ya corrió, siembra categorías).  
4. **Clientes** → alta prospecto/cliente.  
5. **Actividades** → categoría, semáforo, fecha/hora; si es Venta, estimado y estado del negocio.  
6. **Equipo** → agregar correo que ya exista en `profiles`.

---

## Notas

- Crear empresas: por ahora solo **platform admin**. Registro público + PayPal al final.  
- Montos licencia: setup **399**, asiento **59**.  
- Prefijo `fieldkya_`.  
- Menú: Inicio · Empresas · Equipo · Clientes · Actividades.
