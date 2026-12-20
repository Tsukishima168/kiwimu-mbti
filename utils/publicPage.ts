export function publicPage(raw: string, cookie: string): string | null {
  if (/(?:^|;\s*)kw_internal=1(?:;|$)/.test(cookie)) return null;
  try {
    const url = new URL(raw);
    if (url.origin !== 'https://kiwimu.com' || !/^\/(?:answers(?:\/[a-z0-9-]+)?|explore|quiz)?\/?$/.test(url.pathname)) return null;
    return url.origin + url.pathname;
  } catch { return null; }
}
