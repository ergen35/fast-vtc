-- =============================================================================
-- Migration 001 : Extensions, Types Énumérés & Fonctions Utilitaires
-- Plateforme : Fast (Zem & Taxi — Zone UEMOA)
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "postgis" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA extensions;

-- Rôles utilisateurs
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'CLIENT',
    'DRIVER',
    'ADMIN_SUPER',
    'ADMIN_KYC',
    'ADMIN_OPS',
    'ADMIN_FINANCE',
    'ADMIN_SUPPORT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Catégories de véhicules (Afrique de l'Ouest)
DO $$ BEGIN
  CREATE TYPE public.vehicle_type AS ENUM ('ZEM', 'TAXI_STANDARD', 'TAXI_COMFORT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Statuts KYC Chauffeur
DO $$ BEGIN
  CREATE TYPE public.kyc_status AS ENUM (
    'DRAFT',
    'PENDING',
    'APPROVED',
    'REJECTED_PARTIAL',
    'SUSPENDED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Types de pièces justificatives
DO $$ BEGIN
  CREATE TYPE public.doc_type AS ENUM (
    'SELFIE',
    'ID_CARD_FRONT',
    'ID_CARD_BACK',
    'DRIVERS_LICENSE',
    'VEHICLE_REGISTRATION',
    'INSURANCE',
    'ZEM_BADGE',
    'VEHICLE_PHOTO_FRONT',
    'VEHICLE_PHOTO_SIDE',
    'HELMET_PHOTO'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.doc_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Cycle de vie d'une course
DO $$ BEGIN
  CREATE TYPE public.ride_status AS ENUM (
    'SEARCHING',
    'ACCEPTED',
    'ARRIVING',
    'DRIVER_ARRIVED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED_BY_CLIENT',
    'CANCELLED_BY_DRIVER',
    'CANCELLED_BY_ADMIN',
    'NO_DRIVER_FOUND'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Paiements & Transactions (FCFA / XOF en entiers)
DO $$ BEGIN
  CREATE TYPE public.payment_method AS ENUM ('CASH', 'WALLET');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.tx_type AS ENUM (
    'TOPUP_MOBILE_MONEY',
    'RIDE_PAYMENT_WALLET',
    'RIDE_EARNING_NET',
    'COMMISSION_DEDUCTION',
    'WITHDRAWAL_MOBILE_MONEY',
    'REFUND',
    'PROMO_BONUS',
    'ADMIN_ADJUSTMENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.tx_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.mobile_money_provider AS ENUM (
    'MTN_MOMO',
    'MOOV_MONEY',
    'WAVE',
    'ORANGE_MONEY',
    'CELTIIS_CASH'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.landmark_category AS ENUM (
    'CARREFOUR',
    'MARCHE',
    'PHARMACIE',
    'STATION',
    'HOPITAL',
    'ECOLE',
    'ADMINISTRATION',
    'AUTRE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.sos_status AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'FALSE_ALARM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Fonction générique de mise à jour automatique de updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
