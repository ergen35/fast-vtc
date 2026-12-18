<script lang="ts">
  import { goto } from '$app/navigation';
  import { BadgeCheck, FileWarning } from 'lucide-svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data } = $props();

  function updateFilter(key: 'status' | 'city' | 'vehicle', value: string) {
    const params = new URLSearchParams();
    const next = { ...data.filters, [key]: value };
    if (next.status) params.set('status', next.status);
    if (next.city) params.set('city', next.city);
    if (next.vehicle) params.set('vehicle', next.vehicle);
    goto(`/kyc?${params.toString()}`);
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">File de validation KYC</h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Vérification des pièces d'identité, permis, cartes grises et chasubles Zem.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2 text-[13px]">
      <button
        type="button"
        onclick={() => updateFilter('status', 'PENDING')}
        class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap {data.filters.status === 'PENDING'
          ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
          : 'bg-white border-neutral-200 text-fast-ink-700 hover:bg-neutral-50'}"
      >
        En attente ({data.counts.PENDING})
      </button>
      <button
        type="button"
        onclick={() => updateFilter('status', 'REJECTED_PARTIAL')}
        class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap {data.filters.status === 'REJECTED_PARTIAL'
          ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
          : 'bg-white border-neutral-200 text-fast-ink-700 hover:bg-neutral-50'}"
      >
        Rejets partiels ({data.counts.REJECTED_PARTIAL})
      </button>
      <button
        type="button"
        onclick={() => updateFilter('status', 'DRAFT')}
        class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap {data.filters.status === 'DRAFT'
          ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
          : 'bg-white border-neutral-200 text-fast-ink-700 hover:bg-neutral-50'}"
      >
        Brouillons ({data.counts.DRAFT})
      </button>
      <button
        type="button"
        onclick={() => updateFilter('status', 'APPROVED')}
        class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap {data.filters.status === 'APPROVED'
          ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
          : 'bg-white border-neutral-200 text-fast-ink-700 hover:bg-neutral-50'}"
      >
        Validés ({data.counts.APPROVED})
      </button>
    </div>
  </div>

  <!-- Filtres secondaires -->
  <div class="bg-white border border-neutral-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
    <select
      aria-label="Filtrer par ville"
      value={data.filters.city}
      onchange={(e) => updateFilter('city', (e.currentTarget as HTMLSelectElement).value)}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Toutes les villes</option>
      {#each data.cities as c}
        <option value={c.id}>{c.name} ({c.country_code})</option>
      {/each}
    </select>

    <select
      aria-label="Filtrer par catégorie de véhicule"
      value={data.filters.vehicle}
      onchange={(e) => updateFilter('vehicle', (e.currentTarget as HTMLSelectElement).value)}
      class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
    >
      <option value="">Tous les véhicules</option>
      <option value="ZEM">Fast Zem</option>
      <option value="TAXI_STANDARD">Fast Taxi</option>
      <option value="TAXI_COMFORT">Fast Confort</option>
    </select>
  </div>

  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-3 px-4">Chauffeur</th>
            <th class="py-3 px-4">Ville</th>
            <th class="py-3 px-4">Catégorie & Plaque</th>
            <th class="py-3 px-4">Pièces</th>
            <th class="py-3 px-4">Statut KYC</th>
            <th class="py-3 px-4">Soumis le</th>
            <th class="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[14px]">
          {#if data.rows.length === 0}
            <tr>
              <td colspan="7" class="py-10 text-center text-fast-ink-700 text-[13px]">
                Aucun dossier KYC correspondant à ces filtres.
              </td>
            </tr>
          {:else}
            {#each data.rows as row}
              <tr class="hover:bg-neutral-50">
                <td class="py-3.5 px-4">
                  <div class="font-semibold text-fast-ink-900">{row.full_name}</div>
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
                      · Chasuble {row.zem_vest_number}
                    {/if}
                  </div>
                </td>
                <td class="py-3.5 px-4 text-[13px] tabular-money">
                  <span class="font-semibold text-fast-ink-900">{row.doc_total}</span> pièces
                  {#if row.doc_pending > 0}
                    <span class="text-fast-orange-500"> · {row.doc_pending} à vérifier</span>
                  {/if}
                  {#if row.doc_rejected > 0}
                    <span class="text-fast-red-600 inline-flex items-center gap-1 ml-1">
                      <FileWarning class="w-3.5 h-3.5" /> {row.doc_rejected} rejetée(s)
                    </span>
                  {/if}
                </td>
                <td class="py-3.5 px-4">
                  <StatusBadge status={row.kyc_status} />
                </td>
                <td class="py-3.5 px-4 text-[12px] text-fast-ink-700 tabular-money">
                  {formatDateTime(row.updated_at)}
                </td>
                <td class="py-3.5 px-4 text-right">
                  <a
                    href="/kyc/{row.user_id}"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fast-amber-500 text-fast-ink-900 text-[13px] font-semibold hover:bg-fast-amber-700 whitespace-nowrap"
                  >
                    <BadgeCheck class="w-4 h-4" />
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
