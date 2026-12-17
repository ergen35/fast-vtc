-- =============================================================================
-- Migration 007 : Sécurité RLS Granulaire, Storage Buckets & Realtime
-- Optimisée selon supabase-postgres-best-practices : (SELECT auth.uid())
-- =============================================================================

SET search_path = public, extensions;

-- -----------------------------------------------------------------------------
-- 1. Fonctions d'aide RLS & Protection de colonnes sensibles
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_admin_role(VARIADIC p_roles public.user_role[])
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = ANY(p_roles)
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.has_admin_role(
    'ADMIN_SUPER',
    'ADMIN_KYC',
    'ADMIN_OPS',
    'ADMIN_FINANCE',
    'ADMIN_SUPPORT'
  );
$$;

-- Empêche un utilisateur non-admin de modifier son rôle ou ses notes agrégées
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.has_admin_role('ADMIN_SUPER') THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Modification du rôle non autorisée';
  END IF;
  IF NEW.rating_avg IS DISTINCT FROM OLD.rating_avg OR NEW.rating_count IS DISTINCT FROM OLD.rating_count THEN
    RAISE EXCEPTION 'Modification directe des notes non autorisée';
  END IF;
  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Modification du statut actif non autorisée';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_protect_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_sensitive_fields();

-- Empêche un chauffeur de modifier directement son statut KYC ou débloquer sa commission
CREATE OR REPLACE FUNCTION public.protect_driver_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS') THEN
    RETURN NEW;
  END IF;

  IF NEW.kyc_status IS DISTINCT FROM OLD.kyc_status
     OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
     OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
     OR NEW.commission_blocked IS DISTINCT FROM OLD.commission_blocked THEN
    RAISE EXCEPTION 'Modification des champs KYC ou de blocage non autorisée';
  END IF;

  IF NEW.is_online = true AND (OLD.kyc_status <> 'APPROVED' OR OLD.commission_blocked = true) THEN
    RAISE EXCEPTION 'Chauffeur non autorisé à passer en ligne (KYC ou dette commission)';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_drivers_protect_fields
  BEFORE UPDATE ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_driver_sensitive_fields();

-- -----------------------------------------------------------------------------
-- 2. Activation RLS sur toutes les tables
-- -----------------------------------------------------------------------------

ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_leads ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 3. Politiques RLS par table
-- -----------------------------------------------------------------------------

-- Villes, Zones, Repères, Grilles tarifaires
CREATE POLICY "cities_public_read" ON public.cities
  FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
CREATE POLICY "cities_admin_write" ON public.cities
  FOR ALL TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'));

CREATE POLICY "zones_auth_read" ON public.zones
  FOR SELECT TO authenticated USING (is_active = true OR public.is_admin());
CREATE POLICY "zones_admin_write" ON public.zones
  FOR ALL TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'));

CREATE POLICY "landmarks_public_read" ON public.landmarks
  FOR SELECT TO anon, authenticated USING (is_verified = true OR public.is_admin());
CREATE POLICY "landmarks_admin_write" ON public.landmarks
  FOR ALL TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS'));

CREATE POLICY "pricing_rules_public_read" ON public.pricing_rules
  FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
CREATE POLICY "pricing_rules_admin_write" ON public.pricing_rules
  FOR ALL TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_FINANCE'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_FINANCE'));

-- Profils
CREATE POLICY "profiles_select_self_or_ride_party" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS')
        AND (
          (r.client_id = (SELECT auth.uid()) AND r.driver_id = profiles.id)
          OR (r.driver_id = (SELECT auth.uid()) AND r.client_id = profiles.id)
        )
    )
  );

CREATE POLICY "profiles_update_self_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'))
  WITH CHECK (id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'));

-- Lieux favoris
CREATE POLICY "saved_places_owner_all" ON public.saved_places
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Chauffeurs
CREATE POLICY "drivers_select_authorized" ON public.drivers
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_admin()
    OR (is_online = true AND kyc_status = 'APPROVED' AND commission_blocked = false)
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.client_id = (SELECT auth.uid())
        AND r.driver_id = drivers.user_id
        AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED')
    )
  );

