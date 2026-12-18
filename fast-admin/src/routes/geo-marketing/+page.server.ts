import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { logAdminAudit } from '$lib/server/supabase';
import { parsePostgisPoint, parsePostgisPolygon, toWktPoint, toWktPolygon, type LatLng } from '$lib/geo';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'geo-marketing')) {
    throw error(403, 'Accès refusé.');
  }

  const [citiesRes, zonesRes, landmarksRes, promosRes] = await Promise.all([
    locals.supabase.from('cities').select('id, name, country_code, center_point, is_active').eq('is_active', true).order('name'),
    locals.supabase.from('zones').select('*').order('created_at', { ascending: false }),
    locals.supabase.from('landmarks').select('*').order('name'),
    locals.supabase.from('promo_codes').select('*').order('valid_until', { ascending: false })
  ]);

  const cities = (citiesRes.data ?? []).map((c) => ({
    ...c,
    center: parsePostgisPoint(c.center_point) ?? { lat: 6.3703, lng: 2.3912 }
  }));

  const requestedCityId = url.searchParams.get('city') || admin.city_id || '';
  const selectedCityId =
    requestedCityId && cities.some((c) => c.id === requestedCityId)
      ? requestedCityId
      : cities[0]?.id ?? '';

  const zones = (zonesRes.data ?? [])
    .filter((z) => !selectedCityId || z.city_id === selectedCityId)
    .map((z) => ({
      ...z,
      rings: parsePostgisPolygon(z.boundary) ?? []
    }));

  const landmarks = (landmarksRes.data ?? [])
    .filter((l) => !selectedCityId || l.city_id === selectedCityId)
    .map((l) => ({
      ...l,
      coords: parsePostgisPoint(l.location)
    }));

  return {
    cities,
    selectedCityId,
    zones,
    landmarks,
    promos: promosRes.data ?? []
  };
};

