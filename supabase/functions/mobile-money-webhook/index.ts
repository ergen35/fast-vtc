import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getServiceClient } from '../_shared/supabase.ts';

type Provider = 'MTN_MOMO' | 'MOOV_MONEY' | 'WAVE' | 'ORANGE_MONEY' | 'CELTIIS_CASH';

interface WebhookPayload {
  wallet_id?: string;
  external_ref: string;
  amount_xof: number;
  provider: Provider;
  status: 'SUCCESS' | 'FAILED';
  phone_number?: string;
}

async function verifyHmacSignature(rawBody: string, signatureHex: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const computedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (computedHex.length !== signatureHex.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < computedHex.length; i++) {
    diff |= computedHex.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return errorResponse('Méthode non autorisée', 405);
  }

  try {
    const rawBody = await req.text();
    const webhookSecret = Deno.env.get('MOBILE_MONEY_WEBHOOK_SECRET');
    const mode = Deno.env.get('MOBILE_MONEY_MODE') ?? 'mock';

    if (webhookSecret) {
      const sig = req.headers.get('x-fast-signature') ?? '';
      const valid = await verifyHmacSignature(rawBody, sig.toLowerCase(), webhookSecret);
      if (!valid) {
        return errorResponse('Signature webhook invalide', 401);
      }
    } else if (mode !== 'mock') {
      return errorResponse('MOBILE_MONEY_WEBHOOK_SECRET requis hors mode simulation', 500);
    }

    const body = JSON.parse(rawBody) as WebhookPayload;
    if (!body.external_ref || !body.provider || !body.status) {
      return errorResponse('Payload webhook incomplet');
    }

    const supabase = getServiceClient();

    // Retrouve le wallet_id depuis la transaction PENDING si absent du payload
    let targetWalletId = body.wallet_id;
    let expectedAmount = Math.round(Number(body.amount_xof));

    const { data: existingTx } = await supabase
      .from('wallet_transactions')
      .select('id, wallet_id, amount_xof, status')
      .eq('external_ref', body.external_ref)
      .maybeSingle();

    if (existingTx) {
      targetWalletId = targetWalletId ?? existingTx.wallet_id;
      if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
        expectedAmount = Number(existingTx.amount_xof);
      }
    }

    if (body.status === 'FAILED') {
      if (existingTx && existingTx.status === 'PENDING') {
        await supabase
          .from('wallet_transactions')
          .update({
            status: 'FAILED',
            metadata: { webhook_status: 'FAILED', mode },
          })
          .eq('id', existingTx.id);
      }
      return jsonResponse({ mode, status: 'FAILED', external_ref: body.external_ref });
    }

    if (!targetWalletId || !Number.isFinite(expectedAmount) || expectedAmount <= 0) {
      return errorResponse('wallet_id ou amount_xof invalide', 400);
    }

    const { data: settledTx, error: rpcErr } = await supabase.rpc('credit_wallet_from_topup', {
      p_wallet_id: targetWalletId,
      p_amount_xof: expectedAmount,
      p_provider: body.provider,
      p_external_ref: body.external_ref,
      p_phone_number: body.phone_number ?? null,
      p_description: `Confirmation Mobile Money ${body.provider}`,
      p_metadata: { webhook_mode: mode, confirmed_at: new Date().toISOString() },
    });

    if (rpcErr) {
      return errorResponse(rpcErr.message, 500);
    }

    return jsonResponse({
      mode,
      status: 'COMPLETED',
      transaction: settledTx,
    });
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Erreur interne', 500);
  }
});
