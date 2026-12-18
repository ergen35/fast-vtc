<script lang="ts">
  import { formatFcfa } from '$lib/types';

  interface Props {
    amount: number | bigint | null | undefined;
    signed?: boolean;
    class?: string;
  }

  let { amount, signed = false, class: extraClass = '' }: Props = $props();

  let num = $derived(Number(amount ?? 0));
  let prefix = $derived(signed && num > 0 ? '+' : '');
</script>

<span class="tabular-money whitespace-nowrap {extraClass}">
  {prefix}{formatFcfa(num)}
</span>
