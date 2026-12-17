'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Bike, CarTaxiFront, CheckCircle2, ChevronDown, ShieldCheck, X } from 'lucide-react';
import { CITIES, CityConfig, CityId, PaymentMethod, VehicleType } from '@/lib/fast-data';

interface ChampionModalProps {
  city: CityConfig;
  onSelectCity: (cityId: CityId) => void;
  onClose: () => void;
}

export default function ChampionModal({ city, onSelectCity, onClose }: ChampionModalProps) {
  const validMethods: PaymentMethod[] = city.paymentMethods.filter((m) => m !== 'Espèces');
  const [vehicle, setVehicle] = useState<VehicleType>('zem');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<PaymentMethod>(validMethods[0] ?? 'MTN MoMo');
  const [error, setError] = useState('');
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCityChange = (nextCityId: CityId) => {
    const nextCity = CITIES[nextCityId];
    onSelectCity(nextCityId);
    const nextMethods: PaymentMethod[] = nextCity.paymentMethods.filter((m) => m !== 'Espèces');
    if (!nextMethods.includes(payoutMethod)) {
      setPayoutMethod(nextMethods[0] ?? 'MTN MoMo');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      setError('Veuillez indiquer votre nom complet.');
      return;
    }
    if (phone.replace(/\s+/g, '').length < 8) {
      setError('Veuillez indiquer un numéro de téléphone joignable (minimum 8 chiffres).');
      return;
    }
    if (plate.trim().length < 4) {
      setError("Veuillez saisir le numéro d'immatriculation de votre véhicule.");
      return;
    }
    setError('');
    setSubmittedCode(
      `CMP-${city.id.slice(0, 2).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="champion-modal-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-light-surface-container-low border border-light-outline-variant rounded-3xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-dark-outline flex items-center justify-between gap-4 bg-secondary text-on-secondary">
          <div>
            <h2 id="champion-modal-title" className="text-[18px] leading-[24px] font-semibold">
              Devenir Fast Champion
            </h2>
            <p className="text-[12px] leading-[16px] text-dark-on-surface-variant">
              Enrôlement Zem &amp; Taxi · Retraits Mobile Money rapides
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire Fast Champion"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-dark-on-surface-variant hover:bg-dark-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {submittedCode ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl bg-primary-container border border-primary p-5 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-success shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-primary-container tabular-nums">
                    Dossier enregistré · Référence {submittedCode}
                  </span>
                  <h3 className="text-[18px] font-bold text-on-primary-container">
                    Bienvenue chez Fast Champions, {fullName}
                  </h3>
                  <p className="text-[14px] text-on-primary-container">
                    Présentez-vous au bureau local de {city.name} avec vos originaux (pièce d&apos;identité,
                    permis, carte grise, attestation d&apos;assurance) pour récupérer votre{' '}
                    {vehicle === 'zem' ? 'chasuble numérotée et casque passager' : 'badge Fast Taxi'}.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-light-surface border border-light-outline-variant p-4 text-[13px] text-light-on-surface-variant flex flex-col gap-1.5">
                <div className="font-semibold text-light-on-surface">
                  Bureau d&apos;enrôlement KYC — {city.name}
                </div>
                <div>{city.officeAddress}</div>
                <div className="tabular-nums">
                  Assistance conducteurs : {city.supportPhone} · Retraits : {payoutMethod}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-secondary text-on-secondary hover:bg-fast-ink-700 font-semibold text-[14px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Fermer
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setVehicle('zem')}
                  aria-pressed={vehicle === 'zem'}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    vehicle === 'zem'
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  <Bike className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-[14px] font-semibold">Conducteur Zem</div>
                    <div className="text-[12px] text-light-on-surface-variant">Moto-taxi</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setVehicle('taxi')}
                  aria-pressed={vehicle === 'taxi'}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    vehicle === 'taxi'
                      ? 'bg-primary-container border-primary text-on-primary-container'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  <CarTaxiFront className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-[14px] font-semibold">Chauffeur Taxi</div>
                    <div className="text-[12px] text-light-on-surface-variant">Berline climatisée</div>
                  </div>
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="champ-city"
                  className="text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Ville d&apos;activité
                </label>
                <div className="relative">
                  <select
                    id="champ-city"
                    value={city.id}
                    onChange={(e) => handleCityChange(e.target.value as CityId)}
                    className="appearance-none w-full min-h-[44px] pl-3 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] font-medium text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    {Object.values(CITIES).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-light-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="champ-name"
                  className="text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Nom et prénoms (selon pièce d&apos;identité)
                </label>
                <input
                  id="champ-name"
                  type="text"
                  placeholder="Ex. Codjo Hounnou"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="champ-phone"
                    className="text-[12px] font-semibold text-light-on-surface-variant"
                  >
                    Téléphone Mobile Money
                  </label>
                  <input
                    id="champ-phone"
                    type="tel"
                    placeholder="+229 97 00 00 00"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="champ-plate"
                    className="text-[12px] font-semibold text-light-on-surface-variant"
                  >
                    Immatriculation véhicule
                  </label>
                  <input
                    id="champ-plate"
                    type="text"
                    placeholder="Ex. BJ 4829 RB"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="champ-payout"
                  className="text-[12px] font-semibold text-light-on-surface-variant"
                >
                  Compte de retrait préféré
                </label>
                <div className="relative">
                  <select
                    id="champ-payout"
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as PaymentMethod)}
                    className="appearance-none w-full min-h-[44px] pl-3 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] font-medium text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    {validMethods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-light-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-light-surface border border-light-outline-variant p-3 flex items-start gap-2.5 text-[12px] text-light-on-surface-variant">
                <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" />
                <span>
                  L&apos;enrôlement final inclut la vérification physique de la pièce d&apos;identité, du
                  permis, de la carte grise et de l&apos;assurance au bureau de {city.name}.
                </span>
              </div>

              {error && (
                <p role="alert" className="text-[13px] font-medium text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-primary text-on-primary hover:bg-primary-dark font-semibold text-[14px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
              >
                Envoyer ma candidature Champion
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
