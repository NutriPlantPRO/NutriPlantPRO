-- =============================================================================
-- FieldKYA — Paso 1: fundamentos (mismo proyecto Supabase que NutriPlant PRO)
-- =============================================================================
-- Supabase → SQL → New query → pegar TODO → Run.
-- Requisito: public.is_admin_user() (supabase-fix-rls-recursion.sql).
-- No toca profiles / projects / aplicate_* / community_*.
-- Idempotente. No inserta empresas de demo.
-- =============================================================================
-- Tablas:
--   fieldkya_organizations
--   fieldkya_memberships
--   fieldkya_teams
--   fieldkya_team_members
--   fieldkya_licenses
-- Helpers RLS:
--   fieldkya_is_org_member(uuid)
--   fieldkya_is_org_admin(uuid)
--   fieldkya_my_org_ids()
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
-- Organizaciones (empresas FieldKYA)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_organizations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL DEFAULT '',
  legal_name      text NOT NULL DEFAULT '',
  country         text NOT NULL DEFAULT '',
  tax_id_label    text NOT NULL DEFAULT 'RFC',
  status          text NOT NULL DEFAULT 'active',
  seat_limit      integer NOT NULL DEFAULT 1,
  created_by      uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  CONSTRAINT fieldkya_organizations_status_chk CHECK (
    status IN ('active', 'suspended', 'trial', 'cancelled')
  ),
  CONSTRAINT fieldkya_organizations_seat_limit_chk CHECK (seat_limit >= 1)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_organizations_status
  ON public.fieldkya_organizations (status)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_organizations_updated ON public.fieldkya_organizations;
