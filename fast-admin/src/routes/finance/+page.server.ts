import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  createAdminServiceClient,
  getPublicSupabaseConfig,
  logAdminAudit
} from '$lib/server/supabase';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'finance')) {
    throw error(403, 'Accès réservé à ADMIN_FINANCE et ADMIN_SUPER.');
  }

  const providerFilter = url.searchParams.get('provider') || '';
  const txStatusFilter = url.searchParams.get('tx_status') || '';
  const refQuery = (url.searchParams.get('ref') || '').trim().toLowerCase();

  let topupQuery = locals.supabase
    .from('wallet_transactions')
    .select('id, wallet_id, type, amount_xof, status, provider, external_ref, phone_number, description, created_at')
    .eq('type', 'TOPUP_MOBILE_MONEY')
    .order('created_at', { ascending: false })
    .limit(100);

  if (providerFilter) topupQuery = topupQuery.eq('provider', providerFilter);
  if (txStatusFilter) topupQuery = topupQuery.eq('status', txStatusFilter);

  const [withdrawalsRes, topupsRes, pricingRes, citiesRes, approvedDriversRes, surgeZonesRes] =
    await Promise.all([
      locals.supabase
        .from('withdrawal_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80),
      topupQuery,
      locals.supabase
        .from('pricing_rules')
        .select('*, city:cities(id, name, country_code)')
        .order('city_id')
        .order('vehicle_type'),
      locals.supabase.from('cities').select('id, name, country_code').eq('is_active', true).order('name'),
      locals.supabase
        .from('drivers')
        .select('user_id, profile:profiles!drivers_user_id_fkey(full_name, phone)')
        .eq('kyc_status', 'APPROVED')
        .limit(100),
      locals.supabase
        .from('zones')
        .select('id, name, city_id, zone_type, surge_multiplier, is_active, city:cities(name)')
        .eq('zone_type', 'SURGE')
        .order('name')
    ]);

  const wdDriverIds = Array.from(
    new Set((withdrawalsRes.data ?? []).map((w) => w.driver_id))
  );
  const wdProfileMap = new Map<string, { full_name: string | null; phone: string }>();
  if (wdDriverIds.length > 0) {
    const { data: wdProfiles } = await locals.supabase
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', wdDriverIds);
    for (const p of wdProfiles ?? []) {
      wdProfileMap.set(p.id, p);
    }
  }

  const withdrawals = (withdrawalsRes.data ?? []).map((w) => {
    const p = wdProfileMap.get(w.driver_id);
    return {
      ...w,
      driver_name: p?.full_name || p?.phone || w.driver_id.slice(0, 8)
    };
  });

  const topups = (topupsRes.data ?? []).filter((t) => {
    if (!refQuery) return true;
    const hay = `${t.external_ref ?? ''} ${t.phone_number ?? ''} ${t.description ?? ''}`.toLowerCase();
    return hay.includes(refQuery);
  });

  const pricingRules = (pricingRes.data ?? []).map((pr) => {
    const city = Array.isArray(pr.city) ? pr.city[0] : pr.city;
    return {
      ...pr,
      city_name: city ? `${city.name} (${city.country_code})` : '—'
    };
  });

  const approvedDrivers = (approvedDriversRes.data ?? []).map((d) => {
    const p = Array.isArray(d.profile) ? d.profile[0] : d.profile;
    return {
      user_id: d.user_id,
      label: `${p?.full_name || 'Chauffeur'} (${p?.phone || d.user_id.slice(0, 6)})`,
      phone: p?.phone || ''
    };
  });

  const surgeZones = (surgeZonesRes.data ?? []).map((z) => {
    const c = Array.isArray(z.city) ? z.city[0] : z.city;
    return { ...z, city_name: c?.name ?? '—' };
  });

  return {
    withdrawals,
    topups,
    pricingRules,
    cities: citiesRes.data ?? [],
    approvedDrivers,
    surgeZones,
    filters: {
      provider: providerFilter,
      tx_status: txStatusFilter,
      ref: url.searchParams.get('ref') || ''
    }
  };
};

async function invokeWithdrawalEdge(
  accessToken: string,
  payload: {
    driver_id: string;
    amount_xof: number;
    provider: string;
    destination_phone: string;
  }
): Promise<{ ok: boolean; error?: string; withdrawal?: { id: string; external_ref: string } }> {
  const { url } = getPublicSupabaseConfig();
  const res = await fetch(`${url}/functions/v1/process-driver-withdrawal`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data.error || `Erreur Edge Function (${res.status})` };
  }
  return { ok: true, withdrawal: data.withdrawal };
}

