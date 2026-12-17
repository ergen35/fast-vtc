export type CityId = 'cotonou' | 'abidjan' | 'dakar' | 'lome' | 'ouaga';

export type VehicleType = 'zem' | 'taxi';

export type PaymentMethod = 'MTN MoMo' | 'Moov Money' | 'Wave' | 'Orange Money' | 'Espèces';

export interface CityConfig {
  id: CityId;
  name: string;
  country: string;
  label: string;
  heroRoute: {
    from: string;
    to: string;
    distanceKm: number;
    zemPrice: number;
    taxiPrice: number;
    zemEtaMin: number;
    taxiEtaMin: number;
  };
  landmarks: string[];
  zemBaseFare: number;
  zemPerKm: number;
  taxiBaseFare: number;
  taxiPerKm: number;
  paymentMethods: PaymentMethod[];
  officeAddress: string;
  supportPhone: string;
  sampleChampions: {
    zem: {
      name: string;
      chasuble: string;
      plate: string;
      rating: string;
      trips: number;
      vehicle: string;
    };
    taxi: {
      name: string;
      badge: string;
      plate: string;
      rating: string;
      trips: number;
      vehicle: string;
    };
  };
}

export const CITIES: Record<CityId, CityConfig> = {
  cotonou: {
    id: 'cotonou',
    name: 'Cotonou',
    country: 'Bénin',
    label: 'Cotonou (Bénin)',
    heroRoute: {
      from: 'Carrefour Étoile Rouge',
      to: 'Ganhi',
      distanceKm: 3.4,
      zemPrice: 450,
      taxiPrice: 1500,
      zemEtaMin: 3,
      taxiEtaMin: 5,
    },
    landmarks: [
      'Carrefour Étoile Rouge',
      'Ganhi',
      'Marché Dantokpa',
      'Cadjèhoun (Aéroport)',
      'Haie Vive',
      'Akpakpa Ciné Concorde',
      'Fidjrossè Plage',
      'Calavi Campus',
    ],
    zemBaseFare: 250,
    zemPerKm: 60,
    taxiBaseFare: 800,
    taxiPerKm: 210,
    paymentMethods: ['MTN MoMo', 'Moov Money', 'Espèces'],
    officeAddress: 'Boulevard Saint-Michel, Immeuble Fast, Cotonou',
    supportPhone: '+229 01 21 30 44 00',
    sampleChampions: {
      zem: {
        name: 'Codjo Hounnou',
        chasuble: 'ZEM-BJ-237',
        plate: 'BJ 4829 RB',
        rating: '4,9',
        trips: 1420,
        vehicle: 'Bajaj Boxer 125 • Casque jaune fourni',
      },
      taxi: {
        name: 'Marcello Adjovi',
        badge: 'TAX-BJ-104',
        plate: 'BJ 5432 RB',
        rating: '4,9',
        trips: 890,
        vehicle: 'Toyota Corolla Jaune & Noir • Climatisé',
      },
    },
  },
  abidjan: {
    id: 'abidjan',
    name: 'Abidjan',
    country: "Côte d'Ivoire",
    label: "Abidjan (Côte d'Ivoire)",
    heroRoute: {
      from: 'Le Plateau',
      to: 'Cocody Angré',
      distanceKm: 7.2,
      zemPrice: 700,
      taxiPrice: 2500,
      zemEtaMin: 3,
      taxiEtaMin: 6,
    },
    landmarks: [
      'Le Plateau',
      'Cocody Angré',
      'Marcory Zone 4',
      'Treichville Gare de Bassam',
      'Yopougon Siporex',
      'Riviera Palmeraie',
      'Aéroport Félix Houphouët-Boigny',
    ],
    zemBaseFare: 300,
    zemPerKm: 60,
    taxiBaseFare: 1000,
    taxiPerKm: 210,
    paymentMethods: ['Orange Money', 'MTN MoMo', 'Wave', 'Moov Money', 'Espèces'],
    officeAddress: 'Rue des Jardins, Vallon Cocody, Abidjan',
    supportPhone: '+225 27 22 44 18 00',
    sampleChampions: {
      zem: {
        name: 'Kouassi Yao',
        chasuble: 'ZEM-CI-518',
        plate: 'CI 9140 AB',
        rating: '4,8',
        trips: 1180,
        vehicle: 'Yamaha Sirius • Casque jaune fourni',
      },
      taxi: {
        name: 'Ibrahim Koné',
        badge: 'TAX-CI-312',
        plate: 'CI 7721 AB',
        rating: '4,9',
        trips: 1040,
        vehicle: 'Hyundai Elantra Climatisée',
      },
    },
  },
  dakar: {
    id: 'dakar',
    name: 'Dakar',
    country: 'Sénégal',
    label: 'Dakar (Sénégal)',
    heroRoute: {
      from: "Place de l'Indépendance",
      to: 'Les Almadies',
      distanceKm: 9.5,
      zemPrice: 800,
      taxiPrice: 2800,
      zemEtaMin: 3,
      taxiEtaMin: 5,
    },
    landmarks: [
      "Place de l'Indépendance",
      'Les Almadies',
      'Médina Marché Tilène',
      'Plateau Gare TER',
      'Sacré-Cœur 3',
      'Parcelles Assainies',
      'Point E',
    ],
    zemBaseFare: 300,
    zemPerKm: 55,
    taxiBaseFare: 1000,
    taxiPerKm: 190,
    paymentMethods: ['Wave', 'Orange Money', 'Espèces'],
    officeAddress: 'Avenue Cheikh Anta Diop, Fann Résidence, Dakar',
    supportPhone: '+221 33 824 55 10',
    sampleChampions: {
      zem: {
        name: 'Moussa Ndiaye',
        chasuble: 'ZEM-SN-192',
        plate: 'DK 3318 SN',
        rating: '4,9',
        trips: 960,
        vehicle: 'TVS HLX 125 • Casque jaune fourni',
      },
      taxi: {
        name: 'Cheikh Diop',
        badge: 'TAX-SN-409',
        plate: 'DK 8842 SN',
        rating: '4,9',
        trips: 1310,
        vehicle: 'Renault Logan Jaune & Noir • Climatisé',
      },
    },
  },
  lome: {
    id: 'lome',
    name: 'Lomé',
    country: 'Togo',
    label: 'Lomé (Togo)',
    heroRoute: {
      from: 'Grand Marché Assigamé',
      to: 'Aéroport Gnassingbé',
      distanceKm: 5.1,
      zemPrice: 400,
      taxiPrice: 1800,
      zemEtaMin: 2,
      taxiEtaMin: 5,
    },
    landmarks: [
      'Grand Marché Assigamé',
      'Aéroport Gnassingbé',
      'Boulevard du 13 Janvier',
      'Université de Lomé',
      'Adidogomé',
      'Bè Kpota',
    ],
    zemBaseFare: 200,
    zemPerKm: 45,
    taxiBaseFare: 750,
    taxiPerKm: 205,
    paymentMethods: ['MTN MoMo', 'Moov Money', 'Espèces'],
    officeAddress: 'Boulevard de la Paix, Tokoin, Lomé',
    supportPhone: '+228 22 21 67 90',
    sampleChampions: {
      zem: {
        name: 'Koffi Mensah',
        chasuble: 'ZEM-TG-084',
        plate: 'TG 6204 AL',
        rating: '4,9',
        trips: 1650,
        vehicle: 'Sanya 125 • Casque jaune fourni',
      },
      taxi: {
        name: 'Komlan Agbessi',
        badge: 'TAX-TG-215',
        plate: 'TG 1940 AL',
        rating: '4,8',
        trips: 740,
        vehicle: 'Toyota Yaris Climatisée',
      },
    },
  },
  ouaga: {
    id: 'ouaga',
    name: 'Ouagadougou',
    country: 'Burkina Faso',
    label: 'Ouagadougou (Burkina Faso)',
    heroRoute: {
      from: 'Rond-Point des Nations Unies',
      to: 'Ouaga 2000',
      distanceKm: 6.4,
      zemPrice: 450,
      taxiPrice: 2000,
      zemEtaMin: 3,
      taxiEtaMin: 6,
    },
    landmarks: [
      'Rond-Point des Nations Unies',
      'Ouaga 2000',
      'Grand Marché Rood-Wooko',
      'Patte d’Oie',
      'Zogona',
      'Aéroport International',
    ],
    zemBaseFare: 200,
    zemPerKm: 45,
    taxiBaseFare: 800,
    taxiPerKm: 190,
    paymentMethods: ['Orange Money', 'Moov Money', 'Espèces'],
    officeAddress: 'Avenue Kwame Nkrumah, Koulouba, Ouagadougou',
    supportPhone: '+226 25 30 88 12',
    sampleChampions: {
      zem: {
        name: 'Issa Ouédraogo',
        chasuble: 'ZEM-BF-309',
        plate: 'BF 4421 W',
        rating: '4,9',
        trips: 1120,
        vehicle: 'Yamaha YBR 125 • Casque jaune fourni',
      },
      taxi: {
        name: 'Abdoulaye Sawadogo',
        badge: 'TAX-BF-118',
        plate: 'BF 7019 W',
        rating: '4,8',
        trips: 810,
        vehicle: 'Toyota Avensis Climatisée',
      },
    },
  },
};

