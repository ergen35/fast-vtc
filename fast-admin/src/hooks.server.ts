import { createServerClient } from '@supabase/ssr';
import { error, redirect, type Handle } from '@sveltejs/kit';
import { getPublicSupabaseConfig } from '$lib/server/supabase';
import { canAccessModule, isAdminRole, type AdminModule, type AdminProfile } from '$lib/types';

const ROUTE_MODULE_MAP: Array<{ prefix: string; module: AdminModule }> = [
  { prefix: '/kyc', module: 'kyc' },
  { prefix: '/drivers', module: 'drivers' },
  { prefix: '/clients', module: 'clients' },
  { prefix: '/rides', module: 'rides' },
  { prefix: '/finance', module: 'finance' },
  { prefix: '/support', module: 'support' },
  { prefix: '/geo-marketing', module: 'geo-marketing' },
  { prefix: '/system', module: 'system' }
];

export const handle: Handle = async ({ event, resolve }) => {
  const { url, anonKey } = getPublicSupabaseConfig();
  event.locals.publicSupabaseConfig = { url, anonKey };

  const isHttps =
    event.url.protocol === 'https:' ||
    event.request.headers.get('x-forwarded-proto') === 'https';

  event.locals.supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => event.cookies.getAll(),
      setAll: (cookiesToSet: Array<{ name: string; value: string; options: Record<string, unknown> }>) => {
        for (const { name, value, options } of cookiesToSet) {
          event.cookies.set(name, value, {
            ...options,
            path: '/',
            secure: isHttps,
            sameSite: isHttps ? 'none' : 'lax'
          });
        }
      }
    }
  });

  event.locals.safeGetSession = async () => {
    const {
      data: { user },
      error: userErr
    } = await event.locals.supabase.auth.getUser();

    if (userErr || !user) {
      return { session: null, user: null };
    }

    const {
      data: { session }
    } = await event.locals.supabase.auth.getSession();

    return { session, user };
  };

  const { user } = await event.locals.safeGetSession();
  event.locals.user = user;
  event.locals.adminProfile = null;

  if (user) {
    const { data: profile, error: profileError } = await event.locals.supabase
      .from('profiles')
      .select('id, phone, full_name, role, city_id, is_active')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('[hooks] Profile lookup failed:', profileError.message);
    }

    if (profile && profile.is_active && isAdminRole(profile.role)) {
      event.locals.adminProfile = profile as AdminProfile;
    }
  }

  const pathname = event.url.pathname;
  const isLoginRoute = pathname === '/login' || pathname.startsWith('/login/');

  if (!isLoginRoute) {
    if (!event.locals.user) {
      throw redirect(303, '/login');
    }
    if (!event.locals.adminProfile) {
      throw redirect(303, '/login?error=unauthorized');
    }

    const matched = ROUTE_MODULE_MAP.find((r) => pathname.startsWith(r.prefix));
    if (matched && !canAccessModule(event.locals.adminProfile.role, matched.module)) {
      throw error(403, 'Accès refusé pour votre rôle administrateur.');
    }
  } else if (event.locals.adminProfile && pathname === '/login') {
    throw redirect(303, '/');
  }

  return resolve(event, {
    filterSerializedResponseHeaders(name) {
      return name === 'content-range' || name === 'x-supabase-api-version';
    }
  });
};
