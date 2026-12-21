import { expect, it, vi, afterEach } from 'vitest';

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it('keeps a preconfigured but unprovisioned build in preview', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://unprovisioned.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_' + 'fixture'.repeat(5));
  vi.stubEnv('VITE_KATOA_BACKEND_READY', 'false');
  const { isSupabaseConfigured } = await import('../supabase');
  expect(isSupabaseConfigured()).toBe(false);
});