export interface PartnerInfo {
  id: string;
  name: string;
  category: string;
  summary: string;
  countries: string;
}

export const PARTNERS: PartnerInfo[] = [
  {
    id: 'mtn-momo',
    name: 'MTN MoMo',
    category: 'Paiement Mobile Money',
    summary:
      'Paiement direct des courses et rechargement instantané du portefeuille Fast sans frais cachés, avec confirmation USSD ou push app.',
    countries: "Bénin · Côte d'Ivoire · Togo",
  },
  {
    id: 'moov-money',
    name: 'Moov Money',
    category: 'Paiement Mobile Money',
    summary:
      'Règlement fluide des courses Zem et Taxi et versement quotidien des revenus des Fast Champions vers leur compte Moov Flooz.',
    countries: "Bénin · Côte d'Ivoire · Togo · Burkina Faso",
  },
  {
    id: 'wave',
    name: 'Wave',
    category: 'Paiement Mobile Money',
    summary:
      'Validation en un clic via l’application Wave avec reçu numérique instantané et remboursement automatique en cas d’annulation.',
    countries: "Sénégal · Côte d'Ivoire",
  },
  {
    id: 'orange-money',
    name: 'Orange Money',
    category: 'Paiement Mobile Money',
    summary:
      'Intégration native pour les paiements passagers et les retraits rapides des chauffeurs en zone UEMOA.',
    countries: "Côte d'Ivoire · Sénégal · Burkina Faso",
  },
  {
    id: 'flottes-uemoa',
    name: 'Flottes UEMOA',
    category: 'Gestionnaires de parcs',
    summary:
      'Partenariat avec les propriétaires de taxis climatisés et compagnies urbaines pour garantir des véhicules inspectés et assurés.',
    countries: 'Toute la zone UEMOA',
  },
  {
    id: 'syndicats-zem',
    name: 'Syndicats Zem',
    category: 'Organisations professionnelles',
    summary:
      'Collaboration directe avec les associations de conducteurs de taxi-moto pour l’enrôlement KYC, les chasubles numérotées et la sécurité routière.',
    countries: 'Bénin · Togo · Burkina Faso',
  },
];

