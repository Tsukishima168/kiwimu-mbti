import { expect, it, vi } from 'vitest';

const rpc = vi.fn().mockResolvedValue({ error: null });
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ rpc, auth: {
    getSession: () => new Promise(() => {}),
    onAuthStateChange: () => ({ data: { subscription: {} } }),
  } }),
}));
vi.mock('./authStorage', () => ({ createSharedAuthStorage: () => ({}) }));

it('defers writes and counts a visit only on entry', async () => {
  vi.stubEnv('VITE_MOON_ISLAND_SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('VITE_MOON_ISLAND_SUPABASE_ANON_KEY', 'test');
  vi.useFakeTimers();
  try {
    const { trackSsoEvent } = await import('./supabaseAuthBridge');
    trackSsoEvent('login_success');
    trackSsoEvent('quiz_completed', { version: 'v2-tw-40' });
    expect(rpc).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    expect(rpc.mock.calls.filter(([name]) => name === 'insert_user_event')
      .map(([, body]) => body.p_event_type)).toEqual(['login_success', 'site_visited', 'quiz_completed']);
  } finally {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});
