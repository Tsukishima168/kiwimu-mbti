import { describe, expect, it } from 'vitest';
import { parsePendingRun } from './pendingRun';

describe('登入前做完的測驗', () => {
  const run = { type: 'INFP', variant: 'T', scores: { I: 5 } };
  it('完整的結果可以讀回來', () => {
    expect(parsePendingRun(JSON.stringify(run), 'me')).toEqual({ ...run, uid: 'me' });
  });
  it('只還給原本那個帳號', () => {
    const mine = JSON.stringify({ ...run, uid: 'me' });
    expect(parsePendingRun(mine, 'me')?.type).toBe('INFP');
    expect(parsePendingRun(mine, 'other')).toBeNull();
  });
  it('沒有、壞掉或不完整的都當作沒有', () => {
    for (const raw of [null, '', '{', 'null', JSON.stringify({ ...run, type: 'ABCD' }), JSON.stringify({ ...run, variant: 'X' }), JSON.stringify({ ...run, scores: null })]) {
      expect(parsePendingRun(raw, 'me')).toBeNull();
    }
  });
});
