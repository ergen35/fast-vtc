<script lang="ts">
  import { enhance } from '$app/forms';
  import { ArrowLeft, Ban, CheckCircle2, Star, Wallet } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime } from '$lib/types';

  let { data, form } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <a
        href="/clients"
        class="p-2 rounded-lg border border-neutral-200 bg-white text-fast-ink-700 hover:bg-neutral-50"
        aria-label="Retour aux clients"
      >
        <ArrowLeft class="w-4 h-4" />
      </a>
      <div>
        <div class="flex items-center gap-2.5">
          <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
            {data.client.full_name || 'Client sans nom'}
          </h2>
          <StatusBadge status={data.client.is_active ? 'APPROVED' : 'SUSPENDED'} />
        </div>
        <p class="text-[13px] text-fast-ink-700 mt-0.5 tabular-money">
          {data.client.phone} · {data.client.city_name} · Inscrit le {formatDateTime(data.client.created_at)}
        </p>
      </div>
    </div>

    {#if data.canSuspend}
      <form method="POST" action="?/toggleActive" use:enhance>
        <input type="hidden" name="next_active" value={data.client.is_active ? 'false' : 'true'} />
        <Button type="submit" variant={data.client.is_active ? 'danger' : 'primary'} size="sm">
          {#if data.client.is_active}
            <Ban class="w-4 h-4" />
            Suspendre le client
          {:else}
            <CheckCircle2 class="w-4 h-4" />
            Réactiver le client
          {/if}
        </Button>
      </form>
    {/if}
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
      <span class="text-[13px] text-fast-ink-700">Note passager</span>
      <span class="text-[24px] font-bold tabular-money inline-flex items-center gap-1.5">
        <Star class="w-5 h-5 text-fast-amber-500 fill-fast-amber-500" />
        {Number(data.client.rating_avg).toFixed(2)} / 5
      </span>
      <span class="text-[12px] text-fast-ink-700">{data.client.rating_count} avis reçus</span>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1">
      <span class="text-[13px] text-fast-ink-700">Solde Portefeuille</span>
      {#if data.canAdjustWallet && data.wallet}
        <span class="text-[24px] font-bold text-fast-ink-900">
          <Money amount={data.wallet.balance_xof} />
        </span>
        <span class="text-[12px] text-fast-ink-700">Mis à jour {formatDateTime(data.wallet.updated_at)}</span>
      {:else}
        <span class="text-[15px] font-semibold text-fast-ink-700">Accès réservé Finance</span>
      {/if}
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1">
      <span class="text-[13px] text-fast-ink-700">Courses récentes</span>
      <span class="text-[24px] font-bold tabular-money text-fast-ink-900">{data.rides.length}</span>
      <span class="text-[12px] text-fast-ink-700">25 dernières commandes affichées</span>
    </div>
  </div>

  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 flex flex-col gap-6">
      <!-- Courses -->
      <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div class="px-5 py-4 border-b border-neutral-200">
          <h3 class="text-[15px] font-bold text-fast-ink-900">Historique des courses</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
                <th class="py-2.5 px-4">Date</th>
                <th class="py-2.5 px-4">Trajet</th>
                <th class="py-2.5 px-4">Statut</th>
                <th class="py-2.5 px-4">Montant</th>
                <th class="py-2.5 px-4 text-right">Détail</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-200 text-[13px]">
              {#if data.rides.length === 0}
                <tr>
                  <td colspan="5" class="py-8 text-center text-fast-ink-700">Aucune course.</td>
                </tr>
              {:else}
                {#each data.rides as ride}
                  <tr class="hover:bg-neutral-50">
                    <td class="py-3 px-4 tabular-money text-fast-ink-700">{formatDateTime(ride.requested_at)}</td>
                    <td class="py-3 px-4 max-w-[260px] truncate">{ride.pickup_address} -> {ride.dropoff_address}</td>
                    <td class="py-3 px-4"><StatusBadge status={ride.status} /></td>
                    <td class="py-3 px-4 font-semibold">
                      <Money amount={ride.final_fare_xof ?? ride.estimated_fare_xof} />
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

      {#if data.canAdjustWallet}
        <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div class="px-5 py-4 border-b border-neutral-200">
            <h3 class="text-[15px] font-bold text-fast-ink-900">Grand livre portefeuille</h3>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
                  <th class="py-2.5 px-4">Date</th>
                  <th class="py-2.5 px-4">Type</th>
                  <th class="py-2.5 px-4">Montant</th>
                  <th class="py-2.5 px-4">Motif / Réf</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-200 text-[13px]">
                {#if data.transactions.length === 0}
                  <tr>
                    <td colspan="4" class="py-8 text-center text-fast-ink-700">Aucune transaction.</td>
                  </tr>
                {:else}
                  {#each data.transactions as tx}
                    <tr>
                      <td class="py-3 px-4 tabular-money text-fast-ink-700">
                        {formatDateTime(String(tx.created_at))}
                      </td>
                      <td class="py-3 px-4 font-medium">{tx.type}</td>
                      <td class="py-3 px-4 font-semibold {Number(tx.amount_xof) < 0 ? 'text-fast-red-600' : 'text-fast-emerald-600'}">
                        <Money amount={Number(tx.amount_xof)} signed />
                      </td>
                      <td class="py-3 px-4 text-fast-ink-700">{tx.description || tx.external_ref || '—'}</td>
                    </tr>
                  {/each}
                {/if}
              </tbody>
            </table>
          </div>
        </div>
      {/if}
    </div>

    <!-- Ajustement manuel Wallet (Finance / Super Admin) -->
    <div>
      {#if data.canAdjustWallet}
        <form
          method="POST"
          action="?/adjustWallet"
          use:enhance
          class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3.5"
        >
          <div class="flex items-center gap-2">
            <Wallet class="w-4 h-4 text-fast-amber-700" />
            <h3 class="text-[15px] font-bold text-fast-ink-900">Ajustement crédit / remboursement</h3>
          </div>
          <p class="text-[12px] text-fast-ink-700">
            Exécute <code>admin_adjust_wallet</code> avec journalisation immuable dans <code>audit_logs</code>.
          </p>
          <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
            Montant (FCFA, positif = crédit, négatif = débit)
            <input
              type="number"
              name="amount_xof"
              step="50"
              required
              placeholder="1000"
              class="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-300 tabular-money text-[14px]"
            />
          </label>
          <label class="flex flex-col gap-1 text-[13px] font-medium text-fast-ink-700">
            Motif obligatoire
            <input
              type="text"
              name="reason"
              required
              placeholder="Ex : Geste commercial suite annulation"
              class="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-300 text-[13px]"
            />
          </label>
          <Button type="submit" variant="primary" class="w-full">
            Appliquer l'ajustement
          </Button>
        </form>
      {/if}
    </div>
  </div>
</div>
