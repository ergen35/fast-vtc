<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Loader2 } from 'lucide-svelte';

  interface Props {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    type?: 'button' | 'submit' | 'reset';
    loading?: boolean;
    disabled?: boolean;
    size?: 'sm' | 'md';
    class?: string;
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
  }

  let {
    variant = 'primary',
    type = 'button',
    loading = false,
    disabled = false,
    size = 'md',
    class: extraClass = '',
    onclick,
    children
  }: Props = $props();

  const variantClasses: Record<string, string> = {
    primary:
      'bg-fast-amber-500 text-fast-ink-900 hover:bg-fast-amber-700 focus-visible:ring-fast-ink-900',
    secondary:
      'bg-fast-ink-900 text-white hover:bg-fast-ink-700 focus-visible:ring-fast-amber-500',
    danger:
      'bg-fast-red-600 text-white hover:bg-red-700 focus-visible:ring-fast-red-600',
    ghost:
      'bg-white text-fast-ink-700 border border-neutral-200 hover:bg-neutral-50 focus-visible:ring-fast-ink-900'
  };

  const sizeClasses: Record<string, string> = {
    sm: 'min-h-[36px] px-3 py-1.5 text-[13px]',
    md: 'min-h-[42px] px-4 py-2 text-[14px]'
  };
</script>

<button
  {type}
  disabled={disabled || loading}
  {onclick}
  class="inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 {variantClasses[variant]} {sizeClasses[size]} {extraClass}"
>
  {#if loading}
    <Loader2 class="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
  {/if}
  {@render children()}
</button>
