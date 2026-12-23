import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('optional LINE SDK loading', () => {
  let open: ReturnType<typeof vi.fn>;
  let page: { origin: string; href: string };
  const lineText = (type: string, dessert: string) => 'https://line.me/R/msg/text/?' + encodeURIComponent(`我在 Kiwimu 測出了靈魂甜點「${dessert}」！你是哪種甜點？👉 https://kiwimu.com/?r=${type}&from=mbti_line_share`);

  beforeEach(() => {
    open = vi.fn(() => ({}));
    page = { origin: 'https://kiwimu.com', href: 'https://kiwimu.com/quiz/result' };
    vi.stubGlobal('window', { open, location: page });
    vi.resetModules();
    vi.stubEnv('VITE_LINE_LIFF_ID', 'test-liff-id');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.doUnmock('@line/liff');
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not evaluate the SDK when importing the site helper', async () => {
    const evaluate = vi.fn(() => { throw new Error('storage getter denied'); });
    vi.doMock('@line/liff', evaluate);
    const helper = await import('./liffShare');
    expect(evaluate).not.toHaveBeenCalled();
    await expect(helper.initLiff()).resolves.toBe(false);
    expect(evaluate).toHaveBeenCalledOnce();
  });

  it('skips SDK loading when there is no configured LIFF ID', async () => {
    vi.stubEnv('VITE_LINE_LIFF_ID', '');
    const evaluate = vi.fn(() => { throw new Error('should not evaluate'); });
    vi.doMock('@line/liff', evaluate);
    const { initLiff } = await import('./liffShare');
    await expect(initLiff()).resolves.toBe(false);
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('returns a fallback when SDK evaluation rejects during a share', async () => {
    vi.doMock('@line/liff', () => { throw new Error('storage getter denied'); });
    const { shareResultToLine } = await import('./liffShare');
    await expect(shareResultToLine('ESTJ-A', '測試甜點')).resolves.toBe(false);
  });

  it('catches capability failures before invoking a share', async () => {
    const share = vi.fn();
    vi.doMock('@line/liff', () => ({ default: {
      isLoggedIn: () => true,
      isApiAvailable: () => { throw new Error('restricted browser'); },
      shareTargetPicker: share,
    } }));
    const { shareResultToLine } = await import('./liffShare');
    await expect(shareResultToLine('ESTJ-A', '測試甜點')).resolves.toBe(false);
    expect(share).not.toHaveBeenCalled();
  });

  it('preserves the real site destination and returns success only after sharing', async () => {
    const share = vi.fn().mockResolvedValue({ status: 'success' });
    const init = vi.fn().mockResolvedValue(undefined);
    vi.doMock('@line/liff', () => ({ default: {
      init,
      isLoggedIn: () => true,
      isApiAvailable: () => true,
      shareTargetPicker: share,
    } }));
    const { initLiff, shareResultToLine } = await import('./liffShare');
    await expect(initLiff()).resolves.toBe(true);
    expect(init).toHaveBeenCalledWith({ liffId: 'test-liff-id' });
    await expect(shareResultToLine('ESTJ-A', '測試甜點')).resolves.toBe(true);
    expect(share).toHaveBeenCalledOnce();
    const [message] = share.mock.calls[0][0];
    expect(message.contents.hero.action.uri).toBe('https://kiwimu.com/?r=ESTJ-A&from=mbti_line_share');
    expect(message.contents.footer.contents[0].action.uri).toBe(message.contents.hero.action.uri);
    expect(message.contents.body.contents[1].text).toBe('測試甜點');
    share.mockResolvedValue(undefined);
    await expect(shareResultToLine('ESTJ-A', '測試甜點')).resolves.toBe(false);
  });

  it('opens the LINE text share inside the tap itself when LIFF is not set up', async () => {
    vi.stubEnv('VITE_LINE_LIFF_ID', '');
    const { shareResultToLine } = await import('./liffShare');
    const result = shareResultToLine('ESTJ-A', '測試甜點');
    // 還沒 await：Safari 只允許點擊當下同步開視窗。
    expect(open).toHaveBeenCalledExactlyOnceWith(lineText('ESTJ-A', '測試甜點'));
    await expect(result).resolves.toBe(false);
    expect(open).toHaveBeenCalledOnce();
    expect(page.href).toBe('https://kiwimu.com/quiz/result');
  });

  it('navigates the current page when the new window is blocked', async () => {
    open.mockReturnValue(null);
    const { shareResultToLine } = await import('./liffShare');
    await shareResultToLine('ESTJ-A', '測試甜點');
    expect(page.href).toBe(lineText('ESTJ-A', '測試甜點'));
  });

  const withLiff = async (overrides: object) => {
    vi.doMock('@line/liff', () => ({ default: { init: async () => {}, isLoggedIn: () => true, isApiAvailable: () => true, ...overrides } }));
    const helper = await import('./liffShare');
    await helper.initLiff();
    return helper.shareResultToLine;
  };

  it('stays silent when the user dismisses the LIFF picker', async () => {
    const share = await withLiff({ shareTargetPicker: async () => undefined });
    await expect(share('ESTJ-A', '測試甜點')).resolves.toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(page.href).toBe('https://kiwimu.com/quiz/result');
  });

  it('falls back by navigating, not by a late window.open, when the LIFF picker fails', async () => {
    const share = await withLiff({ shareTargetPicker: async () => { throw new Error('forbidden'); } });
    await expect(share('ESTJ-A', '測試甜點')).resolves.toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(page.href).toBe(lineText('ESTJ-A', '測試甜點'));
  });

  it.each([
    ['not logged in', { isLoggedIn: () => false }],
    ['picker unsupported', { isApiAvailable: () => false }],
  ])('uses the text share when LIFF is ready but %s', async (_label, overrides) => {
    const picker = vi.fn();
    const share = await withLiff({ ...overrides, shareTargetPicker: picker });
    await share('ESTJ-A', '測試甜點');
    expect(picker).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledOnce();
  });
});