CREATE POLICY "drivers_insert_self" ON public.drivers
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "drivers_update_self_or_admin" ON public.drivers
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS'))
  WITH CHECK (user_id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS'));

-- Véhicules
CREATE POLICY "vehicles_select_authorized" ON public.vehicles
  FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid())
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.client_id = (SELECT auth.uid())
        AND r.vehicle_id = vehicles.id
        AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED')
    )
  );

CREATE POLICY "vehicles_driver_write" ON public.vehicles
  FOR INSERT TO authenticated
  WITH CHECK (driver_id = (SELECT auth.uid()));

CREATE POLICY "vehicles_driver_or_admin_update" ON public.vehicles
  FOR UPDATE TO authenticated
  USING (driver_id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC'))
  WITH CHECK (driver_id = (SELECT auth.uid()) OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC'));

-- Documents KYC
CREATE POLICY "kyc_docs_select_owner_or_kyc_admin" ON public.kyc_documents
  FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid())
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC')
  );

CREATE POLICY "kyc_docs_driver_insert" ON public.kyc_documents
  FOR INSERT TO authenticated
  WITH CHECK (
    driver_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.user_id = (SELECT auth.uid())
        AND d.kyc_status IN ('DRAFT', 'PENDING', 'REJECTED_PARTIAL')
    )
  );

CREATE POLICY "kyc_docs_admin_review" ON public.kyc_documents
  FOR UPDATE TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC'));

-- Codes Promo
CREATE POLICY "promo_codes_auth_read" ON public.promo_codes
  FOR SELECT TO authenticated
  USING (
    (is_active = true AND now() BETWEEN valid_from AND valid_until)
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_FINANCE')
  );

CREATE POLICY "promo_codes_admin_write" ON public.promo_codes
  FOR ALL TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_FINANCE'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_FINANCE'));

-- Courses
CREATE POLICY "rides_select_participant_or_admin" ON public.rides
  FOR SELECT TO authenticated
  USING (
    client_id = (SELECT auth.uid())
    OR driver_id = (SELECT auth.uid())
    OR public.is_admin()
    OR (
      status = 'SEARCHING'
      AND EXISTS (
        SELECT 1 FROM public.drivers d
        JOIN public.profiles p ON p.id = d.user_id
        WHERE d.user_id = (SELECT auth.uid())
          AND d.kyc_status = 'APPROVED'
          AND d.is_online = true
          AND d.commission_blocked = false
          AND p.city_id = rides.city_id
      )
    )
  );

CREATE POLICY "rides_client_cancel_or_admin_update" ON public.rides
  FOR UPDATE TO authenticated
  USING (
    (client_id = (SELECT auth.uid()) AND status IN ('SEARCHING', 'ACCEPTED', 'ARRIVING'))
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS')
  )
  WITH CHECK (
    (client_id = (SELECT auth.uid()) AND status = 'CANCELLED_BY_CLIENT')
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS')
  );

-- Traces GPS
CREATE POLICY "ride_locations_select_authorized" ON public.ride_locations
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_locations.ride_id
        AND (r.client_id = (SELECT auth.uid()) OR r.driver_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "ride_locations_driver_insert" ON public.ride_locations
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_locations.ride_id
        AND r.driver_id = (SELECT auth.uid())
        AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS')
    )
  );

-- Notations
CREATE POLICY "ratings_select_involved_or_admin" ON public.ratings
  FOR SELECT TO authenticated
  USING (
    rater_id = (SELECT auth.uid())
    OR rated_id = (SELECT auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "ratings_insert_participant" ON public.ratings
  FOR INSERT TO authenticated
  WITH CHECK (
    rater_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ratings.ride_id
        AND r.status = 'COMPLETED'
        AND (
          (r.client_id = (SELECT auth.uid()) AND r.driver_id = ratings.rated_id)
          OR (r.driver_id = (SELECT auth.uid()) AND r.client_id = ratings.rated_id)
        )
    )
  );

-- Portefeuilles & Grand livre (SELECT uniquement côté client/chauffeur)
CREATE POLICY "wallets_select_owner_or_finance" ON public.wallets
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE')
  );

