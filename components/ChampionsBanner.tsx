'use client';

interface ChampionsBannerProps {
  onOpenChampions: () => void;
}

export default function ChampionsBanner({ onOpenChampions }: ChampionsBannerProps) {
  return (
    <section id="champions" className="max-w-7xl mx-auto px-4 md:px-6 pb-12 md:pb-16">
      <div className="bg-secondary text-on-secondary rounded-3xl p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 flex flex-col gap-3">
          <span className="inline-flex items-center px-3 py-1 rounded-md bg-primary-container text-on-primary-container w-fit text-[12px] leading-[16px] font-semibold">
            Fast Champions · Zem &amp; Taxi
          </span>
          <h2 className="text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold tracking-[-0.25px] md:tracking-[-0.5px] text-on-secondary text-balance">
            Roulez avec Fast et augmentez vos revenus quotidiens.
          </h2>
          <p className="text-[16px] leading-[24px] text-dark-on-surface-variant text-pretty max-w-prose">
            Horaires libres, courses régulières sans maraude à vide, primes de performance et retraits rapides
            vers votre compte Mobile Money.
          </p>
        </div>

        <div className="lg:col-span-4 flex lg:justify-end">
          <button
            type="button"
            onClick={onOpenChampions}
            className="inline-flex items-center justify-center min-h-[52px] px-8 py-3 rounded-xl bg-primary text-on-primary hover:bg-primary-dark active:scale-[0.98] transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-secondary"
          >
            <span className="text-[14px] leading-[20px] font-semibold">Devenir Fast Champion</span>
          </button>
        </div>
      </div>
    </section>
  );
}
