'use client';

import { ShieldCheck, Zap } from 'lucide-react';
import { InfoTopic } from './InfoModal';

interface FooterProps {
  onOpenDownload: (source?: 'play' | 'apk') => void;
  onOpenChampions: () => void;
  onOpenInfo: (topic: InfoTopic) => void;
}

export default function Footer({ onOpenDownload, onOpenChampions, onOpenInfo }: FooterProps) {
  return (
    <footer id="a-propos" className="bg-secondary text-on-secondary border-t border-dark-outline">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Colonne 1 (Fast) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 fill-current" aria-hidden="true" />
            </span>
            <span className="text-[22px] leading-[28px] font-bold text-on-secondary">Fast</span>
          </div>
          <p className="text-[14px] leading-[20px] text-dark-on-surface-variant text-pretty">
            Mobilité urbaine sûre, transparente et digitalisée en Afrique de l&apos;Ouest. Zem &amp; Taxi à la
            demande.
          </p>
          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => onOpenInfo('contact')}
              className="text-[12px] leading-[16px] font-medium text-dark-on-surface-variant hover:text-primary transition-colors cursor-pointer py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('contact')}
              className="text-[12px] leading-[16px] font-medium text-dark-on-surface-variant hover:text-primary transition-colors cursor-pointer py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Facebook
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('contact')}
              className="text-[12px] leading-[16px] font-medium text-dark-on-surface-variant hover:text-primary transition-colors cursor-pointer py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              LinkedIn
            </button>
          </div>
        </div>

        {/* Colonne 2 (Applications) */}
        <div className="flex flex-col gap-3">
          <h3 className="text-[18px] leading-[24px] font-semibold text-on-secondary">Applications</h3>
          <ul className="flex flex-col gap-2 text-[14px] leading-[20px] text-dark-on-surface-variant">
            <li>
              <button
                type="button"
                onClick={() => onOpenDownload('play')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Fast Taxi (Passagers)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenChampions}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Fast Champions (Chauffeurs)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenDownload('play')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Google Play Store
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenDownload('apk')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Téléchargement direct APK
              </button>
            </li>
          </ul>
        </div>

        {/* Colonne 3 (Entreprise) */}
        <div className="flex flex-col gap-3">
          <h3 className="text-[18px] leading-[24px] font-semibold text-on-secondary">Entreprise</h3>
          <ul className="flex flex-col gap-2 text-[14px] leading-[20px] text-dark-on-surface-variant">
            <li>
              <a
                href="#accueil"
                className="inline-block hover:text-primary transition-colors py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                À propos de Fast
              </a>
            </li>
            <li>
              <a
                href="#partenaires"
                className="inline-block hover:text-primary transition-colors py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Partenaires &amp; Entreprises
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenChampions}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Devenir Champion
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenInfo('contact')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Contact &amp; Bureaux locaux
              </button>
            </li>
          </ul>
        </div>

        {/* Colonne 4 (Légal & Conformité) */}
        <div className="flex flex-col gap-3">
          <h3 className="text-[18px] leading-[24px] font-semibold text-on-secondary">
            Légal &amp; Conformité
          </h3>
          <ul className="flex flex-col gap-2 text-[14px] leading-[20px] text-dark-on-surface-variant">
            <li>
              <button
                type="button"
                onClick={() => onOpenInfo('cgu')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Conditions Générales d&apos;Utilisation
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenInfo('confidentialite')}
                className="hover:text-primary transition-colors cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Politique de Confidentialité
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onOpenInfo('agrement')}
                className="inline-flex items-center gap-1.5 text-primary hover:underline text-[14px] leading-[20px] font-semibold cursor-pointer text-left py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Agrément &amp; Protection des Données</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-dark-outline">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] leading-[16px] font-medium text-dark-on-surface-variant">
          <span>© 2026 Fast Mobilité Afrique de l&apos;Ouest. Tous droits réservés.</span>
          <span>Conformité APDP · ARTCI · CDP · CIL</span>
        </div>
      </div>
    </footer>
  );
}
