<script lang="ts">
  import { enhance } from '$app/forms';
  import {
    ArrowLeft,
    CheckCircle2,
    ExternalLink,
    FileText,
    RotateCw,
    XCircle,
    ZoomIn,
    ZoomOut
  } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { formatDateTime, vehicleLabel } from '$lib/types';

  let { data, form } = $props();

  let zoomByDoc = $state<Record<string, number>>({});
  let rotByDoc = $state<Record<string, number>>({});
  let selectedRejectIds = $state<string[]>([]);

  function getZoom(id: string): number {
    return zoomByDoc[id] ?? 1;
  }

  function getRot(id: string): number {
    return rotByDoc[id] ?? 0;
  }

  function adjustZoom(id: string, delta: number) {
    const next = Math.min(2.5, Math.max(0.75, Number((getZoom(id) + delta).toFixed(2))));
    zoomByDoc = { ...zoomByDoc, [id]: next };
  }

  function rotateDoc(id: string) {
    rotByDoc = { ...rotByDoc, [id]: (getRot(id) + 90) % 360 };
  }

  function toggleRejectId(id: string) {
    if (selectedRejectIds.includes(id)) {
      selectedRejectIds = selectedRejectIds.filter((x) => x !== id);
    } else {
      selectedRejectIds = [...selectedRejectIds, id];
    }
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <a
        href="/kyc"
        class="p-2 rounded-lg border border-neutral-200 bg-white text-fast-ink-700 hover:bg-neutral-50"
        aria-label="Retour à la file KYC"
      >
        <ArrowLeft class="w-4 h-4" />
      </a>
      <div>
        <div class="flex items-center gap-2.5">
          <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
            {data.driver.full_name}
          </h2>
          <StatusBadge status={data.driver.kyc_status} />
        </div>
        <p class="text-[13px] text-fast-ink-700 mt-0.5 tabular-money">
          {data.driver.phone} · {data.driver.city_name} · Mis à jour {formatDateTime(data.driver.updated_at)}
        </p>
      </div>
    </div>

    <a
      href="/drivers/{data.driver.user_id}"
      class="text-[13px] font-semibold text-fast-blue-600 hover:underline"
    >
      Voir la fiche complète chauffeur ->
    </a>
  </div>

  {#if form?.error}
    <div class="p-3.5 rounded-lg bg-red-50 border border-red-200 text-[13px] font-medium text-fast-red-600">
      {form.error}
    </div>
  {/if}
  {#if form?.success && form?.message}
    <div class="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[13px] font-medium text-fast-emerald-600">
      {form.message}
    </div>
  {/if}

  {#if data.driver.kyc_rejection_reason}
    <div class="p-3.5 rounded-lg bg-orange-50 border border-orange-200 text-[13px] text-fast-ink-900">
      <strong>Motif précédent :</strong> {data.driver.kyc_rejection_reason}
    </div>
  {/if}

  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <!-- Pièces justificatives avec Signed URLs 300s + Zoom/Rotation -->
    <div class="xl:col-span-2 flex flex-col gap-4">
      {#if data.documents.length === 0}
        <div class="bg-white border border-neutral-200 rounded-xl p-8 text-center text-[14px] text-fast-ink-700">
          Aucune pièce justificative téléversée pour ce chauffeur.
        </div>
      {:else}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          {#each data.documents as doc}
            {@const checked = selectedRejectIds.includes(doc.id)}
            <div class="bg-white border {checked ? 'border-fast-red-600' : 'border-neutral-200'} rounded-xl p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-[14px] font-semibold text-fast-ink-900 truncate">
                    {doc.doc_label}
                  </div>
                  {#if doc.expires_at}
                    <div class="text-[12px] text-fast-ink-700 tabular-money">
                      Expire le {doc.expires_at}
                    </div>
                  {/if}
                </div>
                <StatusBadge status={doc.status} />
              </div>

              <div class="h-[240px] rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden flex items-center justify-center relative">
                {#if doc.signed_url && !doc.is_pdf}
                  <img
                    src={doc.signed_url}
                    alt={doc.doc_label}
                    class="max-h-full max-w-full object-contain transition-transform duration-150"
                    style="transform: scale({getZoom(doc.id)}) rotate({getRot(doc.id)}deg);"
                  />
                {:else if doc.signed_url && doc.is_pdf}
                  <a
                    href={doc.signed_url}
                    target="_blank"
                    rel="noreferrer"
                    class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-neutral-300 text-[13px] font-semibold text-fast-ink-900 hover:bg-neutral-100"
                  >
                    <FileText class="w-4 h-4 text-fast-red-600" />
                    Ouvrir le PDF sécurisé
                    <ExternalLink class="w-3.5 h-3.5" />
                  </a>
                {:else}
                  <span class="text-[13px] text-fast-ink-700 px-4 text-center">
                    Fichier introuvable dans le stockage sécurisé ({doc.storage_path}).
                  </span>
                {/if}
              </div>

              <div class="flex items-center justify-between gap-2 pt-1">
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    onclick={() => adjustZoom(doc.id, -0.25)}
                    aria-label="Dézoomer"
                    class="p-1.5 rounded border border-neutral-200 text-fast-ink-700 hover:bg-neutral-100 cursor-pointer"
                  >
                    <ZoomOut class="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onclick={() => adjustZoom(doc.id, 0.25)}
                    aria-label="Zoomer"
                    class="p-1.5 rounded border border-neutral-200 text-fast-ink-700 hover:bg-neutral-100 cursor-pointer"
                  >
                    <ZoomIn class="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onclick={() => rotateDoc(doc.id)}
                    aria-label="Pivoter à 90 degrés"
                    class="p-1.5 rounded border border-neutral-200 text-fast-ink-700 hover:bg-neutral-100 cursor-pointer"
                  >
                    <RotateCw class="w-4 h-4" />
                  </button>
                </div>

                <label class="inline-flex items-center gap-2 text-[12px] font-semibold text-fast-red-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checked}
                    onchange={() => toggleRejectId(doc.id)}
                    class="w-4 h-4 accent-fast-red-600"
                  />
                  Rejeter cette pièce
                </label>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- Panneau Véhicule & Décision -->
    <div class="flex flex-col gap-4">
      <div class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
        <h3 class="text-[15px] font-bold text-fast-ink-900">Véhicule(s) déclaré(s)</h3>
        {#if data.vehicles.length === 0}
          <p class="text-[13px] text-fast-ink-700">Aucun véhicule enregistré.</p>
        {:else}
          <div class="divide-y divide-neutral-200">
            {#each data.vehicles as v}
              <div class="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1 text-[13px]">
                <div class="font-semibold text-fast-ink-900">
                  {vehicleLabel(v.vehicle_type)} — {v.brand} {v.model} ({v.color})
                </div>
                <div class="text-fast-ink-700 tabular-money">
                  Plaque : <strong>{v.plate_number}</strong>
                  {#if v.zem_vest_number}
                    · Chasuble Zem : <strong>{v.zem_vest_number}</strong>
                  {/if}
                  {#if v.year}
                    · Année {v.year}
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <!-- Validation globale -->
      <form
        method="POST"
        action="?/approveDriver"
        use:enhance
        class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
      >
        <h3 class="text-[15px] font-bold text-fast-ink-900">Validation complète</h3>
        <p class="text-[13px] text-fast-ink-700">
          Approuve l'ensemble des pièces et autorise le chauffeur à passer en ligne.
        </p>
        <label class="flex flex-col gap-1.5 text-[13px] font-medium text-fast-ink-700">
          Catégorie active
          <select
            name="active_vehicle_type"
            value={data.driver.active_vehicle_type || data.vehicles[0]?.vehicle_type || 'ZEM'}
            class="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[14px] text-fast-ink-900 bg-white"
          >
            <option value="ZEM">Fast Zem</option>
            <option value="TAXI_STANDARD">Fast Taxi</option>
            <option value="TAXI_COMFORT">Fast Confort</option>
          </select>
        </label>
        <Button type="submit" variant="primary" class="w-full">
          <CheckCircle2 class="w-4 h-4" />
          Approuver le chauffeur
        </Button>
      </form>

      <!-- Rejet partiel ciblé -->
      <form
        method="POST"
        action="?/partialReject"
        use:enhance
        class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
      >
        <h3 class="text-[15px] font-bold text-fast-ink-900">Rejet partiel ({selectedRejectIds.length})</h3>
        <p class="text-[12px] text-fast-ink-700">
          Cochez les pièces non conformes à gauche : seules ces pièces seront demandées à nouveau.
        </p>
        {#each selectedRejectIds as rid}
          <input type="hidden" name="reject_doc_ids" value={rid} />
        {/each}
        <select
          name="preset_reason"
          class="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px] bg-white"
        >
          <option value="">Motif standard (optionnel)...</option>
          <option value="Photo floue ou illisible">Photo floue ou illisible</option>
          <option value="Document expiré">Document expiré</option>
          <option value="Plaque ou numéro de chasuble non concordant">Plaque ou chasuble non concordant</option>
          <option value="Selfie ne correspondant pas à la pièce d'identité">Selfie non concordant</option>
        </select>
        <textarea
          name="custom_reason"
          rows="2"
          placeholder="Précision pour le chauffeur..."
          class="px-3 py-2 rounded-lg border border-neutral-300 text-[13px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
        ></textarea>
        <Button type="submit" variant="danger" class="w-full" disabled={selectedRejectIds.length === 0}>
          <XCircle class="w-4 h-4" />
          Rejeter la sélection
        </Button>
      </form>

      <!-- Suspension -->
      <form
        method="POST"
        action="?/suspendDriver"
        use:enhance
        class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3"
      >
        <h3 class="text-[15px] font-bold text-fast-ink-900">Suspension administrative</h3>
        <input
          type="text"
          name="suspend_reason"
          placeholder="Motif de suspension..."
          class="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-[13px]"
        />
        <Button type="submit" variant="ghost" size="sm" class="w-full text-fast-red-600">
          Suspendre le compte
        </Button>
      </form>
    </div>
  </div>
</div>
