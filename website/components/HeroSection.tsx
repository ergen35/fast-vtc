'use client';

import Image from 'next/image';
import { ArrowRight, Route, ShieldCheck } from 'lucide-react';
import { CityConfig, VehicleType, formatFcfa } from '@/lib/fast-data';
import heroVehiclesImg from '@/src/assets/images/fast_hero_vehicles_1797506240601.jpg';

interface HeroSectionProps {
  city: CityConfig;
  onOpenBooking: (vehicle?: VehicleType) => void;
  onOpenChampions: () => void;
}

export default function HeroSection({ city, onOpenBooking, onOpenChampions }: HeroSectionProps) {
  return (
    <section className="bg-light-surface-container-low border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Colonne gauche */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container text-[12px] leading-[16px] font-semibold">
              <ShieldCheck className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              <span>Actif en zone UEMOA · Zem &amp; Taxi</span>
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <h1 className="text-[32px] leading-[38px] md:text-[48px] md:leading-[56px] font-bold tracking-[-0.5px] md:tracking-[-0.75px] text-light-on-surface text-balance">
              Déplacez-vous vite et en toute sécurité, en Zem ou en Taxi.
            </h1>

            <p className="text-[16px] leading-[24px] font-normal text-light-on-surface-variant text-pretty max-w-prose">
              Commandez votre trajet en quelques secondes à {city.name}, connaissez le prix en FCFA avant de
              monter et payez par Mobile Money sans négociation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => onOpenBooking('taxi')}
              className="group inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-primary text-on-primary hover:bg-primary-dark active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
            >
              <span className="text-[14px] leading-[20px] font-semibold">Commander avec Fast Taxi</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onOpenChampions}
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-secondary text-on-secondary hover:bg-fast-ink-700 active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span className="text-[14px] leading-[20px] font-semibold">Rouler avec Fast Champions</span>
            </button>
          </div>

          {/* Indicateurs clés de confiance */}
          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-light-outline-variant">
            <div className="flex flex-col gap-1">
              <span className="text-[20px] md:text-[22px] leading-[28px] font-bold text-light-on-surface tabular-nums">
                100 %
              </span>
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Chauffeurs vérifiés KYC
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[20px] md:text-[22px] leading-[28px] font-bold text-light-on-surface tabular-nums">
                ~{city.heroRoute.zemEtaMin} min
              </span>
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Approche moyenne en ville
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[20px] md:text-[22px] leading-[28px] font-bold text-light-on-surface tabular-nums">
                24/7
              </span>
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Bouton SOS supervisé
              </span>
            </div>
          </div>
        </div>

        {/* Colonne droite */}
        <div className="lg:col-span-6">
          <div className="relative rounded-3xl overflow-hidden border border-light-outline-variant bg-light-surface-container shadow-xs">
            <div className="relative w-full h-[360px] md:h-[440px] bg-gradient-to-br from-amber-100 via-amber-50 to-slate-100">
              <Image
                src={heroVehiclesImg}
                alt="Un Taxi Fast jaune et noir et un conducteur Fast Zem avec casque jaune en ville"
                fill
                priority
                referrerPolicy="no-referrer"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>

            <button
              type="button"
              onClick={() => onOpenBooking('zem')}
              className="group w-full text-left p-4 md:p-5 bg-light-surface-container-low border-t border-light-outline-variant hover:bg-light-surface transition-colors flex flex-wrap items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              aria-label={`Simuler le trajet ${city.heroRoute.from} vers ${city.heroRoute.to}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Route className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] leading-[20px] font-semibold text-light-on-surface truncate">
                    {city.heroRoute.from} → {city.heroRoute.to}
                  </p>
                  <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant tabular-nums flex items-center gap-1.5">
                    <span>{city.heroRoute.distanceKm.toFixed(1).replace('.', ',')} km</span>
                    <span aria-hidden="true">·</span>
                    <span className="group-hover:text-light-on-surface transition-colors">
                      Tarif fixe · Simuler ce trajet
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] leading-[18px] font-semibold tabular-nums bg-primary-container text-on-primary-container px-3 py-1.5 rounded-md whitespace-nowrap">
                  Zem {formatFcfa(city.heroRoute.zemPrice)}
                </span>
                <span className="text-[13px] leading-[18px] font-semibold tabular-nums bg-secondary text-on-secondary px-3 py-1.5 rounded-md whitespace-nowrap">
                  Taxi {formatFcfa(city.heroRoute.taxiPrice)}
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
