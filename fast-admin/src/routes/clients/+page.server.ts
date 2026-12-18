import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'clients')) {
    throw error(403, 'Accès refusé.');
  }

  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const cityFilter = url.searchParams.get('city') || '';
  const canSeeWallets = ['ADMIN_SUPER', 'ADMIN_FINANCE'].includes(admin.role);

  const [citiesRes, clientsRes, walletsRes] = await Promise.all([
    locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
    locals.supabase
      .from('profiles')
      .select('id, full_name, phone, city_id, rating_avg, rating_count, is_active, created_at')
      .eq('role', 'CLIENT')
      .order('created_at', { ascending: false })
      .limit(250),
    canSeeWallets
      ? locals.supabase.from('wallets').select('user_id, balance_xof')
      : Promise.resolve({ data: [] as Array<{ user_id: string; balance_xof: number }> })
  ]);

  const cityMap = new Map((citiesRes.data ?? []).map((c) => [c.id, c]));
  const walletMap = new Map((walletsRes.data ?? []).map((w) => [w.user_id, Number(w.balance_xof)]));

  const rows = (clientsRes.data ?? [])
    .map((c) => {
      const city = c.city_id ? cityMap.get(c.city_id) : null;
      return {
        ...c,
        city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée',
        balance_xof: canSeeWallets ? (walletMap.get(c.id) ?? 0) : null
      };
    })
    .filter((r) => {
      if (cityFilter && r.city_id !== cityFilter) return false;
      if (q) {
        const hay = `${r.full_name ?? ''} ${r.phone}`.toLowerCase();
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
      city: cityFilter
    }
  };
};
