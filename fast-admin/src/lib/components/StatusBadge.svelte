<script lang="ts">
  interface Props {
    status: string;
    class?: string;
  }

  let { status, class: extraClass = '' }: Props = $props();

  const META: Record<string, { label: string; style: string }> = {
    ONLINE: { label: 'En ligne', style: 'text-fast-emerald-600 bg-emerald-50 border-emerald-200' },
    OFFLINE: { label: 'Hors ligne', style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200' },
    APPROVED: { label: 'Validé', style: 'text-fast-emerald-600 bg-emerald-50 border-emerald-200' },
    PENDING: { label: 'En attente', style: 'text-fast-orange-500 bg-orange-50 border-orange-200' },
    PROCESSING: { label: 'En traitement', style: 'text-fast-blue-600 bg-blue-50 border-blue-200' },
    DRAFT: { label: 'Brouillon', style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200' },
    REJECTED: { label: 'Rejeté', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    REJECTED_PARTIAL: {
      label: 'Rejet partiel',
      style: 'text-fast-red-600 bg-red-50 border-red-200'
    },
    SUSPENDED: { label: 'Suspendu', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    SEARCHING: { label: 'En recherche', style: 'text-fast-orange-500 bg-orange-50 border-orange-200' },
    ACCEPTED: { label: 'Acceptée', style: 'text-fast-blue-600 bg-blue-50 border-blue-200' },
    ARRIVING: { label: 'En approche', style: 'text-fast-blue-600 bg-blue-50 border-blue-200' },
    DRIVER_ARRIVED: { label: 'Chauffeur arrivé', style: 'text-fast-amber-700 bg-fast-amber-100 border-amber-300' },
    IN_PROGRESS: { label: 'En cours', style: 'text-fast-blue-600 bg-blue-50 border-blue-200' },
    COMPLETED: { label: 'Terminée', style: 'text-fast-emerald-600 bg-emerald-50 border-emerald-200' },
    PAID: { label: 'Payé', style: 'text-fast-emerald-600 bg-emerald-50 border-emerald-200' },
    FAILED: { label: 'Échoué', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    CANCELLED_BY_CLIENT: { label: 'Annulée client', style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200' },
    CANCELLED_BY_DRIVER: { label: 'Annulée chauffeur', style: 'text-fast-orange-500 bg-orange-50 border-orange-200' },
    CANCELLED_BY_ADMIN: { label: 'Annulée admin', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    NO_DRIVER_FOUND: { label: 'Sans chauffeur', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    OPEN: { label: 'Ouvert', style: 'text-fast-red-600 bg-red-50 border-red-200' },
    ACKNOWLEDGED: { label: 'Pris en charge', style: 'text-fast-orange-500 bg-orange-50 border-orange-200' },
    RESOLVED: { label: 'Résolu', style: 'text-fast-emerald-600 bg-emerald-50 border-emerald-200' },
    FALSE_ALARM: { label: 'Fausse alerte', style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200' },
    CLOSED: { label: 'Clôturé', style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200' },
    NEW: { label: 'Nouveau', style: 'text-fast-blue-600 bg-blue-50 border-blue-200' }
  };

  let info = $derived(
    META[status] ?? {
      label: status,
      style: 'text-fast-ink-700 bg-neutral-100 border-neutral-200'
    }
  );
</script>

<span
  class="inline-flex items-center px-2 py-0.5 rounded-md border text-[12px] leading-[16px] font-semibold whitespace-nowrap shrink-0 {info.style} {extraClass}"
>
  {info.label}
</span>
