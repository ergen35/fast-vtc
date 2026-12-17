'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Download, MapPin, Phone, ShieldCheck, Smartphone, X } from 'lucide-react';
import { CITIES, CityConfig } from '@/lib/fast-data';

export type InfoTopic = 'download' | 'guide' | 'contact' | 'cgu' | 'confidentialite' | 'agrement';

interface InfoModalProps {
  topic: InfoTopic;
  downloadSource?: 'play' | 'apk';
  city: CityConfig;
  onClose: () => void;
}

export default function InfoModal({ topic, downloadSource = 'apk', city, onClose }: InfoModalProps) {
  const [selectedApp, setSelectedApp] = useState<'passenger' | 'champion'>('passenger');
  const [apkStarted, setApkStarted] = useState(false);
  const [smsPhone, setSmsPhone] = useState('');
  const [smsError, setSmsError] = useState('');
  const [smsSent, setSmsSent] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const titles: Record<InfoTopic, string> = {
    download: "Télécharger l'application Fast",
    guide: 'Guide complet du passager Fast',
    contact: 'Contact & Bureaux locaux UEMOA',
    cgu: "Conditions Générales d'Utilisation",
    confidentialite: 'Politique de Confidentialité',
    agrement: 'Agrément & Protection des Données',
  };

  const handleSendSms = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = smsPhone.replace(/\D/g, '');
    if (digits.length < 8) {
      setSmsSent(false);
      setSmsError('Veuillez saisir un numéro valide (minimum 8 chiffres).');
      return;
    }
    setSmsError('');
    setSmsSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-light-surface-container-low border border-light-outline-variant rounded-3xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between gap-4">
          <h2 id="info-modal-title" className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
            {titles[topic]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {topic === 'download' && (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedApp('passenger');
                    setApkStarted(false);
                  }}
                  aria-pressed={selectedApp === 'passenger'}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    selectedApp === 'passenger'
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  <div className="text-[14px] font-semibold">Fast Taxi</div>
                  <div className="text-[12px] text-light-on-surface-variant tabular-nums">
                    Passagers · 14,2 Mo
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedApp('champion');
                    setApkStarted(false);
                  }}
                  aria-pressed={selectedApp === 'champion'}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    selectedApp === 'champion'
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  <div className="text-[14px] font-semibold">Fast Champions</div>
                  <div className="text-[12px] text-light-on-surface-variant tabular-nums">
                    Zem &amp; Taxi · 16,4 Mo
                  </div>
                </button>
              </div>

              <div className="rounded-2xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[14px] font-semibold text-light-on-surface">
                      {downloadSource === 'play'
                        ? 'Google Play Store (Android 8.0+)'
                        : 'Téléchargement APK direct (optimisé réseau 3G)'}
                    </div>
                    <div className="text-[12px] text-light-on-surface-variant">
                      {selectedApp === 'passenger'
                        ? 'fast-taxi-uemoa-signed.apk'
                        : 'fast-champions-uemoa-signed.apk'}
                    </div>
                  </div>
                  <Smartphone className="w-6 h-6 text-light-on-surface-variant shrink-0" />
                </div>

                <button
                  type="button"
                  onClick={() => setApkStarted(true)}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-primary text-on-primary hover:bg-primary-dark font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {apkStarted
                      ? 'Paquet prêt — Vérifiez vos téléchargements'
                      : downloadSource === 'play'
                        ? 'Ouvrir la fiche Google Play'
                        : 'Lancer le téléchargement APK sécurisé'}
                  </span>
                </button>

                {apkStarted && (
                  <p className="text-[12px] text-success font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Signature SHA-256 vérifiée · Optimisé pour les réseaux 3G/4G à {city.name}.
                    </span>
                  </p>
                )}
              </div>

              <form onSubmit={handleSendSms} className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
                <label htmlFor="sms-link" className="text-[12px] font-semibold text-light-on-surface-variant">
                  Recevoir le lien de téléchargement par SMS
                </label>
                <div className="flex gap-2">
                  <input
                    id="sms-link"
                    type="tel"
                    placeholder="Votre numéro (ex. +229 97 00 00 00)"
                    value={smsPhone}
                    onChange={(e) => {
                      setSmsPhone(e.target.value);
                      setSmsSent(false);
                      if (smsError) setSmsError('');
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-secondary text-on-secondary hover:bg-fast-ink-700 text-[13px] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Envoyer
                  </button>
                </div>
                {smsError && (
                  <span role="alert" className="text-[12px] text-danger font-medium">
                    {smsError}
                  </span>
                )}
                {smsSent && (
                  <span role="status" className="text-[12px] text-success font-medium">
                    Lien envoyé par SMS au {smsPhone}.
                  </span>
                )}
              </form>
            </div>
          )}

          {topic === 'guide' && (
            <div className="flex flex-col gap-4 text-[14px] leading-[22px] text-light-on-surface-variant">
              <div className="p-4 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                <strong className="text-light-on-surface">1. Repères locaux sans adresse postale</strong>
                <p>
                  Saisissez le nom d&apos;un carrefour, marché, école ou pharmacie connue à {city.name}, ou
                  déplacez simplement l&apos;épingle sur la carte.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                <strong className="text-light-on-surface">2. Tarif fixe affiché avant de monter</strong>
                <p>
                  Le prix en FCFA est calculé à l&apos;avance (prise en charge + distance) pour Zem et Taxi.
                  Aucun marchandage n&apos;est nécessaire à l&apos;arrivée.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                <strong className="text-light-on-surface">3. Casque obligatoire &amp; contrôle chasuble</strong>
                <p>
                  Pour Fast Zem, vérifiez le numéro de chasuble affiché dans l&apos;application et portez le
                  casque propre fourni par le conducteur.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-1">
                <strong className="text-light-on-surface">4. Mobile Money &amp; lien de suivi</strong>
                <p>
                  Payez via {city.paymentMethods.join(', ')} et partagez le lien navigateur en un clic avec un
                  proche pour qu&apos;il suive votre trajet en temps réel.
                </p>
              </div>
            </div>
          )}

          {topic === 'contact' && (
            <div className="flex flex-col gap-3">
              {Object.values(CITIES).map((c) => (
                <div
                  key={c.id}
                  className={`p-4 rounded-xl border flex flex-col gap-1.5 ${
                    c.id === city.id
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  <div className="text-[15px] font-semibold">{c.label}</div>
                  <div className="flex items-center gap-2 text-[13px]">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>{c.officeAddress}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[13px] tabular-nums">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{c.supportPhone}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(topic === 'cgu' || topic === 'confidentialite' || topic === 'agrement') && (
            <div className="flex flex-col gap-4 text-[14px] leading-[22px] text-light-on-surface-variant">
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-semibold">
                <ShieldCheck className="w-5 h-5 text-success shrink-0" />
                <span>Conformité réglementaire UEMOA : APDP · ARTCI · CDP · CIL</span>
              </div>
              {topic === 'cgu' && (
                <>
                  <p>
                    Les courses commandées sur Fast (Zem et Taxi) font l&apos;objet d&apos;une estimation fixe
                    en FCFA validée par le passager avant confirmation.
                  </p>
                  <p>
                    Les conducteurs Fast Champions s&apos;engagent à fournir un casque passager pour les trajets
                    Zem, à respecter le code de la route et à accepter les paiements Mobile Money intégrés.
                  </p>
                </>
              )}
              {topic === 'confidentialite' && (
                <>
                  <p>
                    Vos données de géolocalisation sont collectées uniquement pendant la recherche de chauffeur et
                    le suivi actif de votre trajet, y compris lorsque vous partagez un lien temporaire avec un
                    proche.
                  </p>
                  <p>
                    Aucune donnée bancaire ou code secret Mobile Money n&apos;est stocké sur les serveurs Fast.
                  </p>
                </>
              )}
              {topic === 'agrement' && (
                <>
                  <p>
                    Fast Mobilité Afrique de l&apos;Ouest opère en conformité avec les autorités nationales de
                    protection des données : APDP (Bénin), ARTCI (Côte d&apos;Ivoire), CDP (Sénégal) et CIL
                    (Burkina Faso).
                  </p>
                  <p>
                    Tous les dossiers KYC des conducteurs (pièce d&apos;identité, permis, carte grise, assurance
                    et chasuble) sont audités physiquement en bureau local.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