CREATE POLICY "wallet_tx_select_owner_or_finance" ON public.wallet_transactions
  FOR SELECT TO authenticated
  USING (
    public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE')
    OR EXISTS (
      SELECT 1 FROM public.wallets w
      WHERE w.id = wallet_transactions.wallet_id
        AND w.user_id = (SELECT auth.uid())
    )
  );

-- Retraits
CREATE POLICY "withdrawals_select_owner_or_finance" ON public.withdrawal_requests
  FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid())
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE')
  );

CREATE POLICY "withdrawals_admin_update" ON public.withdrawal_requests
  FOR UPDATE TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE'));

-- Alertes SOS
CREATE POLICY "sos_select_participant_or_ops" ON public.sos_alerts
  FOR SELECT TO authenticated
  USING (
    triggered_by = (SELECT auth.uid())
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT')
  );

CREATE POLICY "sos_insert_participant" ON public.sos_alerts
  FOR INSERT TO authenticated
  WITH CHECK (
    triggered_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = sos_alerts.ride_id
        AND (r.client_id = (SELECT auth.uid()) OR r.driver_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "sos_admin_update" ON public.sos_alerts
  FOR UPDATE TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'));

-- Tickets Support
CREATE POLICY "tickets_select_owner_or_support" ON public.support_tickets
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_SUPPORT', 'ADMIN_OPS')
  );

CREATE POLICY "tickets_insert_owner" ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "tickets_admin_update" ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_SUPPORT', 'ADMIN_OPS'))
  WITH CHECK (public.has_admin_role('ADMIN_SUPER', 'ADMIN_SUPPORT', 'ADMIN_OPS'));

-- Journal d'audit
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_admin_role('ADMIN_SUPER', 'ADMIN_FINANCE'));

-- Formulaires partenaires (insertion anonyme autorisée pour le site web)
CREATE POLICY "partner_leads_public_insert" ON public.partner_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "partner_leads_admin_read_update" ON public.partner_leads
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "partner_leads_admin_update" ON public.partner_leads
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 4. Configuration des Buckets Supabase Storage & Politiques d'accès
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/webp', 'image/jpeg', 'image/png']),
  ('kyc-documents', 'kyc-documents', false, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png', 'application/pdf']),
  ('vehicle-photos', 'vehicle-photos', false, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
  ('system-assets', 'system-assets', true, 5242880, ARRAY['image/svg+xml', 'image/webp', 'image/png'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Bucket avatars
CREATE POLICY "avatars_public_select" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_owner_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_owner_update_delete" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- Bucket kyc-documents (Privé : lecture via Signed URLs uniquement)
CREATE POLICY "kyc_bucket_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "kyc_bucket_owner_or_admin_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC')
    )
  );

-- Bucket vehicle-photos (Privé : chauffeur, ADMIN_KYC, et client en course active)
CREATE POLICY "vehicle_photos_driver_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'vehicle-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "vehicle_photos_authorized_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'vehicle-photos'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_admin_role('ADMIN_SUPER', 'ADMIN_KYC')
      OR EXISTS (
        SELECT 1 FROM public.rides r
        WHERE r.client_id = (SELECT auth.uid())
          AND r.driver_id::text = (storage.foldername(name))[1]
          AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS')
      )
    )
  );

-- Bucket system-assets
CREATE POLICY "system_assets_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'system-assets');

CREATE POLICY "system_assets_admin_write" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'system-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'system-assets' AND public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. Publication Realtime (Postgres Changes sélectif)
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  v_table TEXT;
  v_tables TEXT[] := ARRAY['rides', 'wallets', 'sos_alerts', 'kyc_documents', 'withdrawal_requests'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;
