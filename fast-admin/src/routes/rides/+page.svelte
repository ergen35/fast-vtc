<script lang="ts">
  import { Search } from 'lucide-svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">Historique des courses</h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Suivi de facturation, tracés GPS, commissions et interventions opérationnelles.
      </p>
    </div>
    <span class="text-[13px] font-semibold text-fast-ink-700 tabular-money">
      {data.rows.length} course{data.rows.length > 1 ? 's' : ''}
    </span>
  </div>

  <form
    method="GET"
    class="bg-white border border-neutral-200 rounded-xl p-4 flex flex-wrap items-center gap-3"
  >
    <div class="relative flex-1 min-w-[200px]">
      <Search class="w-4 h-4 text-fast-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="search"
        name="q"
        value={data.filters.q}
        placeholder="ID course, adresse, client, chauffeur..."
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

    <select
      name="vehicle"
      value={data.filters.vehicle}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Tous véhicules</option>
      <option value="ZEM">Fast Zem</option>
      <option value="TAXI_STANDARD">Fast Taxi</option>
      <option value="TAXI_COMFORT">Fast Confort</option>
    </select>

    <select
      name="status"
      value={data.filters.status}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Tous statuts</option>
      <option value="SEARCHING">En recherche</option>
      <option value="IN_PROGRESS">En cours</option>
      <option value="COMPLETED">Terminée</option>
      <option value="CANCELLED_BY_CLIENT">Annulée client</option>
      <option value="CANCELLED_BY_DRIVER">Annulée chauffeur</option>
      <option value="CANCELLED_BY_ADMIN">Annulée admin</option>
      <option value="NO_DRIVER_FOUND">Sans chauffeur</option>
    </select>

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
            <th class="py-3 px-4">Date</th>
            <th class="py-3 px-4">Client / Chauffeur</th>
            <th class="py-3 px-4">Trajet</th>
            <th class="py-3 px-4">Statut</th>
            <th class="py-3 px-4">Tarif & Commission</th>
            <th class="py-3 px-4 text-right">Inspecter</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[14px]">
          {#if data.rows.length === 0}
            <tr>
              <td colspan="6" class="py-10 text-center text-[13px] text-fast-ink-700">
                Aucune course trouvée.
              </td>
            </tr>
          {:else}
            {#each data.rows as row}
              <tr class="hover:bg-neutral-50">
                <td class="py-3.5 px-4">
                  <div class="text-[12px] text-fast-ink-900 tabular-money font-medium">
                    {formatDateTime(row.requested_at)}
                  </div>
                  <div class="text-[11px] text-fast-ink-700">
                    {row.city_name} · {vehicleLabel(row.vehicle_type)}
                  </div>
                </td>
                <td class="py-3.5 px-4 text-[13px]">
                  <div class="font-semibold text-fast-ink-900">{row.client_name}</div>
                  <div class="text-fast-ink-700 text-[12px]">Chauffeur : {row.driver_name}</div>
                </td>
                <td class="py-3.5 px-4 text-[13px] max-w-[280px] truncate">
                  {row.pickup_address} -> {row.dropoff_address}
                </td>
                <td class="py-3.5 px-4">
                  <StatusBadge status={row.status} />
                </td>
                <td class="py-3.5 px-4 text-[13px]">
                  <div class="font-semibold text-fast-ink-900">
                    <Money amount={row.final_fare_xof ?? row.estimated_fare_xof} />
                    <span class="text-[11px] font-normal text-fast-ink-700"> · {row.payment_method}</span>
                  </div>
                  {#if row.commission_xof !== null}
                    <div class="text-[11px] text-fast-emerald-600">
                      Comm. <Money amount={row.commission_xof} />
                    </div>
                  {/if}
                </td>
                <td class="py-3.5 px-4 text-right">
                  <a
                    href="/rides/{row.id}"
                    class="inline-flex items-center px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-50"
                  >
                    Inspecter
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
