-- =============================================================================
-- FieldKYA Farm — Paso 1: fundamentos (mismo proyecto Supabase que NutriPlant PRO)
-- =============================================================================
-- Supabase → SQL → New query → pegar TODO → Run.
-- Requisito: public.is_admin_user() (supabase-fix-rls-recursion.sql).
-- No toca profiles / projects / fieldkya_* (Sales) / aplicate_* / community_*.
-- Idempotente. Dueño = auth.uid() (suscriptor NutriPlant PRO).
-- =============================================================================
-- Tablas:
--   fieldkya_farm_units
--   fieldkya_farm_categories
--   fieldkya_farm_activities
--   fieldkya_farm_supplies
--   fieldkya_farm_prefs
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.fieldkya_farm_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- Unidades de producción (propias de Farm; no son proyectos de nutrición)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_units (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title           text NOT NULL DEFAULT '',
  crop            text NOT NULL DEFAULT '',
  variety         text NOT NULL DEFAULT '',
  area_ha         numeric(14, 4),
  base_currency   text NOT NULL DEFAULT 'MXN',
  notes           text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_units_user
  ON public.fieldkya_farm_units (user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_units_updated ON public.fieldkya_farm_units;
CREATE TRIGGER tr_fieldkya_farm_units_updated
  BEFORE UPDATE ON public.fieldkya_farm_units
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Categorías (sistema: user_id NULL; propias: user_id = dueño)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_categories (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  code            text NOT NULL DEFAULT '',
  name            text NOT NULL DEFAULT '',
  color_hex       text NOT NULL DEFAULT '#64748b',
  sort_order      integer NOT NULL DEFAULT 0,
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_fieldkya_farm_cat_system_code
  ON public.fieldkya_farm_categories (code)
  WHERE user_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fieldkya_farm_cat_user_code
  ON public.fieldkya_farm_categories (user_id, code)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_cat_sort
  ON public.fieldkya_farm_categories (sort_order);

DROP TRIGGER IF EXISTS tr_fieldkya_farm_cat_updated ON public.fieldkya_farm_categories;
CREATE TRIGGER tr_fieldkya_farm_cat_updated
  BEFORE UPDATE ON public.fieldkya_farm_categories
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- Semilla sistema (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'irrigation') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'irrigation', 'Riego', '#6366F1', 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'fertilization') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'fertilization', 'Fertilización', '#F59E0B', 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'phytosanitary') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'phytosanitary', 'Fitosanidad', '#EF4444', 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'cultural') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'cultural', 'Manejo cultural', '#14B8A6', 40);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'monitoring') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'monitoring', 'Monitoreo', '#0EA5E9', 50);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'harvest') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'harvest', 'Cosecha', '#22C55E', 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'labor') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'labor', 'Mano de obra', '#0EA5E9', 70);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fieldkya_farm_categories WHERE user_id IS NULL AND code = 'other') THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'other', 'Otros', '#64748B', 100);
  END IF;
END $$;

