-- =============================================================================
-- FieldKYA Farm — Pasos 5 + 6 + 7 + 8 en UN solo pegado
-- =============================================================================
-- Supabase → SQL → New query → pegar TODO este archivo → Run.
-- Idempotente. Puedes correrlo aunque ya hayas corrido alguno.
-- =============================================================================

-- ----- Paso 5: UDP + plan/cierre + títulos -----
ALTER TABLE public.fieldkya_farm_units
  ADD COLUMN IF NOT EXISTS manager_name text NOT NULL DEFAULT '';

ALTER TABLE public.fieldkya_farm_activities
  ADD COLUMN IF NOT EXISTS plan_month text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS plan_week integer,
  ADD COLUMN IF NOT EXISTS nature_tag text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS outcome_positive boolean,
  ADD COLUMN IF NOT EXISTS outcome_notes text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fieldkya_farm_activities_plan_week_chk'
  ) THEN
    ALTER TABLE public.fieldkya_farm_activities
      ADD CONSTRAINT fieldkya_farm_activities_plan_week_chk
      CHECK (plan_week IS NULL OR (plan_week >= 1 AND plan_week <= 5));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.fieldkya_farm_activity_titles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  category_id     uuid REFERENCES public.fieldkya_farm_categories (id) ON DELETE SET NULL,
  title           text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_titles_user
  ON public.fieldkya_farm_activity_titles (user_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fieldkya_farm_act_titles_uniq
  ON public.fieldkya_farm_activity_titles (user_id, lower(title), COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_act_titles_updated ON public.fieldkya_farm_activity_titles;
CREATE TRIGGER tr_fieldkya_farm_act_titles_updated
  BEFORE UPDATE ON public.fieldkya_farm_activity_titles
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

ALTER TABLE public.fieldkya_farm_activity_titles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_farm_act_titles_select ON public.fieldkya_farm_activity_titles;
CREATE POLICY fieldkya_farm_act_titles_select ON public.fieldkya_farm_activity_titles
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_act_titles_insert ON public.fieldkya_farm_activity_titles;
CREATE POLICY fieldkya_farm_act_titles_insert ON public.fieldkya_farm_activity_titles
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_act_titles_update ON public.fieldkya_farm_activity_titles;
CREATE POLICY fieldkya_farm_act_titles_update ON public.fieldkya_farm_activity_titles
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_act_titles_delete ON public.fieldkya_farm_activity_titles;
CREATE POLICY fieldkya_farm_act_titles_delete ON public.fieldkya_farm_activity_titles
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_activity_titles TO authenticated;

-- ----- Paso 6: categoría Mano de obra -----
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.fieldkya_farm_categories
    WHERE user_id IS NULL AND code = 'labor'
  ) THEN
    INSERT INTO public.fieldkya_farm_categories (user_id, code, name, color_hex, sort_order)
    VALUES (NULL, 'labor', 'Mano de obra', '#0EA5E9', 70);
  END IF;
END $$;

-- ----- Paso 7: campos Monitoreo -----
ALTER TABLE public.fieldkya_farm_activities
  ADD COLUMN IF NOT EXISTS monitor_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_pest text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_population text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_threshold text NOT NULL DEFAULT '';

-- ----- Paso 8: monedas favoritas -----
ALTER TABLE public.fieldkya_farm_prefs
  ADD COLUMN IF NOT EXISTS favorite_currencies text NOT NULL DEFAULT '';

-- ----- Verificación (mira Results) -----
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'fieldkya_farm_activities'
  AND column_name IN (
    'plan_month', 'plan_week', 'nature_tag',
    'outcome_positive', 'outcome_notes',
    'monitor_by', 'monitor_pest', 'monitor_population', 'monitor_threshold'
  )
ORDER BY column_name;

SELECT EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name = 'fieldkya_farm_activity_titles'
) AS tiene_titulos;

SELECT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'fieldkya_farm_units'
    AND column_name = 'manager_name'
) AS tiene_manager;

SELECT code, name FROM public.fieldkya_farm_categories
WHERE user_id IS NULL AND code = 'labor';

SELECT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'fieldkya_farm_prefs'
    AND column_name = 'favorite_currencies'
) AS tiene_fav_monedas;
