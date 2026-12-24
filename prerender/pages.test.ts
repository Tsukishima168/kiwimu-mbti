import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { V2_VARIANT_REPORTS } from '../data/v2VariantReports.generated';
import { V2_VARIANT_SUMMARIES } from '../data/v2VariantSummaries.generated';
import { buildPages } from './pages';
import { renderNotFound, renderPage } from './template';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const template = read('index.html');
const pages = buildPages({ checkoutEnabled: false });
const rendered = pages.map((page) => ({ ...page, full: renderPage(template, page.seo, page.html) }));
const compact = (value: string) => value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, '');
const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

describe('prerendered public pages', () => {
  it('covers every sitemap URL except the home page and the static legal files', () => {
    const urls = [...read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map(([, url]) => new URL(url).pathname)
      .filter((path) => path !== '/' && !path.endsWith('.html'));
    expect(pages.map((page) => page.path).sort()).toEqual(urls.sort());
    expect(pages).toHaveLength(40);
    // 新增頁面要一起寫上 lastmod，之後由建置自動更新。
    expect(read('public/sitemap.xml').match(/<lastmod>/g)).toHaveLength(urls.length + 9);
  });

  it('gives each page its own title, canonical and one h1, without home-page leftovers', () => {
    expect(new Set(pages.map((page) => page.seo.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.seo.description)).size).toBe(pages.length);
    for (const page of rendered) {
      expect(page.full).toContain(`<link rel="canonical" href="https://kiwimu.com${page.path}">`);
      expect(page.full).toContain('<meta name="robots" content="index,follow,max-image-preview:large">');
      expect(page.full.match(/<h1[\s>]/g), page.path).toHaveLength(1);
      expect(page.full, page.path).toMatch(/<meta property="og:image" content="https:\/\/[^"]+">/);
      expect(page.full).not.toContain('<main class="home-guide">');
      expect(page.full).not.toContain('https://kiwimu.com/#faq');
      for (const [, json] of page.full.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
        expect(() => JSON.parse(json)).not.toThrow();
      }
    }
  });

  it('never contains paid report text', () => {
    let checked = 0;
    for (const [fullType, report] of Object.entries(V2_VARIANT_REPORTS)) {
      const open = compact(strings(V2_VARIANT_SUMMARIES[fullType]).join('\n'));
      const all = compact(rendered.find((page) => page.path === `/read/${fullType}`)!.full);
      for (const paragraph of strings(report).flatMap((value) => value.split(/\n+/)).map(compact)) {
        if (paragraph.length < 14 || open.includes(paragraph)) continue;
        checked++;
        expect(all.includes(paragraph), `${fullType}: ${paragraph.slice(0, 20)}`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(read('prerender/pages.tsx')).not.toMatch(/from '[^']*v2VariantReports/);
  });

  it('does not freeze the time-limited offer into static HTML', () => {
    for (const page of rendered) expect(page.html, page.path).not.toContain('限時');
  });

  it('connects dessert buying guides directly to shop ordering and store menu with R3 from= attribution', () => {
    const expected = [
      ['/answers/tiramisu-guide', 'mbti_answers_tiramisu'],
      ['/answers/gift-guide', 'mbti_answers_gift'],
      ['/answers/soul-dessert', 'mbti_answers_soul_dessert'],
    ] as const;
    for (const [path, from] of expected) {
      const html = pages.find((page) => page.path === path)!.html;
      expect(html, path).toContain(`href="https://shop.kiwimu.com/?from=${from}"`);
      expect(html, path).toContain(`href="https://map.kiwimu.com/menu?from=${from}"`);
    }
  });

  it('links all 32 types from the answers hub, and every type to its other variant', () => {
    const hub = pages.find((page) => page.path === '/answers')!.html;
    for (const fullType of Object.keys(V2_VARIANT_SUMMARIES)) {
      expect(hub).toContain(`href="/read/${fullType}"`);
      const other = fullType.replace(/[AT]$/, (code) => (code === 'A' ? 'T' : 'A'));
      const typePage = rendered.find((page) => page.path === `/read/${fullType}`)!;
      expect(typePage.html).toContain(`href="/read/${other}"`);
      expect(typePage.full).toContain('"@type":"BreadcrumbList"');
      expect(typePage.full).toContain('"@type":"FAQPage"');
      expect(typePage.html).toContain(`${fullType} 常見問題`);
      expect(typePage.html).toContain('@kiwimu');
      expect(typePage.html.match(/href="\/read\/quiz\?start=1"/g)).toHaveLength(1);
      for (const path of ['shop.kiwimu.com/', 'map.kiwimu.com/menu']) {
        expect(typePage.html).toContain(`https://${path}?from=mbti_type_page&amp;mbti=${fullType.slice(0, 4)}`);
      }
    }
  });

  it('marks the 404 page noindex with no canonical', () => {
    const html = renderNotFound(template);
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
    expect(html).not.toContain('rel="canonical"');
  });

  it('only sends real app routes to the app shell, so unknown URLs return 404', () => {
    const sources: string[] = JSON.parse(read('vercel.json')).rewrites.map((rule: { source: string }) => rule.source);
    const toApp = (path: string) => sources.some((source) => new RegExp(`^${source}$`).test(path));
    for (const path of ['/quiz', '/quiz/result', '/quiz/archive', '/explore', '/state-test', '/read', '/read/library',
      '/read/quiz', '/read/INFP-A', '/v2/INFP-A', '/callback', '/auth/callback', '/result/INFP-A/og-render']) {
      expect(toApp(path), path).toBe(true);
    }
    for (const path of ['/no-such-page', '/answers/no-such-article', '/api/missing', '/assets/missing.js', '/quiz/nope', '/reader']) {
      expect(toApp(path), path).toBe(false);
    }
  });

  it('sends the old /v1 address (with or without trailing slash) to the quiz and touches no other route', () => {
    const redirects: Array<{ source: string; destination: string; permanent: boolean }> = JSON.parse(read('vercel.json')).redirects ?? [];
    // 目的地不帶查詢字串，Vercel 會把原網址的 ?from=… 等參數原樣帶過去。
    // 另一條只轉連結預覽程式，規則由 sharePages.test.ts 檢查。
    expect(redirects.filter(({ destination }) => destination !== '/s/:type')).toEqual([
      { source: '/v1', destination: '/quiz', permanent: false },
      { source: '/v1/', destination: '/quiz', permanent: false },
    ]);
  });
});

describe('public discovery', () => {
  it('defines each brand entity once and links to the public answer hub', () => {
    const ids = [...template.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap(([, raw]) => JSON.parse(raw)['@graph'].map((node: Record<string, string>) => node['@id']));
    expect(ids).toContain('https://map.kiwimu.com/#moonmoon');
    expect(new Set(ids).size).toBe(ids.length);
    expect(template).toContain('href="/answers"');
  });

  it('gives every legal translation a self canonical and reciprocal language links', () => {
    for (const page of ['privacy', 'terms']) {
      const locales = { 'zh-TW': '', en: '-en', ja: '-ja', ko: '-ko' };
      for (const suffix of Object.values(locales)) {
        const doc = read(`public/${page}${suffix}.html`);
        expect(doc).toContain(`rel="canonical" href="https://kiwimu.com/${page}${suffix}.html"`);
        for (const [lang, code] of Object.entries(locales)) {
          expect(doc).toContain(`hreflang="${lang}" href="https://kiwimu.com/${page}${code}.html"`);
        }
      }
    }
  });
});
