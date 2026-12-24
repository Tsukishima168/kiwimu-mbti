import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEY, planHost } from './indexnow/submit.mjs';

const H = 'example.test';
const u = (path) => `https://${H}${path}`;
const html = (text, head = '') => ({ status: 200, headers: {}, text: `<html><head>${head}</head><body>${text}</body></html>` });
const site = (pages, dates = {}) => async (url) => (url === u('/sitemap.xml')
  ? { status: 200, headers: {}, text: Object.entries(pages).filter(([, page]) => page.listed !== false).map(([path]) => `<url><loc>${u(path)}</loc>${dates[path] ? `<lastmod>${dates[path]}</lastmod>` : ''}</url>`).join('') }
  : pages[new URL(url).pathname] ?? { status: 404, headers: {}, text: '' });
const plan = (pages, previous, dates) => planHost(H, previous, { get: site(pages, dates), since: '2026-01-10' });

const first = await plan({ '/a': html('甲'), '/b': html('乙'), '/hidden': html('丙', '<meta name="robots" content="noindex">') }, undefined, { '/a': '2026-01-10', '/b': '2026-01-01' });
assert.deepEqual([first.submit, first.skipped], [[u('/a')], [u('/hidden')]], '第一次只送最近更新的');
assert.deepEqual(Object.keys(first.next).sort(), [u('/a'), u('/b')]);

assert.deepEqual((await plan({ '/a': html('甲'), '/b': html('乙') }, first.next)).submit, [], '沒變就不送');
assert.deepEqual((await plan({ '/a': html('甲改'), '/b': html('乙'), '/c': html('新') }, first.next)).submit, [u('/a'), u('/c')]);

const removed = await plan({ '/a': html('甲') }, first.next);
assert.deepEqual([removed.submit, Object.keys(removed.next)], [[u('/b')], [u('/a')]], '拿掉的頁通知一次並移出記錄');
const hiccup = await plan({ '/a': html('甲'), '/b': { ...html('乙'), listed: false } }, first.next);
assert.deepEqual([hiccup.submit, hiccup.next], [[], first.next], '頁面還在就不當成拿掉');
const down = await plan({ '/a': html('甲'), '/b': { status: 503, headers: {}, text: '' } }, first.next);
assert.deepEqual([down.submit, down.next], [[], first.next], '一時讀不到不影響記錄');
await assert.rejects(planHost(H, {}, { get: async () => null, since: '' }), /sitemap/);

assert.equal(readFileSync(new URL(`../public/${KEY}.txt`, import.meta.url), 'utf8'), KEY);
console.log('indexnow ok');
