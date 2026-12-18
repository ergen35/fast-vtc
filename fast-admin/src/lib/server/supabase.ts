import fs from 'node:fs';
import path from 'node:path';
import { env } from '$env/dynamic/private';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedDotEnv: { mtimeMs: number; values: Record<string, string> } | null = null;

function readRootEnvFallback(): Record<string, string> {
  const filePath = path.resolve(process.cwd(), '.env');
  try {
    if (!fs.existsSync(filePath)) return {};
    const stat = fs.statSync(filePath);
    if (cachedDotEnv && cachedDotEnv.mtimeMs === stat.mtimeMs) {
      return cachedDotEnv.values;
    }
    const out: Record<string, string> = {};
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in out) && val) {
        out[key] = val;
      }
    }
    cachedDotEnv = { mtimeMs: stat.mtimeMs, values: out };
    return out;
  } catch {
    return {};
  }
}

function getServerVar(name: string): string {
  return env[name] || process.env[name] || readRootEnvFallback()[name] || '';
}

export function getPublicSupabaseConfig(): { url: string; anonKey: string } {
  const url = getServerVar('SUPABASE_URL') || getServerVar('PUBLIC_SUPABASE_URL');
  const anonKey = getServerVar('SUPABASE_ANON_KEY') || getServerVar('PUBLIC_SUPABASE_ANON_KEY');

  if (!url || !anonKey) {
    throw new Error('Variables SUPABASE_URL et SUPABASE_ANON_KEY requises côté serveur.');
  }
  return { url, anonKey };
}

export function createAdminServiceClient(): SupabaseClient {
  const { url } = getPublicSupabaseConfig();
  const serviceKey = getServerVar('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) {
    throw new Error('Variable SUPABASE_SERVICE_ROLE_KEY requise pour les actions privilégiées.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function logAdminAudit(params: {
  actorId: string;
  action: string;
  targetTable: string;
  targetId: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  ipAddress?: string | null;
}) {
  try {
    const adminClient = createAdminServiceClient();
    await adminClient.from('audit_logs').insert({
      actor_id: params.actorId,
      action: params.action,
      target_table: params.targetTable,
      target_id: params.targetId,
      old_data: params.oldData ?? null,
      new_data: params.newData ?? null,
      ip_address: params.ipAddress ?? null
    });
  } catch (err) {
    console.error('[Fast Admin] Audit log write warning:', err);
  }
}
