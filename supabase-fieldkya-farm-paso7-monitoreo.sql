-- =============================================================================
-- FieldKYA Farm — Paso 7: rubro Monitoreo (detalle en actividad)
-- =============================================================================
-- Supabase → SQL → Run. Idempotente.
-- Categoría sistema `monitoring` ya existe (Paso 1). Aquí solo campos de ficha.
-- =============================================================================

ALTER TABLE public.fieldkya_farm_activities
  ADD COLUMN IF NOT EXISTS monitor_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_pest text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_population text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS monitor_threshold text NOT NULL DEFAULT '';
