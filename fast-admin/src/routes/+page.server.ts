import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { logAdminAudit } from '$lib/server/supabase';
import { parsePostgisPoint } from '$lib/geo';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'live-ops')) {
    return {
      cities: [],
      selectedCityId: null,
      stats: {
        ridesToday: 0,
        searchingRides: 0,
        activeRides: 0,
        completedToday: 0,
        cancelledToday: 0,
        onlineZem: 0,
        onlineTaxi: 0,
        gmvTodayXof: 0,
        commissionTodayXof: 0,
        acceptanceRatePct: 100
      },
      onlineDrivers: [],
      activeRidesList: [],
      sosAlerts: []
    };
  }

  const requestedCityId = url.searchParams.get('city') || admin.city_id || '';
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startIso = startOfDay.toISOString();

  const [citiesRes, driversRes, ridesActiveRes, ridesTodayRes, sosRes] = await Promise.all([
    locals.supabase
      .from('cities')
      .select('id, slug, name, country_code, dial_code, center_point, is_active')
      .eq('is_active', true)
      .order('name'),
    locals.supabase
      .from('drivers')
      .select(
        'user_id, active_vehicle_type, is_online, is_available, current_location, current_bearing, last_location_at, profile:profiles!drivers_user_id_fkey(id, full_name, phone, city_id)'
      )
      .eq('is_online', true)
      .eq('kyc_status', 'APPROVED'),
    locals.supabase
      .from('rides')
      .select(
        'id, city_id, vehicle_type, status, pickup_address, dropoff_address, pickup_location, dropoff_location, estimated_fare_xof, requested_at, client:profiles!rides_client_id_fkey(full_name, phone), driver_id'
      )
      .in('status', ['SEARCHING', 'ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS'])
      .order('requested_at', { ascending: false })
      .limit(40),
    locals.supabase
      .from('rides')
      .select('id, city_id, status, final_fare_xof, estimated_fare_xof, commission_xof')
      .gte('requested_at', startIso),
    locals.supabase
      .from('sos_alerts')
      .select(
        'id, ride_id, triggered_by, location, status, notes, handled_by, created_at, resolved_at, trigger_user:profiles!sos_alerts_triggered_by_fkey(full_name, phone, role), ride:rides(id, city_id, pickup_address, dropoff_address, status, vehicle_type)'
      )
      .in('status', ['OPEN', 'ACKNOWLEDGED'])
      .order('created_at', { ascending: false })
  ]);

  const cities = (citiesRes.data ?? []).map((c) => ({
    ...c,
    center: parsePostgisPoint(c.center_point) ?? { lat: 6.3703, lng: 2.3912 }
  }));

  const selectedCityId =
    requestedCityId && cities.some((c) => c.id === requestedCityId)
      ? requestedCityId
      : cities[0]?.id ?? null;

  const allDrivers = (driversRes.data ?? []).filter((d) => {
    if (!selectedCityId) return true;
    const p = Array.isArray(d.profile) ? d.profile[0] : d.profile;
    return !p?.city_id || p.city_id === selectedCityId;
  });

  const onlineDrivers = allDrivers.map((d) => {
    const p = Array.isArray(d.profile) ? d.profile[0] : d.profile;
    return {
      user_id: d.user_id,
      full_name: p?.full_name ?? 'Chauffeur',
      phone: p?.phone ?? '',
      active_vehicle_type: d.active_vehicle_type ?? 'ZEM',
      is_available: d.is_available,
      bearing: d.current_bearing ?? 0,
      coords: parsePostgisPoint(d.current_location),
      last_location_at: d.last_location_at
    };
  });

  const activeRidesList = (ridesActiveRes.data ?? [])
    .filter((r) => !selectedCityId || r.city_id === selectedCityId)
    .map((r) => {
      const client = Array.isArray(r.client) ? r.client[0] : r.client;
      return {
        id: r.id,
        city_id: r.city_id,
        vehicle_type: r.vehicle_type,
        status: r.status,
        pickup_address: r.pickup_address,
        dropoff_address: r.dropoff_address,
        pickup_coords: parsePostgisPoint(r.pickup_location),
        estimated_fare_xof: r.estimated_fare_xof,
        requested_at: r.requested_at,
        client_name: client?.full_name || client?.phone || 'Client'
      };
    });

  const todayRides = (ridesTodayRes.data ?? []).filter(
    (r) => !selectedCityId || r.city_id === selectedCityId
  );

  const completedToday = todayRides.filter((r) => r.status === 'COMPLETED');
  const cancelledToday = todayRides.filter((r) =>
    ['CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN', 'NO_DRIVER_FOUND'].includes(
      r.status
    )
  );
  const searchingRides = activeRidesList.filter((r) => r.status === 'SEARCHING').length;
  const activeRides = activeRidesList.length;

  const gmvTodayXof = completedToday.reduce(
    (sum, r) => sum + Number(r.final_fare_xof ?? r.estimated_fare_xof ?? 0),
    0
  );
  const commissionTodayXof = completedToday.reduce(
    (sum, r) => sum + Number(r.commission_xof ?? 0),
    0
  );

  const totalHandled = todayRides.length;
  const acceptedOrCompleted = todayRides.filter(
    (r) => !['SEARCHING', 'NO_DRIVER_FOUND'].includes(r.status)
  ).length;
  const acceptanceRatePct =
    totalHandled > 0 ? Math.round((acceptedOrCompleted / totalHandled) * 100) : 100;

  const sosAlerts = (sosRes.data ?? []).map((s) => {
    const triggerUser = Array.isArray(s.trigger_user) ? s.trigger_user[0] : s.trigger_user;
    const ride = Array.isArray(s.ride) ? s.ride[0] : s.ride;
    return {
      id: s.id,
      ride_id: s.ride_id,
      status: s.status,
      notes: s.notes,
      created_at: s.created_at,
      coords: parsePostgisPoint(s.location),
      trigger_name: triggerUser?.full_name || triggerUser?.phone || 'Utilisateur',
      trigger_phone: triggerUser?.phone ?? '',
      trigger_role: triggerUser?.role ?? 'CLIENT',
      pickup_address: ride?.pickup_address ?? '—',
      dropoff_address: ride?.dropoff_address ?? '—'
    };
  });

  return {
    cities,
    selectedCityId,
    stats: {
      ridesToday: todayRides.length,
      searchingRides,
      activeRides,
      completedToday: completedToday.length,
      cancelledToday: cancelledToday.length,
      onlineZem: onlineDrivers.filter((d) => d.active_vehicle_type === 'ZEM').length,
      onlineTaxi: onlineDrivers.filter((d) => d.active_vehicle_type !== 'ZEM').length,
      gmvTodayXof,
      commissionTodayXof,
      acceptanceRatePct
    },
    onlineDrivers,
    activeRidesList,
    sosAlerts
  };
};

