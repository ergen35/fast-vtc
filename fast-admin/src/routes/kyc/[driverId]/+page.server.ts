import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { canAccessModule } from '$lib/types';

const DOC_LABELS: Record<string, string> = {
  SELFIE: 'Selfie de contrôle',
  ID_CARD_FRONT: 'CNI / CIP — Recto',
  ID_CARD_BACK: 'CNI / CIP — Verso',
  DRIVERS_LICENSE: 'Permis de conduire',
  VEHICLE_REGISTRATION: 'Carte grise',
  INSURANCE: "Attestation d'assurance",
  ZEM_BADGE: 'Carte / Chasuble Zem',
  VEHICLE_PHOTO_FRONT: 'Photo véhicule — Avant',
  VEHICLE_PHOTO_SIDE: 'Photo véhicule — Profil',
  HELMET_PHOTO: 'Photo casques passager'
};

const VEHICLE_PHOTO_TYPES = new Set(['VEHICLE_PHOTO_FRONT', 'VEHICLE_PHOTO_SIDE', 'HELMET_PHOTO']);

export const load: PageServerLoad = async ({ locals, params, getClientAddress }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'kyc')) {
    throw error(403, 'Accès refusé.');
  }

  const driverId = params.driverId;

  const [driverRes, vehiclesRes, docsRes] = await Promise.all([
    locals.supabase
      .from('drivers')
      .select(
        'user_id, kyc_status, kyc_rejection_reason, active_vehicle_type, is_online, commission_blocked, verified_at, updated_at, profile:profiles!drivers_user_id_fkey(id, full_name, phone, city_id, created_at, city:cities(name, country_code))'
      )
      .eq('user_id', driverId)
      .maybeSingle(),
    locals.supabase.from('vehicles').select('*').eq('driver_id', driverId).order('created_at'),
    locals.supabase
      .from('kyc_documents')
      .select('*')
      .eq('driver_id', driverId)
      .order('created_at', { ascending: true })
  ]);

  if (!driverRes.data) {
    throw error(404, 'Dossier chauffeur introuvable.');
  }

  const serviceClient = createAdminServiceClient();
  const docsWithSignedUrls = await Promise.all(
    (docsRes.data ?? []).map(async (doc) => {
      const primaryBucket = VEHICLE_PHOTO_TYPES.has(doc.doc_type)
        ? 'vehicle-photos'
        : 'kyc-documents';
      const fallbackBucket = primaryBucket === 'vehicle-photos' ? 'kyc-documents' : 'vehicle-photos';

      let signedUrl: string | null = null;
      const firstTry = await serviceClient.storage
        .from(primaryBucket)
        .createSignedUrl(doc.storage_path, 300);

      if (firstTry.data?.signedUrl) {
        signedUrl = firstTry.data.signedUrl;
      } else {
        const secondTry = await serviceClient.storage
          .from(fallbackBucket)
          .createSignedUrl(doc.storage_path, 300);
        if (secondTry.data?.signedUrl) {
          signedUrl = secondTry.data.signedUrl;
        }
      }

      return {
        ...doc,
        doc_label: DOC_LABELS[doc.doc_type] ?? doc.doc_type,
        signed_url: signedUrl,
        is_pdf: doc.storage_path.toLowerCase().endsWith('.pdf')
      };
    })
  );

  if (docsWithSignedUrls.length > 0) {
    await logAdminAudit({
      actorId: admin.id,
      action: 'VIEW_KYC_DOCUMENT',
      targetTable: 'drivers',
      targetId: driverId,
      newData: { documents_count: docsWithSignedUrls.length },
      ipAddress: getClientAddress()
    });
  }

  const profile = Array.isArray(driverRes.data.profile)
    ? driverRes.data.profile[0]
    : driverRes.data.profile;
  const city = profile?.city
    ? Array.isArray(profile.city)
      ? profile.city[0]
      : profile.city
    : null;

  return {
    driver: {
      user_id: driverRes.data.user_id,
      kyc_status: driverRes.data.kyc_status,
      kyc_rejection_reason: driverRes.data.kyc_rejection_reason,
      active_vehicle_type: driverRes.data.active_vehicle_type,
      verified_at: driverRes.data.verified_at,
      updated_at: driverRes.data.updated_at,
      full_name: profile?.full_name || 'Sans nom',
      phone: profile?.phone || '—',
      city_name: city ? `${city.name} (${city.country_code})` : 'Non assignée'
    },
    vehicles: vehiclesRes.data ?? [],
    documents: docsWithSignedUrls
  };
};

