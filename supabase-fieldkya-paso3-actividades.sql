-- =============================================================================
-- FieldKYA — Paso 3: categorías, actividades, semáforo, agenda
-- =============================================================================
-- Requisito: Pasos 1 y 2 corridos.
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente. Una sola tabla de actividades alimenta historial + agenda.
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
-- Categorías (por empresa; se pueden personalizar)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_activity_categories (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  code              text NOT NULL DEFAULT '',
  name              text NOT NULL DEFAULT '',
  color_hex         text NOT NULL DEFAULT '#64748b',
  sort_order        integer NOT NULL DEFAULT 0,
  active            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fieldkya_activity_categories_org_code_uq UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_act_cat_org
  ON public.fieldkya_activity_categories (organization_id, sort_order);

DROP TRIGGER IF EXISTS tr_fieldkya_act_cat_updated ON public.fieldkya_activity_categories;
CREATE TRIGGER tr_fieldkya_act_cat_updated
  BEFORE UPDATE ON public.fieldkya_activity_categories
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

CREATE TABLE IF NOT EXISTS public.fieldkya_activity_subcategories (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  category_id       uuid NOT NULL REFERENCES public.fieldkya_activity_categories (id) ON DELETE CASCADE,
  code              text NOT NULL DEFAULT '',
  name              text NOT NULL DEFAULT '',
  sort_order        integer NOT NULL DEFAULT 0,
  active            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fieldkya_activity_subcat_uq UNIQUE (category_id, code)
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_act_subcat_cat
  ON public.fieldkya_activity_subcategories (category_id, sort_order);

-- -----------------------------------------------------------------------------
-- Actividades (núcleo + agenda)
-- semáforo: todo | in_progress | done
-- venta comercial: planning | pending_close | closed | lost | null
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_activities (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       uuid NOT NULL REFERENCES public.fieldkya_organizations (id) ON DELETE CASCADE,
  customer_id           uuid REFERENCES public.fieldkya_customers (id) ON DELETE SET NULL,
  category_id           uuid NOT NULL REFERENCES public.fieldkya_activity_categories (id) ON DELETE RESTRICT,
  subcategory_id        uuid REFERENCES public.fieldkya_activity_subcategories (id) ON DELETE SET NULL,
  traffic_status        text NOT NULL DEFAULT 'todo',
  interaction_medium    text NOT NULL DEFAULT 'other',
  title                 text NOT NULL DEFAULT '',
  comments              text NOT NULL DEFAULT '',
  result_text           text NOT NULL DEFAULT '',
  activity_date         date NOT NULL DEFAULT (CURRENT_DATE),
  activity_time         time without time zone,
  responsible_user_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  assigned_by           uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_by            uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  -- Venta (opcionales; relevantes si categoría = sale)
  sale_amount           numeric(14, 2),
  sale_currency         text NOT NULL DEFAULT 'USD',
  sale_volume           numeric(14, 4),
  sale_volume_unit      text NOT NULL DEFAULT '',
  sale_commercial_status text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CONSTRAINT fieldkya_activities_traffic_chk CHECK (
    traffic_status IN ('todo', 'in_progress', 'done')
  ),
  CONSTRAINT fieldkya_activities_medium_chk CHECK (
    interaction_medium IN (
      'in_person', 'whatsapp', 'phone', 'email', 'video', 'other'
    )
  ),
  CONSTRAINT fieldkya_activities_sale_status_chk CHECK (
    sale_commercial_status IS NULL
    OR sale_commercial_status IN ('planning', 'pending_close', 'closed', 'lost')
  )
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_org_date
  ON public.fieldkya_activities (organization_id, activity_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_resp
  ON public.fieldkya_activities (responsible_user_id, activity_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_customer
  ON public.fieldkya_activities (customer_id, activity_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_activities_traffic
  ON public.fieldkya_activities (organization_id, traffic_status)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_activities_updated ON public.fieldkya_activities;
CREATE TRIGGER tr_fieldkya_activities_updated
  BEFORE UPDATE ON public.fieldkya_activities
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_set_updated_at();

-- -----------------------------------------------------------------------------
-- Sembrar categorías por defecto para una empresa
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fieldkya_seed_default_categories(p_org_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer := 0;
  cat_id uuid;
BEGIN
  IF p_org_id IS NULL THEN
    RAISE EXCEPTION 'organization_id required';
  END IF;
  -- Cualquier integrante activo puede sembrar defaults (idempotente).
  -- Así el vendedor no se queda con el select de categoría vacío.
  IF NOT (public.is_admin_user() OR public.fieldkya_is_org_member(p_org_id)) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  -- demand
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'demand', 'Generación de demanda', '#22C55E', 10)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'demand';
  ELSE
    n := n + 1;
  END IF;
  INSERT INTO public.fieldkya_activity_subcategories (organization_id, category_id, code, name, sort_order)
  VALUES
    (p_org_id, cat_id, 'product_pitch', 'Presentación de producto', 1),
    (p_org_id, cat_id, 'market_dev', 'Desarrollo de mercado', 2),
    (p_org_id, cat_id, 'promo', 'Promoción comercial', 3),
    (p_org_id, cat_id, 'recommend', 'Recomendación de producto', 4),
    (p_org_id, cat_id, 'meeting', 'Reunión con productor', 5)
  ON CONFLICT (category_id, code) DO NOTHING;

  -- tech
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'tech', 'Asesoría técnica', '#0B3EA8', 20)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'tech';
  ELSE
    n := n + 1;
  END IF;
  INSERT INTO public.fieldkya_activity_subcategories (organization_id, category_id, code, name, sort_order)
  VALUES
    (p_org_id, cat_id, 'nutrition', 'Nutrición vegetal', 1),
    (p_org_id, cat_id, 'fertigation', 'Fertirriego', 2),
    (p_org_id, cat_id, 'analysis', 'Interpretación de análisis', 3),
    (p_org_id, cat_id, 'diagnosis', 'Diagnóstico agronómico', 4)
  ON CONFLICT (category_id, code) DO NOTHING;

  -- demo
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'demo', 'Parcelas demostrativas', '#7C3AED', 30)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'demo';
  ELSE
    n := n + 1;
  END IF;

  -- quote
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'quote', 'Cotización', '#F97316', 40)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'quote';
  ELSE
    n := n + 1;
  END IF;

  -- followup
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'followup', 'Seguimiento comercial', '#14B8A6', 50)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'followup';
  ELSE
    n := n + 1;
  END IF;

  -- sale
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'sale', 'Venta', '#059669', 60)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'sale';
  ELSE
    n := n + 1;
  END IF;
  INSERT INTO public.fieldkya_activity_subcategories (organization_id, category_id, code, name, sort_order)
  VALUES
    (p_org_id, cat_id, 'sale_planning', 'Planeación de venta', 1),
    (p_org_id, cat_id, 'sale_pending', 'Pendiente de cierre', 2),
    (p_org_id, cat_id, 'sale_order', 'Pedido', 3),
    (p_org_id, cat_id, 'sale_closed', 'Cierre / concretada', 4)
  ON CONFLICT (category_id, code) DO NOTHING;

  -- collection
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'collection', 'Cobranza', '#F59E0B', 70)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'collection';
  ELSE
    n := n + 1;
  END IF;

  -- prospecting
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'prospecting', 'Prospección', '#4F46E5', 80)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'prospecting';
  ELSE
    n := n + 1;
  END IF;

  -- training
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'training', 'Capacitación', '#38BDF8', 90)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NULL THEN
    SELECT id INTO cat_id FROM public.fieldkya_activity_categories
    WHERE organization_id = p_org_id AND code = 'training';
  ELSE
    n := n + 1;
  END IF;

  -- other
  INSERT INTO public.fieldkya_activity_categories (organization_id, code, name, color_hex, sort_order)
  VALUES (p_org_id, 'other', 'Otras actividades', '#64748b', 100)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id INTO cat_id;
  IF cat_id IS NOT NULL THEN
    n := n + 1;
  END IF;

  RETURN n;
