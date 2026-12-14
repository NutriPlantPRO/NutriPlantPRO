-- =============================================================================
-- FieldKYA — Paso 4: resultado de objetivo + oportunidades + actividades sin fecha
-- =============================================================================
-- Requisito: Pasos 1–3 corridos.
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente.
-- =============================================================================
-- Añade:
--   fieldkya_activities.objective_result  (achieved | missed | null)
--   fieldkya_activities.opportunity_id
--   fieldkya_activities.activity_date nullable (NULL = sin agendar)
--   fieldkya_opportunities (+ RLS)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.fieldkya_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- Oportunidades (pipeline comercial)
-- etapas: identified | developing | proposal | negotiation | won | lost | paused
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_opportunities (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  customer_id           uuid NOT NULL REFERENCES public.fieldkya_customers (id) ON DELETE RESTRICT,
  name                  text NOT NULL DEFAULT '',
  stage                 text NOT NULL DEFAULT 'identified',
  estimated_amount      numeric(14, 2),
  currency              text NOT NULL DEFAULT 'USD',
  next_action           text NOT NULL DEFAULT '',
  comments              text NOT NULL DEFAULT '',
  responsible_user_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  assigned_by           uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_by            uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CONSTRAINT fieldkya_opportunities_stage_chk CHECK (
    stage IN (
      'identified',
      'developing',
      'proposal',
      'negotiation',
      'won',
      'lost',
      'paused'
    )
  ),
  CONSTRAINT fieldkya_opportunities_name_chk CHECK (length(trim(name)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_opp_org_stage
  ON public.fieldkya_opportunities (organization_id, stage)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_opp_customer
  ON public.fieldkya_opportunities (customer_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_opp_resp
  ON public.fieldkya_opportunities (responsible_user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_opportunities_updated ON public.fieldkya_opportunities;
CREATE TRIGGER tr_fieldkya_opportunities_updated
  BEFORE UPDATE ON public.fieldkya_opportunities
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Actividades: objetivo + vínculo a oportunidad + fecha opcional
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_activities
  ADD COLUMN IF NOT EXISTS objective_result text;

ALTER TABLE public.fieldkya_activities
  ADD COLUMN IF NOT EXISTS opportunity_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fieldkya_activities_objective_chk'
  ) THEN
    ALTER TABLE public.fieldkya_activities
      ADD CONSTRAINT fieldkya_activities_objective_chk CHECK (
        objective_result IS NULL
        OR objective_result IN ('achieved', 'missed')
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fieldkya_activities_opportunity_fk'
  ) THEN
    ALTER TABLE public.fieldkya_activities
      ADD CONSTRAINT fieldkya_activities_opportunity_fk
      FOREIGN KEY (opportunity_id)
      REFERENCES public.fieldkya_opportunities (id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- Fecha NULL = sin agendar (cola de próximas acciones)
ALTER TABLE public.fieldkya_activities
  ALTER COLUMN activity_date DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_unscheduled
  ON public.fieldkya_activities (organization_id, traffic_status)
  WHERE deleted_at IS NULL AND activity_date IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_opportunity
  ON public.fieldkya_activities (opportunity_id)
  WHERE deleted_at IS NULL AND opportunity_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- Acceso oportunidad (espejo de actividades)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fieldkya_can_access_opportunity(p_opp_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_opportunities o
      JOIN public.fieldkya_memberships m
        ON m.organization_id = o.organization_id
       AND m.user_id = auth.uid()
       AND m.status = 'active'
       AND m.deleted_at IS NULL
      WHERE o.id = p_opp_id
        AND o.deleted_at IS NULL
        AND (
          m.role IN ('admin', 'coordinator')
          OR o.responsible_user_id = auth.uid()
          OR o.assigned_by = auth.uid()
          OR o.created_by = auth.uid()
        )
    );
$$;

-- -----------------------------------------------------------------------------
-- RLS oportunidades
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_opportunities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_opp_select ON public.fieldkya_opportunities;
CREATE POLICY fieldkya_opp_select ON public.fieldkya_opportunities
  FOR SELECT USING (
    deleted_at IS NULL
    AND (
      public.is_admin_user()
      OR (
        public.fieldkya_is_org_member(organization_id)
        AND (
          public.fieldkya_is_org_admin(organization_id)
          OR EXISTS (
            SELECT 1 FROM public.fieldkya_memberships m
            WHERE m.organization_id = fieldkya_opportunities.organization_id
              AND m.user_id = auth.uid()
              AND m.role = 'coordinator'
              AND m.status = 'active'
              AND m.deleted_at IS NULL
          )
          OR responsible_user_id = auth.uid()
          OR assigned_by = auth.uid()
          OR created_by = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS fieldkya_opp_insert ON public.fieldkya_opportunities;
CREATE POLICY fieldkya_opp_insert ON public.fieldkya_opportunities
  FOR INSERT WITH CHECK (
    public.fieldkya_is_org_member(organization_id)
    AND (
      responsible_user_id = auth.uid()
      OR public.fieldkya_is_org_admin(organization_id)
      OR EXISTS (
        SELECT 1 FROM public.fieldkya_memberships m
        WHERE m.organization_id = fieldkya_opportunities.organization_id
          AND m.user_id = auth.uid()
          AND m.role = 'coordinator'
          AND m.status = 'active'
          AND m.deleted_at IS NULL
      )
    )
  );

DROP POLICY IF EXISTS fieldkya_opp_update ON public.fieldkya_opportunities;
CREATE POLICY fieldkya_opp_update ON public.fieldkya_opportunities
  FOR UPDATE USING (public.fieldkya_can_access_opportunity(id))
  WITH CHECK (public.fieldkya_can_access_opportunity(id));

DROP POLICY IF EXISTS fieldkya_opp_delete ON public.fieldkya_opportunities;
CREATE POLICY fieldkya_opp_delete ON public.fieldkya_opportunities
  FOR DELETE USING (
    public.is_admin_user() OR public.fieldkya_is_org_admin(organization_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_opportunities TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_can_access_opportunity(uuid) TO authenticated;
