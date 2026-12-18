<script lang="ts">
  import { enhance } from '$app/forms';
  import { ArrowLeft, CheckCircle2, MapPin, XCircle } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import LeafletMap, { type MapMarker } from '$lib/components/LeafletMap.svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data, form } = $props();

  let markers = $derived.by((): MapMarker[] => {
    const out: MapMarker[] = [];
    if (data.pickupCoords) {
      out.push({
        id: 'pickup',
        lat: data.pickupCoords.lat,
        lng: data.pickupCoords.lng,
        kind: 'PICKUP',
        label: 'Départ (A)',
        sublabel: data.ride.pickup_address
      });
    }
    if (data.dropoffCoords) {
      out.push({
        id: 'dropoff',
        lat: data.dropoffCoords.lat,
        lng: data.dropoffCoords.lng,
        kind: 'DROPOFF',
        label: 'Destination (B)',
        sublabel: data.ride.dropoff_address
      });
    }
    return out;
  });

  let isTerminal = $derived(
    ['COMPLETED', 'CANCELLED_BY_CLIENT', 'CANCELLED_BY_DRIVER', 'CANCELLED_BY_ADMIN', 'NO_DRIVER_FOUND'].includes(
      data.ride.status
    )
  );
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <a
        href="/rides"
        class="p-2 rounded-lg border border-neutral-200 bg-white text-fast-ink-700 hover:bg-neutral-50"
        aria-label="Retour aux courses"
      >
        <ArrowLeft class="w-4 h-4" />
      </a>
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h2 class="text-[20px] font-bold tracking-tight text-fast-ink-900 tabular-money">
            Course #{data.ride.id.slice(0, 8)}
          </h2>
          <StatusBadge status={data.ride.status} />
          <span class="text-[13px] font-medium text-fast-ink-700">
            {data.ride.city_name} · {vehicleLabel(data.ride.vehicle_type)}
          </span>
        </div>
        <p class="text-[13px] text-fast-ink-700 mt-0.5">
          {data.ride.pickup_address} -> {data.ride.dropoff_address}
        </p>
      </div>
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

  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <!-- Carte tracé GPS -->
    <div class="xl:col-span-2 bg-white border border-neutral-200 rounded-xl p-4 flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <MapPin class="w-4 h-4 text-fast-amber-700" />
          <h3 class="text-[15px] font-semibold text-fast-ink-900">
            Comparatif trajet prévu / trace GPS réelle ({data.trackPoints.length} points)
          </h3>
        </div>
        <span class="text-[12px] text-fast-ink-700 tabular-money">
          Est. {(data.ride.estimated_distance_m / 1000).toFixed(1)} km
          {#if data.ride.actual_distance_m !== null}
            · Réel {(data.ride.actual_distance_m / 1000).toFixed(1)} km
          {/if}
        </span>
      </div>

      <LeafletMap
        center={data.pickupCoords ?? { lat: 6.3703, lng: 2.3912 }}
        zoom={14}
        heightClass="h-[420px]"
        {markers}
        polylines={data.trackPoints.length >= 2
          ? [{ id: 'gps-trace', points: data.trackPoints, color: '#2563EB' }]
          : []}
        fitToData={markers.length >= 2 || data.trackPoints.length >= 2}
      />
    </div>

    <!-- Détails financiers, timeline & actions -->
    <div class="flex flex-col gap-4">
      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-2.5 text-[13px]">
        <h3 class="text-[15px] font-bold text-fast-ink-900">Parties & Véhicule</h3>
        <div class="flex justify-between gap-2">
          <span class="text-fast-ink-700">Client</span>
          <a href="/clients/{data.ride.client_id}" class="font-semibold text-fast-blue-600 hover:underline">
            {data.ride.client_name} ({data.ride.client_phone})
          </a>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-fast-ink-700">Chauffeur</span>
          {#if data.ride.driver_id}
            <a href="/drivers/{data.ride.driver_id}" class="font-semibold text-fast-blue-600 hover:underline">
              {data.ride.driver_name} ({data.ride.driver_phone})
            </a>
          {:else}
            <span class="text-fast-ink-700">Non assigné</span>
          {/if}
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-fast-ink-700">Véhicule</span>
          <span class="font-medium text-fast-ink-900 text-right">{data.ride.vehicle_label}</span>
        </div>
      </div>

      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-2 text-[13px]">
        <h3 class="text-[15px] font-bold text-fast-ink-900 mb-1">Ventilation financière</h3>
        <div class="flex justify-between">
          <span class="text-fast-ink-700">Tarif estimé</span>
          <Money amount={data.ride.estimated_fare_xof} />
        </div>
        <div class="flex justify-between">
          <span class="text-fast-ink-700">Frais d'attente</span>
          <Money amount={data.ride.waiting_fee_xof} />
        </div>
        <div class="flex justify-between">
          <span class="text-fast-ink-700">Remise promo</span>
          <Money amount={-data.ride.discount_xof} signed />
        </div>
        <div class="flex justify-between pt-2 border-t border-neutral-200 font-bold text-fast-ink-900">
          <span>Montant final ({data.ride.payment_method})</span>
          <Money amount={data.ride.final_fare_xof ?? data.ride.estimated_fare_xof} />
        </div>
        <div class="flex justify-between text-fast-emerald-600">
          <span>Commission Fast</span>
          <Money amount={data.ride.commission_xof ?? 0} />
        </div>
        <div class="flex justify-between">
          <span class="text-fast-ink-700">Net chauffeur</span>
          <Money amount={data.ride.driver_net_xof ?? 0} />
        </div>
      </div>

      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1.5 text-[12px] tabular-money">
        <h3 class="text-[15px] font-bold text-fast-ink-900 mb-1 font-sans">Chronologie</h3>
        <div class="flex justify-between"><span class="text-fast-ink-700">Demandée</span><span>{formatDateTime(data.ride.requested_at)}</span></div>
        <div class="flex justify-between"><span class="text-fast-ink-700">Acceptée</span><span>{formatDateTime(data.ride.accepted_at)}</span></div>
        <div class="flex justify-between"><span class="text-fast-ink-700">Arrivée</span><span>{formatDateTime(data.ride.arrived_at)}</span></div>
        <div class="flex justify-between"><span class="text-fast-ink-700">Démarrée</span><span>{formatDateTime(data.ride.started_at)}</span></div>
        <div class="flex justify-between"><span class="text-fast-ink-700">Terminée</span><span>{formatDateTime(data.ride.completed_at)}</span></div>
        {#if data.ride.cancelled_at}
          <div class="flex justify-between text-fast-red-600"><span>Annulée</span><span>{formatDateTime(data.ride.cancelled_at)}</span></div>
        {/if}
      </div>

      {#if data.canIntervene && !isTerminal}
        <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
          <h3 class="text-[15px] font-bold text-fast-ink-900">Intervention Ops</h3>

          {#if data.ride.status === 'IN_PROGRESS'}
            <form method="POST" action="?/settleRide" use:enhance class="flex flex-col gap-2">
              <label class="text-[12px] text-fast-ink-700 flex flex-col gap-1">
                Frais d'attente additionnels (FCFA)
                <input
                  type="number"
                  name="waiting_fee_xof"
                  value="0"
                  min="0"
                  step="50"
                  class="min-h-[36px] px-3 py-1 rounded-lg border border-neutral-300 tabular-money text-[13px]"
                />
              </label>
              <Button type="submit" variant="primary" size="sm" class="w-full">
                <CheckCircle2 class="w-4 h-4" />
                Clôturer & Régler la course
              </Button>
            </form>
          {/if}

          <form method="POST" action="?/cancelRide" use:enhance class="flex flex-col gap-2">
            <input
              type="text"
              name="reason"
              required
              placeholder="Motif d'annulation admin..."
              class="min-h-[36px] px-3 py-1 rounded-lg border border-neutral-300 text-[13px]"
            />
            <Button type="submit" variant="danger" size="sm" class="w-full">
              <XCircle class="w-4 h-4" />
              Annuler la course
            </Button>
          </form>
        </div>
      {/if}
    </div>
  </div>
</div>
