<script lang="ts">
  interface Props {
    name?: string;
    value?: string;
    placeholder?: string;
    required?: boolean;
  }

  const DIAL_CODES = [
    { code: '+229', label: 'BJ (+229)' },
    { code: '+225', label: 'CI (+225)' },
    { code: '+221', label: 'SN (+221)' },
    { code: '+228', label: 'TG (+228)' },
    { code: '+226', label: 'BF (+226)' },
    { code: '+223', label: 'ML (+223)' },
    { code: '+227', label: 'NE (+227)' }
  ];

  let {
    name = 'phone',
    value = $bindable(''),
    placeholder = '97 00 00 00',
    required = false
  }: Props = $props();

  let dialCode = $state('+229');
  let localNumber = $state('');

  $effect(() => {
    const clean = localNumber.replace(/\s+/g, '');
    value = clean ? `${dialCode}${clean}` : '';
  });
</script>

<div class="flex items-stretch gap-2">
  <select
    aria-label="Indicatif pays UEMOA"
    bind:value={dialCode}
    class="min-h-[42px] px-2.5 py-2 rounded-lg bg-white border border-neutral-300 text-[13px] font-medium text-fast-ink-900 focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
  >
    {#each DIAL_CODES as dc}
      <option value={dc.code}>{dc.label}</option>
    {/each}
  </select>
  <input
    type="tel"
    bind:value={localNumber}
    {placeholder}
    {required}
    class="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-white border border-neutral-300 text-[14px] text-fast-ink-900 tabular-money focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
  />
  <input type="hidden" {name} {value} />
</div>
