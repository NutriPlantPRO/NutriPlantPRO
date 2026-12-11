/**
 * Vista pública SEO de un post de Community PRO.
 * URL: /community/p/:id  →  /.netlify/functions/community-post?id=:id
 *
 * Env: SUPABASE_URL + SUPABASE_ANON_KEY (o SERVICE_ROLE_KEY).
 * Solo lectura; sin email de autor.
 */

const SITE = 'https://nutriplantpro.com';
const OG_IMAGE = SITE + '/assets/pwa-icon-512.png?v=20260815r';
const LOGO = SITE + '/assets/community-pro-logo.png';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainExcerpt(body, max) {
  var t = String(body || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).trim() + '…';
}

function formatDate(iso) {
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'America/Mexico_City'
    });
  } catch (e) {
    return '';
  }
}

function formatDateTime(iso) {
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('es-MX', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Mexico_City'
    });
  } catch (e) {
    return '';
  }
}

/** Escape + saltos de línea; soporta **negrita** simple del muro. */
function bodyToHtml(text) {
  var safe = escapeHtml(text).replace(/\n/g, '<br>\n');
  return safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

async function fetchJson(url, key) {
  var res = await fetch(url, {
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      Accept: 'application/json'
    }
  });
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch (e) {
    return null;
  }
}

function renderCommentsSection(comments, postId) {
  var list = Array.isArray(comments) ? comments : [];
  var pid = String(postId || (list[0] && list[0].post_id) || '');
  var loginHref =
    '/login.html?from=community&return=' + encodeURIComponent('/community/p/' + pid);
  var count = list.length;
  var headingKey = count === 0 ? 'comments_0' : count === 1 ? 'comments_1' : 'comments_n';
  var headingFallback =
    count === 0
      ? 'Comentarios de esta publicación'
      : count === 1
        ? '1 comentario en esta publicación'
        : count + ' comentarios en esta publicación';

  var items = '';
  if (count === 0) {
    items =
      '<p class="cp-comments-empty" data-cp-i18n="comments_empty">' +
      'Aún no hay comentarios en esta publicación. Sé el primero en participar desde Community PRO.' +
      '</p>';
  } else {
    items = list
      .map(function (c, idx) {
        var cid = String(c.id || 'c' + idx);
        var name = escapeHtml(String(c.author_display_name || 'Usuario').trim());
        var when = formatDateTime(c.created_at);
        var rawBody = String(c.body || '');
        var body = bodyToHtml(rawBody);
        var replyClass = c.parent_id ? ' cp-comment--reply' : '';
        var targetId = 'cpCommentBody-' + cid.replace(/[^a-zA-Z0-9_-]/g, '');
        return (
          '<li class="cp-comment' +
          replyClass +
          '" data-comment-id="' +
          escapeHtml(cid) +
          '" data-author-id="' +
          escapeHtml(String(c.author_id || '')) +
          '" data-post-id="' +
          escapeHtml(pid) +
          '">' +
          '<div class="cp-comment-bubble">' +
          '<div class="cp-comment-meta">' +
          '<span class="cp-comment-author">' +
          name +
          '</span>' +
          (when
            ? '<time datetime="' +
              escapeHtml(c.created_at) +
              '">' +
              escapeHtml(when) +
              '</time>'
            : '') +
          '</div>' +
          '<div class="cp-comment-body" id="' +
          escapeHtml(targetId) +
          '" data-original="' +
          escapeHtml(rawBody) +
          '">' +
          body +
          '</div>' +
          '<div class="cp-comment-tools">' +
          '<button type="button" class="cp-translate" data-np-translate' +
          ' data-translate-target="#' +
          escapeHtml(targetId) +
          '" data-original="' +
          escapeHtml(rawBody) +
          '" data-label-translate="Traducir" data-label-original="Ver original"' +
          ' data-label-loading="Traduciendo…" data-label-error="No se pudo traducir.">Traducir</button>' +
          '</div>' +
          '</div>' +
          '</li>'
        );
      })
      .join('\n');
    items = '<ul class="cp-comments-list">' + items + '</ul>';
  }

  return (
    '<section class="cp-comments" id="cpComments" aria-label="Comentarios de esta publicación" data-cp-i18n-aria="comments_0">' +
    '<h2 class="cp-comments-title" data-cp-i18n="' +
    headingKey +
    '"' +
    (count > 1 ? ' data-cp-i18n-n="' + count + '"' : '') +
    '>' +
    escapeHtml(headingFallback) +
    '</h2>' +
    items +
    '<div class="cp-comment-compose" id="cpCommentCompose" data-post-id="' +
    escapeHtml(pid) +
    '">' +
    '<p class="cp-comments-cta" data-cp-i18n="comments_cta">Para responder a esta publicación, entra con tu cuenta NutriPlant PRO.</p>' +
    '<a class="cp-btn" href="' +
    escapeHtml(loginHref) +
    '" data-cp-i18n="comments_btn">Comentar en Community PRO</a>' +
    '</div>' +
    '</section>'
  );
}

