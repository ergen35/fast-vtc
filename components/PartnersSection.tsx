'use client';

import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PARTNERS, PartnerInfo } from '@/lib/fast-data';

export default function PartnersSection() {
  const [activePartner, setActivePartner] = useState<PartnerInfo | null>(null);

  return (
    <section
      id="partenaires"
      className="bg-light-surface-container-low border-y border-light-outline-variant"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-10 flex flex-col gap-5">
        <p className="text-[14px] leading-[20px] font-semibold text-light-on-surface-variant text-center">
          Écosystème de paiement, flottes &amp; partenaires institutionnels
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {PARTNERS.map((partner) => {
            const isSelected = activePartner?.id === partner.id;
            return (
              <button
                key={partner.id}
                type="button"
                onClick={() => setActivePartner(isSelected ? null : partner)}
                aria-pressed={isSelected}
                className={`min-h-[52px] rounded-xl px-3.5 py-3 flex items-center justify-center gap-1.5 text-[15px] leading-[20px] font-semibold transition-all duration-150 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isSelected
                    ? 'bg-primary-container border-primary text-on-primary-container'
                    : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:border-primary'
                }`}
              >
                <span className="truncate">{partner.name}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                    isSelected ? 'rotate-180 text-on-primary-container' : 'text-light-on-surface-variant'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {activePartner && (
            <motion.div
              key={activePartner.id}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="bg-light-surface border border-light-outline-variant rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-light-on-surface-variant">
                  <span className="font-semibold text-light-on-surface">{activePartner.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePartner.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePartner.countries}</span>
                </div>
                <p className="text-[14px] leading-[20px] text-light-on-surface-variant">
                  {activePartner.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePartner(null)}
                aria-label="Fermer les détails du partenaire"
                className="self-start sm:self-center w-9 h-9 rounded-lg flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