export const actions: Actions = {
  approveDriver: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'kyc')) {
      return fail(403, { error: 'Action non autorisée.' });
    }

    const driverId = params.driverId;
    const formData = await request.formData();
    const vehicleType = String(formData.get('active_vehicle_type') ?? '').trim();

    const { data: beforeDriver } = await locals.supabase
      .from('drivers')
      .select('kyc_status, active_vehicle_type')
      .eq('user_id', driverId)
      .maybeSingle();

    const nowIso = new Date().toISOString();

    await locals.supabase
      .from('kyc_documents')
      .update({
        status: 'APPROVED',
        rejection_reason: null,
        reviewed_by: admin.id,
        reviewed_at: nowIso
      })
      .eq('driver_id', driverId);

    const driverUpdate: Record<string, unknown> = {
      kyc_status: 'APPROVED',
      kyc_rejection_reason: null,
      verified_at: nowIso,
      verified_by: admin.id
    };
    if (vehicleType && ['ZEM', 'TAXI_STANDARD', 'TAXI_COMFORT'].includes(vehicleType)) {
      driverUpdate.active_vehicle_type = vehicleType;
    }

    const { error: drvErr } = await locals.supabase
      .from('drivers')
      .update(driverUpdate)
      .eq('user_id', driverId);

    if (drvErr) {
      return fail(400, { error: drvErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'KYC_APPROVE_DRIVER',
      targetTable: 'drivers',
      targetId: driverId,
      oldData: beforeDriver ?? null,
      newData: driverUpdate,
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Chauffeur validé et activé avec succès.' };
  },

  partialReject: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'kyc')) {
      return fail(403, { error: 'Action non autorisée.' });
    }

    const driverId = params.driverId;
    const formData = await request.formData();
    const rejectedIds = formData.getAll('reject_doc_ids').map(String).filter(Boolean);
    const presetReason = String(formData.get('preset_reason') ?? '').trim();
    const customReason = String(formData.get('custom_reason') ?? '').trim();
    const reason = [presetReason, customReason].filter(Boolean).join(' — ');

    if (rejectedIds.length === 0) {
      return fail(400, { error: 'Sélectionnez au moins une pièce à rejeter.' });
    }
    if (!reason) {
      return fail(400, { error: 'Indiquez un motif clair de rejet pour le chauffeur.' });
    }

    const nowIso = new Date().toISOString();

    const { error: docErr } = await locals.supabase
      .from('kyc_documents')
      .update({
        status: 'REJECTED',
        rejection_reason: reason,
        reviewed_by: admin.id,
        reviewed_at: nowIso
      })
      .in('id', rejectedIds)
      .eq('driver_id', driverId);

    if (docErr) {
      return fail(400, { error: docErr.message });
    }

    const { error: drvErr } = await locals.supabase
      .from('drivers')
      .update({
        kyc_status: 'REJECTED_PARTIAL',
        kyc_rejection_reason: reason,
        is_online: false,
        is_available: false
      })
      .eq('user_id', driverId);

    if (drvErr) {
      return fail(400, { error: drvErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'KYC_PARTIAL_REJECT',
      targetTable: 'drivers',
      targetId: driverId,
      newData: { rejected_doc_ids: rejectedIds, reason },
      ipAddress: getClientAddress()
    });

    return {
      success: true,
      message: `${rejectedIds.length} pièce(s) rejetée(s). Le chauffeur devra resoumettre uniquement ces pièces.`
    };
  },

  suspendDriver: async ({ locals, params, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'kyc')) {
      return fail(403, { error: 'Action non autorisée.' });
    }

    const driverId = params.driverId;
    const formData = await request.formData();
    const reason = String(formData.get('suspend_reason') ?? '').trim() || 'Suspension administrative';

    const { error: updErr } = await locals.supabase
      .from('drivers')
      .update({
        kyc_status: 'SUSPENDED',
        kyc_rejection_reason: reason,
        is_online: false,
        is_available: false
      })
      .eq('user_id', driverId);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: 'KYC_SUSPEND_DRIVER',
      targetTable: 'drivers',
      targetId: driverId,
      newData: { reason },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Compte chauffeur suspendu.' };
  }
};
