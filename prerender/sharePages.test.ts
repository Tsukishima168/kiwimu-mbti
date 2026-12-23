import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderSharePage, SHARE_CODES } from './sharePages';

describe('result share previews', () => {
  it('gives all 32 results their own title and an image that exists', () => {
    expect(new Set(SHARE_CODES).size).toBe(32);
    const titles = SHARE_CODES.map(code => {
      const html = renderSharePage(code);
      expect(existsSync(`public/assets/share/${code}.jpg`), code).toBe(true);
      expect(html).toContain(`content="https://kiwimu.com/assets/share/${code}.jpg"`);
      expect(html).toContain(`location.replace('/?r=${code}&from=mbti_result_share')`);
      expect(html).toContain('content="noindex,follow"');
      return html.match(/<title>([^<]*)/)![1];
    });
    expect(new Set(titles).size).toBe(32);
  });

  it('sends only link-preview fetchers to the preview page, never a visitor', () => {
    const rule = JSON.parse(readFileSync('vercel.json', 'utf8')).redirects.find((entry: { destination: string }) => entry.destination === '/s/:type');
    const [query, agent] = rule.has;
    const matches = (value: string) => new RegExp(`^${agent.value}$`).test(value);
    for (const code of SHARE_CODES) expect(new RegExp(`^${query.value}$`).exec(code)?.groups?.type).toBe(code);
    expect(new RegExp(`^${query.value}$`).test('ABCD-T')).toBe(false);
    for (const bot of ['facebookexternalhit/1.1;line-poker/1.0', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)', 'Twitterbot/1.0', 'WhatsApp/2.23', 'meta-externalagent/1.1']) expect(matches(bot), bot).toBe(true);
    for (const person of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.0.0',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 350.0.0',
      'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0;]',
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    ]) expect(matches(person), person).toBe(false);
  });
});
