/**
 * NutriPlant PRO Admin — sección FieldKYA SALES
 * Superadmin: ver todas las empresas o filtrar por org / vendedor.
 */
(function (global) {
  'use strict';

  var state = {
    orgs: [],
    members: [],
    customers: [],
    activities: [],
    orgId: '',
    sellerId: '',
    profilesById: {}
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sbClient() {
    if (typeof global.getSupabaseClient === 'function') {
      try {
        var existing = global.getSupabaseClient();
        if (existing) return existing;
      } catch (e) { /* fall through */ }
    }
    var cfg = global.NUTRIPLANT_SUPABASE;
    if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return null;
    if (!global.supabase || !global.supabase.createClient) return null;
    if (!global._fieldkyaAdminSb) {
      global._fieldkyaAdminSb = global.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
    }
    return global._fieldkyaAdminSb;
  }

  function roleLabel(role) {
    if (role === 'admin') return 'Admin empresa';
    if (role === 'coordinator') return 'Coordinador';
    return 'Vendedor';
  }

  function trafficLabel(status) {
    if (status === 'done') return 'Hecha';
    if (status === 'in_progress') return 'En proceso';
    return 'Por hacer';
  }

  async function loadProfiles(sb, userIds) {
    var ids = (userIds || []).filter(Boolean);
    var uniq = [];
    ids.forEach(function (id) {
      if (uniq.indexOf(id) === -1) uniq.push(id);
    });
    if (!uniq.length) return {};
    var res = await sb.from('profiles').select('id, email, full_name').in('id', uniq);
    var map = {};
    if (res.data) {
      res.data.forEach(function (p) {
        map[p.id] = p;
      });
    }
    return map;
  }

  function personLabel(userId) {
    var p = state.profilesById[userId];
    if (!p) return userId ? String(userId).slice(0, 8) + '…' : '—';
    return p.full_name || p.email || userId;
  }

  async function refreshData() {
    var sb = sbClient();
    var view = document.getElementById('fieldkyaAdminView');
    if (!sb) {
      if (view) {
        view.innerHTML =
          '<p style="color:#b91c1c;">No hay cliente Supabase. Revisa supabase-config.</p>';
      }
      return;
    }

    var orgRes = await sb
      .from('fieldkya_organizations')
      .select('id, name, country, tax_id_label, status, seat_limit, created_at')
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (orgRes.error) {
      if (view) {
        view.innerHTML =
          '<p style="color:#b91c1c;">Error: ' +
          esc(orgRes.error.message) +
          '</p><p style="color:#64748b;font-size:13px;">¿Corriste los SQL FieldKYA Paso 1–3?</p>';
      }
      return;
    }

    state.orgs = orgRes.data || [];
    if (state.orgId && !state.orgs.some(function (o) { return o.id === state.orgId; })) {
      state.orgId = '';
    }

    var memQ = sb
      .from('fieldkya_memberships')
      .select('id, organization_id, user_id, role, status, invited_email, created_at')
      .is('deleted_at', null)
      .eq('status', 'active');
    if (state.orgId) memQ = memQ.eq('organization_id', state.orgId);
    var memRes = await memQ.order('created_at', { ascending: false });
    state.members = memRes.data || [];

    var custQ = sb
      .from('fieldkya_customers')
      .select('id, organization_id, owner_user_id, commercial_class, name, phone, key_person_name, created_at')
      .is('deleted_at', null);
    if (state.orgId) custQ = custQ.eq('organization_id', state.orgId);
    var custRes = await custQ.order('created_at', { ascending: false }).limit(200);
    state.customers = custRes.error ? [] : (custRes.data || []);

    var actQ = sb
      .from('fieldkya_activities')
      .select(
        'id, organization_id, customer_id, traffic_status, title, comments, activity_date, responsible_user_id, created_at'
      )
      .is('deleted_at', null);
    if (state.orgId) actQ = actQ.eq('organization_id', state.orgId);
    var actRes = await actQ.order('activity_date', { ascending: false }).limit(100);
    state.activities = actRes.error ? [] : (actRes.data || []);

    if (state.sellerId) {
      state.customers = state.customers.filter(function (c) {
        return c.owner_user_id === state.sellerId;
      });
      state.activities = state.activities.filter(function (a) {
        return a.responsible_user_id === state.sellerId;
      });
      state.members = state.members.filter(function (m) {
        return m.user_id === state.sellerId || m.role === 'admin';
      });
    }

    var userIds = [];
    state.members.forEach(function (m) { userIds.push(m.user_id); });
    state.customers.forEach(function (c) { userIds.push(c.owner_user_id); });
    state.activities.forEach(function (a) { userIds.push(a.responsible_user_id); });
    state.profilesById = await loadProfiles(sb, userIds);

    render();
  }

  function orgName(id) {
    var o = state.orgs.find(function (x) { return x.id === id; });
    return o ? o.name : id;
  }

  function customerName(id) {
    var c = state.customers.find(function (x) { return x.id === id; });
    if (c) return c.name;
    return 'Cliente';
  }

  function render() {
    var view = document.getElementById('fieldkyaAdminView');
    if (!view) return;

    var sellers = state.members.filter(function (m) {
      return m.role === 'seller' || m.role === 'coordinator' || m.role === 'admin';
    });

    var orgOptions =
      '<option value="">Todas las empresas</option>' +
      state.orgs
        .map(function (o) {
          return (
            '<option value="' +
            esc(o.id) +
            '"' +
            (o.id === state.orgId ? ' selected' : '') +
            '>' +
            esc(o.name) +
            '</option>'
          );
        })
        .join('');

    var sellerOptions =
      '<option value="">Todos (admin + vendedores)</option>' +
      sellers
        .map(function (m) {
          return (
            '<option value="' +
            esc(m.user_id) +
            '"' +
            (m.user_id === state.sellerId ? ' selected' : '') +
            '>' +
            esc(personLabel(m.user_id)) +
            ' · ' +
            esc(roleLabel(m.role)) +
            (state.orgId ? '' : ' · ' + esc(orgName(m.organization_id))) +
            '</option>'
          );
        })
        .join('');

    var todo = 0;
    var progress = 0;
    var done = 0;
    state.activities.forEach(function (a) {
      if (a.traffic_status === 'done') done += 1;
      else if (a.traffic_status === 'in_progress') progress += 1;
      else todo += 1;
    });

    var membersHtml = state.members.length
      ? state.members
          .map(function (m) {
            return (
              '<tr>' +
              '<td>' +
              esc(personLabel(m.user_id)) +
              '</td>' +
              '<td>' +
              esc(roleLabel(m.role)) +
              '</td>' +
              '<td>' +
              esc(orgName(m.organization_id)) +
              '</td>' +
              '<td>' +
              esc(m.invited_email || '—') +
              '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="4" style="color:#64748b;">Sin integrantes en este filtro.</td></tr>';

    var customersHtml = state.customers.length
      ? state.customers
          .slice(0, 40)
          .map(function (c) {
            return (
              '<tr>' +
              '<td>' +
              esc(c.name) +
              ' <span style="font-size:11px;color:#64748b;">(' +
              esc(c.commercial_class === 'client' ? 'cliente' : 'prospecto') +
              ')</span></td>' +
              '<td>' +
              esc(personLabel(c.owner_user_id)) +
              '</td>' +
              '<td>' +
              esc(orgName(c.organization_id)) +
              '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="3" style="color:#64748b;">Sin clientes/prospectos en este filtro.</td></tr>';

    var actsHtml = state.activities.length
      ? state.activities
          .slice(0, 40)
          .map(function (a) {
            return (
              '<tr>' +
              '<td>' +
              esc(a.activity_date || '') +
              '</td>' +
              '<td>' +
              esc(a.title || a.comments || 'Actividad') +
              '</td>' +
              '<td>' +
              esc(trafficLabel(a.traffic_status)) +
              '</td>' +
              '<td>' +
              esc(personLabel(a.responsible_user_id)) +
              '</td>' +
              '<td>' +
              esc(orgName(a.organization_id)) +
              '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="5" style="color:#64748b;">Sin actividades en este filtro.</td></tr>';

    view.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;">' +
      '<img src="../assets/Logo%20FieldKYA.png" alt="FieldKYA" style="height:40px;width:auto;display:block;object-fit:contain;" />' +
      '</div>' +
      '<div>' +
      '<div style="font-weight:800;color:#0A205F;font-size:18px;">FieldKYA <span style="color:#0B3EA8;">SALES</span></div>' +
      '<div style="font-size:12px;color:#64748b;">Know Your Activities. Panel superadmin · filtrar por empresa o vendedor</div>' +
      '</div></div>' +
      '<a href="../fieldkya/" target="_blank" rel="noopener" class="btn-admin secondary" style="text-decoration:none;">Abrir panel FieldKYA</a>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:14px;">' +
      '<label style="font-size:12px;font-weight:700;color:#334155;">Empresa' +
      '<select id="fkAdminOrgFilter" style="display:block;width:100%;margin-top:4px;height:40px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;">' +
      orgOptions +
      '</select></label>' +
      '<label style="font-size:12px;font-weight:700;color:#334155;">Admin / vendedor' +
      '<select id="fkAdminSellerFilter" style="display:block;width:100%;margin-top:4px;height:40px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;">' +
      sellerOptions +
      '</select></label>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:16px;">' +
      '<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:12px;"><div style="font-size:22px;font-weight:800;color:#0B3EA8;">' +
      state.orgs.length +
      '</div><div style="font-size:12px;color:#64748b;">Empresas</div></div>' +
      '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;"><div style="font-size:22px;font-weight:800;color:#0A205F;">' +
      state.members.length +
      '</div><div style="font-size:12px;color:#64748b;">Integrantes</div></div>' +
      '<div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:12px;"><div style="font-size:22px;font-weight:800;color:#166534;">' +
      state.customers.length +
      '</div><div style="font-size:12px;color:#64748b;">Clientes / prospectos</div></div>' +
      '<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px;"><div style="font-size:22px;font-weight:800;color:#c2410c;">' +
      state.activities.length +
      '</div><div style="font-size:12px;color:#64748b;">Actividades</div></div>' +
      '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:12px;"><div style="font-size:18px;font-weight:800;color:#991b1b;">' +
      todo +
      ' / ' +
      progress +
      ' / ' +
      done +
      '</div><div style="font-size:12px;color:#64748b;">Por hacer / proceso / hechas</div></div>' +
      '</div>' +
      (state.orgId
        ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-bottom:16px;">' +
          '<div style="border:1px solid #bfdbfe;background:#eff6ff;border-radius:12px;padding:12px;">' +
          '<h3 style="margin:0 0 8px;font-size:14px;color:#0A205F;">Dar de alta integrante</h3>' +
          '<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Correo ya registrado en NutriPlant. Queda en la empresa filtrada.</p>' +
          '<form id="fkAdminAddMemberForm">' +
          '<input id="fkAdminMemberEmail" type="email" required placeholder="correo@empresa.com" style="width:100%;box-sizing:border-box;height:38px;margin-bottom:8px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;" />' +
          '<select id="fkAdminMemberRole" style="width:100%;height:38px;margin-bottom:8px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;">' +
          '<option value="seller">Vendedor</option><option value="coordinator">Coordinador</option><option value="admin">Admin empresa</option>' +
          '</select>' +
          '<button type="submit" class="btn-admin" style="width:100%;">Agregar al equipo</button>' +
          '</form></div>' +
          '<div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;padding:12px;">' +
          '<h3 style="margin:0 0 8px;font-size:14px;color:#0A205F;">Alta cliente / prospecto</h3>' +
          '<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Asignable a un vendedor de la empresa.</p>' +
          '<form id="fkAdminAddCustomerForm">' +
          '<select id="fkAdminCustClass" style="width:100%;height:38px;margin-bottom:8px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;"><option value="prospect">Prospecto</option><option value="client">Cliente</option></select>' +
          '<input id="fkAdminCustName" required placeholder="Nombre empresa *" style="width:100%;box-sizing:border-box;height:38px;margin-bottom:8px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;" />' +
          '<select id="fkAdminCustOwner" style="width:100%;height:38px;margin-bottom:8px;border:1px solid #cbd5e1;border-radius:8px;padding:0 8px;">' +
          '<option value="">Yo (admin NutriPlant)</option>' +
          sellers
            .map(function (m) {
              return (
                '<option value="' +
                esc(m.user_id) +
                '">' +
                esc(personLabel(m.user_id)) +
                ' · ' +
                esc(roleLabel(m.role)) +
                '</option>'
              );
            })
            .join('') +
          '</select>' +
          '<button type="submit" class="btn-admin" style="width:100%;">Guardar ficha</button>' +
          '</form></div></div>'
        : '<p style="color:#64748b;font-size:13px;margin:0 0 14px;">Elige una <strong>empresa</strong> arriba para dar de alta vendedores o clientes desde aquí.</p>') +
      '<h3 style="margin:0 0 8px;color:#0A205F;font-size:15px;">Equipo (admin empresa + vendedores)</h3>' +
      '<div style="overflow:auto;margin-bottom:16px;border:1px solid #e2e8f0;border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<thead><tr style="background:#f8fafc;text-align:left;">' +
      '<th style="padding:8px;">Persona</th><th style="padding:8px;">Rol</th><th style="padding:8px;">Empresa</th><th style="padding:8px;">Correo</th>' +
      '</tr></thead><tbody>' +
      membersHtml +
      '</tbody></table></div>' +
      '<h3 style="margin:0 0 8px;color:#0A205F;font-size:15px;">Clientes / prospectos</h3>' +
      '<div style="overflow:auto;margin-bottom:16px;border:1px solid #e2e8f0;border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<thead><tr style="background:#f8fafc;text-align:left;">' +
      '<th style="padding:8px;">Nombre</th><th style="padding:8px;">Responsable</th><th style="padding:8px;">Empresa</th>' +
      '</tr></thead><tbody>' +
      customersHtml +
      '</tbody></table></div>' +
      '<h3 style="margin:0 0 8px;color:#0A205F;font-size:15px;">Actividades recientes</h3>' +
      '<div style="overflow:auto;border:1px solid #e2e8f0;border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<thead><tr style="background:#f8fafc;text-align:left;">' +
      '<th style="padding:8px;">Fecha</th><th style="padding:8px;">Título</th><th style="padding:8px;">Semáforo</th><th style="padding:8px;">Responsable</th><th style="padding:8px;">Empresa</th>' +
      '</tr></thead><tbody>' +
      actsHtml +
      '</tbody></table></div>';

    var orgSel = document.getElementById('fkAdminOrgFilter');
    var sellerSel = document.getElementById('fkAdminSellerFilter');
    if (orgSel) {
      orgSel.onchange = function () {
        state.orgId = orgSel.value || '';
        state.sellerId = '';
        refreshData();
      };
    }
    if (sellerSel) {
      sellerSel.onchange = function () {
        state.sellerId = sellerSel.value || '';
        refreshData();
      };
    }

    var addMemberForm = document.getElementById('fkAdminAddMemberForm');
    if (addMemberForm) {
      addMemberForm.onsubmit = async function (e) {
        e.preventDefault();
        var sb = sbClient();
        if (!sb || !state.orgId) return;
        var email = (document.getElementById('fkAdminMemberEmail').value || '').trim();
        var role = document.getElementById('fkAdminMemberRole').value || 'seller';
        try {
          var prof = await sb.from('profiles').select('id, email').ilike('email', email).maybeSingle();
          if (prof.error) throw new Error(prof.error.message);
          if (!prof.data || !prof.data.id) throw new Error('No encontré ese correo en profiles.');
          var session = await sb.auth.getSession();
          var me = session && session.data && session.data.session && session.data.session.user;
          var up = await sb.from('fieldkya_memberships').upsert(
            {
              organization_id: state.orgId,
              user_id: prof.data.id,
              role: role,
              status: 'active',
              invited_email: prof.data.email || email,
              invited_by: me ? me.id : null,
              deleted_at: null
            },
            { onConflict: 'organization_id,user_id' }
          );
          if (up.error) throw new Error(up.error.message);
          alert('Integrante agregado.');
          await refreshData();
        } catch (err) {
          alert((err && err.message) || 'No se pudo agregar');
        }
      };
    }

    var addCustForm = document.getElementById('fkAdminAddCustomerForm');
    if (addCustForm) {
      addCustForm.onsubmit = async function (e) {
        e.preventDefault();
        var sb = sbClient();
        if (!sb || !state.orgId) return;
        var name = (document.getElementById('fkAdminCustName').value || '').trim();
        var commercialClass = document.getElementById('fkAdminCustClass').value || 'prospect';
        var owner = document.getElementById('fkAdminCustOwner').value || '';
        if (!name) {
          alert('Nombre obligatorio');
          return;
        }
        try {
          var session = await sb.auth.getSession();
          var me = session && session.data && session.data.session && session.data.session.user;
          var ownerId = owner || (me && me.id);
          if (!ownerId) throw new Error('Falta responsable');
          var ins = await sb.from('fieldkya_customers').insert({
            organization_id: state.orgId,
            owner_user_id: ownerId,
            commercial_class: commercialClass,
            commercial_status: commercialClass === 'client' ? 'active' : 'prospect',
            business_type: 'other',
            name: name
          });
          if (ins.error) throw new Error(ins.error.message);
          alert('Cliente/prospecto guardado.');
          await refreshData();
        } catch (err) {
          alert((err && err.message) || 'No se pudo guardar');
        }
      };
    }
  }

  function closeFieldkyaAdmin() {
    var modal = document.getElementById('fieldkyaAdminModal');
    if (modal) modal.style.display = 'none';
  }

  async function showFieldkyaAdmin(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    var modal = document.getElementById('fieldkyaAdminModal');
    var view = document.getElementById('fieldkyaAdminView');
    if (!modal || !view) return;
    modal.style.display = 'flex';
    view.innerHTML = '<p style="color:#64748b;">Cargando FieldKYA SALES…</p>';
    try {
      await refreshData();
    } catch (e) {
      view.innerHTML =
        '<p style="color:#b91c1c;">' + esc((e && e.message) || 'Error al cargar') + '</p>';
    }
  }

  async function refreshFieldkyaOrgCount() {
    var el = document.getElementById('fieldkyaOrgsCount');
    if (!el) return;
    try {
      var sb = sbClient();
      if (!sb) return;
      var res = await sb
        .from('fieldkya_organizations')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null);
      if (res.error) return;
      el.textContent = String(res.count != null ? res.count : 0);
    } catch (e) { /* ignore */ }
  }

  global.showFieldkyaAdmin = showFieldkyaAdmin;
  global.closeFieldkyaAdmin = closeFieldkyaAdmin;
  global.refreshFieldkyaOrgCount = refreshFieldkyaOrgCount;

  document.addEventListener('DOMContentLoaded', function () {
    refreshFieldkyaOrgCount();
  });
})(typeof window !== 'undefined' ? window : globalThis);
