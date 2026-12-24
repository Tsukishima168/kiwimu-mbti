import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root, localServer, launch, context, startQuiz, text200, assertNoOverflow } from './browserHarness.mjs';

const directory = path.join(root, '.qa-results/accessibility');
await mkdir(directory, { recursive: true });
const server = await localServer(process.env.QA_DIST || path.join(root, 'dist'), true);
const browser = await launch();
const results = [];
try {
  for (const width of [320, 390, 768, 1280]) {
    const welcome = await context(browser, server.url, { viewport: { width, height: 844 } });
    try {
      const page = await welcome.ctx.newPage();
      await page.goto(server.url + '/read/quiz');
      await page.getByRole('button', { name: '開始 40 題探索', exact: true }).waitFor();
      await text200(page);
      await assertNoOverflow(page);
      const controls = page.locator('.ad-account-home, .ad-account-actions a, .ad-account-actions button, .ad-welcome-secondary');
      for (const control of await controls.all()) {
        const box = await control.boundingBox();
        assert.ok(box && box.height >= 44 && box.width >= 44, 'Welcome controls retain their touch area');
        assert.ok(box.x >= 0 && box.x + box.width <= width, 'Welcome controls stay inside the viewport at 200% text');
      }
      // A quieter appearance must retain a visible keyboard focus and a real exit.
      const exit = page.getByRole('link', { name: '了解測驗與報告', exact: true });
      await exit.focus();
      assert.equal(await exit.evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
      await page.screenshot({ path: path.join(directory, `welcome-${width}-text200.png`), fullPage: true });
      await page.keyboard.press('Enter');
      await page.getByRole('link', { name: '改做 V1.5 快速測驗', exact: true }).waitFor();
      assert.equal(new URL(page.url()).pathname, '/read');
      assert.equal(welcome.errors.length, 0);
      results.push({ width, version: 'welcome', textEnlargement: '200% CSS text only', keyboardExit: true, touchAreaPreserved: true, overflow: 0 });
    } finally { await welcome.close(); }
    for (const version of ['v1', 'v1_5', 'v2']) {
      const t = await context(browser, server.url, { viewport: { width, height: 844 } });
      try {
        const page = await t.ctx.newPage();
        await startQuiz(page, server.url, version);
        await text200(page);
        await assertNoOverflow(page);
        const button = page.locator(version === 'v1' ? '.classic-quiz-option' : version === 'v1_5' ? '.explore-quiz button' : '.ad-option').first();
        // Focus via Tab from the programmatically focused question heading.
        await page.keyboard.press('Tab');
        assert.equal(await button.evaluate(e => e === document.activeElement), true);
        const before = await page.locator('h2').first().innerText();
        await page.keyboard.press('Enter');
        await page.waitForFunction(old => document.querySelector('h2')?.textContent.trim() !== old.trim(), before);
        assert.equal(await page.locator('h2').first().evaluate(e => e === document.activeElement), true);
        assert.equal(t.errors.length, 0);
        results.push({ width, version, textEnlargement: '200% CSS text only', keyboardAnswer: true, nextHeadingFocused: true, overflow: 0 });
        await page.screenshot({ path: path.join(directory, `${version}-${width}-text200.png`), fullPage: true });
      } finally { await t.close(); }
    }
    const t = await context(browser, server.url, { viewport: { width, height: 844 } });
    try {
      const page = await t.ctx.newPage();
      await page.goto(server.url + '/read/ESTJ-A'); await page.locator('#ch-08').waitFor();
      await text200(page); await assertNoOverflow(page);
      if (width <= 900) {
        const summary = page.locator('.ad-mobile-contents summary');
        await summary.focus(); await page.keyboard.press('Enter');
        await page.locator('.ad-mobile-contents nav button').last().focus(); await page.keyboard.press('Enter');
        assert.equal(await page.locator('.ad-mobile-contents').getAttribute('open'), null);
      } else {
        await page.locator('.ad-chapternav button').last().focus(); await page.keyboard.press('Enter');
      }
      assert.equal(await page.locator('#ch-08').evaluate(e => e.contains(document.activeElement)), true);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.ad-mobile-contents').evaluate(e => e.contains(document.activeElement)), false);
      assert.equal(t.errors.length, 0);
      results.push({ width, version: 'report', textEnlargement: '200% CSS text only', chapterFocus: true, overflow: 0 });
      await page.screenshot({ path: path.join(directory, `report-${width}-text200.png`), fullPage: true });
    } finally { await t.close(); }
  }
  // V1 結果頁：重測要先確認，取消完全不動；底部工具列滑過角色圖才出現，在手機至少 44px 且不超出畫面。
  for (const width of [320, 390, 1280]) {
    const t = await context(browser, server.url, { viewport: { width, height: 844 } });
    try {
      const page = await t.ctx.newPage();
      await page.addInitScript(() => {
        window.__events = [];
        const record = (...args) => window.__events.push(JSON.stringify(args));
        for (const name of ['gtag', 'fbq']) Object.defineProperty(window, name, { get: () => record, set() {}, configurable: true });
      });
      await startQuiz(page, server.url, 'v1');
      for (let question = 1; question <= 40; question++) {
        await page.getByText(`${question} / 40`, { exact: true }).waitFor();
        await page.locator('.classic-quiz-option').first().click();
      }
      const retest = page.getByRole('button', { name: '重測', exact: true });
      const character = page.locator('#full-report-container img').first();
      await character.waitFor({ timeout: 20000 });
      assert.equal(new URL(page.url()).pathname, '/quiz/result');
      await assertNoOverflow(page);
      assert.equal(await retest.isVisible(), false, 'Toolbar stays away while the character is on screen');
      const pastCharacter = () => character.evaluate(e => window.scrollTo(0, window.scrollY + e.getBoundingClientRect().bottom));
      await pastCharacter();
      await retest.waitFor({ timeout: 5000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await retest.waitFor({ state: 'hidden', timeout: 5000 });
      await pastCharacter();
      await retest.waitFor({ timeout: 5000 });
      if (width < 768) {
        for (const button of await retest.locator('xpath=..').locator('button').all()) {
          const box = await button.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44, 'Result actions keep a 44px touch area');
          assert.ok(box.x >= 0 && box.x + box.width <= width, 'Result actions stay inside the viewport');
          assert.ok((await button.innerText()).trim(), 'Result actions show what they do');
        }
        // 保存提示和工具列一樣，角色圖還在畫面上時不出現
        const notice = page.getByText('你的靈魂配方將在離開後消散');
        await page.evaluate(() => window.scrollTo(0, 0));
        await notice.waitFor({ state: 'detached', timeout: 5000 });
        await pastCharacter();
        await notice.waitFor({ timeout: 5000 });
        const banner = notice.locator('xpath=..');
        assert.ok(await banner.evaluate(e => e.scrollWidth <= e.clientWidth), 'Banner arrow stays inside its background');
        const [upper, lower] = [await banner.boundingBox(), await retest.locator('xpath=..').boundingBox()];
        assert.ok(upper.y + upper.height <= lower.y, 'Banner does not touch the toolbar');
      }
      await page.screenshot({ path: path.join(directory, `result-${width}.png`) });
      const state = () => page.evaluate(() => [location.href, sessionStorage.getItem('last_quiz_result'), sessionStorage.getItem('last_quiz_scores'), window.__events.filter(e => /retest/i.test(e)).length]);
      const before = await state();
      assert.ok(before[1], 'A finished quiz keeps its result');
      const dialog = page.getByRole('dialog', { name: '要重新開始嗎？' });
      for (const dismiss of [() => page.getByRole('button', { name: '取消', exact: true }).click(), () => page.keyboard.press('Escape'), () => page.keyboard.press('Enter')]) {
        await retest.focus(); await page.keyboard.press('Enter');
        await dialog.waitFor({ timeout: 3000 });
        assert.equal(await page.evaluate(() => document.activeElement?.textContent.trim()), '取消', 'The safe choice is focused first');
        await page.screenshot({ path: path.join(directory, `retest-${width}.png`) });
        await dismiss();
        await dialog.waitFor({ state: 'hidden' });
        assert.deepEqual(await state(), before, 'Cancelling keeps the result and sends nothing');
        assert.equal(await retest.evaluate(e => e === document.activeElement), true, 'Focus returns to the retest button');
      }
      await retest.click(); await page.getByRole('button', { name: '重新開始', exact: true }).click();
      await page.getByRole('button', { name: /V1｜經典/ }).waitFor();
      assert.equal(await page.evaluate(() => sessionStorage.getItem('last_quiz_result')), null);
      assert.equal(t.errors.length, 0);
      results.push({ width, version: 'v1-result', retestConfirmed: true, cancelKeepsResult: true, overflow: 0 });
    } finally { await t.close(); }
  }
  await writeFile(path.join(directory, 'results.json'), JSON.stringify({ results, mocks: server.effects, realExternalWrites: 0 }, null, 2));
  console.log(`Accessibility: ${results.length} cases passed; artifacts: ${directory}`);
} finally { await browser.close(); await server.close(); }
