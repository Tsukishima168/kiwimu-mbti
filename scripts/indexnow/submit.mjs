/**
 * 每天檢查五站 sitemap 上的頁面，把內容真的有變的網址通知搜尋引擎（IndexNow：Bing 等，Google 不收）。
 *
 * 記錄檔存每個網址上次的文字指紋。只送三種：新增的、文字變了的、已經拿掉的（404／410／轉址）。
 * 沒有記錄檔時（第一次跑、或快取過期），只送 sitemap 上最近三天更新的，其餘當作基準。
 * 鑰匙依 IndexNow 規定要公開放在各站根目錄，不是密碼。
 *
 * 用法：node scripts/indexnow/submit.mjs --state <檔案> [--dry-run]
 * 排程：.github/workflows/indexnow.yml
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { lastmods, pageText } from '../sitemap-lastmod.mjs';

export const KEY = 'a400a5dc84f340f65c9179fb7e2849f5';
export const HOSTS = ['kiwimu.com', 'map.kiwimu.com', 'shop.kiwimu.com', 'passport.kiwimu.com', 'gacha.kiwimu.com'];
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const GONE = new Set([301, 308, 404, 410]);

const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const isNoindex = ({ headers, text }) => /noindex/i.test(headers?.['x-robots-tag'] ?? '')
  || (text.match(/<meta\s[^>]*name=["']robots["'][^>]*>/gi) ?? []).some((tag) => /noindex/i.test(tag));

async function mapLimit(items, limit, task) {
  const results = [];
  const queue = items.entries();
  await Promise.all(Array.from({ length: limit }, async () => {
    for (const [index, item] of queue) results[index] = await task(item);
  }));
  return results;
}

/** get(url) 回傳 { status, text, headers }，讀不到回 null。回傳要送的網址與送成功後的新記錄。 */
export async function planHost(host, previous, { get, since }) {
  const sitemap = await get(`https://${host}/sitemap.xml`);
  if (sitemap?.status !== 200) throw new Error(`讀不到 sitemap（${sitemap?.status ?? '連線失敗'}）`);
  const urls = [...new Set([...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim()))]
    .filter((url) => new URL(url).host === host);
  if (urls.length === 0) throw new Error('sitemap 沒有網址');
  const dates = lastmods(sitemap.text);
  const next = { ...previous };
  const submit = [];
  const skipped = [];

  await mapLimit(urls, 6, async (url) => {
    const page = await get(url);
    if (page?.status !== 200 || isNoindex(page)) return void skipped.push(url);
    const fingerprint = hash(pageText(page.text));
    const changed = previous ? previous[url] !== fingerprint : (dates.get(url) ?? '') >= since;
    if (changed) submit.push(url);
    next[url] = fingerprint;
  });

  // 從 sitemap 消失的網址：確定真的拿掉了才通知；頁面還在（例如商品資料一時讀不到）就留著記錄。
  await mapLimit(Object.keys(previous ?? {}).filter((url) => !urls.includes(url)), 6, async (url) => {
    const page = await get(url);
    if (!page || !GONE.has(page.status)) return;
    submit.push(url);
    delete next[url];
  });
  return { submit: submit.sort(), next, skipped };
}

async function get(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'kiwimu-indexnow' } });
      const page = { status: response.status, text: await response.text(), headers: Object.fromEntries(response.headers) };
      if (page.status < 500 && page.status !== 429) return page;
    } catch { /* 再試一次 */ }
  }
  return null;
}

async function send(host, urlList) {
  const keyLocation = `https://${host}/${KEY}.txt`;
  const keyFile = await get(keyLocation);
  if (keyFile?.status !== 200 || keyFile.text.trim() !== KEY) throw new Error('鑰匙檔還沒上線');
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, keyLocation, urlList }),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== 200 && response.status !== 202) throw new Error(`IndexNow 回 ${response.status}：${(await response.text()).slice(0, 200)}`);
  return response.status;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const stateFile = args[args.indexOf('--state') + 1];
  if (!args.includes('--state') || !stateFile) throw new Error('要指定 --state <檔案>');
  const state = await readFile(stateFile, 'utf8').then(JSON.parse, (error) => {
    if (error.code === 'ENOENT') return {};
    throw error;
  });
  const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  let failed = false;
  for (const host of HOSTS) {
    try {
      const { submit, next, skipped } = await planHost(host, state[host], { get, since });
      const status = submit.length && !dryRun ? await send(host, submit) : null;
      state[host] = next;
      // 每站送完就存，後面的站中途失敗也不會讓已通知的隔天重送。
      if (!dryRun) await writeFile(stateFile, `${JSON.stringify(state, null, 1)}\n`);
      console.log(`${host}：${submit.length} 頁有更新${status ? `，已通知（${status}）` : ''}${skipped.length ? `，略過 ${skipped.length} 頁` : ''}`);
      for (const url of submit) console.log(`  ${url}`);
      for (const url of skipped) console.log(`  略過（讀不到或不開放搜尋）${url}`);
    } catch (error) {
      // 這站的記錄不更新，明天會再送一次。
      failed = true;
      console.error(`${host}：失敗 — ${error.message}`);
    }
  }
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
