-- =============================================================================
-- FieldKYA Farm — Paso 8: monedas favoritas (2–3) en preferencias
-- =============================================================================
-- Supabase → SQL → Run. Idempotente.
-- preferred_currency = la que sale seleccionada por defecto
-- favorite_currencies = lista corta "MXN,USD,COP" (aparecen arriba en los selects)
-- =============================================================================

ALTER TABLE public.fieldkya_farm_prefs
  ADD COLUMN IF NOT EXISTS favorite_currencies text NOT NULL DEFAULT '';
