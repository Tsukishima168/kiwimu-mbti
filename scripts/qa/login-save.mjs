import assert from 'node:assert/strict';
import path from 'node:path';
import { root, localServer, launch, context, startQuiz } from './browserHarness.mjs';

// 未登入做完 V1 → 登入回來 → 結果要補存進帳號，而且只存一次。
// 帳號與資料庫都是假的：example.invalid 的請求全部在這裡攔下。
const SUPABASE = 'https://example.invalid';
const uid = '00000000-0000-4000-8000-000000000001';
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const user = { id: uid, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'google' }, user_metadata: { name: 'QA' }, identities: [], created_at: '2026-01-01T00:00:00Z' };
const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, exp, role: 'authenticated' })}.qa`, refresh_token: 'qa', token_type: 'bearer', expires_in: 3600, expires_at: exp, user };

const browser = await launch();
const server = await localServer(path.join(root, 'dist'));
const t = await context(browser, server.url);
const runs = [];
let failing = false, linkFailing = true;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
await t.ctx.route(`${SUPABASE}/**`, async route => {
  const request = route.request();
  const url = new URL(request.url());
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
  if (url.pathname === '/auth/v1/user') return route.fulfill({ headers: cors, json: user });
  if (url.pathname.endsWith('/test_runs') && request.method() === 'POST') {
    if (failing) return route.fulfill({ status: 500, headers: cors, json: { message: 'QA' } });
    runs.push(request.postDataJSON());
  }
  // 分享連結失敗不能讓同一次測驗重存
  if (url.pathname.endsWith('/share_links') && linkFailing) return route.fulfill({ status: 500, headers: cors, json: { message: 'QA' } });
  return route.fulfill({ status: request.method() === 'POST' ? 201 : 200, headers: cors, json: [] });
});
const pending = page => page.evaluate(() => sessionStorage.getItem('pending_quiz_run'));
try {
  const page = await t.ctx.newPage();
  await startQuiz(page, server.url, 'v1');
  for (let index = 0; index < 40; index++) {
    const title = await page.locator('.classic-quiz h2').innerText();
    await page.locator('.classic-quiz button[aria-pressed], .classic-quiz [role="radio"], .classic-quiz .quiz-option').first().click();
    if (index < 39) await page.waitForFunction(old => document.querySelector('.classic-quiz h2')?.textContent?.trim() !== old.trim(), title);
  }
  await page.waitForURL('**/quiz/result', { timeout: 20_000 });
  assert.equal(runs.length, 0, '未登入時不能寫入');
  const expected = JSON.parse(await pending(page));
  assert.ok(expected?.type, '要記住還沒存的結果');

  const signIn = async () => {
    await page.evaluate(value => {
      sessionStorage.setItem('flow_stage', 'login');
      const text = encodeURIComponent(value);
      const parts = text.match(/.{1,3500}/g);
      document.cookie = parts.length === 1 ? `sb-example-auth-token=${text}; path=/` : `sb-example-auth-token=chunks:${parts.length}; path=/`;
      if (parts.length > 1) parts.forEach((part, i) => { document.cookie = `sb-example-auth-token.${i}=${part}; path=/`; });
    }, JSON.stringify(session));
    await page.reload();
  };
  failing = true;
  await signIn();
  await page.getByText('雲端尚未保存').waitFor();
  assert.equal(JSON.parse(await pending(page))?.uid, uid, '保存失敗要留著下次再存，而且記住是誰的');

  failing = false;
  await page.reload();
  await page.getByText('已封存於 Kiwimu 宇宙').waitFor();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].uid, uid);
  assert.equal(`${runs[0].result_type}-${runs[0].suffix}`, `${expected.type}-${expected.variant}`);
  assert.deepEqual(runs[0].scores, expected.scores);
  assert.equal(await pending(page), null);

  await page.reload();
  await page.waitForLoadState('networkidle');
  assert.equal(runs.length, 1, '重新整理不能再存一次');
  assert.deepEqual(t.errors, []);
  console.log('login-save: 未登入不寫入、登入補存一次、失敗會重試、重整不重複');
} finally {
  await t.close(); await browser.close(); await server.close();
}
