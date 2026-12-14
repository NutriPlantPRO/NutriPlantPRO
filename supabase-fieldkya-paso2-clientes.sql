-- =============================================================================
-- FieldKYA — Paso 2: clientes, contactos, unidades de producción
-- =============================================================================
-- Requisito: Paso 1 corrido (fieldkya_organizations, memberships, helpers RLS).
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente. No toca PRO / Applicate / Community.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Reusar trigger de updated_at del Paso 1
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
-- Clientes / prospectos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_customers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  owner_user_id       uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  commercial_class    text NOT NULL DEFAULT 'prospect',
  business_type       text NOT NULL DEFAULT 'other',
  commercial_status   text NOT NULL DEFAULT 'prospect',
  name                text NOT NULL DEFAULT '',
  tax_id              text NOT NULL DEFAULT '',
  phone               text NOT NULL DEFAULT '',
  whatsapp            text NOT NULL DEFAULT '',
  email               text NOT NULL DEFAULT '',
  country             text NOT NULL DEFAULT '',
  state               text NOT NULL DEFAULT '',
  municipality        text NOT NULL DEFAULT '',
  locality            text NOT NULL DEFAULT '',
  address             text NOT NULL DEFAULT '',
  lat                 double precision,
  lng                 double precision,
  key_person_name     text NOT NULL DEFAULT '',
  key_person_role     text NOT NULL DEFAULT '',
  seller_notes        text NOT NULL DEFAULT '',
  segmentation        text NOT NULL DEFAULT '',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CONSTRAINT fieldkya_customers_class_chk CHECK (
    commercial_class IN ('prospect', 'client')
  ),
  CONSTRAINT fieldkya_customers_status_chk CHECK (
    commercial_status IN ('prospect', 'developing', 'active', 'inactive')
  ),
  CONSTRAINT fieldkya_customers_business_chk CHECK (
    business_type IN (
      'producer', 'agri_company', 'distributor', 'trader',
      'nursery', 'consultant', 'producer_assoc', 'other'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_customers_org
  ON public.fieldkya_customers (organization_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_customers_owner
  ON public.fieldkya_customers (owner_user_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_customers_class
  ON public.fieldkya_customers (organization_id, commercial_class)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_customers_name
  ON public.fieldkya_customers (organization_id, lower(name));

DROP TRIGGER IF EXISTS tr_fieldkya_customers_updated ON public.fieldkya_customers;
CREATE TRIGGER tr_fieldkya_customers_updated
  BEFORE UPDATE ON public.fieldkya_customers
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Contactos (opcionales; tipo elegible al agregar)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_contacts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id       uuid NOT NULL REFERENCES public.fieldkya_customers (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  contact_type      text NOT NULL DEFAULT 'other',
  full_name         text NOT NULL DEFAULT '',
  title             text NOT NULL DEFAULT '',
  phone             text NOT NULL DEFAULT '',
  whatsapp          text NOT NULL DEFAULT '',
  email             text NOT NULL DEFAULT '',
  notes             text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CONSTRAINT fieldkya_contacts_type_chk CHECK (
    contact_type IN (
      'decision_maker', 'purchasing', 'payments', 'logistics',
      'agronomist', 'production', 'other'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_contacts_customer
  ON public.fieldkya_contacts (customer_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_contacts_org
  ON public.fieldkya_contacts (organization_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_contacts_updated ON public.fieldkya_contacts;
CREATE TRIGGER tr_fieldkya_contacts_updated
  BEFORE UPDATE ON public.fieldkya_contacts
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Unidades de producción / ranchos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_production_units (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id       uuid NOT NULL REFERENCES public.fieldkya_customers (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  name              text NOT NULL DEFAULT '',
  crop              text NOT NULL DEFAULT '',
  variety           text NOT NULL DEFAULT '',
  area_ha           numeric(12, 4),
  production_system text NOT NULL DEFAULT '',
  irrigation_system text NOT NULL DEFAULT '',
  address           text NOT NULL DEFAULT '',
  lat               double precision,
  lng               double precision,
  notes             text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_units_customer
  ON public.fieldkya_production_units (customer_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_units_org
  ON public.fieldkya_production_units (organization_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_units_updated ON public.fieldkya_production_units;
CREATE TRIGGER tr_fieldkya_units_updated
  BEFORE UPDATE ON public.fieldkya_production_units
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Helper: ¿puede ver/editar este cliente?
-- Admin/coordinator de la org: sí. Seller: solo si es owner.
-- Platform admin: sí.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fieldkya_can_access_customer(p_customer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_customers c
      JOIN public.fieldkya_memberships m
        ON m.organization_id = c.organization_id
       AND m.user_id = auth.uid()
       AND m.status = 'active'
       AND m.deleted_at IS NULL
      WHERE c.id = p_customer_id
        AND c.deleted_at IS NULL
        AND (
          m.role IN ('admin', 'coordinator')
          OR c.owner_user_id = auth.uid()
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.fieldkya_can_write_customer(p_org_id uuid, p_owner_user_id uuid)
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
        AND (
          m.role IN ('admin', 'coordinator')
          OR (m.role = 'seller' AND p_owner_user_id = auth.uid())
        )
    );
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_production_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_customers_select ON public.fieldkya_customers;
CREATE POLICY fieldkya_customers_select ON public.fieldkya_customers
  FOR SELECT USING (
    deleted_at IS NULL
    AND (
      public.is_admin_user()
      OR (
        public.fieldkya_is_org_member(organization_id)
        AND (
          owner_user_id = auth.uid()
          OR public.fieldkya_is_org_admin(organization_id)
          OR EXISTS (
            SELECT 1 FROM public.fieldkya_memberships m
            WHERE m.organization_id = fieldkya_customers.organization_id
              AND m.user_id = auth.uid()
              AND m.role = 'coordinator'
              AND m.status = 'active'
              AND m.deleted_at IS NULL
          )
        )
      )
    )
  );

DROP POLICY IF EXISTS fieldkya_customers_insert ON public.fieldkya_customers;
CREATE POLICY fieldkya_customers_insert ON public.fieldkya_customers
  FOR INSERT WITH CHECK (
    public.fieldkya_can_write_customer(organization_id, owner_user_id)
  );

DROP POLICY IF EXISTS fieldkya_customers_update ON public.fieldkya_customers;
CREATE POLICY fieldkya_customers_update ON public.fieldkya_customers
  FOR UPDATE USING (public.fieldkya_can_access_customer(id))
  WITH CHECK (public.fieldkya_can_write_customer(organization_id, owner_user_id));

DROP POLICY IF EXISTS fieldkya_customers_delete ON public.fieldkya_customers;
CREATE POLICY fieldkya_customers_delete ON public.fieldkya_customers
  FOR DELETE USING (
    public.is_admin_user() OR public.fieldkya_is_org_admin(organization_id)
  );

-- Contacts: misma org + acceso al cliente
DROP POLICY IF EXISTS fieldkya_contacts_select ON public.fieldkya_contacts;
CREATE POLICY fieldkya_contacts_select ON public.fieldkya_contacts
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.fieldkya_can_access_customer(customer_id)
  );

DROP POLICY IF EXISTS fieldkya_contacts_write ON public.fieldkya_contacts;
CREATE POLICY fieldkya_contacts_write ON public.fieldkya_contacts
  FOR ALL USING (public.fieldkya_can_access_customer(customer_id))
  WITH CHECK (public.fieldkya_can_access_customer(customer_id));

-- Production units
DROP POLICY IF EXISTS fieldkya_units_select ON public.fieldkya_production_units;
CREATE POLICY fieldkya_units_select ON public.fieldkya_production_units
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.fieldkya_can_access_customer(customer_id)
  );

DROP POLICY IF EXISTS fieldkya_units_write ON public.fieldkya_production_units;
CREATE POLICY fieldkya_units_write ON public.fieldkya_production_units
  FOR ALL USING (public.fieldkya_can_access_customer(customer_id))
  WITH CHECK (public.fieldkya_can_access_customer(customer_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.fieldkya_customers,
  public.fieldkya_contacts,
  public.fieldkya_production_units
TO authenticated;

GRANT EXECUTE ON FUNCTION public.fieldkya_can_access_customer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_can_write_customer(uuid, uuid) TO authenticated;
