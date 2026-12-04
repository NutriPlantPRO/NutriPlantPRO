-- Complemento público NutriPlant PRO en ChatGPT.
-- Consultas por día y actores distintos, sin nombre ni correo.
-- Ejecutar en Supabase → SQL Editor (también actualiza instalaciones previas).
-- Escritura: Netlify service_role. Lectura: admin.
--
-- actor_kind:
--   subscriber = inició sesión NutriPlant (Conectar cuenta)
--   guest      = usó el complemento sin login (sesión MCP)
--   anon       = sin chat/sesión identificable (actor_hash = sin-sesion)

CREATE TABLE IF NOT EXISTS public.chatgpt_public_usage_daily (
  day date NOT NULL,
  actor_hash text NOT NULL,
  calls integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, actor_hash)
);

ALTER TABLE public.chatgpt_public_usage_daily
  ADD COLUMN IF NOT EXISTS actor_kind text;

COMMENT ON TABLE public.chatgpt_public_usage_daily IS
  'Uso del complemento público en ChatGPT. actor_hash es un resumen, no el usuario. actor_kind: subscriber|guest|anon. sin-sesion = consultas sin chat identificable.';

COMMENT ON COLUMN public.chatgpt_public_usage_daily.actor_kind IS
  'subscriber = cuenta NutriPlant conectada; guest = sin login; anon = sin sesión identificable.';

ALTER TABLE public.chatgpt_public_usage_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chatgpt_public_usage_select_admin" ON public.chatgpt_public_usage_daily;
CREATE POLICY "chatgpt_public_usage_select_admin"
  ON public.chatgpt_public_usage_daily FOR SELECT
  TO authenticated
  USING (public.is_admin_user());

DROP FUNCTION IF EXISTS public.bump_chatgpt_public_usage(date, text);
DROP FUNCTION IF EXISTS public.bump_chatgpt_public_usage(date, text, text);

CREATE OR REPLACE FUNCTION public.bump_chatgpt_public_usage(
  p_day date,
  p_actor text,
  p_kind text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
BEGIN
  IF p_day IS NULL OR p_actor IS NULL OR length(p_actor) < 3 OR length(p_actor) > 80 THEN
    RETURN;
  END IF;

  IF p_actor = 'sin-sesion' THEN
    v_kind := 'anon';
  ELSE
    v_kind := lower(nullif(trim(p_kind), ''));
    IF v_kind IS NULL OR v_kind NOT IN ('subscriber', 'guest', 'anon') THEN
      v_kind := NULL;
    END IF;
  END IF;

  INSERT INTO public.chatgpt_public_usage_daily (day, actor_hash, calls, actor_kind)
  VALUES (p_day, p_actor, 1, v_kind)
  ON CONFLICT (day, actor_hash)
  DO UPDATE SET
    calls = public.chatgpt_public_usage_daily.calls + 1,
    actor_kind = COALESCE(public.chatgpt_public_usage_daily.actor_kind, EXCLUDED.actor_kind);
END;
$$;

REVOKE ALL ON FUNCTION public.bump_chatgpt_public_usage(date, text, text) FROM PUBLIC, anon, authenticated;
