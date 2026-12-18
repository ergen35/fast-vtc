<script lang="ts">
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { Bell, MapPin, Plus, Tag, Trash2, Undo2 } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import LeafletMap, { type MapMarker, type MapPolygon } from '$lib/components/LeafletMap.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import type { LatLng } from '$lib/geo';
  import { formatDateTime } from '$lib/types';

  let { data, form } = $props();

  let drawMode = $state<'zone' | 'landmark'>('landmark');
  let draftVertices = $state<LatLng[]>([]);
  let pickedPoint = $state<LatLng | null>(null);

  let selectedCity = $derived(
    data.cities.find((c) => c.id === data.selectedCityId) ?? data.cities[0] ?? null
  );

  let mapPolygons = $derived.by((): MapPolygon[] =>
    data.zones
      .filter((z) => z.rings.length > 0)
      .map((z) => ({
        id: z.id,
        name: z.name,
        zoneType: z.zone_type,
        rings: z.rings
      }))
  );

  let mapMarkers = $derived.by((): MapMarker[] => {
    const out: MapMarker[] = [];
    for (const l of data.landmarks) {
      if (!l.coords) continue;
      out.push({
        id: l.id,
        lat: l.coords.lat,
        lng: l.coords.lng,
        kind: 'LANDMARK',
        label: l.name,
        sublabel: `${l.category}${l.aliases?.length ? ` · ${l.aliases.join(', ')}` : ''}`
      });
    }
    if (pickedPoint && drawMode === 'landmark') {
      out.push({
        id: 'picked-point',
        lat: pickedPoint.lat,
        lng: pickedPoint.lng,
        kind: 'PICKUP',
        label: 'Nouveau repère sélectionné'
      });
    }
    return out;
  });

  function handleMapClick(pt: LatLng) {
    if (drawMode === 'zone') {
      draftVertices = [...draftVertices, pt];
    } else {
      pickedPoint = pt;
    }
  }

  function onCityChange(e: Event) {
    const cityId = (e.currentTarget as HTMLSelectElement).value;
    draftVertices = [];
    pickedPoint = null;
    goto(`/geo-marketing?city=${encodeURIComponent(cityId)}`);
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
        Zones PostGIS, Repères Locaux & Promos
      </h2>
      <p class="text-[14px] text-fast-ink-700 mt-0.5">
        Dessinez des polygones de desserte/majoration et référencez les carrefours et marchés locaux.
      </p>
    </div>

    <select
      aria-label="Ville sélectionnée"
      value={data.selectedCityId}
      onchange={onCityChange}
      class="min-h-[40px] px-3 py-2 rounded-lg bg-white border border-neutral-300 text-[14px] font-medium"
    >
      {#each data.cities as city}
        <option value={city.id}>{city.name} ({city.country_code})</option>
      {/each}
    </select>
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

  <!-- Carte interactive + Formulaires Geo -->
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 bg-white border border-neutral-200 rounded-xl p-4 flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => (drawMode = 'landmark')}
            class="px-3 py-1.5 rounded-lg border text-[13px] font-semibold cursor-pointer {drawMode === 'landmark'
              ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
              : 'bg-white border-neutral-200 text-fast-ink-700'}"
          >
            Pointer un repère
          </button>
          <button
            type="button"
            onclick={() => (drawMode = 'zone')}
            class="px-3 py-1.5 rounded-lg border text-[13px] font-semibold cursor-pointer {drawMode === 'zone'
              ? 'bg-fast-amber-100 border-amber-300 text-fast-ink-900'
              : 'bg-white border-neutral-200 text-fast-ink-700'}"
          >
            Dessiner une zone ({draftVertices.length} pts)
          </button>
        </div>

        {#if drawMode === 'zone' && draftVertices.length > 0}
          <div class="flex items-center gap-2">
            <button
              type="button"
              onclick={() => (draftVertices = draftVertices.slice(0, -1))}
              class="px-2.5 py-1 rounded border border-neutral-200 text-[12px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Undo2 class="w-3.5 h-3.5" />
              Annuler point
            </button>
            <button
              type="button"
              onclick={() => (draftVertices = [])}
              class="px-2.5 py-1 rounded border border-neutral-200 text-[12px] text-fast-red-600 cursor-pointer"
            >
              Effacer
            </button>
          </div>
        {/if}
      </div>

      <LeafletMap
        center={selectedCity?.center ?? { lat: 6.3703, lng: 2.3912 }}
        zoom={13}
        heightClass="h-[460px]"
        markers={mapMarkers}
        polygons={mapPolygons}
        draftPolygon={drawMode === 'zone' ? draftVertices : []}
        interactiveClick={true}
        onMapClick={handleMapClick}
      />
    </div>

    <div class="flex flex-col gap-4">
      {#if drawMode === 'landmark'}
        <form
          method="POST"
          action="?/createLandmark"
          use:enhance
          class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
        >
          <div class="flex items-center gap-2">
            <MapPin class="w-4 h-4 text-fast-amber-700" />
            <h3 class="text-[15px] font-bold text-fast-ink-900">Nouveau repère local</h3>
          </div>
          <input type="hidden" name="city_id" value={data.selectedCityId} />
          <p class="text-[12px] text-fast-ink-700">
            Cliquez sur la carte pour positionner le repère ({pickedPoint ? `${pickedPoint.lat}, ${pickedPoint.lng}` : 'aucun point choisi'}).
          </p>
          <div class="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="any"
              name="lat"
              value={pickedPoint?.lat ?? ''}
              required
              placeholder="Latitude"
              class="min-h-[38px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]"
            />
            <input
              type="number"
              step="any"
              name="lng"
              value={pickedPoint?.lng ?? ''}
              required
              placeholder="Longitude"
              class="min-h-[38px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]"
            />
          </div>
          <input
            type="text"
            name="name"
            required
            placeholder="Ex : Carrefour Étoile Rouge"
            class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]"
          />
          <input
            type="text"
            name="aliases"
            placeholder="Alias séparés par virgule (ex: Étoile, Place Étoile)"
            class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]"
          />
          <select name="category" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
            <option value="CARREFOUR">Carrefour</option>
            <option value="MARCHE">Marché</option>
            <option value="PHARMACIE">Pharmacie</option>
            <option value="STATION">Station-service</option>
            <option value="HOPITAL">Hôpital</option>
            <option value="ECOLE">École / Université</option>
            <option value="ADMINISTRATION">Administration</option>
            <option value="AUTRE">Autre</option>
          </select>
          <Button type="submit" variant="primary" class="w-full">
            <Plus class="w-4 h-4" />
            Ajouter le repère
          </Button>
        </form>
      {:else}
        <form
          method="POST"
          action="?/createZone"
          use:enhance
          class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
        >
          <h3 class="text-[15px] font-bold text-fast-ink-900">Nouvelle zone PostGIS</h3>
          <input type="hidden" name="city_id" value={data.selectedCityId} />
          <input type="hidden" name="vertices_json" value={JSON.stringify(draftVertices)} />
          <p class="text-[12px] text-fast-ink-700">
            Cliquez au moins 3 sommets sur la carte ({draftVertices.length} placés).
          </p>
          <input
            type="text"
            name="name"
            required
            placeholder="Ex : Aéroport Cadjèhoun Surge"
            class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]"
          />
          <select name="zone_type" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
            <option value="SERVICE_AREA">Zone desservie</option>
            <option value="SURGE">Majoration Surge</option>
            <option value="RESTRICTED">Zone restreinte</option>
            <option value="FIXED_FARE">Forfait fixe</option>
          </select>
          <div class="grid grid-cols-2 gap-2">
            <label class="text-[12px] text-fast-ink-700 flex flex-col gap-1">
              Multiplicateur
              <input
                type="number"
                step="0.1"
                min="1"
                max="3"
                name="surge_multiplier"
                value="1.0"
                class="min-h-[38px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]"
              />
            </label>
            <label class="text-[12px] text-fast-ink-700 flex flex-col gap-1">
              Forfait (FCFA opt.)
              <input
                type="number"
                step="100"
                name="fixed_fare_xof"
                placeholder="Ex: 2500"
                class="min-h-[38px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]"
              />
            </label>
          </div>
          <Button type="submit" variant="primary" class="w-full" disabled={draftVertices.length < 3}>
            Créer le polygone
          </Button>
        </form>
      {/if}

      <!-- Liste compacte des zones de la ville -->
      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-2.5">
        <h3 class="text-[15px] font-bold text-fast-ink-900">Zones actives ({data.zones.length})</h3>
        <div class="divide-y divide-neutral-200 max-h-[240px] overflow-y-auto">
          {#each data.zones as z}
            <div class="py-2.5 flex items-center justify-between gap-2 text-[13px]">
              <div class="min-w-0">
                <div class="font-semibold text-fast-ink-900 truncate">{z.name}</div>
                <div class="text-[11px] text-fast-ink-700">{z.zone_type} · ×{z.surge_multiplier}</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <form method="POST" action="?/toggleZone" use:enhance>
                  <input type="hidden" name="zone_id" value={z.id} />
                  <input type="hidden" name="next_active" value={z.is_active ? 'false' : 'true'} />
                  <button type="submit" class="text-[12px] font-semibold text-fast-blue-600 hover:underline cursor-pointer">
                    {z.is_active ? 'Désactiver' : 'Activer'}
                  </button>
                </form>
                <form method="POST" action="?/deleteZone" use:enhance>
                  <input type="hidden" name="zone_id" value={z.id} />
                  <button type="submit" aria-label="Supprimer zone" class="p-1 text-fast-red-600 hover:bg-red-50 rounded cursor-pointer">
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </div>

  <!-- Repères + Codes Promo + Campagne Push -->
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <!-- Liste des repères -->
    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
      <h3 class="text-[15px] font-bold text-fast-ink-900">
        Repères référencés ({data.landmarks.length})
      </h3>
      <div class="divide-y divide-neutral-200 max-h-[320px] overflow-y-auto text-[13px]">
        {#each data.landmarks as l}
          <div class="py-2.5 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-fast-ink-900 truncate">{l.name}</div>
              <div class="text-[11px] text-fast-ink-700 truncate">
                {l.category} {l.aliases?.length ? `· ${l.aliases.join(', ')}` : ''}
              </div>
            </div>
            <form method="POST" action="?/deleteLandmark" use:enhance>
              <input type="hidden" name="landmark_id" value={l.id} />
              <button type="submit" aria-label="Supprimer repère" class="p-1 text-fast-red-600 hover:bg-red-50 rounded cursor-pointer">
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        {/each}
      </div>
    </div>

    <!-- Codes Promo -->
    <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
      <div class="flex items-center gap-2">
        <Tag class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Codes Promo ({data.promos.length})</h3>
      </div>

      <form method="POST" action="?/createPromo" use:enhance class="flex flex-col gap-2 pb-3 border-b border-neutral-200">
        <div class="grid grid-cols-2 gap-2">
          <input type="text" name="code" required placeholder="CODE229" class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 text-[13px] uppercase" />
          <select name="discount_type" class="min-h-[36px] px-2 rounded-lg border border-neutral-300 text-[13px] bg-white">
            <option value="FIXED">Montant (FCFA)</option>
            <option value="PERCENT">Pourcentage (%)</option>
          </select>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <input type="number" name="discount_value" required min="1" placeholder="Valeur" class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]" />
          <input type="number" name="max_uses" min="1" placeholder="Max utilisations" class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]" />
          <input type="number" name="valid_days" value="30" min="1" placeholder="Jours" class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 tabular-money text-[13px]" />
        </div>
        <Button type="submit" variant="secondary" size="sm" class="w-full">Créer le code promo</Button>
      </form>

      <div class="divide-y divide-neutral-200 max-h-[200px] overflow-y-auto text-[13px]">
        {#each data.promos as p}
          <div class="py-2 flex items-center justify-between gap-2">
            <div>
              <div class="font-bold tabular-money text-fast-ink-900">
                {p.code} · {p.discount_type === 'PERCENT' ? `${p.discount_value}%` : `${p.discount_value} FCFA`}
              </div>
              <div class="text-[11px] text-fast-ink-700 tabular-money">
                {p.used_count}/{p.max_uses ?? '∞'} · Exp. {formatDateTime(p.valid_until)}
              </div>
            </div>
            <form method="POST" action="?/togglePromo" use:enhance class="flex items-center gap-2">
              <input type="hidden" name="promo_id" value={p.id} />
              <input type="hidden" name="next_active" value={p.is_active ? 'false' : 'true'} />
              <StatusBadge status={p.is_active ? 'APPROVED' : 'OFFLINE'} />
              <button type="submit" class="text-[12px] font-semibold text-fast-blue-600 hover:underline cursor-pointer">
                {p.is_active ? 'Couper' : 'Activer'}
              </button>
            </form>
          </div>
        {/each}
      </div>
    </div>

    <!-- Campagne Push Segmentée -->
    <form
      method="POST"
      action="?/prepareCampaign"
      use:enhance
      class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
    >
      <div class="flex items-center gap-2">
        <Bell class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Campagne Push FCM</h3>
      </div>
      <p class="text-[12px] text-fast-ink-700">
        Calcule les jetons FCM actifs par ville/rôle et trace l'envoi dans le journal d'audit.
      </p>
      <select name="city_id" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
        <option value="">Toutes les villes UEMOA</option>
        {#each data.cities as c}
          <option value={c.id}>{c.name}</option>
        {/each}
      </select>
      <select name="target_role" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
        <option value="CLIENT">Passagers (Clients)</option>
        <option value="DRIVER">Chauffeurs (Zem & Taxi)</option>
      </select>
      <input
        type="text"
        name="title"
        required
        placeholder="Titre de la notification"
        class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]"
      />
      <textarea
        name="body"
        rows="3"
        required
        placeholder="Ex : -30% sur vos trajets Zem ce week-end avec le code COTONOU30."
        class="px-3 py-2 rounded-lg border border-neutral-300 text-[13px]"
      ></textarea>
      <Button type="submit" variant="primary" size="sm" class="w-full">
        Préparer & Auditer l'envoi
      </Button>
    </form>
  </div>
</div>
