<script lang="ts">
  import '../app.css';
  import { invalidate } from '$app/navigation';
  import { onMount } from 'svelte';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import TopBar from '$lib/components/TopBar.svelte';
  import ConnectionBanner from '$lib/components/ConnectionBanner.svelte';

  let { data, children } = $props();

  let mobileMenuOpen = $state(false);
  let realtimeConnected = $state(true);

  onMount(() => {
    const {
      data: { subscription }
    } = data.supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.expires_at !== data.session?.expires_at) {
        invalidate('supabase:auth');
      }
    });

    const opsChannel = data.adminProfile
      ? data.supabase
          .channel('admin-global-badges')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'sos_alerts' },
            () => invalidate('supabase:auth')
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'kyc_documents' },
            () => invalidate('supabase:auth')
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'withdrawal_requests' },
            () => invalidate('supabase:auth')
          )
          .subscribe((status) => {
            realtimeConnected = status === 'SUBSCRIBED';
          })
      : null;

    return () => {
      subscription.unsubscribe();
      if (opsChannel) data.supabase.removeChannel(opsChannel);
    };
  });
</script>

{#if data.adminProfile}
  <div class="min-h-screen flex bg-fast-surface-light text-fast-ink-900">
    <Sidebar
      admin={data.adminProfile}
      openMobile={mobileMenuOpen}
      onCloseMobile={() => (mobileMenuOpen = false)}
      pendingKycCount={data.badges.pendingKycCount}
      openSosCount={data.badges.openSosCount}
      pendingWithdrawalsCount={data.badges.pendingWithdrawalsCount}
    />

    <div class="flex-1 min-w-0 flex flex-col">
      <ConnectionBanner connected={realtimeConnected} />
      <TopBar
        onOpenMobile={() => (mobileMenuOpen = true)}
        openSosCount={data.badges.openSosCount}
      />

      <main class="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
        {@render children()}
      </main>
    </div>
  </div>
{:else}
  {@render children()}
{/if}