END;
$$;

-- Acceso actividad: admin/coordinator org, o responsable, o quien asignó
CREATE OR REPLACE FUNCTION public.fieldkya_can_access_activity(p_activity_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_activities a
      JOIN public.fieldkya_memberships m
        ON m.organization_id = a.organization_id
       AND m.user_id = auth.uid()
       AND m.status = 'active'
       AND m.deleted_at IS NULL
      WHERE a.id = p_activity_id
        AND a.deleted_at IS NULL
        AND (
          m.role IN ('admin', 'coordinator')
          OR a.responsible_user_id = auth.uid()
          OR a.assigned_by = auth.uid()
          OR a.created_by = auth.uid()
        )
    );
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_activity_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_activity_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_act_cat_select ON public.fieldkya_activity_categories;
CREATE POLICY fieldkya_act_cat_select ON public.fieldkya_activity_categories
  FOR SELECT USING (public.fieldkya_is_org_member(organization_id));

DROP POLICY IF EXISTS fieldkya_act_cat_write ON public.fieldkya_activity_categories;
CREATE POLICY fieldkya_act_cat_write ON public.fieldkya_activity_categories
  FOR ALL USING (public.fieldkya_is_org_admin(organization_id))
  WITH CHECK (public.fieldkya_is_org_admin(organization_id));

