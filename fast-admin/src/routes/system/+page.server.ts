import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { ADMIN_ROLES, canAccessModule, isAdminRole } from '$lib/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'system')) {
    throw error(403, 'Accès réservé au Super Admin.');
  }

  const actionFilter = (url.searchParams.get('action') || '').trim().toUpperCase();
  const tableFilter = (url.searchParams.get('table') || '').trim();

  let auditQuery = locals.supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (actionFilter) auditQuery = auditQuery.ilike('action', `%${actionFilter}%`);
  if (tableFilter) auditQuery = auditQuery.eq('target_table', tableFilter);

  const [teamRes, citiesRes, auditRes, leadsRes] = await Promise.all([
    locals.supabase
      .from('profiles')
      .select('id, phone, full_name, role, city_id, is_active, created_at')
      .in('role', ADMIN_ROLES)
      .order('created_at', { ascending: true }),
    locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
    auditQuery,
    locals.supabase.from('partner_leads').select('*').order('created_at', { ascending: false }).limit(80)
  ]);

  const actorIds = Array.from(
    new Set((auditRes.data ?? []).map((a) => a.actor_id).filter(Boolean))
  ) as string[];
  const actorMap = new Map<string, { full_name: string | null; phone: string }>();
  if (actorIds.length > 0) {
    const { data: actors } = await locals.supabase
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', actorIds);
    for (const a of actors ?? []) {
      actorMap.set(a.id, a);
    }
  }

  const auditLogs = (auditRes.data ?? []).map((l) => {
    const actor = l.actor_id ? actorMap.get(l.actor_id) : null;
    return {
      ...l,
      actor_label: actor ? `${actor.full_name || actor.phone}` : l.actor_id ? l.actor_id.slice(0, 8) : 'Système'
    };
  });

  return {
    team: teamRes.data ?? [],
    cities: citiesRes.data ?? [],
    auditLogs,
    leads: leadsRes.data ?? [],
    filters: {
      action: url.searchParams.get('action') || '',
      table: tableFilter
    },
    currentAdminId: admin.id
  };
};

export const actions: Actions = {
  createAdminMember: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'system')) {
      return fail(403, { error: 'Accès refusé.' });
    }

    const formData = await request.formData();
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const password = String(formData.get('password') ?? '');
    const fullName = String(formData.get('full_name') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();
    const role = String(formData.get('role') ?? 'ADMIN_OPS');
    const cityId = String(formData.get('city_id') ?? '').trim() || null;

    if (!email || password.length < 8 || !fullName || !phone) {
      return fail(400, { error: 'Email, mot de passe (8+ car.), nom complet et téléphone requis.' });
    }
    if (!ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number])) {
      return fail(400, { error: 'Rôle administrateur invalide.' });
    }

    const serviceClient = createAdminServiceClient();
    const { data: created, error: authErr } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone }
    });

    if (authErr || !created.user) {
      return fail(400, { error: authErr?.message || 'Impossible de créer le compte.' });
    }

    const { data: upserted, error: profErr } = await serviceClient
      .from('profiles')
      .upsert(
        {
          id: created.user.id,
          role,
          full_name: fullName,
          phone,
          city_id: cityId,
          is_active: true
        },
        { onConflict: 'id' }
      )
      .select('id, role, is_active')
      .single();

    if (profErr || !upserted || upserted.role !== role) {
      await serviceClient.auth.admin.deleteUser(created.user.id);
      return fail(400, {
        error: profErr?.message || "Échec d'attribution du rôle administrateur. Compte annulé."
      });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'ADMIN_TEAM_CREATE',
      targetTable: 'profiles',
      targetId: created.user.id,
      newData: { email, full_name: fullName, phone, role, city_id: cityId },
      ipAddress: getClientAddress()
    });

    return { success: true, message: `Administrateur ${fullName} (${role}) créé.` };
  },

  updateAdminMember: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'system')) {
      return fail(403, { error: 'Accès refusé.' });
    }

    const formData = await request.formData();
    const memberId = String(formData.get('member_id') ?? '').trim();
    const role = String(formData.get('role') ?? '');
    const cityId = String(formData.get('city_id') ?? '').trim() || null;
    const isActive = formData.get('is_active') === 'on';

    if (!UUID_RE.test(memberId)) {
      return fail(400, { error: 'Identifiant membre invalide.' });
    }
    if (!ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number])) {
      return fail(400, { error: 'Rôle invalide.' });
    }
    if (memberId === admin.id && (role !== 'ADMIN_SUPER' || !isActive)) {
      return fail(400, { error: 'Vous ne pouvez pas retirer vos propres droits Super Admin.' });
    }

    const serviceClient = createAdminServiceClient();
    const { error: updErr } = await serviceClient
      .from('profiles')
      .update({ role, city_id: cityId, is_active: isActive })
      .eq('id', memberId);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'ADMIN_TEAM_UPDATE',
      targetTable: 'profiles',
      targetId: memberId,
      newData: { role, city_id: cityId, is_active: isActive },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Droits administrateur mis à jour.' };
  },

  deleteAdminMember: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || admin.role !== 'ADMIN_SUPER' || !canAccessModule(admin.role, 'system')) {
      return fail(403, { error: 'Seul un Super Admin peut supprimer un accès administrateur.' });
    }

    const formData = await request.formData();
    const memberId = String(formData.get('member_id') ?? '').trim();

    if (!UUID_RE.test(memberId)) {
      return fail(400, { error: 'Identifiant membre invalide.' });
    }
    if (memberId === admin.id) {
      return fail(400, { error: 'Vous ne pouvez pas supprimer votre propre compte Super Admin.' });
    }

    const serviceClient = createAdminServiceClient();
    const { data: existing, error: fetchErr } = await serviceClient
      .from('profiles')
      .select('id, full_name, phone, role')
      .eq('id', memberId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return fail(404, { error: 'Compte administrateur introuvable.' });
    }
    if (!isAdminRole(existing.role)) {
      return fail(400, { error: 'Ce profil ne correspond pas à un membre administrateur.' });
    }

    const { error: delErr } = await serviceClient.auth.admin.deleteUser(memberId);
    if (delErr) {
      return fail(500, { error: delErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'ADMIN_TEAM_DELETE',
      targetTable: 'profiles',
      targetId: memberId,
      oldData: {
        full_name: existing.full_name,
        phone: existing.phone,
        role: existing.role
      },
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message: `Compte administrateur ${existing.full_name || existing.phone} supprimé.`
    };
  },

  updateLeadStatus: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'system')) {
      return fail(403, { error: 'Accès refusé.' });
    }

    const formData = await request.formData();
    const leadId = String(formData.get('lead_id') ?? '');
    const status = String(formData.get('status') ?? '');

    if (!['NEW', 'CONTACTED', 'QUALIFIED', 'ARCHIVED'].includes(status)) {
      return fail(400, { error: 'Statut de lead invalide.' });
    }

    const { error: updErr } = await locals.supabase
      .from('partner_leads')
      .update({ status })
      .eq('id', leadId);

    if (updErr) return fail(400, { error: updErr.message });

    await logAdminAudit({
      actorId: admin.id,
      action: 'UPDATE_PARTNER_LEAD',
      targetTable: 'partner_leads',
      targetId: leadId,
      newData: { status },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Statut du lead B2B mis à jour.' };
  }
};
