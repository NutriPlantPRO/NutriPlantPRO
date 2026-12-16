-- =============================================================================
-- FieldKYA Farm — Paso 9: cobranza parcial (abonos)
-- =============================================================================
-- Requisito: Paso 3 (fieldkya_farm_sales).
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente.
-- =============================================================================

ALTER TABLE public.fieldkya_farm_sales
  ADD COLUMN IF NOT EXISTS amount_collected numeric(14, 2);

-- Cobradas: abono = neto (o bruto si no hay neto)
UPDATE public.fieldkya_farm_sales
SET amount_collected = COALESCE(net_income, gross_income, 0)
WHERE collection_status = 'collected'
  AND (amount_collected IS NULL);

-- Pendiente / cancelada / parcial sin dato: arrancar en 0
UPDATE public.fieldkya_farm_sales
SET amount_collected = 0
WHERE collection_status IN ('pending', 'cancelled', 'partial')
  AND amount_collected IS NULL;

COMMENT ON COLUMN public.fieldkya_farm_sales.amount_collected IS
  'Suma cobrada (abonos). El neto/bruto es el vendido; margen no cambia con abonos.';
