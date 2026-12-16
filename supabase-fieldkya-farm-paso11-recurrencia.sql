-- FieldKYA Farm · Paso 11 — Actividades recurrentes
-- Serie con fin opcional · editar solo esta / esta y siguientes · detener = cancelar futuras pendientes.

ALTER TABLE public.fieldkya_farm_activities
  ADD COLUMN IF NOT EXISTS series_id uuid,
  ADD COLUMN IF NOT EXISTS recur_freq text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS recur_until date,
  ADD COLUMN IF NOT EXISTS recur_index integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fieldkya_farm_activities_recur_freq_chk'
  ) THEN
    ALTER TABLE public.fieldkya_farm_activities
      ADD CONSTRAINT fieldkya_farm_activities_recur_freq_chk
      CHECK (recur_freq IN ('none', 'weekly', 'biweekly', 'monthly'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_series
  ON public.fieldkya_farm_activities (user_id, series_id, activity_date)
  WHERE deleted_at IS NULL AND series_id IS NOT NULL;

COMMENT ON COLUMN public.fieldkya_farm_activities.series_id IS
  'UUID compartido por la serie recurrente. NULL = actividad suelta.';
COMMENT ON COLUMN public.fieldkya_farm_activities.recur_freq IS
  'none | weekly | biweekly | monthly';
COMMENT ON COLUMN public.fieldkya_farm_activities.recur_until IS
  'Fin de serie (inclusive). NULL = abierta (el cliente genera horizonte).';
COMMENT ON COLUMN public.fieldkya_farm_activities.recur_index IS
  'Índice 0-based dentro de la serie.';
