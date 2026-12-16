-- =============================================================================
-- FieldKYA Farm — Paso 5: unidad de producción + actividad (mes/semana/cierre)
-- =============================================================================
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente. No toca Sales / NutriPlant / pasos 1–4 salvo ALTER de Farm.
-- =============================================================================
-- Añade:
--   fieldkya_farm_units.manager_name
--   fieldkya_farm_activities.plan_month, plan_week, nature_tag,
--     outcome_positive, outcome_notes
--   fieldkya_farm_activity_titles (catálogo de títulos por usuario)
-- =============================================================================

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
