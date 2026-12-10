/**
 * Sitemap dinámico de posts Community PRO.
 * URL: /api/community-sitemap
 * Env: SUPABASE_URL + SUPABASE_ANON_KEY | SUPABASE_SERVICE_ROLE_KEY
 */

const SITE = 'https://nutriplantpro.com';
const MAX_URLS = 5000;

function xmlEscape(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isoDate(iso) {
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    return d.toISOString().slice(0, 10);
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

exports.handler = async function () {
  var supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  var key =
    (process.env.SUPABASE_ANON_KEY || '').trim() ||
    (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  var urls = [
    { loc: SITE + '/community/', lastmod: isoDate(new Date().toISOString()), priority: '0.9' }
  ];

  if (supabaseUrl && key) {
    try {
      var endpoint =
        supabaseUrl +
        '/rest/v1/community_posts?select=id,updated_at,created_at&deleted_at=is.null&order=created_at.desc&limit=' +
        MAX_URLS;
      var res = await fetch(endpoint, {
        headers: {
          apikey: key,
          Authorization: 'Bearer ' + key,
          Accept: 'application/json'
        }
      });
      if (res.ok) {
        var rows = await res.json();
        if (Array.isArray(rows)) {
          rows.forEach(function (r) {
            if (!r || !r.id) return;
            urls.push({
              loc: SITE + '/community/p/' + r.id,
              lastmod: isoDate(r.updated_at || r.created_at),
              priority: '0.7'
            });
          });
        }
      }
    } catch (e) {
      console.warn('[community-sitemap]', e && e.message);
    }
  }

  var body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map(function (u) {
        return (
          '  <url>\n' +
          '    <loc>' +
          xmlEscape(u.loc) +
          '</loc>\n' +
          '    <lastmod>' +
          xmlEscape(u.lastmod) +
          '</lastmod>\n' +
          '    <changefreq>weekly</changefreq>\n' +
          '    <priority>' +
          u.priority +
          '</priority>\n' +
          '  </url>'
        );
      })
      .join('\n') +
    '\n</urlset>\n';

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600'
    },
    body: body
  };
};
