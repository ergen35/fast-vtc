# Fast — Modèle de Données & Architecture Supabase

Ce document spécifie l’architecture complète du backend **Supabase** pour l’écosystème **Fast** (Afrique de l'Ouest) :
- **Base de données** : PostgreSQL + PostGIS (calculs géospatiaux, zones, repères locaux)
- **Stockage** : Supabase Storage (Buckets publics et privés chiffrés pour le KYC)
- **Logique serveur** : Fonctions SQL (`RPC` / Triggers) & **Supabase Edge Functions** (Deno/TypeScript)
- **Temps réel** : Supabase Realtime (Broadcast GPS haute fréquence + Postgres Changes)
- **Intégration** : Android Natif + KMP (`supabase-kt`), SvelteKit (`@supabase/ssr` sur Vercel)

---

## 1. Règle Métier Clé : Paiement Hybride (Espèces & Portefeuille)

1. **Aucune barrière à la commande** : Le client peut lancer une commande (`Zem` ou `Taxi`) même avec un solde portefeuille à `0 FCFA`.
2. **Deux modes de règlement à destination** :
   - **`CASH` (Espèces)** : Le client paie 100 % du montant directement au chauffeur en main propre. Fast débite uniquement sa **commission** (ex. 15 % ou 20 %) sur le portefeuille du chauffeur.
   - **`WALLET` (Portefeuille Fast)** : Si le client dispose du solde suffisant (ou recharge pendant/à la fin du trajet), Fast débite le portefeuille du client et crédite le portefeuille du chauffeur du **gain net** (`tarif - commission`).
3. **Gestion de la dette de commission chauffeur** : Un chauffeur encaissant plusieurs courses en espèces voit son solde descendre jusqu’à un plafond configurable (`credit_limit_xof`, ex. `-5 000 FCFA`). Ce solde négatif est automatiquement compensé lors des courses payées par `WALLET` ou par une recharge Mobile Money du chauffeur.

---

## 2. Extensions & Types Énumérés (SQL)

```sql
-- Extensions requises
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- Recherche floue sur les noms de repères/carrefours

-- Rôles utilisateurs
CREATE TYPE user_role AS ENUM (
  'CLIENT',
  'DRIVER',
  'ADMIN_SUPER',
  'ADMIN_KYC',
  'ADMIN_OPS',
  'ADMIN_FINANCE',
  'ADMIN_SUPPORT'
);

-- Catégories de véhicules (Afrique de l'Ouest)
CREATE TYPE vehicle_type AS ENUM ('ZEM', 'TAXI_STANDARD', 'TAXI_COMFORT');

-- Statuts KYC Chauffeur
CREATE TYPE kyc_status AS ENUM (
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED_PARTIAL',
  'SUSPENDED'
);

-- Types de pièces justificatives
CREATE TYPE doc_type AS ENUM (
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

CREATE TYPE doc_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- Cycle de vie d'une course
CREATE TYPE ride_status AS ENUM (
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

-- Paiements & Transactions (FCFA / XOF en entiers)
CREATE TYPE payment_method AS ENUM ('CASH', 'WALLET');
CREATE TYPE payment_status AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

CREATE TYPE tx_type AS ENUM (
  'TOPUP_MOBILE_MONEY',
  'RIDE_PAYMENT_WALLET',
  'RIDE_EARNING_NET',
  'COMMISSION_DEDUCTION',
  'WITHDRAWAL_MOBILE_MONEY',
  'REFUND',
  'PROMO_BONUS',
  'ADMIN_ADJUSTMENT'
);

CREATE TYPE tx_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE TYPE mobile_money_provider AS ENUM (
  'MTN_MOMO',
  'MOOV_MONEY',
  'WAVE',
  'ORANGE_MONEY',
  'CELTIIS_CASH'
);

CREATE TYPE landmark_category AS ENUM (
  'CARREFOUR',
  'MARCHE',
  'PHARMACIE',
  'STATION',
  'HOPITAL',
  'ECOLE',
  'ADMINISTRATION',
  'AUTRE'
);

CREATE TYPE sos_status AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'FALSE_ALARM');
```

---

## 3. Schéma de Base de Données (PostgreSQL + PostGIS)

### 3.1 Villes, Zones & Repères Locaux

```sql
CREATE TABLE cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  country_code TEXT NOT NULL, -- ex: 'BJ', 'CI', 'SN', 'TG'
  dial_code TEXT NOT NULL,    -- ex: '+229', '+225'
  currency TEXT NOT NULL DEFAULT 'XOF',
  center_point GEOGRAPHY(Point, 4326) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Zones géographiques (desservies, majorées, forfaits aéroport)
CREATE TABLE zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('SERVICE_AREA', 'SURGE', 'RESTRICTED', 'FIXED_FARE')),
  boundary GEOGRAPHY(Polygon, 4326) NOT NULL,
  surge_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_zones_boundary ON zones USING GIST (boundary);

-- Repères locaux (Carrefours, marchés, pharmacies pour pallier l'absence de noms de rue)
CREATE TABLE landmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  aliases TEXT[] DEFAULT '{}',
  category landmark_category NOT NULL DEFAULT 'AUTRE',
  location GEOGRAPHY(Point, 4326) NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_landmarks_location ON landmarks USING GIST (location);
CREATE INDEX idx_landmarks_name_trgm ON landmarks USING GIN (name gin_trgm_ops);

-- Grilles tarifaires par ville et catégorie de véhicule
CREATE TABLE pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  vehicle_type vehicle_type NOT NULL,
  base_fare_xof INTEGER NOT NULL,
  per_km_xof INTEGER NOT NULL,
  per_minute_xof INTEGER NOT NULL,
  min_fare_xof INTEGER NOT NULL,
  cancellation_fee_xof INTEGER NOT NULL DEFAULT 0,
  waiting_free_minutes INTEGER NOT NULL DEFAULT 3,
  waiting_per_min_xof INTEGER NOT NULL DEFAULT 50,
  commission_rate_pct NUMERIC(5,2) NOT NULL, -- ex: 15.00 pour 15%
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (city_id, vehicle_type)
);
```

### 3.2 Utilisateurs, Chauffeurs, Véhicules & KYC

```sql
-- Profil unifié lié à auth.users
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_path TEXT,
  role user_role NOT NULL DEFAULT 'CLIENT',
  city_id UUID REFERENCES cities(id),
  language TEXT NOT NULL DEFAULT 'fr',
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  fcm_token TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lieux favoris des clients (Maison, Travail, etc.)
CREATE TABLE saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL, -- 'Maison', 'Bureau', etc.
  address_text TEXT NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Données opérationnelles des chauffeurs (Fast Champions)
CREATE TABLE drivers (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  kyc_status kyc_status NOT NULL DEFAULT 'DRAFT',
  kyc_rejection_reason TEXT,
  active_vehicle_type vehicle_type,
  is_online BOOLEAN NOT NULL DEFAULT false,
  is_available BOOLEAN NOT NULL DEFAULT false,
  current_location GEOGRAPHY(Point, 4326),
  current_bearing REAL DEFAULT 0,
  last_location_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES profiles(id)
);
CREATE INDEX idx_drivers_location ON drivers USING GIST (current_location) WHERE is_online = true;

-- Véhicules enregistrés
CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  vehicle_type vehicle_type NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  color TEXT NOT NULL,
  plate_number TEXT NOT NULL,
  zem_vest_number TEXT, -- N° de dossard/chasuble mairie pour les Zem
  year INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pièces KYC
CREATE TABLE kyc_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  doc_type doc_type NOT NULL,
  storage_path TEXT NOT NULL,
  status doc_status NOT NULL DEFAULT 'PENDING',
  rejection_reason TEXT,
  expires_at DATE,
  reviewed_by UUID REFERENCES profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.3 Courses, Traces GPS & Notations

```sql
CREATE TABLE promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('FIXED', 'PERCENT')),
  discount_value INTEGER NOT NULL,
  max_discount_xof INTEGER,
  max_uses INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES profiles(id),
  driver_id UUID REFERENCES drivers(user_id),
  vehicle_id UUID REFERENCES vehicles(id),
  city_id UUID NOT NULL REFERENCES cities(id),
  vehicle_type vehicle_type NOT NULL,
  status ride_status NOT NULL DEFAULT 'SEARCHING',

  -- Départ & Arrivée
  pickup_address TEXT NOT NULL,
  pickup_note TEXT, -- ex: "Devant la pharmacie, portail bleu"
  pickup_location GEOGRAPHY(Point, 4326) NOT NULL,
  dropoff_address TEXT NOT NULL,
  dropoff_location GEOGRAPHY(Point, 4326) NOT NULL,

  -- Estimations & Facturation (en FCFA entiers)
  estimated_distance_m INTEGER NOT NULL,
  estimated_duration_s INTEGER NOT NULL,
  estimated_fare_xof INTEGER NOT NULL,
  actual_distance_m INTEGER,
  waiting_fee_xof INTEGER NOT NULL DEFAULT 0,
  discount_xof INTEGER NOT NULL DEFAULT 0,
  final_fare_xof INTEGER,
  commission_xof INTEGER,
  driver_net_xof INTEGER,
  tip_xof INTEGER NOT NULL DEFAULT 0,

  -- Paiement (CASH autorisé même si wallet à 0 FCFA)
  payment_method payment_method NOT NULL DEFAULT 'CASH',
  payment_status payment_status NOT NULL DEFAULT 'PENDING',
  promo_code_id UUID REFERENCES promo_codes(id),

  -- Partage public Web (/track/[token])
  share_token UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),

  -- Annulation & Horodatages
  cancellation_reason TEXT,
  cancelled_by UUID REFERENCES profiles(id),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
