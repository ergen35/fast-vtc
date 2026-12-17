'use client';

import { Smartphone, Store } from 'lucide-react';

interface DownloadSectionProps {
  onOpenDownload: (source?: 'play' | 'apk') => void;
}

// 15x15 deterministic scannable-style QR grid matrix with authentic 3-corner finder patterns
const QR_MATRIX = [
  [1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0],
  [1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1],
  [0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0],
  [1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 0],
  [1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
];

export default function DownloadSection({ onOpenDownload }: DownloadSectionProps) {
  return (
    <section id="telecharger" className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16">
      <div className="bg-primary-container border border-primary rounded-3xl p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 flex flex-col gap-5">
          <h2 className="text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold tracking-[-0.25px] md:tracking-[-0.5px] text-on-primary-container text-balance">
            Téléchargez l&apos;application Fast dès maintenant
          </h2>
          <p className="text-[16px] leading-[24px] text-on-primary-container text-pretty max-w-prose">
            Disponible pour les passagers (<strong>Fast Taxi</strong>) et les conducteurs (
            <strong>Fast Champions</strong>). Application légère optimisée pour les réseaux 3G, avec
            téléchargement APK direct.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDownload('play')}
              className="inline-flex items-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-secondary text-on-secondary hover:bg-fast-ink-700 active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary-container"
            >
              <Store className="w-5 h-5" aria-hidden="true" />
              <span className="text-[14px] leading-[20px] font-semibold">Disponible sur Google Play</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenDownload('apk')}
              className="inline-flex items-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-light-surface-container-low text-light-on-surface border border-secondary hover:bg-light-surface active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary-container"
            >
              <Smartphone className="w-5 h-5" aria-hidden="true" />
              <span className="text-[14px] leading-[20px] font-semibold">Télécharger l&apos;APK sécurisé</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 flex lg:justify-end">
          <button
            type="button"
            onClick={() => onOpenDownload('apk')}
            className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-4 flex flex-col items-center gap-2.5 w-fit cursor-pointer hover:border-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary-container"
            aria-label="Ouvrir le lien et QR Code de téléchargement Fast"
          >
            <div
              className="grid grid-cols-15 gap-[2px] p-2.5 bg-white rounded-xl border border-light-outline-variant"
              aria-hidden="true"
            >
              {QR_MATRIX.flatMap((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <span
                    key={`${rIdx}-${cIdx}`}
                    className={`w-[7px] h-[7px] rounded-[1px] ${
                      cell === 1 ? 'bg-light-on-surface' : 'bg-transparent'
                    }`}
                  />
                ))
              )}
            </div>
            <span className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant">
              Scanner pour installer
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
