-- =============================================================================
-- Migration 002 : Villes, Zones Géographiques, Repères Locaux & Tarifs
-- =============================================================================

SET search_path = public, extensions;

CREATE TABLE public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL, -- ex: 'BJ', 'CI', 'SN', 'TG', 'BF'
  country_name TEXT NOT NULL,
  dial_code TEXT NOT NULL,    -- ex: '+229', '+225', '+221', '+228', '+226'
  currency TEXT NOT NULL DEFAULT 'XOF',
  center_point GEOGRAPHY(Point, 4326) NOT NULL,
  office_address TEXT,
  support_phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cities_active ON public.cities (is_active) WHERE is_active = true;

-- Zones géographiques (desservies, majorées, restreintes, forfaits fixes)
CREATE TABLE public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('SERVICE_AREA', 'SURGE', 'RESTRICTED', 'FIXED_FARE')),
  boundary GEOGRAPHY(Polygon, 4326) NOT NULL,
  surge_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00 CHECK (surge_multiplier >= 1.00),
  fixed_fare_xof INTEGER CHECK (fixed_fare_xof IS NULL OR fixed_fare_xof > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_zones_city_active ON public.zones (city_id, zone_type) WHERE is_active = true;
CREATE INDEX idx_zones_boundary ON public.zones USING GIST (boundary);

-- Repères locaux (carrefours, marchés, pharmacies pour pallier l'absence de noms de rue)
CREATE TABLE public.landmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  category public.landmark_category NOT NULL DEFAULT 'AUTRE',
  location GEOGRAPHY(Point, 4326) NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (city_id, name)
);

CREATE INDEX idx_landmarks_city ON public.landmarks (city_id) WHERE is_verified = true;
CREATE INDEX idx_landmarks_location ON public.landmarks USING GIST (location);
CREATE INDEX idx_landmarks_name_trgm ON public.landmarks USING GIN (name gin_trgm_ops);
CREATE INDEX idx_landmarks_aliases_gin ON public.landmarks USING GIN (aliases);

-- Grilles tarifaires par ville et catégorie de véhicule
CREATE TABLE public.pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  vehicle_type public.vehicle_type NOT NULL,
  base_fare_xof INTEGER NOT NULL CHECK (base_fare_xof >= 0),
  per_km_xof INTEGER NOT NULL CHECK (per_km_xof >= 0),
  per_minute_xof INTEGER NOT NULL CHECK (per_minute_xof >= 0),
  min_fare_xof INTEGER NOT NULL CHECK (min_fare_xof >= 0),
  cancellation_fee_xof INTEGER NOT NULL DEFAULT 0 CHECK (cancellation_fee_xof >= 0),
  waiting_free_minutes INTEGER NOT NULL DEFAULT 3 CHECK (waiting_free_minutes >= 0),
  waiting_per_min_xof INTEGER NOT NULL DEFAULT 50 CHECK (waiting_per_min_xof >= 0),
  commission_rate_pct NUMERIC(5,2) NOT NULL CHECK (commission_rate_pct >= 0 AND commission_rate_pct <= 50),
  driver_credit_limit_xof BIGINT NOT NULL DEFAULT -3000 CHECK (driver_credit_limit_xof <= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (city_id, vehicle_type)
);

CREATE TRIGGER trg_pricing_rules_updated_at
  BEFORE UPDATE ON public.pricing_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
