-- =============================================================================
-- FieldKYA — Paso 4b: pipeline de oportunidades a 5 etapas
-- =============================================================================
-- Requisito: Paso 4 ya corrido.
-- Supabase → SQL → New query → pegar TODO → Run.
-- Idempotente.
--
-- Antes: identified | developing | proposal | negotiation | won | lost | paused
-- Ahora: identified | developing | proposal | won | lost
--   negotiation → proposal
--   paused      → developing
-- =============================================================================

UPDATE public.fieldkya_opportunities
SET stage = 'proposal'
WHERE stage = 'negotiation';

UPDATE public.fieldkya_opportunities
SET stage = 'developing'
WHERE stage = 'paused';

ALTER TABLE public.fieldkya_opportunities
  DROP CONSTRAINT IF EXISTS fieldkya_opportunities_stage_chk;

ALTER TABLE public.fieldkya_opportunities
  ADD CONSTRAINT fieldkya_opportunities_stage_chk CHECK (
    stage IN (
      'identified',
      'developing',
      'proposal',
      'won',
      'lost'
    )
  );
