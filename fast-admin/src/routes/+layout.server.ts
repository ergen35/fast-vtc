import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
  depends('supabase:auth');

  const { session } = await locals.safeGetSession();
  const admin = locals.adminProfile;

  let pendingKycCount = 0;
  let openSosCount = 0;
  let pendingWithdrawalsCount = 0;

  if (admin) {
    const [kycRes, sosRes, wdRes] = await Promise.all([
      locals.supabase
        .from('drivers')
        .select('user_id', { count: 'exact', head: true })
        .eq('kyc_status', 'PENDING'),
      locals.supabase
        .from('sos_alerts')
        .select('id', { count: 'exact', head: true })
        .in('status', ['OPEN', 'ACKNOWLEDGED']),
      locals.supabase
        .from('withdrawal_requests')
        .select('id', { count: 'exact', head: true })
        .in('status', ['PENDING', 'PROCESSING'])
    ]);

    pendingKycCount = kycRes.count ?? 0;
    openSosCount = sosRes.count ?? 0;
    pendingWithdrawalsCount = wdRes.count ?? 0;
  }

  return {
    session,
    adminProfile: admin,
    publicSupabaseConfig: locals.publicSupabaseConfig,
    badges: {
      pendingKycCount,
      openSosCount,
      pendingWithdrawalsCount
    }
  };
};
