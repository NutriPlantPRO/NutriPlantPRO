/**
 * NutriPlant PRO - Sincronización de proyectos con Supabase
 * Guarda y carga proyectos desde la nube para usuarios registrados en Supabase
 */
(function() {
  'use strict';

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function isSupabaseUser() {
    const userId = localStorage.getItem('nutriplant_user_id');
    return userId && UUID_REGEX.test(userId);
  }

  function getClient() {
    return (typeof window.getSupabaseClient === 'function' && window.getSupabaseClient()) || null;
  }

  var listFetchToken = 0;
  var activeListFetchAbort = null;

  function withTimeout(promise, ms) {
    return new Promise(function(resolve, reject) {
      var settled = false;
      var timer = setTimeout(function() {
        if (settled) return;
        settled = true;
        var err = new Error('TIMEOUT');
        err.code = 'TIMEOUT';
        reject(err);
      }, ms);
      Promise.resolve(promise).then(function(value) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      }, function(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function isAbortError(err) {
    if (!err) return false;
    var name = String(err.name || '');
    var msg = String(err.message || err.code || '').toLowerCase();
    return name === 'AbortError' || msg.indexOf('abort') !== -1 || err.code === 'ABORTED';
  }

  function abortActiveListFetch() {
    listFetchToken += 1;
    if (activeListFetchAbort) {
      try { activeListFetchAbort.abort(); } catch (e) {}
      activeListFetchAbort = null;
    }
  }

  async function awaitAuthSession(client) {
    var hasSession = false;
    for (var attempt = 0; attempt < 4; attempt++) {
      try {
        var sessionRes = await withTimeout(client.auth.getSession(), 5000);
        hasSession = !!(sessionRes && sessionRes.data && sessionRes.data.session);
      } catch (sessionErr) {
        hasSession = false;
      }
      if (hasSession) break;
      if (attempt < 3) {
        await new Promise(function(r) { setTimeout(r, 350); });
      }
    }
    return hasSession;
  }

  function normalizeDate(value) {
    if (!value) return 0;
    const ts = new Date(value).getTime();
    return Number.isFinite(ts) ? ts : 0;
  }

  function isSoftDeletedData(projectData) {
    if (!projectData || typeof projectData !== 'object') return false;
    return projectData._is_deleted === true || projectData.is_deleted === true || !!projectData.deleted_at;
  }

  function markProjectAsDeleted(projectData, meta) {
    const source = (projectData && typeof projectData === 'object') ? projectData : {};
    const nowIso = new Date().toISOString();
    const retentionDays = (meta && Number.isFinite(meta.retentionDays)) ? meta.retentionDays : 60;
    const deleteDate = new Date(nowIso);
    deleteDate.setDate(deleteDate.getDate() + retentionDays);
    return {
      ...source,
      _is_deleted: true,
      deleted_at: nowIso,
      deleted_by: (meta && meta.deletedBy) ? meta.deletedBy : 'user',
      restore_until: deleteDate.toISOString(),
      updated_at: nowIso,
      updatedAt: nowIso
    };
  }

  function clearSoftDeleteFlags(projectData) {
    if (!projectData || typeof projectData !== 'object') return projectData;
    const restored = { ...projectData };
    delete restored._is_deleted;
    delete restored.is_deleted;
    delete restored.deleted_at;
    delete restored.deleted_by;
    delete restored.restore_until;
    const nowIso = new Date().toISOString();
    restored.updated_at = nowIso;
    restored.updatedAt = nowIso;
    return restored;
  }

  function collectUserIdentity() {
    const currentUserId = localStorage.getItem('nutriplant_user_id');
    const identityUserIds = new Set();
    const identityEmails = new Set();
    const identityProjectIds = new Set();
    if (currentUserId) identityUserIds.add(currentUserId);

    try {
      const rawSession = localStorage.getItem('np_user');
      if (rawSession) {
        const session = JSON.parse(rawSession);
        if (session && session.email) identityEmails.add(String(session.email).toLowerCase());
      }
    } catch (e) {
      console.warn('⚠️ collectUserIdentity(np_user):', e);
    }

    try {
      if (currentUserId) {
        const rawProfile = localStorage.getItem('nutriplant_user_' + currentUserId);
        if (rawProfile) {
          const profile = JSON.parse(rawProfile);
          if (profile && profile.email) identityEmails.add(String(profile.email).toLowerCase());
          if (profile && Array.isArray(profile.projects)) profile.projects.forEach(pid => identityProjectIds.add(pid));
        }
      }
    } catch (e) {
      console.warn('⚠️ collectUserIdentity(profile):', e);
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('nutriplant_user_') || key.includes('_email_') || key.includes('_project_')) continue;
      try {
        const raw = localStorage.getItem(key);
        if (!raw || !raw.startsWith('{')) continue;
        const user = JSON.parse(raw);
        if (!user || typeof user !== 'object') continue;

        const uid = key.replace('nutriplant_user_', '');
        const emailLc = (user.email || '').toLowerCase();
        const sameIdentity = identityUserIds.has(uid) || (emailLc && identityEmails.has(emailLc));
        if (!sameIdentity) continue;

        identityUserIds.add(uid);
        if (emailLc) identityEmails.add(emailLc);
        if (Array.isArray(user.projects)) user.projects.forEach(pid => identityProjectIds.add(pid));
      } catch (e) {
        continue;
      }
    }

    return { identityUserIds, identityEmails, identityProjectIds };
  }

  function collectLocalProjectsForIdentity() {
    const { identityUserIds, identityEmails, identityProjectIds } = collectUserIdentity();
    const byId = new Map();

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const isProjectKey = key && (key.startsWith('nutriplant_project_') || key.startsWith('nutriplant-project-'));
      if (!isProjectKey) continue;
      try {
        const raw = localStorage.getItem(key);
        if (!raw || (!raw.startsWith('{') && !raw.startsWith('['))) continue;
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') continue;
        if (isSoftDeletedData(data)) continue; // Papelera local no debe resubirse.

        const projectId = data.id || key.replace(/^nutriplant[-_]project[-_]/, '');
        if (!projectId) continue;

        const projectUserId = data.user_id || data.userId;
        const projectEmail = (data.user_email || data.userEmail || '').toLowerCase();
        const belongs = identityUserIds.has(projectUserId) || (projectEmail && identityEmails.has(projectEmail)) || identityProjectIds.has(projectId);
        if (!belongs) continue;

        const currentTs = normalizeDate(data.updated_at || data.updatedAt || data.created_at || data.createdAt);
        const existing = byId.get(projectId);
        const existingTs = existing ? normalizeDate(existing.data.updated_at || existing.data.updatedAt || existing.data.created_at || existing.data.createdAt) : 0;
        if (!existing || currentTs >= existingTs) {
          byId.set(projectId, { projectId, data, localUpdatedTs: currentTs });
        }
      } catch (e) {
        continue;
      }
    }

    return Array.from(byId.values());
  }

  /** Coalesce rapid saves into one upsert (reduces Disk IO on Supabase). */
  var CLOUD_SYNC_DEBOUNCE_MS = 4500;
  var cloudSyncTimers = Object.create(null);
  var cloudSyncPending = Object.create(null);
  var lastFetchProjectsError = null;
  var lastFetchReportsError = null;
  var USER_CHAT_SYNC_DEBOUNCE_MS = 6000;
  var userChatSyncTimers = Object.create(null);
  var userChatSyncPending = Object.create(null);
  var HIDDEN_FLUSH_DELAY_MS = 3000;
  var hiddenFlushTimer = null;

  function clearHiddenFlushTimer() {
    if (hiddenFlushTimer) {
      clearTimeout(hiddenFlushTimer);
      hiddenFlushTimer = null;
    }
  }

  function isCloudBootstrapBlocked() {
    try {
      return !!window._np_cloud_bootstrap_in_progress ||
        !!window._npCloudRefreshInProgress ||
        !!window._npStartupSyncRunning;
    } catch (e) {
      return false;
    }
  }

  function scheduleHiddenFlush() {
    clearHiddenFlushTimer();
    hiddenFlushTimer = setTimeout(function() {
      hiddenFlushTimer = null;
      if (!document.hidden || !window.nutriplantSupabaseProjects) return;
      if (window.nutriplantSupabaseProjects.flushPendingProjectCloudSync) {
        window.nutriplantSupabaseProjects.flushPendingProjectCloudSync();
      }
      if (window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync) {
        window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync();
      }
    }, HIDDEN_FLUSH_DELAY_MS);
  }

  async function syncProjectNow(projectId, projectData) {
    if (!isSupabaseUser()) return false;
    if (isCloudBootstrapBlocked()) {
      // Pull-first: en arranque multi-equipo no subir hasta terminar hidratación desde nube.
      scheduleProjectCloudSync(projectId, projectData);
      return false;
    }
    try {
      var projectHydrationInProgress = !!(window._np_project_open_cloud_refresh_in_progress && window._np_project_open_cloud_refresh_in_progress[projectId]);
      if (projectHydrationInProgress) {
        // Evitar sobrescribir nube con estado parcial/local mientras fetchProject termina.
        scheduleProjectCloudSync(projectId, projectData);
        return false;
      }
    } catch (e) {}
    const client = getClient();
    if (!client) return false;

    const userId = localStorage.getItem('nutriplant_user_id');
    if (!userId) return false;

    try {
      function hasRichGranularReq(req) {
        if (!req || typeof req !== 'object') return false;
        const hasAdj = !!(req.adjustment && Object.keys(req.adjustment).length > 0);
        const hasEff = !!(req.efficiency && Object.keys(req.efficiency).length > 0);
        const hasExt = !!(req.extractionOverrides && Object.keys(req.extractionOverrides).length > 0);
        return hasAdj || hasEff || hasExt;
      }
      function hasRichFertirriegoReq(req) {
        if (!req || typeof req !== 'object') return false;
        const hasAdj = !!(req.adjustment && Object.keys(req.adjustment).length > 0);
        const hasEff = !!(req.efficiency && Object.keys(req.efficiency).length > 0);
        const hasExt = !!(req.extractionOverrides && Object.keys(req.extractionOverrides).length > 0);
        // "Core" (cultivo/rendimiento) por sí solo NO implica snapshot rico.
        // Si se usa como rico, puede bloquear ajuste/eficiencia más recientes de nube.
        return hasAdj || hasEff || hasExt;
      }
      function isMeaningfulValue(value, depth) {
        var d = (typeof depth === 'number') ? depth : 0;
        if (value == null) return false;
        if (typeof value === 'string') return value.trim().length > 0;
        if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
        if (typeof value === 'boolean') return value === true;
        if (Array.isArray(value)) {
          if (!value.length) return false;
          for (var i = 0; i < value.length; i++) {
            if (isMeaningfulValue(value[i], d + 1)) return true;
          }
          return false;
        }
        if (typeof value === 'object') {
          if (d > 5) return Object.keys(value).length > 0;
          var keys = Object.keys(value);
          for (var j = 0; j < keys.length; j++) {
            var k = keys[j];
            if (/^(id|name|title|created_at|createdAt|updated_at|updatedAt|user_id|userId|isDirty|lastSaved)$/i.test(k)) continue;
            if (isMeaningfulValue(value[k], d + 1)) return true;
          }
          return false;
        }
        return false;
      }
      function computeSectionSignalScore(value, depth) {
        var d = (typeof depth === 'number') ? depth : 0;
        if (value == null) return 0;
        if (typeof value === 'string') return value.trim().length > 0 ? 1 : 0;
        if (typeof value === 'number') return (Number.isFinite(value) && value !== 0) ? 1 : 0;
        if (typeof value === 'boolean') return value ? 0.4 : 0;
        if (Array.isArray(value)) {
          if (!value.length) return 0;
          var arrScore = Math.min(2, value.length * 0.2);
          for (var ai = 0; ai < value.length; ai++) {
            arrScore += computeSectionSignalScore(value[ai], d + 1);
          }
          return arrScore;
        }
        if (typeof value === 'object') {
          if (d > 6) return Object.keys(value).length > 0 ? 0.5 : 0;
          var score = 0;
          var keys = Object.keys(value);
          for (var oi = 0; oi < keys.length; oi++) {
            var key = keys[oi];
            if (/^(id|name|title|created_at|createdAt|updated_at|updatedAt|user_id|userId|isDirty|lastSaved|lastUpdated)$/i.test(key)) continue;
            var child = computeSectionSignalScore(value[key], d + 1);
            if (child > 0) score += 0.25 + child;
          }
          return score;
        }
        return 0;
      }

      // Blindaje antes de subir: no mandar una version granular "pobre"
      // si local ya tiene requirements/program completos.
      let payloadData = projectData && typeof projectData === 'object' ? { ...projectData } : {};
      try {
        const localKey = 'nutriplant_project_' + projectId;
        const localRaw = localStorage.getItem(localKey);
        const localObj = localRaw ? JSON.parse(localRaw) : null;
        const localGranular = localObj && localObj.granular && typeof localObj.granular === 'object' ? localObj.granular : null;
        const incomingGranular = payloadData.granular && typeof payloadData.granular === 'object' ? payloadData.granular : null;
        const localFerti = localObj && localObj.fertirriego && typeof localObj.fertirriego === 'object' ? localObj.fertirriego : null;
        const incomingFerti = payloadData.fertirriego && typeof payloadData.fertirriego === 'object' ? payloadData.fertirriego : null;

        if (localGranular) {
          if (!payloadData.granular || typeof payloadData.granular !== 'object') {
            payloadData.granular = { ...localGranular };
          } else {
            const localReq = localGranular.requirements;
            const incomingReq = incomingGranular ? incomingGranular.requirements : null;
            if (hasRichGranularReq(localReq) && !hasRichGranularReq(incomingReq)) {
              payloadData.granular.requirements = localReq;
            }

            const localProgram = localGranular.program;
            const incomingProgram = incomingGranular ? incomingGranular.program : null;
            const localHasProgram = !!(localProgram && Array.isArray(localProgram.applications) && localProgram.applications.length > 0);
            const incomingHasProgram = !!(incomingProgram && Array.isArray(incomingProgram.applications) && incomingProgram.applications.length > 0);
            if (localHasProgram && !incomingHasProgram) {
              payloadData.granular.program = localProgram;
            }

            if (!payloadData.granular.lastUI && localGranular.lastUI) {
              payloadData.granular.lastUI = localGranular.lastUI;
            }
          }
        }

        // Blindaje equivalente para Fertirriego:
        // si llega payload parcial desde UI/caché, no borrar requirements válidos.
        if (localFerti) {
          if (!payloadData.fertirriego || typeof payloadData.fertirriego !== 'object') {
            payloadData.fertirriego = { ...localFerti };
          } else {
            const localReq = localFerti.requirements;
            const incomingReq = incomingFerti ? incomingFerti.requirements : null;
            if (hasRichFertirriegoReq(localReq) && !hasRichFertirriegoReq(incomingReq)) {
              payloadData.fertirriego.requirements = localReq;
            }
            if (!payloadData.fertirriego.lastUI && localFerti.lastUI) {
              payloadData.fertirriego.lastUI = localFerti.lastUI;
            }
          }
        }
      } catch (e) {}

      // Blindaje anti-"sobrescritura en blanco":
      // si el payload local viene parcial/vacío y la nube tiene bloques con data,
      // preservamos esos bloques de nube para no perder información al sincronizar.
      try {
        const existingRes = await client
          .from('projects')
          .select('name,title,data')
          .eq('id', projectId)
          .eq('user_id', userId)
          .maybeSingle();
        const cloudData = existingRes && existingRes.data && existingRes.data.data && typeof existingRes.data.data === 'object'
          ? existingRes.data.data
          : null;
        const cloudRowName = existingRes && existingRes.data && typeof existingRes.data.name === 'string'
          ? String(existingRes.data.name).trim()
          : '';
        const cloudRowTitle = existingRes && existingRes.data && typeof existingRes.data.title === 'string'
          ? String(existingRes.data.title).trim()
          : '';
        if (cloudData) {
          var hydrationRiskMode = !!(window._np_project_open_cloud_refresh_in_progress && window._np_project_open_cloud_refresh_in_progress[projectId]) ||
            !!window._np_cloud_bootstrap_in_progress;
          var cloudKeys = Object.keys(cloudData);
          var preserved = 0;
          for (var ck = 0; ck < cloudKeys.length; ck++) {
            var sectionKey = cloudKeys[ck];
            if (/^(id|name|title|created_at|createdAt|updated_at|updatedAt|user_id|userId|isDirty|lastSaved)$/i.test(sectionKey)) continue;
            var cloudSection = cloudData[sectionKey];
            var payloadSection = payloadData[sectionKey];
            var cloudHasData = isMeaningfulValue(cloudSection, 0);
            var payloadHasData = isMeaningfulValue(payloadSection, 0);
            var cloudScore = computeSectionSignalScore(cloudSection, 0);
            var payloadScore = computeSectionSignalScore(payloadSection, 0);
            var isDegradedDuringHydration = hydrationRiskMode &&
              cloudScore >= 3 &&
              (payloadScore + 1.5) < (cloudScore * 0.7);
            // Candado global anti-degradación:
            // incluso fuera de hidratación, si la nube tiene una sección claramente más rica,
            // preservarla para evitar pérdida por payload parcial desde otro equipo.
            var isStrongCloudDegradation = cloudScore >= 4 &&
              payloadScore >= 0 &&
              (payloadScore + 2) < (cloudScore * 0.65);
            if ((cloudHasData && !payloadHasData) || isDegradedDuringHydration || isStrongCloudDegradation) {
              payloadData[sectionKey] = cloudSection;
              preserved++;
            }
          }
          // Blindaje de metadatos: evitar degradar nombre/título a "Sin nombre"
          // cuando llega un payload parcial durante hidratación.
          var incomingName = String(payloadData.name || '').trim();
          var incomingTitle = String(payloadData.title || '').trim();
          var incomingLabel = incomingName || incomingTitle;
          var incomingIsWeakLabel = !incomingLabel || /^sin nombre$/i.test(incomingLabel);
          var cloudDataName = String((cloudData && (cloudData.name || cloudData.title)) || '').trim();
          var cloudStrongLabel = cloudRowName || cloudRowTitle || cloudDataName;
          if (incomingIsWeakLabel && cloudStrongLabel) {
            payloadData.name = cloudStrongLabel;
            payloadData.title = cloudStrongLabel;
            preserved++;
          }
          var cloudLoc = cloudData.location && typeof cloudData.location === 'object' ? cloudData.location : null;
          var payloadLoc = payloadData.location && typeof payloadData.location === 'object' ? payloadData.location : null;
          var cloudLectura = cloudLoc && cloudLoc.lecturaSatelital;
          var payloadLectura = payloadLoc && payloadLoc.lecturaSatelital;
          var cloudLecturaRows = !!(cloudLectura && Array.isArray(cloudLectura.rows) && cloudLectura.rows.length);
          var payloadLecturaRows = !!(payloadLectura && Array.isArray(payloadLectura.rows) && payloadLectura.rows.length);
          if (cloudLecturaRows && payloadLoc && !payloadLecturaRows) {
            payloadData.location = Object.assign({}, payloadLoc, { lecturaSatelital: cloudLectura });
            preserved++;
          }
          if (preserved > 0) {
            console.warn('🛡️ Sync protegido: se preservaron bloques de nube para evitar sobrescritura vacía en', projectId, 'bloques:', preserved);
          }
        }
      } catch (e) {}

      // Blindaje anti-stale: si la nube reporta algo más nuevo que el payload local, no sobrescribir.
      try {
        const meta = window.nutriplantSupabaseProjects && typeof window.nutriplantSupabaseProjects.getCloudProjectMeta === 'function'
          ? window.nutriplantSupabaseProjects.getCloudProjectMeta(projectId)
          : null;
        const cloudTs = meta && meta.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
        const localStamp = payloadData.updated_at || payloadData.updatedAt || payloadData.lastSaved || payloadData.created_at || payloadData.createdAt || null;
        const localTs = localStamp ? new Date(localStamp).getTime() : 0;
        if (cloudTs && (!localTs || cloudTs > localTs + 1500)) {
          console.warn('⏭️ Sync a nube omitido: nube tiene versión más reciente para', projectId);
          return false;
        }
      } catch (e) {}

      const row = {
        id: projectId,
        user_id: userId,
        name: payloadData.name || payloadData.title || 'Sin nombre',
        title: payloadData.title || payloadData.name || '',
        data: payloadData,
        updated_at: new Date().toISOString()
      };

      const { error } = await client.from('projects').upsert(row, {
        onConflict: 'id',
        ignoreDuplicates: false
      });

      if (error) {
        console.warn('⚠️ Supabase sync error:', error.message);
        return false;
      } else {
        console.log('☁️ Proyecto sincronizado a la nube:', projectId);
        return true;
      }
    } catch (e) {
      console.warn('⚠️ Supabase sync:', e);
      return false;
    }
    return false;
  }

  /** Evita que un upsert debounced (payload viejo) se ejecute después y pise datos recién guardados (p. ej. vpdAnalysis.rangeTables). */
  function cancelScheduledProjectCloudSync(projectId) {
    if (!projectId) return;
    if (cloudSyncTimers[projectId]) {
      clearTimeout(cloudSyncTimers[projectId]);
      delete cloudSyncTimers[projectId];
    }
    delete cloudSyncPending[projectId];
  }

  function scheduleProjectCloudSync(projectId, projectData) {
    if (!isSupabaseUser()) return;
    cloudSyncPending[projectId] = projectData;
    if (cloudSyncTimers[projectId]) clearTimeout(cloudSyncTimers[projectId]);
    cloudSyncTimers[projectId] = setTimeout(function() {
      if (isCloudBootstrapBlocked()) {
        // Reintentar después del bootstrap sin perder el último payload.
        cloudSyncTimers[projectId] = setTimeout(function() {
          delete cloudSyncTimers[projectId];
          var latestAfterBootstrap = cloudSyncPending[projectId];
          delete cloudSyncPending[projectId];
          if (latestAfterBootstrap) syncProjectNow(projectId, latestAfterBootstrap);
        }, 2000);
        return;
      }
      delete cloudSyncTimers[projectId];
      var latest = cloudSyncPending[projectId];
      delete cloudSyncPending[projectId];
      if (latest) syncProjectNow(projectId, latest);
    }, CLOUD_SYNC_DEBOUNCE_MS);
  }

  function flushPendingProjectCloudSync() {
    if (isCloudBootstrapBlocked()) return;
    var ids = Object.keys(cloudSyncPending);
    for (var i = 0; i < ids.length; i++) {
      var pid = ids[i];
      if (cloudSyncTimers[pid]) {
        clearTimeout(cloudSyncTimers[pid]);
        delete cloudSyncTimers[pid];
      }
      var data = cloudSyncPending[pid];
      delete cloudSyncPending[pid];
      if (data) syncProjectNow(pid, data);
    }
  }

  async function syncUserChatNoProjectNow(userId, messages) {
    if (!userId || !UUID_REGEX.test(String(userId))) return;
    const client = getClient();
    if (!client) return;
    try {
      const { error } = await client.from('profiles').update({
        chat_history_no_project: Array.isArray(messages) ? messages : [],
        updated_at: new Date().toISOString()
      }).eq('id', userId);
      if (error) console.warn('⚠️ Supabase sync chat sin proyecto:', error.message);
      else console.log('☁️ Chat sin proyecto sincronizado a la nube');
    } catch (e) { console.warn('⚠️ syncUserChatNoProject:', e); }
  }

  function scheduleUserChatNoProjectSync(userId, messages) {
    if (!userId || !UUID_REGEX.test(String(userId))) return;
    userChatSyncPending[userId] = Array.isArray(messages) ? messages : [];
    if (userChatSyncTimers[userId]) clearTimeout(userChatSyncTimers[userId]);
    userChatSyncTimers[userId] = setTimeout(function() {
      delete userChatSyncTimers[userId];
      var latest = userChatSyncPending[userId];
      delete userChatSyncPending[userId];
      syncUserChatNoProjectNow(userId, latest);
    }, USER_CHAT_SYNC_DEBOUNCE_MS);
  }

  function flushPendingUserChatNoProjectSync() {
    var ids = Object.keys(userChatSyncPending);
    for (var i = 0; i < ids.length; i++) {
      var uid = ids[i];
      if (userChatSyncTimers[uid]) {
        clearTimeout(userChatSyncTimers[uid]);
        delete userChatSyncTimers[uid];
      }
      var latest = userChatSyncPending[uid];
      delete userChatSyncPending[uid];
      syncUserChatNoProjectNow(uid, latest);
    }
  }

  window.nutriplantSupabaseProjects = {
    isSupabaseUser: isSupabaseUser,

    /** Upsert inmediato (reconexión, migraciones). No usar desde guardado frecuente. */
    syncProjectNow: syncProjectNow,

    /** Sincronizar proyecto a Supabase (upsert con debounce; agrupa muchos guardados seguidos). */
    syncProject: function(projectId, projectData) {
      scheduleProjectCloudSync(projectId, projectData);
    },

    cancelScheduledProjectCloudSync: cancelScheduledProjectCloudSync,

    /** Fuerza envío de cambios pendientes (p. ej. al ocultar la pestaña). */
    flushPendingProjectCloudSync: flushPendingProjectCloudSync,
    flushPendingUserChatNoProjectSync: flushPendingUserChatNoProjectSync,

    /** Obtener lista de proyectos desde Supabase */
    fetchProjects: async function(options) {
      if (!isSupabaseUser()) {
        lastFetchProjectsError = 'NO_SUPABASE_USER';
        return [];
      }
      const client = getClient();
      if (!client) {
        lastFetchProjectsError = 'NO_CLIENT';
        return [];
      }
      const opts = options || {};
      const includeDeleted = !!opts.includeDeleted;
      function noteFetchError(code) {
        if (opts._out) opts._out.error = code;
      }

      var myToken = listFetchToken;
      var controller = null;
      if (opts.abortPrevious) {
        abortActiveListFetch();
        myToken = listFetchToken;
        if (typeof AbortController !== 'undefined') {
          controller = new AbortController();
          activeListFetchAbort = controller;
        }
      }

      try {
        // Esperar brevemente a que la sesión se hidrate tras recargar.
        // Si no hay sesión válida, NO consultar para evitar falsos "sin proyectos" por RLS.
        const hasSession = await awaitAuthSession(client);
        if (myToken !== listFetchToken) {
          noteFetchError('ABORTED');
          return [];
        }
        if (!hasSession) {
          lastFetchProjectsError = 'NO_SESSION';
          noteFetchError('NO_SESSION');
          console.warn('⚠️ Supabase fetch projects: sesión no lista');
          return [];
        }

        var query = client.from('projects').select('id, user_id, name, title, data, updated_at').order('updated_at', { ascending: false });
        if (controller && typeof query.abortSignal === 'function') {
          query = query.abortSignal(controller.signal);
        }
        var data;
        var error;
        try {
          var result = await withTimeout(query, 45000);
          data = result && result.data;
          error = result && result.error;
        } catch (queryErr) {
          if (myToken !== listFetchToken || isAbortError(queryErr)) {
            if (myToken === listFetchToken) lastFetchProjectsError = 'ABORTED';
            noteFetchError('ABORTED');
            return [];
          }
          if (queryErr && queryErr.code === 'TIMEOUT') {
            if (controller) {
              try { controller.abort(); } catch (abortErr) {}
            }
            lastFetchProjectsError = 'TIMEOUT';
            noteFetchError('TIMEOUT');
            console.warn('⚠️ Supabase fetch projects: timeout');
            return [];
          }
          throw queryErr;
        } finally {
          if (controller && activeListFetchAbort === controller) activeListFetchAbort = null;
        }
        if (myToken !== listFetchToken) {
          noteFetchError('ABORTED');
          return [];
        }
        if (error) {
          if (isAbortError(error)) {
            if (myToken === listFetchToken) lastFetchProjectsError = 'ABORTED';
            noteFetchError('ABORTED');
            return [];
          }
          const msg = (error && error.message) ? String(error.message) : '';
          lastFetchProjectsError = msg || 'QUERY_ERROR';
          noteFetchError(lastFetchProjectsError);
          console.warn('⚠️ Supabase fetch projects:', error.message);
          return [];
        }
        lastFetchProjectsError = null;
        return (data || []).map(p => ({
          id: p.id,
          user_id: p.user_id,
          name: p.name || p.title || 'Sin nombre',
          updated_at: p.updated_at,
          data: p.data,
          is_deleted: isSoftDeletedData(p.data),
          deleted_at: (p.data && p.data.deleted_at) || null,
          restore_until: (p.data && p.data.restore_until) || null,
          hasLocation: !!(p.data && p.data.location && p.data.location.polygon),
          hasSoilAnalysis: !!(p.data && p.data.soilAnalysis && Object.keys(p.data.soilAnalysis).length > 0),
          hasFertirriego: !!(p.data && p.data.fertirriego && Object.keys(p.data.fertirriego).length > 0),
          hasGranular: !!(p.data && p.data.granular && Object.keys(p.data.granular).length > 0)
        })).filter(p => includeDeleted ? true : !p.is_deleted);
      } catch (e) {
        if (myToken !== listFetchToken || isAbortError(e)) {
          if (myToken === listFetchToken) lastFetchProjectsError = 'ABORTED';
          noteFetchError('ABORTED');
          return [];
        }
        lastFetchProjectsError = (e && e.message) ? e.message : 'FETCH_ERROR';
        noteFetchError(lastFetchProjectsError);
        console.warn('⚠️ Supabase fetch projects:', e);
        return [];
      }
    },
    getLastFetchProjectsError: function() {
      return lastFetchProjectsError;
    },

    /** Cancela la descarga de la lista en curso (reintento manual o tiempo agotado). */
    abortListFetch: function() {
      abortActiveListFetch();
    },

    /** Metadatos de frescura desde caché cloud para un proyecto */
    getCloudProjectMeta: function(projectId) {
      if (!projectId) return null;
      const cache = Array.isArray(window._np_cloud_projects_cache) ? window._np_cloud_projects_cache : [];
      const p = cache.find(x => x && x.id === projectId);
      if (!p) return null;
      return {
        id: p.id,
        updatedAt: p.updatedAt || p.updated_at || null,
        title: p.title || p.name || 'Sin nombre'
      };
    },

    /** Obtener un proyecto desde Supabase. Incluye updated_at de la fila para que "Actualizar con la nube" deje local en sync y no bloquee Guardar. */
    fetchProject: async function(projectId, options) {
      if (!isSupabaseUser()) return null;
      const client = getClient();
      if (!client) return null;
      const opts = options || {};
      const includeDeleted = !!opts.includeDeleted;

      try {
        // Igual que fetchProjects: esperar un poco a que la sesión esté lista
        // para evitar "vacío falso" al abrir proyecto en otro equipo.
        const hasSession = await awaitAuthSession(client);
        if (!hasSession) {
          console.warn('⚠️ Supabase fetch project: sesión no lista');
          return null;
        }

        var oneQuery = client.from('projects').select('*').eq('id', projectId).single();
        var oneController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        if (oneController && typeof oneQuery.abortSignal === 'function') {
          oneQuery = oneQuery.abortSignal(oneController.signal);
        }
        var data;
        var error;
        try {
          var oneResult = await withTimeout(oneQuery, 30000);
          data = oneResult && oneResult.data;
          error = oneResult && oneResult.error;
        } catch (oneErr) {
          if (oneController) {
            try { oneController.abort(); } catch (abortOne) {}
          }
          console.warn('⚠️ Supabase fetch project:', oneErr && oneErr.code === 'TIMEOUT' ? 'timeout' : oneErr);
          return null;
        }
        if (error || !data) return null;
        const payload = data.data || data;
        if (!includeDeleted && isSoftDeletedData(payload)) return null;
        const rowUpdatedAt = data.updated_at != null ? data.updated_at : (data.updatedAt != null ? data.updatedAt : null);
        if (payload && typeof payload === 'object' && rowUpdatedAt) {
          return { ...payload, id: payload.id || data.id, updated_at: rowUpdatedAt, updatedAt: rowUpdatedAt };
        }
        return payload;
      } catch (e) {
        return null;
      }
    },

    /** Borrado lógico de proyecto en la nube (recuperable por admin). */
    deleteProject: async function(projectId) {
      if (!isSupabaseUser()) return false;
      const client = getClient();
      if (!client) return false;
      try {
        const existing = await this.fetchProject(projectId, { includeDeleted: true });
        if (!existing) {
          console.warn('⚠️ deleteProject: proyecto no encontrado en nube:', projectId);
          return false;
        }
        const softDeletedData = markProjectAsDeleted(existing, { deletedBy: 'user', retentionDays: 60 });
        const row = {
          id: projectId,
          user_id: localStorage.getItem('nutriplant_user_id'),
          name: softDeletedData.name || softDeletedData.title || 'Sin nombre',
          title: softDeletedData.title || softDeletedData.name || '',
          data: softDeletedData,
          updated_at: softDeletedData.updated_at || new Date().toISOString()
        };
        const { error } = await client.from('projects').upsert(row, { onConflict: 'id', ignoreDuplicates: false });
        if (error) {
          console.warn('⚠️ Supabase soft delete project:', error.message);
          return false;
        }
        return true;
      } catch (e) {
        console.warn('⚠️ Supabase soft delete project:', e);
        return false;
      }
    },

    /** Restaurar proyecto borrado lógicamente en la nube. */
    restoreProject: async function(projectId) {
      if (!isSupabaseUser()) return false;
      const client = getClient();
      if (!client) return false;
      try {
        const existing = await this.fetchProject(projectId, { includeDeleted: true });
        if (!existing) return false;
        const restoredData = clearSoftDeleteFlags(existing);
        const row = {
          id: projectId,
          user_id: localStorage.getItem('nutriplant_user_id'),
          name: restoredData.name || restoredData.title || 'Sin nombre',
          title: restoredData.title || restoredData.name || '',
          data: restoredData,
          updated_at: restoredData.updated_at || new Date().toISOString()
        };
        const { error } = await client.from('projects').upsert(row, { onConflict: 'id', ignoreDuplicates: false });
        if (error) {
          console.warn('⚠️ Supabase restore project:', error.message);
          return false;
        }
        return true;
      } catch (e) {
        console.warn('⚠️ Supabase restore project:', e);
        return false;
      }
    },

    /** Borrado físico definitivo (uso administrativo). */
    hardDeleteProject: async function(projectId) {
      if (!isSupabaseUser()) return false;
      const client = getClient();
      if (!client) return false;
      try {
        await client.from('reports').delete().eq('project_id', projectId);
        const { error } = await client.from('projects').delete().eq('id', projectId);
        if (error) {
          console.warn('⚠️ Supabase hard delete project:', error.message);
          return false;
        }
        return true;
      } catch (e) {
        console.warn('⚠️ Supabase hard delete project:', e);
        return false;
      }
    },

    /**
     * Sincronizar todos los proyectos del usuario desde localStorage a la nube.
     * Útil cuando vuelve la conexión después de haber guardado sin internet.
     */
    syncAllLocalProjectsToCloud: async function(options) {
      if (!isSupabaseUser()) return;
      const opts = options || {};
      const silent = !!opts.silent;
      const onlyMissingInCloud = !!opts.onlyMissingInCloud;
      const localProjects = collectLocalProjectsForIdentity();
      var fetchOut = {};
      const cloudList = await this.fetchProjects({ includeDeleted: true, abortPrevious: true, _out: fetchOut });
      const cloudFetchError = fetchOut.error || ((typeof this.getLastFetchProjectsError === 'function') ? this.getLastFetchProjectsError() : null);
      if (cloudFetchError) {
        return {
          scanned: localProjects.length,
          synced: 0,
          skippedOlder: 0,
          skippedDeletedCloud: 0,
          skippedExistingCloud: 0,
          error: cloudFetchError
        };
      }
      if (onlyMissingInCloud && (!cloudList || cloudList.length === 0)) {
        var confirmedCache = Array.isArray(window._np_cloud_projects_cache) ? window._np_cloud_projects_cache : [];
        if (window._np_cloud_projects_cache_loaded === true && confirmedCache.length > 0) {
          console.warn('⚠️ Sync local omitido: la nube respondió vacía pero ya había proyectos confirmados.');
          return {
            scanned: localProjects.length,
            synced: 0,
            skippedOlder: 0,
            skippedDeletedCloud: 0,
            skippedExistingCloud: 0,
            error: 'EMPTY_UNCONFIRMED'
          };
        }
      }
      const cloudUpdatedMap = new Map((cloudList || []).map(p => [p.id, normalizeDate(p.updated_at)]));
      const cloudDeletedIds = new Set((cloudList || []).filter(p => p && p.is_deleted).map(p => p.id));
      var scanned = localProjects.length;
      var synced = 0;
      var skippedOlder = 0;
      var skippedDeletedCloud = 0;
      var skippedExistingCloud = 0;

      for (var i = 0; i < localProjects.length; i++) {
        var item = localProjects[i];
        var id = item.projectId;
        var data = item.data;
        var localUpdatedTs = item.localUpdatedTs || 0;
        if (cloudDeletedIds.has(id)) {
          // Blindaje multi-equipo: si en nube está eliminado, no revivir por sync automático.
          skippedDeletedCloud++;
          continue;
        }
        var cloudUpdatedTs = cloudUpdatedMap.get(id) || 0;
        if (onlyMissingInCloud && cloudUpdatedTs > 0) {
          // Inicio de sesión multi-equipo: si ya existe en nube, no subir local automáticamente.
          skippedExistingCloud++;
          continue;
        }
        if (cloudUpdatedTs > 0 && localUpdatedTs > 0 && localUpdatedTs <= cloudUpdatedTs) {
          skippedOlder++;
          continue;
        }
        try {
          var ok = await syncProjectNow(id, data);
          if (ok) synced++;
        } catch (err) {
          console.warn('⚠️ Sync proyecto ' + id + ':', err);
        }
      }

      if (synced > 0 && !silent) {
        console.log('☁️ Conexión restaurada: ' + synced + ' proyecto(s) sincronizado(s) a la nube.');
        if (typeof window.showMessage === 'function') {
          window.showMessage('Conexión restaurada. Tus cambios se han sincronizado con la nube.', 'success');
        }
      }
      return {
        scanned: scanned,
        synced: synced,
        skippedOlder: skippedOlder,
        skippedDeletedCloud: skippedDeletedCloud,
        skippedExistingCloud: skippedExistingCloud
      };
    },

    /** Obtener chat sin proyecto del perfil desde Supabase (para cargar en otro dispositivo) */
    fetchUserChatNoProject: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('chat_history_no_project').eq('id', userId).single();
        if (error || !data) return null;
        return Array.isArray(data.chat_history_no_project) ? data.chat_history_no_project : null;
      } catch (e) { return null; }
    },

    /** Sincronizar chat sin proyecto del usuario a Supabase (profiles.chat_history_no_project) */
    syncUserChatNoProjectNow: syncUserChatNoProjectNow,
    syncUserChatNoProject: function(userId, messages) {
      scheduleUserChatNoProjectSync(userId, messages);
    },

    /** Obtener enmiendas personalizadas del usuario desde Supabase (profiles.custom_amendments) */
    fetchUserCustomAmendments: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_amendments').eq('id', userId).single();
        if (error || !data) return null;
        return Array.isArray(data.custom_amendments) ? data.custom_amendments : null;
      } catch (e) { return null; }
    },

    /** Sincronizar enmiendas personalizadas del usuario a Supabase (profiles.custom_amendments) */
    syncUserCustomAmendments: async function(userId, customAmendments) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = Array.isArray(customAmendments) ? customAmendments : [];
        const { error } = await client.from('profiles').update({
          custom_amendments: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync enmiendas personalizadas:', error.message);
        else console.log('☁️ Enmiendas personalizadas sincronizadas a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomAmendments:', e); }
    },

    /** Obtener materiales granulares personalizados del usuario desde Supabase (profiles.custom_granular_materials) */
    fetchUserCustomGranularMaterials: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_granular_materials').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_granular_materials && typeof data.custom_granular_materials === 'object' ? data.custom_granular_materials : null;
      } catch (e) { return null; }
    },

    /** Sincronizar catálogo de materiales granulares personalizados a Supabase (profiles.custom_granular_materials) */
    syncUserCustomGranularMaterials: async function(userId, customGranularMaterials) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customGranularMaterials && typeof customGranularMaterials === 'object' ? customGranularMaterials : {};
        const { error } = await client.from('profiles').update({
          custom_granular_materials: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync materiales granulares:', error.message);
        else console.log('☁️ Materiales granulares personalizados sincronizados a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomGranularMaterials:', e); }
    },

    /** Obtener cultivos granulares personalizados del usuario desde Supabase (profiles.custom_granular_crops) */
    fetchUserCustomGranularCrops: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_granular_crops').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_granular_crops && typeof data.custom_granular_crops === 'object' ? data.custom_granular_crops : null;
      } catch (e) { return null; }
    },

    /** Sincronizar catálogo de cultivos granulares personalizados a Supabase (profiles.custom_granular_crops) */
    syncUserCustomGranularCrops: async function(userId, customGranularCrops) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customGranularCrops && typeof customGranularCrops === 'object' ? customGranularCrops : {};
        const { error } = await client.from('profiles').update({
          custom_granular_crops: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync cultivos granulares:', error.message);
        else console.log('☁️ Cultivos granulares personalizados sincronizados a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomGranularCrops:', e); }
    },

    /** Obtener fertilizantes solubles personalizados del usuario desde Supabase (profiles.custom_ferti_materials) */
    fetchUserCustomFertiMaterials: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_ferti_materials').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_ferti_materials && typeof data.custom_ferti_materials === 'object' ? data.custom_ferti_materials : null;
      } catch (e) { return null; }
    },

    /** Sincronizar catálogo de fertilizantes solubles personalizados a Supabase (profiles.custom_ferti_materials) */
    syncUserCustomFertiMaterials: async function(userId, customFertiMaterials) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customFertiMaterials && typeof customFertiMaterials === 'object' ? customFertiMaterials : { items: [] };
        const { error } = await client.from('profiles').update({
          custom_ferti_materials: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync fertilizantes solubles:', error.message);
        else console.log('☁️ Fertilizantes solubles personalizados sincronizados a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomFertiMaterials:', e); }
    },

    /** Obtener cultivos fertirriego personalizados del usuario desde Supabase (profiles.custom_ferti_crops) */
    fetchUserCustomFertiCrops: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_ferti_crops').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_ferti_crops && typeof data.custom_ferti_crops === 'object' ? data.custom_ferti_crops : null;
      } catch (e) { return null; }
    },

    /** Sincronizar catálogo de cultivos fertirriego personalizados a Supabase (profiles.custom_ferti_crops) */
    syncUserCustomFertiCrops: async function(userId, customFertiCrops) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customFertiCrops && typeof customFertiCrops === 'object' ? customFertiCrops : {};
        const { error } = await client.from('profiles').update({
          custom_ferti_crops: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync cultivos fertirriego:', error.message);
        else console.log('☁️ Cultivos fertirriego personalizados sincronizados a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomFertiCrops:', e); }
    },

    /** Obtener fertilizantes hidroponía personalizados del usuario desde Supabase (profiles.custom_hydro_materials) */
    fetchUserCustomHydroMaterials: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_hydro_materials').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_hydro_materials && typeof data.custom_hydro_materials === 'object' ? data.custom_hydro_materials : null;
      } catch (e) { return null; }
    },

    /** Sincronizar catálogo de fertilizantes hidroponía personalizados a Supabase (profiles.custom_hydro_materials) */
    syncUserCustomHydroMaterials: async function(userId, customHydroMaterials) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customHydroMaterials && typeof customHydroMaterials === 'object' ? customHydroMaterials : { items: [] };
        const { error } = await client.from('profiles').update({
          custom_hydro_materials: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync materiales hidroponía:', error.message);
        else console.log('☁️ Fertilizantes hidroponía personalizados sincronizados a la nube');
      } catch (e) { console.warn('⚠️ syncUserCustomHydroMaterials:', e); }
    },

    fetchUserCustomHydroSolutions: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_hydro_solutions').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_hydro_solutions && typeof data.custom_hydro_solutions === 'object' ? data.custom_hydro_solutions : null;
      } catch (e) { return null; }
    },

    syncUserCustomHydroSolutions: async function(userId, customHydroSolutions) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customHydroSolutions && typeof customHydroSolutions === 'object' ? customHydroSolutions : { items: [] };
        const { error } = await client.from('profiles').update({
          custom_hydro_solutions: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) {
          console.warn('⚠️ Supabase sync soluciones hidropónicas:', error.message);
          throw error;
        }
      } catch (e) {
        console.warn('⚠️ syncUserCustomHydroSolutions:', e);
        throw e;
      }
    },

    fetchUserCustomHydroCyclePrograms: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('custom_hydro_cycle_programs').eq('id', userId).single();
        if (error || !data) return null;
        return data.custom_hydro_cycle_programs && typeof data.custom_hydro_cycle_programs === 'object'
          ? data.custom_hydro_cycle_programs
          : null;
      } catch (e) { return null; }
    },

    syncUserCustomHydroCyclePrograms: async function(userId, customHydroCyclePrograms) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = customHydroCyclePrograms && typeof customHydroCyclePrograms === 'object'
          ? customHydroCyclePrograms
          : { items: [] };
        const { error } = await client.from('profiles').update({
          custom_hydro_cycle_programs: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync programas del ciclo:', error.message);
      } catch (e) { console.warn('⚠️ syncUserCustomHydroCyclePrograms:', e); }
    },

    /** Biblioteca de curvas extracción/etapa del usuario (profiles.extraccion_etapa_presets) */
    fetchUserExtraccionEtapaPresets: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('extraccion_etapa_presets').eq('id', userId).single();
        if (error) {
          if (error.code !== 'PGRST116') console.warn('⚠️ Supabase fetch extraccion_etapa_presets:', error.message);
          return null;
        }
        return data && data.extraccion_etapa_presets && typeof data.extraccion_etapa_presets === 'object'
          ? data.extraccion_etapa_presets
          : null;
      } catch (e) { return null; }
    },

    /** Sincronizar biblioteca de curvas extracción/etapa a Supabase (profiles.extraccion_etapa_presets) */
    syncUserExtraccionEtapaPresets: async function(userId, presetsBucket) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = presetsBucket && typeof presetsBucket === 'object'
          ? presetsBucket
          : { version: 1, presets: [], updatedAt: Date.now() };
        const { error } = await client.from('profiles').update({
          extraccion_etapa_presets: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync extraccion_etapa_presets:', error.message);
        else console.log('☁️ Biblioteca extracción/etapa sincronizada a la nube');
      } catch (e) { console.warn('⚠️ syncUserExtraccionEtapaPresets:', e); }
    },

    fetchUserIonometro: async function (userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('ionometro_seguimientos').eq('id', userId).single();
        if (error) {
          if (error.code !== 'PGRST116') console.warn('⚠️ Supabase fetch ionometro_seguimientos:', error.message);
          return null;
        }
        return data && data.ionometro_seguimientos && typeof data.ionometro_seguimientos === 'object'
          ? data.ionometro_seguimientos
          : null;
      } catch (e) { return null; }
    },

    syncUserIonometro: async function (userId, bucket) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const payload = bucket && typeof bucket === 'object'
          ? bucket
          : { version: 1, tables: [], updatedAt: Date.now() };
        const { error } = await client.from('profiles').update({
          ionometro_seguimientos: payload,
          updated_at: new Date().toISOString()
        }).eq('id', userId);
        if (error) console.warn('⚠️ Supabase sync ionometro_seguimientos:', error.message);
      } catch (e) { console.warn('⚠️ syncUserIonometro:', e); }
    },

    /** Obtener bloque de notas del usuario desde Supabase (profiles.user_notes). Requiere columna user_notes (text) en profiles. */
    fetchUserNotes: async function(userId) {
      if (!userId || !UUID_REGEX.test(String(userId))) return null;
      const client = getClient();
      if (!client) return null;
      try {
        const { data, error } = await client.from('profiles').select('user_notes').eq('id', userId).single();
        if (error) {
          if (error.code !== 'PGRST116') console.warn('⚠️ Supabase fetch user_notes:', error.message);
          return null;
        }
        return (data && data.user_notes != null) ? String(data.user_notes) : null;
      } catch (e) {
        return null;
      }
    },

    /** Sincronizar bloque de notas del usuario a Supabase (profiles.user_notes). Requiere columna user_notes (text) en profiles. */
    syncUserNotes: async function(userId, htmlContent) {
      if (!userId || !UUID_REGEX.test(String(userId))) return;
      const client = getClient();
      if (!client) return;
      try {
        const { error } = await client.from('profiles').update({
          user_notes: typeof htmlContent === 'string' ? htmlContent : ''
        }).eq('id', userId);
        if (error) {
          console.warn('⚠️ Supabase sync user_notes:', error.message);
          return;
        }
        console.log('☁️ Bloque de notas sincronizado a la nube');
      } catch (e) {
        console.warn('⚠️ syncUserNotes:', e);
      }
    },

    /** Obtener reportes del usuario para un proyecto desde Supabase (tabla reports) */
    fetchUserReports: async function(userId, projectId) {
      if (!userId || !UUID_REGEX.test(String(userId)) || !projectId) {
        lastFetchReportsError = 'INVALID_SCOPE';
        return [];
      }
      const client = getClient();
      if (!client) {
        lastFetchReportsError = 'NO_CLIENT';
        return [];
      }
      try {
        // Igual que en proyectos: esperar brevemente a que la sesión se hidrate
        // para evitar "vacío falso" por RLS al entrar desde otro equipo.
        let hasSession = false;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            const sessionRes = await client.auth.getSession();
            hasSession = !!(sessionRes && sessionRes.data && sessionRes.data.session);
          } catch (sessionErr) {
            hasSession = false;
          }
          if (hasSession) break;
          if (attempt < 3) {
            await new Promise(function(r) { setTimeout(r, 350); });
          }
        }
        if (!hasSession) {
          lastFetchReportsError = 'NO_SESSION';
          console.warn('⚠️ Supabase fetch reports: sesión no lista');
          return [];
        }

        const { data, error } = await client.from('reports').select('id, data, created_at').eq('user_id', userId).eq('project_id', projectId).order('created_at', { ascending: false });
        if (error) {
          const msg = (error && error.message) ? String(error.message) : '';
          lastFetchReportsError = msg || 'QUERY_ERROR';
          console.warn('⚠️ Supabase fetch reports:', error.message);
          return [];
        }
        lastFetchReportsError = null;
        return (data || []).map(function(r) {
          const report = r.data && typeof r.data === 'object' ? r.data : {};
          if (r.id && !report.id) report.id = r.id;
          if (r.created_at && !report.timestamp) report.timestamp = r.created_at;
          return report;
        });
      } catch (e) {
        lastFetchReportsError = (e && e.message) ? e.message : 'FETCH_ERROR';
        console.warn('⚠️ Supabase fetch reports:', e);
        return [];
      }
    },
    getLastFetchReportsError: function() {
      return lastFetchReportsError;
    },

    /** Sincronizar un reporte a Supabase (insert/upsert por id). Devuelve true solo si el upsert terminó bien. */
    syncReport: async function(userId, projectId, reportData) {
      if (!userId || !UUID_REGEX.test(String(userId)) || !projectId || !reportData || typeof reportData !== 'object') return false;
      const reportId = reportData.id || 'report_' + Date.now();
      const client = getClient();
      if (!client) {
        console.warn('⚠️ Sync reporte: no hay cliente Supabase (revisa supabase-config.js)');
        return false;
      }
      try {
        // Esperar hidratación de sesión (mismo criterio que fetchUserReports).
        let hasSession = false;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            const sessionRes = await client.auth.getSession();
            hasSession = !!(sessionRes && sessionRes.data && sessionRes.data.session);
          } catch (sessionErr) {
            hasSession = false;
          }
          if (hasSession) break;
          if (attempt < 3) {
            await new Promise(function(r) { setTimeout(r, 350); });
          }
        }
        if (!hasSession) {
          console.warn('⚠️ Sync reporte: no hay sesión de Supabase. Cierra sesión y vuelve a iniciar sesión desde la pantalla de Login para que los reportes se guarden en la nube.');
          return false;
        }
        var payload = Object.assign({}, reportData);
        // Historial entre equipos: metadatos + selectedSections. HTML solo si se está compartiendo
        // (shareToken + reportHTML) o si el payload es pequeño. Evita fallos por Radar/base64 enormes.
        // Preferir Storage (shareHtmlPath): no meter reportHTML gigante en JSONB.
        var shareHtmlPath = String(payload.shareHtmlPath || payload.share_html_path || '').trim();
        var htmlLen = typeof payload.reportHTML === 'string' ? payload.reportHTML.length : 0;
        var sharingWithHtml = !!(payload.shareToken && payload.shareEnabled !== false && htmlLen > 0);
        if (shareHtmlPath) {
          delete payload.reportHTML;
          htmlLen = 0;
        } else if (htmlLen > 400000 && !sharingWithHtml) {
          delete payload.reportHTML;
          htmlLen = 0;
        }
        try {
          const { data: existingRows, error: fetchErr } = await client
            .from('reports')
            .select('data')
            .eq('id', reportId)
            .limit(1);
          if (!fetchErr && existingRows && existingRows[0] && existingRows[0].data && typeof existingRows[0].data === 'object') {
            const ex = existingRows[0].data;
            const exToken = String(ex.shareToken || ex.share_token || '').trim();
            const inToken = String(payload.shareToken || payload.share_token || '').trim();
            if (!inToken && exToken) {
              payload.shareToken = exToken;
              if (payload.shareEnabled === undefined && ex.shareEnabled !== undefined) payload.shareEnabled = ex.shareEnabled;
              if (!payload.shareCreatedAt && ex.shareCreatedAt) payload.shareCreatedAt = ex.shareCreatedAt;
            }
            const exPath = String(ex.shareHtmlPath || ex.share_html_path || '').trim();
            if (!shareHtmlPath && exPath) {
              payload.shareHtmlPath = exPath;
              shareHtmlPath = exPath;
              delete payload.reportHTML;
              htmlLen = 0;
            }
            // Conservar HTML de share ya subido si este sync es solo metadatos (y no hay path en Storage).
            if (
              !shareHtmlPath &&
              (!payload.reportHTML || typeof payload.reportHTML !== 'string' || !payload.reportHTML.trim()) &&
              typeof ex.reportHTML === 'string' &&
              ex.reportHTML.trim()
            ) {
              payload.reportHTML = ex.reportHTML;
            }
          }
        } catch (mergeErr) {
          console.warn('⚠️ syncReport merge:', mergeErr);
        }
        payload.shareExpiresAt = null;
        const row = {
          id: reportId,
          user_id: userId,
          project_id: String(projectId),
          data: payload,
          created_at: (reportData.timestamp && new Date(reportData.timestamp).toISOString()) || new Date().toISOString()
        };
        let { error } = await client.from('reports').upsert(row, { onConflict: 'id', ignoreDuplicates: false });
        // Reintento sin HTML si el payload fue demasiado grande.
        if (error && payload.reportHTML) {
          const msg = String(error.message || error.code || '');
          if (/too large|payload|bytes|request entity|413|540|statement timeout|json/i.test(msg) || htmlLen > 200000) {
            console.warn('⚠️ Sync reporte: reintentando sin reportHTML por tamaño:', msg);
            delete payload.reportHTML;
            row.data = payload;
            const retry = await client.from('reports').upsert(row, { onConflict: 'id', ignoreDuplicates: false });
            error = retry.error;
          }
        }
        if (error) {
          console.error('⚠️ Supabase sync report falló:', error.code || error.message, error.message);
          return false;
        }
        console.log('☁️ Reporte sincronizado a la nube:', reportId);
        return true;
      } catch (e) {
        console.warn('⚠️ syncReport:', e);
        return false;
      }
    },

    /**
     * Sube el HTML de vista compartida a Storage (evita el tope ~6 MB de Netlify en /api/report-view).
     * @returns {Promise<string|null>} path relativo en bucket report-shares
     */
    uploadReportShareHtml: async function(userId, reportId, html) {
      if (!userId || !UUID_REGEX.test(String(userId)) || !reportId) return null;
      const raw = typeof html === 'string' ? html : '';
      if (!raw.trim()) return null;
      const client = getClient();
      if (!client) {
        console.warn('⚠️ uploadReportShareHtml: sin cliente Supabase');
        return null;
      }
      try {
        let hasSession = false;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            const sessionRes = await client.auth.getSession();
            hasSession = !!(sessionRes && sessionRes.data && sessionRes.data.session);
          } catch (sessionErr) {
            hasSession = false;
          }
          if (hasSession) break;
          if (attempt < 3) await new Promise(function(r) { setTimeout(r, 350); });
        }
        if (!hasSession) {
          console.warn('⚠️ uploadReportShareHtml: sin sesión');
          return null;
        }
        const safeId = String(reportId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        const path = String(userId) + '/' + safeId + '.html';
        // text/html (sin charset en contentType): algunos signed URLs de Storage
        // servían text/plain y el navegador mostraba el código HTML crudo.
        const blob = new Blob([raw], { type: 'text/html' });
        const { error } = await client.storage.from('report-shares').upload(path, blob, {
          upsert: true,
          contentType: 'text/html',
          cacheControl: '3600'
        });
        if (error) {
          console.error('⚠️ uploadReportShareHtml:', error.message || error);
          return null;
        }
        console.log('☁️ HTML de vista compartida en Storage:', path);
        return path;
      } catch (e) {
        console.warn('⚠️ uploadReportShareHtml:', e);
        return null;
      }
    },

    /** Eliminar un reporte en la nube por id */
    deleteReport: async function(reportId) {
      if (!reportId) return false;
      const client = getClient();
      if (!client) return false;
      try {
        const { error } = await client.from('reports').delete().eq('id', reportId);
        if (error) {
          console.warn('⚠️ Supabase delete report:', error.message);
          return false;
        }
        return true;
      } catch (e) {
        console.warn('⚠️ Supabase delete report:', e);
        return false;
      }
    }
  };

  window.nutriplantSyncUserChatNoProjectToCloud = function(userId, messages) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserChatNoProject) {
      window.nutriplantSupabaseProjects.syncUserChatNoProject(userId, messages);
    }
  };

  /** Sincronizar catálogo de enmiendas personalizadas a la nube (por usuario). Devuelve Promise para poder await y que otro navegador/dispositivo vea el catálogo. */
  window.nutriplantSyncCustomAmendmentsToCloud = function(userId, customAmendments) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomAmendments) {
      return window.nutriplantSupabaseProjects.syncUserCustomAmendments(userId, customAmendments);
    }
    return Promise.resolve();
  };

  /** Obtener enmiendas personalizadas desde la nube (por usuario) */
  window.nutriplantFetchCustomAmendmentsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomAmendments) {
      return window.nutriplantSupabaseProjects.fetchUserCustomAmendments(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar catálogo de materiales granulares personalizados a la nube (por usuario) */
  window.nutriplantSyncCustomGranularMaterialsToCloud = function(userId, customGranularMaterials) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomGranularMaterials) {
      window.nutriplantSupabaseProjects.syncUserCustomGranularMaterials(userId, customGranularMaterials);
    }
  };

  /** Obtener materiales granulares personalizados desde la nube (por usuario) */
  window.nutriplantFetchCustomGranularMaterialsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomGranularMaterials) {
      return window.nutriplantSupabaseProjects.fetchUserCustomGranularMaterials(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar catálogo de cultivos granulares personalizados a la nube (por usuario) */
  window.nutriplantSyncCustomGranularCropsToCloud = function(userId, customGranularCrops) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomGranularCrops) {
      return window.nutriplantSupabaseProjects.syncUserCustomGranularCrops(userId, customGranularCrops);
    }
    return Promise.resolve();
  };

  /** Obtener cultivos granulares personalizados desde la nube (por usuario) */
  window.nutriplantFetchCustomGranularCropsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomGranularCrops) {
      return window.nutriplantSupabaseProjects.fetchUserCustomGranularCrops(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar catálogo de fertilizantes solubles (fertirriego) a la nube (por usuario) */
  window.nutriplantSyncCustomFertiMaterialsToCloud = function(userId, customFertiMaterials) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomFertiMaterials) {
      window.nutriplantSupabaseProjects.syncUserCustomFertiMaterials(userId, customFertiMaterials);
    }
  };

  /** Obtener fertilizantes solubles personalizados desde la nube (por usuario) */
  window.nutriplantFetchCustomFertiMaterialsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomFertiMaterials) {
      return window.nutriplantSupabaseProjects.fetchUserCustomFertiMaterials(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar catálogo de cultivos fertirriego personalizados a la nube (por usuario) */
  window.nutriplantSyncCustomFertiCropsToCloud = function(userId, customFertiCrops) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomFertiCrops) {
      return window.nutriplantSupabaseProjects.syncUserCustomFertiCrops(userId, customFertiCrops);
    }
    return Promise.resolve();
  };

  /** Obtener cultivos fertirriego personalizados desde la nube (por usuario) */
  window.nutriplantFetchCustomFertiCropsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomFertiCrops) {
      return window.nutriplantSupabaseProjects.fetchUserCustomFertiCrops(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar catálogo de fertilizantes hidroponía personalizados a la nube (por usuario) */
  window.nutriplantSyncCustomHydroMaterialsToCloud = function(userId, customHydroMaterials) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomHydroMaterials) {
      window.nutriplantSupabaseProjects.syncUserCustomHydroMaterials(userId, customHydroMaterials);
    }
  };

  /** Obtener fertilizantes hidroponía personalizados desde la nube (por usuario) */
  window.nutriplantFetchCustomHydroMaterialsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomHydroMaterials) {
      return window.nutriplantSupabaseProjects.fetchUserCustomHydroMaterials(userId);
    }
    return Promise.resolve(null);
  };

  window.nutriplantSyncCustomHydroSolutionsToCloud = function(userId, solutions) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomHydroSolutions) {
      return window.nutriplantSupabaseProjects.syncUserCustomHydroSolutions(userId, solutions);
    }
    return Promise.resolve();
  };

  window.nutriplantFetchCustomHydroSolutionsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomHydroSolutions) {
      return window.nutriplantSupabaseProjects.fetchUserCustomHydroSolutions(userId);
    }
    return Promise.resolve(null);
  };

  window.nutriplantSyncCustomHydroCycleProgramsToCloud = function(userId, programs) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserCustomHydroCyclePrograms) {
      return window.nutriplantSupabaseProjects.syncUserCustomHydroCyclePrograms(userId, programs);
    }
    return Promise.resolve();
  };

  window.nutriplantFetchCustomHydroCycleProgramsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserCustomHydroCyclePrograms) {
      return window.nutriplantSupabaseProjects.fetchUserCustomHydroCyclePrograms(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar bloque de notas del usuario a la nube (profiles.user_notes). Requiere columna user_notes en profiles. */
  window.nutriplantSyncUserNotesToCloud = function(userId, htmlContent) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserNotes) {
      return window.nutriplantSupabaseProjects.syncUserNotes(userId, htmlContent);
    }
    return Promise.resolve();
  };

  /** Obtener biblioteca de curvas extracción/etapa desde la nube (por usuario) */
  window.nutriplantFetchExtraccionEtapaPresetsFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserExtraccionEtapaPresets) {
      return window.nutriplantSupabaseProjects.fetchUserExtraccionEtapaPresets(userId);
    }
    return Promise.resolve(null);
  };

  /** Sincronizar biblioteca de curvas extracción/etapa a la nube (por usuario) */
  window.nutriplantSyncExtraccionEtapaPresetsToCloud = function(userId, presetsBucket) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncUserExtraccionEtapaPresets) {
      window.nutriplantSupabaseProjects.syncUserExtraccionEtapaPresets(userId, presetsBucket);
    }
  };

  /** Obtener bloque de notas del usuario desde la nube (profiles.user_notes). Requiere columna user_notes en profiles. */
  window.nutriplantLoadUserNotesFromCloud = function(userId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserNotes) {
      return window.nutriplantSupabaseProjects.fetchUserNotes(userId);
    }
    return Promise.resolve(null);
  };

  /** Obtener reportes del usuario para un proyecto desde la nube */
  window.nutriplantFetchReportsFromCloud = function(userId, projectId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.fetchUserReports) {
      return window.nutriplantSupabaseProjects.fetchUserReports(userId, projectId);
    }
    return Promise.resolve([]);
  };

  window.nutriplantGetLastFetchReportsError = function() {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.getLastFetchReportsError) {
      return window.nutriplantSupabaseProjects.getLastFetchReportsError();
    }
    return null;
  };

  /** Sincronizar un reporte a la nube */
  window.nutriplantSyncReportToCloud = function(userId, projectId, reportData) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncReport) {
      return window.nutriplantSupabaseProjects.syncReport(userId, projectId, reportData);
    }
    return Promise.resolve(false);
  };

  /** Eliminar un reporte en la nube por id */
  window.nutriplantDeleteReportFromCloud = function(reportId) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.deleteReport) {
      return window.nutriplantSupabaseProjects.deleteReport(reportId);
    }
    return Promise.resolve(false);
  };

  // Definir la función de sincronización que usa project-storage.js
  window.nutriplantSyncProjectToCloud = function(projectId, projectData) {
    if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncProject) {
      window.nutriplantSupabaseProjects.syncProject(projectId, projectData);
    }
  };

  // Cuando el usuario recupera la conexión, sincronizar lo guardado en localStorage a la nube
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', function() {
      if (!window.nutriplantSupabaseProjects || !window.nutriplantSupabaseProjects.isSupabaseUser()) return;
      setTimeout(function() {
        if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.syncAllLocalProjectsToCloud) {
          window.nutriplantSupabaseProjects.syncAllLocalProjectsToCloud();
        }
        if (window.nutriplantSupabaseProjects && window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync) {
          window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync();
        }
      }, 1500);
    });
    // Antes de cambiar de pestaña o minimizar: enviar debounce pendiente para no perder la última versión en nube
    document.addEventListener('visibilitychange', function() {
      if (!window.nutriplantSupabaseProjects) return;
      if (document.hidden) {
        // Alt-tab corto no debe forzar flush inmediato.
        scheduleHiddenFlush();
      } else {
        // Si vuelve rápido al dashboard, cancelar el flush diferido.
        clearHiddenFlushTimer();
      }
    });
    window.addEventListener('pagehide', function() {
      if (window.nutriplantSupabaseProjects) {
        clearHiddenFlushTimer();
        if (window.nutriplantSupabaseProjects.flushPendingProjectCloudSync) {
          window.nutriplantSupabaseProjects.flushPendingProjectCloudSync();
        }
        if (window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync) {
          window.nutriplantSupabaseProjects.flushPendingUserChatNoProjectSync();
        }
      }
    });
  }
})();
