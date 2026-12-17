import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/supabase.ts';

interface DispatchPayload {
  ride_id: string;
  pickup_lat: number;
  pickup_lng: number;
  radius_m?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return errorResponse('Méthode non autorisée', 405);
  }

  try {
    const { user, error: authError } = await requireAuthenticatedUser(req);
    if (authError || !user) {
      return errorResponse(authError ?? 'Non authentifié', 401);
    }

    const body = (await req.json()) as DispatchPayload;
    if (!body.ride_id || typeof body.pickup_lat !== 'number' || typeof body.pickup_lng !== 'number') {
      return errorResponse('Paramètres ride_id, pickup_lat et pickup_lng requis');
    }

    const supabase = getServiceClient();

    const { data: ride, error: rideErr } = await supabase
      .from('rides')
      .select('id, client_id, vehicle_type, status, pickup_address, estimated_fare_xof, discount_xof')
      .eq('id', body.ride_id)
      .single();

    if (rideErr || !ride) {
      return errorResponse('Course introuvable', 404);
    }

    if (ride.client_id !== user.id) {
      return errorResponse('Accès refusé pour cette course', 403);
    }

    if (ride.status !== 'SEARCHING') {
      return jsonResponse({ ride_id: ride.id, status: ride.status, dispatched_to: [] });
    }

    const { data: candidates, error: rpcErr } = await supabase.rpc('find_nearby_drivers', {
      p_lat: body.pickup_lat,
      p_lng: body.pickup_lng,
      p_vehicle_type: ride.vehicle_type,
      p_radius_m: body.radius_m ?? 4000,
      p_limit: 5,
    });

    if (rpcErr) {
      return errorResponse(rpcErr.message, 500);
    }

    if (!candidates || candidates.length === 0) {
      return jsonResponse({
        ride_id: ride.id,
        status: 'SEARCHING',
        dispatched_to: [],
        message: 'Aucun chauffeur disponible dans le rayon actuel',
      });
    }

    // Diffusion Realtime Broadcast sur le canal privé de chaque chauffeur candidat
    const offerPayload = {
      ride_id: ride.id,
      vehicle_type: ride.vehicle_type,
      pickup_address: ride.pickup_address,
      estimated_fare_xof: Math.max(0, ride.estimated_fare_xof - ride.discount_xof),
      expires_in_seconds: 20,
      offered_at: new Date().toISOString(),
    };

    for (const driver of candidates) {
      const channel = supabase.channel(`driver:${driver.driver_id}:dispatch`);
      await channel.send({
        type: 'broadcast',
        event: 'ride_offer',
        payload: { ...offerPayload, distance_m: Math.round(driver.distance_m) },
      });
      await supabase.removeChannel(channel);
    }

    return jsonResponse({
      ride_id: ride.id,
      status: 'SEARCHING',
      dispatched_to: candidates.map((c: { driver_id: string; distance_m: number }) => ({
        driver_id: c.driver_id,
        distance_m: Math.round(c.distance_m),
      })),
    });
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