DROP POLICY IF EXISTS fieldkya_act_subcat_select ON public.fieldkya_activity_subcategories;
CREATE POLICY fieldkya_act_subcat_select ON public.fieldkya_activity_subcategories
  FOR SELECT USING (public.fieldkya_is_org_member(organization_id));

DROP POLICY IF EXISTS fieldkya_act_subcat_write ON public.fieldkya_activity_subcategories;
CREATE POLICY fieldkya_act_subcat_write ON public.fieldkya_activity_subcategories
  FOR ALL USING (public.fieldkya_is_org_admin(organization_id))
  WITH CHECK (public.fieldkya_is_org_admin(organization_id));

DROP POLICY IF EXISTS fieldkya_activities_select ON public.fieldkya_activities;
CREATE POLICY fieldkya_activities_select ON public.fieldkya_activities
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
            WHERE m.organization_id = fieldkya_activities.organization_id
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

DROP POLICY IF EXISTS fieldkya_activities_insert ON public.fieldkya_activities;
CREATE POLICY fieldkya_activities_insert ON public.fieldkya_activities
  FOR INSERT WITH CHECK (
    public.fieldkya_is_org_member(organization_id)
    AND (
      public.fieldkya_is_org_admin(organization_id)
      OR EXISTS (
        SELECT 1 FROM public.fieldkya_memberships m
        WHERE m.organization_id = fieldkya_activities.organization_id
          AND m.user_id = auth.uid()
          AND m.role IN ('admin', 'coordinator', 'seller')
          AND m.status = 'active'
          AND m.deleted_at IS NULL
      )
    )
    AND (
      responsible_user_id = auth.uid()
      OR public.fieldkya_is_org_admin(organization_id)
      OR EXISTS (
        SELECT 1 FROM public.fieldkya_memberships m
        WHERE m.organization_id = fieldkya_activities.organization_id
          AND m.user_id = auth.uid()
          AND m.role = 'coordinator'
          AND m.status = 'active'
          AND m.deleted_at IS NULL
      )
    )
  );

DROP POLICY IF EXISTS fieldkya_activities_update ON public.fieldkya_activities;
CREATE POLICY fieldkya_activities_update ON public.fieldkya_activities
  FOR UPDATE USING (public.fieldkya_can_access_activity(id))
  WITH CHECK (public.fieldkya_can_access_activity(id));

DROP POLICY IF EXISTS fieldkya_activities_delete ON public.fieldkya_activities;
CREATE POLICY fieldkya_activities_delete ON public.fieldkya_activities
  FOR DELETE USING (
    public.is_admin_user() OR public.fieldkya_is_org_admin(organization_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.fieldkya_activity_categories,
  public.fieldkya_activity_subcategories,
  public.fieldkya_activities
TO authenticated;

GRANT EXECUTE ON FUNCTION public.fieldkya_seed_default_categories(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fieldkya_can_access_activity(uuid) TO authenticated;
