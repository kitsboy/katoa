import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

// A public key can outlive the database. Opt in only after the project,
// migrations, storage and login have been verified in this environment.
const ready = import.meta.env.VITE_KATOA_BACKEND_READY === 'true' && import.meta.env.VITE_DEMO_MODE !== 'true';
const supabaseUrl = (ready && import.meta.env.VITE_SUPABASE_URL) || 'https://placeholder.supabase.co';
const supabaseAnonKey = (ready && import.meta.env.VITE_SUPABASE_ANON_KEY) || 'placeholder-key';

if (import.meta.env.DEV && (supabaseUrl.includes('placeholder') || supabaseAnonKey === 'placeholder-key')) {
  console.warn('[KATOA] Supabase is using placeholder config — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local');
}

let supabase: SupabaseClient<Database>;

try {
  supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
} catch {
  supabase = createClient<Database>('https://placeholder.supabase.co', 'placeholder', {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
}

export { supabase };
export type { Database };

/** Coerce Supabase row data when generic inference is incomplete. */
export function asRow<T>(data: unknown): T | null {
  return (data ?? null) as T | null;
}

export function asRows<T>(data: unknown): T[] {
  return (data ?? []) as T[];
}

/** True when a real Supabase project is configured (not placeholder). */
export function isSupabaseConfigured(): boolean {
  // Real Supabase anon keys are JWTs (eyJ…). A stale project URL with a bogus
  // key would still fire DNS-failing queries — require a genuine key too.
  return (
    !supabaseUrl.includes('placeholder') &&
    (supabaseAnonKey.startsWith('eyJ') || supabaseAnonKey.startsWith('sb_publishable_')) &&
    supabaseAnonKey.length > 20 &&
    Boolean(import.meta.env.VITE_SUPABASE_URL)
  );
}