function htmlPage(opts) {
  var status = opts.status || 200;
  var robots = opts.robots || 'index, follow';
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': status === 200 ? 'public, max-age=300' : 'public, max-age=60',
      'X-Robots-Tag': robots
    },
    body: opts.body
  };
}

function notFoundPage() {
  return htmlPage({
    status: 404,
    robots: 'noindex',
    body:
      '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>Publicación no encontrada — Community PRO</title>' +
      '<meta name="robots" content="noindex">' +
      '<link rel="stylesheet" href="/community/assets/community-public.css?v=20261210webComment">' +
      '</head><body class="cp-body"><div class="cp-shell">' +
      '<header class="cp-header"><a class="cp-brand" href="/community/">' +
      '<img src="' +
      LOGO +
      '" alt="Community PRO" height="56"></a></header>' +
      '<main class="cp-main"><p class="cp-empty">Esta publicación no existe o ya no está disponible.</p>' +
      '<p><a href="/community/">← Volver a Community PRO</a></p></main></div></body></html>'
  });
}

function extractPostId(event) {
  var params = (event && event.queryStringParameters) || {};
  var id = String(params.id || params.splat || '').trim();
  if (id.indexOf('/') !== -1) id = id.split('/').pop();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return id;
  }
  var path = String((event && (event.path || event.rawPath)) || '');
  var m = path.match(
    /\/community\/p\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  if (m) return m[1];
  m = path.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return m ? m[1] : '';
}

