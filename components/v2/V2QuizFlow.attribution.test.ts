import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// V2QuizFlow has no DOM test harness, so guard the wiring at source level:
// without this call, map/shop orders never receive mbti_type (it was missing
// from V2 until 2026-12-12; every order before that has an empty mbti_type).
describe('V2QuizFlow attribution wiring', () => {
  const source = readFileSync(new URL('./V2QuizFlow.tsx', import.meta.url), 'utf8');
  const finishQuiz = source.slice(source.indexOf('const finishQuiz'), source.indexOf('window.history.pushState'));

  it('records the full type into kw_attr when the quiz finishes', () => {
    expect(source).toMatch(/import \{ recordMbtiResult \} from '\.\.\/\.\.\/utils\/attribution';/);
    expect(finishQuiz).toContain('recordMbtiResult(`${type}-${variant}`)');
  });
});
