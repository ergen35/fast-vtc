<script lang="ts">
  import { enhance } from '$app/forms';
  import { Lock, ShieldAlert, UserPlus } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import PhoneInput from '$lib/components/PhoneInput.svelte';

  let { data, form } = $props();

  let loading = $state(false);
  let activeTab = $state<'login' | 'bootstrap'>('login');

  $effect(() => {
    if (!data.hasSuperAdmin) {
      activeTab = 'bootstrap';
    }
  });
</script>

<div class="min-h-screen bg-fast-surface-light flex items-center justify-center p-4">
  <div class="w-full max-w-md bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 flex flex-col gap-6">
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2.5">
        <span
          class="w-9 h-9 rounded-lg bg-fast-amber-500 text-fast-ink-900 font-bold text-[18px] flex items-center justify-center"
        >
          F
        </span>
        <span class="text-[20px] font-bold tracking-tight text-fast-ink-900">Fast Admin</span>
      </div>
      <p class="text-[14px] text-fast-ink-700">
        Console de supervision opérations, KYC, finance et cartographie UEMOA.
      </p>
    </div>

    {#if data.unauthorized}
      <div
        role="alert"
        class="rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-fast-red-600 flex flex-col gap-2"
      >
        <div class="flex items-start gap-2">
          <ShieldAlert class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {#if data.signedOutUnauthorized}
              La session ({data.currentUserEmail ?? 'utilisateur'}) ne dispose pas d'un rôle administrateur actif et a été déconnectée.
            {:else}
              Votre session ({data.currentUserEmail ?? 'utilisateur'}) ne dispose pas d'un rôle administrateur actif.
            {/if}
          </span>
        </div>
        {#if data.sessionActive}
          <form method="POST" action="?/signOut" use:enhance class="flex justify-end">
            <button
              type="submit"
              class="px-2.5 py-1 rounded-md border border-red-300 bg-white text-[12px] font-semibold text-fast-red-600 hover:bg-red-100 cursor-pointer"
            >
              Réinitialiser la session
            </button>
          </form>
        {/if}
      </div>
    {/if}

    {#if !data.hasSuperAdmin}
      <div class="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-lg">
        <button
          type="button"
          onclick={() => (activeTab = 'bootstrap')}
          class="px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer {activeTab ===
          'bootstrap'
            ? 'bg-white text-fast-ink-900 shadow-xs'
            : 'text-fast-ink-700'}"
        >
          Initialiser Super Admin
        </button>
        <button
          type="button"
          onclick={() => (activeTab = 'login')}
          class="px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer {activeTab ===
          'login'
            ? 'bg-white text-fast-ink-900 shadow-xs'
            : 'text-fast-ink-700'}"
        >
          Connexion
        </button>
      </div>
    {/if}

    {#if activeTab === 'bootstrap' && !data.hasSuperAdmin}
      <form
        method="POST"
        action="?/bootstrap"
        use:enhance={() => {
          loading = true;
          return async ({ update }) => {
            loading = false;
            await update();
          };
        }}
        class="flex flex-col gap-4"
      >
        <div class="rounded-lg bg-fast-amber-100 p-3 text-[13px] text-fast-ink-900 flex flex-col gap-1">
          <span>
            Aucun Super Admin actif détecté en base. Créez le premier compte administrateur pour déverrouiller la console.
          </span>
          <span class="text-[12px] text-fast-ink-700">
            Les droits Super Admin sont stockés dans le profil Fast (<code>ADMIN_SUPER</code>), indépendamment du champ interne <code>is_super_admin</code> de Supabase Auth.
          </span>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="boot-name" class="text-[13px] font-semibold text-fast-ink-700">
            Nom complet
          </label>
          <input
            id="boot-name"
            name="full_name"
            type="text"
            required
            placeholder="Ex. Kossi Mensah"
            class="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-300 text-[14px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="text-[13px] font-semibold text-fast-ink-700">Téléphone</span>
          <PhoneInput name="phone" required />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="boot-email" class="text-[13px] font-semibold text-fast-ink-700">
            Email professionnel
          </label>
          <input
            id="boot-email"
            name="email"
            type="email"
            required
            placeholder="admin@fast.app"
            class="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-300 text-[14px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="boot-password" class="text-[13px] font-semibold text-fast-ink-700">
            Mot de passe (min. 8 caractères)
          </label>
          <input
            id="boot-password"
            name="password"
            type="password"
            required
            minlength="8"
            class="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-300 text-[14px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
          />
        </div>

        {#if form?.error && form?.mode === 'bootstrap'}
          <p role="alert" class="text-[13px] font-medium text-fast-red-600">{form.error}</p>
        {/if}

        <Button type="submit" {loading} class="w-full">
          <UserPlus class="w-4 h-4" aria-hidden="true" />
          <span>Créer le Super Admin</span>
        </Button>
      </form>
    {:else}
      <form
        method="POST"
        action="?/login"
        use:enhance={() => {
          loading = true;
          return async ({ update }) => {
            loading = false;
            await update();
          };
        }}
        class="flex flex-col gap-4"
      >
        <div class="flex flex-col gap-1.5">
          <label for="login-email" class="text-[13px] font-semibold text-fast-ink-700">
            Email administrateur
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            autocomplete="email"
            placeholder="operateur@fast.app"
            class="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-300 text-[14px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="login-password" class="text-[13px] font-semibold text-fast-ink-700">
            Mot de passe
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            required
            autocomplete="current-password"
            class="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-300 text-[14px] focus:outline-none focus:ring-2 focus:ring-fast-amber-500"
          />
        </div>

        {#if form?.error && form?.mode === 'login'}
          <p role="alert" class="text-[13px] font-medium text-fast-red-600">{form.error}</p>
        {/if}

        <Button type="submit" {loading} class="w-full">
          <Lock class="w-4 h-4" aria-hidden="true" />
          <span>Se connecter</span>
        </Button>
      </form>
    {/if}
  </div>
</div>
