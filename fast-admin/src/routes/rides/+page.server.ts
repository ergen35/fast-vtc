import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'rides')) {
    throw error(403, 'Accès refusé.');
  }

  const statusFilter = url.searchParams.get('status') || '';
  const cityFilter = url.searchParams.get('city') || '';
  const vehicleFilter = url.searchParams.get('vehicle') || '';
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();

  let query = locals.supabase
    .from('rides')
    .select(
      'id, city_id, vehicle_type, status, pickup_address, dropoff_address, estimated_fare_xof, final_fare_xof, commission_xof, payment_method, payment_status, requested_at, client_id, driver_id, client:profiles!rides_client_id_fkey(full_name, phone)'
    )
    .order('requested_at', { ascending: false })
    .limit(120);

  if (statusFilter) query = query.eq('status', statusFilter);
  if (cityFilter) query = query.eq('city_id', cityFilter);
  if (vehicleFilter) query = query.eq('vehicle_type', vehicleFilter);

  const [citiesRes, ridesRes] = await Promise.all([
    locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
    query
  ]);

  const driverIds = Array.from(
    new Set((ridesRes.data ?? []).map((r) => r.driver_id).filter(Boolean))
  ) as string[];

  const driverMap = new Map<string, { full_name: string | null; phone: string }>();
  if (driverIds.length > 0) {
    const { data: drvProfiles } = await locals.supabase
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', driverIds);
    for (const p of drvProfiles ?? []) {
      driverMap.set(p.id, p);
    }
  }

  const cityMap = new Map((citiesRes.data ?? []).map((c) => [c.id, c]));

  const rows = (ridesRes.data ?? [])
    .map((r) => {
      const client = Array.isArray(r.client) ? r.client[0] : r.client;
      const driver = r.driver_id ? driverMap.get(r.driver_id) : null;
      const city = cityMap.get(r.city_id);
      return {
        ...r,
        city_name: city ? `${city.name}` : '—',
        client_name: client?.full_name || client?.phone || 'Client',
        client_phone: client?.phone || '',
        driver_name: driver?.full_name || driver?.phone || 'Non assigné'
      };
    })
    .filter((r) => {
      if (!q) return true;
      const hay =
        `${r.id} ${r.pickup_address} ${r.dropoff_address} ${r.client_name} ${r.client_phone} ${r.driver_name}`.toLowerCase();
      return hay.includes(q);
    });

  return {
    cities: citiesRes.data ?? [],
    rows,
    filters: {
      status: statusFilter,
      city: cityFilter,
      vehicle: vehicleFilter,
      q: url.searchParams.get('q') || ''
    }
  };
};
