import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'drivers')) {
    throw error(403, 'Accès refusé.');
  }

  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const cityFilter = url.searchParams.get('city') || '';
  const statusFilter = url.searchParams.get('status') || '';
  const onlineOnly = url.searchParams.get('online') === '1';
  const blockedOnly = url.searchParams.get('blocked') === '1';

  const canSeeWallets = ['ADMIN_SUPER', 'ADMIN_FINANCE'].includes(admin.role);

  const [citiesRes, driversRes, vehiclesRes, docsRes, walletsRes] = await Promise.all([
    locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
    locals.supabase
      .from('drivers')
      .select(
        'user_id, kyc_status, active_vehicle_type, is_online, is_available, commission_blocked, updated_at, profile:profiles!drivers_user_id_fkey(id, full_name, phone, city_id, rating_avg, rating_count, is_active)'
      )
      .order('updated_at', { ascending: false })
      .limit(200),
    locals.supabase.from('vehicles').select('driver_id, plate_number, zem_vest_number, is_active'),
    locals.supabase.from('kyc_documents').select('driver_id, expires_at'),
    canSeeWallets
      ? locals.supabase.from('wallets').select('user_id, balance_xof, credit_limit_xof')
      : Promise.resolve({ data: [] as Array<{ user_id: string; balance_xof: number; credit_limit_xof: number }> })
  ]);

  const cityMap = new Map((citiesRes.data ?? []).map((c) => [c.id, c]));
  const vehicleMap = new Map<string, { plate_number: string; zem_vest_number: string | null }>();
  for (const v of vehiclesRes.data ?? []) {
    if (v.is_active && !vehicleMap.has(v.driver_id)) {
      vehicleMap.set(v.driver_id, v);
    }
  }

  const walletMap = new Map((walletsRes.data ?? []).map((w) => [w.user_id, w]));

  const soonLimit = new Date();
  soonLimit.setDate(soonLimit.getDate() + 30);
  const soonIso = soonLimit.toISOString().slice(0, 10);

  const expiringDrivers = new Set<string>();
  for (const d of docsRes.data ?? []) {
    if (d.expires_at && d.expires_at <= soonIso) {
      expiringDrivers.add(d.driver_id);
    }
  }

  const rows = (driversRes.data ?? [])
    .map((d) => {
      const p = Array.isArray(d.profile) ? d.profile[0] : d.profile;
      const city = p?.city_id ? cityMap.get(p.city_id) : null;
      const veh = vehicleMap.get(d.user_id);
      const wal = walletMap.get(d.user_id);
      return {
        user_id: d.user_id,
        full_name: p?.full_name || 'Sans nom',
        phone: p?.phone || '—',
        city_id: p?.city_id || null,
        city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée',
        rating_avg: Number(p?.rating_avg ?? 5),
        rating_count: Number(p?.rating_count ?? 0),
        is_active: p?.is_active ?? true,
        kyc_status: d.kyc_status,
        active_vehicle_type: d.active_vehicle_type,
        is_online: d.is_online,
        is_available: d.is_available,
        commission_blocked: d.commission_blocked,
        plate_number: veh?.plate_number || '—',
        zem_vest_number: veh?.zem_vest_number || null,
        balance_xof: wal ? Number(wal.balance_xof) : null,
        credit_limit_xof: wal ? Number(wal.credit_limit_xof) : null,
        has_expiring_doc: expiringDrivers.has(d.user_id)
      };
    })
    .filter((r) => {
      if (cityFilter && r.city_id !== cityFilter) return false;
      if (statusFilter && r.kyc_status !== statusFilter) return false;
      if (onlineOnly && !r.is_online) return false;
      if (blockedOnly && !r.commission_blocked) return false;
      if (q) {
        const hay = `${r.full_name} ${r.phone} ${r.plate_number} ${r.zem_vest_number ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  return {
    cities: citiesRes.data ?? [],
    rows,
    canSeeWallets,
    filters: {
      q: url.searchParams.get('q') || '',
      city: cityFilter,
      status: statusFilter,
      online: onlineOnly,
      blocked: blockedOnly
    }
  };
};
