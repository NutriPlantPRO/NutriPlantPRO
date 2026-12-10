-- Community PRO — consumo estimado de traducciones (OpenAI gpt-4o-mini)
-- Ejecutar en Supabase → SQL Editor.
-- Escritura: Netlify (service_role). Lectura: autenticados (panel admin).

CREATE TABLE IF NOT EXISTS public.community_translate_usage (
  id               text PRIMARY KEY DEFAULT 'default',
  total_requests   bigint NOT NULL DEFAULT 0,
  total_usd_est    numeric NOT NULL DEFAULT 0,
  total_chars      bigint NOT NULL DEFAULT 0,
  month_key        text,
  month_requests   bigint NOT NULL DEFAULT 0,
  month_usd_est    numeric NOT NULL DEFAULT 0,
  month_chars      bigint NOT NULL DEFAULT 0,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.community_translate_usage (
  id, total_requests, total_usd_est, total_chars, month_key, month_requests, month_usd_est, month_chars
) VALUES ('default', 0, 0, 0, NULL, 0, 0, 0)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.community_translate_usage_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usd_est     numeric NOT NULL DEFAULT 0,
  chars       integer NOT NULL DEFAULT 0,
  target      text,
  provider    text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_translate_usage_events_created_idx
  ON public.community_translate_usage_events (created_at DESC);

ALTER TABLE public.community_translate_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_translate_usage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_translate_usage_select_authenticated
  ON public.community_translate_usage;
CREATE POLICY community_translate_usage_select_authenticated
  ON public.community_translate_usage FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS community_translate_usage_events_select_authenticated
  ON public.community_translate_usage_events;
CREATE POLICY community_translate_usage_events_select_authenticated
  ON public.community_translate_usage_events FOR SELECT
  TO authenticated
  USING (true);

GRANT SELECT ON public.community_translate_usage TO authenticated;
GRANT SELECT ON public.community_translate_usage_events TO authenticated;
GRANT ALL ON public.community_translate_usage TO service_role;
GRANT ALL ON public.community_translate_usage_events TO service_role;

COMMENT ON TABLE public.community_translate_usage IS
  'Totales estimados de Traducir (Community PRO). Mes calendario + acumulado.';
COMMENT ON TABLE public.community_translate_usage_events IS
  'Eventos por traducción para ventana últimos 30 días.';
