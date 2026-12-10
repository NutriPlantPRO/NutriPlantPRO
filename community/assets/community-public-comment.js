/**
 * Comentar en la página pública del post si hay sesión NutriPlant.
 * Misma cuenta / RLS que el overlay Community PRO.
 */
(function () {
  'use strict';

  function t(key, fallback) {
    if (window.CpPublicI18n && typeof window.CpPublicI18n.t === 'function') {
      var v = window.CpPublicI18n.t(key);
      if (v && v !== key) return v;
    }
    return fallback != null ? fallback : key;
  }

  function getClient() {
    if (typeof window.getSupabaseClient === 'function') return window.getSupabaseClient();
    return null;
  }

  function readSessionUser() {
    try {
      var raw = localStorage.getItem('np_user');
      if (!raw) return null;
      var u = JSON.parse(raw);
      var id = (u && (u.userId || u.id || u.user_id)) || localStorage.getItem('nutriplant_user_id');
      if (!id) return null;
      var name = (u && u.name) || '';
      var email = (u && u.email) || '';
      try {
        var pr = localStorage.getItem('nutriplant_user_' + id);
        if (pr) {
          var profile = JSON.parse(pr);
          if (profile) {
            name = name || profile.name || '';
            email = email || profile.email || '';
          }
        }
      } catch (e2) {}
      return {
        id: id,
        name: name || (email ? String(email).split('@')[0] : '') || 'Usuario',
        email: email
      };
    } catch (e) {
      return null;
    }
  }

  function loginUrl(postId) {
    var ret = '/community/p/' + encodeURIComponent(postId);
    return '/login.html?from=community&return=' + encodeURIComponent(ret);
  }

  function mountGuest(slot, postId) {
    slot.innerHTML =
      '<p class="cp-comments-cta">' +
      t(
        'comments_cta',
        'Para responder a esta publicación, entra con tu cuenta NutriPlant PRO.'
      ) +
      '</p>' +
      '<a class="cp-btn" href="' +
      loginUrl(postId) +
      '">' +
      t('comments_btn', 'Comentar en Community PRO') +
      '</a>';
  }

  function mountForm(slot, postId, user) {
    slot.innerHTML =
      '<div class="cp-public-comment-form">' +
      '<p class="cp-public-comment-as">' +
      t('comments_as', 'Comentando como') +
      ' <strong>' +
      String(user.name || 'Usuario')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;') +
      '</strong></p>' +
      '<textarea id="cpPublicCommentBody" rows="3" maxlength="5000" placeholder="' +
      t('comments_ph', 'Escribe un comentario…') +
      '"></textarea>' +
      '<div class="cp-public-comment-actions">' +
      '<button type="button" class="cp-btn" id="cpPublicCommentSend">' +
      t('comments_send', 'Publicar comentario') +
      '</button>' +
      '</div>' +
      '<p class="cp-public-comment-msg" id="cpPublicCommentMsg" hidden></p>' +
      '</div>';

    var ta = document.getElementById('cpPublicCommentBody');
    var btn = document.getElementById('cpPublicCommentSend');
    var msg = document.getElementById('cpPublicCommentMsg');
    if (!btn || !ta) return;

    btn.addEventListener('click', async function () {
      var body = String(ta.value || '').trim();
      if (!body) {
        if (msg) {
          msg.hidden = false;
          msg.textContent = t('comments_empty', 'Escribe un comentario antes de publicar.');
        }
        return;
      }
      var client = getClient();
      if (!client) {
        if (msg) {
          msg.hidden = false;
          msg.textContent = t('no_cloud', 'No hay conexión con la nube.');
        }
        return;
      }
      btn.disabled = true;
      if (msg) {
        msg.hidden = false;
        msg.textContent = t('comments_sending', 'Publicando…');
      }
      try {
        var res = await client.from('community_comments').insert({
          post_id: postId,
          author_id: user.id,
          author_display_name: user.name || 'Usuario',
          body: body
        });
        if (res.error) throw new Error(res.error.message || 'error');
        location.reload();
      } catch (err) {
        btn.disabled = false;
        if (msg) {
          msg.hidden = false;
          msg.textContent =
            (err && err.message) || t('comments_error', 'No se pudo publicar el comentario.');
        }
      }
    });
  }

  function init() {
    var slot = document.getElementById('cpCommentCompose');
    if (!slot) return;
    var postId = slot.getAttribute('data-post-id') || '';
    if (!postId) return;
    var user = readSessionUser();
    if (user && user.id) mountForm(slot, postId, user);
    else mountGuest(slot, postId);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
