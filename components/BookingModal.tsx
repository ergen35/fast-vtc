'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpDown,
  Bike,
  CarTaxiFront,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import {
  CITIES,
  CityConfig,
  CityId,
  PaymentMethod,
  VehicleType,
  estimateFare,
  formatFcfa,
} from '@/lib/fast-data';

interface BookingModalProps {
  city: CityConfig;
  initialVehicle: VehicleType;
  onSelectCity: (cityId: CityId) => void;
  onClose: () => void;
}

type RideStage = 'form' | 'approaching' | 'in_progress' | 'completed';

const CUSTOM_OPTION = '__custom__';

export default function BookingModal({
  city,
  initialVehicle,
  onSelectCity,
  onClose,
}: BookingModalProps) {
  const [vehicle, setVehicle] = useState<VehicleType>(initialVehicle);
  const [fromSelect, setFromSelect] = useState<string>(city.heroRoute.from);
  const [customFrom, setCustomFrom] = useState<string>('');
  const [toSelect, setToSelect] = useState<string>(city.heroRoute.to);
  const [customTo, setCustomTo] = useState<string>('');
  const [payment, setPayment] = useState<PaymentMethod>(city.paymentMethods[0]);
  const [phone, setPhone] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [stage, setStage] = useState<RideStage>('form');
  const [sosTriggered, setSosTriggered] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [rideCode, setRideCode] = useState<string>('FST-4821');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const resolvedFrom = fromSelect === CUSTOM_OPTION ? customFrom.trim() : fromSelect;
  const resolvedTo = toSelect === CUSTOM_OPTION ? customTo.trim() : toSelect;

  const handleCityChange = (nextCityId: CityId) => {
    const nextCity = CITIES[nextCityId];
    onSelectCity(nextCityId);
    setFromSelect(nextCity.heroRoute.from);
    setToSelect(nextCity.heroRoute.to);
    setCustomFrom('');
    setCustomTo('');
    if (!nextCity.paymentMethods.includes(payment)) {
      setPayment(nextCity.paymentMethods[0]);
    }
  };

  const effectiveFrom = resolvedFrom || city.heroRoute.from;
  const effectiveTo = resolvedTo || city.heroRoute.to;

  const zemEstimate = estimateFare(city, effectiveFrom, effectiveTo, 'zem');
  const taxiEstimate = estimateFare(city, effectiveFrom, effectiveTo, 'taxi');
  const activeEstimate = vehicle === 'zem' ? zemEstimate : taxiEstimate;

  const champion =
    vehicle === 'zem' ? city.sampleChampions.zem : city.sampleChampions.taxi;
  const trackingUrl = `https://fast.app/suivi/${rideCode}`;

  const handleSwap = () => {
    const prevFromSel = fromSelect;
    const prevCustomFrom = customFrom;
    setFromSelect(toSelect);
    setCustomFrom(customTo);
    setToSelect(prevFromSel);
    setCustomTo(prevCustomFrom);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedFrom || !resolvedTo) {
      setError('Veuillez préciser un point de départ et une destination.');
      return;
    }
    if (resolvedFrom.toLowerCase() === resolvedTo.toLowerCase()) {
      setError('Veuillez choisir un point de départ et une destination différents.');
      return;
    }
    const cleanPhone = phone.replace(/\s+/g, '');
    if (cleanPhone.length < 8) {
      setError('Veuillez saisir un numéro de téléphone valide (minimum 8 chiffres).');
      return;
    }
    setError('');
    setRideCode(`FST-${Math.floor(1000 + Math.random() * 9000)}`);
    setSosTriggered(false);
    setStage('approaching');
  };

  const handleCopyTracking = async () => {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const stageStepIndex = stage === 'approaching' ? 1 : stage === 'in_progress' ? 2 : 3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-light-surface-container-low border border-light-outline-variant rounded-3xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between gap-4 bg-light-surface-container-low">
          <div>
            <h2
              id="booking-modal-title"
              className="text-[18px] leading-[24px] font-semibold text-light-on-surface"
            >
              {stage === 'form' ? 'Commander une course Fast' : 'Suivi de course en direct'}
            </h2>
            <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
              {city.label} · Tarif fixe en FCFA sans négociation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de commande"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {stage === 'form' ? (
            <form onSubmit={handleConfirmBooking} className="flex flex-col gap-5">
              {/* Ville */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="modal-city"
                  className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant"
                >
                  Ville d&apos;opération
                </label>
                <div className="relative">
                  <select
                    id="modal-city"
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

              {/* Départ & Destination */}
              <div className="relative flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="modal-from"
                    className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant"
                  >
                    Point de départ (carrefour ou repère)
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-primary-dark absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="modal-from"
                      value={fromSelect}
                      onChange={(e) => setFromSelect(e.target.value)}
                      className="appearance-none w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] font-medium text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                    >
                      {city.landmarks.map((lm) => (
                        <option key={lm} value={lm}>
                          {lm}
                        </option>
                      ))}
                      <option value={CUSTOM_OPTION}>Autre carrefour ou repère...</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-light-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                  {fromSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      aria-label="Saisir le point de départ personnalisé"
                      placeholder="Ex. Pharmacie Saint-Jean, carrefour..."
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  )}
                </div>

                <div className="flex justify-end -my-1.5">
                  <button
                    type="button"
                    onClick={handleSwap}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container text-[12px] font-semibold text-light-on-surface-variant hover:text-light-on-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>Inverser</span>
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="modal-to"
                    className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant"
                  >
                    Destination
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-success absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="modal-to"
                      value={toSelect}
                      onChange={(e) => setToSelect(e.target.value)}
                      className="appearance-none w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] font-medium text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                    >
                      {city.landmarks.map((lm) => (
                        <option key={lm} value={lm}>
                          {lm}
                        </option>
                      ))}
                      <option value={CUSTOM_OPTION}>Autre carrefour ou repère...</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-light-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                  {toSelect === CUSTOM_OPTION && (
                    <input
                      type="text"
                      aria-label="Saisir la destination personnalisée"
                      placeholder="Ex. Marché local, station-service..."
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  )}
                </div>
              </div>

              {/* Choix véhicule */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant">
                  Choisissez votre véhicule
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setVehicle('zem')}
                    aria-pressed={vehicle === 'zem'}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      vehicle === 'zem'
                        ? 'bg-primary-container border-primary text-on-primary-container'
                        : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:border-light-outline'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
                        <Bike className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-[14px] font-semibold">Fast Zem</div>
                        <div className="text-[12px] text-light-on-surface-variant tabular-nums">
                          ~{zemEstimate.etaMin} min · Casque fourni
                        </div>
                      </div>
                    </div>
                    <span className="text-[14px] font-bold tabular-nums whitespace-nowrap">
                      {formatFcfa(zemEstimate.price)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVehicle('taxi')}
                    aria-pressed={vehicle === 'taxi'}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      vehicle === 'taxi'
                        ? 'bg-primary-container border-primary text-on-primary-container'
                        : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:border-light-outline'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-secondary text-on-secondary flex items-center justify-center shrink-0">
                        <CarTaxiFront className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-[14px] font-semibold">Fast Taxi</div>
                        <div className="text-[12px] text-light-on-surface-variant tabular-nums">
                          ~{taxiEstimate.etaMin} min · Climatisé
                        </div>
                      </div>
                    </div>
                    <span className="text-[14px] font-bold tabular-nums whitespace-nowrap">
                      {formatFcfa(taxiEstimate.price)}
                    </span>
                  </button>
                </div>
              </div>

              {/* Détail tarifaire */}
              <div className="rounded-xl bg-light-surface border border-light-outline-variant p-3.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="flex items-center gap-2 text-light-on-surface-variant">
                  <span className="tabular-nums">
                    Distance : {activeEstimate.distanceKm.toFixed(1).replace('.', ',')} km
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Prise en charge {formatFcfa(activeEstimate.baseFare)}
                  </span>
                </div>
                <span className="font-bold text-light-on-surface tabular-nums">
                  Total garanti : {formatFcfa(activeEstimate.price)}
                </span>
              </div>

              {/* Mode de paiement */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant">
                  Mode de paiement local
                </span>
                <div className="flex flex-wrap gap-2">
                  {city.paymentMethods.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPayment(method)}
                      aria-pressed={payment === method}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-[13px] font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        payment === method
                          ? 'bg-secondary text-on-secondary border-secondary'
                          : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-outline'
                      }`}
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{method}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Téléphone passager */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="passenger-phone"
                  className="text-[12px] leading-[16px] font-semibold text-light-on-surface-variant"
                >
                  Numéro de téléphone (pour le lien de suivi et Mobile Money)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="passenger-phone"
                    type="tel"
                    placeholder="Ex. +229 97 00 00 00"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-light-surface border border-light-outline text-[14px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-[13px] font-medium text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-primary text-on-primary hover:bg-primary-dark font-semibold text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
              >
                Confirmer la course · {formatFcfa(activeEstimate.price)}
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Barre d'avancement en 3 étapes */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 1, label: '1. En approche' },
                  { id: 2, label: '2. En cours' },
                  { id: 3, label: '3. Arrivé' },
                ].map((step) => {
                  const active = stageStepIndex >= step.id;
                  return (
                    <div
                      key={step.id}
                      className={`px-3 py-2 rounded-xl border text-center text-[12px] font-semibold tabular-nums ${
                        active
                          ? 'bg-secondary text-on-secondary border-secondary'
                          : 'bg-light-surface text-light-on-surface-variant border-light-outline-variant'
                      }`}
                    >
                      {step.label}
                    </div>
                  );
                })}
              </div>

              {/* Statut de la course */}
              <div className="rounded-2xl bg-primary-container border border-primary p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[12px] font-semibold text-on-primary-container tabular-nums">
                    Course #{rideCode}
                  </span>
                  <h3 className="text-[18px] font-bold text-on-primary-container">
                    {stage === 'approaching' &&
                      `${champion.name} est en approche (~${activeEstimate.etaMin} min)`}
                    {stage === 'in_progress' && 'Trajet en cours vers votre destination'}
                    {stage === 'completed' && 'Vous êtes arrivé à destination'}
                  </h3>
                  <p className="text-[13px] text-on-primary-container">
                    {effectiveFrom} → {effectiveTo} · {formatFcfa(activeEstimate.price)} ({payment})
                  </p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-success shrink-0" />
              </div>

              {/* Carte chauffeur KYC */}
              <div className="rounded-2xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] font-bold text-light-on-surface">{champion.name}</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-light-surface-container text-[12px] font-semibold text-success">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        KYC vérifié
                      </span>
                    </div>
                    <p className="text-[13px] text-light-on-surface-variant">{champion.vehicle}</p>
                  </div>
                  <div className="flex items-center gap-1 text-[13px] font-semibold text-light-on-surface tabular-nums shrink-0">
                    <Star className="w-4 h-4 text-primary fill-primary" />
                    <span>{champion.rating}</span>
                    <span className="text-light-on-surface-variant">({champion.trips})</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-light-outline-variant text-[12px] font-medium text-light-on-surface-variant tabular-nums">
                  <span>
                    Identifiant :{' '}
                    <strong className="text-light-on-surface">
                      {'chasuble' in champion ? champion.chasuble : champion.badge}
                    </strong>
                  </span>
                  <span>
                    Plaque : <strong className="text-light-on-surface">{champion.plate}</strong>
                  </span>
                </div>
              </div>

              {/* Lien de suivi navigateur & Bouton SOS */}
              <div className="flex flex-col gap-2.5">
                <div className="rounded-xl bg-light-surface border border-light-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-light-on-surface-variant truncate tabular-nums">
                    Suivi navigateur : <strong className="text-light-on-surface">{trackingUrl}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleCopyTracking}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface hover:bg-light-surface-container text-[13px] font-semibold text-light-on-surface flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4 text-success" />
                        <span>Lien de suivi copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Partager le suivi navigateur</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSosTriggered(true)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-danger text-on-danger hover:opacity-90 text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                  >
                    <Siren className="w-4 h-4" />
                    <span>Bouton SOS 24/7</span>
                  </button>
                </div>
              </div>

              {sosTriggered && (
                <div
                  role="status"
                  className="rounded-xl border border-danger bg-red-50 p-3.5 text-[13px] text-light-on-surface flex flex-col gap-1"
                >
                  <strong className="text-danger">Alerte SOS transmise au poste de supervision</strong>
                  <span>
                    L&apos;équipe sécurité de {city.name} suit votre course #{rideCode} en direct. Support
                    immédiat : {city.supportPhone}.
                  </span>
                </div>
              )}

              {/* Contrôles de simulation de trajet */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setStage('form')}
                  className="text-[13px] font-semibold text-light-on-surface-variant hover:text-light-on-surface cursor-pointer py-1.5"
                >
                  ← Modifier ou annuler
                </button>

                {stage !== 'completed' ? (
                  <button
                    type="button"
                    onClick={() =>
                      setStage(stage === 'approaching' ? 'in_progress' : 'completed')
                    }
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-secondary text-on-secondary hover:bg-fast-ink-700 text-[13px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {stage === 'approaching'
                      ? 'Simuler la prise en charge'
                      : 'Simuler l’arrivée à destination'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-on-primary hover:bg-primary-dark text-[13px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                  >
                    Terminer et fermer
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
