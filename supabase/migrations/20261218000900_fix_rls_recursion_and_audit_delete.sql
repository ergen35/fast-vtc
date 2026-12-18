-- =============================================================================
-- Migration 009 : Correction récursion infinie RLS (profiles <-> rides)
--                 + Déblocage suppression utilisateur avec audit_logs immuable
-- =============================================================================

SET search_path = public, extensions;

-- -----------------------------------------------------------------------------
-- 1. Fonctions SECURITY DEFINER anti-récursion pour les politiques RLS croisées
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.can_view_ride_party_profile(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.rides r
    WHERE r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS')
      AND (
        (r.client_id = (SELECT auth.uid()) AND r.driver_id = p_profile_id)
        OR (r.driver_id = (SELECT auth.uid()) AND r.client_id = p_profile_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_driver_view_searching_ride(p_city_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.drivers d
    JOIN public.profiles p ON p.id = d.user_id
    WHERE d.user_id = (SELECT auth.uid())
      AND d.kyc_status = 'APPROVED'
      AND d.is_online = true
      AND d.commission_blocked = false
      AND p.city_id = p_city_id
  );
$$;

CREATE OR REPLACE FUNCTION public.can_client_view_driver(p_driver_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.rides r
    WHERE r.client_id = (SELECT auth.uid())
      AND r.driver_id = p_driver_id
      AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_client_view_vehicle(p_vehicle_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.rides r
    WHERE r.client_id = (SELECT auth.uid())
      AND r.vehicle_id = p_vehicle_id
      AND r.status IN ('ACCEPTED', 'ARRIVING', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED')
  );
$$;

REVOKE ALL ON FUNCTION public.can_view_ride_party_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_ride_party_profile(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.can_driver_view_searching_ride(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_driver_view_searching_ride(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.can_client_view_driver(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_client_view_driver(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.can_client_view_vehicle(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_client_view_vehicle(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Remplacement des politiques RLS sans référence circulaire
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "profiles_select_self_or_ride_party" ON public.profiles;
CREATE POLICY "profiles_select_self_or_ride_party" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR public.is_admin()
    OR public.can_view_ride_party_profile(id)
  );

DROP POLICY IF EXISTS "drivers_select_authorized" ON public.drivers;
CREATE POLICY "drivers_select_authorized" ON public.drivers
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_admin()
    OR (is_online = true AND kyc_status = 'APPROVED' AND commission_blocked = false)
    OR public.can_client_view_driver(user_id)
  );

DROP POLICY IF EXISTS "vehicles_select_authorized" ON public.vehicles;
CREATE POLICY "vehicles_select_authorized" ON public.vehicles
  FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid())
    OR public.is_admin()
    OR public.can_client_view_vehicle(id)
  );

DROP POLICY IF EXISTS "rides_select_participant_or_admin" ON public.rides;
CREATE POLICY "rides_select_participant_or_admin" ON public.rides
  FOR SELECT TO authenticated
  USING (
    client_id = (SELECT auth.uid())
    OR driver_id = (SELECT auth.uid())
    OR public.is_admin()
    OR (
      status = 'SEARCHING'
      AND public.can_driver_view_searching_ride(city_id)
    )
  );

-- -----------------------------------------------------------------------------
-- 3. Autoriser uniquement la cascade ON DELETE SET NULL sur audit_logs.actor_id
--    lors de la suppression d'un profil / compte auth.users
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.actor_id IS NOT NULL
     AND NEW.actor_id IS NULL
     AND NEW.action IS NOT DISTINCT FROM OLD.action
     AND NEW.target_table IS NOT DISTINCT FROM OLD.target_table
     AND NEW.target_id IS NOT DISTINCT FROM OLD.target_id
     AND NEW.old_data IS NOT DISTINCT FROM OLD.old_data
     AND NEW.new_data IS NOT DISTINCT FROM OLD.new_data
     AND NEW.ip_address IS NOT DISTINCT FROM OLD.ip_address
     AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = OLD.actor_id)
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Le journal audit_logs est strictement immuable';
END;
$$;
