-- =============================================================================
-- Migration 004 : Codes Promo, Courses, Traces GPS & Notations
-- =============================================================================

SET search_path = public, extensions;

CREATE TABLE public.promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('FIXED', 'PERCENT')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  max_discount_xof INTEGER CHECK (max_discount_xof IS NULL OR max_discount_xof > 0),
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  city_id UUID REFERENCES public.cities(id) ON DELETE CASCADE,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  CHECK (valid_until > valid_from)
);

CREATE INDEX idx_promo_codes_active ON public.promo_codes (UPPER(code)) WHERE is_active = true;

CREATE TABLE public.rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.profiles(id),
  driver_id UUID REFERENCES public.drivers(user_id),
  vehicle_id UUID REFERENCES public.vehicles(id),
  city_id UUID NOT NULL REFERENCES public.cities(id),
  vehicle_type public.vehicle_type NOT NULL,
  status public.ride_status NOT NULL DEFAULT 'SEARCHING',

  -- Départ & Arrivée
  pickup_address TEXT NOT NULL,
  pickup_note TEXT,
  pickup_location GEOGRAPHY(Point, 4326) NOT NULL,
  dropoff_address TEXT NOT NULL,
  dropoff_location GEOGRAPHY(Point, 4326) NOT NULL,

  -- Estimations & Facturation (en FCFA entiers)
  estimated_distance_m INTEGER NOT NULL CHECK (estimated_distance_m >= 0),
  estimated_duration_s INTEGER NOT NULL CHECK (estimated_duration_s >= 0),
  estimated_fare_xof INTEGER NOT NULL CHECK (estimated_fare_xof >= 0),
  actual_distance_m INTEGER CHECK (actual_distance_m IS NULL OR actual_distance_m >= 0),
  waiting_fee_xof INTEGER NOT NULL DEFAULT 0 CHECK (waiting_fee_xof >= 0),
  discount_xof INTEGER NOT NULL DEFAULT 0 CHECK (discount_xof >= 0),
  final_fare_xof INTEGER CHECK (final_fare_xof IS NULL OR final_fare_xof >= 0),
  commission_xof INTEGER CHECK (commission_xof IS NULL OR commission_xof >= 0),
  driver_net_xof INTEGER CHECK (driver_net_xof IS NULL OR driver_net_xof >= 0),
  tip_xof INTEGER NOT NULL DEFAULT 0 CHECK (tip_xof >= 0),

  -- Paiement (CASH autorisé même si wallet à 0 FCFA)
  payment_method public.payment_method NOT NULL DEFAULT 'CASH',
  payment_status public.payment_status NOT NULL DEFAULT 'PENDING',
  promo_code_id UUID REFERENCES public.promo_codes(id) ON DELETE SET NULL,

  -- Partage public Web (/track/[token])
  share_token UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),

  -- Annulation & Horodatages
  cancellation_reason TEXT,
  cancelled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ
);

CREATE INDEX idx_rides_client ON public.rides (client_id, requested_at DESC);
CREATE INDEX idx_rides_driver ON public.rides (driver_id, requested_at DESC);
CREATE INDEX idx_rides_city_status ON public.rides (city_id, status)
  WHERE status IN ('SEARCHING', 'ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS');
CREATE INDEX idx_rides_share_token ON public.rides (share_token);

-- Validation stricte des transitions d'état d'une course
CREATE OR REPLACE FUNCTION public.enforce_ride_state_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('COMPLETED', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN', 'NO_DRIVER_FOUND') THEN
    RAISE EXCEPTION 'Transition interdite depuis le statut terminal %', OLD.status;
  END IF;

  IF OLD.status = 'SEARCHING' AND NEW.status NOT IN ('ACCEPTED', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_ADMIN', 'NO_DRIVER_FOUND') THEN
    RAISE EXCEPTION 'Transition invalide de SEARCHING vers %', NEW.status;
  ELSIF OLD.status = 'ACCEPTED' AND NEW.status NOT IN ('ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN') THEN
    RAISE EXCEPTION 'Transition invalide de ACCEPTED vers %', NEW.status;
  ELSIF OLD.status = 'ARRIVING' AND NEW.status NOT IN ('DRIVER_ARRIVED', 'IN_PROGRESS', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN') THEN
    RAISE EXCEPTION 'Transition invalide de ARRIVING vers %', NEW.status;
  ELSIF OLD.status = 'DRIVER_ARRIVED' AND NEW.status NOT IN ('IN_PROGRESS', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN') THEN
    RAISE EXCEPTION 'Transition invalide de DRIVER_ARRIVED vers %', NEW.status;
  ELSIF OLD.status = 'IN_PROGRESS' AND NEW.status NOT IN ('COMPLETED', 'CANCELLED_BY_ADMIN') THEN
    RAISE EXCEPTION 'Transition invalide de IN_PROGRESS vers %', NEW.status;
  END IF;

  -- Horodatages automatiques
  IF NEW.status = 'ACCEPTED' AND NEW.accepted_at IS NULL THEN
    NEW.accepted_at := now();
  ELSIF NEW.status = 'DRIVER_ARRIVED' AND NEW.arrived_at IS NULL THEN
    NEW.arrived_at := now();
  ELSIF NEW.status = 'IN_PROGRESS' AND NEW.started_at IS NULL THEN
    NEW.started_at := now();
  ELSIF NEW.status = 'COMPLETED' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  ELSIF NEW.status IN ('CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN') AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := now();
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rides_state_machine
  BEFORE UPDATE OF status ON public.rides
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_ride_state_transition();

-- Historique du tracé GPS réel pendant une course
CREATE TABLE public.ride_locations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ride_id UUID NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  speed_mps REAL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ride_locations_ride ON public.ride_locations (ride_id, recorded_at ASC);

-- Notations mutuelles
CREATE TABLE public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  rater_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rated_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  tags TEXT[] NOT NULL DEFAULT '{}',
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ride_id, rater_id),
  CHECK (rater_id <> rated_id)
);

CREATE INDEX idx_ratings_rated ON public.ratings (rated_id, created_at DESC);

-- Recalcul incrémental de la note moyenne du profil noté
CREATE OR REPLACE FUNCTION public.update_profile_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    rating_avg = ROUND(((rating_avg * rating_count) + NEW.score)::NUMERIC / (rating_count + 1), 2),
    rating_count = rating_count + 1
  WHERE id = NEW.rated_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ratings_update_profile
  AFTER INSERT ON public.ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_profile_rating();
