-- =============================================================================
-- Community PRO — tablas + RLS en Supabase (NutriPlant PRO)
-- =============================================================================
-- Dónde: Supabase → SQL → New query → Run (pegar TODO este archivo).
-- Requisito: public.is_admin_user() (supabase-fix-rls-recursion.sql).
-- Idempotente: se puede ejecutar más de una vez.
-- Spec: docs/COMUNIDAD-PRO-PLAN.md (Fase 1).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- updated_at helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- Suscriptor activo (misma lógica que chat-credits.js) — SECURITY DEFINER
-- evita leer profiles bajo RLS del llamador.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_is_active_subscriber()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND (
        p.subscription_status = 'active'
        OR (
          p.subscription_status = 'cancelled'
          AND COALESCE(p.cancelled_by_admin, false) IS NOT TRUE
          AND p.next_payment_date IS NOT NULL
          AND ((p.next_payment_date AT TIME ZONE 'America/Mexico_City')::date >= CURRENT_DATE)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.community_can_access()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin_user() OR public.community_is_active_subscriber();
$$;

-- -----------------------------------------------------------------------------
-- 1) Categorías
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          text NOT NULL UNIQUE,
  sort_order    integer NOT NULL DEFAULT 0,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_categories_sort
  ON public.community_categories (sort_order)
  WHERE active = true;

-- -----------------------------------------------------------------------------
-- 2) Publicaciones
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_posts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id             uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  author_display_name   text NOT NULL,
  author_location       text,
  title                 text NOT NULL,
  body                  text NOT NULL,
  category_id           uuid REFERENCES public.community_categories (id) ON DELETE SET NULL,
  crop_tag              text,
  is_official           boolean NOT NULL DEFAULT false,
  pinned                boolean NOT NULL DEFAULT false,
  pinned_at             timestamptz,
  deleted_at            timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_posts_title_len CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT community_posts_body_len CHECK (char_length(body) BETWEEN 1 AND 12000),
  CONSTRAINT community_posts_crop_len CHECK (crop_tag IS NULL OR char_length(crop_tag) <= 80)
);