export const actions: Actions = {
  approveWithdrawals: async ({ locals, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'finance')) {
      return fail(403, { error: 'Action réservée à ADMIN_FINANCE et ADMIN_SUPER.' });
    }

    const { session } = await locals.safeGetSession();
    if (!session?.access_token) {
      return fail(401, { error: 'Session expirée.' });
    }

    const formData = await request.formData();
    const ids = formData.getAll('withdrawal_ids').map(String).filter(Boolean);
    if (ids.length === 0) {
      return fail(400, { error: 'Sélectionnez au moins une demande de retrait.' });
    }

    const { data: requests } = await locals.supabase
      .from('withdrawal_requests')
      .select('*')
      .in('id', ids)
      .in('status', ['PENDING', 'PROCESSING']);

    if (!requests || requests.length === 0) {
      return fail(400, { error: 'Aucune demande éligible en attente.' });
    }

    const serviceClient = createAdminServiceClient();
    let processed = 0;
    const errors: string[] = [];

    for (const reqRow of requests) {
      const result = await invokeWithdrawalEdge(session.access_token, {
        driver_id: reqRow.driver_id,
        amount_xof: Number(reqRow.amount_xof),
        provider: reqRow.provider,
        destination_phone: reqRow.destination_phone
      });

      if (!result.ok) {
        errors.push(`${reqRow.destination_phone} : ${result.error}`);
      } else {
        processed += 1;
        // Supprime le brouillon PENDING remplacé par la ligne COMPLETED officielle
        await serviceClient.from('withdrawal_requests').delete().eq('id', reqRow.id);
      }
    }

    if (errors.length > 0 && processed === 0) {
      return fail(400, { error: errors.join(' | ') });
    }

    return {
      success: true,
      message: `${processed} retrait(s) exécuté(s) via process-driver-withdrawal.${
        errors.length ? ` Erreurs : ${errors.join(' | ')}` : ''
      }`
    };
  },

  rejectWithdrawal: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'finance')) {
      return fail(403, { error: 'Action réservée à ADMIN_FINANCE et ADMIN_SUPER.' });
    }

    const formData = await request.formData();
    const id = String(formData.get('withdrawal_id') ?? '');
    const reason = String(formData.get('reason') ?? '').trim() || 'Rejeté par la comptabilité';

    const { error: updErr } = await locals.supabase
      .from('withdrawal_requests')
      .update({
        status: 'FAILED',
        failure_reason: reason,
        processed_by: admin.id,
        processed_at: new Date().toISOString()
      })
      .eq('id', id);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'FINANCE_REJECT_WITHDRAWAL',
      targetTable: 'withdrawal_requests',
      targetId: id,
      newData: { status: 'FAILED', reason },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Demande de retrait rejetée.' };
  },

  directPayout: async ({ locals, request }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'finance')) {
      return fail(403, { error: 'Action réservée à ADMIN_FINANCE et ADMIN_SUPER.' });
    }

    const { session } = await locals.safeGetSession();
    if (!session?.access_token) {
      return fail(401, { error: 'Session expirée.' });
    }

    const formData = await request.formData();
    const driverId = String(formData.get('driver_id') ?? '');
    const amountXof = Math.round(Number(formData.get('amount_xof') ?? 0));
    const provider = String(formData.get('provider') ?? 'MTN_MOMO');
    const destinationPhone = String(formData.get('destination_phone') ?? '').trim();

    if (!driverId || !destinationPhone || amountXof < 500) {
      return fail(400, { error: 'Chauffeur, téléphone et montant (>= 500 FCFA) requis.' });
    }

    const result = await invokeWithdrawalEdge(session.access_token, {
      driver_id: driverId,
      amount_xof: amountXof,
      provider,
      destination_phone: destinationPhone
    });

    if (!result.ok) {
      return fail(400, { error: result.error });
    }

    return {
      success: true,
      message: `Virement Mobile Money exécuté (${result.withdrawal?.external_ref}).`
    };
  },

  updatePricingRule: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'finance')) {
      return fail(403, { error: 'Action réservée à ADMIN_FINANCE et ADMIN_SUPER.' });
    }

    const formData = await request.formData();
    const id = String(formData.get('rule_id') ?? '');
    const payload = {
      base_fare_xof: Math.max(0, Math.round(Number(formData.get('base_fare_xof') ?? 0))),
      per_km_xof: Math.max(0, Math.round(Number(formData.get('per_km_xof') ?? 0))),
      per_minute_xof: Math.max(0, Math.round(Number(formData.get('per_minute_xof') ?? 0))),
      min_fare_xof: Math.max(0, Math.round(Number(formData.get('min_fare_xof') ?? 0))),
      commission_rate_pct: Math.min(50, Math.max(0, Number(formData.get('commission_rate_pct') ?? 15))),
      driver_credit_limit_xof: Math.min(
        0,
        Math.round(Number(formData.get('driver_credit_limit_xof') ?? -3000))
      )
    };

    const { data: before } = await locals.supabase
      .from('pricing_rules')
      .select('base_fare_xof, per_km_xof, per_minute_xof, min_fare_xof, commission_rate_pct, driver_credit_limit_xof')
      .eq('id', id)
      .maybeSingle();

    const { error: updErr } = await locals.supabase
      .from('pricing_rules')
      .update(payload)
      .eq('id', id);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'UPDATE_PRICING_RULE',
      targetTable: 'pricing_rules',
      targetId: id,
      oldData: before ?? null,
      newData: payload,
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Grille tarifaire mise à jour et auditée.' };
  },

  updateSurge: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !['ADMIN_SUPER', 'ADMIN_OPS'].includes(admin.role)) {
      return fail(403, { error: 'La modification des zones de majoration requiert ADMIN_SUPER ou ADMIN_OPS.' });
    }

    const formData = await request.formData();
    const zoneId = String(formData.get('zone_id') ?? '');
    const multiplier = Math.max(1, Number(formData.get('surge_multiplier') ?? 1));
    const isActive = formData.get('is_active') === 'on';

    const { error: updErr } = await locals.supabase
      .from('zones')
      .update({ surge_multiplier: multiplier, is_active: isActive })
      .eq('id', zoneId);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'UPDATE_SURGE_ZONE',
      targetTable: 'zones',
      targetId: zoneId,
      newData: { surge_multiplier: multiplier, is_active: isActive },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Multiplicateur Surge mis à jour.' };
  }
};