export function formatFcfa(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} FCFA`;
}

export function estimateFare(
  city: CityConfig,
  from: string,
  to: string,
  vehicle: VehicleType
): { price: number; distanceKm: number; etaMin: number; baseFare: number; distanceFare: number } {
  if (from === city.heroRoute.from && to === city.heroRoute.to) {
    const price = vehicle === 'zem' ? city.heroRoute.zemPrice : city.heroRoute.taxiPrice;
    const baseFare = vehicle === 'zem' ? city.zemBaseFare : city.taxiBaseFare;
    return {
      price,
      distanceKm: city.heroRoute.distanceKm,
      etaMin: vehicle === 'zem' ? city.heroRoute.zemEtaMin : city.heroRoute.taxiEtaMin,
      baseFare,
      distanceFare: Math.max(0, price - baseFare),
    };
  }

  // Deterministic pseudo-distance between 2.2 km and 11.8 km based on landmark names
  const seed = (from + '->' + to).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const distanceKm = Number((2.2 + ((seed % 48) / 48) * 9.6).toFixed(1));
  const baseFare = vehicle === 'zem' ? city.zemBaseFare : city.taxiBaseFare;
  const perKm = vehicle === 'zem' ? city.zemPerKm : city.taxiPerKm;
  const raw = baseFare + distanceKm * perKm;
  const rounded = Math.max(vehicle === 'zem' ? 300 : 1000, Math.round(raw / 50) * 50);

  return {
    price: rounded,
    distanceKm,
    etaMin: vehicle === 'zem' ? Math.max(2, Math.round(distanceKm * 0.6)) : Math.max(4, Math.round(distanceKm * 0.9)),
    baseFare,
    distanceFare: Math.max(0, rounded - baseFare),
  };
}
