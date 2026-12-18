<script lang="ts">
  import { Search, Star } from 'lucide-svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime } from '$lib/types';

  let { data } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">Annuaire Clients</h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Historique passagers, portefeuilles Mobile Money et gestion des suspensions.
      </p>
    </div>
    <span class="text-[13px] font-semibold text-fast-ink-700 tabular-money">
      {data.rows.length} client{data.rows.length > 1 ? 's' : ''}
    </span>
  </div>

  <form
    method="GET"
    class="bg-white border border-neutral-200 rounded-xl p-4 flex flex-wrap items-center gap-3"
  >
    <div class="relative flex-1 min-w-[220px]">
      <Search class="w-4 h-4 text-fast-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="search"
        name="q"
        value={data.filters.q}
        placeholder="Nom ou téléphone (+229...)"
        class="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-neutral-300 text-[13px]"
      />
    </div>
    <select
      name="city"
      value={data.filters.city}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Toutes les villes</option>
      {#each data.cities as c}
        <option value={c.id}>{c.name}</option>
      {/each}
    </select>
    <button
      type="submit"
      class="min-h-[38px] px-4 py-1.5 rounded-lg bg-fast-ink-900 text-white text-[13px] font-semibold hover:bg-fast-ink-700 cursor-pointer"
    >
      Rechercher
    </button>
  </form>

  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-3 px-4">Client</th>
            <th class="py-3 px-4">Ville</th>
            <th class="py-3 px-4">Note</th>
            {#if data.canSeeWallets}
              <th class="py-3 px-4">Solde Wallet</th>
            {/if}
            <th class="py-3 px-4">Statut</th>
            <th class="py-3 px-4">Inscrit le</th>
            <th class="py-3 px-4 text-right">Fiche</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[14px]">
          {#if data.rows.length === 0}
            <tr>
              <td colspan={data.canSeeWallets ? 7 : 6} class="py-10 text-center text-[13px] text-fast-ink-700">
                Aucun client trouvé.
              </td>
            </tr>
          {:else}
            {#each data.rows as row}
              <tr class="hover:bg-neutral-50">
                <td class="py-3.5 px-4">
                  <div class="font-semibold text-fast-ink-900">{row.full_name || 'Client sans nom'}</div>
                  <div class="text-[12px] text-fast-ink-700 tabular-money">{row.phone}</div>
                </td>
                <td class="py-3.5 px-4 text-[13px] text-fast-ink-700">{row.city_name}</td>
                <td class="py-3.5 px-4 text-[13px] tabular-money">
                  <span class="inline-flex items-center gap-1 font-semibold">
                    <Star class="w-3.5 h-3.5 text-fast-amber-500 fill-fast-amber-500" />
                    {Number(row.rating_avg).toFixed(2)}
                  </span>
                </td>
                {#if data.canSeeWallets}
                  <td class="py-3.5 px-4 font-semibold text-fast-ink-900">
                    <Money amount={row.balance_xof} />
                  </td>
                {/if}
                <td class="py-3.5 px-4">
                  <StatusBadge status={row.is_active ? 'APPROVED' : 'SUSPENDED'} />
                </td>
                <td class="py-3.5 px-4 text-[12px] text-fast-ink-700 tabular-money">
                  {formatDateTime(row.created_at)}
                </td>
                <td class="py-3.5 px-4 text-right">
                  <a
                    href="/clients/{row.id}"
                    class="inline-flex items-center px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-50"
                  >
                    Ouvrir
                  </a>
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>
</div>