exports.handler = async function (event) {
  var id = extractPostId(event);
  if (!id) {
    return notFoundPage();
  }

  var supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  var key =
    (process.env.SUPABASE_ANON_KEY || '').trim() ||
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !key) {
    return htmlPage({
      status: 503,
      robots: 'noindex',
      body: '<!DOCTYPE html><html lang="es"><body><p>Community PRO temporalmente no disponible.</p></body></html>'
    });
  }

  var postUrl =
    supabaseUrl +
    '/rest/v1/community_posts?select=id,author_id,title,body,author_display_name,author_location,crop_tag,category_id,is_official,created_at,deleted_at&id=eq.' +
    encodeURIComponent(id) +
    '&deleted_at=is.null&limit=1';

  var commentsUrl =
    supabaseUrl +
    '/rest/v1/community_comments?select=id,post_id,author_id,author_display_name,parent_id,body,created_at&post_id=eq.' +
    encodeURIComponent(id) +
    '&deleted_at=is.null&order=created_at.asc&limit=80';

  var rows;
  var comments;
  try {
    var packed = await Promise.all([fetchJson(postUrl, key), fetchJson(commentsUrl, key)]);
    rows = packed[0];
    comments = packed[1];
  } catch (e) {
    return htmlPage({
      status: 502,
      robots: 'noindex',
      body: '<!DOCTYPE html><html lang="es"><body><p>No se pudo cargar la publicación.</p></body></html>'
    });
  }

  if (!rows) {
    return notFoundPage();
  }

  var post = Array.isArray(rows) && rows[0] ? rows[0] : null;
  if (!post || post.deleted_at) return notFoundPage();

  var title = String(post.title || 'Community PRO').trim();
  var bodyText = String(post.body || '');
  var author = String(post.author_display_name || 'Usuario').trim();
  var when = formatDate(post.created_at);
  var pageUrl = SITE + '/community/p/' + id;
  var description = plainExcerpt(bodyText, 160);
  var bodyHtml = bodyToHtml(bodyText);
  var official = post.is_official
    ? '<span class="cp-badge notranslate" translate="no">NutriPlant PRO</span>'
    : '';
  var crop = post.crop_tag
    ? '<span class="cp-chip">' + escapeHtml(post.crop_tag) + '</span>'
    : '';
  var loc = post.author_location
    ? '<span class="cp-meta-loc">' + escapeHtml(post.author_location) + '</span>'
    : '';
  var commentsHtml = renderCommentsSection(Array.isArray(comments) ? comments : [], id);

  var jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description: description,
    datePublished: post.created_at,
    author: { '@type': 'Person', name: author },
    publisher: {
      '@type': 'Organization',
      name: 'NutriPlant PRO',
      url: SITE,
      logo: SITE + '/assets/pwa-icon-512.png'
    },
    mainEntityOfPage: pageUrl,
    inLanguage: 'es',
    commentCount: Array.isArray(comments) ? comments.length : 0
  };

  var html =
    '<!DOCTYPE html>\n<html lang="es">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' +
    escapeHtml(title) +
    ' — Community PRO</title>\n' +
    '<meta name="description" content="' +
    escapeHtml(description) +
    '">\n' +
    '<link rel="canonical" href="' +
    escapeHtml(pageUrl) +
    '">\n' +
    '<meta name="robots" content="index, follow">\n' +
    '<meta property="og:type" content="article">\n' +
    '<meta property="og:site_name" content="Community PRO by NutriPlant PRO">\n' +
    '<meta property="og:title" content="' +
    escapeHtml(title) +
    '">\n' +
    '<meta property="og:description" content="' +
    escapeHtml(description) +
    '">\n' +
    '<meta property="og:url" content="' +
    escapeHtml(pageUrl) +
    '">\n' +
    '<meta property="og:image" content="' +
    OG_IMAGE +
    '">\n' +
    '<meta name="twitter:card" content="summary">\n' +
    '<meta name="twitter:title" content="' +
    escapeHtml(title) +
    '">\n' +
    '<meta name="twitter:description" content="' +
    escapeHtml(description) +
    '">\n' +
    '<link rel="icon" type="image/png" href="' +
    OG_IMAGE +
    '">\n' +
    '<link rel="stylesheet" href="/community/assets/community-public.css?v=20261210webEdit">\n' +
    '<script type="application/ld+json">' +
    JSON.stringify(jsonLd).replace(/</g, '\\u003c') +
    '</script>\n' +
    '</head>\n<body class="cp-body">\n' +
    '<div class="cp-shell">\n' +
    '<header class="cp-header">\n' +
    '<div class="cp-header-top">' +
    '<a class="cp-brand notranslate" translate="no" href="/community/">' +
    '<img src="' +
    LOGO +
    '" alt="Community PRO by NutriPlant PRO" height="56" width="220">' +
    '</a>\n' +
    '<nav class="cp-nav cp-nav--top" aria-label="Enlaces principales">' +
    '<a href="/manual-tecnico/index.html" data-cp-i18n="nav_manual">Manual técnico</a>' +
    '<a class="cp-nav-home notranslate" translate="no" href="/login.html">NutriPlant PRO</a>' +
    '</nav>' +
    '</div>\n' +
    '<nav class="cp-nav cp-nav--bottom" data-cp-i18n-aria="nav_all">' +
    '<a class="cp-nav-all" href="/community/" data-cp-i18n="nav_all" title="Todas las publicaciones">Todas las publicaciones</a>' +
    '<a class="cp-nav-cta" href="/login.html?from=community" data-cp-i18n="nav_join">Participar</a>' +
    '</nav>\n' +
    '</header>\n' +
    '<main class="cp-main cp-article">\n' +
    '<p class="cp-kicker notranslate" translate="no">Community PRO</p>\n' +
    '<h1>' +
    escapeHtml(title) +
    '</h1>\n' +
    '<div class="cp-byline">' +
    official +
    '<span>' +
    escapeHtml(author) +
    '</span>' +
    (when ? '<time datetime="' + escapeHtml(post.created_at) + '">' + escapeHtml(when) + '</time>' : '') +
    loc +
    crop +
    '</div>\n' +
    '<div class="cp-post-stack" id="cpPostStack" data-post-id="' +
    escapeHtml(id) +
    '" data-author-id="' +
    escapeHtml(String(post.author_id || '')) +
    '" data-title="' +
    escapeHtml(title) +
    '" data-body="' +
    escapeHtml(bodyText) +
    '" data-category-id="' +
    escapeHtml(String(post.category_id || '')) +
    '" data-crop="' +
    escapeHtml(String(post.crop_tag || '')) +
    '">' +
    '<article class="cp-body-text" id="cpPostBody">' +
    bodyHtml +
    '</article>\n' +
    '<div class="cp-post-tools">' +
    '<a class="cp-back-all" href="/community/" data-cp-i18n="nav_all_back">← Ir a todas las publicaciones</a>' +
    '<button type="button" class="cp-translate" data-np-translate' +
    ' data-translate-target="#cpPostBody" data-original="' +
    escapeHtml(bodyText) +
    '" data-label-translate="Traducir" data-label-original="Ver original"' +
    ' data-label-loading="Traduciendo…" data-label-error="No se pudo traducir.">Traducir</button>' +
    '</div>\n' +
    commentsHtml +
    '</div>\n' +
    '<aside class="cp-cta">' +
    '<p data-cp-i18n="cta_body">¿Quieres comentar o publicar? Entra a Community PRO con tu cuenta NutriPlant PRO.</p>' +
    '<a class="cp-btn" href="/login.html?from=community&return=' +
    encodeURIComponent('/community/p/' + id) +
    '" data-cp-i18n="cta_btn">Abrir NutriPlant / Community PRO</a>' +
    '</aside>\n' +
    '</main>\n' +
    '<footer class="cp-footer">' +
    '<a class="cp-footer-home" href="/login.html?from=community&return=' +
    encodeURIComponent('/community/p/' + id) +
    '" data-cp-i18n="footer_home">← Ir a NutriPlant PRO</a>' +
    '<span class="cp-footer-sep">·</span>' +
    '<a href="/community/" data-cp-i18n="nav_all">Todas las publicaciones</a>' +
    '<span class="cp-footer-sep">·</span>' +
    '<a href="/manual-tecnico/index.html" data-cp-i18n="nav_manual">Manual técnico</a>' +
    '</footer>\n' +
    '</div>\n' +
    '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>\n' +
    '<script src="/supabase-config.js"></script>\n' +
    '<script src="/community/assets/community-public-i18n.js?v=20261210webEdit"></script>\n' +
    '<script src="/community/assets/community-translate-ui.js?v=20261210pubI18n"></script>\n' +
    '<script src="/community/assets/community-public-comment.js?v=20261210webEdit"></script>\n' +
    '</body>\n</html>';

  return htmlPage({ status: 200, body: html });
};
