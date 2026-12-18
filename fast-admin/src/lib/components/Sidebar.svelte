<script lang="ts">
  import { page } from '$app/stores';
  import {
    Activity,
    BadgeCheck,
    Bike,
    CarTaxiFront,
    CreditCard,
    LifeBuoy,
    LogOut,
    MapPin,
    Shield,
    Users,
    X
  } from 'lucide-svelte';
  import { canAccessModule, ROLE_LABELS, type AdminModule, type AdminProfile } from '$lib/types';

  interface Props {
    admin: AdminProfile;
    openMobile?: boolean;
    onCloseMobile?: () => void;
    pendingKycCount?: number;
    openSosCount?: number;
    pendingWithdrawalsCount?: number;
  }

  let {
    admin,
    openMobile = false,
    onCloseMobile,
    pendingKycCount = 0,
    openSosCount = 0,
    pendingWithdrawalsCount = 0
  }: Props = $props();

  interface NavItem {
    href: string;
    label: string;
    module: AdminModule;
    icon: typeof Activity;
    count?: number;
    urgent?: boolean;
  }

  let navItems = $derived.by(() => {
    const items: NavItem[] = [
      {
        href: '/',
        label: 'Live Ops & SOS',
        module: 'live-ops',
        icon: Activity,
        count: openSosCount,
        urgent: openSosCount > 0
      },
      {
        href: '/kyc',
        label: 'File KYC',
        module: 'kyc',
        icon: BadgeCheck,
        count: pendingKycCount
      },
      {
        href: '/drivers',
        label: 'Chauffeurs',
        module: 'drivers',
        icon: Bike
      },
      {
        href: '/clients',
        label: 'Clients',
        module: 'clients',
        icon: Users
      },
      {
        href: '/rides',
        label: 'Courses',
        module: 'rides',
        icon: CarTaxiFront
      },
      {
        href: '/finance',
        label: 'Finance & Tarifs',
        module: 'finance',
        icon: CreditCard,
        count: pendingWithdrawalsCount
      },
      {
        href: '/support',
        label: 'Qualité & Litiges',
        module: 'support',
        icon: LifeBuoy
      },
      {
        href: '/geo-marketing',
        label: 'Zones & Repères',
        module: 'geo-marketing',
        icon: MapPin
      },
      {
        href: '/system',
        label: 'Équipe & Audit',
        module: 'system',
        icon: Shield
      }
    ];
    return items.filter((item) => canAccessModule(admin.role, item.module));
  });

  function isActive(href: string, currentPath: string): boolean {
    if (href === '/') return currentPath === '/';
    return currentPath === href || currentPath.startsWith(href + '/');
  }
</script>

{#if openMobile}
  <button
    type="button"
    aria-label="Fermer le menu"
    onclick={onCloseMobile}
    class="fixed inset-0 z-40 bg-black/40 lg:hidden"
  ></button>
{/if}

<aside
  class="fixed inset-y-0 left-0 z-50 w-[260px] bg-white border-r border-neutral-200 flex flex-col transition-transform duration-150 lg:static lg:translate-x-0 {openMobile
    ? 'translate-x-0'
    : '-translate-x-full'}"
>
  <div class="h-16 px-5 border-b border-neutral-200 flex items-center justify-between">
    <a href="/" class="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        class="w-8 h-8 rounded-lg bg-fast-amber-500 text-fast-ink-900 font-bold text-[16px] flex items-center justify-center"
      >
        F
      </span>
      <span class="text-[17px] font-bold tracking-tight text-fast-ink-900">Fast Admin</span>
    </a>

    <button
      type="button"
      onclick={onCloseMobile}
      aria-label="Fermer la navigation"
      class="p-1.5 rounded-lg text-fast-ink-700 hover:bg-neutral-100 lg:hidden"
    >
      <X class="w-5 h-5" />
    </button>
  </div>

  <nav aria-label="Navigation principale" class="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
    {#each navItems as item}
      {@const active = isActive(item.href, $page.url.pathname)}
      {@const Icon = item.icon}
      <a
        href={item.href}
        onclick={onCloseMobile}
        class="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors whitespace-nowrap {active
          ? 'bg-fast-amber-100 text-fast-ink-900 font-semibold'
          : 'text-fast-ink-700 hover:bg-neutral-100 hover:text-fast-ink-900'}"
      >
        <span class="flex items-center gap-2.5 min-w-0">
          <Icon
            class="w-4 h-4 shrink-0 {active ? 'text-fast-amber-700' : 'text-fast-ink-400'}"
            aria-hidden="true"
          />
          <span class="truncate">{item.label}</span>
        </span>
        {#if item.count && item.count > 0}
          <span
            class="tabular-money text-[12px] font-semibold px-1.5 py-0.5 rounded {item.urgent
              ? 'bg-fast-red-600 text-white'
              : 'bg-neutral-200 text-fast-ink-900'}"
          >
            {item.count}
          </span>
        {/if}
      </a>
    {/each}
  </nav>

  <div class="p-4 border-t border-neutral-200 flex flex-col gap-3">
    <div class="flex flex-col">
      <span class="text-[13px] font-semibold text-fast-ink-900 truncate">
        {admin.full_name || admin.phone}
      </span>
      <span class="text-[12px] text-fast-ink-700 truncate">
        {ROLE_LABELS[admin.role]}
      </span>
    </div>

    <form method="POST" action="/logout">
      <button
        type="submit"
        class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-neutral-200 text-[13px] font-semibold text-fast-ink-700 hover:bg-neutral-50 hover:text-fast-ink-900 transition-colors cursor-pointer whitespace-nowrap"
      >
        <LogOut class="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Déconnexion</span>
      </button>
    </form>
  </div>
</aside>
