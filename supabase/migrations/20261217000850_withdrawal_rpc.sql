-- =============================================================================
-- Migration 008b : RPC Atomique de Retrait Chauffeur (anti double-retrait)
-- =============================================================================

SET search_path = public;

CREATE OR REPLACE FUNCTION public.request_driver_withdrawal(
  p_driver_id UUID,
  p_amount_xof BIGINT,
  p_fee_xof BIGINT,
  p_provider public.mobile_money_provider,
  p_destination_phone TEXT,
  p_external_ref TEXT,
  p_processed_by UUID DEFAULT NULL
)
RETURNS public.withdrawal_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet public.wallets;
  v_new_bal BIGINT;
  v_net_amount BIGINT;
  v_req public.withdrawal_requests;
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    RAISE EXCEPTION 'Réservé au service_role';
  END IF;

  IF p_amount_xof <= 0 OR p_fee_xof < 0 OR p_fee_xof >= p_amount_xof THEN
    RAISE EXCEPTION 'Montants de retrait invalides';
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE user_id = p_driver_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Portefeuille chauffeur introuvable';
  END IF;

  -- Le chauffeur doit avoir un solde positif suffisant (pas de retrait sur dette)
  IF v_wallet.balance_xof < p_amount_xof THEN
    RAISE EXCEPTION 'Solde disponible insuffisant pour ce retrait (% FCFA disponibles)', v_wallet.balance_xof;
  END IF;

  v_new_bal := v_wallet.balance_xof - p_amount_xof;
  v_net_amount := p_amount_xof - p_fee_xof;

  UPDATE public.wallets
  SET balance_xof = v_new_bal
  WHERE id = v_wallet.id;

  INSERT INTO public.wallet_transactions (
    wallet_id, type, amount_xof, balance_before_xof, balance_after_xof,
    status, provider, external_ref, phone_number, description
  ) VALUES (
    v_wallet.id, 'WITHDRAWAL_MOBILE_MONEY', -p_amount_xof, v_wallet.balance_xof, v_new_bal,
    'COMPLETED', p_provider, p_external_ref, p_destination_phone,
    'Retrait Mobile Money vers ' || p_destination_phone
  );

  INSERT INTO public.withdrawal_requests (
    driver_id, wallet_id, amount_xof, fee_xof, net_amount_xof,
    provider, destination_phone, status, external_ref, processed_by, processed_at
  ) VALUES (
    p_driver_id, v_wallet.id, p_amount_xof, p_fee_xof, v_net_amount,
    p_provider, p_destination_phone, 'COMPLETED', p_external_ref, p_processed_by, now()
  )
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.request_driver_withdrawal(UUID, BIGINT, BIGINT, public.mobile_money_provider, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_driver_withdrawal(UUID, BIGINT, BIGINT, public.mobile_money_provider, TEXT, TEXT, UUID) TO service_role;
