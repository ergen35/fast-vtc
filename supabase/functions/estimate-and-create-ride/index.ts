import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/supabase.ts';

interface EstimateCreatePayload {
  city_id: string;
  vehicle_type: 'ZEM' | 'TAXI_STANDARD' | 'TAXI_COMFORT';
  pickup_address: string;
  pickup_note?: string;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_address: string;
  dropoff_lat: number;
  dropoff_lng: number;
  payment_method?: 'CASH' | 'WALLET';
  promo_code?: string;
  estimate_only?: boolean;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25); // Facteur routier urbain 1.25x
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

    const body = (await req.json()) as EstimateCreatePayload;
    if (
      !body.city_id ||
      !body.vehicle_type ||
      !body.pickup_address ||
      !body.dropoff_address ||
      typeof body.pickup_lat !== 'number' ||
      typeof body.pickup_lng !== 'number' ||
      typeof body.dropoff_lat !== 'number' ||
      typeof body.dropoff_lng !== 'number'
    ) {
      return errorResponse('Paramètres de course incomplets');
    }

    const supabase = getServiceClient();

    // 1. Récupération de la grille tarifaire active pour la ville et la catégorie
    const { data: rule, error: ruleErr } = await supabase
      .from('pricing_rules')
      .select('*')
      .eq('city_id', body.city_id)
      .eq('vehicle_type', body.vehicle_type)
      .eq('is_active', true)
      .single();

    if (ruleErr || !rule) {
      return errorResponse('Grille tarifaire indisponible pour cette ville ou catégorie', 404);
    }

    // 2. Calcul de distance & durée estimée (prêt à brancher sur OSRM/Mapbox, fallback Haversine urbain)
    const distanceM = Math.max(500, haversineMeters(body.pickup_lat, body.pickup_lng, body.dropoff_lat, body.dropoff_lng));
    const avgSpeedMps = body.vehicle_type === 'ZEM' ? 7.5 : 6.0; // ~27 km/h Zem, ~21 km/h Taxi en ville
    const durationS = Math.max(120, Math.round(distanceM / avgSpeedMps));

    // 3. Vérification éventuelle des zones SURGE dans la ville
    const { data: surgeZones } = await supabase
      .from('zones')
      .select('surge_multiplier')
      .eq('city_id', body.city_id)
      .eq('zone_type', 'SURGE')
      .eq('is_active', true);

    const surgeMultiplier =
      surgeZones && surgeZones.length > 0
        ? Math.max(...surgeZones.map((z) => Number(z.surge_multiplier || 1)))
        : 1;

    const rawFare =
      rule.base_fare_xof +
      (distanceM / 1000) * rule.per_km_xof +
      (durationS / 60) * rule.per_minute_xof;
    const baseEstimated = Math.max(rule.min_fare_xof, Math.round((rawFare * surgeMultiplier) / 50) * 50);

    // 4. Application du code promo si fourni
    let discountXof = 0;
    let promoId: string | null = null;

    if (body.promo_code && body.promo_code.trim().length > 0) {
      const codeUpper = body.promo_code.trim().toUpperCase();
      const { data: promo } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('code', codeUpper)
        .eq('is_active', true)
        .single();

      if (
        promo &&
        new Date() >= new Date(promo.valid_from) &&
        new Date() <= new Date(promo.valid_until) &&
        (promo.max_uses === null || promo.used_count < promo.max_uses) &&
        (promo.city_id === null || promo.city_id === body.city_id)
      ) {
        promoId = promo.id;
        if (promo.discount_type === 'FIXED') {
          discountXof = Math.min(baseEstimated, promo.discount_value);
        } else {
          const pctDiscount = Math.round(((baseEstimated * promo.discount_value) / 100) / 50) * 50;
          discountXof = promo.max_discount_xof
            ? Math.min(baseEstimated, promo.max_discount_xof, pctDiscount)
            : Math.min(baseEstimated, pctDiscount);
        }
      }
    }

    const netEstimatedFare = Math.max(0, baseEstimated - discountXof);

    if (body.estimate_only) {
      return jsonResponse({
        estimated_distance_m: distanceM,
        estimated_duration_s: durationS,
        base_fare_xof: baseEstimated,
        discount_xof: discountXof,
        estimated_fare_xof: netEstimatedFare,
        surge_multiplier: surgeMultiplier,
      });
    }

    // 5. Aucune barrière à la commande même si wallet = 0 FCFA : CASH toujours autorisé
    const paymentMethod = body.payment_method ?? 'CASH';
    const pickupWkt = `SRID=4326;POINT(${body.pickup_lng} ${body.pickup_lat})`;
    const dropoffWkt = `SRID=4326;POINT(${body.dropoff_lng} ${body.dropoff_lat})`;

    const { data: ride, error: insertErr } = await supabase
      .from('rides')
      .insert({
        client_id: user.id,
        city_id: body.city_id,
        vehicle_type: body.vehicle_type,
        status: 'SEARCHING',
        pickup_address: body.pickup_address.trim(),
        pickup_note: body.pickup_note?.trim() || null,
        pickup_location: pickupWkt,
        dropoff_address: body.dropoff_address.trim(),
        dropoff_location: dropoffWkt,
        estimated_distance_m: distanceM,
        estimated_duration_s: durationS,
        estimated_fare_xof: baseEstimated,
        discount_xof: discountXof,
        payment_method: paymentMethod,
        promo_code_id: promoId,
      })
      .select('*')
      .single();

    if (insertErr || !ride) {
      return errorResponse(insertErr?.message ?? 'Impossible de créer la course', 500);
    }

    if (promoId) {
      const { data: promoRow } = await supabase
        .from('promo_codes')
        .select('used_count')
        .eq('id', promoId)
        .single();
      if (promoRow) {
        await supabase
          .from('promo_codes')
          .update({ used_count: promoRow.used_count + 1 })
          .eq('id', promoId);
      }
    }

    // 6. Recherche initiale des chauffeurs candidats à proximité
    const { data: nearbyDrivers } = await supabase.rpc('find_nearby_drivers', {
      p_lat: body.pickup_lat,
      p_lng: body.pickup_lng,
      p_vehicle_type: body.vehicle_type,
      p_radius_m: 3500,
      p_limit: 5,
    });

    return jsonResponse(
      {
        ride,
        net_estimated_fare_xof: netEstimatedFare,
        candidate_drivers_count: nearbyDrivers?.length ?? 0,
      },
      201
    );
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
