import type { Score } from '../types';

export const PENDING_RUN_KEY = 'pending_quiz_run';

export interface PendingRun { type: string; variant: 'A' | 'T'; scores: Score; uid?: string }

/** 讀回還沒存進帳號的那次測驗；內容不完整、或是別的帳號做的，都當作沒有。 */
export const parsePendingRun = (raw: string | null, uid: string): PendingRun | null => {
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as Partial<PendingRun>;
    if (!/^[EI][NS][FT][JP]$/.test(run.type ?? '')) return null;
    if (run.variant !== 'A' && run.variant !== 'T') return null;
    if (!run.scores || typeof run.scores !== 'object') return null;
    if (run.uid && run.uid !== uid) return null;
    return { type: run.type!, variant: run.variant, scores: run.scores, uid };
  } catch {
    return null;
  }
};
