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

GRANT EXECUTE ON FUNCTION public.fieldkya_seed_default_categories(uuid) TO authenticated;
