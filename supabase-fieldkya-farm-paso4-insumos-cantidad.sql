-- FieldKYA Farm — Paso 4: cantidad de empaque + cantidad usada en costos
-- Corre en Supabase SQL Editor (proyecto NutriPlant).
-- Idempotente.

-- Empaque del insumo: precio del paquete / cantidad del paquete = precio unitario
ALTER TABLE public.fieldkya_farm_supplies
  ADD COLUMN IF NOT EXISTS price_package_qty numeric(14, 4);

COMMENT ON COLUMN public.fieldkya_farm_supplies.presentation IS
  'Etiqueta libre del empaque (ej. Saco 25 kg).';
COMMENT ON COLUMN public.fieldkya_farm_supplies.quote_unit IS
  'Unidad de precio / uso (ej. kg, L, pza).';
COMMENT ON COLUMN public.fieldkya_farm_supplies.price_package_qty IS
  'Cantidad del empaque en quote_unit (ej. 25). Precio ÷ qty = costo unitario.';

-- Cantidad usada en la línea de costo (para prorrateo)
ALTER TABLE public.fieldkya_farm_activity_costs
  ADD COLUMN IF NOT EXISTS quantity numeric(14, 4);

COMMENT ON COLUMN public.fieldkya_farm_activity_costs.quantity IS
  'Cantidad usada del insumo (en quote_unit). amount = (price/package_qty)*quantity.';
