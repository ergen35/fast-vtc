import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/supabase.ts';

interface TriggerSosPayload {
  ride_id: string;
  lat: number;
  lng: number;
  notes?: string;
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

    const body = (await req.json()) as TriggerSosPayload;
    if (!body.ride_id || typeof body.lat !== 'number' || typeof body.lng !== 'number') {
      return errorResponse('Paramètres ride_id, lat et lng requis');
    }

    const supabase = getServiceClient();

    const { data: ride, error: rideErr } = await supabase
      .from('rides')
      .select('id, client_id, driver_id, city_id, status')
      .eq('id', body.ride_id)
      .single();

    if (rideErr || !ride) {
      return errorResponse('Course introuvable', 404);
    }

    if (ride.client_id !== user.id && ride.driver_id !== user.id) {
      return errorResponse('Vous ne participez pas à cette course', 403);
    }

    const locationWkt = `SRID=4326;POINT(${body.lng} ${body.lat})`;
    const { data: alert, error: sosErr } = await supabase
      .from('sos_alerts')
      .insert({
        ride_id: ride.id,
        triggered_by: user.id,
        location: locationWkt,
        status: 'OPEN',
        notes: body.notes?.trim() || 'Alerte SOS déclenchée depuis l’application',
      })
      .select('*')
      .single();

    if (sosErr || !alert) {
      return errorResponse(sosErr?.message ?? 'Erreur lors de la création de l’alerte SOS', 500);
    }

    await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'SOS_TRIGGERED',
      target_table: 'sos_alerts',
      target_id: alert.id,
      new_data: { ride_id: ride.id, city_id: ride.city_id, lat: body.lat, lng: body.lng },
    });

    const channel = supabase.channel('admin:ops');
    await channel.send({
      type: 'broadcast',
      event: 'sos_alert',
      payload: {
        alert_id: alert.id,
        ride_id: ride.id,
        city_id: ride.city_id,
        triggered_by: user.id,
        lat: body.lat,
        lng: body.lng,
        created_at: alert.created_at,
      },
    });
    await supabase.removeChannel(channel);

    return jsonResponse({ alert, emergency_notified: true }, 201);
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
