/**
 * Comentar + editar/eliminar (autor o admin) en la página pública del post.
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

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getClient() {
    if (typeof window.getSupabaseClient === 'function') return window.getSupabaseClient();
    return null;
  }

  function sameId(a, b) {
    if (!a || !b) return false;
    return String(a).toLowerCase() === String(b).toLowerCase();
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
      var isAdmin =
        !!(u && (u.isAdmin === true || u.is_admin === true)) ||
        String(email || '').toLowerCase() === 'admin@nutriplantpro.com';
      try {
        var pr = localStorage.getItem('nutriplant_user_' + id);
        if (pr) {
          var profile = JSON.parse(pr);
          if (profile) {
            name = name || profile.name || '';
            email = email || profile.email || '';
            if (profile.isAdmin === true || profile.is_admin === true) isAdmin = true;
            if (String(profile.email || '').toLowerCase() === 'admin@nutriplantpro.com') isAdmin = true;
          }
        }
      } catch (e2) {}
      return {
        id: id,
        name: name || (email ? String(email).split('@')[0] : '') || 'Usuario',
        email: email,
        isAdmin: isAdmin
      };
    } catch (e) {
      return null;
    }
  }

  function canManage(user, authorId) {
    if (!user || !user.id) return false;
    return sameId(user.id, authorId) || !!user.isAdmin;
  }

  function loginUrl(postId) {
    var ret = '/community/p/' + encodeURIComponent(postId);
    return '/login.html?from=community&return=' + encodeURIComponent(ret);
  }

  function bodyToHtml(text) {
    return esc(text).replace(/\n/g, '<br>\n');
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
      esc(user.name || 'Usuario') +
      '</strong></p>' +
      '<textarea id="cpPublicCommentBody" rows="3" maxlength="5000" placeholder="' +
      esc(t('comments_ph', 'Escribe un comentario…')) +
      '"></textarea>' +
      '<div class="cp-public-comment-actions">' +
      '<button type="button" class="cp-btn" id="cpPublicCommentSend">' +
      esc(t('comments_send', 'Publicar comentario')) +
      '</button>' +
      '</div>' +
      '<p class="cp-public-comment-msg" id="cpPublicCommentMsg" hidden></p>' +
      '</div>';

    var ta = document.getElementById('cpPublicCommentBody');
    var btn = document.getElementById('cpPublicCommentSend');
    var msg = document.getElementById('cpPublicCommentMsg');
    if (!btn || !ta) return;

    btn.addEventListener('click', async function () {
      var body = String(ta.value || '').replace(/^\s+|\s+$/g, '');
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

  function wireCommentManage(user) {
    document.querySelectorAll('.cp-comment[data-comment-id][data-author-id]').forEach(function (li) {
      var commentId = li.getAttribute('data-comment-id');
      var authorId = li.getAttribute('data-author-id');
      var postId = li.getAttribute('data-post-id') || '';
      if (!canManage(user, authorId)) return;
      if (li.querySelector('.cp-manage-actions')) return;

      var bubble = li.querySelector('.cp-comment-bubble');
      if (!bubble) return;
      var meta = bubble.querySelector('.cp-comment-meta');
      var actions = document.createElement('div');
      actions.className = 'cp-manage-actions';
      actions.innerHTML =
        '<button type="button" class="cp-manage-btn" data-cp-edit-comment="' +
        esc(commentId) +
        '">' +
        esc(t('edit', 'Editar')) +
        '</button>' +
        '<button type="button" class="cp-manage-btn" data-cp-delete-comment="' +
        esc(commentId) +
        '">' +
        esc(t('delete', 'Eliminar')) +
        '</button>';
      if (meta) meta.appendChild(actions);
      else bubble.insertBefore(actions, bubble.firstChild);

      actions.addEventListener('click', function (ev) {
        var editBtn = ev.target.closest('[data-cp-edit-comment]');
        var delBtn = ev.target.closest('[data-cp-delete-comment]');
        if (editBtn) {
          startEditComment(li, commentId, postId);
          return;
        }
        if (delBtn) deleteComment(commentId, postId);
      });
    });
  }

  function startEditComment(li, commentId, postId) {
    var bodyEl = li.querySelector('.cp-comment-body');
    var tools = li.querySelector('.cp-comment-tools');
    var actions = li.querySelector('.cp-manage-actions');
    if (!bodyEl || bodyEl.getAttribute('data-editing') === '1') return;
    var original = bodyEl.getAttribute('data-original');
    if (original == null) {
      original = bodyEl.innerText || bodyEl.textContent || '';
      bodyEl.setAttribute('data-original', original);
    }
    bodyEl.setAttribute('data-editing', '1');
    if (tools) tools.hidden = true;
    if (actions) actions.hidden = true;

    var wrap = document.createElement('div');
    wrap.className = 'cp-inline-edit';
    wrap.innerHTML =
      '<textarea class="cp-inline-edit-ta" rows="5" maxlength="5000"></textarea>' +
      '<div class="cp-inline-edit-actions">' +
      '<button type="button" class="cp-manage-btn" data-cp-cancel>' +
      esc(t('cancel', 'Cancelar')) +
      '</button>' +
      '<button type="button" class="cp-btn cp-btn--small" data-cp-save>' +
      esc(t('save_edit', 'Guardar cambios')) +
      '</button>' +
      '</div>' +
      '<p class="cp-inline-edit-hint">' +
      esc(t('edit_hint', 'Enter = salto de renglón. Guarda con el botón.')) +
      '</p>';
    var ta = wrap.querySelector('textarea');
    ta.value = original;
    bodyEl.style.display = 'none';
    bodyEl.parentNode.insertBefore(wrap, bodyEl.nextSibling);
    try {
      ta.focus();
    } catch (e) {}

    wrap.querySelector('[data-cp-cancel]').addEventListener('click', function () {
      wrap.remove();
      bodyEl.style.display = '';
      bodyEl.removeAttribute('data-editing');
      if (tools) tools.hidden = false;
      if (actions) actions.hidden = false;
    });

    wrap.querySelector('[data-cp-save]').addEventListener('click', async function () {
      var next = String(ta.value || '').replace(/^\s+|\s+$/g, '');
      if (!next) {
        alert(t('comments_empty', 'Escribe un comentario antes de publicar.'));
        return;
      }
      var client = getClient();
      if (!client) {
        alert(t('no_cloud', 'No hay conexión con la nube.'));
        return;
      }
      var btn = wrap.querySelector('[data-cp-save]');
      btn.disabled = true;
      try {
        var res = await client
          .from('community_comments')
          .update({ body: next, updated_at: new Date().toISOString() })
          .eq('id', commentId);
        if (res.error) throw new Error(res.error.message || 'error');
        bodyEl.innerHTML = bodyToHtml(next);
        bodyEl.setAttribute('data-original', next);
        var tr = li.querySelector('[data-np-translate]');
        if (tr) tr.setAttribute('data-original', next);
        wrap.remove();
        bodyEl.style.display = '';
        bodyEl.removeAttribute('data-editing');
        if (tools) tools.hidden = false;
        if (actions) actions.hidden = false;
      } catch (err) {
        btn.disabled = false;
        alert((err && err.message) || t('edit_error', 'No se pudo guardar.'));
      }
    });
  }

  async function deleteComment(commentId, postId) {
    if (!confirm(t('confirm_delete_comment', '¿Eliminar este comentario?'))) return;
    var client = getClient();
    if (!client) {
      alert(t('no_cloud', 'No hay conexión con la nube.'));
      return;
    }
    try {
      var res = await client
        .from('community_comments')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', commentId);
      if (res.error) throw new Error(res.error.message || 'error');
      location.reload();
    } catch (err) {
      alert((err && err.message) || t('edit_error', 'No se pudo guardar.'));
    }
  }

  function wirePostManage(user, postId) {
    var stack = document.getElementById('cpPostStack');
    if (!stack) return;
    var authorId = stack.getAttribute('data-author-id') || '';
    if (!canManage(user, authorId)) return;
    if (document.getElementById('cpPostManage')) return;

    var tools = stack.querySelector('.cp-post-tools');
    var bar = document.createElement('div');
    bar.id = 'cpPostManage';
    bar.className = 'cp-manage-actions cp-manage-actions--post';
    bar.innerHTML =
      '<button type="button" class="cp-manage-btn" id="cpEditPost">' +
      esc(t('edit_post', 'Editar publicación')) +
      '</button>' +
      '<button type="button" class="cp-manage-btn" id="cpDeletePost">' +
      esc(t('delete_post', 'Eliminar publicación')) +
      '</button>';
    if (tools) tools.appendChild(bar);
    else stack.insertBefore(bar, stack.firstChild);

    document.getElementById('cpEditPost').addEventListener('click', function () {
      startEditPost(stack, postId);
    });
    document.getElementById('cpDeletePost').addEventListener('click', async function () {
      if (!confirm(t('confirm_delete_post', '¿Eliminar esta publicación?'))) return;
      var client = getClient();
      if (!client) {
        alert(t('no_cloud', 'No hay conexión con la nube.'));
        return;
      }
      try {
        var res = await client
          .from('community_posts')
          .update({ deleted_at: new Date().toISOString() })
          .eq('id', postId);
        if (res.error) throw new Error(res.error.message || 'error');
        location.href = '/community/';
      } catch (err) {
        alert((err && err.message) || t('edit_error', 'No se pudo guardar.'));
      }
    });
  }

  function startEditPost(stack, postId) {
    if (stack.getAttribute('data-editing') === '1') return;
    var titleEl = document.querySelector('.cp-article h1');
    var bodyEl = document.getElementById('cpPostBody');
    var tools = stack.querySelector('.cp-post-tools');
    if (!titleEl || !bodyEl) return;
    stack.setAttribute('data-editing', '1');
    var title0 = stack.getAttribute('data-title') || titleEl.textContent || '';
    var body0 = stack.getAttribute('data-body') || '';
    if (!body0) body0 = bodyEl.innerText || bodyEl.textContent || '';

    var form = document.createElement('div');
    form.className = 'cp-inline-edit cp-inline-edit--post';
    form.innerHTML =
      '<label class="cp-inline-edit-label">' +
      esc(t('edit_title', 'Título')) +
      '</label>' +
      '<input type="text" class="cp-inline-edit-title" maxlength="200" />' +
      '<label class="cp-inline-edit-label">' +
      esc(t('edit_body', 'Contenido')) +
      '</label>' +
      '<textarea class="cp-inline-edit-ta" rows="10" maxlength="12000"></textarea>' +
      '<div class="cp-inline-edit-actions">' +
      '<button type="button" class="cp-manage-btn" data-cp-cancel>' +
      esc(t('cancel', 'Cancelar')) +
      '</button>' +
      '<button type="button" class="cp-btn cp-btn--small" data-cp-save>' +
      esc(t('save_edit', 'Guardar cambios')) +
      '</button>' +
      '</div>';

    var titleInput = form.querySelector('.cp-inline-edit-title');
    var ta = form.querySelector('textarea');
    titleInput.value = title0;
    ta.value = body0;

    titleEl.style.display = 'none';
    bodyEl.style.display = 'none';
    if (tools) tools.style.display = 'none';
    stack.insertBefore(form, stack.firstChild);

    form.querySelector('[data-cp-cancel]').addEventListener('click', function () {
      form.remove();
      titleEl.style.display = '';
      bodyEl.style.display = '';
      if (tools) tools.style.display = '';
      stack.removeAttribute('data-editing');
    });

    form.querySelector('[data-cp-save]').addEventListener('click', async function () {
      var nextTitle = String(titleInput.value || '').replace(/^\s+|\s+$/g, '');
      var nextBody = String(ta.value || '').replace(/^\s+|\s+$/g, '');
      if (!nextTitle || !nextBody) {
        alert(t('edit_required', 'Título y contenido son obligatorios.'));
        return;
      }
      var client = getClient();
      if (!client) {
        alert(t('no_cloud', 'No hay conexión con la nube.'));
        return;
      }
      var btn = form.querySelector('[data-cp-save]');
      btn.disabled = true;
      try {
        var patch = {
          title: nextTitle,
          body: nextBody,
          updated_at: new Date().toISOString()
        };
        var res = await client.from('community_posts').update(patch).eq('id', postId);
        if (res.error) throw new Error(res.error.message || 'error');
        location.reload();
      } catch (err) {
        btn.disabled = false;
        alert((err && err.message) || t('edit_error', 'No se pudo guardar.'));
      }
    });
  }

  function init() {
    var slot = document.getElementById('cpCommentCompose');
    var stack = document.getElementById('cpPostStack');
    var postId =
      (slot && slot.getAttribute('data-post-id')) ||
      (stack && stack.getAttribute('data-post-id')) ||
      '';
    var user = readSessionUser();
    if (slot && postId) {
      if (user && user.id) mountForm(slot, postId, user);
      else mountGuest(slot, postId);
    }
    if (user && user.id) {
      if (postId) wirePostManage(user, postId);
      wireCommentManage(user);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
