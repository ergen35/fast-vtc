<script lang="ts">
  import { WifiOff } from 'lucide-svelte';

  interface Props {
    connected: boolean;
  }

  let { connected }: Props = $props();
</script>

{#if !connected}
  <div
    role="status"
    class="w-full px-4 py-2 bg-fast-orange-500 text-white text-[13px] font-medium flex items-center justify-center gap-2"
  >
    <WifiOff class="w-4 h-4 shrink-0" aria-hidden="true" />
    <span>Connexion Realtime instable — reconnexion en cours...</span>
  </div>
{/if}
