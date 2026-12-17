'use client';

import { useState } from 'react';
import { ChevronDown, Download, MapPin, Menu, X, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CITIES, CityId } from '@/lib/fast-data';

interface HeaderProps {
  selectedCity: CityId;
  onSelectCity: (city: CityId) => void;
  onOpenDownload: () => void;
}

const NAV_LINKS = [
  { href: '#fonctionnement', label: 'Fonctionnement' },
  { href: '#champions', label: 'Devenir Champion' },
  { href: '#partenaires', label: 'Partenaires' },
  { href: '#securite', label: 'Sécurité' },
  { href: '#a-propos', label: 'À propos' },
];

export default function Header({ selectedCity, onSelectCity, onOpenDownload }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-low/95 backdrop-blur-sm border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Logo Fast */}
        <a
          href="#accueil"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-lg"
        >
          <span className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 fill-current" aria-hidden="true" />
          </span>
          <span className="text-[22px] leading-[28px] font-bold tracking-tight text-light-on-surface">
            Fast
          </span>
        </a>

        {/* Zone 2: Liens de navigation */}
        <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[14px] leading-[20px] font-semibold text-light-on-surface-variant hover:text-light-on-surface underline-offset-8 hover:underline decoration-primary decoration-2 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-md px-1 py-1"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Sélecteur Pays / Ville + CTA Principal */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex relative items-center bg-light-surface-container border border-light-outline-variant hover:border-light-outline rounded-xl transition-colors">
            <MapPin
              className="w-[17px] h-[17px] text-light-on-surface-variant shrink-0 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="city-selector" className="sr-only">
              Choisir la ville
            </label>
            <select
              id="city-selector"
              value={selectedCity}
              onChange={(e) => onSelectCity(e.target.value as CityId)}
              className="appearance-none bg-transparent border-none min-h-[44px] pl-9 pr-8 py-2 text-[14px] leading-[20px] font-semibold text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl cursor-pointer"
            >
              {Object.values(CITIES).map((city) => (
                <option key={city.id} value={city.id}>
                  {city.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-light-on-surface-variant absolute right-2.5 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={onOpenDownload}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] md:min-h-[48px] px-4 md:px-6 py-2.5 rounded-xl bg-primary text-on-primary hover:bg-primary-dark active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
          >
            <Download className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="text-[14px] leading-[20px] font-semibold">Télécharger l&apos;app</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menu mobile animé */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden border-t border-light-outline-variant bg-light-surface-container-low px-4 py-4 flex flex-col gap-3"
          >
            <div className="sm:hidden relative flex items-center bg-light-surface-container border border-light-outline-variant rounded-xl">
              <MapPin
                className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="city-selector-mobile" className="sr-only">
                Choisir la ville
              </label>
              <select
                id="city-selector-mobile"
                value={selectedCity}
                onChange={(e) => onSelectCity(e.target.value as CityId)}
                className="appearance-none w-full min-h-[44px] bg-transparent border-none pl-9 pr-8 py-2 text-[14px] font-semibold text-light-on-surface focus:outline-none"
              >
                {Object.values(CITIES).map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-light-on-surface-variant absolute right-3 pointer-events-none"
                aria-hidden="true"
              />
            </div>
            <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 min-h-[44px] flex items-center rounded-lg text-[15px] font-semibold text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
