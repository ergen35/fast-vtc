# Fast Admin — Application Web d'Administration

**Stack** : **SvelteKit** (déployé sur **Vercel**) + **Supabase** (Auth, PostgreSQL/PostGIS, Storage, Realtime, Edge Functions)  
**Sécurité** : Authentification multi-rôles (**RBAC**) combinée aux politiques **Row Level Security (RLS)** de PostgreSQL.

---

## 1. Architecture des Rôles & Permissions (RBAC)

| Rôle | Périmètre d'accès |
| :--- | :--- |
| **Super Admin** | Accès total : configuration tarifaire, gestion des comptes admins, journaux d'audit, finance et opérations. |
| **Agent KYC** | File d'attente des inscriptions chauffeurs, consultation des pièces d'identité, validation/rejet KYC, gestion des expirations. |
| **Opérateur Live Ops / Support** | Carte temps réel, suivi des courses, gestion des alertes **SOS**, tickets litiges, annulation manuelle de courses bloquées. |
| **Comptable / Finance** | Validation et suivi des retraits Mobile Money chauffeurs, réconciliation des recharges clients, exports comptables. |
| **Responsable Zone / Marketing** | Gestion des zones PostGIS, base des repères locaux (POI), codes promo, campagnes de notifications push. |

---

## 2. Modules & Fonctionnalités Détaillées

### Module 1 : Tableau de Bord & Supervision Temps Réel (Live Ops)
- **KPIs en temps réel** :
  - Nombre de courses en cours, en recherche, terminées et annulées sur la journée.
  - Chauffeurs en ligne (répartition **Zem** vs **Taxi**).
  - Volume d'affaires brut du jour (**GMV en FCFA**) et revenus nets (commissions).
  - Taux d'acceptation moyen et temps d'attente moyen des clients.
