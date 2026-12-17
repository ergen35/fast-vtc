'use client';

import { ArrowRight, ArrowLeftRight, MapPin, Wallet } from 'lucide-react';

interface HowItWorksSectionProps {
  onOpenGuide: () => void;
}

const STEPS = [
  {
    num: '01',
    icon: MapPin,
    title: '1. Indiquez votre destination',
    description:
      'Recherchez par nom de rue, carrefour ou marché connu, ou placez directement votre repère sur la carte.',
  },
  {
    num: '02',
    icon: ArrowLeftRight,
    title: '2. Choisissez Zem ou Taxi',
    description:
      "Comparez le temps d'approche et le tarif exact en FCFA avant de confirmer votre véhicule.",
  },
  {
    num: '03',
    icon: Wallet,
    title: '3. Payez en FCFA et suivez',
    description:
      'Réglez via MTN MoMo, Moov Money, Wave, Orange Money ou espèces, et partagez votre trajet en direct.',
  },
];

export default function HowItWorksSection({ onOpenGuide }: HowItWorksSectionProps) {
  return (
    <section
      id="fonctionnement"
      className="bg-light-surface-container-low border-y border-light-outline-variant"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-2xl">
            <h2 className="text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold tracking-[-0.25px] md:tracking-[-0.5px] text-light-on-surface text-balance">
              Comment ça marche
            </h2>
            <p className="text-[16px] leading-[24px] text-light-on-surface-variant text-pretty">
              Trois étapes simples pensées pour les repères locaux et les paiements en monnaie locale.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGuide}
            className="group inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 md:ml-0 md:-mr-2 rounded-lg text-[14px] leading-[20px] font-semibold text-info hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            <span>Voir le guide complet</span>
            <ArrowRight
              className="w-[18px] h-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.num}
                className="h-full bg-light-surface border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <span className="text-[13px] font-bold tabular-nums text-light-on-surface-variant/70">
                    {step.num}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
                    {step.title}
                  </h3>
                  <p className="text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
                    {step.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
