(function (global) {
  'use strict';

  function errMsg(res, fallback) {
    if (res && res.error && res.error.message) return res.error.message;
    return fallback || 'Error de datos';
  }

  async function listOrganizations(sb) {
    var res = await sb
      .from('fieldkya_organizations')
      .select('id, name, legal_name, country, tax_id_label, status, seat_limit, created_at')
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function createOrganization(sb, row, userId) {
    var payload = {
      name: String(row.name || '').trim(),
      legal_name: String(row.legal_name || '').trim(),
      country: String(row.country || '').trim(),
      tax_id_label: String(row.tax_id_label || 'RFC').trim() || 'RFC',
      status: 'active',
      seat_limit: Math.max(1, parseInt(row.seat_limit, 10) || 1),
      created_by: userId || null
    };
    if (!payload.name) throw new Error('El nombre de la empresa es obligatorio.');
    var res = await sb.from('fieldkya_organizations').insert(payload).select('id').single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function ensureAdminMembership(sb, orgId, userId) {
    var existing = await sb
      .from('fieldkya_memberships')
      .select('id, role, status')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .maybeSingle();
    if (existing.error) throw new Error(errMsg(existing));
    if (existing.data) {
      var patch = { role: 'admin', status: 'active', deleted_at: null };
      var upd = await sb.from('fieldkya_memberships').update(patch).eq('id', existing.data.id).select('id').single();
      if (upd.error) throw new Error(errMsg(upd));
      return upd.data;
    }
    var ins = await sb
      .from('fieldkya_memberships')
      .insert({
        organization_id: orgId,
        user_id: userId,
        role: 'admin',
        status: 'active'
      })
      .select('id')
      .single();
    if (ins.error) throw new Error(errMsg(ins));
    return ins.data;
  }

  async function createLicense(sb, orgId, seats, userId) {
    var res = await sb
      .from('fieldkya_licenses')
      .insert({
        organization_id: orgId,
        seats: Math.max(1, parseInt(seats, 10) || 1),
        status: 'manual',
        setup_fee_usd: 399,
        seat_price_usd: 59,
        starts_at: new Date().toISOString(),
        created_by: userId || null,
        note: 'Activación manual / piloto'
      })
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function listMemberships(sb, orgId) {
    var res = await sb
      .from('fieldkya_memberships')
      .select('id, organization_id, user_id, role, status, invited_email, created_at')
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function findProfileByEmail(sb, email) {
    var e = String(email || '').trim().toLowerCase();
    if (!e) return null;
    var res = await sb.from('profiles').select('id, email, full_name').ilike('email', e).maybeSingle();
    if (res.error) throw new Error(errMsg(res));
    return res.data || null;
  }

  async function addMembership(sb, orgId, userId, role, invitedEmail, invitedBy) {
    var res = await sb
      .from('fieldkya_memberships')
      .upsert(
        {
          organization_id: orgId,
          user_id: userId,
          role: role || 'seller',
          status: 'active',
          invited_email: invitedEmail || null,
          invited_by: invitedBy || null,
          deleted_at: null
        },
        { onConflict: 'organization_id,user_id' }
      )
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function listCustomers(sb, orgId) {
    var res = await sb
      .from('fieldkya_customers')
      .select(
        'id, organization_id, owner_user_id, commercial_class, business_type, commercial_status, name, tax_id, phone, email, key_person_name, key_person_role, address, lat, lng, seller_notes, created_at'
      )
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function updateCustomer(sb, customerId, row) {
    if (!customerId) throw new Error('Falta el cliente.');
    var payload = {};
    if (row.owner_user_id != null) payload.owner_user_id = row.owner_user_id;
    if (row.commercial_class != null) payload.commercial_class = row.commercial_class;
    if (row.business_type != null) payload.business_type = row.business_type;
    if (row.commercial_status != null) payload.commercial_status = row.commercial_status;
    if (row.name != null) payload.name = String(row.name || '').trim();
    if (row.tax_id != null) payload.tax_id = String(row.tax_id || '').trim();
    if (row.phone != null) payload.phone = String(row.phone || '').trim();
    if (row.email != null) payload.email = String(row.email || '').trim();
    if (row.address != null) payload.address = String(row.address || '').trim();
    if (row.key_person_name != null) payload.key_person_name = String(row.key_person_name || '').trim();
    if (row.key_person_role != null) payload.key_person_role = String(row.key_person_role || '').trim();
    if (row.seller_notes != null) payload.seller_notes = String(row.seller_notes || '').trim();
    if (row.lat !== undefined) {
      payload.lat = row.lat === '' || row.lat == null ? null : Number(row.lat);
    }
    if (row.lng !== undefined) {
      payload.lng = row.lng === '' || row.lng == null ? null : Number(row.lng);
    }
    if (payload.name !== undefined && !payload.name) {
      throw new Error('El nombre del cliente/prospecto es obligatorio.');
    }
    if (payload.commercial_class && !payload.commercial_status) {
      payload.commercial_status = payload.commercial_class === 'client' ? 'active' : 'prospect';
    }
    var res = await sb
      .from('fieldkya_customers')
      .update(payload)
      .eq('id', customerId)
      .is('deleted_at', null)
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function createCustomer(sb, row) {
    var payload = {
      organization_id: row.organization_id,
      owner_user_id: row.owner_user_id,
      commercial_class: row.commercial_class || 'prospect',
      business_type: row.business_type || 'other',
      commercial_status: row.commercial_status || (row.commercial_class === 'client' ? 'active' : 'prospect'),
      name: String(row.name || '').trim(),
      tax_id: String(row.tax_id || '').trim(),
      phone: String(row.phone || '').trim(),
      whatsapp: String(row.whatsapp || '').trim(),
      email: String(row.email || '').trim(),
      country: String(row.country || '').trim(),
      state: String(row.state || '').trim(),
      municipality: String(row.municipality || '').trim(),
      locality: String(row.locality || '').trim(),
      address: String(row.address || '').trim(),
      lat: row.lat === '' || row.lat == null ? null : Number(row.lat),
      lng: row.lng === '' || row.lng == null ? null : Number(row.lng),
      key_person_name: String(row.key_person_name || '').trim(),
      key_person_role: String(row.key_person_role || '').trim(),
      seller_notes: String(row.seller_notes || '').trim()
    };
    if (!payload.name) throw new Error('El nombre del cliente/prospecto es obligatorio.');
    if (!payload.organization_id) throw new Error('Falta la empresa.');
    if (!payload.owner_user_id) throw new Error('Falta el responsable.');
    var res = await sb.from('fieldkya_customers').insert(payload).select('id').single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function listContacts(sb, customerId) {
    var res = await sb
      .from('fieldkya_contacts')
      .select('id, customer_id, contact_type, full_name, title, phone, email, notes, created_at')
      .eq('customer_id', customerId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function addContact(sb, row) {
    var payload = {
      customer_id: row.customer_id,
      organization_id: row.organization_id,
      contact_type: row.contact_type || 'other',
      full_name: String(row.full_name || '').trim(),
      title: String(row.title || '').trim(),
      phone: String(row.phone || '').trim(),
      whatsapp: String(row.whatsapp || '').trim(),
      email: String(row.email || '').trim(),
      notes: String(row.notes || '').trim()
    };
    if (!payload.full_name) throw new Error('El nombre del contacto es obligatorio.');
    var res = await sb.from('fieldkya_contacts').insert(payload).select('id').single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function tablesReady(sb) {
    var res = await sb.from('fieldkya_organizations').select('id').limit(1);
    if (res.error) {
      var msg = String(res.error.message || '');
      if (/does not exist|schema cache|relation/i.test(msg)) return false;
      throw new Error(errMsg(res));
    }
    return true;
  }

  async function customersTableReady(sb) {
    var res = await sb.from('fieldkya_customers').select('id').limit(1);
    if (res.error) {
      var msg = String(res.error.message || '');
      if (/does not exist|schema cache|relation/i.test(msg)) return false;
      throw new Error(errMsg(res));
    }
    return true;
  }

  async function activitiesTableReady(sb) {
    var res = await sb.from('fieldkya_activities').select('id').limit(1);
    if (res.error) {
      var msg = String(res.error.message || '');
      if (/does not exist|schema cache|relation/i.test(msg)) return false;
      throw new Error(errMsg(res));
    }
    return true;
  }

  async function seedDefaultCategories(sb, orgId) {
    var res = await sb.rpc('fieldkya_seed_default_categories', { p_org_id: orgId });
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function listCategories(sb, orgId) {
    var res = await sb
      .from('fieldkya_activity_categories')
      .select('id, organization_id, code, name, color_hex, sort_order, active')
      .eq('organization_id', orgId)
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function listSubcategories(sb, categoryId) {
    var res = await sb
      .from('fieldkya_activity_subcategories')
      .select('id, category_id, code, name, sort_order, active')
      .eq('category_id', categoryId)
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  async function ensureCategories(sb, orgId) {
    var cats = await listCategories(sb, orgId);
    if (cats.length) return cats;
    try {
      await seedDefaultCategories(sb, orgId);
    } catch (e) {
      // Org nueva sin seed: admin/vendedor sin permiso antiguo; reintentar lectura
      console.warn('FieldKYA seed categorías:', e && e.message ? e.message : e);
    }
    cats = await listCategories(sb, orgId);
    return cats;
  }

  async function opportunitiesTableReady(sb) {
    var res = await sb.from('fieldkya_opportunities').select('id').limit(1);
    if (res.error) {
      var msg = String(res.error.message || '');
      if (/does not exist|schema cache|relation/i.test(msg)) return false;
      throw new Error(errMsg(res));
    }
    return true;
  }

  async function listActivities(sb, orgId) {
    var res = await sb
      .from('fieldkya_activities')
      .select(
        'id, organization_id, customer_id, category_id, subcategory_id, traffic_status, interaction_medium, title, comments, result_text, objective_result, opportunity_id, activity_date, activity_time, responsible_user_id, assigned_by, sale_amount, sale_currency, sale_volume, sale_volume_unit, sale_commercial_status, created_at'
      )
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('activity_date', { ascending: false, nullsFirst: false })
      .limit(200);
    if (res.error) {
      /* Paso 4 aún no corrido: columnas nuevas pueden fallar; reintento mínimo. */
      var msg = String(res.error.message || '');
      if (/objective_result|opportunity_id|result_text|column/i.test(msg)) {
        var legacy = await sb
          .from('fieldkya_activities')
          .select(
            'id, organization_id, customer_id, category_id, subcategory_id, traffic_status, interaction_medium, title, comments, activity_date, activity_time, responsible_user_id, assigned_by, sale_amount, sale_currency, sale_volume, sale_volume_unit, sale_commercial_status, created_at'
          )
          .eq('organization_id', orgId)
          .is('deleted_at', null)
          .order('activity_date', { ascending: false })
          .limit(200);
        if (legacy.error) throw new Error(errMsg(legacy));
        return legacy.data || [];
      }
      throw new Error(errMsg(res));
    }
    return res.data || [];
  }

  async function createActivity(sb, row) {
    var payload = {
      organization_id: row.organization_id,
      customer_id: row.customer_id || null,
      category_id: row.category_id,
      subcategory_id: row.subcategory_id || null,
      traffic_status: row.traffic_status || 'todo',
      interaction_medium: row.interaction_medium || 'other',
      title: String(row.title || '').trim(),
      comments: String(row.comments || '').trim(),
      result_text: String(row.result_text || '').trim(),
      objective_result: row.objective_result || null,
      opportunity_id: row.opportunity_id || null,
      activity_date: row.unscheduled
        ? null
        : row.activity_date || new Date().toISOString().slice(0, 10),
      activity_time: row.activity_time || null,
      responsible_user_id: row.responsible_user_id,
      assigned_by: row.assigned_by || null,
      created_by: row.created_by || row.responsible_user_id || null,
      sale_amount: row.sale_amount === '' || row.sale_amount == null ? null : Number(row.sale_amount),
      sale_currency: row.sale_currency || 'USD',
      sale_volume: row.sale_volume === '' || row.sale_volume == null ? null : Number(row.sale_volume),
      sale_volume_unit: String(row.sale_volume_unit || '').trim(),
      sale_commercial_status: row.sale_commercial_status || null
    };
    if (!payload.organization_id) throw new Error('Falta la empresa.');
    if (!payload.category_id) throw new Error('Elige una categoría.');
    if (!payload.responsible_user_id) throw new Error('Falta el responsable.');
    if (!payload.title && !payload.comments) {
      throw new Error('Pon un título o un comentario.');
    }
    if (!payload.title) payload.title = payload.comments.slice(0, 80);
    var res = await sb.from('fieldkya_activities').insert(payload).select('id').single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function updateActivityTraffic(sb, activityId, trafficStatus) {
    var res = await sb
      .from('fieldkya_activities')
      .update({ traffic_status: trafficStatus })
      .eq('id', activityId)
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function updateActivity(sb, activityId, row) {
    if (!activityId) throw new Error('Falta la actividad.');
    var payload = {
      customer_id: row.customer_id || null,
      category_id: row.category_id,
      traffic_status: row.traffic_status || 'todo',
      interaction_medium: row.interaction_medium || 'other',
      title: String(row.title || '').trim(),
      comments: String(row.comments || '').trim(),
      result_text:
        row.result_text != null ? String(row.result_text || '').trim() : undefined,
      objective_result:
        row.objective_result === '' || typeof row.objective_result === 'undefined'
          ? undefined
          : row.objective_result || null,
      opportunity_id:
        typeof row.opportunity_id === 'undefined' ? undefined : row.opportunity_id || null,
      activity_time: row.activity_time || null,
      responsible_user_id: row.responsible_user_id,
      sale_amount: row.sale_amount === '' || row.sale_amount == null ? null : Number(row.sale_amount),
      sale_currency: row.sale_currency || 'USD',
      sale_volume: row.sale_volume === '' || row.sale_volume == null ? null : Number(row.sale_volume),
      sale_volume_unit: String(row.sale_volume_unit || '').trim(),
      sale_commercial_status: row.sale_commercial_status || null
    };
    if (row.unscheduled) {
      payload.activity_date = null;
    } else if (Object.prototype.hasOwnProperty.call(row, 'activity_date')) {
      payload.activity_date = row.activity_date ? row.activity_date : null;
    } else {
      payload.activity_date = new Date().toISOString().slice(0, 10);
    }
    if (payload.result_text === undefined) delete payload.result_text;
    if (payload.objective_result === undefined) delete payload.objective_result;
    if (payload.opportunity_id === undefined) delete payload.opportunity_id;
    if (!payload.category_id) throw new Error('Elige una categoría.');
    if (!payload.responsible_user_id) throw new Error('Falta el responsable.');
    if (!payload.title && !payload.comments) {
      throw new Error('Pon un título o un comentario.');
    }
    if (!payload.title) payload.title = payload.comments.slice(0, 80);
    var res = await sb
      .from('fieldkya_activities')
      .update(payload)
      .eq('id', activityId)
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function listOpportunities(sb, orgId) {
    var res = await sb
      .from('fieldkya_opportunities')
      .select(
        'id, organization_id, customer_id, name, stage, estimated_amount, currency, next_action, comments, responsible_user_id, assigned_by, created_by, created_at, updated_at'
      )
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .limit(200);
    if (res.error) throw new Error(errMsg(res));
    return res.data || [];
  }

  function normalizeOppStage(stage) {
    var s = stage || 'identified';
    if (s === 'negotiation') return 'proposal';
    if (s === 'paused') return 'developing';
    if (
      s === 'identified' ||
      s === 'developing' ||
      s === 'proposal' ||
      s === 'won' ||
      s === 'lost'
    ) {
      return s;
    }
    return 'identified';
  }

  async function createOpportunity(sb, row) {
    var payload = {
      organization_id: row.organization_id,
      customer_id: row.customer_id,
      name: String(row.name || '').trim(),
      stage: normalizeOppStage(row.stage),
      estimated_amount:
        row.estimated_amount === '' || row.estimated_amount == null
          ? null
          : Number(row.estimated_amount),
      currency: row.currency || 'USD',
      next_action: String(row.next_action || '').trim(),
      comments: String(row.comments || '').trim(),
      responsible_user_id: row.responsible_user_id,
      assigned_by: row.assigned_by || null,
      created_by: row.created_by || row.responsible_user_id || null
    };
    if (!payload.organization_id) throw new Error('Falta la empresa.');
    if (!payload.customer_id) throw new Error('Elige un cliente.');
    if (!payload.name) throw new Error('Pon un nombre a la oportunidad.');
    if (!payload.responsible_user_id) throw new Error('Falta el responsable.');
    var res = await sb.from('fieldkya_opportunities').insert(payload).select('id').single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function updateOpportunity(sb, oppId, row) {
    if (!oppId) throw new Error('Falta la oportunidad.');
    var payload = {
      customer_id: row.customer_id,
      name: String(row.name || '').trim(),
      stage: normalizeOppStage(row.stage),
      estimated_amount:
        row.estimated_amount === '' || row.estimated_amount == null
          ? null
          : Number(row.estimated_amount),
      currency: row.currency || 'USD',
      next_action: String(row.next_action || '').trim(),
      comments: String(row.comments || '').trim(),
      responsible_user_id: row.responsible_user_id
    };
    if (!payload.customer_id) throw new Error('Elige un cliente.');
    if (!payload.name) throw new Error('Pon un nombre a la oportunidad.');
    if (!payload.responsible_user_id) throw new Error('Falta el responsable.');
    var res = await sb
      .from('fieldkya_opportunities')
      .update(payload)
      .eq('id', oppId)
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  async function updateOpportunityStage(sb, oppId, stage) {
    var res = await sb
      .from('fieldkya_opportunities')
      .update({ stage: normalizeOppStage(stage) })
      .eq('id', oppId)
      .select('id')
      .single();
    if (res.error) throw new Error(errMsg(res));
    return res.data;
  }

  global.FieldKYAData = {
    listOrganizations: listOrganizations,
    createOrganization: createOrganization,
    ensureAdminMembership: ensureAdminMembership,
    createLicense: createLicense,
    listMemberships: listMemberships,
    findProfileByEmail: findProfileByEmail,
    addMembership: addMembership,
    listCustomers: listCustomers,
    createCustomer: createCustomer,
    updateCustomer: updateCustomer,
    listContacts: listContacts,
    addContact: addContact,
    tablesReady: tablesReady,
    customersTableReady: customersTableReady,
    activitiesTableReady: activitiesTableReady,
    opportunitiesTableReady: opportunitiesTableReady,
    seedDefaultCategories: seedDefaultCategories,
    listCategories: listCategories,
    listSubcategories: listSubcategories,
    ensureCategories: ensureCategories,
    listActivities: listActivities,
    createActivity: createActivity,
    updateActivityTraffic: updateActivityTraffic,
    updateActivity: updateActivity,
    listOpportunities: listOpportunities,
    createOpportunity: createOpportunity,
    updateOpportunity: updateOpportunity,
    updateOpportunityStage: updateOpportunityStage
  };
})(typeof window !== 'undefined' ? window : globalThis);