CREATE INDEX idx_rides_client ON rides(client_id, requested_at DESC);
CREATE INDEX idx_rides_driver ON rides(driver_id, requested_at DESC);
CREATE INDEX idx_rides_status ON rides(status) WHERE status IN ('SEARCHING', 'ACCEPTED', 'IN_PROGRESS');

-- Historique du tracé GPS réel pendant une course
CREATE TABLE ride_locations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  speed_mps REAL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ride_locations_ride ON ride_locations(ride_id, recorded_at);

-- Notations mutuelles
CREATE TABLE ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  rater_id UUID NOT NULL REFERENCES profiles(id),
  rated_id UUID NOT NULL REFERENCES profiles(id),
  score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  tags TEXT[] DEFAULT '{}',
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ride_id, rater_id)
);
```

### 3.4 Portefeuilles, Transactions Mobile Money & Retraits

```sql
-- Portefeuille unique par utilisateur (Client et Chauffeur)
CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  balance_xof BIGINT NOT NULL DEFAULT 0,
  -- 0 pour les clients ; négatif autorisé pour chauffeurs (ex: -5000) pour commissions sur courses CASH
  credit_limit_xof BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_balance_limit CHECK (balance_xof >= credit_limit_xof)
);

-- Grand livre immuable des transactions (Ledger)
CREATE TABLE wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES wallets(id),
  ride_id UUID REFERENCES rides(id),
  type tx_type NOT NULL,
  amount_xof BIGINT NOT NULL, -- positif = crédit, négatif = débit
  balance_before_xof BIGINT NOT NULL,
  balance_after_xof BIGINT NOT NULL,
  status tx_status NOT NULL DEFAULT 'COMPLETED',
  provider mobile_money_provider,
  external_ref TEXT UNIQUE, -- Idempotence webhooks agrégateurs
  phone_number TEXT,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_wallet_tx_wallet ON wallet_transactions(wallet_id, created_at DESC);

