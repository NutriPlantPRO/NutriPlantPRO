-- =============================================================================
-- FieldKYA Farm — Paso 3: cosechas e ingresos (ventas)
-- =============================================================================
-- Requisito: Paso 1 (units, activities). Paso 2 opcional.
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
-- Cosechas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_harvests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  unit_id         uuid REFERENCES public.fieldkya_farm_units (id) ON DELETE SET NULL,
  harvest_date    date NOT NULL DEFAULT (CURRENT_DATE),
  crop            text NOT NULL DEFAULT '',
  variety         text NOT NULL DEFAULT '',
  cut_number      integer,
  area_ha         numeric(14, 4),
  kg              numeric(14, 4),
  boxes           numeric(14, 4),
  quality         text NOT NULL DEFAULT '',
  discard_kg      numeric(14, 4),
  destination     text NOT NULL DEFAULT '',
  cost_harvest    numeric(14, 2),
  cost_currency   text NOT NULL DEFAULT 'MXN',
  notes           text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_harvests_user_date
  ON public.fieldkya_farm_harvests (user_id, harvest_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_harvests_unit
  ON public.fieldkya_farm_harvests (unit_id, harvest_date DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_harvests_updated ON public.fieldkya_farm_harvests;
CREATE TRIGGER tr_fieldkya_farm_harvests_updated
  BEFORE UPDATE ON public.fieldkya_farm_harvests
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Ventas / ingresos
-- collection_status: pending | partial | collected | cancelled
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_sales (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  unit_id             uuid REFERENCES public.fieldkya_farm_units (id) ON DELETE SET NULL,
  sale_date           date NOT NULL DEFAULT (CURRENT_DATE),
  crop                text NOT NULL DEFAULT '',
  variety             text NOT NULL DEFAULT '',
  buyer               text NOT NULL DEFAULT '',
  quantity_kg         numeric(14, 4),
  unit_price          numeric(14, 4),
  currency            text NOT NULL DEFAULT 'MXN',
  fx_rate             numeric(14, 6),
  discounts           numeric(14, 2) NOT NULL DEFAULT 0,
  gross_income        numeric(14, 2),
  net_income          numeric(14, 2),
  collection_status   text NOT NULL DEFAULT 'pending',
  payment_date        date,
  notes               text NOT NULL DEFAULT '',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CONSTRAINT fieldkya_farm_sales_collection_chk CHECK (
    collection_status IN ('pending', 'partial', 'collected', 'cancelled')
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_sales_user_date
  ON public.fieldkya_farm_sales (user_id, sale_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_sales_unit
  ON public.fieldkya_farm_sales (unit_id, sale_date DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_sales_updated ON public.fieldkya_farm_sales;
CREATE TRIGGER tr_fieldkya_farm_sales_updated
  BEFORE UPDATE ON public.fieldkya_farm_sales
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_farm_harvests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_sales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_farm_harvests_select ON public.fieldkya_farm_harvests;
CREATE POLICY fieldkya_farm_harvests_select ON public.fieldkya_farm_harvests
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_harvests_insert ON public.fieldkya_farm_harvests;
CREATE POLICY fieldkya_farm_harvests_insert ON public.fieldkya_farm_harvests
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_harvests_update ON public.fieldkya_farm_harvests;
CREATE POLICY fieldkya_farm_harvests_update ON public.fieldkya_farm_harvests
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_harvests_delete ON public.fieldkya_farm_harvests;
CREATE POLICY fieldkya_farm_harvests_delete ON public.fieldkya_farm_harvests
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_sales_select ON public.fieldkya_farm_sales;
CREATE POLICY fieldkya_farm_sales_select ON public.fieldkya_farm_sales
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_sales_insert ON public.fieldkya_farm_sales;
CREATE POLICY fieldkya_farm_sales_insert ON public.fieldkya_farm_sales
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_sales_update ON public.fieldkya_farm_sales;
CREATE POLICY fieldkya_farm_sales_update ON public.fieldkya_farm_sales
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_sales_delete ON public.fieldkya_farm_sales;
CREATE POLICY fieldkya_farm_sales_delete ON public.fieldkya_farm_sales
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.fieldkya_farm_harvests,
  public.fieldkya_farm_sales
TO authenticated;