CREATE TRIGGER tr_fieldkya_organizations_updated
  BEFORE UPDATE ON public.fieldkya_organizations
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Membresías (usuario ↔ empresa + rol)
-- Roles: admin | coordinator | seller
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_memberships (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  user_id           uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role              text NOT NULL DEFAULT 'seller',
  status            text NOT NULL DEFAULT 'active',
  invited_email     text,
  invited_by        uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CONSTRAINT fieldkya_memberships_role_chk CHECK (
    role IN ('admin', 'coordinator', 'seller')
  ),
  CONSTRAINT fieldkya_memberships_status_chk CHECK (
    status IN ('active', 'invited', 'suspended', 'removed')
  ),
  CONSTRAINT fieldkya_memberships_org_user_uq UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_memberships_user
  ON public.fieldkya_memberships (user_id)
  WHERE deleted_at IS NULL AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_fieldkya_memberships_org
  ON public.fieldkya_memberships (organization_id)
  WHERE deleted_at IS NULL AND status = 'active';

DROP TRIGGER IF EXISTS tr_fieldkya_memberships_updated ON public.fieldkya_memberships;
CREATE TRIGGER tr_fieldkya_memberships_updated
  BEFORE UPDATE ON public.fieldkya_memberships
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Equipos comerciales
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_teams (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  name              text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_teams_org
  ON public.fieldkya_teams (organization_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_teams_updated ON public.fieldkya_teams;
CREATE TRIGGER tr_fieldkya_teams_updated
  BEFORE UPDATE ON public.fieldkya_teams
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

CREATE TABLE IF NOT EXISTS public.fieldkya_team_members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           uuid NOT NULL REFERENCES public.fieldkya_teams (id) ON DELETE CASCADE,
  membership_id     uuid NOT NULL REFERENCES public.fieldkya_memberships (id) ON DELETE CASCADE,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fieldkya_team_members_uq UNIQUE (team_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_team_members_membership
  ON public.fieldkya_team_members (membership_id);

-- -----------------------------------------------------------------------------
-- Licencias / cupo (PayPal se cablea después; activación manual ok)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_licenses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  seats             integer NOT NULL DEFAULT 1,
  status            text NOT NULL DEFAULT 'manual',
  setup_fee_usd     numeric(10, 2) NOT NULL DEFAULT 399,
  seat_price_usd    numeric(10, 2) NOT NULL DEFAULT 59,
  starts_at         timestamptz,
  ends_at           timestamptz,
  paypal_subscription_id text,
  note              text,
  created_by        uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fieldkya_licenses_seats_chk CHECK (seats >= 1),
  CONSTRAINT fieldkya_licenses_status_chk CHECK (
    status IN ('manual', 'trial', 'active', 'past_due', 'cancelled', 'suspended')
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_licenses_org
  ON public.fieldkya_licenses (organization_id);

DROP TRIGGER IF EXISTS tr_fieldkya_licenses_updated ON public.fieldkya_licenses;
CREATE TRIGGER tr_fieldkya_licenses_updated
  BEFORE UPDATE ON public.fieldkya_licenses
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Helpers RLS (SECURITY DEFINER — evitan recursión al leer memberships)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fieldkya_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_memberships m
      WHERE m.organization_id = p_org_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
        AND m.deleted_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.fieldkya_is_org_admin(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_memberships m
      WHERE m.organization_id = p_org_id
        AND m.user_id = auth.uid()
        AND m.role = 'admin'
        AND m.status = 'active'
        AND m.deleted_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.fieldkya_my_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.organization_id
  FROM public.fieldkya_memberships m
  WHERE m.user_id = auth.uid()
    AND m.status = 'active'
    AND m.deleted_at IS NULL;
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_licenses ENABLE ROW LEVEL SECURITY;

-- Organizations
DROP POLICY IF EXISTS fieldkya_organizations_select ON public.fieldkya_organizations;
CREATE POLICY fieldkya_organizations_select ON public.fieldkya_organizations
  FOR SELECT USING (
    deleted_at IS NULL
    AND (public.is_admin_user() OR public.fieldkya_is_org_member(id))
  );

DROP POLICY IF EXISTS fieldkya_organizations_insert ON public.fieldkya_organizations;
CREATE POLICY fieldkya_organizations_insert ON public.fieldkya_organizations
  FOR INSERT WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_organizations_update ON public.fieldkya_organizations;
CREATE POLICY fieldkya_organizations_update ON public.fieldkya_organizations
  FOR UPDATE USING (public.fieldkya_is_org_admin(id))
  WITH CHECK (public.fieldkya_is_org_admin(id));

DROP POLICY IF EXISTS fieldkya_organizations_delete ON public.fieldkya_organizations;
CREATE POLICY fieldkya_organizations_delete ON public.fieldkya_organizations
  FOR DELETE USING (public.is_admin_user());

-- Memberships
DROP POLICY IF EXISTS fieldkya_memberships_select ON public.fieldkya_memberships;
CREATE POLICY fieldkya_memberships_select ON public.fieldkya_memberships
  FOR SELECT USING (
    public.is_admin_user()
    OR user_id = auth.uid()
    OR public.fieldkya_is_org_member(organization_id)
  );

DROP POLICY IF EXISTS fieldkya_memberships_insert ON public.fieldkya_memberships;
CREATE POLICY fieldkya_memberships_insert ON public.fieldkya_memberships
  FOR INSERT WITH CHECK (public.fieldkya_is_org_admin(organization_id));

DROP POLICY IF EXISTS fieldkya_memberships_update ON public.fieldkya_memberships;
CREATE POLICY fieldkya_memberships_update ON public.fieldkya_memberships
  FOR UPDATE USING (public.fieldkya_is_org_admin(organization_id))
  WITH CHECK (public.fieldkya_is_org_admin(organization_id));

DROP POLICY IF EXISTS fieldkya_memberships_delete ON public.fieldkya_memberships;
CREATE POLICY fieldkya_memberships_delete ON public.fieldkya_memberships
  FOR DELETE USING (public.fieldkya_is_org_admin(organization_id));

-- Teams
DROP POLICY IF EXISTS fieldkya_teams_select ON public.fieldkya_teams;
CREATE POLICY fieldkya_teams_select ON public.fieldkya_teams
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.fieldkya_is_org_member(organization_id)
  );

DROP POLICY IF EXISTS fieldkya_teams_write ON public.fieldkya_teams;
CREATE POLICY fieldkya_teams_write ON public.fieldkya_teams
  FOR ALL USING (public.fieldkya_is_org_admin(organization_id))
  WITH CHECK (public.fieldkya_is_org_admin(organization_id));

-- Team members
DROP POLICY IF EXISTS fieldkya_team_members_select ON public.fieldkya_team_members;
CREATE POLICY fieldkya_team_members_select ON public.fieldkya_team_members
  FOR SELECT USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_teams t
      WHERE t.id = team_id
        AND public.fieldkya_is_org_member(t.organization_id)
    )
  );

DROP POLICY IF EXISTS fieldkya_team_members_write ON public.fieldkya_team_members;
CREATE POLICY fieldkya_team_members_write ON public.fieldkya_team_members
  FOR ALL USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_teams t
      WHERE t.id = team_id
        AND public.fieldkya_is_org_admin(t.organization_id)
    )
  )
  WITH CHECK (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_teams t
      WHERE t.id = team_id
        AND public.fieldkya_is_org_admin(t.organization_id)
    )
  );

-- Licenses (miembros leen; solo platform admin escribe por ahora / piloto)
DROP POLICY IF EXISTS fieldkya_licenses_select ON public.fieldkya_licenses;
CREATE POLICY fieldkya_licenses_select ON public.fieldkya_licenses
  FOR SELECT USING (public.fieldkya_is_org_member(organization_id));

DROP POLICY IF EXISTS fieldkya_licenses_admin ON public.fieldkya_licenses;
CREATE POLICY fieldkya_licenses_admin ON public.fieldkya_licenses
  FOR ALL USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.fieldkya_organizations,
  public.fieldkya_memberships,
  public.fieldkya_teams,
  public.fieldkya_team_members,
  public.fieldkya_licenses
TO authenticated;

GRANT EXECUTE ON FUNCTION public.fieldkya_is_org_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_is_org_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_my_org_ids() TO authenticated;
