import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'kyc')) {
    throw error(403, 'Accès réservé aux agents KYC et Super Admin.');
  }

  const statusFilter = url.searchParams.get('status') || 'PENDING';
  const cityFilter = url.searchParams.get('city') || '';
  const vehicleFilter = url.searchParams.get('vehicle') || '';

  const [citiesRes, driversRes, docsRes, vehiclesRes] = await Promise.all([
    locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
    locals.supabase
      .from('drivers')
      .select(
        'user_id, kyc_status, kyc_rejection_reason, active_vehicle_type, updated_at, verified_at, profile:profiles!drivers_user_id_fkey(id, full_name, phone, city_id, created_at)'
      )
      .order('updated_at', { ascending: true }),
    locals.supabase.from('kyc_documents').select('driver_id, status, expires_at'),
    locals.supabase.from('vehicles').select('driver_id, vehicle_type, plate_number, zem_vest_number')
  ]);

  const cityMap = new Map((citiesRes.data ?? []).map((c) => [c.id, c]));
  const docsByDriver = new Map<string, { total: number; pending: number; rejected: number }>();
  for (const doc of docsRes.data ?? []) {
    const entry = docsByDriver.get(doc.driver_id) ?? { total: 0, pending: 0, rejected: 0 };
    entry.total += 1;
    if (doc.status === 'PENDING') entry.pending += 1;
    if (doc.status === 'REJECTED') entry.rejected += 1;
    docsByDriver.set(doc.driver_id, entry);
  }

  const vehicleByDriver = new Map<
    string,
    { vehicle_type: string; plate_number: string; zem_vest_number: string | null }
  >();
  for (const v of vehiclesRes.data ?? []) {
    if (!vehicleByDriver.has(v.driver_id)) {
      vehicleByDriver.set(v.driver_id, v);
    }
  }

  const allRows = (driversRes.data ?? []).map((d) => {
    const profile = Array.isArray(d.profile) ? d.profile[0] : d.profile;
    const city = profile?.city_id ? cityMap.get(profile.city_id) : null;
    const docStats = docsByDriver.get(d.user_id) ?? { total: 0, pending: 0, rejected: 0 };
    const veh = vehicleByDriver.get(d.user_id);
    return {
      user_id: d.user_id,
      full_name: profile?.full_name || 'Sans nom',
      phone: profile?.phone || '—',
      city_id: profile?.city_id || null,
      city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée',
      kyc_status: d.kyc_status,
      kyc_rejection_reason: d.kyc_rejection_reason,
      active_vehicle_type: d.active_vehicle_type || veh?.vehicle_type || null,
      plate_number: veh?.plate_number || '—',
      zem_vest_number: veh?.zem_vest_number || null,
      doc_total: docStats.total,
      doc_pending: docStats.pending,
      doc_rejected: docStats.rejected,
      updated_at: d.updated_at
    };
  });

  const counts = {
    PENDING: allRows.filter((r) => r.kyc_status === 'PENDING').length,
    REJECTED_PARTIAL: allRows.filter((r) => r.kyc_status === 'REJECTED_PARTIAL').length,
    DRAFT: allRows.filter((r) => r.kyc_status === 'DRAFT').length,
    APPROVED: allRows.filter((r) => r.kyc_status === 'APPROVED').length
  };

  const filtered = allRows.filter((r) => {
    if (statusFilter !== 'ALL' && r.kyc_status !== statusFilter) return false;
    if (cityFilter && r.city_id !== cityFilter) return false;
    if (vehicleFilter && r.active_vehicle_type !== vehicleFilter) return false;
    return true;
  });

  return {
    cities: citiesRes.data ?? [],
    rows: filtered,
    counts,
    filters: {
      status: statusFilter,
      city: cityFilter,
      vehicle: vehicleFilter
    }
  };
};
