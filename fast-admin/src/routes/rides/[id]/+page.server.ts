import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { parsePostgisPoint } from '$lib/geo';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, params }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'rides')) {
    throw error(403, 'Accès refusé.');
  }

  const rideId = params.id;

  const [rideRes, locationsRes, ratingsRes, sosRes] = await Promise.all([
    locals.supabase
      .from('rides')
      .select(
        '*, city:cities(name, country_code), vehicle:vehicles(brand, model, color, plate_number, zem_vest_number), client:profiles!rides_client_id_fkey(id, full_name, phone)'
      )
      .eq('id', rideId)
      .maybeSingle(),
    locals.supabase
      .from('ride_locations')
      .select('location, speed_mps, recorded_at')
      .eq('ride_id', rideId)
      .order('recorded_at', { ascending: true }),
    locals.supabase.from('ratings').select('*').eq('ride_id', rideId),
    locals.supabase.from('sos_alerts').select('*').eq('ride_id', rideId)
  ]);

  if (!rideRes.data) {
    throw error(404, 'Course introuvable.');
  }

  let driverProfile: { id: string; full_name: string | null; phone: string } | null = null;
  if (rideRes.data.driver_id) {
    const { data: dp } = await locals.supabase
      .from('profiles')
      .select('id, full_name, phone')
      .eq('id', rideRes.data.driver_id)
      .maybeSingle();
    driverProfile = dp;
  }

  const trackPoints = (locationsRes.data ?? [])
    .map((pt) => parsePostgisPoint(pt.location))
    .filter((pt): pt is { lat: number; lng: number } => Boolean(pt));

  const pickupCoords = parsePostgisPoint(rideRes.data.pickup_location);
  const dropoffCoords = parsePostgisPoint(rideRes.data.dropoff_location);

  const client = Array.isArray(rideRes.data.client)
    ? rideRes.data.client[0]
    : rideRes.data.client;
  const city = Array.isArray(rideRes.data.city) ? rideRes.data.city[0] : rideRes.data.city;
  const vehicle = Array.isArray(rideRes.data.vehicle)
    ? rideRes.data.vehicle[0]
    : rideRes.data.vehicle;

  return {
    ride: {
      ...rideRes.data,
      city_name: city ? `${city.name} (${city.country_code})` : '—',
      client_name: client?.full_name || 'Client',
      client_phone: client?.phone || '—',
      driver_name: driverProfile?.full_name || 'Non assigné',
      driver_phone: driverProfile?.phone || '—',
      vehicle_label: vehicle
        ? `${vehicle.brand} ${vehicle.model} (${vehicle.color}) · ${vehicle.plate_number}`
        : '—'
    },
    pickupCoords,
    dropoffCoords,
    trackPoints,
    ratings: ratingsRes.data ?? [],
    sosAlerts: sosRes.data ?? [],
    canIntervene: ['ADMIN_SUPER', 'ADMIN_OPS'].includes(admin.role)
  };
};

export const actions: Actions = {
  cancelRide: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_OPS'].includes(admin.role)) {
      return fail(403, { error: 'Action réservée aux opérateurs Live Ops et Super Admin.' });
    }

    const formData = await request.formData();
    const reason = String(formData.get('reason') ?? '').trim() || 'Annulation administrative Ops';

    const { error: rpcErr } = await locals.supabase.rpc('update_ride_status', {
      p_ride_id: params.id,
      p_new_status: 'CANCELLED_BY_ADMIN',
      p_reason: reason
    });

    if (rpcErr) {
      return fail(400, { error: rpcErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'ADMIN_CANCEL_RIDE',
      targetTable: 'rides',
      targetId: params.id,
      newData: { status: 'CANCELLED_BY_ADMIN', reason },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Course annulée administrativement.' };
  },

  settleRide: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_OPS'].includes(admin.role)) {
      return fail(403, { error: 'Action réservée aux opérateurs Live Ops et Super Admin.' });
    }

    const formData = await request.formData();
    const waitingFee = Math.max(0, Math.round(Number(formData.get('waiting_fee_xof') ?? 0)));

    const serviceClient = createAdminServiceClient();
    const { error: rpcErr } = await serviceClient.rpc('complete_and_settle_ride', {
      p_ride_id: params.id,
      p_actual_distance_m: null,
      p_waiting_fee_xof: waitingFee,
      p_tip_xof: 0,
      p_payment_method: null
    });

    if (rpcErr) {
      return fail(400, { error: rpcErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'ADMIN_SETTLE_RIDE',
      targetTable: 'rides',
      targetId: params.id,
      newData: { waiting_fee_xof: waitingFee },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Course clôturée et réglée atomiquement.' };
  }
};
