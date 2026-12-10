# Pasos en Supabase — Community PRO (Fase 1)

Checklist. Si algo falla, anota el mensaje exacto de Supabase.

Spec: `docs/COMUNIDAD-PRO-PLAN.md`.

---

## 1. Proyecto correcto

1. Entra a [https://supabase.com](https://supabase.com).  
2. Mismo proyecto que NutriPlant PRO (`auth` + `profiles`).

---

## 2. Comprobar `is_admin_user()`

```sql
SELECT public.is_admin_user();
```

- Si falla con *function does not exist* → corre antes `supabase-fix-rls-recursion.sql` (o bloque B de `supabase-EJECUTAR-SQL-EDITOR-UN-SOLO-RUN.sql`).

---

## 3. Crear Community PRO

1. **SQL** → **New query**.  
2. Abre en el repo **`supabase-community-pro.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Debe terminar en **Success**.

El script es idempotente (se puede volver a correr).

### 3b. Lectura pública + escritura con cuenta (2026-12-10)

Para el FAB en login (ver sin cuenta; participar con cuenta, sin exigir PayPal):

1. **SQL** → **New query**.  
2. Abre **`supabase-community-pro-public-read.sql`**.  
3. Copia **todo**, pega, **Run**.  
4. Success.

---

## 4. Verificar tablas

En **Table Editor** deben existir:

| Tabla | Rol |
|-------|-----|
| `community_categories` | Categorías (9 seed) |
| `community_posts` | Publicaciones |
| `community_comments` | Comentarios |
| `community_reactions` | Reacciones (`like`, `sprout`, `idea`, `clap`, `think`) |
| `community_notifications` | Avisos internos (puntito verde en Fase 3) |
| `community_reports` | Reportes |

RLS **Enabled** en cada una.

Comprobar categorías:

```sql
SELECT slug, sort_order FROM public.community_categories ORDER BY sort_order;
```

Deben salir 9 filas (`aportes-tecnicos` … `otros`).

Comprobar helper de acceso (con sesión de un suscriptor en el cliente; en SQL Editor sin JWT suele ser `false`):

```sql
SELECT
  public.community_is_active_subscriber() AS subscriber,
  public.community_can_access() AS can_access,
  public.is_admin_user() AS admin;
```

---

## 5. Qué hace el SQL (resumen)

- Acceso al muro: suscripción activa (o cancelada en periodo de gracia con `next_payment_date`) **o** admin.
- Autor edita/borra lo suyo; **admin** edita/borra cualquiera.
- Soft-delete vía `deleted_at` en posts/comentarios (el SELECT normal oculta borrados; admin sí los ve).
- Nombre visible se guarda en el post/comentario (`author_display_name`) para no exponer emails de `profiles`.
- Notificaciones automáticas al comentar / responder / reaccionar.

---

## 6. Siguiente

Fase 2: UI (FAB vertical + overlay Community PRO) en el dashboard.  
**No** hace falta MCP todavía.
