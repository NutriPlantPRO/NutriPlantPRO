-- FieldKYA Farm · Paso 12 — Ciclo por unidad de producción
-- La unidad permanece; dentro se abren/consultan/cierran ciclos.
-- Actividades, cosechas y ventas llevan cycle_id.
-- Insumos: el catálogo no se duplica; el uso va en costos de la actividad del ciclo.
-- Abonos posteriores siguen en la venta (cycle_id de la venta original).

CREATE TABLE IF NOT EXISTS public.fieldkya_farm_cycles (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  unit_id       uuid NOT NULL REFERENCES public.fieldkya_farm_units (id) ON DELETE CASCADE,
  name          text NOT NULL DEFAULT '',
  crop          text NOT NULL DEFAULT '',
  started_on    date NOT NULL DEFAULT (CURRENT_DATE),
  ended_on      date,
  status        text NOT NULL DEFAULT 'open',
  notes         text NOT NULL DEFAULT '',
  summary       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  CONSTRAINT fieldkya_farm_cycles_status_chk CHECK (status IN ('open', 'closed'))
);

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_cycles_user_unit
  ON public.fieldkya_farm_cycles (user_id, unit_id, started_on DESC)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fieldkya_farm_cycles_one_open
  ON public.fieldkya_farm_cycles (unit_id)
  WHERE deleted_at IS NULL AND status = 'open';

DROP TRIGGER IF EXISTS tr_fieldkya_farm_cycles_updated ON public.fieldkya_farm_cycles;
CREATE TRIGGER tr_fieldkya_farm_cycles_updated
  BEFORE UPDATE ON public.fieldkya_farm_cycles
  FOR EACH ROW EXECUTE PROCEDURE public.fieldkya_farm_set_updated_at();

ALTER TABLE public.fieldkya_farm_cycles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fieldkya_farm_cycles_select ON public.fieldkya_farm_cycles;
CREATE POLICY fieldkya_farm_cycles_select ON public.fieldkya_farm_cycles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_cycles_insert ON public.fieldkya_farm_cycles;
CREATE POLICY fieldkya_farm_cycles_insert ON public.fieldkya_farm_cycles
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_cycles_update ON public.fieldkya_farm_cycles;
CREATE POLICY fieldkya_farm_cycles_update ON public.fieldkya_farm_cycles
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin_user());

DROP POLICY IF EXISTS fieldkya_farm_cycles_delete ON public.fieldkya_farm_cycles;
CREATE POLICY fieldkya_farm_cycles_delete ON public.fieldkya_farm_cycles
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin_user());

-- Ligar registros al ciclo (nullable = legado / sin ciclo)
ALTER TABLE public.fieldkya_farm_activities
  ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES public.fieldkya_farm_cycles (id) ON DELETE SET NULL;

ALTER TABLE public.fieldkya_farm_harvests
  ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES public.fieldkya_farm_cycles (id) ON DELETE SET NULL;

ALTER TABLE public.fieldkya_farm_sales
  ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES public.fieldkya_farm_cycles (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_act_cycle
  ON public.fieldkya_farm_activities (cycle_id, activity_date DESC)
  WHERE deleted_at IS NULL AND cycle_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_har_cycle
  ON public.fieldkya_farm_harvests (cycle_id, harvest_date DESC)
  WHERE deleted_at IS NULL AND cycle_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fieldkya_farm_sale_cycle
  ON public.fieldkya_farm_sales (cycle_id, sale_date DESC)
  WHERE deleted_at IS NULL AND cycle_id IS NOT NULL;

COMMENT ON TABLE public.fieldkya_farm_cycles IS
  'Ciclo agrícola por unidad. La unidad no cambia; el ciclo agrupa actividades/cosechas/ventas.';
COMMENT ON COLUMN public.fieldkya_farm_cycles.summary IS
  'Snapshot al cerrar: kg, costos, vendido, cobrado, por cobrar, margen. Cobros posteriores siguen en la venta.';
