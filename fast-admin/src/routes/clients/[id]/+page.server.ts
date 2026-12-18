import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, params }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'clients')) {
    throw error(403, 'Accès refusé.');
  }

  const clientId = params.id;
  const canAdjustWallet = ['ADMIN_SUPER', 'ADMIN_FINANCE'].includes(admin.role);

  const [profileRes, ridesRes, walletRes] = await Promise.all([
    locals.supabase
      .from('profiles')
      .select('*, city:cities(name, country_code)')
      .eq('id', clientId)
      .maybeSingle(),
    locals.supabase
      .from('rides')
      .select('id, status, vehicle_type, pickup_address, dropoff_address, final_fare_xof, estimated_fare_xof, payment_method, requested_at')
      .eq('client_id', clientId)
      .order('requested_at', { ascending: false })
      .limit(25),
    canAdjustWallet
      ? locals.supabase.from('wallets').select('*').eq('user_id', clientId).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  if (!profileRes.data) {
    throw error(404, 'Client introuvable.');
  }

  let transactions: Array<Record<string, unknown>> = [];
  if (canAdjustWallet && walletRes.data) {
    const { data: txData } = await locals.supabase
      .from('wallet_transactions')
      .select('*')
      .eq('wallet_id', walletRes.data.id)
      .order('created_at', { ascending: false })
      .limit(25);
    transactions = txData ?? [];
  }

  const city = profileRes.data.city
    ? Array.isArray(profileRes.data.city)
      ? profileRes.data.city[0]
      : profileRes.data.city
    : null;

  return {
    client: {
      ...profileRes.data,
      city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée'
    },
    rides: ridesRes.data ?? [],
    wallet: walletRes.data,
    transactions,
    canAdjustWallet,
    canSuspend: ['ADMIN_SUPER', 'ADMIN_SUPPORT'].includes(admin.role)
  };
};

export const actions: Actions = {
  adjustWallet: async ({ locals, params, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_FINANCE'].includes(admin.role)) {
      return fail(403, { error: 'Action réservée à ADMIN_FINANCE et ADMIN_SUPER.' });
    }

    const formData = await request.formData();
    const amount = Math.round(Number(formData.get('amount_xof') ?? 0));
    const reason = String(formData.get('reason') ?? '').trim();

    if (!Number.isFinite(amount) || amount === 0) {
      return fail(400, { error: 'Montant FCFA non nul requis.' });
    }
    if (!reason) {
      return fail(400, { error: 'Motif obligatoire pour le grand livre.' });
    }

    const { error: rpcErr } = await locals.supabase.rpc('admin_adjust_wallet', {
      p_target_user_id: params.id,
      p_amount_xof: amount,
      p_reason: reason
    });

    if (rpcErr) {
      return fail(400, { error: rpcErr.message });
    }

    return { success: true, message: 'Ajustement du portefeuille enregistré et audité.' };
  },

  toggleActive: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_SUPPORT'].includes(admin.role)) {
      return fail(403, { error: 'Action réservée au Support et Super Admin.' });
    }

    const formData = await request.formData();
    const nextActive = formData.get('next_active') === 'true';

    const serviceClient = createAdminServiceClient();
    const { error: updErr } = await serviceClient
      .from('profiles')
      .update({ is_active: nextActive })
      .eq('id', params.id);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: nextActive ? 'CLIENT_REACTIVATE' : 'CLIENT_SUSPEND',
      targetTable: 'profiles',
      targetId: params.id,
      newData: { is_active: nextActive },
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message: nextActive ? 'Compte client réactivé.' : 'Compte client suspendu.'
    };
  }
};
