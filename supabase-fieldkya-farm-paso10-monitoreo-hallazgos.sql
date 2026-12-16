-- =============================================================================
-- FieldKYA Farm — Paso 10: Monitoreo con hallazgos, umbrales y decisiones
-- =============================================================================
-- Requisito: Paso 1 (activities) + Paso 7 (monitor_* en activities).
-- Supabase → SQL → New query → pegar TODO → Run. Idempotente.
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
-- Indicadores (catálogo sistema + propios del usuario)
-- kind: incidence | population | trap | severity | sensor | custom
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_monitor_indicators (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  code            text NOT NULL DEFAULT '',
  name            text NOT NULL DEFAULT '',
  kind            text NOT NULL DEFAULT 'custom',
  unit_label      text NOT NULL DEFAULT '',
  method_label    text NOT NULL DEFAULT '',
  sort_order      integer NOT NULL DEFAULT 100,
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fieldkya_farm_mon_ind_sys_code
  ON public.fieldkya_farm_monitor_indicators (code)
  WHERE user_id IS NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_mon_ind_user
  ON public.fieldkya_farm_monitor_indicators (user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_mon_ind_updated ON public.fieldkya_farm_monitor_indicators;
CREATE TRIGGER tr_fieldkya_farm_mon_ind_updated
  BEFORE UPDATE ON public.fieldkya_farm_monitor_indicators
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

INSERT INTO public.fieldkya_farm_monitor_indicators (user_id, code, name, kind, unit_label, method_label, sort_order)
SELECT NULL, v.code, v.name, v.kind, v.unit_label, v.method_label, v.sort_order
FROM (VALUES
  ('incidence_plants', 'Incidencia (plantas)', 'incidence', '%', 'plantas', 10),
  ('incidence_leaves', 'Incidencia (hojas)', 'incidence', '%', 'hojas', 20),
  ('incidence_fruit', 'Incidencia (frutos)', 'incidence', '%', 'frutos', 30),
  ('population_count', 'Población / conteo', 'population', 'ind/unidad', '', 40),
  ('trap_captures', 'Trampas (capturas)', 'trap', 'capt/trampa/día', '', 50),
  ('severity_pct', 'Severidad (%)', 'severity', '%', '', 60),
  ('severity_scale', 'Severidad (escala)', 'severity', 'escala', '', 70),
  ('sensor_spad', 'SPAD (clorofila)', 'sensor', 'SPAD', 'SPAD', 80),
  ('sensor_soil_moisture', 'Humedad de suelo', 'sensor', '%', 'suelo', 90),
  ('sensor_tension_kpa', 'Tensión hídrica', 'sensor', 'kPa', 'tensiómetro', 100)
) AS v(code, name, kind, unit_label, method_label, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.fieldkya_farm_monitor_indicators i
  WHERE i.user_id IS NULL AND i.code = v.code AND i.deleted_at IS NULL
);

-- -----------------------------------------------------------------------------
-- Umbrales reutilizables
-- condition: gt | lt | outside_range | gte | lte
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_monitor_thresholds (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  crop              text NOT NULL DEFAULT '',
  problem           text NOT NULL DEFAULT '',
  indicator_id      uuid REFERENCES public.fieldkya_farm_monitor_indicators (id) ON DELETE SET NULL,
  indicator_kind    text NOT NULL DEFAULT '',
  stage             text NOT NULL DEFAULT '',
  unit_id           uuid REFERENCES public.fieldkya_farm_units (id) ON DELETE SET NULL,
  method_label      text NOT NULL DEFAULT '',
  condition         text NOT NULL DEFAULT 'gt',
  value             numeric(14, 4),
  value_max         numeric(14, 4),
  unit_label        text NOT NULL DEFAULT '',
  alert_value       numeric(14, 4),
  action_value      numeric(14, 4),
  source            text NOT NULL DEFAULT '',
  notes             text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_mon_thr_user
  ON public.fieldkya_farm_monitor_thresholds (user_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_mon_thr_updated ON public.fieldkya_farm_monitor_thresholds;
CREATE TRIGGER tr_fieldkya_farm_mon_thr_updated
  BEFORE UPDATE ON public.fieldkya_farm_monitor_thresholds
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Hallazgos (filas de un recorrido / actividad de monitoreo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_monitor_findings (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  activity_id           uuid NOT NULL REFERENCES public.fieldkya_farm_activities (id) ON DELETE CASCADE,
  problem               text NOT NULL DEFAULT '',
  sector                text NOT NULL DEFAULT '',
  indicator_id          uuid REFERENCES public.fieldkya_farm_monitor_indicators (id) ON DELETE SET NULL,
  indicator_kind        text NOT NULL DEFAULT 'custom',
  unit_type             text NOT NULL DEFAULT '',
  affected_n            numeric(14, 4),
  reviewed_n            numeric(14, 4),
  individuals_n         numeric(14, 4),
  trap_captures         numeric(14, 4),
  trap_count            numeric(14, 4),
  exposure_days         numeric(14, 4),
  trap_detail           jsonb NOT NULL DEFAULT '[]'::jsonb,
  severity_value        numeric(14, 4),
  severity_scale        text NOT NULL DEFAULT '',
  sensor_value          numeric(14, 4),
  sensor_unit           text NOT NULL DEFAULT '',
  sensor_method         text NOT NULL DEFAULT '',
  result_value          numeric(14, 6),
  result_unit           text NOT NULL DEFAULT '',
  sample_size_note      text NOT NULL DEFAULT '',
  notes                 text NOT NULL DEFAULT '',
  threshold_id          uuid REFERENCES public.fieldkya_farm_monitor_thresholds (id) ON DELETE SET NULL,
  threshold_value       numeric(14, 4),
  threshold_value_max   numeric(14, 4),
  threshold_unit        text NOT NULL DEFAULT '',
  threshold_condition   text NOT NULL DEFAULT '',
  threshold_source      text NOT NULL DEFAULT '',
  alert_level           numeric(14, 4),
  action_level          numeric(14, 4),
  threshold_status      text NOT NULL DEFAULT 'none',
  sort_order            integer NOT NULL DEFAULT 0,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_mon_find_act
  ON public.fieldkya_farm_monitor_findings (activity_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_mon_find_user
  ON public.fieldkya_farm_monitor_findings (user_id, created_at DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_mon_find_updated ON public.fieldkya_farm_monitor_findings;
CREATE TRIGGER tr_fieldkya_farm_mon_find_updated
  BEFORE UPDATE ON public.fieldkya_farm_monitor_findings
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- -----------------------------------------------------------------------------
-- Decisiones sobre un hallazgo
-- action: observe | resample | intervene
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fieldkya_farm_monitor_decisions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  finding_id          uuid NOT NULL REFERENCES public.fieldkya_farm_monitor_findings (id) ON DELETE CASCADE,
  action              text NOT NULL DEFAULT 'observe',
  reason              text NOT NULL DEFAULT '',
  responsible         text NOT NULL DEFAULT '',
  decision_date       date NOT NULL DEFAULT (CURRENT_DATE),
  linked_activity_id  uuid REFERENCES public.fieldkya_farm_activities (id) ON DELETE SET NULL,
  notes               text NOT NULL DEFAULT '',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_mon_dec_find
  ON public.fieldkya_farm_monitor_decisions (finding_id)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_fieldkya_farm_mon_dec_updated ON public.fieldkya_farm_monitor_decisions;
CREATE TRIGGER tr_fieldkya_farm_mon_dec_updated
  BEFORE UPDATE ON public.fieldkya_farm_monitor_decisions
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

-- Dueño de actividad (si no corrieron Paso 2)
CREATE OR REPLACE FUNCTION public.fieldkya_farm_owns_activity(p_activity_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin_user()
    OR EXISTS (
      SELECT 1
      FROM public.fieldkya_farm_activities a
      WHERE a.id = p_activity_id
        AND a.deleted_at IS NULL
        AND a.user_id = auth.uid()
    );
$$;

GRANT EXECUTE ON FUNCTION public.fieldkya_farm_owns_activity(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.fieldkya_farm_monitor_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_monitor_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_monitor_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fieldkya_farm_monitor_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_farm_mon_ind_select ON public.fieldkya_farm_monitor_indicators;
CREATE POLICY fieldkya_farm_mon_ind_select ON public.fieldkya_farm_monitor_indicators
  FOR SELECT USING (
    deleted_at IS NULL
    AND active = true
    AND (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS fieldkya_farm_mon_ind_insert ON public.fieldkya_farm_monitor_indicators;
CREATE POLICY fieldkya_farm_mon_ind_insert ON public.fieldkya_farm_monitor_indicators
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_mon_ind_update ON public.fieldkya_farm_monitor_indicators;
CREATE POLICY fieldkya_farm_mon_ind_update ON public.fieldkya_farm_monitor_indicators
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_ind_delete ON public.fieldkya_farm_monitor_indicators;
CREATE POLICY fieldkya_farm_mon_ind_delete ON public.fieldkya_farm_monitor_indicators
  FOR DELETE USING (
    (user_id = auth.uid() AND user_id IS NOT NULL) OR public.is_admin_user()
  );

DROP POLICY IF EXISTS fieldkya_farm_mon_thr_select ON public.fieldkya_farm_monitor_thresholds;
CREATE POLICY fieldkya_farm_mon_thr_select ON public.fieldkya_farm_monitor_thresholds
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_mon_thr_insert ON public.fieldkya_farm_monitor_thresholds;
CREATE POLICY fieldkya_farm_mon_thr_insert ON public.fieldkya_farm_monitor_thresholds
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_mon_thr_update ON public.fieldkya_farm_monitor_thresholds;
CREATE POLICY fieldkya_farm_mon_thr_update ON public.fieldkya_farm_monitor_thresholds
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_thr_delete ON public.fieldkya_farm_monitor_thresholds;
CREATE POLICY fieldkya_farm_mon_thr_delete ON public.fieldkya_farm_monitor_thresholds
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_find_select ON public.fieldkya_farm_monitor_findings;
CREATE POLICY fieldkya_farm_mon_find_select ON public.fieldkya_farm_monitor_findings
  FOR SELECT USING (
    deleted_at IS NULL
    AND (
      user_id = auth.uid()
      OR public.is_admin_user()
      OR public.fieldkya_farm_owns_activity(activity_id)
    )
  );

DROP POLICY IF EXISTS fieldkya_farm_mon_find_insert ON public.fieldkya_farm_monitor_findings;
CREATE POLICY fieldkya_farm_mon_find_insert ON public.fieldkya_farm_monitor_findings
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND public.fieldkya_farm_owns_activity(activity_id)
  );

DROP POLICY IF EXISTS fieldkya_farm_mon_find_update ON public.fieldkya_farm_monitor_findings;
CREATE POLICY fieldkya_farm_mon_find_update ON public.fieldkya_farm_monitor_findings
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_find_delete ON public.fieldkya_farm_monitor_findings;
CREATE POLICY fieldkya_farm_mon_find_delete ON public.fieldkya_farm_monitor_findings
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_dec_select ON public.fieldkya_farm_monitor_decisions;
CREATE POLICY fieldkya_farm_mon_dec_select ON public.fieldkya_farm_monitor_decisions
  FOR SELECT USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_admin_user()));

DROP POLICY IF EXISTS fieldkya_farm_mon_dec_insert ON public.fieldkya_farm_monitor_decisions;
CREATE POLICY fieldkya_farm_mon_dec_insert ON public.fieldkya_farm_monitor_decisions
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS fieldkya_farm_mon_dec_update ON public.fieldkya_farm_monitor_decisions;
CREATE POLICY fieldkya_farm_mon_dec_update ON public.fieldkya_farm_monitor_decisions
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin_user())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_mon_dec_delete ON public.fieldkya_farm_monitor_decisions;
CREATE POLICY fieldkya_farm_mon_dec_delete ON public.fieldkya_farm_monitor_decisions
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin_user());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_monitor_indicators TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_monitor_thresholds TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_monitor_findings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fieldkya_farm_monitor_decisions TO authenticated;
