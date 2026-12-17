# Backend Supabase — Fast (Zem & Taxi UEMOA)

Ce dossier contient l'architecture complète du backend Supabase pour la plateforme **Fast** (`project_ref`: `dwurgiesbhbwhtyfbyfa`).

## Contenu

- `config.jsonc` : Configuration Supabase CLI (Auth SMS OTP, Storage, Edge Functions JWT).
- `migrations/` :
  - `20261217000100_extensions_and_enums.sql` : Extensions (`postgis`, `pg_trgm`, `pgcrypto`, `uuid-ossp`) et types énumérés.
  - `20261217000200_core_geo_and_pricing.sql` : `cities`, `zones`, `landmarks`, `pricing_rules`.
  - `20261217000300_users_drivers_vehicles_kyc.sql` : `profiles`, `saved_places`, `drivers`, `vehicles`, `kyc_documents`.
  - `20261217000400_rides_tracking_and_ratings.sql` : `promo_codes`, `rides`, `ride_locations`, `ratings` + machine à états.
  - `20261217000500_wallets_ledger_and_withdrawals.sql` : `wallets` (seuil différencié `-3 000` Zem / `-10 000` Taxi), `wallet_transactions` (grand livre immuable), `withdrawal_requests`.
  - `20261217000600_sos_support_audit_and_leads.sql` : `sos_alerts`, `support_tickets`, `audit_logs`, `partner_leads`.
  - `20261217000700_rls_policies_storage_and_realtime.sql` : RLS granulaire par rôle, buckets Storage (`avatars`, `kyc-documents`, `vehicle-photos`, `system-assets`) et publication Realtime.
  - `20261217000800_rpc_and_auth_triggers.sql` : Triggers d'inscription, `find_nearby_drivers`, `search_landmarks`, `accept_ride`, `update_ride_status`, `complete_and_settle_ride`, `credit_wallet_from_topup`, `admin_adjust_wallet`, `get_public_ride_tracking`.
  - `20261217000850_withdrawal_rpc.sql` : RPC atomique `request_driver_withdrawal`.
- `functions/` : Edge Functions Deno (`estimate-and-create-ride`, `dispatch-ride`, `mobile-money-topup`, `mobile-money-webhook`, `process-driver-withdrawal`, `trigger-sos`).
- `seed.sql` : Données initiales des 5 villes UEMOA (Cotonou, Abidjan, Dakar, Lomé, Ouagadougou), tarifs, repères locaux et codes promo.

## Déploiement via Supabase CLI

```bash
# 1. Authentification CLI (ou via SUPABASE_ACCESS_TOKEN)
npx supabase login

# 2. Liaison au projet Fast
npx supabase link --project-ref dwurgiesbhbwhtyfbyfa

# 3. Application des migrations SQL + seed
npx supabase db push --include-seed

# 4. Configuration des secrets Edge Functions & déploiement
npx supabase secrets set MOBILE_MONEY_MODE=mock MOBILE_MONEY_WEBHOOK_SECRET=votre_secret_hmac
npx supabase functions deploy
```
