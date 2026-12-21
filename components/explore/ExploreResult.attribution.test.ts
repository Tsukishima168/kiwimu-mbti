import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// ExploreResult 承接 Threads 5 題快測結果：確保完成時寫入共用 kw_attr cookie，
// 並提供帶 from + mbti 歸因參數的靈魂甜點與菜單入口。
describe('ExploreResult attribution and dessert CTA wiring', () => {
  const source = readFileSync(new URL('./ExploreResult.tsx', import.meta.url), 'utf8');

  it('records fullType into kw_attr and GA4 user properties on completion', () => {
    expect(source).toMatch(/import \{ recordMbtiResult \} from '\.\.\/\.\.\/utils\/attribution';/);
    expect(source).toContain('recordMbtiResult(fullType);');
  });

  it('links to dessert menu and passport with mbti_explore_result attribution and mbti type', () => {
    expect(source).toContain('https://map.kiwimu.com/menu?from=mbti_explore_result&mbti=');
    expect(source).toContain('https://shop.kiwimu.com/?from=mbti_explore_result&mbti=');
    expect(source).toContain("trackButtonClick('explore_result_to_shop', 'explore_result', shopUrl)");
    expect(source).toContain('https://passport.kiwimu.com/?screen=passport&tab=hub&from=mbti_explore_result&mbti=');
    expect(source).toContain("trackButtonClick('explore_result_to_dessert', 'explore_result', dessertMenuUrl)");
  });
});
