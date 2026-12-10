'use strict';

/**
 * Community PRO — tools MCP de solo lectura (públicas).
 * Lectura alineada con el muro web: no exige suscriptor.
 * Spec: docs/COMUNIDAD-PRO-PLAN.md + docs/COMMUNITY-PRO-LOGIN-FAB.md §12
 */

const { createClient } = require('@supabase/supabase-js');

const SITE = 'https://nutriplantpro.com';
const DISCLAIMER =
  'Contenido de Community PRO: experiencias y opiniones de la comunidad. No son recomendaciones científicas validadas por NutriPlant PRO. Contrasta con tu criterio agronómico y con el Manual técnico. Fuente web: ' +
  SITE +
  '/community/';

function serviceClient() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Lectura pública del muro (anon OK). */
async function assertCommunityRead() {
  const supabase = serviceClient();
  if (!supabase) return { ok: false, error: 'Supabase no configurado.' };
  return { ok: true, supabase };
}

function mapPost(row, categorySlug) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    author: row.author_display_name,
    location: row.author_location || null,
    category: categorySlug || null,
    crop_tag: row.crop_tag || null,
    is_official: !!row.is_official,
    pinned: !!row.pinned,
    created_at: row.created_at,
    updated_at: row.updated_at || null,
    public_url: SITE + '/community/p/' + row.id,
    participate_hint:
      'Para comentar o publicar: nutriplantpro.com/login.html?from=community (misma cuenta NutriPlant; el dashboard pide PayPal aparte).'
  };
}

async function categoryMap(supabase) {
  const { data } = await supabase
    .from('community_categories')
    .select('id, slug')
    .eq('active', true);
  const map = {};
  (data || []).forEach((c) => {
    map[c.id] = c.slug;
  });
  return map;
}

async function getCommunityCategories(_user) {
  const gate = await assertCommunityRead();
  if (!gate.ok) return gate;
  const { data, error } = await gate.supabase
    .from('community_categories')
    .select('slug, sort_order')
    .eq('active', true)
    .order('sort_order', { ascending: true });
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    disclaimer: DISCLAIMER,
    categories: (data || []).map((c) => c.slug)
  };
}

async function getRecentCommunityPosts(_user, params) {
  const gate = await assertCommunityRead();
  if (!gate.ok) return gate;
  const limit = Math.min(Math.max(Number(params && params.limit) || 10, 1), 25);
  const cats = await categoryMap(gate.supabase);
  let q = gate.supabase
    .from('community_posts')
    .select(
      'id, author_display_name, author_location, title, body, category_id, crop_tag, is_official, pinned, created_at, updated_at'
    )
    .is('deleted_at', null)
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (params && params.category_slug) {
    const { data: cat } = await gate.supabase
      .from('community_categories')
      .select('id')
      .eq('slug', String(params.category_slug).trim())
      .maybeSingle();
    if (cat && cat.id) q = q.eq('category_id', cat.id);
  }
  if (params && params.crop_tag) {
    q = q.ilike('crop_tag', '%' + String(params.crop_tag).trim() + '%');
  }
  const { data, error } = await q;
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    disclaimer: DISCLAIMER,
    count: (data || []).length,
    posts: (data || []).map((r) => mapPost(r, cats[r.category_id]))
  };
}

async function searchCommunityPosts(_user, params) {
  const gate = await assertCommunityRead();
  if (!gate.ok) return gate;
  const qText = String((params && params.q) || '').trim();
  if (!qText) return { ok: false, error: 'Falta q (texto de búsqueda).' };
  const limit = Math.min(Math.max(Number(params && params.limit) || 15, 1), 30);
  const cats = await categoryMap(gate.supabase);
  const term = '%' + qText.replace(/%/g, '') + '%';
  let query = gate.supabase
    .from('community_posts')
    .select(
      'id, author_display_name, author_location, title, body, category_id, crop_tag, is_official, pinned, created_at, updated_at'
    )
    .is('deleted_at', null)
    .or('title.ilike.' + term + ',body.ilike.' + term + ',crop_tag.ilike.' + term)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (params && params.category_slug) {
    const { data: cat } = await gate.supabase
      .from('community_categories')
      .select('id')
      .eq('slug', String(params.category_slug).trim())
      .maybeSingle();
    if (cat && cat.id) query = query.eq('category_id', cat.id);
  }
  const { data, error } = await query;
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    disclaimer: DISCLAIMER,
    query: qText,
    count: (data || []).length,
    posts: (data || []).map((r) => mapPost(r, cats[r.category_id]))
  };
}

async function getCommunityPost(_user, params) {
  const gate = await assertCommunityRead();
  if (!gate.ok) return gate;
  const id = String((params && params.post_id) || '').trim();
  if (!id) return { ok: false, error: 'Falta post_id.' };
  const cats = await categoryMap(gate.supabase);
  const { data, error } = await gate.supabase
    .from('community_posts')
    .select(
      'id, author_display_name, author_location, title, body, category_id, crop_tag, is_official, pinned, created_at, updated_at'
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'Publicación no encontrada o eliminada.' };
  return {
    ok: true,
    disclaimer: DISCLAIMER,
    post: mapPost(data, cats[data.category_id])
  };
}

async function getCommunityComments(_user, params) {
  const gate = await assertCommunityRead();
  if (!gate.ok) return gate;
  const postId = String((params && params.post_id) || '').trim();
  if (!postId) return { ok: false, error: 'Falta post_id.' };
  const limit = Math.min(Math.max(Number(params && params.limit) || 30, 1), 80);
  const { data, error } = await gate.supabase
    .from('community_comments')
    .select('id, author_display_name, parent_id, body, created_at')
    .eq('post_id', postId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    disclaimer: DISCLAIMER,
    post_id: postId,
    count: (data || []).length,
    comments: (data || []).map((c) => ({
      id: c.id,
      author: c.author_display_name,
      parent_id: c.parent_id || null,
      body: c.body,
      created_at: c.created_at
    }))
  };
}

module.exports = {
  getCommunityCategories,
  getRecentCommunityPosts,
  searchCommunityPosts,
  getCommunityPost,
  getCommunityComments,
  DISCLAIMER
};