- **Carte Opérationnelle Live (Supabase Realtime)** :
  - Visualisation sur carte de tous les chauffeurs actifs (code couleur : libre / en approche / en course).
  - Visualisation des demandes en attente sans chauffeur trouvé (permet d'identifier les zones sous-desservies).
  - **Panneau d'alerte SOS prioritaire** : Alerte sonore et visuelle immédiate lorsqu'un client ou chauffeur déclenche le bouton SOS, avec fiche complète et coordonnées GPS exactes.

### Module 2 : Gestion & Validation KYC des Chauffeurs
- **File d'attente KYC** : Filtrable par ville, type de véhicule (Zem/Taxi) et ancienneté de soumission.
- **Visionneuse de dossier KYC** :
  - Affichage côte-à-côte des données saisies (N° pièce d'identité, plaque, chasuble Zem) et des photos haute résolution stockées sur Supabase Storage (zoom, rotation).
  - **Workflow de décision** :
    - *Approuver* : Active le compte dans *Fast Champions* et envoie une notification push de bienvenue.
    - *Rejeter partiellement* : Coche les pièces non conformes avec choix d'un motif standard ou personnalisé -> le chauffeur ne re-téléverse que les pièces refusées.
- **Annuaire & Cycle de vie des Chauffeurs** :
  - Fiche détaillée : statistiques, notes reçues, solde gains, historique courses.
  - Alertes automatiques d'expiration (Assurance, Permis, Visite technique) avec blocage automatique ou manuel à échéance.
  - Actions : Suspension temporaire (avec motif), réactivation, bannissement définitif.

### Module 3 : Gestion des Clients
- **Annuaire Clients** : Recherche rapide par numéro de téléphone ou nom.
- **Fiche Client** : Historique des courses, note moyenne attribuée par les chauffeurs, solde du portefeuille en FCFA, historique des recharges Mobile Money.
- **Actions Support** :
  - Crédit ou ajustement manuel du portefeuille (ex: remboursement suite à un incident avéré), obligatoirement accompagné d'un motif enregistré dans les logs d'audit.
  - Blocage/suspension de compte en cas d'abus, d'annulations répétées ou de fraude.

### Module 4 : Gestion des Commandes & Courses
- **Liste exhaustive & Filtres avancés** : Par statut, période, ville, type de véhicule (Zem/Taxi), client ou chauffeur.
- **Inspecteur de Course** :
  - Comparaison visuelle sur carte entre l'itinéraire théorique et le tracé GPS réel enregistré.
  - Timeline complète : Heure de demande, heure d'attribution, heure d'arrivée chauffeur, heure de démarrage, heure de fin.
  - Ventilation financière : Tarif client, réduction promo appliquée, commission Fast, gain net chauffeur.
- **Intervention Manuelle** : Possibilité pour un opérateur de clôturer ou d'annuler proprement une course bloquée (ex: panne de batterie ou perte de réseau définitive du chauffeur en plein trajet).

### Module 5 : Finance, Portefeuilles & Tarification
- **Gestion des Retraits Chauffeurs** :
  - File des demandes de retrait vers Mobile Money.
  - Validation unitaire ou par lot, déclenchement via Edge Function vers l'agrégateur de paiement, suivi des statuts (`PENDING`, `PROCESSING`, `PAID`, `FAILED`) et gestion des échecs.
- **Réconciliation Mobile Money** :
  - Journal des transactions entrantes (recharges clients) avec référence opérateur/agrégateur pour résoudre rapidement les cas de paiement débité non crédité.
- **Moteur de Tarification & Commissions** :
  - Paramétrage par **Ville** et par **Catégorie** (`Fast Zem`, `Fast Taxi`, `Fast Confort`) :
    - Prix de prise en charge (base fare) en FCFA.
    - Prix au kilomètre et prix à la minute.
    - Tarif minimum d'une course.
    - Taux de commission Fast (%).
  - Configuration des **majorations dynamiques** (heures de pointe, nuit, intempéries/saison des pluies).
- **Exports Comptables** : Génération de rapports CSV / PDF mensuels des revenus, commissions et décaissements.

### Module 6 : Qualité, Notations & Support (Litiges)
- **Monitoring des Notations** :
  - Vue filtrée des évaluations `< 3 étoiles` et des commentaires signalés.
  - Liste de surveillance automatique des chauffeurs ou clients passant sous le seuil qualité défini (ex: `< 3.8 / 5`).
- **Centre de Litiges & Objets Oubliés** :
  - Gestion des tickets ouverts depuis les apps mobiles, liés directement à l'ID de la course concernée, avec historique des actions de résolution.

### Module 7 : Cartographie Locale (PostGIS), Repères & Marketing
- **Gestion des Zones d'Opération (Polygones PostGIS)** :
  - Outil de dessin sur carte pour définir les limites des villes desservies, les zones à tarification spéciale ou les forfaits fixes (ex: Aéroport <-> Centre-ville).
- **Base de Repères Locaux (POI)** :
  - Interface CRUD permettant aux équipes terrain d'ajouter/valider des carrefours, marchés, gares routières et points de repère populaires absents des cartes standard, afin d'améliorer l'autocomplétion dans *Fast Taxi*.
- **Codes Promotionnels** : Création de coupons (montant fixe en FCFA ou pourcentage, plafond de réduction, nombre d'utilisations max, date d'expiration, cible nouveaux clients).
- **Notifications Push (FCM)** : Envoi de messages ciblés (ex: tous les Zem d'une zone, tous les clients inactifs).

### Module 8 : Administration Système & Journaux d'Audit
- **Gestion de l'équipe Admin** : Création, modification de rôles et révocation d'accès des administrateurs.
- **Audit Logs (Traçabilité immuable)** : Enregistrement automatique de toute action sensible (qui a consulté les pièces KYC d'un chauffeur, qui a validé un retrait, qui a crédité un portefeuille, qui a modifié une grille tarifaire) avec horodatage et adresse IP — indispensable pour la conformité auprès des autorités de protection des données.