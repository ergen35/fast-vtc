import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/supabase.ts';

type Provider = 'MTN_MOMO' | 'MOOV_MONEY' | 'WAVE' | 'ORANGE_MONEY' | 'CELTIIS_CASH';

interface TopupPayload {
  amount_xof: number;
  provider: Provider;
  phone_number: string;
  simulate_instant_confirm?: boolean;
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

    const body = (await req.json()) as TopupPayload;
    const amount = Math.round(Number(body.amount_xof));
    if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
      return errorResponse('Le montant de recharge doit être compris entre 100 et 500 000 FCFA');
    }
    if (!VALID_PROVIDERS.includes(body.provider)) {
      return errorResponse('Fournisseur Mobile Money non supporté');
    }
    const cleanPhone = (body.phone_number ?? '').replace(/\s+/g, '');
    if (cleanPhone.length < 8) {
      return errorResponse('Numéro Mobile Money invalide');
    }

    const supabase = getServiceClient();

    const { data: wallet, error: walletErr } = await supabase
      .from('wallets')
      .select('id, balance_xof')
      .eq('user_id', user.id)
      .single();

    if (walletErr || !wallet) {
      return errorResponse('Portefeuille introuvable', 404);
    }

    const externalRef = `MOCK-TOPUP-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;

    const { data: tx, error: txErr } = await supabase
      .from('wallet_transactions')
      .insert({
        wallet_id: wallet.id,
        type: 'TOPUP_MOBILE_MONEY',
        amount_xof: amount,
        balance_before_xof: wallet.balance_xof,
        balance_after_xof: wallet.balance_xof,
        status: 'PENDING',
        provider: body.provider,
        external_ref: externalRef,
        phone_number: cleanPhone,
        description: `Simulation recharge ${body.provider} (${cleanPhone})`,
        metadata: { mode: 'mock', initiated_by: user.id },
      })
      .select('*')
      .single();

    if (txErr || !tx) {
      return errorResponse(txErr?.message ?? 'Erreur lors de la création de la transaction', 500);
    }

    const isMockMode = (Deno.env.get('MOBILE_MONEY_MODE') ?? 'mock') === 'mock';
    if (isMockMode && body.simulate_instant_confirm) {
      const { data: settledTx, error: settleErr } = await supabase.rpc('credit_wallet_from_topup', {
        p_wallet_id: wallet.id,
        p_amount_xof: amount,
        p_provider: body.provider,
        p_external_ref: externalRef,
        p_phone_number: cleanPhone,
        p_description: `Recharge simulée confirmée (${body.provider})`,
        p_metadata: { mock_instant: true },
      });

      if (settleErr) {
        return errorResponse(settleErr.message, 500);
      }

      return jsonResponse({
        mode: 'mock',
        status: 'COMPLETED',
        external_ref: externalRef,
        transaction: settledTx,
      });
    }

    return jsonResponse(
      {
        mode: 'mock',
        status: 'PENDING',
        external_ref: externalRef,
        wallet_id: wallet.id,
        ussd_prompt: `Simulation USSD ${body.provider} : validez le paiement de ${amount} FCFA sur ${cleanPhone}`,
        transaction: tx,
      },
      202
    );
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
