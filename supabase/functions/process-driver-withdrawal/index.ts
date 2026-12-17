import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/supabase.ts';

type Provider = 'MTN_MOMO' | 'MOOV_MONEY' | 'WAVE' | 'ORANGE_MONEY' | 'CELTIIS_CASH';

interface WithdrawalPayload {
  driver_id?: string;
  amount_xof: number;
  provider: Provider;
  destination_phone: string;
}

const VALID_PROVIDERS: Provider[] = [
  'MTN_MOMO',
  'MOOV_MONEY',
  'WAVE',
  'ORANGE_MONEY',
  'CELTIIS_CASH',
];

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

    const body = (await req.json()) as WithdrawalPayload;
    const amount = Math.round(Number(body.amount_xof));
    if (!Number.isFinite(amount) || amount < 500 || amount > 500000) {
      return errorResponse('Le montant du retrait doit être compris entre 500 et 500 000 FCFA');
    }
    if (!VALID_PROVIDERS.includes(body.provider)) {
      return errorResponse('Fournisseur Mobile Money non supporté');
    }
    const cleanPhone = (body.destination_phone ?? '').replace(/\s+/g, '');
    if (cleanPhone.length < 8) {
      return errorResponse('Numéro de destination invalide');
    }

    const supabase = getServiceClient();

    const { data: actorProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isFinanceAdmin =
      actorProfile?.role === 'ADMIN_FINANCE' || actorProfile?.role === 'ADMIN_SUPER';
    const targetDriverId = isFinanceAdmin && body.driver_id ? body.driver_id : user.id;

    const { data: driver } = await supabase
      .from('drivers')
      .select('user_id, kyc_status')
      .eq('user_id', targetDriverId)
      .single();

    if (!driver || driver.kyc_status !== 'APPROVED') {
      return errorResponse('Seul un chauffeur approuvé KYC peut effectuer un retrait', 403);
    }

    const feeXof = 0; // Frais opérateur absorbés ou configurables en mode simulation
    const externalRef = `MOCK-PAYOUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;

    const { data: withdrawal, error: rpcErr } = await supabase.rpc('request_driver_withdrawal', {
      p_driver_id: targetDriverId,
      p_amount_xof: amount,
      p_fee_xof: feeXof,
      p_provider: body.provider,
      p_destination_phone: cleanPhone,
      p_external_ref: externalRef,
      p_processed_by: isFinanceAdmin ? user.id : null,
    });

    if (rpcErr) {
      return errorResponse(rpcErr.message, 400);
    }

    if (isFinanceAdmin) {
      await supabase.from('audit_logs').insert({
        actor_id: user.id,
        action: 'ADMIN_APPROVE_WITHDRAWAL',
        target_table: 'withdrawal_requests',
        target_id: withdrawal.id,
        new_data: {
          driver_id: targetDriverId,
          amount_xof: amount,
          provider: body.provider,
          mode: 'mock',
        },
      });
    }

    return jsonResponse(
      {
        mode: 'mock',
        status: 'COMPLETED',
        withdrawal,
      },
      201
    );
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