export const actions: Actions = {
  updateSos: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'].includes(admin.role)) {
      return fail(403, { error: 'Rôle non autorisé pour traiter une alerte SOS.' });
    }

    const formData = await request.formData();
    const sosId = String(formData.get('sos_id') ?? '');
    const nextStatus = String(formData.get('status') ?? '');
    const notes = String(formData.get('notes') ?? '').trim();

    if (!sosId || !['ACKNOWLEDGED', 'RESOLVED', 'FALSE_ALARM'].includes(nextStatus)) {
      return fail(400, { error: 'Paramètres SOS invalides.' });
    }

    const { data: existing } = await locals.supabase
      .from('sos_alerts')
      .select('status, notes')
      .eq('id', sosId)
      .maybeSingle();

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      handled_by: admin.id
    };
    if (notes) updatePayload.notes = notes;
    if (nextStatus === 'RESOLVED' || nextStatus === 'FALSE_ALARM') {
      updatePayload.resolved_at = new Date().toISOString();
    }

    const { error: updErr } = await locals.supabase
      .from('sos_alerts')
      .update(updatePayload)
      .eq('id', sosId);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: `SOS_${nextStatus}`,
      targetTable: 'sos_alerts',
      targetId: sosId,
      oldData: existing ?? null,
      newData: updatePayload,
      ipAddress: getClientAddress()
    });

    return { success: true };
  }
};
