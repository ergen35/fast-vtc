<script lang="ts">
  import { page } from '$app/stores';
  import { Menu, Siren } from 'lucide-svelte';

  interface Props {
    onOpenMobile: () => void;
    openSosCount?: number;
  }

  let { onOpenMobile, openSosCount = 0 }: Props = $props();

  const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
    { prefix: '/kyc', title: 'Validation KYC' },
    { prefix: '/drivers', title: 'Chauffeurs (Fast Champions)' },
    { prefix: '/clients', title: 'Annuaire Clients' },
    { prefix: '/rides', title: 'Courses & Inspecteur' },
    { prefix: '/finance', title: 'Finance, Portefeuilles & Tarifs' },
    { prefix: '/support', title: 'Qualité, Notations & Support' },
    { prefix: '/geo-marketing', title: 'Zones PostGIS, Repères & Promos' },
    { prefix: '/system', title: 'Équipe Admin & Audit Logs' }
  ];

  let currentTitle = $derived.by(() => {
    const path = $page.url.pathname;
    if (path === '/') return 'Supervision Live Ops';
    const found = ROUTE_TITLES.find((r) => path.startsWith(r.prefix));
    return found ? found.title : 'Administration';
  });
</script>

<header class="h-16 bg-white border-b border-neutral-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
  <div class="flex items-center gap-3 min-w-0">
    <button
      type="button"
      onclick={onOpenMobile}
      aria-label="Ouvrir le menu"
      class="p-2 rounded-lg text-fast-ink-700 hover:bg-neutral-100 lg:hidden cursor-pointer"
    >
      <Menu class="w-5 h-5" />
    </button>

    <div class="flex items-center gap-2 text-[14px] min-w-0 truncate">
      <a href="/" class="text-fast-ink-700 hover:text-fast-ink-900 font-medium whitespace-nowrap">
        Fast Admin
      </a>
      <span class="text-fast-ink-400" aria-hidden="true">/</span>
      <h1 class="font-semibold text-fast-ink-900 truncate">{currentTitle}</h1>
    </div>
  </div>

  <div class="flex items-center gap-3 shrink-0">
    {#if openSosCount > 0}
      <a
        href="/#sos-panel"
        class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-fast-red-600 text-white text-[13px] font-semibold whitespace-nowrap shrink-0 hover:bg-red-700 transition-colors"
      >
        <Siren class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span class="tabular-money">{openSosCount} alerte{openSosCount > 1 ? 's' : ''} SOS</span>
      </a>
    {/if}
  </div>
</header>
