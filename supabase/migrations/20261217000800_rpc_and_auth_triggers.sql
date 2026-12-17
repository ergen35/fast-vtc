-- =============================================================================
-- Migration 008 : Triggers Auth/Crédits & Fonctions RPC Atomiques
-- =============================================================================

SET search_path = public, extensions;

-- -----------------------------------------------------------------------------
-- 1. Auto-initialisation Profil + Portefeuille (0 FCFA) à l'inscription
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_phone TEXT;
  v_full_name TEXT;
  v_role public.user_role;
BEGIN
  v_phone := COALESCE(
    NULLIF(trim(NEW.phone), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'phone'), ''),
    'pending_' || NEW.id::text
  );

  v_full_name := NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), '');

  BEGIN
    v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'CLIENT');
  EXCEPTION WHEN OTHERS THEN
    v_role := 'CLIENT';
  END;

  -- Empêche la création directe d'un rôle admin via signup public
  IF v_role NOT IN ('CLIENT', 'DRIVER') THEN
    v_role := 'CLIENT';
  END IF;

  INSERT INTO public.profiles (id, phone, full_name, role)
  VALUES (NEW.id, v_phone, v_full_name, v_role)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wallets (user_id, balance_xof, credit_limit_xof)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  IF v_role = 'DRIVER' THEN
    INSERT INTO public.drivers (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. Synchronisation du plafond de dette chauffeur selon Zem vs Taxi
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_driver_credit_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_city_id UUID;
  v_limit BIGINT;
BEGIN
  IF NEW.active_vehicle_type IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT city_id INTO v_city_id
  FROM public.profiles
  WHERE id = NEW.user_id;

  IF v_city_id IS NOT NULL THEN
    SELECT pr.driver_credit_limit_xof INTO v_limit
    FROM public.pricing_rules pr
    WHERE pr.city_id = v_city_id
      AND pr.vehicle_type = NEW.active_vehicle_type
      AND pr.is_active = true
    LIMIT 1;
  END IF;

  IF v_limit IS NULL THEN
    v_limit := CASE
      WHEN NEW.active_vehicle_type = 'ZEM' THEN -3000
      ELSE -10000
    END;
  END IF;

  UPDATE public.wallets
  SET credit_limit_xof = v_limit
  WHERE user_id = NEW.user_id
    AND credit_limit_xof IS DISTINCT FROM v_limit;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_drivers_sync_credit_limit
  AFTER INSERT OR UPDATE OF active_vehicle_type ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_driver_credit_limit();

-- -----------------------------------------------------------------------------
-- 3. Recherche spatiale des chauffeurs à proximité
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.find_nearby_drivers(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_vehicle_type public.vehicle_type,
  p_radius_m INTEGER DEFAULT 3000,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  driver_id UUID,
  distance_m DOUBLE PRECISION,
  fcm_token TEXT,
  rating_avg NUMERIC(3,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_origin GEOGRAPHY;
BEGIN
  v_origin := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;

  RETURN QUERY
  SELECT
    d.user_id,
    ST_Distance(d.current_location, v_origin) AS distance_m,
    p.fcm_token,
    p.rating_avg
  FROM public.drivers d
  JOIN public.profiles p ON p.id = d.user_id
  JOIN public.wallets w ON w.user_id = d.user_id
  WHERE d.is_online = true
    AND d.is_available = true
    AND d.kyc_status = 'APPROVED'
    AND d.commission_blocked = false
    AND d.active_vehicle_type = p_vehicle_type
    AND w.balance_xof > w.credit_limit_xof
    AND d.last_location_at > (now() - INTERVAL '2 minutes')
    AND d.current_location IS NOT NULL
    AND ST_DWithin(d.current_location, v_origin, p_radius_m)
  ORDER BY distance_m ASC
  LIMIT GREATEST(1, LEAST(p_limit, 50));
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Recherche hybride de repères locaux (pg_trgm + aliases + distance GPS)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.search_landmarks(
  p_city_id UUID,
  p_query TEXT,
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  aliases TEXT[],
  category public.landmark_category,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  distance_m DOUBLE PRECISION,
  relevance_score DOUBLE PRECISION
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_query TEXT := trim(COALESCE(p_query, ''));
  v_origin GEOGRAPHY;
BEGIN
  IF p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
    v_origin := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.name,
    l.aliases,
    l.category,
    ST_Y(l.location::geometry) AS lat,
    ST_X(l.location::geometry) AS lng,
    CASE
      WHEN v_origin IS NOT NULL THEN ST_Distance(l.location, v_origin)
      ELSE NULL
    END AS distance_m,
    (
      CASE
        WHEN v_query = '' THEN 1.0
        ELSE GREATEST(
          similarity(lower(l.name), lower(v_query)),
          CASE WHEN lower(l.name) LIKE '%' || lower(v_query) || '%' THEN 0.85 ELSE 0.0 END,
          CASE WHEN EXISTS (
            SELECT 1 FROM unnest(l.aliases) AS a
            WHERE lower(a) LIKE '%' || lower(v_query) || '%'
          ) THEN 0.80 ELSE 0.0 END
        )
      END
    )::DOUBLE PRECISION AS relevance_score
  FROM public.landmarks l
  WHERE l.city_id = p_city_id
    AND l.is_verified = true
    AND (
      v_query = ''
      OR lower(l.name) LIKE '%' || lower(v_query) || '%'
      OR similarity(lower(l.name), lower(v_query)) > 0.2
      OR EXISTS (
        SELECT 1 FROM unnest(l.aliases) AS a
        WHERE lower(a) LIKE '%' || lower(v_query) || '%'
      )
    )
  ORDER BY relevance_score DESC, distance_m ASC NULLS LAST, l.name ASC
  LIMIT GREATEST(1, LEAST(p_limit, 25));
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Acceptation atomique d'une course par un chauffeur (anti double-acceptation)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.accept_ride(
  p_ride_id UUID,
  p_vehicle_id UUID
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id UUID := (SELECT auth.uid());
  v_ride public.rides;
  v_driver public.drivers;
  v_wallet public.wallets;
  v_vehicle public.vehicles;
BEGIN
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  SELECT * INTO v_driver
  FROM public.drivers
  WHERE user_id = v_driver_id
  FOR UPDATE;

  IF NOT FOUND OR v_driver.kyc_status <> 'APPROVED' OR v_driver.is_online = false THEN
    RAISE EXCEPTION 'Chauffeur inéligible ou hors ligne';
  END IF;

  IF v_driver.commission_blocked = true THEN
    RAISE EXCEPTION 'Compte bloqué pour régularisation de commission';
  END IF;

  IF v_driver.is_available = false THEN
    RAISE EXCEPTION 'Chauffeur déjà en course';
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE user_id = v_driver_id;

  IF v_wallet.balance_xof <= v_wallet.credit_limit_xof THEN
    RAISE EXCEPTION 'Plafond de commission atteint : recharge Mobile Money requise';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Course introuvable';
  END IF;

  IF v_ride.status <> 'SEARCHING' THEN
    RAISE EXCEPTION 'Cette course n''est plus disponible (statut : %)', v_ride.status;
  END IF;

  SELECT * INTO v_vehicle
  FROM public.vehicles
  WHERE id = p_vehicle_id
    AND driver_id = v_driver_id
    AND is_active = true
    AND vehicle_type = v_ride.vehicle_type;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Véhicule invalide ou incompatible avec la catégorie demandée';
  END IF;

  UPDATE public.rides
  SET
    driver_id = v_driver_id,
    vehicle_id = p_vehicle_id,
    status = 'ACCEPTED',
    accepted_at = now()
  WHERE id = p_ride_id
  RETURNING * INTO v_ride;

  UPDATE public.drivers
  SET is_available = false
  WHERE user_id = v_driver_id;

  RETURN v_ride;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Transition de statut en cours de course
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.update_ride_status(
  p_ride_id UUID,
  p_new_status public.ride_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := (SELECT auth.uid());
  v_ride public.rides;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  IF p_new_status = 'COMPLETED' THEN
    RAISE EXCEPTION 'Utilisez complete_and_settle_ride pour clôturer et régler la course';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Course introuvable';
  END IF;

  IF p_new_status IN ('ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'CANCELLED_BY_DRIVER') THEN
    IF v_ride.driver_id IS DISTINCT FROM v_actor_id THEN
      RAISE EXCEPTION 'Action réservée au chauffeur assigné';
    END IF;
  ELSIF p_new_status = 'CANCELLED_BY_CLIENT' THEN
    IF v_ride.client_id IS DISTINCT FROM v_actor_id THEN
      RAISE EXCEPTION 'Action réservée au client de la course';
    END IF;
  ELSIF p_new_status IN ('CANCELLED_BY_ADMIN', 'NO_DRIVER_FOUND') THEN
    IF NOT public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS') THEN
      RAISE EXCEPTION 'Action réservée aux administrateurs Ops';
    END IF;
  ELSE
    RAISE EXCEPTION 'Transition non autorisée via cette fonction (%)', p_new_status;
  END IF;

  UPDATE public.rides
  SET
    status = p_new_status,
    cancellation_reason = COALESCE(p_reason, cancellation_reason),
    cancelled_by = CASE
      WHEN p_new_status IN ('CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN') THEN v_actor_id
      ELSE cancelled_by
    END
  WHERE id = p_ride_id
  RETURNING * INTO v_ride;

  IF p_new_status IN ('CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN')
     AND v_ride.driver_id IS NOT NULL THEN
    UPDATE public.drivers
    SET is_available = true
    WHERE user_id = v_ride.driver_id;
  END IF;

  RETURN v_ride;
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. Règlement atomique de fin de course (Paiement Hybride CASH / WALLET)
-- Verrouillage ordonné des portefeuilles (ORDER BY id ASC) anti-interblocage
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.complete_and_settle_ride(
  p_ride_id UUID,
  p_actual_distance_m INTEGER DEFAULT NULL,
  p_waiting_fee_xof INTEGER DEFAULT 0,
  p_tip_xof INTEGER DEFAULT 0,
  p_payment_method public.payment_method DEFAULT NULL
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := (SELECT auth.uid());
  v_is_service BOOLEAN := (current_setting('role', true) = 'service_role');
  v_ride public.rides;
  v_rule public.pricing_rules;
  v_client_wallet public.wallets;
  v_driver_wallet public.wallets;
  v_wallet_row public.wallets;
  v_effective_method public.payment_method;
  v_final_fare BIGINT;
  v_total_client_charge BIGINT;
  v_commission BIGINT;
  v_driver_net BIGINT;
  v_new_client_bal BIGINT;
  v_new_driver_bal BIGINT;
  v_blocked BOOLEAN := false;
BEGIN
  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Course introuvable';
  END IF;

  IF NOT v_is_service AND (v_caller IS NULL OR v_ride.driver_id IS DISTINCT FROM v_caller) THEN
    RAISE EXCEPTION 'Seul le chauffeur assigné ou le backend peut clôturer la course';
  END IF;

  IF v_ride.status <> 'IN_PROGRESS' THEN
    RAISE EXCEPTION 'La course doit être en statut IN_PROGRESS (actuel : %)', v_ride.status;
  END IF;

  SELECT * INTO v_rule
  FROM public.pricing_rules
  WHERE city_id = v_ride.city_id
    AND vehicle_type = v_ride.vehicle_type;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grille tarifaire introuvable pour cette course';
  END IF;

  v_final_fare := GREATEST(
    0,
    v_ride.estimated_fare_xof + GREATEST(0, COALESCE(p_waiting_fee_xof, 0)) - v_ride.discount_xof
  );
  v_commission := ROUND((v_final_fare * v_rule.commission_rate_pct) / 100.0)::BIGINT;
  v_driver_net := GREATEST(0, v_final_fare - v_commission);
  v_total_client_charge := v_final_fare + GREATEST(0, COALESCE(p_tip_xof, 0));

  -- Verrouillage déterministe des deux portefeuilles par ordre croissant d'UUID
  FOR v_wallet_row IN
    SELECT *
    FROM public.wallets
    WHERE user_id IN (v_ride.client_id, v_ride.driver_id)
    ORDER BY id ASC
    FOR UPDATE
  LOOP
    IF v_wallet_row.user_id = v_ride.client_id THEN
      v_client_wallet := v_wallet_row;
    END IF;
    IF v_wallet_row.user_id = v_ride.driver_id THEN
      v_driver_wallet := v_wallet_row;
    END IF;
  END LOOP;

  IF v_client_wallet.id IS NULL OR v_driver_wallet.id IS NULL THEN
    RAISE EXCEPTION 'Portefeuille client ou chauffeur introuvable';
  END IF;

  v_effective_method := COALESCE(p_payment_method, v_ride.payment_method);

  -- Bascule automatique en CASH si le solde client est insuffisant pour WALLET
  IF v_effective_method = 'WALLET' AND v_client_wallet.balance_xof < v_total_client_charge THEN
    v_effective_method := 'CASH';
  END IF;

  IF v_effective_method = 'WALLET' THEN
    v_new_client_bal := v_client_wallet.balance_xof - v_total_client_charge;
    v_new_driver_bal := v_driver_wallet.balance_xof + v_driver_net + GREATEST(0, COALESCE(p_tip_xof, 0));

    UPDATE public.wallets SET balance_xof = v_new_client_bal WHERE id = v_client_wallet.id;
    UPDATE public.wallets SET balance_xof = v_new_driver_bal WHERE id = v_driver_wallet.id;

    INSERT INTO public.wallet_transactions (
      wallet_id, ride_id, type, amount_xof, balance_before_xof, balance_after_xof, status, description
    ) VALUES (
      v_client_wallet.id, v_ride.id, 'RIDE_PAYMENT_WALLET', -v_total_client_charge,
      v_client_wallet.balance_xof, v_new_client_bal, 'COMPLETED',
      'Paiement course Fast #' || left(v_ride.id::text, 8)
    );

    INSERT INTO public.wallet_transactions (
      wallet_id, ride_id, type, amount_xof, balance_before_xof, balance_after_xof, status, description
    ) VALUES (
      v_driver_wallet.id, v_ride.id, 'RIDE_EARNING_NET', v_driver_net + GREATEST(0, COALESCE(p_tip_xof, 0)),
      v_driver_wallet.balance_xof, v_new_driver_bal, 'COMPLETED',
      'Gain net course Fast #' || left(v_ride.id::text, 8)
    );
  ELSE
    -- Mode CASH : le client paie 100 % en main propre, Fast débite uniquement la commission au chauffeur
    -- La clôture réussit même si le solde passe sous credit_limit_xof ; le blocage s'applique ensuite.
    v_new_driver_bal := v_driver_wallet.balance_xof - v_commission;

    UPDATE public.wallets SET balance_xof = v_new_driver_bal WHERE id = v_driver_wallet.id;

    IF v_commission > 0 THEN
      INSERT INTO public.wallet_transactions (
        wallet_id, ride_id, type, amount_xof, balance_before_xof, balance_after_xof, status, description
      ) VALUES (
        v_driver_wallet.id, v_ride.id, 'COMMISSION_DEDUCTION', -v_commission,
        v_driver_wallet.balance_xof, v_new_driver_bal, 'COMPLETED',
        'Commission course espèces #' || left(v_ride.id::text, 8)
      );
    END IF;
  END IF;

  v_blocked := (v_driver_wallet.credit_limit_xof < 0 AND v_new_driver_bal <= v_driver_wallet.credit_limit_xof);

  UPDATE public.rides
  SET
    status = 'COMPLETED',
    actual_distance_m = COALESCE(p_actual_distance_m, estimated_distance_m),
    waiting_fee_xof = GREATEST(0, COALESCE(p_waiting_fee_xof, 0)),
    final_fare_xof = v_final_fare,
    commission_xof = v_commission,
    driver_net_xof = v_driver_net,
    tip_xof = GREATEST(0, COALESCE(p_tip_xof, 0)),
    payment_method = v_effective_method,
    payment_status = 'PAID',
    completed_at = now()
  WHERE id = p_ride_id
  RETURNING * INTO v_ride;

  UPDATE public.drivers
  SET
    is_available = NOT v_blocked,
    is_online = CASE WHEN v_blocked THEN false ELSE is_online END,
    commission_blocked = v_blocked
  WHERE user_id = v_ride.driver_id;

  RETURN v_ride;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. Crédit atomique & idempotent de portefeuille (Webhook Mobile Money)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.credit_wallet_from_topup(
  p_wallet_id UUID,
  p_amount_xof BIGINT,
  p_provider public.mobile_money_provider,
  p_external_ref TEXT,
  p_phone_number TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.wallet_transactions;
  v_wallet public.wallets;
  v_new_bal BIGINT;
  v_tx public.wallet_transactions;
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    RAISE EXCEPTION 'Réservé au service_role';
  END IF;

  IF p_amount_xof <= 0 THEN
    RAISE EXCEPTION 'Montant de recharge invalide';
  END IF;

  -- Idempotence stricte via external_ref
  SELECT * INTO v_existing
  FROM public.wallet_transactions
  WHERE external_ref = p_external_ref;

  IF FOUND AND v_existing.status = 'COMPLETED' THEN
    RETURN v_existing;
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE id = p_wallet_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Portefeuille introuvable';
  END IF;

  v_new_bal := v_wallet.balance_xof + p_amount_xof;

  UPDATE public.wallets
  SET balance_xof = v_new_bal
  WHERE id = v_wallet.id;

  IF v_existing.id IS NOT NULL THEN
    UPDATE public.wallet_transactions
    SET
      status = 'COMPLETED',
      balance_before_xof = v_wallet.balance_xof,
      balance_after_xof = v_new_bal,
      metadata = v_existing.metadata || COALESCE(p_metadata, '{}'::jsonb)
    WHERE id = v_existing.id
    RETURNING * INTO v_tx;
  ELSE
    INSERT INTO public.wallet_transactions (
      wallet_id, type, amount_xof, balance_before_xof, balance_after_xof,
      status, provider, external_ref, phone_number, description, metadata
    ) VALUES (
      v_wallet.id, 'TOPUP_MOBILE_MONEY', p_amount_xof, v_wallet.balance_xof, v_new_bal,
      'COMPLETED', p_provider, p_external_ref, p_phone_number,
      COALESCE(p_description, 'Recharge Mobile Money ' || p_provider::text),
      COALESCE(p_metadata, '{}'::jsonb)
    )
    RETURNING * INTO v_tx;
  END IF;

  RETURN v_tx;
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. Ajustement financier audité par ADMIN_FINANCE / ADMIN_SUPER
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_adjust_wallet(
  p_target_user_id UUID,
  p_amount_xof BIGINT,
  p_reason TEXT
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := (SELECT auth.uid());
  v_wallet public.wallets;
  v_new_bal BIGINT;
  v_tx public.wallet_transactions;
BEGIN
  IF NOT public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE') THEN
    RAISE EXCEPTION 'Accès réservé à ADMIN_FINANCE ou ADMIN_SUPER';
  END IF;

  IF p_amount_xof = 0 OR trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Montant non nul et motif obligatoire';
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE user_id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Portefeuille cible introuvable';
  END IF;

  v_new_bal := v_wallet.balance_xof + p_amount_xof;
  IF v_wallet.credit_limit_xof = 0 AND v_new_bal < 0 THEN
    RAISE EXCEPTION 'Un portefeuille client ne peut pas devenir négatif';
  END IF;

  UPDATE public.wallets
  SET balance_xof = v_new_bal
  WHERE id = v_wallet.id;

  INSERT INTO public.wallet_transactions (
    wallet_id, type, amount_xof, balance_before_xof, balance_after_xof, status, description
  ) VALUES (
    v_wallet.id, 'ADMIN_ADJUSTMENT', p_amount_xof, v_wallet.balance_xof, v_new_bal, 'COMPLETED', p_reason
  )
  RETURNING * INTO v_tx;

  INSERT INTO public.audit_logs (actor_id, action, target_table, target_id, old_data, new_data)
  VALUES (
    v_admin_id,
    'ADMIN_ADJUST_WALLET',
    'wallets',
    v_wallet.id::text,
    jsonb_build_object('balance_xof', v_wallet.balance_xof),
    jsonb_build_object('balance_xof', v_new_bal, 'delta_xof', p_amount_xof, 'reason', p_reason)
  );

  RETURN v_tx;
END;
$$;

-- -----------------------------------------------------------------------------
-- 10. Suivi public web sécurisé (/track/[token])
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_public_ride_tracking(p_share_token UUID)
RETURNS TABLE (
  ride_id UUID,
  status public.ride_status,
  vehicle_type public.vehicle_type,
  pickup_address TEXT,
  dropoff_address TEXT,
  estimated_fare_xof INTEGER,
  driver_first_name TEXT,
  vehicle_brand TEXT,
  vehicle_model TEXT,
  vehicle_color TEXT,
  plate_number TEXT,
  zem_vest_number TEXT,
  driver_lat DOUBLE PRECISION,
  driver_lng DOUBLE PRECISION,
  driver_bearing REAL,
  requested_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id AS ride_id,
    r.status,
    r.vehicle_type,
    r.pickup_address,
    r.dropoff_address,
    r.estimated_fare_xof,
    split_part(COALESCE(p.full_name, 'Chauffeur Fast'), ' ', 1) AS driver_first_name,
    v.brand AS vehicle_brand,
    v.model AS vehicle_model,
    v.color AS vehicle_color,
    v.plate_number,
    v.zem_vest_number,
    CASE
      WHEN r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS') AND d.current_location IS NOT NULL
      THEN ST_Y(d.current_location::geometry)
      ELSE NULL
    END AS driver_lat,
    CASE
      WHEN r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS') AND d.current_location IS NOT NULL
      THEN ST_X(d.current_location::geometry)
      ELSE NULL
    END AS driver_lng,
    d.current_bearing AS driver_bearing,
    r.requested_at,
    r.completed_at
  FROM public.rides r
  LEFT JOIN public.drivers d ON d.user_id = r.driver_id
  LEFT JOIN public.profiles p ON p.id = r.driver_id
  LEFT JOIN public.vehicles v ON v.id = r.vehicle_id
  WHERE r.share_token = p_share_token
    AND (
      r.status IN ('SEARCHING', 'ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS')
      OR (r.completed_at IS NOT NULL AND r.completed_at > now() - INTERVAL '2 hours')
    );
END;
$$;

-- -----------------------------------------------------------------------------
-- 11. Permissions d'exécution explicites
-- -----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.find_nearby_drivers(DOUBLE PRECISION, DOUBLE PRECISION, public.vehicle_type, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_nearby_drivers(DOUBLE PRECISION, DOUBLE PRECISION, public.vehicle_type, INTEGER, INTEGER) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_landmarks(UUID, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_landmarks(UUID, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.accept_ride(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_ride(UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.update_ride_status(UUID, public.ride_status, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_ride_status(UUID, public.ride_status, TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.complete_and_settle_ride(UUID, INTEGER, INTEGER, INTEGER, public.payment_method) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_and_settle_ride(UUID, INTEGER, INTEGER, INTEGER, public.payment_method) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.credit_wallet_from_topup(UUID, BIGINT, public.mobile_money_provider, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_wallet_from_topup(UUID, BIGINT, public.mobile_money_provider, TEXT, TEXT, TEXT, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.admin_adjust_wallet(UUID, BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_adjust_wallet(UUID, BIGINT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_public_ride_tracking(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_ride_tracking(UUID) TO anon, authenticated;
