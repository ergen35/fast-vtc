-- =============================================================================
-- Migration 003 : Utilisateurs, Chauffeurs, Véhicules & KYC
-- =============================================================================

SET search_path = public, extensions;

-- Profil unifié lié à auth.users
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_path TEXT,
  role public.user_role NOT NULL DEFAULT 'CLIENT',
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'fr',
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating_avg BETWEEN 1.00 AND 5.00),
  rating_count INTEGER NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  fcm_token TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_city ON public.profiles (city_id) WHERE city_id IS NOT NULL;
CREATE INDEX idx_profiles_role ON public.profiles (role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Lieux favoris des clients (Maison, Bureau, etc.)
CREATE TABLE public.saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  address_text TEXT NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_saved_places_user ON public.saved_places (user_id);

-- Données opérationnelles des chauffeurs (Fast Champions)
CREATE TABLE public.drivers (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  kyc_status public.kyc_status NOT NULL DEFAULT 'DRAFT',
  kyc_rejection_reason TEXT,
  active_vehicle_type public.vehicle_type,
  is_online BOOLEAN NOT NULL DEFAULT false,
  is_available BOOLEAN NOT NULL DEFAULT false,
  commission_blocked BOOLEAN NOT NULL DEFAULT false,
  current_location GEOGRAPHY(Point, 4326),
  current_bearing REAL DEFAULT 0,
  last_location_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_drivers_location_online
  ON public.drivers USING GIST (current_location)
  WHERE is_online = true AND is_available = true AND kyc_status = 'APPROVED' AND commission_blocked = false;
CREATE INDEX idx_drivers_kyc_status ON public.drivers (kyc_status);

CREATE TRIGGER trg_drivers_updated_at
  BEFORE UPDATE ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Véhicules enregistrés
CREATE TABLE public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.drivers(user_id) ON DELETE CASCADE,
  vehicle_type public.vehicle_type NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  color TEXT NOT NULL,
  plate_number TEXT NOT NULL,
  zem_vest_number TEXT, -- N° de dossard/chasuble mairie pour les Zem
  year INTEGER CHECK (year IS NULL OR (year >= 1980 AND year <= 2100)),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_vehicles_driver ON public.vehicles (driver_id) WHERE is_active = true;
CREATE UNIQUE INDEX idx_vehicles_plate_unique ON public.vehicles (UPPER(plate_number));

-- Pièces KYC
CREATE TABLE public.kyc_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.drivers(user_id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
  doc_type public.doc_type NOT NULL,
  storage_path TEXT NOT NULL,
  status public.doc_status NOT NULL DEFAULT 'PENDING',
  rejection_reason TEXT,
  expires_at DATE,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kyc_documents_driver_status ON public.kyc_documents (driver_id, status);
CREATE INDEX idx_kyc_documents_pending ON public.kyc_documents (created_at ASC) WHERE status = 'PENDING';
