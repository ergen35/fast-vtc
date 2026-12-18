import { createBrowserClient, createServerClient, isBrowser } from '@supabase/ssr';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ data, depends, fetch }) => {
  depends('supabase:auth');

  const { url, anonKey } = data.publicSupabaseConfig;

  const supabase = isBrowser()
    ? createBrowserClient(url, anonKey, {
        global: { fetch }
      })
    : createServerClient(url, anonKey, {
        global: { fetch },
        cookies: {
          getAll() {
            return [];
          }
        }
      });

  return {
    ...data,
    supabase
  };
};
