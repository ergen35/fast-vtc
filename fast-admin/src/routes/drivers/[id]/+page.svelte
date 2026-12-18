<script lang="ts">
  import { enhance } from '$app/forms';
  import { AlertTriangle, ArrowLeft, BadgeCheck, Ban, CheckCircle2, Star } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data, form } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <a
        href="/drivers"
        class="p-2 rounded-lg border border-neutral-200 bg-white text-fast-ink-700 hover:bg-neutral-50"
        aria-label="Retour aux chauffeurs"
      >
        <ArrowLeft class="w-4 h-4" />
      </a>
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
            {data.driver.full_name}
          </h2>
          <StatusBadge status={data.driver.kyc_status} />
          <StatusBadge status={data.driver.is_online ? 'ONLINE' : 'OFFLINE'} />
        </div>
        <p class="text-[13px] text-fast-ink-700 mt-0.5 tabular-money">
          {data.driver.phone} · {data.driver.city_name} · Note {data.driver.rating_avg.toFixed(2)} ({data.driver.rating_count})
        </p>
      </div>
    </div>

    <a
      href="/kyc/{data.driver.user_id}"
      class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-fast-amber-500 text-fast-ink-900 text-[13px] font-semibold hover:bg-fast-amber-700"
    >
      <BadgeCheck class="w-4 h-4" />
      Ouvrir dossier KYC
    </a>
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

  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1">
      <span class="text-[13px] text-fast-ink-700">Note moyenne</span>
      <span class="text-[24px] font-bold tabular-money inline-flex items-center gap-1.5">
        <Star class="w-5 h-5 text-fast-amber-500 fill-fast-amber-500" />
        {data.driver.rating_avg.toFixed(2)} / 5
      </span>
      <span class="text-[12px] text-fast-ink-700">{data.driver.rating_count} évaluations</span>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1">
      <span class="text-[13px] text-fast-ink-700">Portefeuille & Dette</span>
      {#if data.canSeeWallets && data.wallet}
        <span class="text-[24px] font-bold {data.wallet.balance_xof < 0 ? 'text-fast-red-600' : 'text-fast-ink-900'}">
          <Money amount={data.wallet.balance_xof} signed />
        </span>
        <span class="text-[12px] text-fast-ink-700">
          Plafond autorisé : <Money amount={data.wallet.credit_limit_xof} />
        </span>
      {:else}
        <span class="text-[16px] font-bold text-fast-ink-900">
          {data.driver.commission_blocked ? 'Bloqué (plafond atteint)' : 'En règle'}
        </span>
        <span class="text-[12px] text-fast-ink-700">Montants réservés au rôle Finance</span>
      {/if}
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1">
      <span class="text-[13px] text-fast-ink-700">État du compte</span>
      <span class="text-[20px] font-bold text-fast-ink-900">
        {data.driver.is_active ? 'Profil actif' : 'Profil banni'}
      </span>
      <span class="text-[12px] text-fast-ink-700 tabular-money">
        Inscrit le {formatDateTime(data.driver.created_at)}
      </span>
    </div>
  </div>

  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 flex flex-col gap-6">
      <!-- Historique des courses récentes -->
      <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div class="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h3 class="text-[15px] font-bold text-fast-ink-900">Dernières courses ({data.rides.length})</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
                <th class="py-2.5 px-4">Date</th>
                <th class="py-2.5 px-4">Trajet</th>
                <th class="py-2.5 px-4">Statut</th>
                <th class="py-2.5 px-4">Net chauffeur</th>
                <th class="py-2.5 px-4 text-right">Course</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-200 text-[13px]">
              {#if data.rides.length === 0}
                <tr>
                  <td colspan="5" class="py-8 text-center text-fast-ink-700">Aucune course enregistrée.</td>
                </tr>
              {:else}
                {#each data.rides as ride}
                  <tr class="hover:bg-neutral-50">
                    <td class="py-3 px-4 tabular-money text-fast-ink-700">{formatDateTime(ride.requested_at)}</td>
                    <td class="py-3 px-4 max-w-[260px] truncate">{ride.pickup_address} -> {ride.dropoff_address}</td>
                    <td class="py-3 px-4"><StatusBadge status={ride.status} /></td>
                    <td class="py-3 px-4 font-semibold">
                      <Money amount={ride.driver_net_xof ?? ride.estimated_fare_xof} />
                    </td>
                    <td class="py-3 px-4 text-right">
                      <a href="/rides/{ride.id}" class="text-fast-blue-600 font-semibold hover:underline">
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

    <div class="flex flex-col gap-4">
      <!-- Véhicules et alertes expiration -->
      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
        <h3 class="text-[15px] font-bold text-fast-ink-900">Véhicules & Validité pièces</h3>
        {#each data.vehicles as v}
          <div class="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-[13px]">
            <div class="font-semibold text-fast-ink-900">
              {vehicleLabel(v.vehicle_type)} — {v.brand} {v.model}
            </div>
            <div class="text-fast-ink-700 tabular-money">
              {v.plate_number} {v.zem_vest_number ? `· Chasuble ${v.zem_vest_number}` : ''}
            </div>
          </div>
        {/each}

        <div class="divide-y divide-neutral-200 text-[13px]">
          {#each data.documents as doc}
            <div class="py-2 flex items-center justify-between gap-2">
              <span class="truncate">{doc.doc_type}</span>
              <span class="tabular-money text-[12px] {doc.is_expired ? 'text-fast-red-600 font-semibold' : doc.is_expiring_soon ? 'text-fast-orange-500 font-semibold' : 'text-fast-ink-700'}">
                {#if doc.expires_at}
                  {#if doc.is_expired || doc.is_expiring_soon}
                    <AlertTriangle class="w-3.5 h-3.5 inline mr-1" />
                  {/if}
                  Exp. {doc.expires_at}
                {:else}
                  Sans expiration
                {/if}
              </span>
            </div>
          {/each}
        </div>
      </div>

      <!-- Actions cycle de vie -->
      {#if data.canManageLifecycle}
        <form
          method="POST"
          action="?/changeKycStatus"
          use:enhance
          class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
        >
          <h3 class="text-[15px] font-bold text-fast-ink-900">Actions opérationnelles</h3>
          {#if data.driver.kyc_status === 'SUSPENDED'}
            <input type="hidden" name="kyc_status" value="APPROVED" />
            <Button type="submit" variant="primary" class="w-full">
              <CheckCircle2 class="w-4 h-4" />
              Réactiver le chauffeur
            </Button>
          {:else}
            <input type="hidden" name="kyc_status" value="SUSPENDED" />
            <input
              type="text"
              name="reason"
              placeholder="Motif de suspension..."
              class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px]"
            />
            <Button type="submit" variant="danger" class="w-full">
              Suspendre temporairement
            </Button>
          {/if}
        </form>
      {/if}

      {#if data.isSuperAdmin}
        <form
          method="POST"
          action="?/toggleBan"
          use:enhance
          class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
        >
          <h3 class="text-[15px] font-bold text-fast-ink-900">Accès compte (Super Admin)</h3>
          <input type="hidden" name="next_active" value={data.driver.is_active ? 'false' : 'true'} />
          <Button type="submit" variant="ghost" size="sm" class="w-full text-fast-red-600">
            <Ban class="w-4 h-4" />
            {data.driver.is_active ? 'Bannir définitivement' : 'Lever le bannissement'}
          </Button>
        </form>
      {/if}
    </div>
  </div>
</div>