-- Demandes de retrait des gains chauffeurs
CREATE TABLE withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(user_id),
  wallet_id UUID NOT NULL REFERENCES wallets(id),
  amount_xof BIGINT NOT NULL CHECK (amount_xof > 0),
  fee_xof BIGINT NOT NULL DEFAULT 0,
  net_amount_xof BIGINT NOT NULL,
  provider mobile_money_provider NOT NULL,
  destination_phone TEXT NOT NULL,
  status tx_status NOT NULL DEFAULT 'PENDING',
  external_ref TEXT,
  failure_reason TEXT,
  processed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);
```

### 3.5 SOS, Support, Audit & Site Web

```sql
CREATE TABLE sos_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id),
  triggered_by UUID NOT NULL REFERENCES profiles(id),
  location GEOGRAPHY(Point, 4326) NOT NULL,
  status sos_status NOT NULL DEFAULT 'OPEN',
  notes TEXT,
  handled_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id),
  ride_id UUID REFERENCES rides(id),
  category TEXT NOT NULL, -- 'LOST_ITEM', 'PAYMENT', 'DRIVER_BEHAVIOR', 'OTHER'
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  assigned_to UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Journal d'audit immuable (conformité protection des données)
CREATE TABLE audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Formulaires B2B / Partenaires du site web
CREATE TABLE partner_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT,
  contact_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  lead_type TEXT NOT NULL CHECK (lead_type IN ('FLEET', 'ZEM_UNION', 'CORPORATE', 'FINTECH', 'CONTACT')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 4. Supabase Storage (Buckets & Politiques)

| Bucket | Visibilité | Limite taille & MIME | Structure des chemins | Règles d'accès |
| :--- | :--- | :--- | :--- | :--- |
| **`avatars`** | Public (lecture) | 2 Mo (`webp`, `jpeg`, `png`) | `{user_id}/avatar.webp` | Lecture publique ; Écriture/Suppression restreinte au propriétaire (`auth.uid() = foldername[1]`). |
| **`kyc-documents`** | **Privé** | 5 Mo (`webp`, `jpeg`, `png`, `pdf`) | `{driver_id}/{doc_type}_{timestamp}.webp` | **Aucun accès public**. Upload par le chauffeur uniquement. Lecture via **Signed URLs (TTL 5 min)** pour le chauffeur et les rôles `ADMIN_KYC` / `ADMIN_SUPER`. |
| **`vehicle-photos`** | **Privé** | 5 Mo (`webp`, `jpeg`, `png`) | `{driver_id}/{vehicle_id}/{side}.webp` | Upload par le chauffeur ; Lecture par le chauffeur, `ADMIN_KYC`, et via Signed URL pour le client uniquement pendant une course active. |
| **`system-assets`** | Public (lecture) | 5 Mo (`svg`, `webp`, `png`) | `landmarks/...`, `promos/...` | Lecture publique ; Écriture réservée aux Admins. |

---

## 5. Sécurité Row Level Security (RLS)

Toutes les tables ont `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.

### Fonctions d'aide RLS
```sql
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS', 'ADMIN_FINANCE', 'ADMIN_SUPPORT')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;
```

### Matrice des politiques clés

| Table | Clients (`Fast Taxi`) | Chauffeurs (`Fast Champions`) | Admins (`SvelteKit`) |
| :--- | :--- | :--- | :--- |
| **`profiles`** | `SELECT/UPDATE` son propre profil ; `SELECT` restreint du chauffeur assigné à sa course. | `SELECT/UPDATE` son propre profil ; `SELECT` restreint du client assigné à sa course. | `SELECT/UPDATE` selon rôle. |
| **`kyc_documents`** | Aucun accès. | `SELECT/INSERT` ses propres documents (si statut `DRAFT`/`REJECTED`). | `SELECT/UPDATE` pour `ADMIN_KYC` & `ADMIN_SUPER`. |
| **`rides`** | `SELECT` ses propres courses ; `INSERT` via Edge Function ou RPC validée ; `UPDATE` annulation uniquement si `SEARCHING`/`ACCEPTED`. | `SELECT` courses assignées (ou `SEARCHING` dans son rayon) ; `UPDATE` transitions d'état via RPC. | Accès complet lecture ; annulation manuelle `ADMIN_OPS`. |
| **`wallets` & `wallet_transactions`** | **`SELECT` uniquement** sur son propre portefeuille. Zéro `INSERT/UPDATE/DELETE` direct depuis le client ! | **`SELECT` uniquement** sur son propre portefeuille. | `SELECT` (`ADMIN_FINANCE`) ; ajustements via RPC auditée uniquement. |
| **`landmarks` / `cities` / `pricing_rules`** | `SELECT` public (utilisateurs authentifiés). | `SELECT` public. | `ALL` pour `ADMIN_OPS` / `ADMIN_SUPER`. |
| **`partner_leads`** | `INSERT` anonyme autorisé (formulaire site web). | `INSERT` autorisé. | `SELECT/UPDATE` pour Admins. |

---

## 6. Fonctions SQL (RPC / Triggers) & Edge Functions

### 6.1 Triggers & RPC PostgreSQL Critiques

1. **Auto-initialisation à l'inscription (`on_auth_user_created`)** :
   - Crée la ligne dans `profiles` (avec le numéro de téléphone).
   - Crée automatiquement un portefeuille dans `wallets` avec `balance_xof = 0`.
2. **Recherche spatiale des chauffeurs (`find_nearby_drivers`)** :
   ```sql
   CREATE OR REPLACE FUNCTION find_nearby_drivers(
     p_lat DOUBLE PRECISION,
     p_lng DOUBLE PRECISION,
     p_vehicle_type vehicle_type,
     p_radius_m INTEGER DEFAULT 3000,
     p_limit INTEGER DEFAULT 10
   )
   RETURNS TABLE (driver_id UUID, distance_m DOUBLE PRECISION, fcm_token TEXT) AS $$
   BEGIN
     RETURN QUERY
     SELECT
       d.user_id,
       ST_Distance(d.current_location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) AS distance_m,
       p.fcm_token
     FROM drivers d
     JOIN profiles p ON p.id = d.user_id
     JOIN wallets w ON w.user_id = d.user_id
     WHERE d.is_online = true
       AND d.is_available = true
       AND d.kyc_status = 'APPROVED'
       AND d.active_vehicle_type = p_vehicle_type
       -- Le chauffeur peut encore absorber une commission sur course CASH
       AND w.balance_xof > w.credit_limit_xof
       AND d.last_location_at > (now() - INTERVAL '2 minutes')
       AND ST_DWithin(
         d.current_location,
         ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
         p_radius_m
       )
     ORDER BY distance_m ASC
     LIMIT p_limit;
   END;
   $$ LANGUAGE plpgsql SECURITY DEFINER;
   ```
3. **Recherche hybride des repères locaux (`search_landmarks`)** :
   - Combine `similarity(name, query)` (`pg_trgm`) + correspondance dans `aliases` + proximité `ST_Distance` pour trouver « Carrefour Étoile Rouge » ou « Marché Dantokpa » même avec des fautes de frappe.
4. **Règlement atomique de fin de course (`complete_and_settle_ride`)** :
   - Exécutée dans une transaction `SERIALIZABLE` / `FOR UPDATE` sur les deux portefeuilles :
     - Calcule `final_fare_xof`, `commission_xof`, `driver_net_xof`.
     - **Si `payment_method = 'WALLET'` et `client_wallet.balance_xof >= final_fare_xof`** :
       - Débite `client_wallet` (`-final_fare_xof`, type `RIDE_PAYMENT_WALLET`).
       - Crédite `driver_wallet` (`+driver_net_xof`, type `RIDE_EARNING_NET`).
     - **Si `payment_method = 'CASH'` (ou si le client bascule en espèces car solde insuffisant)** :
       - Aucun débit sur `client_wallet`.
       - Débite `driver_wallet` de la commission uniquement (`-commission_xof`, type `COMMISSION_DEDUCTION`).
     - Passe `rides.status = 'COMPLETED'`, `payment_status = 'PAID'`, et libère `drivers.is_available = true`.
5. **Suivi public sécurisé (`get_public_ride_tracking(p_share_token UUID)`)** :
   - Fonction `SECURITY DEFINER` appelée par la page SvelteKit `/track/[token]` qui ne renvoie **que** le statut de la course, le prénom du chauffeur, la plaque, le modèle et les coordonnées GPS temps réel tant que la course n'est pas terminée.

### 6.2 Supabase Edge Functions (Deno / TypeScript)

| Edge Function | Déclencheur / Appelant | Responsabilité |
| :--- | :--- | :--- |
| **`estimate-and-create-ride`** | App Client (`Fast Taxi`) | Calcule distance/durée (OSRM/Mapbox), vérifie zone PostGIS, applique `pricing_rules` + code promo, insère la course en `SEARCHING` **sans bloquer si `wallet = 0`** (autorise `CASH` ou `WALLET`). Déclenche le dispatch. |
| **`dispatch-ride`** | Interne / Webhook DB | Appelle `find_nearby_drivers`, notifie le meilleur chauffeur via Push FCM haute priorité + Realtime. Gère un timeout de 20s puis passe au chauffeur suivant si refus/expiration. |
| **`mobile-money-topup`** | Client / Chauffeur | Appelle l'API de l'agrégateur (FedaPay, Kkiapay, CinetPay, Wave...) pour déclencher le Push USSD de paiement en FCFA. Crée une ligne `wallet_transactions` en statut `PENDING`. |
| **`mobile-money-webhook`** | Agrégateur Mobile Money | Vérifie la signature cryptographique (HMAC) du webhook, garantit l'idempotence via `external_ref`, crédite le `wallets.balance_xof` et passe la transaction à `COMPLETED`. |
| **`process-driver-withdrawal`** | App Chauffeur / Admin | Vérifie que `driver_wallet.balance_xof >= amount_xof` (solde strictement positif), débite le portefeuille en `PROCESSING`, appelle l'API de transfert (Payout) vers le Mobile Money du chauffeur. |
| **`trigger-sos`** | Client ou Chauffeur | Crée l'alerte dans `sos_alerts`, pousse une notification temps réel critique sur le dashboard `Admin Live Ops` et envoie un SMS/WhatsApp d'urgence à l'équipe d'astreinte. |

---

## 7. Architecture Temps Réel (Supabase Realtime)

Pour optimiser la consommation de data mobile (2G/3G) et éviter de saturer PostgreSQL en écritures disque, le temps réel sépare les flux éphémères (**Broadcast**) des changements d'état fiables (**Postgres Changes**) :

| Canal Realtime | Mécanisme | Émetteur -> Récepteur | Fréquence & Contenu |
| :--- | :--- | :--- | :--- |
| **`city:{city_id}:drivers`** | **Broadcast** | Chauffeurs libres -> Clients sur carte d'accueil & Admin Live Ops | Toutes les 8-10s : `{ driver_id, lat, lng, bearing, vehicle_type }`. *(Upsert DB `drivers.current_location` throttlé toutes les 20-30s pour `ST_DWithin`)*. |
| **`driver:{driver_id}:dispatch`** | **Broadcast + Postgres Changes** | Edge Function -> App `Fast Champions` | Offre de course entrante (compte à rebours, repère départ, gain estimé FCFA). |
| **`ride:{ride_id}`** | **Broadcast** | Chauffeur en course -> App `Fast Taxi` & Web `/track/[token]` | Toutes les 2-3s : `{ lat, lng, bearing, speed }` + messages rapides pré-traduits. |
| **`ride:{ride_id}:state`** | **Postgres Changes** | Table `rides` (`id=eq.{ride_id}`) -> Client & Chauffeur | Instantané à chaque transition fiable (`ACCEPTED`, `DRIVER_ARRIVED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`). |
| **`wallet:{user_id}`** | **Postgres Changes** | Table `wallets` (`user_id=eq.{user_id}`) -> Client / Chauffeur | Mise à jour immédiate du solde FCFA dès réception du webhook Mobile Money ou fin de course. |
| **`admin:ops`** | **Postgres Changes** | Tables `sos_alerts`, `kyc_documents`, `withdrawal_requests` -> Admin SvelteKit | Alertes SOS sonores instantanées et rafraîchissement des files d'attente. |

---

## 8. Intégration avec les Applications de l'Écosystème

### 8.1 Apps Mobiles : Android Natif (Jetpack Compose) + KMP (`supabase-kt`)

- **Module partagé KMP (`:shared`)** :
  - Initialise une instance singleton `SupabaseClient` (`Auth`, `Postgrest`, `Realtime`, `Storage`, `Functions`).
  - Contient les DTO `@Serializable` mappés sur les tables Supabase et la logique de retry/offline.
  - **Résilience 2G/3G** : Les points GPS enregistrés pendant une course (`ride_locations`) sont d'abord stockés dans une table locale **SQLDelight** et synchronisés par lots vers Supabase dès que la connexion est stable.
- **Spécifique Android Natif (`:androidApp`)** :
  - **Fast Champions** : Un `ForegroundService` Android maintient la lecture du `FusedLocationProviderClient` même écran éteint, envoie le point sur le canal Realtime Broadcast et met à jour la DB toutes les 20s.
  - **Auth OTP** : Intégration de l'API Android *SMS Retriever* avec Supabase Auth (`signInWith(OTP)`) pour pré-remplir le code SMS sans demander de permission intrusive.
  - **Upload KYC** : Compression des images côté Android (`Bitmap` -> `WebP` qualité 75 %, max 1200px) avant envoi vers le bucket `kyc-documents` pour économiser la data du chauffeur.

### 8.2 Site Web Vitrine (SvelteKit sur Vercel)

- **SSR léger (`+page.server.ts`)** :
  - La route `/track/[token]` appelle la RPC `get_public_ride_tracking` côté serveur pour afficher l'état initial de la course, puis s'abonne côté client au canal Realtime `ride:{ride_id}` pour animer le marqueur sur la carte.
  - Les formulaires de contact et partenariat (`/partenaires`, `/contact`) utilisent les *Form Actions* SvelteKit pour insérer dans `partner_leads` avec protection anti-spam.

### 8.3 Application d'Administration (SvelteKit sur Vercel)

- **Authentification SSR sécurisée (`@supabase/ssr`)** :
  - Stockage de la session dans des cookies `HttpOnly`. Un hook SvelteKit (`hooks.server.ts`) vérifie le rôle (`ADMIN_*`) avant de rendre toute route protégée.
- **Revue KYC sécurisée** :
  - Le serveur SvelteKit génère des **Signed URLs** (`storage.from('kyc-documents').createSignedUrl(path, 300)`) à la volée pour afficher les pièces d'identité sans jamais rendre le bucket public.
- **Opérations financières** :
  - Les validations de retraits ou ajustements manuels de portefeuille appellent des **Edge Functions** authentifiées avec le JWT de l'administrateur (vérification `ADMIN_FINANCE` + écriture obligatoire dans `audit_logs`).