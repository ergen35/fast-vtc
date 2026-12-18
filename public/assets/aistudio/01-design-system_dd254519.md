# Fast — Design System Unifié (Mobile & Web)

Ce document définit le Design System unifié **Fast UI** partagé entre :
- **Applications Mobiles** : Android Natif (**Jetpack Compose** / Material 3) + logique partagée **KMP**
- **Applications Web** : **SvelteKit** + **Tailwind CSS** (Site vitrine & Admin)

---

## 1. Principes Directeurs (Contexte Afrique de l'Ouest)

1. **Lisibilité en plein soleil (Outdoor Visibility)** : Contraste élevé (WCAG AA minimum, AAA pour les CTA critiques et tarifs), indispensable pour les conducteurs de Zem (taximoto) en extérieur.
2. **Clarté visuelle & Iconographie explicite** : Distinction immédiate par icônes et couleurs entre **Zem (Moto)** et **Taxi (Voiture)** pour réduire la charge cognitive et faciliter l'usage quel que soit le niveau d'alphabétisation.
3. **Ergonomie tactile « Pouce & Mouvement »** : Zones tactiles minimales de `48dp` (`56dp` sur l'app chauffeur). Usage de gestes de glissement (*Slide-to-Act*) pour éviter les erreurs de manipulation en conduite.
4. **Sobriété énergétique & Data** : Pas de vidéos lourdes, privilégier le vectoriel (SVG / Compose Vector), mode sombre natif sur l'app chauffeur pour économiser la batterie et le confort visuel nocturne.

---

## 2. Tokens de Couleurs

### Palette Principale

| Token | Hex | Usage principal |
| :--- | :--- | :--- |
| `fast-amber-500` | `#FFB300` | Couleur signature, CTA principaux, icônes actives Zem/Taxi |
| `fast-amber-700` | `#FF8F00` | États pressés (*pressed*) et bordures d’accent |
| `fast-amber-100` | `#FEF3C7` | Fonds légers de mise en avant / badges informatifs |
| `fast-ink-900` | `#111827` | Textes principaux (Mode Clair), fond principal Mode Sombre Chauffeur |
| `fast-ink-700` | `#374151` | Textes secondaires, labels |
| `fast-ink-400` | `#9CA3AF` | Placeholders, icônes inactives |
| `fast-surface-light` | `#F9FAFB` | Arrière-plan général (App Client, Site Web, Admin) |
| `fast-card-light` | `#FFFFFF` | Cartes, Bottom Sheets, Modales |
| `fast-surface-dark` | `#18181B` | Cartes en Mode Sombre (Fast Champions nuit) |
| `fast-emerald-600` | `#059669` | Statut « En ligne », course terminée, paiement validé |
| `fast-red-600` | `#DC2626` | Bouton SOS, annulation, rejet KYC, solde insuffisant |
| `fast-orange-500` | `#F97316` | Attente client, réseau instable, KYC en cours de revue |
| `fast-blue-600` | `#2563EB` | Tracé d’itinéraire GPS, liens cliquables |

### Exemple de fichier de tokens partagé (`tokens.json`)

```json
{
  "color": {
    "primary": "#FFB300",
    "primaryDark": "#FF8F00",
    "secondary": "#111827",
    "backgroundLight": "#F9FAFB",
    "surfaceLight": "#FFFFFF",
    "backgroundDark": "#111827",
    "surfaceDark": "#18181B",
    "success": "#059669",
    "danger": "#DC2626",
    "warning": "#F97316",
    "info": "#2563EB"
  },
  "radius": {
    "sm": "8px",
    "md": "12px",
    "lg": "16px",
    "sheet": "24px",
    "full": "9999px"
  },
  "spacing": {
    "xs": "4px",
    "sm": "8px",
    "md": "16px",
    "lg": "24px",
    "xl": "32px"
  }
}
```

---

## 3. Typographie & Formatage Local

- **Famille principale** : `Plus Jakarta Sans` (Web & Mobile) avec `Roboto` / `sans-serif` en fallback système pour éviter le blocage au chargement sur connexion lente.
- **Règle financière (`tabular-nums`)** : Obligatoire sur tous les prix (`1 500 FCFA`), compteurs d'attente et distances afin d'éviter le décalage visuel lors des mises à jour temps réel.

| Style | Taille / Line-height | Poids | Usage |
| :--- | :--- | :--- | :--- |
| `Display` | `28sp / 34sp` (`1.75rem`) | Bold (700) | Solde Wallet, prix estimé de course, alerte gain chauffeur |
| `H1` | `22sp / 28sp` (`1.375rem`) | SemiBold (600) | Titres d’écrans, titres de sections web |
| `H2` | `18sp / 24sp` (`1.125rem`) | SemiBold (600) | Titres de Bottom Sheets et cartes |
| `Body` | `16sp / 24sp` (`1rem`) | Regular (400) | Libellés de repères, instructions, paragraphes |
| `Caption` | `12sp / 16sp` (`0.75rem`) | Medium (500) | Plaques d'immatriculation, badges, mentions légales |

---

## 4. Grille, Espacements & Ergonomie

- **Grille** : Base multiple de `4dp / 4px` (`4, 8, 12, 16, 24, 32, 48`).
- **Marges latérales mobiles** : `16dp` standard.
- **Hauteur des boutons primaires** : `52dp` (Client) / `56dp` (Chauffeur).
- **Layout Web Admin** : Sidebar fixe `260px` (repliable sur tablette), grille de contenu fluide `12 colonnes`.

---

## 5. Catalogue des Composants Unifiés

| Composant | Comportement & Spécificités | Jetpack Compose (Android) | SvelteKit (Web) |
| :--- | :--- | :--- | :--- |
| **`FastButton`** | Variantes : `Primary`, `Secondary`, `Danger`, `Ghost`. État `loading` intégré empêchant les doubles soumissions sur réseau lent. | `FastButton(variant, isLoading)` | `<Button variant="..." loading={...} />` |
| **`FastSlideAction`** | Barre à glisser de gauche à droite pour actions critiques (Accepter / Démarrer / Terminer course). | `FastSlideToAct()` (Custom `Draggable`) | *Non utilisé sur Web* |
| **`FastPhoneInput`** | Sélecteur d'indicatif pays Afrique de l'Ouest (`+229`, `+225`, `+221`, `+228`, `+226`, `+223`, `+227`) + validation format local. | `FastPhoneField()` | `<PhoneInput />` |
| **`FastVehicleCard`** | Affiche icône vectorielle Zem ou Taxi, ETA d'approche, capacité passager et prix estimé en FCFA. | `VehicleOptionCard()` | `<VehicleCard />` (Site vitrine) |
| **`FastStatusPill`** | Pilule colorée normalisée : `En attente`, `En approche`, `En cours`, `KYC Validé`, `Rejeté`, `Hors ligne`. | `StatusBadge(status)` | `<StatusBadge {status} />` |
| **`FastNetworkBanner`** | Bandeau persistant en haut de l’écran lors de la perte de connexion Supabase Realtime (« Connexion instable — reconnexion... »). | `NetworkStatusBanner()` | `<ConnectionBanner />` |
| **`FastMapMarker`** | Marqueurs vectoriels orientés selon le cap GPS (`bearing`) : Zem jaune, Taxi noir/jaune, Pin client haute visibilité. | `BitmapDescriptor` Compose | Marqueur SVG Leaflet / Mapbox |
| **`FastMoneyDisplay`** | Formatage automatique avec séparateur de milliers et devise locale (`1 500 FCFA` / `XOF`). | `MoneyText(amount)` | `<Money amount={...} />` |
