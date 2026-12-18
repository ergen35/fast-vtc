<script lang="ts">
  import { enhance } from '$app/forms';
  import { goto, invalidateAll } from '$app/navigation';
  import { onMount } from 'svelte';
  import {
    Bike,
    CarTaxiFront,
    CheckCircle2,
    Navigation,
    Siren,
    Volume2,
    VolumeX
  } from 'lucide-svelte';
  import LeafletMap, { type MapMarker } from '$lib/components/LeafletMap.svelte';
  import Money from '$lib/components/Money.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import Button from '$lib/components/Button.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data, form } = $props();

  let soundEnabled = $state(false);
  let lastKnownSosCount = $state(0);

  function playAlertTone() {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // AudioContext non autorisé avant interaction utilisateur
    }
  }

  $effect(() => {
    const openCount = data.sosAlerts.filter((s) => s.status === 'OPEN').length;
    if (openCount > lastKnownSosCount) {
      playAlertTone();
    }
    lastKnownSosCount = openCount;
  });

  onMount(() => {
    const refreshTimer = setInterval(() => {
      invalidateAll();
    }, 30000);

    const ch = data.supabase
      .channel('live-ops-feed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rides' },
        () => invalidateAll()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sos_alerts' },
        () => invalidateAll()
      )
      .subscribe();

    const cityCh = data.selectedCityId
      ? data.supabase
          .channel(`city:${data.selectedCityId}:drivers`)
          .on('broadcast', { event: 'location' }, () => invalidateAll())
          .subscribe()
      : null;

    return () => {
      clearInterval(refreshTimer);
      data.supabase.removeChannel(ch);
      if (cityCh) data.supabase.removeChannel(cityCh);
    };
  });

  let selectedCity = $derived(
    data.cities.find((c) => c.id === data.selectedCityId) ?? data.cities[0] ?? null
  );

  let mapMarkers = $derived.by((): MapMarker[] => {
    const list: MapMarker[] = [];

    for (const d of data.onlineDrivers) {
      if (!d.coords) continue;
      list.push({
        id: `drv-${d.user_id}`,
        lat: d.coords.lat,
        lng: d.coords.lng,
        kind:
          d.active_vehicle_type === 'TAXI_COMFORT'
            ? 'TAXI_COMFORT'
            : d.active_vehicle_type === 'TAXI_STANDARD'
              ? 'TAXI_STANDARD'
              : 'ZEM',
        label: d.full_name,
        sublabel: `${vehicleLabel(d.active_vehicle_type)} · ${d.is_available ? 'Disponible' : 'En course'}`,
        bearing: d.bearing
      });
    }

    for (const r of data.activeRidesList) {
      if (r.status === 'SEARCHING' && r.pickup_coords) {
        list.push({
          id: `ride-${r.id}`,
          lat: r.pickup_coords.lat,
          lng: r.pickup_coords.lng,
          kind: 'RIDE_SEARCH',
          label: `Course en recherche (${vehicleLabel(r.vehicle_type)})`,
          sublabel: `${r.pickup_address} -> ${r.dropoff_address}`
        });
      }
    }

    for (const s of data.sosAlerts) {
      if (s.coords) {
        list.push({
          id: `sos-${s.id}`,
          lat: s.coords.lat,
          lng: s.coords.lng,
          kind: 'SOS',
          label: `SOS · ${s.trigger_name}`,
          sublabel: `${s.pickup_address} (${s.trigger_phone})`
        });
      }
    }

    return list;
  });

  function onCityChange(e: Event) {
    const cityId = (e.currentTarget as HTMLSelectElement).value;
    goto(cityId ? `/?city=${encodeURIComponent(cityId)}` : '/');
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
        Centre de contrôle Live Ops
      </h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Flotte active, courses temps réel et alertes de sécurité sur la zone UEMOA.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onclick={() => (soundEnabled = !soundEnabled)}
        class="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-200 bg-white text-[13px] font-medium text-fast-ink-700 hover:bg-neutral-50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
      >
        {#if soundEnabled}
          <Volume2 class="w-4 h-4 text-fast-amber-700" aria-hidden="true" />
          <span>Son SOS activé</span>
        {:else}
          <VolumeX class="w-4 h-4 text-fast-ink-400" aria-hidden="true" />
          <span>Son SOS coupé</span>
        {/if}
      </button>

      <select
        aria-label="Filtrer par ville"
        value={data.selectedCityId ?? ''}
        onchange={onCityChange}
        class="min-h-[40px] px-3 py-2 rounded-lg bg-white border border-neutral-300 text-[14px] font-medium text-fast-ink-900 focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
      >
        {#each data.cities as city}
          <option value={city.id}>{city.name} ({city.country_code})</option>
        {/each}
      </select>
    </div>
  </div>

  <!-- KPIs temps réel -->
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span class="text-[13px] font-medium text-fast-ink-700">Courses du jour</span>
      <span class="text-[28px] font-bold tracking-tight tabular-money text-fast-ink-900">
        {data.stats.ridesToday}
      </span>
      <span class="text-[12px] text-fast-ink-700 tabular-money">
        {data.stats.activeRides} actives · {data.stats.searchingRides} en recherche · {data.stats.cancelledToday} annulées
      </span>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span class="text-[13px] font-medium text-fast-ink-700">Chauffeurs en ligne</span>
      <span class="text-[28px] font-bold tracking-tight tabular-money text-fast-ink-900">
        {data.stats.onlineZem + data.stats.onlineTaxi}
      </span>
      <span class="text-[12px] text-fast-ink-700 tabular-money inline-flex items-center gap-2">
        <span class="inline-flex items-center gap-1"><Bike class="w-3.5 h-3.5 text-fast-amber-700" /> {data.stats.onlineZem} Zem</span>
        <span>·</span>
        <span class="inline-flex items-center gap-1"><CarTaxiFront class="w-3.5 h-3.5 text-fast-ink-700" /> {data.stats.onlineTaxi} Taxi</span>
      </span>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span class="text-[13px] font-medium text-fast-ink-700">GMV Brut du jour</span>
      <span class="text-[28px] font-bold tracking-tight text-fast-ink-900">
        <Money amount={data.stats.gmvTodayXof} />
      </span>
      <span class="text-[12px] text-fast-emerald-600 font-medium">
        Commissions : <Money amount={data.stats.commissionTodayXof} />
      </span>
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span class="text-[13px] font-medium text-fast-ink-700">Taux d'acceptation</span>
      <span class="text-[28px] font-bold tracking-tight tabular-money text-fast-ink-900">
        {data.stats.acceptanceRatePct} %
      </span>
      <span class="text-[12px] text-fast-ink-700 tabular-money">
        {data.stats.completedToday} courses terminées aujourd'hui
      </span>
    </div>
  </div>

  <!-- Panneau prioritaire SOS -->
  {#if data.sosAlerts.length > 0 || form?.error}
    <section
      id="sos-panel"
      class="bg-white border border-red-300 rounded-xl p-5 flex flex-col gap-4"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <Siren class="w-5 h-5 text-fast-red-600 shrink-0" aria-hidden="true" />
          <h3 class="text-[16px] font-bold text-fast-ink-900">
            Alertes SOS actives ({data.sosAlerts.length})
          </h3>
        </div>
        <span class="text-[12px] text-fast-red-600 font-semibold">Traitement immédiat requis</span>
      </div>

      {#if form?.error}
        <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-[13px] text-fast-red-600">
          {form.error}
        </div>
      {/if}

      <div class="divide-y divide-neutral-200">
        {#each data.sosAlerts as alert}
          <div class="py-3.5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="flex flex-col gap-1">
              <div class="flex flex-wrap items-center gap-2">
                <StatusBadge status={alert.status} />
                <span class="font-semibold text-[14px] text-fast-ink-900">
                  {alert.trigger_name}
                </span>
                <span class="text-[13px] text-fast-ink-700 tabular-money">
                  {alert.trigger_phone} · {alert.trigger_role}
                </span>
                <span class="text-[12px] text-fast-ink-400 tabular-money">
                  {formatDateTime(alert.created_at)}
                </span>
              </div>
              <p class="text-[13px] text-fast-ink-700">
                Trajet : {alert.pickup_address} -> {alert.dropoff_address}
                {#if alert.coords}
                  <span class="tabular-money text-fast-ink-400">
                    · GPS {alert.coords.lat.toFixed(5)}, {alert.coords.lng.toFixed(5)}
                  </span>
                {/if}
              </p>
              <a
                href="/rides/{alert.ride_id}"
                class="text-[13px] font-semibold text-fast-blue-600 hover:underline w-fit"
              >
                Inspecter la course liée ->
              </a>
            </div>

            <form method="POST" action="?/updateSos" use:enhance class="flex flex-wrap items-center gap-2">
              <input type="hidden" name="sos_id" value={alert.id} />
              <input
                type="text"
                name="notes"
                value={alert.notes ?? ''}
                placeholder="Note d'intervention..."
                class="min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] w-48 focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
              />
              {#if alert.status === 'OPEN'}
                <Button type="submit" variant="secondary" size="sm" onclick={(e) => {
                  const f = (e.currentTarget as HTMLButtonElement).form;
                  if (f) {
                    const inp = f.querySelector('input[name="status"]') as HTMLInputElement;
                    if (inp) inp.value = 'ACKNOWLEDGED';
                  }
                }}>
                  Prendre en charge
                </Button>
              {/if}
              <input type="hidden" name="status" value="RESOLVED" />
              <Button type="submit" variant="primary" size="sm" onclick={(e) => {
                const f = (e.currentTarget as HTMLButtonElement).form;
                if (f) {
                  const inp = f.querySelector('input[name="status"]') as HTMLInputElement;
                  if (inp) inp.value = 'RESOLVED';
                }
              }}>
                <CheckCircle2 class="w-4 h-4" />
                Résoudre
              </Button>
              <Button type="submit" variant="ghost" size="sm" onclick={(e) => {
                const f = (e.currentTarget as HTMLButtonElement).form;
                if (f) {
                  const inp = f.querySelector('input[name="status"]') as HTMLInputElement;
                  if (inp) inp.value = 'FALSE_ALARM';
                }
              }}>
                Fausse alerte
              </Button>
            </form>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Carte et liste des courses actives -->
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 bg-white border border-neutral-200 rounded-xl p-4 flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Navigation class="w-4 h-4 text-fast-amber-700" aria-hidden="true" />
          <h3 class="text-[15px] font-semibold text-fast-ink-900">
            Carte opérationnelle — {selectedCity?.name ?? 'UEMOA'}
          </h3>
        </div>
        <div class="flex items-center gap-3 text-[12px] text-fast-ink-700">
          <span class="inline-flex items-center gap-1.5">
            <span class="w-3 h-3 rounded-full bg-fast-amber-500 border border-fast-ink-900"></span>
            Zem
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-3 h-3 rounded bg-fast-ink-900 border border-fast-amber-500"></span>
            Taxi
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-3 h-3 rounded-full bg-fast-orange-500"></span>
            Demande
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-3 h-3 rounded-full bg-fast-red-600"></span>
            SOS
          </span>
        </div>
      </div>

      <LeafletMap
        center={selectedCity?.center ?? { lat: 6.3703, lng: 2.3912 }}
        zoom={13}
        heightClass="h-[460px]"
        markers={mapMarkers}
      />
    </div>

    <div class="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h3 class="text-[15px] font-semibold text-fast-ink-900">
          Courses en cours ({data.activeRidesList.length})
        </h3>
        <a href="/rides" class="text-[13px] font-semibold text-fast-blue-600 hover:underline">
          Tout voir
        </a>
      </div>

      {#if data.activeRidesList.length === 0}
        <p class="text-[13px] text-fast-ink-700 py-8 text-center">
          Aucune course active dans cette ville pour le moment.
        </p>
      {:else}
        <div class="divide-y divide-neutral-200 max-h-[460px] overflow-y-auto pr-1">
          {#each data.activeRidesList as ride}
            <a
              href="/rides/{ride.id}"
              class="py-3 first:pt-0 last:pb-0 flex flex-col gap-1 hover:bg-neutral-50 rounded px-1.5 transition-colors"
            >
              <div class="flex items-center justify-between gap-2">
                <StatusBadge status={ride.status} />
                <span class="text-[13px] font-semibold text-fast-ink-900">
                  <Money amount={ride.estimated_fare_xof} />
                </span>
              </div>
              <span class="text-[13px] font-medium text-fast-ink-900 truncate">
                {ride.client_name} · {vehicleLabel(ride.vehicle_type)}
              </span>
              <span class="text-[12px] text-fast-ink-700 truncate">
                {ride.pickup_address} -> {ride.dropoff_address}
              </span>
              <span class="text-[11px] text-fast-ink-400 tabular-money">
                {formatDateTime(ride.requested_at)}
              </span>
            </a>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