export const actions: Actions = {
  createZone: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) {
      return fail(403, { error: 'Accès refusé.' });
    }

    const formData = await request.formData();
    const cityId = String(formData.get('city_id') ?? '');
    const name = String(formData.get('name') ?? '').trim();
    const zoneType = String(formData.get('zone_type') ?? 'SERVICE_AREA');
    const surgeMultiplier = Math.max(1, Number(formData.get('surge_multiplier') ?? 1));
    const fixedFareRaw = String(formData.get('fixed_fare_xof') ?? '').trim();
    const fixedFareXof = fixedFareRaw ? Math.max(100, Math.round(Number(fixedFareRaw))) : null;
    const verticesRaw = String(formData.get('vertices_json') ?? '[]');

    let vertices: LatLng[] = [];
    try {
      vertices = JSON.parse(verticesRaw) as LatLng[];
    } catch {
      return fail(400, { error: 'Sommets géographiques invalides.' });
    }

    if (!cityId || !name || vertices.length < 3) {
      return fail(400, { error: 'Ville, nom et au moins 3 sommets sur la carte sont requis.' });
    }

    const wkt = toWktPolygon(vertices);
    const { data: created, error: insErr } = await locals.supabase
      .from('zones')
      .insert({
        city_id: cityId,
        name,
        zone_type: zoneType,
        boundary: wkt,
        surge_multiplier: surgeMultiplier,
        fixed_fare_xof: fixedFareXof,
        is_active: true
      })
      .select('id')
      .single();

    if (insErr) {
      return fail(400, { error: insErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'CREATE_ZONE',
      targetTable: 'zones',
      targetId: created.id,
      newData: { city_id: cityId, name, zone_type: zoneType, vertices_count: vertices.length },
      ipAddress: getClientAddress()
    });

    return { success: true, message: `Zone "${name}" enregistrée dans PostGIS.` };
  },

  toggleZone: async ({ locals, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });

    const formData = await request.formData();
    const id = String(formData.get('zone_id') ?? '');
    const nextActive = formData.get('next_active') === 'true';
    const { error: err } = await locals.supabase.from('zones').update({ is_active: nextActive }).eq('id', id);
    if (err) return fail(400, { error: err.message });
    return { success: true, message: 'Statut zone mis à jour.' };
  },

  deleteZone: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });

    const formData = await request.formData();
    const id = String(formData.get('zone_id') ?? '');
    const { error: err } = await locals.supabase.from('zones').delete().eq('id', id);
    if (err) return fail(400, { error: err.message });

    await logAdminAudit({
      actorId: admin.id,
      action: 'DELETE_ZONE',
      targetTable: 'zones',
      targetId: id,
      ipAddress: getClientAddress()
    });
    return { success: true, message: 'Zone supprimée.' };
  },

  createLandmark: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });

    const formData = await request.formData();
    const cityId = String(formData.get('city_id') ?? '');
    const name = String(formData.get('name') ?? '').trim();
    const category = String(formData.get('category') ?? 'CARREFOUR');
    const aliasesRaw = String(formData.get('aliases') ?? '');
    const lat = Number(formData.get('lat'));
    const lng = Number(formData.get('lng'));

    if (!cityId || !name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return fail(400, { error: 'Nom, ville et coordonnées GPS (cliquez sur la carte) requis.' });
    }

    const aliases = aliasesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const { data: created, error: insErr } = await locals.supabase
      .from('landmarks')
      .insert({
        city_id: cityId,
        name,
        aliases,
        category,
        location: toWktPoint(lat, lng),
        is_verified: true,
        created_by: admin.id
      })
      .select('id')
      .single();

    if (insErr) return fail(400, { error: insErr.message });

    await logAdminAudit({
      actorId: admin.id,
      action: 'CREATE_LANDMARK',
      targetTable: 'landmarks',
      targetId: created.id,
      newData: { name, aliases, category, lat, lng },
      ipAddress: getClientAddress()
    });

    return { success: true, message: `Repère "${name}" ajouté.` };
  },

  deleteLandmark: async ({ locals, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });
    const id = String((await request.formData()).get('landmark_id') ?? '');
    const { error: err } = await locals.supabase.from('landmarks').delete().eq('id', id);
    if (err) return fail(400, { error: err.message });
    return { success: true, message: 'Repère supprimé.' };
  },

  createPromo: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });

    const formData = await request.formData();
    const code = String(formData.get('code') ?? '').trim().toUpperCase();
    const discountType = String(formData.get('discount_type') ?? 'FIXED');
    const discountValue = Math.max(1, Math.round(Number(formData.get('discount_value') ?? 0)));
    const maxUsesRaw = String(formData.get('max_uses') ?? '').trim();
    const cityId = String(formData.get('city_id') ?? '').trim() || null;
    const validDays = Math.max(1, Math.round(Number(formData.get('valid_days') ?? 30)));

    if (!code) return fail(400, { error: 'Code promo requis.' });

    const now = new Date();
    const until = new Date(now.getTime() + validDays * 86400_000);

    const { data: created, error: insErr } = await locals.supabase
      .from('promo_codes')
      .insert({
        code,
        discount_type: discountType,
        discount_value: discountValue,
        max_uses: maxUsesRaw ? Math.max(1, Math.round(Number(maxUsesRaw))) : null,
        city_id: cityId,
        valid_from: now.toISOString(),
        valid_until: until.toISOString(),
        is_active: true
      })
      .select('id')
      .single();

    if (insErr) return fail(400, { error: insErr.message });

    await logAdminAudit({
      actorId: admin.id,
      action: 'CREATE_PROMO_CODE',
      targetTable: 'promo_codes',
      targetId: created.id,
      newData: { code, discount_type: discountType, discount_value: discountValue },
      ipAddress: getClientAddress()
    });

    return { success: true, message: `Code promo ${code} activé.` };
  },

  togglePromo: async ({ locals, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });
    const formData = await request.formData();
    const id = String(formData.get('promo_id') ?? '');
    const nextActive = formData.get('next_active') === 'true';
    const { error: err } = await locals.supabase.from('promo_codes').update({ is_active: nextActive }).eq('id', id);
    if (err) return fail(400, { error: err.message });
    return { success: true, message: 'Code promo mis à jour.' };
  },

  prepareCampaign: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'geo-marketing')) return fail(403, { error: 'Accès refusé.' });

    const formData = await request.formData();
    const cityId = String(formData.get('city_id') ?? '').trim();
    const targetRole = String(formData.get('target_role') ?? 'CLIENT');
    const title = String(formData.get('title') ?? '').trim();
    const body = String(formData.get('body') ?? '').trim();

    if (!title || !body) {
      return fail(400, { error: 'Titre et message requis.' });
    }

    let q = locals.supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', targetRole)
      .eq('is_active', true)
      .not('fcm_token', 'is', null);

    if (cityId) q = q.eq('city_id', cityId);
    const { count } = await q;

    await logAdminAudit({
      actorId: admin.id,
      action: 'PREPARE_PUSH_CAMPAIGN',
      targetTable: 'profiles',
      targetId: cityId || 'ALL_CITIES',
      newData: { target_role: targetRole, title, body, eligible_tokens: count ?? 0 },
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message: `Campagne enregistrée dans l'audit (${count ?? 0} appareil(s) avec jeton FCM actif dans le segment).`
    };
  }
};
