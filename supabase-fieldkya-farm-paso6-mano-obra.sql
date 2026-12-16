-- =============================================================================
-- FieldKYA Farm — Paso 6: rubro Mano de obra (categoría sistema)
-- =============================================================================
-- Supabase → SQL → Run. Idempotente.
-- =============================================================================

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
