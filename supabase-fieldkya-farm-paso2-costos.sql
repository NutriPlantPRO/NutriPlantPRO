-- =============================================================================
-- FieldKYA Farm — Paso 2: costos desglosados por actividad
-- =============================================================================
-- Requisito: Paso 1 corrido (fieldkya_farm_activities, fieldkya_farm_supplies).
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente.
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
-- Líneas de costo de una actividad
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_activity_costs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id     uuid NOT NULL REFERENCES public.fieldkya_farm_activities (id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  concept         text NOT NULL DEFAULT '',
  amount          numeric(14, 2) NOT NULL DEFAULT 0,
  currency        text NOT NULL DEFAULT 'MXN',
  supply_id       uuid REFERENCES public.fieldkya_farm_supplies (id) ON DELETE SET NULL,
  sort_order      integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  CONSTRAINT fieldkya_farm_activity_costs_amount_chk CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_costs_act
  ON public.fieldkya_farm_activity_costs (activity_id, sort_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_costs_user
  ON public.fieldkya_farm_activity_costs (user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_act_costs_updated ON public.fieldkya_farm_activity_costs;
CREATE TRIGGER tr_fieldkya_farm_act_costs_updated
  BEFORE UPDATE ON public.fieldkya_farm_activity_costs
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- Dueño de la actividad (para RLS)
CREATE OR REPLACE FUNCTION public.fieldkya_farm_owns_activity(p_activity_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_farm_activities a
      WHERE a.id = p_activity_id
        AND a.deleted_at IS NULL
        AND a.user_id = auth.uid()
    );
$$;

ALTER TABLE public.fieldkya_farm_activity_costs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_farm_act_costs_select ON public.fieldkya_farm_activity_costs;
CREATE POLICY fieldkya_farm_act_costs_select ON public.fieldkya_farm_activity_costs
  FOR SELECT USING (
    deleted_at IS NULL
    AND (user_id = auth.uid() OR public.is_admin_user() OR public.fieldkya_farm_owns_activity(activity_id))
  );

DROP POLICY IF EXISTS fieldkya_farm_act_costs_insert ON public.fieldkya_farm_activity_costs;
CREATE POLICY fieldkya_farm_act_costs_insert ON public.fieldkya_farm_activity_costs
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND public.fieldkya_farm_owns_activity(activity_id)
  );

DROP POLICY IF EXISTS fieldkya_farm_act_costs_update ON public.fieldkya_farm_activity_costs;
CREATE POLICY fieldkya_farm_act_costs_update ON public.fieldkya_farm_activity_costs
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_act_costs_delete ON public.fieldkya_farm_activity_costs;
CREATE POLICY fieldkya_farm_act_costs_delete ON public.fieldkya_farm_activity_costs
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_activity_costs TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_farm_owns_activity(uuid) TO authenticated;
