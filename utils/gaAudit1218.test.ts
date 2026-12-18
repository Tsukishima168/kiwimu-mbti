import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 2026-12-18 審查修正：著陸頁 page_view 不重複、測驗完成立即設 MBTI 使用者屬性、直接送 gtag 的 helper 也改名保留欄位。
describe('GA audit fixes 2026-12-18', () => {
  let calls: unknown[][];
  beforeEach(() => {
    vi.resetModules();
    calls = [];
    const gtag = (...args: unknown[]) => { calls.push(args); };
    vi.stubGlobal('gtag', gtag);
    vi.stubGlobal('document', { cookie: '', referrer: '' } as unknown as Document);
    vi.stubGlobal('window', { location: { hostname: 'kiwimu.com', search: '' }, gtag });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('skips only the first trackPageView of a load (config already sent the landing page_view)', async () => {
    const { trackPageView } = await import('./analytics');
    trackPageView('/');
    trackPageView('/quiz/1');
    trackPageView('/quiz/2');
    const views = calls.filter((c) => c[0] === 'event' && c[1] === 'page_view');
    expect(views.map((c) => (c[2] as Record<string, unknown>).page_name)).toEqual(['/quiz/1', '/quiz/2']);
  });

  it('sets mbti user properties as soon as a valid result is recorded', async () => {
    const { recordMbtiResult } = await import('./attribution');
    recordMbtiResult('INFJ-T');
    expect(calls).toContainEqual(['set', 'user_properties', { mbti_type: 'INFJ', mbti_variant: 'INFJ-T' }]);
    calls.length = 0;
    recordMbtiResult('bogus');
    expect(calls).toEqual([]);
  });

  it('renames traffic-source keys in the cross-site and v2 helpers', async () => {
    const cross = await import('./crossSiteTracking');
    const v2 = await import('../components/v2/v2Analytics');
    cross.trackEvent('cross_test', { source: 'line', campaign: 'x', keep: 1 });
    v2.trackV2Event('v2_complete', { medium: 'qr', keep: 2 });
    const [, , p1] = calls.find((c) => c[1] === 'cross_test')!;
    const [, , p2] = calls.find((c) => c[1] === 'v2_complete')!;
    expect(p1).toMatchObject({ trigger_source: 'line', trigger_campaign: 'x', keep: 1 });
    expect(p1).not.toHaveProperty('source');
    expect(p2).toMatchObject({ trigger_medium: 'qr', keep: 2 });
    expect(p2).not.toHaveProperty('medium');
  });
});
