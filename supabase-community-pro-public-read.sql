-- Community PRO — lectura pública + escritura con cuenta (Fase login FAB / M2)
-- Fecha: 2026-12-10
-- Ejecutar en Supabase SQL Editor sobre la BD que ya tiene supabase-community-pro.sql
--
-- Regla producto:
--   SELECT feed: cualquiera (anon + authenticated)
--   INSERT/UPDATE/DELETE: cualquier usuario autenticado (auth.uid()), no exige suscripción activa
--   Dashboard PRO: sin cambio (sigue gated en la app por PayPal)

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.community_can_write()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT auth.uid() IS NOT NULL;
$$;

-- community_can_access() se mantiene (suscriptor) por si otras piezas lo usan;
-- las policies de muro pasan a lectura pública / escritura con cuenta.

-- -----------------------------------------------------------------------------
-- SELECT público (posts no borrados; categorías activas)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS community_categories_select ON public.community_categories;
CREATE POLICY community_categories_select ON public.community_categories
  FOR SELECT USING (active = true OR public.is_admin_user());

DROP POLICY IF EXISTS community_posts_select ON public.community_posts;
CREATE POLICY community_posts_select ON public.community_posts
  FOR SELECT USING (
    deleted_at IS NULL OR public.is_admin_user()
  );

DROP POLICY IF EXISTS community_comments_select ON public.community_comments;
CREATE POLICY community_comments_select ON public.community_comments
  FOR SELECT USING (
    deleted_at IS NULL OR public.is_admin_user()
  );

DROP POLICY IF EXISTS community_reactions_select ON public.community_reactions;
CREATE POLICY community_reactions_select ON public.community_reactions
  FOR SELECT USING (true);

-- -----------------------------------------------------------------------------
-- Escritura: cuenta autenticada (pending OK)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS community_posts_insert ON public.community_posts;
CREATE POLICY community_posts_insert ON public.community_posts
  FOR INSERT WITH CHECK (
    public.community_can_write()
    AND author_id = auth.uid()
  );

DROP POLICY IF EXISTS community_posts_update ON public.community_posts;
CREATE POLICY community_posts_update ON public.community_posts
  FOR UPDATE USING (
    public.community_can_write()
    AND (author_id = auth.uid() OR public.is_admin_user())
  )
  WITH CHECK (
    public.community_can_write()
    AND (author_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_posts_delete ON public.community_posts;
CREATE POLICY community_posts_delete ON public.community_posts
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_write() AND author_id = auth.uid())
  );

DROP POLICY IF EXISTS community_comments_insert ON public.community_comments;
CREATE POLICY community_comments_insert ON public.community_comments
  FOR INSERT WITH CHECK (
    public.community_can_write()
    AND author_id = auth.uid()
  );

DROP POLICY IF EXISTS community_comments_update ON public.community_comments;
CREATE POLICY community_comments_update ON public.community_comments
  FOR UPDATE USING (
    public.community_can_write()
    AND (author_id = auth.uid() OR public.is_admin_user())
  )
  WITH CHECK (
    public.community_can_write()
    AND (author_id = auth.uid() OR public.is_admin_user())
  );

DROP POLICY IF EXISTS community_comments_delete ON public.community_comments;
CREATE POLICY community_comments_delete ON public.community_comments
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_write() AND author_id = auth.uid())
  );

DROP POLICY IF EXISTS community_reactions_insert ON public.community_reactions;
CREATE POLICY community_reactions_insert ON public.community_reactions
  FOR INSERT WITH CHECK (
    public.community_can_write()
    AND user_id = auth.uid()
  );

DROP POLICY IF EXISTS community_reactions_update ON public.community_reactions;
CREATE POLICY community_reactions_update ON public.community_reactions
  FOR UPDATE USING (
    public.community_can_write()
    AND user_id = auth.uid()
  )
  WITH CHECK (
    public.community_can_write()
    AND user_id = auth.uid()
  );

DROP POLICY IF EXISTS community_reactions_delete ON public.community_reactions;
CREATE POLICY community_reactions_delete ON public.community_reactions
  FOR DELETE USING (
    public.is_admin_user()
    OR (public.community_can_write() AND user_id = auth.uid())
  );

-- -----------------------------------------------------------------------------
-- Grants anon (lectura)
-- -----------------------------------------------------------------------------
GRANT SELECT ON public.community_categories TO anon;
GRANT SELECT ON public.community_posts TO anon;
GRANT SELECT ON public.community_comments TO anon;
GRANT SELECT ON public.community_reactions TO anon;
