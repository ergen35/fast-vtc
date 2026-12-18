<script lang="ts">
  import { AlertTriangle, Search, Star } from 'lucide-svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { vehicleLabel } from '$lib/types';

  let { data } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
        Annuaire Chauffeurs (Fast Champions)
      </h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Suivi opérationnel, plafonds de dette Zem/Taxi, expiration de documents et suspensions.
      </p>
    </div>
    <span class="text-[13px] font-semibold text-fast-ink-700 tabular-money">
      {data.rows.length} chauffeur{data.rows.length > 1 ? 's' : ''} affiché{data.rows.length > 1 ? 's' : ''}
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
        placeholder="Nom, téléphone, plaque, n° chasuble..."
        class="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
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

    <select
      name="status"
      value={data.filters.status}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Tous statuts KYC</option>
      <option value="APPROVED">Validé</option>
      <option value="PENDING">En attente</option>
      <option value="REJECTED_PARTIAL">Rejet partiel</option>
      <option value="SUSPENDED">Suspendu</option>
    </select>

    <label class="inline-flex items-center gap-1.5 text-[13px] font-medium text-fast-ink-700 cursor-pointer">
      <input type="checkbox" name="online" value="1" checked={data.filters.online} class="accent-fast-amber-500" />
      En ligne
    </label>

    <label class="inline-flex items-center gap-1.5 text-[13px] font-medium text-fast-ink-700 cursor-pointer">
      <input type="checkbox" name="blocked" value="1" checked={data.filters.blocked} class="accent-fast-red-600" />
      Bloqués commission
    </label>

    <button
      type="submit"
      class="min-h-[38px] px-4 py-1.5 rounded-lg bg-fast-ink-900 text-white text-[13px] font-semibold hover:bg-fast-ink-700 cursor-pointer"
    >
      Filtrer
    </button>
  </form>

  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-3 px-4">Chauffeur</th>
            <th class="py-3 px-4">Ville</th>
            <th class="py-3 px-4">Véhicule</th>
            <th class="py-3 px-4">Note</th>
            <th class="py-3 px-4">Statut</th>
            {#if data.canSeeWallets}
              <th class="py-3 px-4">Solde / Plafond</th>
            {/if}
            <th class="py-3 px-4 text-right">Détail</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[14px]">
          {#if data.rows.length === 0}
            <tr>
              <td colspan={data.canSeeWallets ? 7 : 6} class="py-10 text-center text-[13px] text-fast-ink-700">
                Aucun chauffeur trouvé.
              </td>
            </tr>
          {:else}
            {#each data.rows as row}
              <tr class="hover:bg-neutral-50">
                <td class="py-3.5 px-4">
                  <div class="flex items-center gap-2">
                    <span class="font-semibold text-fast-ink-900">{row.full_name}</span>
                    {#if row.has_expiring_doc}
                      <span
                        title="Document expiré ou proche de l'expiration"
                        class="text-fast-orange-500 inline-flex items-center"
                      >
                        <AlertTriangle class="w-3.5 h-3.5" />
                      </span>
                    {/if}
                  </div>
                  <div class="text-[12px] text-fast-ink-700 tabular-money">{row.phone}</div>
                </td>
                <td class="py-3.5 px-4 text-[13px] text-fast-ink-700">{row.city_name}</td>
                <td class="py-3.5 px-4">
                  <div class="text-[13px] font-medium text-fast-ink-900">
                    {vehicleLabel(row.active_vehicle_type)}
                  </div>
                  <div class="text-[12px] text-fast-ink-700 tabular-money">
                    {row.plate_number}
                    {#if row.zem_vest_number}
                      · {row.zem_vest_number}
                    {/if}
                  </div>
                </td>
                <td class="py-3.5 px-4 text-[13px] tabular-money">
                  <span class="inline-flex items-center gap-1 font-semibold text-fast-ink-900">
                    <Star class="w-3.5 h-3.5 text-fast-amber-500 fill-fast-amber-500" />
                    {row.rating_avg.toFixed(2)}
                  </span>
                  <span class="text-fast-ink-400 text-[12px]">({row.rating_count})</span>
                </td>
                <td class="py-3.5 px-4">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={row.kyc_status} />
                    <StatusBadge status={row.is_online ? 'ONLINE' : 'OFFLINE'} />
                    {#if row.commission_blocked}
                      <span class="text-[11px] font-semibold text-fast-red-600">Bloqué dette</span>
                    {/if}
                  </div>
                </td>
                {#if data.canSeeWallets}
                  <td class="py-3.5 px-4 text-[13px]">
                    {#if row.balance_xof !== null}
                      <div class="font-semibold {row.balance_xof < 0 ? 'text-fast-red-600' : 'text-fast-ink-900'}">
                        <Money amount={row.balance_xof} signed />
                      </div>
                      <div class="text-[11px] text-fast-ink-700 tabular-money">
                        Seuil <Money amount={row.credit_limit_xof} />
                      </div>
                    {:else}
                      —
                    {/if}
                  </td>
                {/if}
                <td class="py-3.5 px-4 text-right">
                  <a
                    href="/drivers/{row.user_id}"
                    class="inline-flex items-center px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-50 whitespace-nowrap"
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
