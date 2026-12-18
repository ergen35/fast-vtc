<script lang="ts">
  import { enhance } from '$app/forms';
  import { AlertTriangle, LifeBuoy, Star } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime } from '$lib/types';

  let { data, form } = $props();
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
        Qualité, Notations & Litiges
      </h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Traitement des tickets passagers/chauffeurs, alertes basses notes et suivi qualité.
      </p>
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

  <!-- Tickets Support -->
  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <LifeBuoy class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">
          Tickets Support ({data.tickets.length})
        </h3>
      </div>

      <form method="GET" class="flex items-center gap-2">
        <select name="status" value={data.ticketStatus} class="min-h-[36px] px-3 py-1 rounded-lg border border-neutral-300 text-[13px] bg-white">
          <option value="">Tous statuts</option>
          <option value="OPEN">Ouverts</option>
          <option value="IN_PROGRESS">En cours</option>
          <option value="RESOLVED">Résolus</option>
          <option value="CLOSED">Clôturés</option>
        </select>
        <button type="submit" class="min-h-[36px] px-3 py-1 rounded-lg bg-fast-ink-900 text-white text-[13px] font-semibold cursor-pointer">
          Filtrer
        </button>
      </form>
    </div>

    <div class="divide-y divide-neutral-200">
      {#if data.tickets.length === 0}
        <p class="py-8 text-center text-[13px] text-fast-ink-700">Aucun ticket support.</p>
      {:else}
        {#each data.tickets as ticket}
          <div class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="flex flex-col gap-1 max-w-2xl">
              <div class="flex flex-wrap items-center gap-2">
                <StatusBadge status={ticket.status} />
                <span class="text-[12px] font-semibold px-2 py-0.5 rounded bg-neutral-100 text-fast-ink-900">
                  {ticket.category}
                </span>
                <span class="font-semibold text-[14px] text-fast-ink-900">{ticket.user_name}</span>
                <span class="text-[12px] text-fast-ink-700 tabular-money">
                  {ticket.user_phone} · {formatDateTime(ticket.created_at)}
                </span>
              </div>
              <p class="text-[13px] text-fast-ink-700">{ticket.description}</p>
              {#if ticket.ride_id}
                <a href="/rides/{ticket.ride_id}" class="text-[12px] font-semibold text-fast-blue-600 hover:underline w-fit">
                  Inspecter la course #{ticket.ride_id.slice(0, 8)} ->
                </a>
              {/if}
            </div>

            <form method="POST" action="?/updateTicket" use:enhance class="flex items-center gap-2 shrink-0">
              <input type="hidden" name="ticket_id" value={ticket.id} />
              <select
                name="status"
                value={ticket.status}
                class="min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-300 text-[13px] bg-white"
              >
                <option value="OPEN">Ouvert</option>
                <option value="IN_PROGRESS">En cours</option>
                <option value="RESOLVED">Résolu</option>
                <option value="CLOSED">Clôturé</option>
              </select>
              <Button type="submit" variant="secondary" size="sm">Mettre à jour</Button>
            </form>
          </div>
        {/each}
      {/if}
    </div>
  </div>

  <!-- Basses notes & Watchlist -->
  <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
    <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div class="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
        <Star class="w-4 h-4 text-fast-red-600" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Notes critiques (&lt; 3 étoiles)</h3>
      </div>
      <div class="divide-y divide-neutral-200">
        {#if data.lowRatings.length === 0}
          <p class="py-8 text-center text-[13px] text-fast-ink-700">Aucune note inférieure à 3.</p>
        {:else}
          {#each data.lowRatings as r}
            <div class="p-4 flex flex-col gap-1 text-[13px]">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-fast-ink-900">
                  {r.rater_name} -> {r.rated_name} ({r.rated_role})
                </span>
                <span class="font-bold text-fast-red-600 tabular-money">{r.score} / 5</span>
              </div>
              {#if r.comment}
                <p class="text-fast-ink-700">{r.comment}</p>
              {/if}
              <div class="flex items-center justify-between text-[11px] text-fast-ink-400">
                <span>{r.tags?.join(', ') || 'Aucun tag'}</span>
                <a href="/rides/{r.ride_id}" class="text-fast-blue-600 font-semibold hover:underline">
                  Course #{r.ride_id.slice(0, 8)}
                </a>
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div class="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
        <AlertTriangle class="w-4 h-4 text-fast-orange-500" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Liste de surveillance (&lt; 3.80 / 5)</h3>
      </div>
      <div class="divide-y divide-neutral-200">
        {#if data.watchlist.length === 0}
          <p class="py-8 text-center text-[13px] text-fast-ink-700">
            Aucun profil sous le seuil qualité de 3.80.
          </p>
        {:else}
          {#each data.watchlist as u}
            <div class="p-4 flex items-center justify-between text-[13px]">
              <div>
                <div class="font-semibold text-fast-ink-900">{u.full_name || u.phone}</div>
                <div class="text-[12px] text-fast-ink-700 tabular-money">{u.phone} · {u.role}</div>
              </div>
              <div class="flex items-center gap-3">
                <span class="font-bold text-fast-red-600 tabular-money">
                  {Number(u.rating_avg).toFixed(2)} ({u.rating_count})
                </span>
                <a
                  href={u.role === 'DRIVER' ? `/drivers/${u.id}` : `/clients/${u.id}`}
                  class="text-fast-blue-600 font-semibold hover:underline"
                >
                  Fiche
                </a>
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>