-- Función por si más adelante se personalizan por usuario (hoy sistema global basta)
CREATE OR REPLACE FUNCTION public.fieldkya_farm_seed_categories_for_user(p_user_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid;
  n integer := 0;
BEGIN
  uid := COALESCE(p_user_id, auth.uid());
  IF uid IS NULL THEN
    RAISE EXCEPTION 'user required';
  END IF;
  IF uid <> auth.uid() AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  -- Sistema ya sembrado; no duplica. Retorna cuántas categorías ve el usuario.
  SELECT count(*)::integer INTO n
  FROM public.fieldkya_farm_categories
  WHERE active = true
    AND (user_id IS NULL OR user_id = uid);
  RETURN n;
END;
$$;

-- -----------------------------------------------------------------------------
-- Actividades
-- status: draft | scheduled | in_progress | completed | suspended | cancelled
-- priority: low | normal | high | urgent
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_activities (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  unit_id               uuid REFERENCES public.fieldkya_farm_units (id) ON DELETE SET NULL,
  category_id           uuid REFERENCES public.fieldkya_farm_categories (id) ON DELETE SET NULL,
  title                 text NOT NULL DEFAULT '',
  description           text NOT NULL DEFAULT '',
  activity_date         date NOT NULL DEFAULT (CURRENT_DATE),
  activity_time         time without time zone,
  status                text NOT NULL DEFAULT 'scheduled',
  priority              text NOT NULL DEFAULT 'normal',
  cost_total            numeric(14, 2),
  cost_currency         text NOT NULL DEFAULT 'MXN',
  follow_up_date        date,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CONSTRAINT fieldkya_farm_activities_status_chk CHECK (
    status IN ('draft', 'scheduled', 'in_progress', 'completed', 'suspended', 'cancelled')
  ),
  CONSTRAINT fieldkya_farm_activities_priority_chk CHECK (
    priority IN ('low', 'normal', 'high', 'urgent')
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_user_date
  ON public.fieldkya_farm_activities (user_id, activity_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_status
  ON public.fieldkya_farm_activities (user_id, status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_unit
  ON public.fieldkya_farm_activities (unit_id, activity_date DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_act_updated ON public.fieldkya_farm_activities;
CREATE TRIGGER tr_fieldkya_farm_act_updated
  BEFORE UPDATE ON public.fieldkya_farm_activities
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Mis insumos (catálogo mínimo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_supplies (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name                text NOT NULL DEFAULT '',
  brand               text NOT NULL DEFAULT '',
  category            text NOT NULL DEFAULT '',
  presentation        text NOT NULL DEFAULT '',
  price               numeric(14, 4),
  price_currency      text NOT NULL DEFAULT 'MXN',
  quote_unit          text NOT NULL DEFAULT '',
  notes               text NOT NULL DEFAULT '',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_supplies_user
  ON public.fieldkya_farm_supplies (user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_supplies_updated ON public.fieldkya_farm_supplies;
CREATE TRIGGER tr_fieldkya_farm_supplies_updated
  BEFORE UPDATE ON public.fieldkya_farm_supplies
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Preferencias
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_prefs (
  user_id             uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  preferred_currency  text NOT NULL DEFAULT 'MXN',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tr_fieldkya_farm_prefs_updated ON public.fieldkya_farm_prefs;
CREATE TRIGGER tr_fieldkya_farm_prefs_updated
  BEFORE UPDATE ON public.fieldkya_farm_prefs
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_farm_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_supplies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_prefs ENABLE ROW LEVEL SECURITY;

-- units
DROP POLICY IF EXISTS fieldkya_farm_units_select ON public.fieldkya_farm_units;
CREATE POLICY fieldkya_farm_units_select ON public.fieldkya_farm_units
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_units_insert ON public.fieldkya_farm_units;
CREATE POLICY fieldkya_farm_units_insert ON public.fieldkya_farm_units
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_units_update ON public.fieldkya_farm_units;
CREATE POLICY fieldkya_farm_units_update ON public.fieldkya_farm_units
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_units_delete ON public.fieldkya_farm_units;
CREATE POLICY fieldkya_farm_units_delete ON public.fieldkya_farm_units
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

-- categories: sistema (user_id null) legible para todos autenticados; propias solo dueño
DROP POLICY IF EXISTS fieldkya_farm_cat_select ON public.fieldkya_farm_categories;
CREATE POLICY fieldkya_farm_cat_select ON public.fieldkya_farm_categories
  FOR SELECT USING (
    active = true
    AND (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS fieldkya_farm_cat_insert ON public.fieldkya_farm_categories;
CREATE POLICY fieldkya_farm_cat_insert ON public.fieldkya_farm_categories
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_cat_update ON public.fieldkya_farm_categories;
CREATE POLICY fieldkya_farm_cat_update ON public.fieldkya_farm_categories
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_cat_delete ON public.fieldkya_farm_categories;
CREATE POLICY fieldkya_farm_cat_delete ON public.fieldkya_farm_categories
  FOR DELETE USING (
    (user_id = auth.uid() AND user_id IS NOT NULL) OR public.is_admin_user()
  );

-- activities
DROP POLICY IF EXISTS fieldkya_farm_act_select ON public.fieldkya_farm_activities;
CREATE POLICY fieldkya_farm_act_select ON public.fieldkya_farm_activities
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_act_insert ON public.fieldkya_farm_activities;
CREATE POLICY fieldkya_farm_act_insert ON public.fieldkya_farm_activities
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_act_update ON public.fieldkya_farm_activities;
CREATE POLICY fieldkya_farm_act_update ON public.fieldkya_farm_activities
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_act_delete ON public.fieldkya_farm_activities;
CREATE POLICY fieldkya_farm_act_delete ON public.fieldkya_farm_activities
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

-- supplies
DROP POLICY IF EXISTS fieldkya_farm_sup_select ON public.fieldkya_farm_supplies;
CREATE POLICY fieldkya_farm_sup_select ON public.fieldkya_farm_supplies
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_sup_insert ON public.fieldkya_farm_supplies;
CREATE POLICY fieldkya_farm_sup_insert ON public.fieldkya_farm_supplies
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_sup_update ON public.fieldkya_farm_supplies;
CREATE POLICY fieldkya_farm_sup_update ON public.fieldkya_farm_supplies
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_sup_delete ON public.fieldkya_farm_supplies;
CREATE POLICY fieldkya_farm_sup_delete ON public.fieldkya_farm_supplies
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

-- prefs
DROP POLICY IF EXISTS fieldkya_farm_prefs_select ON public.fieldkya_farm_prefs;
CREATE POLICY fieldkya_farm_prefs_select ON public.fieldkya_farm_prefs
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_prefs_upsert ON public.fieldkya_farm_prefs;
CREATE POLICY fieldkya_farm_prefs_upsert ON public.fieldkya_farm_prefs
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.fieldkya_farm_units,
  public.fieldkya_farm_categories,
  public.fieldkya_farm_activities,
  public.fieldkya_farm_supplies,
  public.fieldkya_farm_prefs
TO authenticated;

GRANT EXECUTE ON FUNCTION public.fieldkya_farm_seed_categories_for_user(uuid) TO authenticated;
