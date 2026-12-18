<script lang="ts">
  import { enhance } from '$app/forms';
  import { Briefcase, Shield, Trash2, UserPlus } from 'lucide-svelte';
  import Button from '$lib/components/Button.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import { ADMIN_ROLES, formatDateTime, ROLE_LABELS } from '$lib/types';

  let { data, form } = $props();
  let confirmDeleteId = $state<string | null>(null);
</script>

<div class="flex flex-col gap-6">
  <div>
    <h2 class="text-[22px] font-bold tracking-tight text-fast-ink-900">
      Équipe Admin, Audit Logs & Leads B2B
    </h2>
    <p class="text-[14px] text-fast-ink-700 mt-0.5">
      Gestion des accès RBAC, traçabilité immuable des actions sensibles et demandes partenaires.
    </p>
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

  <!-- Équipe Admin & Création -->
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
    <div class="xl:col-span-2 bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div class="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
        <Shield class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Équipe Back-Office ({data.team.length})</h3>
      </div>

      <div class="divide-y divide-neutral-200">
        {#each data.team as member}
          <div class="p-4 flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-[180px]">
              <div class="font-semibold text-[14px] text-fast-ink-900">
                {member.full_name || 'Administrateur'}
                {#if member.id === data.currentAdminId}
                  <span class="text-[11px] text-fast-amber-700 font-bold ml-1">(Vous)</span>
                {/if}
              </div>
              <div class="text-[12px] text-fast-ink-700 tabular-money">{member.phone}</div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <form method="POST" action="?/updateAdminMember" use:enhance class="flex flex-wrap items-center gap-2">
                <input type="hidden" name="member_id" value={member.id} />

                <select name="role" value={member.role} class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 text-[13px] bg-white">
                  {#each ADMIN_ROLES as r}
                    <option value={r}>{ROLE_LABELS[r]}</option>
                  {/each}
                </select>

                <select name="city_id" value={member.city_id ?? ''} class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 text-[13px] bg-white">
                  <option value="">Toutes villes</option>
                  {#each data.cities as c}
                    <option value={c.id}>{c.name}</option>
                  {/each}
                </select>

                <label class="inline-flex items-center gap-1.5 text-[13px] font-medium">
                  <input type="checkbox" name="is_active" checked={member.is_active} class="accent-fast-amber-500" />
                  Actif
                </label>

                <Button type="submit" variant="ghost" size="sm">Enregistrer</Button>
              </form>

              {#if member.id !== data.currentAdminId}
                {#if confirmDeleteId === member.id}
                  <form
                    method="POST"
                    action="?/deleteAdminMember"
                    use:enhance={() => {
                      return async ({ update }) => {
                        confirmDeleteId = null;
                        await update();
                      };
                    }}
                    class="inline-flex items-center gap-1.5"
                  >
                    <input type="hidden" name="member_id" value={member.id} />
                    <button
                      type="submit"
                      class="min-h-[36px] px-2.5 rounded-lg bg-fast-red-600 text-white text-[12px] font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onclick={() => (confirmDeleteId = null)}
                      class="min-h-[36px] px-2.5 rounded-lg border border-neutral-300 text-[12px] font-medium text-fast-ink-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                  </form>
                {:else}
                  <button
                    type="button"
                    onclick={() => (confirmDeleteId = member.id)}
                    title="Supprimer cet administrateur"
                    aria-label="Supprimer {member.full_name || member.phone}"
                    class="min-h-[36px] px-2.5 rounded-lg border border-red-200 text-fast-red-600 hover:bg-red-50 transition-colors cursor-pointer inline-flex items-center justify-center"
                  >
                    <Trash2 class="w-4 h-4" aria-hidden="true" />
                  </button>
                {/if}
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </div>

    <!-- Ajouter un administrateur -->
    <form
      method="POST"
      action="?/createAdminMember"
      use:enhance
      class="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3 h-fit"
    >
      <div class="flex items-center gap-2">
        <UserPlus class="w-4 h-4 text-fast-amber-700" />
        <h3 class="text-[15px] font-bold text-fast-ink-900">Créer un accès équipe</h3>
      </div>

      <input type="text" name="full_name" required placeholder="Nom complet" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]" />
      <input type="email" name="email" required placeholder="prenom@fast.africa" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]" />
      <input type="tel" name="phone" required placeholder="+22997000001" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 tabular-money text-[13px]" />
      <input type="password" name="password" required minlength="8" placeholder="Mot de passe (8+ car.)" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px]" />

      <select name="role" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
        {#each ADMIN_ROLES as r}
          <option value={r}>{ROLE_LABELS[r]}</option>
        {/each}
      </select>

      <select name="city_id" class="min-h-[38px] px-3 rounded-lg border border-neutral-300 text-[13px] bg-white">
        <option value="">Scope : Toutes les villes</option>
        {#each data.cities as c}
          <option value={c.id}>Ville : {c.name}</option>
        {/each}
      </select>

      <Button type="submit" variant="primary" class="w-full">Créer le compte admin</Button>
    </form>
  </div>

  <!-- Leads Partenaires B2B -->
  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
      <Briefcase class="w-4 h-4 text-fast-amber-700" />
      <h3 class="text-[15px] font-bold text-fast-ink-900">
        Demandes Partenaires & Flottes ({data.leads.length})
      </h3>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-fast-ink-700">
            <th class="py-2.5 px-4">Contact</th>
            <th class="py-2.5 px-4">Type</th>
            <th class="py-2.5 px-4">Message</th>
            <th class="py-2.5 px-4">Statut</th>
            <th class="py-2.5 px-4 text-right">Mettre à jour</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200 text-[13px]">
          {#if data.leads.length === 0}
            <tr>
              <td colspan="5" class="py-8 text-center text-fast-ink-700">Aucune demande B2B reçue.</td>
            </tr>
          {:else}
            {#each data.leads as lead}
              <tr>
                <td class="py-3 px-4">
                  <div class="font-semibold text-fast-ink-900">
                    {lead.contact_name} {lead.company_name ? `(${lead.company_name})` : ''}
                  </div>
                  <div class="text-[12px] text-fast-ink-700 tabular-money">
                    {lead.phone} {lead.email ? `· ${lead.email}` : ''}
                  </div>
                </td>
                <td class="py-3 px-4 font-medium">{lead.lead_type}</td>
                <td class="py-3 px-4 max-w-[320px] truncate">{lead.message}</td>
                <td class="py-3 px-4"><StatusBadge status={lead.status} /></td>
                <td class="py-3 px-4 text-right">
                  <form method="POST" action="?/updateLeadStatus" use:enhance class="inline-flex items-center gap-2">
                    <input type="hidden" name="lead_id" value={lead.id} />
                    <select name="status" value={lead.status} class="min-h-[32px] px-2 rounded border border-neutral-300 text-[12px] bg-white">
                      <option value="NEW">Nouveau</option>
                      <option value="CONTACTED">Contacté</option>
                      <option value="QUALIFIED">Qualifié</option>
                      <option value="ARCHIVED">Archivé</option>
                    </select>
                    <Button type="submit" variant="ghost" size="sm">OK</Button>
                  </form>
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Journal d'Audit Immuable -->
  <div class="bg-white border border-neutral-200 rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
      <h3 class="text-[15px] font-bold text-fast-ink-900">
        Journal d'audit immuable ({data.auditLogs.length})
      </h3>
      <form method="GET" class="flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="action"
          value={data.filters.action}
          placeholder="Action (ex: KYC_APPROVE...)"
          class="min-h-[34px] px-3 rounded-lg border border-neutral-300 text-[13px]"
        />
        <input
          type="search"
          name="table"
          value={data.filters.table}
          placeholder="Table (ex: wallets)"
          class="min-h-[34px] px-3 rounded-lg border border-neutral-300 text-[13px]"
        />
        <button type="submit" class="min-h-[34px] px-3 rounded-lg bg-fast-ink-900 text-white text-[13px] font-semibold cursor-pointer">
          Filtrer
        </button>
      </form>
    </div>

    <div class="divide-y divide-neutral-200 text-[13px]">
      {#if data.auditLogs.length === 0}
        <p class="py-8 text-center text-fast-ink-700">Aucune entrée d'audit.</p>
      {:else}
        {#each data.auditLogs as log}
          <div class="p-4 flex flex-col gap-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-bold text-fast-ink-900 tabular-money">{log.action}</span>
                <span class="text-fast-ink-700">sur <code>{log.target_table}</code></span>
                <span class="text-fast-ink-400 tabular-money">#{log.target_id.slice(0, 12)}</span>
              </div>
              <span class="text-[12px] text-fast-ink-700 tabular-money">
                {log.actor_label} · {formatDateTime(log.created_at)}
              </span>
            </div>
            {#if log.old_data || log.new_data}
              <details class="text-[12px] text-fast-ink-700">
                <summary class="cursor-pointer font-medium text-fast-blue-600">Voir le diff JSON</summary>
                <div class="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[11px] bg-neutral-50 p-2.5 rounded border border-neutral-200 overflow-x-auto">
                  <div><strong>Avant :</strong> {JSON.stringify(log.old_data)}</div>
                  <div><strong>Après :</strong> {JSON.stringify(log.new_data)}</div>
                </div>
              </details>
            {/if}
          </div>
        {/each}
      {/if}
    </div>
  </div>
</div>
