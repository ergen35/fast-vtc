-- =============================================================================
-- Migration 005 : Portefeuilles, Grand Livre Immuable & Retraits Mobile Money
-- =============================================================================

SET search_path = public, extensions;

-- Portefeuille unique par utilisateur (Client et Chauffeur)
CREATE TABLE public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance_xof BIGINT NOT NULL DEFAULT 0,
  -- 0 pour les clients ; différencié pour chauffeurs (-3000 Zem, -10000 Taxi)
  -- Utilisé comme seuil d'éligibilité au dispatch : une course déjà en cours peut être clôturée
  -- même si la commission fait franchir ce seuil, bloquant ensuite le chauffeur pour les suivantes.
  credit_limit_xof BIGINT NOT NULL DEFAULT 0 CHECK (credit_limit_xof <= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_wallets_updated_at
  BEFORE UPDATE ON public.wallets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Synchronise automatiquement le blocage commission chauffeur dès que le solde évolue
CREATE OR REPLACE FUNCTION public.sync_driver_commission_block()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.credit_limit_xof < 0 THEN
    IF NEW.balance_xof <= NEW.credit_limit_xof THEN
      UPDATE public.drivers
      SET
        commission_blocked = true,
        is_online = false,
        is_available = false
      WHERE user_id = NEW.user_id;
    ELSE
      UPDATE public.drivers
      SET commission_blocked = false
      WHERE user_id = NEW.user_id
        AND commission_blocked = true;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_wallets_sync_driver_block
  AFTER INSERT OR UPDATE OF balance_xof, credit_limit_xof ON public.wallets
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_driver_commission_block();

-- Grand livre immuable des transactions (Ledger)
CREATE TABLE public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  ride_id UUID REFERENCES public.rides(id) ON DELETE SET NULL,
  type public.tx_type NOT NULL,
  amount_xof BIGINT NOT NULL, -- positif = crédit, négatif = débit
  balance_before_xof BIGINT NOT NULL,
  balance_after_xof BIGINT NOT NULL,
  status public.tx_status NOT NULL DEFAULT 'COMPLETED',
  provider public.mobile_money_provider,
  external_ref TEXT UNIQUE, -- Idempotence webhooks agrégateurs
  phone_number TEXT,
  description TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_wallet_tx_wallet ON public.wallet_transactions (wallet_id, created_at DESC);
CREATE INDEX idx_wallet_tx_ride ON public.wallet_transactions (ride_id) WHERE ride_id IS NOT NULL;
CREATE INDEX idx_wallet_tx_status ON public.wallet_transactions (status) WHERE status IN ('PENDING', 'PROCESSING');

-- Protection d'immuabilité du grand livre financier (sauf transition PENDING/PROCESSING -> COMPLETED/FAILED)
CREATE OR REPLACE FUNCTION public.protect_wallet_ledger()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Suppression interdite sur le grand livre wallet_transactions';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('COMPLETED', 'FAILED') THEN
      RAISE EXCEPTION 'Modification interdite sur une transaction finalisée (%)', OLD.id;
    END IF;
    IF NEW.amount_xof <> OLD.amount_xof OR NEW.wallet_id <> OLD.wallet_id OR NEW.type <> OLD.type THEN
      RAISE EXCEPTION 'Les montants et types d''une transaction sont immuables';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_wallet_tx_immutable
  BEFORE UPDATE OR DELETE ON public.wallet_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_wallet_ledger();

-- Demandes de retrait des gains chauffeurs
CREATE TABLE public.withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.drivers(user_id) ON DELETE RESTRICT,
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  amount_xof BIGINT NOT NULL CHECK (amount_xof > 0),
  fee_xof BIGINT NOT NULL DEFAULT 0 CHECK (fee_xof >= 0),
  net_amount_xof BIGINT NOT NULL CHECK (net_amount_xof >= 0),
  provider public.mobile_money_provider NOT NULL,
  destination_phone TEXT NOT NULL,
  status public.tx_status NOT NULL DEFAULT 'PENDING',
  external_ref TEXT UNIQUE,
  failure_reason TEXT,
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX idx_withdrawals_driver ON public.withdrawal_requests (driver_id, created_at DESC);
CREATE INDEX idx_withdrawals_pending ON public.withdrawal_requests (created_at ASC) WHERE status IN ('PENDING', 'PROCESSING');
