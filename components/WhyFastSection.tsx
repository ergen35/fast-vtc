import { CreditCard, ShieldCheck, Siren, Tag } from 'lucide-react';

export default function WhyFastSection() {
  return (
    <section id="securite" className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 flex flex-col gap-8">
      <div className="flex flex-col gap-2 max-w-2xl">
        <h2 className="text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold tracking-[-0.25px] md:tracking-[-0.5px] text-light-on-surface text-balance">
          Pourquoi choisir Fast ?
        </h2>
        <p className="text-[16px] leading-[24px] text-light-on-surface-variant text-pretty">
          Des garanties concrètes pour chaque course, de jour comme de nuit.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col gap-3">
          <header className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Tag className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
                Tarifs transparents sans négociation
              </h3>
              <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Calcul clair prise en charge + distance
              </p>
            </div>
          </header>
          <p className="text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
            Le montant affiché en FCFA lors de la commande reste garanti à l&apos;arrivée, sans marchandage.
          </p>
        </article>

        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col gap-3">
          <header className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
                Chauffeurs vérifiés (KYC)
              </h3>
              <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Enrôlement physique en bureau local
              </p>
            </div>
          </header>
          <p className="text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
            Pièce d&apos;identité, permis, carte grise, assurance et n° de chasuble sont contrôlés avant toute
            activation.
          </p>
        </article>

        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col gap-3">
          <header className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <CreditCard className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
                Paiement local simplifié
              </h3>
              <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Mobile Money &amp; portefeuille intégré
              </p>
            </div>
          </header>
          <p className="text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
            Rechargez votre portefeuille ou payez directement via MTN MoMo, Moov Money, Wave et Orange Money.
          </p>
        </article>

        <article className="h-full bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 shadow-xs flex flex-col gap-3">
          <header className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-danger text-on-danger flex items-center justify-center shrink-0">
              <Siren className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[18px] leading-[24px] font-semibold text-light-on-surface">
                Bouton SOS &amp; suivi en direct
              </h3>
              <p className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Supervision 24/7 et lien de partage
              </p>
            </div>
          </header>
          <p className="text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
            Envoyez un lien de suivi navigateur à un proche sans qu&apos;il ait besoin d&apos;installer
            l&apos;application.
          </p>
        </article>
      </div>
    </section>
  );
}