CREATE INDEX IF NOT EXISTS idx_community_posts_feed
  ON public.community_posts (pinned DESC, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_community_posts_category
  ON public.community_posts (category_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_community_posts_author
  ON public.community_posts (author_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_community_posts_crop
  ON public.community_posts (crop_tag, created_at DESC)
  WHERE deleted_at IS NULL AND crop_tag IS NOT NULL;

DROP TRIGGER IF EXISTS tr_community_posts_updated ON public.community_posts;
CREATE TRIGGER tr_community_posts_updated
  BEFORE UPDATE ON public.community_posts
  FOR EACH ROW EXECUTE PROCEDURE public.community_set_updated_at();

-- Rellena nombre/ubicación desde profiles si el cliente no los manda
CREATE OR REPLACE FUNCTION public.community_posts_fill_author()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n text;
  loc text;
BEGIN
  IF NEW.author_id IS NULL THEN
    NEW.author_id := auth.uid();
  END IF;
  IF NEW.author_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'community_posts: author_id debe ser el usuario autenticado';
  END IF;
  SELECT COALESCE(NULLIF(trim(p.name), ''), split_part(p.email, '@', 1), 'Usuario'),
         NULLIF(trim(p.location), '')
    INTO n, loc
  FROM public.profiles p
  WHERE p.id = NEW.author_id;
  IF NEW.author_display_name IS NULL OR trim(NEW.author_display_name) = '' THEN
    NEW.author_display_name := COALESCE(n, 'Usuario');
  END IF;
  IF NEW.author_location IS NULL THEN
    NEW.author_location := loc;
  END IF;
  IF NEW.is_official IS TRUE AND NOT public.is_admin_user() THEN
    NEW.is_official := false;
  END IF;
  IF NEW.pinned IS TRUE AND NOT public.is_admin_user() THEN
    NEW.pinned := false;
    NEW.pinned_at := NULL;
  END IF;
  IF TG_OP = 'INSERT' AND NEW.pinned IS TRUE THEN
    NEW.pinned_at := COALESCE(NEW.pinned_at, now());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_community_posts_fill_author ON public.community_posts;
CREATE TRIGGER tr_community_posts_fill_author
  BEFORE INSERT OR UPDATE OF author_id, author_display_name, author_location, is_official, pinned
  ON public.community_posts
  FOR EACH ROW EXECUTE PROCEDURE public.community_posts_fill_author();

-- -----------------------------------------------------------------------------
-- 3) Comentarios (1 nivel de reply vía parent_id)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_comments (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id               uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  author_id             uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  author_display_name   text NOT NULL,
  parent_id             uuid REFERENCES public.community_comments (id) ON DELETE CASCADE,
  body                  text NOT NULL,
  deleted_at            timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_comments_body_len CHECK (char_length(body) BETWEEN 1 AND 5000)
);

CREATE INDEX IF NOT EXISTS idx_community_comments_post
  ON public.community_comments (post_id, created_at ASC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_community_comments_parent
  ON public.community_comments (parent_id)
  WHERE parent_id IS NOT NULL AND deleted_at IS NULL;

DROP TRIGGER IF EXISTS tr_community_comments_updated ON public.community_comments;
CREATE TRIGGER tr_community_comments_updated
  BEFORE UPDATE ON public.community_comments
  FOR EACH ROW EXECUTE PROCEDURE public.community_set_updated_at();

CREATE OR REPLACE FUNCTION public.community_comments_fill_author()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n text;
  parent_post uuid;
BEGIN
  IF NEW.author_id IS NULL THEN
    NEW.author_id := auth.uid();
  END IF;
  IF NEW.author_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'community_comments: author_id debe ser el usuario autenticado';
  END IF;
  IF NEW.parent_id IS NOT NULL THEN
    SELECT c.post_id INTO parent_post
    FROM public.community_comments c
    WHERE c.id = NEW.parent_id;
    IF parent_post IS NULL THEN
      RAISE EXCEPTION 'community_comments: parent_id inválido';
    END IF;
    IF parent_post IS DISTINCT FROM NEW.post_id THEN
      RAISE EXCEPTION 'community_comments: parent debe ser del mismo post';
    END IF;
    -- Solo 1 nivel: el padre no puede tener padre
    IF EXISTS (
      SELECT 1 FROM public.community_comments p
      WHERE p.id = NEW.parent_id AND p.parent_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'community_comments: solo se permite 1 nivel de respuesta';
    END IF;
  END IF;
  SELECT COALESCE(NULLIF(trim(p.name), ''), split_part(p.email, '@', 1), 'Usuario')
    INTO n
  FROM public.profiles p
  WHERE p.id = NEW.author_id;
  IF NEW.author_display_name IS NULL OR trim(NEW.author_display_name) = '' THEN
    NEW.author_display_name := COALESCE(n, 'Usuario');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_community_comments_fill_author ON public.community_comments;
CREATE TRIGGER tr_community_comments_fill_author
  BEFORE INSERT OR UPDATE OF author_id, author_display_name, parent_id, post_id
  ON public.community_comments
  FOR EACH ROW EXECUTE PROCEDURE public.community_comments_fill_author();

-- -----------------------------------------------------------------------------
-- 4) Reacciones (set cerrado)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_reactions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reaction_type   text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_reactions_type_chk CHECK (
    reaction_type IN ('like', 'sprout', 'idea', 'clap', 'think')
  ),
  CONSTRAINT community_reactions_user_post UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_reactions_post
  ON public.community_reactions (post_id, reaction_type);

-- -----------------------------------------------------------------------------
-- 5) Notificaciones internas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_notifications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  actor_id        uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  type            text NOT NULL,
  post_id         uuid REFERENCES public.community_posts (id) ON DELETE CASCADE,
  comment_id      uuid REFERENCES public.community_comments (id) ON DELETE CASCADE,
  payload         jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_notifications_type_chk CHECK (
    type IN ('comment_on_post', 'reply_on_comment', 'reaction_on_post', 'admin_announcement')
  )
);

CREATE INDEX IF NOT EXISTS idx_community_notifications_user
  ON public.community_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_community_notifications_unread
  ON public.community_notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

-- -----------------------------------------------------------------------------
-- 6) Reportes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id     uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  target_type     text NOT NULL,
  target_id       uuid NOT NULL,
  reason          text,
  status          text NOT NULL DEFAULT 'open',
  created_at      timestamptz NOT NULL DEFAULT now(),
  resolved_at     timestamptz,
  resolved_by     uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  CONSTRAINT community_reports_target_chk CHECK (target_type IN ('post', 'comment')),
  CONSTRAINT community_reports_status_chk CHECK (status IN ('open', 'resolved', 'dismissed')),
  CONSTRAINT community_reports_reason_len CHECK (reason IS NULL OR char_length(reason) <= 1000)
);

