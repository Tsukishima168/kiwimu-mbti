import type { Score } from '../types';

export const PENDING_RUN_KEY = 'pending_quiz_run';

export interface PendingRun { type: string; variant: 'A' | 'T'; scores: Score }

/** 讀回登入前做完、還沒存進帳號的那次測驗；內容不完整就當作沒有。 */
export const parsePendingRun = (raw: string | null): PendingRun | null => {
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as Partial<PendingRun>;
    if (!/^[EI][NS][FT][JP]$/.test(run.type ?? '')) return null;
    if (run.variant !== 'A' && run.variant !== 'T') return null;
    if (!run.scores || typeof run.scores !== 'object') return null;
    return { type: run.type!, variant: run.variant, scores: run.scores };
  } catch {
    return null;
  }
};
