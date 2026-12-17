-- =============================================================================
-- Seed UEMOA : 5 Villes, Zones de Couverture, Tarifs, Repères Locaux & Promos
-- Idempotent (rejouable sans erreur lors des supabase db reset)
-- =============================================================================

SET search_path = public, extensions;

-- 1. Villes UEMOA (alignées avec website/lib/fast-data.ts)
INSERT INTO public.cities (id, slug, name, country_code, country_name, dial_code, currency, center_point, office_address, support_phone, is_active)
VALUES
  (
    '11111111-1111-4111-8111-000000000001',
    'cotonou',
    'Cotonou',
    'BJ',
    'Bénin',
    '+229',
    'XOF',
    ST_SetSRID(ST_MakePoint(2.391236, 6.370293), 4326)::geography,
    'Boulevard Saint-Michel, Immeuble Fast, Cotonou',
    '+229 01 21 30 44 00',
    true
  ),
  (
    '11111111-1111-4111-8111-000000000002',
    'abidjan',
    'Abidjan',
    'CI',
    'Côte d''Ivoire',
    '+225',
    'XOF',
    ST_SetSRID(ST_MakePoint(-4.008256, 5.359952), 4326)::geography,
    'Rue des Jardins, Vallon Cocody, Abidjan',
    '+225 27 22 44 18 00',
    true
  ),
  (
    '11111111-1111-4111-8111-000000000003',
    'dakar',
    'Dakar',
    'SN',
    'Sénégal',
    '+221',
    'XOF',
    ST_SetSRID(ST_MakePoint(-17.467686, 14.716677), 4326)::geography,
    'Avenue Cheikh Anta Diop, Fann Résidence, Dakar',
    '+221 33 824 55 10',
    true
  ),
  (
    '11111111-1111-4111-8111-000000000004',
    'lome',
    'Lomé',
    'TG',
    'Togo',
    '+228',
    'XOF',
    ST_SetSRID(ST_MakePoint(1.222778, 6.131944), 4326)::geography,
    'Boulevard de la Paix, Tokoin, Lomé',
    '+228 22 21 67 90',
    true
  ),
  (
    '11111111-1111-4111-8111-000000000005',
    'ouaga',
    'Ouagadougou',
    'BF',
    'Burkina Faso',
    '+226',
    'XOF',
    ST_SetSRID(ST_MakePoint(-1.519660, 12.371428), 4326)::geography,
    'Avenue Kwame Nkrumah, Koulouba, Ouagadougou',
    '+226 25 30 88 12',
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  office_address = EXCLUDED.office_address,
  support_phone = EXCLUDED.support_phone,
  is_active = EXCLUDED.is_active;

-- 2. Zones SERVICE_AREA par ville (buffer circulaire converti en polygone ~20 km)
INSERT INTO public.zones (id, city_id, name, zone_type, boundary, surge_multiplier, is_active)
SELECT
  uuid_generate_v5('6ba7b810-9dad-11d1-80b4-00c04fd430c8'::uuid, 'zone-service-' || c.slug),
  c.id,
  'Zone Urbaine ' || c.name,
  'SERVICE_AREA',
  ST_Buffer(c.center_point, 20000)::geography,
  1.00,
  true
FROM public.cities c
ON CONFLICT (id) DO NOTHING;

-- 3. Grilles tarifaires (Zem -3000 FCFA de seuil crédit, Taxi -10000 FCFA de seuil crédit)
INSERT INTO public.pricing_rules (
  city_id, vehicle_type, base_fare_xof, per_km_xof, per_minute_xof, min_fare_xof,
  cancellation_fee_xof, waiting_free_minutes, waiting_per_min_xof, commission_rate_pct, driver_credit_limit_xof
)
VALUES
  -- Cotonou (BJ)
  ('11111111-1111-4111-8111-000000000001', 'ZEM',           250, 60,  10, 300,  100, 3, 50, 15.00, -3000),
  ('11111111-1111-4111-8111-000000000001', 'TAXI_STANDARD', 800, 210, 25, 1000, 300, 4, 75, 18.00, -10000),
  ('11111111-1111-4111-8111-000000000001', 'TAXI_COMFORT',  1200,280, 35, 1500, 500, 5, 100,20.00, -10000),

  -- Abidjan (CI)
  ('11111111-1111-4111-8111-000000000002', 'ZEM',           300, 60,  15, 350,  150, 3, 50, 15.00, -3000),
  ('11111111-1111-4111-8111-000000000002', 'TAXI_STANDARD', 1000,210, 30, 1200, 400, 4, 75, 18.00, -10000),
  ('11111111-1111-4111-8111-000000000002', 'TAXI_COMFORT',  1500,300, 40, 2000, 500, 5, 100,20.00, -10000),

  -- Dakar (SN)
  ('11111111-1111-4111-8111-000000000003', 'ZEM',           300, 55,  15, 350,  150, 3, 50, 15.00, -3000),
  ('11111111-1111-4111-8111-000000000003', 'TAXI_STANDARD', 1000,190, 30, 1200, 400, 4, 75, 18.00, -10000),
  ('11111111-1111-4111-8111-000000000003', 'TAXI_COMFORT',  1500,270, 40, 2000, 500, 5, 100,20.00, -10000),

  -- Lomé (TG)
  ('11111111-1111-4111-8111-000000000004', 'ZEM',           200, 45,  10, 250,  100, 3, 50, 15.00, -3000),
  ('11111111-1111-4111-8111-000000000004', 'TAXI_STANDARD', 750, 205, 25, 1000, 300, 4, 75, 18.00, -10000),
  ('11111111-1111-4111-8111-000000000004', 'TAXI_COMFORT',  1100,260, 35, 1400, 400, 5, 100,20.00, -10000),

  -- Ouagadougou (BF)
  ('11111111-1111-4111-8111-000000000005', 'ZEM',           200, 45,  10, 250,  100, 3, 50, 15.00, -3000),
  ('11111111-1111-4111-8111-000000000005', 'TAXI_STANDARD', 800, 190, 25, 1000, 300, 4, 75, 18.00, -10000),
  ('11111111-1111-4111-8111-000000000005', 'TAXI_COMFORT',  1200,250, 35, 1500, 400, 5, 100,20.00, -10000)
ON CONFLICT (city_id, vehicle_type) DO UPDATE SET
  base_fare_xof = EXCLUDED.base_fare_xof,
  per_km_xof = EXCLUDED.per_km_xof,
  min_fare_xof = EXCLUDED.min_fare_xof,
  commission_rate_pct = EXCLUDED.commission_rate_pct,
  driver_credit_limit_xof = EXCLUDED.driver_credit_limit_xof;

-- 4. Repères Locaux (Carrefours, Marchés, Aéroports, Campus)
INSERT INTO public.landmarks (city_id, name, aliases, category, location, is_verified)
VALUES
  -- Cotonou
  ('11111111-1111-4111-8111-000000000001', 'Carrefour Étoile Rouge', ARRAY['Etoile Rouge', 'Place de l''Etoile Rouge'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(2.4119, 6.3708), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Ganhi', ARRAY['Centre-ville Ganhi', 'Place Ganhi'], 'ADMINISTRATION', ST_SetSRID(ST_MakePoint(2.4352, 6.3575), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Marché Dantokpa', ARRAY['Dantokpa', 'Tokpa'], 'MARCHE', ST_SetSRID(ST_MakePoint(2.4267, 6.3694), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Cadjèhoun (Aéroport)', ARRAY['Aeroport Cotonou', 'Cadjehoun'], 'AUTRE', ST_SetSRID(ST_MakePoint(2.3844, 6.3572), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Haie Vive', ARRAY['Quartier Haie Vive'], 'AUTRE', ST_SetSRID(ST_MakePoint(2.4008, 6.3539), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Akpakpa Ciné Concorde', ARRAY['Cine Concorde', 'Akpakpa'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(2.4561, 6.3647), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Fidjrossè Plage', ARRAY['Fidjrosse', 'Route des Pêches'], 'AUTRE', ST_SetSRID(ST_MakePoint(2.3694, 6.3502), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000001', 'Calavi Campus', ARRAY['UAC', 'Abomey-Calavi'], 'ECOLE', ST_SetSRID(ST_MakePoint(2.3408, 6.4167), 4326)::geography, true),

  -- Abidjan
  ('11111111-1111-4111-8111-000000000002', 'Le Plateau', ARRAY['Plateau Centre', 'Cite Administrative'], 'ADMINISTRATION', ST_SetSRID(ST_MakePoint(-4.0203, 5.3235), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Cocody Angré', ARRAY['Angre 8e Tranche', 'Angre'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-3.9896, 5.3941), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Marcory Zone 4', ARRAY['Zone 4', 'Rue Paul Langevin'], 'AUTRE', ST_SetSRID(ST_MakePoint(-3.9794, 5.2914), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Treichville Gare de Bassam', ARRAY['Gare de Bassam', 'Treichville'], 'STATION', ST_SetSRID(ST_MakePoint(-4.0067, 5.3025), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Yopougon Siporex', ARRAY['Siporex', 'Carrefour Siporex'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-4.0725, 5.3497), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Riviera Palmeraie', ARRAY['Palmeraie', 'Carrefour Palmeraie'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-3.9589, 5.3742), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000002', 'Aéroport Félix Houphouët-Boigny', ARRAY['Aeroport Port-Bouet', 'FHB'], 'AUTRE', ST_SetSRID(ST_MakePoint(-3.9263, 5.2614), 4326)::geography, true),

  -- Dakar
  ('11111111-1111-4111-8111-000000000003', 'Place de l''Indépendance', ARRAY['Independance', 'Plateau Dakar'], 'ADMINISTRATION', ST_SetSRID(ST_MakePoint(-17.4375, 14.6697), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Les Almadies', ARRAY['Almadies', 'Rond-point Almadies'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-17.5142, 14.7453), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Médina Marché Tilène', ARRAY['Marche Tilene', 'Medina'], 'MARCHE', ST_SetSRID(ST_MakePoint(-17.4486, 14.6819), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Plateau Gare TER', ARRAY['Gare TER Dakar', 'Gare Ferroviaire'], 'STATION', ST_SetSRID(ST_MakePoint(-17.4331, 14.6758), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Sacré-Cœur 3', ARRAY['Sacre Coeur', 'VDN'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-17.4639, 14.7169), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Parcelles Assainies', ARRAY['Croisement 22', 'Parcelles'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-17.4414, 14.7614), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000003', 'Point E', ARRAY['Rond-point Jet d''Eau', 'Point E'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-17.4567, 14.6967), 4326)::geography, true),

  -- Lomé
  ('11111111-1111-4111-8111-000000000004', 'Grand Marché Assigamé', ARRAY['Assigame', 'Grand Marche Lome'], 'MARCHE', ST_SetSRID(ST_MakePoint(1.2139, 6.1286), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000004', 'Aéroport Gnassingbé', ARRAY['Aeroport Lome', 'Tokoin Aeroport'], 'AUTRE', ST_SetSRID(ST_MakePoint(1.2545, 6.1656), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000004', 'Boulevard du 13 Janvier', ARRAY['Dekon', 'Carrefour Dekon'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(1.2242, 6.1350), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000004', 'Université de Lomé', ARRAY['Campus UL', 'Lome Campus'], 'ECOLE', ST_SetSRID(ST_MakePoint(1.2144, 6.1742), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000004', 'Adidogomé', ARRAY['Carrefour Douane Adidogome'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(1.1583, 6.1917), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000004', 'Bè Kpota', ARRAY['Be Kpota', 'Marche Be'], 'MARCHE', ST_SetSRID(ST_MakePoint(1.2606, 6.1433), 4326)::geography, true),

  -- Ouagadougou
  ('11111111-1111-4111-8111-000000000005', 'Rond-Point des Nations Unies', ARRAY['Nations Unies', 'Centre Ouaga'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-1.5197, 12.3686), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000005', 'Ouaga 2000', ARRAY['Monument des Martyrs', 'Ouaga 2000'], 'ADMINISTRATION', ST_SetSRID(ST_MakePoint(-1.5039, 12.3094), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000005', 'Grand Marché Rood-Wooko', ARRAY['Rood Wooko', 'Grand Marche'], 'MARCHE', ST_SetSRID(ST_MakePoint(-1.5256, 12.3692), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000005', 'Patte d’Oie', ARRAY['Echangeur Ouaga', 'Patte d''Oie'], 'CARREFOUR', ST_SetSRID(ST_MakePoint(-1.5269, 12.3375), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000005', 'Zogona', ARRAY['Universite Joseph Ki-Zerbo', 'Zogona'], 'ECOLE', ST_SetSRID(ST_MakePoint(-1.4983, 12.3783), 4326)::geography, true),
  ('11111111-1111-4111-8111-000000000005', 'Aéroport International', ARRAY['Aeroport Ouagadougou'], 'AUTRE', ST_SetSRID(ST_MakePoint(-1.5124, 12.3532), 4326)::geography, true)
ON CONFLICT (city_id, name) DO NOTHING;

-- 5. Codes Promotionnels de Démonstration
INSERT INTO public.promo_codes (code, discount_type, discount_value, max_discount_xof, max_uses, valid_from, valid_until, is_active)
VALUES
  ('FASTBIENVENUE', 'PERCENT', 25, 1000, 10000, now() - INTERVAL '1 day', now() + INTERVAL '180 days', true),
  ('ZEM300', 'FIXED', 300, NULL, 5000, now() - INTERVAL '1 day', now() + INTERVAL '90 days', true)
ON CONFLICT (code) DO NOTHING;
