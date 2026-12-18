<script lang="ts">
  import { enhance } from '$app/forms';
  import { CheckCircle2, Download, Send, SlidersHorizontal } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data, form } = $props();

  let selectedWithdrawalIds = $state<string[]>([]);
  let directDriverId = $state('');
  let directPhone = $state('');

  function toggleWd(id: string) {
    if (selectedWithdrawalIds.includes(id)) {
      selectedWithdrawalIds = selectedWithdrawalIds.filter((x) => x !== id);
    } else {
      selectedWithdrawalIds = [...selectedWithdrawalIds, id];
    }
  }

  function onSelectDirectDriver(e: Event) {
    const id = (e.currentTarget as HTMLSelectElement).value;
    directDriverId = id;
    const found = data.approvedDrivers.find((d) => d.user_id === id);
    if (found?.phone) directPhone = found.phone;
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
        Finance, Retraits & Tarifs
      </h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Décaissements Mobile Money, réconciliation top-ups, grilles tarifaires et exports comptables.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <a
        href="/finance/export?kind=rides"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-50"
      >
        <Download class="w-4 h-4" />
        CSV Courses
      </a>
      <a
        href="/finance/export?kind=withdrawals"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-50"
      >
        <Download class="w-4 h-4" />
        CSV Retraits
      </a>
    </div>
  </div>

  {#if form?.error}
    <div class="p-3.5 rounded-lg bg-red-50 border border-red-200 text-[13px] text-fast-red-600">
      {form.error}
    </div>
  {/if}
  {#if form?.success && form?.message}
    <div class="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[13px] text-fast-emerald-600">
      {form.message}
    </div>
  {/if}

  <!-- File des retraits + Virement direct -->
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div class="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
        <h3 class="text-[15px] font-bold text-fast-ink-900">
          Demandes de retrait chauffeurs ({data.withdrawals.length})
        </h3>
        <form method="POST" action="?/approveWithdrawals" use:enhance>
          {#each selectedWithdrawalIds as wid}
            <input type="hidden" name="withdrawal_ids" value={wid} />
          {/each}
          <Button type="submit" variant="primary" size="sm" disabled={selectedWithdrawalIds.length === 0}>
            <CheckCircle2 class="w-4 h-4" />
            Valider le lot ({selectedWithdrawalIds.length})
          </Button>
        </form>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
              <th class="py-2.5 px-3 w-8"></th>
              <th class="py-2.5 px-4">Chauffeur</th>
              <th class="py-2.5 px-4">Montant</th>
              <th class="py-2.5 px-4">Opérateur & N°</th>
              <th class="py-2.5 px-4">Statut</th>
              <th class="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-200 text-[13px]">
            {#if data.withdrawals.length === 0}
              <tr>
                <td colspan="6" class="py-8 text-center text-fast-ink-700">
                  Aucune demande de retrait enregistrée.
                </td>
              </tr>
            {:else}
              {#each data.withdrawals as w}
                {@const isPending = w.status === 'PENDING' || w.status === 'PROCESSING'}
                <tr class="hover:bg-neutral-50">
                  <td class="py-3 px-3">
                    {#if isPending}
                      <input
                        type="checkbox"
                        checked={selectedWithdrawalIds.includes(w.id)}
                        onchange={() => toggleWd(w.id)}
                        class="w-4 h-4 accent-fast-amber-500"
                      />
                    {/if}
                  </td>
                  <td class="py-3 px-4">
                    <div class="font-semibold text-fast-ink-900">{w.driver_name}</div>
                    <div class="text-[11px] text-fast-ink-700 tabular-money">{formatDateTime(w.created_at)}</div>
                  </td>
                  <td class="py-3 px-4 font-semibold text-fast-ink-900">
                    <Money amount={w.amount_xof} />
                  </td>
                  <td class="py-3 px-4 tabular-money">
                    <div>{w.provider}</div>
                    <div class="text-[12px] text-fast-ink-700">{w.destination_phone}</div>
                  </td>
                  <td class="py-3 px-4">
                    <StatusBadge status={w.status} />
                  </td>
                  <td class="py-3 px-4 text-right">
                    {#if isPending}
                      <form method="POST" action="?/rejectWithdrawal" use:enhance class="inline">
                        <input type="hidden" name="withdrawal_id" value={w.id} />
                        <input type="hidden" name="reason" value="Rejeté en validation manuelle" />
                        <button
                          type="submit"
                          class="text-[12px] font-semibold text-fast-red-600 hover:underline cursor-pointer"
                        >
                          Rejeter
                        </button>
                      </form>
                    {:else}
                      <span class="text-[11px] text-fast-ink-400 tabular-money">{w.external_ref ?? '—'}</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Exécution directe via Edge Function process-driver-withdrawal -->
    <form
      method="POST"
      action="?/directPayout"
      use:enhance
      class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3.5 h-fit"
    >
      <div class="flex items-center gap-2">
        <Send class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Décaissement direct chauffeur</h3>
      </div>
      <p class="text-[12px] text-fast-ink-700">
        Déclenche l'Edge Function <code>process-driver-withdrawal</code> avec vérification KYC et solde disponible.
      </p>

      <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
        Chauffeur approuvé
        <select
          name="driver_id"
          required
          value={directDriverId}
          onchange={onSelectDirectDriver}
          class="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
        >
          <option value="">Choisir un chauffeur...</option>
          {#each data.approvedDrivers as d}
            <option value={d.user_id}>{d.label}</option>
          {/each}
        </select>
      </label>

      <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
        Opérateur Mobile Money
        <select
          name="provider"
          class="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
        >
          <option value="MTN_MOMO">MTN MoMo</option>
          <option value="MOOV_MONEY">Moov Money</option>
          <option value="WAVE">Wave</option>
          <option value="ORANGE_MONEY">Orange Money</option>
          <option value="CELTIIS_CASH">Celtiis Cash</option>
        </select>
      </label>

      <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
        Numéro destinataire
        <input
          type="tel"
          name="destination_phone"
          bind:value={directPhone}
          required
          placeholder="+22997000000"
          class="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-300 tabular-money text-[13px]"
        />
      </label>

      <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
        Montant (FCFA, min 500)
        <input
          type="number"
          name="amount_xof"
          min="500"
          max="500000"
          step="100"
          required
          placeholder="5000"
          class="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-300 tabular-money text-[13px]"
        />
      </label>

      <Button type="submit" variant="primary" class="w-full">
        Exécuter le virement
      </Button>
    </form>
  </div>

  <!-- Réconciliation Top-Ups Mobile Money -->
  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
      <h3 class="text-[15px] font-bold text-fast-ink-900">Réconciliation Recharges Mobile Money</h3>
      <form method="GET" class="flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="ref"
          value={data.filters.ref}
          placeholder="Réf externe ou tél..."
          class="min-h-[36px] px-3 py-1 rounded-lg border border-neutral-300 text-[13px]"
        />
        <select name="provider" value={data.filters.provider} class="min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-300 text-[13px] bg-white">
          <option value="">Tous opérateurs</option>
          <option value="MTN_MOMO">MTN MoMo</option>
          <option value="MOOV_MONEY">Moov Money</option>
          <option value="WAVE">Wave</option>
          <option value="ORANGE_MONEY">Orange Money</option>
          <option value="CELTIIS_CASH">Celtiis Cash</option>
        </select>
        <select name="tx_status" value={data.filters.tx_status} class="min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-300 text-[13px] bg-white">
          <option value="">Tous statuts</option>
          <option value="COMPLETED">Terminé</option>
          <option value="PENDING">En attente</option>
          <option value="FAILED">Échoué</option>
        </select>
        <button type="submit" class="min-h-[36px] px-3 py-1 rounded-lg bg-fast-ink-900 text-white text-[13px] font-semibold cursor-pointer">
          Filtrer
        </button>
      </form>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-2.5 px-4">Date</th>
            <th class="py-2.5 px-4">Opérateur</th>
            <th class="py-2.5 px-4">Téléphone</th>
            <th class="py-2.5 px-4">Référence externe</th>
            <th class="py-2.5 px-4">Montant</th>
            <th class="py-2.5 px-4">Statut</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[13px]">
          {#if data.topups.length === 0}
            <tr>
              <td colspan="6" class="py-8 text-center text-fast-ink-700">Aucune recharge correspondante.</td>
            </tr>
          {:else}
            {#each data.topups as tx}
              <tr>
                <td class="py-3 px-4 tabular-money text-fast-ink-700">{formatDateTime(tx.created_at)}</td>
                <td class="py-3 px-4 font-medium">{tx.provider || '—'}</td>
                <td class="py-3 px-4 tabular-money">{tx.phone_number || '—'}</td>
                <td class="py-3 px-4 tabular-money text-fast-ink-700">{tx.external_ref || '—'}</td>
                <td class="py-3 px-4 font-semibold text-fast-emerald-600"><Money amount={tx.amount_xof} signed /></td>
                <td class="py-3 px-4"><StatusBadge status={tx.status} /></td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Grilles tarifaires Ville x Véhicule -->
  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
      <SlidersHorizontal class="w-4 h-4 text-fast-amber-700" />
      <h3 class="text-[15px] font-bold text-fast-ink-900">
        Éditeur de grilles tarifaires (Ville × Catégorie)
      </h3>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-2.5 px-4">Ville / Catégorie</th>
            <th class="py-2.5 px-3">Base (FCFA)</th>
            <th class="py-2.5 px-3">/ km</th>
            <th class="py-2.5 px-3">/ min</th>
            <th class="py-2.5 px-3">Min course</th>
            <th class="py-2.5 px-3">Comm. %</th>
            <th class="py-2.5 px-3">Plafond dette</th>
            <th class="py-2.5 px-4 text-right">Enregistrer</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[13px]">
          {#each data.pricingRules as rule}
            <tr>
              <td class="py-3 px-4">
                <div class="font-semibold text-fast-ink-900">{rule.city_name}</div>
                <div class="text-[12px] text-fast-ink-700">{vehicleLabel(rule.vehicle_type)}</div>
              </td>
              <td colspan="7" class="p-0">
                <form method="POST" action="?/updatePricingRule" use:enhance class="grid grid-cols-7 items-center gap-2 px-3 py-2.5">
                  <input type="hidden" name="rule_id" value={rule.id} />
                  <input type="number" name="base_fare_xof" value={rule.base_fare_xof} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <input type="number" name="per_km_xof" value={rule.per_km_xof} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <input type="number" name="per_minute_xof" value={rule.per_minute_xof} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <input type="number" name="min_fare_xof" value={rule.min_fare_xof} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <input type="number" step="0.5" name="commission_rate_pct" value={rule.commission_rate_pct} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <input type="number" name="driver_credit_limit_xof" value={rule.driver_credit_limit_xof} class="min-h-[34px] px-2 rounded border border-neutral-300 tabular-money w-full" />
                  <div class="text-right">
                    <Button type="submit" variant="secondary" size="sm">Enregistrer</Button>
                  </div>
                </form>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  {#if data.surgeZones.length > 0}
    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
      <h3 class="text-[15px] font-bold text-fast-ink-900">Zones Surge (Majoration dynamique)</h3>
      <div class="divide-y divide-neutral-200">
        {#each data.surgeZones as z}
          <form method="POST" action="?/updateSurge" use:enhance class="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
            <input type="hidden" name="zone_id" value={z.id} />
            <div class="text-[13px]">
              <span class="font-semibold text-fast-ink-900">{z.name}</span>
              <span class="text-fast-ink-700"> · {z.city_name}</span>
            </div>
            <div class="flex items-center gap-3">
              <label class="text-[13px] flex items-center gap-1.5">
                Multiplicateur
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="3"
                  name="surge_multiplier"
                  value={z.surge_multiplier}
                  class="w-20 min-h-[34px] px-2 rounded border border-neutral-300 tabular-money"
                />
              </label>
              <label class="text-[13px] flex items-center gap-1.5">
                <input type="checkbox" name="is_active" checked={z.is_active} class="accent-fast-amber-500" />
                Active
              </label>
              <Button type="submit" variant="ghost" size="sm">Appliquer</Button>
            </div>
          </form>
        {/each}
      </div>
    </div>
  {/if}
</div>