CREATE INDEX IF NOT EXISTS idx_community_reports_status
  ON public.community_reports (status, created_at DESC);

-- -----------------------------------------------------------------------------
-- Triggers de notificación (al comentar / reaccionar)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_notify_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_author uuid;
  parent_author uuid;
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT author_id INTO post_author
  FROM public.community_posts
  WHERE id = NEW.post_id AND deleted_at IS NULL;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT author_id INTO parent_author
    FROM public.community_comments
    WHERE id = NEW.parent_id AND deleted_at IS NULL;

    IF parent_author IS NOT NULL AND parent_author IS DISTINCT FROM NEW.author_id THEN
      INSERT INTO public.community_notifications (user_id, actor_id, type, post_id, comment_id)
      VALUES (parent_author, NEW.author_id, 'reply_on_comment', NEW.post_id, NEW.id);
    END IF;
  ELSIF post_author IS NOT NULL AND post_author IS DISTINCT FROM NEW.author_id THEN
    INSERT INTO public.community_notifications (user_id, actor_id, type, post_id, comment_id)
    VALUES (post_author, NEW.author_id, 'comment_on_post', NEW.post_id, NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_community_notify_on_comment ON public.community_comments;
CREATE TRIGGER tr_community_notify_on_comment
  AFTER INSERT ON public.community_comments
  FOR EACH ROW EXECUTE PROCEDURE public.community_notify_on_comment();

CREATE OR REPLACE FUNCTION public.community_notify_on_reaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_author uuid;
BEGIN
  SELECT author_id INTO post_author
  FROM public.community_posts
  WHERE id = NEW.post_id AND deleted_at IS NULL;

  IF post_author IS NOT NULL AND post_author IS DISTINCT FROM NEW.user_id THEN
    INSERT INTO public.community_notifications (user_id, actor_id, type, post_id, payload)
    VALUES (
      post_author,
      NEW.user_id,
      'reaction_on_post',
      NEW.post_id,
      jsonb_build_object('reaction_type', NEW.reaction_type)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_community_notify_on_reaction ON public.community_reactions;
CREATE TRIGGER tr_community_notify_on_reaction
  AFTER INSERT ON public.community_reactions
  FOR EACH ROW EXECUTE PROCEDURE public.community_notify_on_reaction();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.community_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

-- Categories
DROP POLICY IF EXISTS community_categories_select ON public.community_categories;
CREATE POLICY community_categories_select ON public.community_categories
  FOR SELECT USING (public.community_can_access());

DROP POLICY IF EXISTS community_categories_admin ON public.community_categories;
CREATE POLICY community_categories_admin ON public.community_categories
  FOR ALL USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- Posts
DROP POLICY IF EXISTS community_posts_select ON public.community_posts;
CREATE POLICY community_posts_select ON public.community_posts
  FOR SELECT USING (
    public.community_can_access()
    AND (deleted_at IS NULL OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_posts_insert ON public.community_posts;
CREATE POLICY community_posts_insert ON public.community_posts
  FOR INSERT WITH CHECK (
    public.community_can_access()
    AND author_id = auth.uid()
  );

DROP POLICY IF EXISTS community_posts_update ON public.community_posts;
CREATE POLICY community_posts_update ON public.community_posts
  FOR UPDATE USING (
    public.community_can_access()
    AND (author_id = auth.uid() OR public.is_admin_user())
  )
  WITH CHECK (
    public.community_can_access()
    AND (author_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_posts_delete ON public.community_posts;
CREATE POLICY community_posts_delete ON public.community_posts
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_access() AND author_id = auth.uid())
  );

-- Comments
DROP POLICY IF EXISTS community_comments_select ON public.community_comments;
CREATE POLICY community_comments_select ON public.community_comments
  FOR SELECT USING (
    public.community_can_access()
    AND (deleted_at IS NULL OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_comments_insert ON public.community_comments;
CREATE POLICY community_comments_insert ON public.community_comments
  FOR INSERT WITH CHECK (
    public.community_can_access()
    AND author_id = auth.uid()
  );

DROP POLICY IF EXISTS community_comments_update ON public.community_comments;
CREATE POLICY community_comments_update ON public.community_comments
  FOR UPDATE USING (
    public.community_can_access()
    AND (author_id = auth.uid() OR public.is_admin_user())
  )
  WITH CHECK (
    public.community_can_access()
    AND (author_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_comments_delete ON public.community_comments;
CREATE POLICY community_comments_delete ON public.community_comments
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_access() AND author_id = auth.uid())
  );

-- Reactions
DROP POLICY IF EXISTS community_reactions_select ON public.community_reactions;
CREATE POLICY community_reactions_select ON public.community_reactions
  FOR SELECT USING (public.community_can_access());

DROP POLICY IF EXISTS community_reactions_insert ON public.community_reactions;
CREATE POLICY community_reactions_insert ON public.community_reactions
  FOR INSERT WITH CHECK (
    public.community_can_access()
    AND user_id = auth.uid()
  );

DROP POLICY IF EXISTS community_reactions_update ON public.community_reactions;
CREATE POLICY community_reactions_update ON public.community_reactions
  FOR UPDATE USING (
    public.community_can_access()
    AND (user_id = auth.uid() OR public.is_admin_user())
  )
  WITH CHECK (
    public.community_can_access()
    AND (user_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_reactions_delete ON public.community_reactions;
CREATE POLICY community_reactions_delete ON public.community_reactions
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_access() AND user_id = auth.uid())
  );

-- Notifications
DROP POLICY IF EXISTS community_notifications_select ON public.community_notifications;
CREATE POLICY community_notifications_select ON public.community_notifications
  FOR SELECT USING (
    user_id = auth.uid() OR public.is_admin_user()
  );

DROP POLICY IF EXISTS community_notifications_update ON public.community_notifications;
CREATE POLICY community_notifications_update ON public.community_notifications
  FOR UPDATE USING (
    user_id = auth.uid() OR public.is_admin_user()
  )
  WITH CHECK (
    user_id = auth.uid() OR public.is_admin_user()
  );

DROP POLICY IF EXISTS community_notifications_insert ON public.community_notifications;
CREATE POLICY community_notifications_insert ON public.community_notifications
  FOR INSERT WITH CHECK (
    public.is_admin_user()
    OR (
      public.community_can_access()
      AND actor_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS community_notifications_delete ON public.community_notifications;
CREATE POLICY community_notifications_delete ON public.community_notifications
  FOR DELETE USING (
    user_id = auth.uid() OR public.is_admin_user()
  );

-- Reports
DROP POLICY IF EXISTS community_reports_select ON public.community_reports;
CREATE POLICY community_reports_select ON public.community_reports
  FOR SELECT USING (
    reporter_id = auth.uid() OR public.is_admin_user()
  );

DROP POLICY IF EXISTS community_reports_insert ON public.community_reports;
CREATE POLICY community_reports_insert ON public.community_reports
  FOR INSERT WITH CHECK (
    public.community_can_access()
    AND reporter_id = auth.uid()
  );

DROP POLICY IF EXISTS community_reports_admin ON public.community_reports;
CREATE POLICY community_reports_admin ON public.community_reports
  FOR UPDATE USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS community_reports_admin_delete ON public.community_reports;
CREATE POLICY community_reports_admin_delete ON public.community_reports
  FOR DELETE USING (public.is_admin_user());

-- -----------------------------------------------------------------------------
-- Seed categorías (idempotente por slug)
-- -----------------------------------------------------------------------------
INSERT INTO public.community_categories (slug, sort_order, active)
VALUES
  ('aportes-tecnicos', 10, true),
  ('preguntas-tecnicas', 20, true),
  ('nutricion-vegetal', 30, true),
  ('fertirriego', 40, true),
  ('fisiologia-vegetal', 50, true),
  ('suelos-calidad-agua', 60, true),
  ('experiencias-campo', 70, true),
  ('investigacion', 80, true),
  ('otros', 90, true)
ON CONFLICT (slug) DO UPDATE
SET sort_order = EXCLUDED.sort_order,
    active = EXCLUDED.active;

-- -----------------------------------------------------------------------------
-- Grants (rol authenticated de Supabase)
-- -----------------------------------------------------------------------------
GRANT SELECT ON public.community_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_comments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_reports TO authenticated;

GRANT ALL ON public.community_categories TO service_role;
GRANT ALL ON public.community_posts TO service_role;
GRANT ALL ON public.community_comments TO service_role;
GRANT ALL ON public.community_reactions TO service_role;
GRANT ALL ON public.community_notifications TO service_role;
GRANT ALL ON public.community_reports TO service_role;

-- Admin gestiona categorías también vía policy ALL
GRANT INSERT, UPDATE, DELETE ON public.community_categories TO authenticated;
