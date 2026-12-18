import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { isAdminRole } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const adminClient = createAdminServiceClient();
  const { count } = await adminClient
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'ADMIN_SUPER')
    .eq('is_active', true);

  const unauthorized = url.searchParams.get('error') === 'unauthorized';
  const currentUserEmail = locals.user?.email ?? null;
  let signedOutUnauthorized = false;

  if (unauthorized && locals.user && !locals.adminProfile) {
    await locals.supabase.auth.signOut();
    signedOutUnauthorized = true;
  }

  return {
    hasSuperAdmin: (count ?? 0) > 0,
    unauthorized,
    signedOutUnauthorized,
    sessionActive: Boolean(locals.user) && !signedOutUnauthorized,
    currentUserEmail
  };
};

export const actions: Actions = {
  signOut: async ({ locals }) => {
    await locals.supabase.auth.signOut();
    throw redirect(303, '/login');
  },

  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'login', error: 'Email et mot de passe requis.' });
    }

    await locals.supabase.auth.signOut();

    const { data, error } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return fail(401, { mode: 'login', error: 'Identifiants invalides.' });
    }

    const { data: profile, error: profileErr } = await locals.supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileErr || !profile || !profile.is_active || !isAdminRole(profile.role)) {
      await locals.supabase.auth.signOut();
      return fail(403, {
        mode: 'login',
        error: "Ce compte n'a pas les permissions d'administration Fast."
      });
    }

    throw redirect(303, '/');
  },

  bootstrap: async ({ request, locals, getClientAddress }) => {
    const form = await request.formData();
    const fullName = String(form.get('full_name') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (fullName.length < 3 || phone.length < 8 || !email.includes('@') || password.length < 8) {
      return fail(400, {
        mode: 'bootstrap',
        error: 'Renseignez nom complet, téléphone UEMOA, email valide et mot de passe (min. 8 caractères).'
      });
    }

    await locals.supabase.auth.signOut();

    const adminClient = createAdminServiceClient();
    const { count } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'ADMIN_SUPER')
      .eq('is_active', true);

    if ((count ?? 0) > 0) {
      return fail(403, {
        mode: 'login',
        error: 'Un compte Super Admin existe déjà. Connectez-vous.'
      });
    }

    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone }
    });

    if (createErr || !created.user) {
      return fail(400, {
        mode: 'bootstrap',
        error: createErr?.message ?? 'Impossible de créer le compte Super Admin.'
      });
    }

    const { data: upsertedProfile, error: upsertErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: created.user.id,
          role: 'ADMIN_SUPER',
          full_name: fullName,
          phone,
          is_active: true
        },
        { onConflict: 'id' }
      )
      .select('id, role, is_active')
      .single();

    if (upsertErr || !upsertedProfile || upsertedProfile.role !== 'ADMIN_SUPER' || !upsertedProfile.is_active) {
      // Rollback atomique : évite de laisser un compte Auth sans rôle ADMIN_SUPER
      await adminClient.auth.admin.deleteUser(created.user.id).catch(() => {});
      return fail(500, {
        mode: 'bootstrap',
        error:
          upsertErr?.message ??
          "Échec de l'attribution du rôle ADMIN_SUPER. Le compte temporaire a été annulé, veuillez réessayer."
      });
    }

    await adminClient
      .from('wallets')
      .upsert({ user_id: created.user.id, balance_xof: 0, credit_limit_xof: 0 }, { onConflict: 'user_id', ignoreDuplicates: true });

    await logAdminAudit({
      actorId: created.user.id,
      action: 'FIRST_ADMIN_BOOTSTRAP',
      targetTable: 'profiles',
      targetId: created.user.id,
      newData: { role: 'ADMIN_SUPER', email },
      ipAddress: getClientAddress()
    });

    const { error: signInErr } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (signInErr) {
      return fail(401, {
        mode: 'login',
        error: `Compte Super Admin créé, mais connexion automatique impossible : ${signInErr.message}`
      });
    }

    throw redirect(303, '/');
  }
};
