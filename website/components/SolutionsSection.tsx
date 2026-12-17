'use client';

import { ArrowRight, Bike, CarTaxiFront, CheckCircle2 } from 'lucide-react';
import { CityConfig, VehicleType, formatFcfa } from '@/lib/fast-data';

interface SolutionsSectionProps {
  city: CityConfig;
  onOpenBooking: (vehicle: VehicleType) => void;
}

export default function SolutionsSection({ city, onOpenBooking }: SolutionsSectionProps) {
  const minZem = Math.max(300, city.zemBaseFare + 100);
  const minTaxi = Math.max(1000, city.taxiBaseFare + 200);

  return (
    <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 flex flex-col gap-8">
      <div className="flex flex-col gap-2 max-w-2xl">
        <h2 className="text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold tracking-[-0.25px] md:tracking-[-0.5px] text-light-on-surface text-balance">
          Nos deux solutions de mobilité
        </h2>
        <p className="text-[16px] leading-[24px] text-light-on-surface-variant text-pretty">
          Choisissez le véhicule adapté à votre trajet à {city.name}, à votre budget et au trafic du moment.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Fast Zem */}
        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-4">
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Bike className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-[22px] leading-[28px] font-semibold tracking-[-0.15px] text-light-on-surface">
                    Fast Zem
                  </h3>
                  <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                    1 passager · Casque fourni
                  </p>
                </div>
              </div>
              <span className="text-[14px] leading-[20px] font-semibold tabular-nums bg-primary-container text-on-primary-container px-3 py-1 rounded-md whitespace-nowrap shrink-0">
                Dès {formatFcfa(minZem)}
              </span>
            </header>

            <div className="flex flex-col gap-3">
              <p className="text-[16px] leading-[24px] text-light-on-surface-variant text-pretty">
                Rapide et agile dans les embouteillages aux heures de pointe. Votre conducteur porte une
                chasuble numérotée et vous fournit un casque propre.
              </p>
              <ul className="flex flex-col gap-2">
                <li className="flex items-center gap-2 text-[14px] leading-[20px] text-light-on-surface">
                  <CheckCircle2 className="w-[18px] h-[18px] text-success shrink-0" aria-hidden="true" />
                  <span>Casque passager obligatoire et fourni</span>
                </li>
                <li className="flex items-center gap-2 text-[14px] leading-[20px] text-light-on-surface">
                  <CheckCircle2 className="w-[18px] h-[18px] text-success shrink-0" aria-hidden="true" />
                  <span>Idéal pour les trajets courts et les marchés</span>
                </li>
              </ul>
            </div>
          </div>

          <footer className="pt-4 border-t border-light-outline-variant flex items-center justify-between gap-4">
            <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant tabular-nums">
              Approche ~2 à 4 min
            </span>
            <button
              type="button"
              onClick={() => onOpenBooking('zem')}
              className="group inline-flex items-center gap-1.5 min-h-[40px] px-2 -mr-2 rounded-lg text-[14px] leading-[20px] font-semibold text-light-on-surface hover:underline decoration-primary decoration-2 underline-offset-4 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>Commander un Zem</span>
              <ArrowRight
                className="w-[18px] h-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </footer>
        </article>

        {/* Fast Taxi */}
        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-4">
            <header className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-secondary text-on-secondary flex items-center justify-center shrink-0">
                  <CarTaxiFront className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-[22px] leading-[28px] font-semibold tracking-[-0.15px] text-light-on-surface">
                    Fast Taxi
                  </h3>
                  <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                    1 à 4 passagers · Climatisé
                  </p>
                </div>
              </div>
              <span className="text-[14px] leading-[20px] font-semibold tabular-nums bg-light-surface-container text-light-on-surface px-3 py-1 rounded-md whitespace-nowrap shrink-0">
                Dès {formatFcfa(minTaxi)}
              </span>
            </header>

            <div className="flex flex-col gap-3">
              <p className="text-[16px] leading-[24px] text-light-on-surface-variant text-pretty">
                Confort et climatisation pour vos trajets quotidiens, déplacements professionnels, sorties en
                groupe ou transferts avec bagages.
              </p>
              <ul className="flex flex-col gap-2">
                <li className="flex items-center gap-2 text-[14px] leading-[20px] text-light-on-surface">
                  <CheckCircle2 className="w-[18px] h-[18px] text-success shrink-0" aria-hidden="true" />
                  <span>Véhicules inspectés et climatisés</span>
                </li>
                <li className="flex items-center gap-2 text-[14px] leading-[20px] text-light-on-surface">
                  <CheckCircle2 className="w-[18px] h-[18px] text-success shrink-0" aria-hidden="true" />
                  <span>Coffre spacieux pour vos courses et bagages</span>
                </li>
              </ul>
            </div>
          </div>

          <footer className="pt-4 border-t border-light-outline-variant flex items-center justify-between gap-4">
            <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant tabular-nums">
              Approche ~4 à 7 min
            </span>
            <button
              type="button"
              onClick={() => onOpenBooking('taxi')}
              className="group inline-flex items-center gap-1.5 min-h-[40px] px-2 -mr-2 rounded-lg text-[14px] leading-[20px] font-semibold text-light-on-surface hover:underline decoration-primary decoration-2 underline-offset-4 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>Commander un Taxi</span>
              <ArrowRight
                className="w-[18px] h-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </footer>
        </article>
      </div>
    </section>
  );
}
