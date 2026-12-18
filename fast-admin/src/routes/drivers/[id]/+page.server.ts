import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, params }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'drivers')) {
    throw error(403, 'Accès refusé.');
  }

  const id = params.id;
  const canSeeWallets = ['ADMIN_SUPER', 'ADMIN_FINANCE'].includes(admin.role);

  const [driverRes, vehiclesRes, docsRes, ridesRes, walletRes] = await Promise.all([
    locals.supabase
      .from('drivers')
      .select(
        '*, profile:profiles!drivers_user_id_fkey(id, full_name, phone, city_id, rating_avg, rating_count, is_active, created_at, city:cities(name, country_code))'
      )
      .eq('user_id', id)
      .maybeSingle(),
    locals.supabase.from('vehicles').select('*').eq('driver_id', id).order('created_at'),
    locals.supabase.from('kyc_documents').select('*').eq('driver_id', id).order('created_at'),
    locals.supabase
      .from('rides')
      .select(
        'id, status, vehicle_type, pickup_address, dropoff_address, final_fare_xof, estimated_fare_xof, driver_net_xof, requested_at'
      )
      .eq('driver_id', id)
      .order('requested_at', { ascending: false })
      .limit(20),
    canSeeWallets
      ? locals.supabase.from('wallets').select('*').eq('user_id', id).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  if (!driverRes.data) {
    throw error(404, 'Chauffeur introuvable.');
  }

  const soonLimit = new Date();
  soonLimit.setDate(soonLimit.getDate() + 30);
  const soonIso = soonLimit.toISOString().slice(0, 10);

  const docs = (docsRes.data ?? []).map((d) => ({
    ...d,
    is_expired: Boolean(d.expires_at && d.expires_at < new Date().toISOString().slice(0, 10)),
    is_expiring_soon: Boolean(d.expires_at && d.expires_at <= soonIso)
  }));

  const profile = Array.isArray(driverRes.data.profile)
    ? driverRes.data.profile[0]
    : driverRes.data.profile;
  const city = profile?.city
    ? Array.isArray(profile.city)
      ? profile.city[0]
      : profile.city
    : null;

  return {
    driver: {
      ...driverRes.data,
      full_name: profile?.full_name || 'Sans nom',
      phone: profile?.phone || '—',
      rating_avg: Number(profile?.rating_avg ?? 5),
      rating_count: Number(profile?.rating_count ?? 0),
      is_active: profile?.is_active ?? true,
      created_at: profile?.created_at,
      city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée'
    },
    vehicles: vehiclesRes.data ?? [],
    documents: docs,
    rides: ridesRes.data ?? [],
    wallet: walletRes.data,
    canSeeWallets,
    canManageLifecycle: ['ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS'].includes(admin.role),
    isSuperAdmin: admin.role === 'ADMIN_SUPER'
  };
};

export const actions: Actions = {
  changeKycStatus: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS'].includes(admin.role)) {
      return fail(403, { error: 'Action réservée aux rôles Super, KYC ou Ops.' });
    }

    const formData = await request.formData();
    const targetStatus = String(formData.get('kyc_status') ?? '');
    const reason = String(formData.get('reason') ?? '').trim();

    if (!['APPROVED', 'SUSPENDED'].includes(targetStatus)) {
      return fail(400, { error: 'Statut cible invalide.' });
    }

    const updatePayload: Record<string, unknown> = {
      kyc_status: targetStatus,
      kyc_rejection_reason: targetStatus === 'SUSPENDED' ? reason || 'Suspension Ops' : null
    };
    if (targetStatus === 'SUSPENDED') {
      updatePayload.is_online = false;
      updatePayload.is_available = false;
    }

    const { error: updErr } = await locals.supabase
      .from('drivers')
      .update(updatePayload)
      .eq('user_id', params.id);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: targetStatus === 'SUSPENDED' ? 'DRIVER_SUSPEND' : 'DRIVER_REACTIVATE',
      targetTable: 'drivers',
      targetId: params.id,
      newData: updatePayload,
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message:
        targetStatus === 'SUSPENDED' ? 'Chauffeur suspendu.' : 'Chauffeur réactivé avec succès.'
    };
  },

  toggleBan: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || admin.role !== 'ADMIN_SUPER') {
      return fail(403, { error: 'Le bannissement définitif du profil est réservé au Super Admin.' });
    }

    const formData = await request.formData();
    const nextActive = formData.get('next_active') === 'true';

    const serviceClient = createAdminServiceClient();
    const { error: profErr } = await serviceClient
      .from('profiles')
      .update({ is_active: nextActive })
      .eq('id', params.id);

    if (profErr) {
      return fail(400, { error: profErr.message });
    }

    if (!nextActive) {
      await serviceClient
        .from('drivers')
        .update({ kyc_status: 'SUSPENDED', is_online: false, is_available: false })
        .eq('user_id', params.id);
    }

    await logAdminAudit({
      actorId: admin.id,
      action: nextActive ? 'DRIVER_UNBAN' : 'DRIVER_BAN',
      targetTable: 'profiles',
      targetId: params.id,
      newData: { is_active: nextActive },
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message: nextActive ? 'Profil réactivé.' : 'Profil banni définitivement.'
    };
  }
};
