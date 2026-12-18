import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminServiceClient, logAdminAudit } from '$lib/server/supabase';
import { isAdminRole } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const adminClient = createAdminServiceClient();
  const { count } = await adminClient
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'ADMIN_SUPER');

  const unauthorized = url.searchParams.get('error') === 'unauthorized';

  return {
    hasSuperAdmin: (count ?? 0) > 0,
    unauthorized,
    currentUserEmail: locals.user?.email ?? null
  };
};

export const actions: Actions = {
  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'login', error: 'Email et mot de passe requis.' });
    }

    const { data, error } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return fail(401, { mode: 'login', error: 'Identifiants invalides.' });
    }

    const { data: profile } = await locals.supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!profile || !profile.is_active || !isAdminRole(profile.role)) {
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

    const adminClient = createAdminServiceClient();
    const { count } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'ADMIN_SUPER');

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

    const { error: updateErr } = await adminClient
      .from('profiles')
      .update({
        role: 'ADMIN_SUPER',
        full_name: fullName,
        phone,
        is_active: true
      })
      .eq('id', created.user.id);

    if (updateErr) {
      return fail(500, { mode: 'bootstrap', error: updateErr.message });
    }

    await logAdminAudit({
      actorId: created.user.id,
      action: 'FIRST_ADMIN_BOOTSTRAP',
      targetTable: 'profiles',
      targetId: created.user.id,
      newData: { role: 'ADMIN_SUPER', email },
      ipAddress: getClientAddress()
    });

    await locals.supabase.auth.signInWithPassword({ email, password });
    throw redirect(303, '/');
  }
};
