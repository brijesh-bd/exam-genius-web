import { LearnFeedback, LearnMode, LearnPerformance, LearnSession } from '../../core/api/learn.models';

/** Which inputs a mode needs before Start is enabled. */
export function learnReady(mode: LearnMode, subjectId: string | null, topicIds: readonly string[]): boolean {
  if (mode === 'chapter') return topicIds.length > 0;
  if (mode === 'subject') return subjectId !== null;
  return true;
}

export const needsSubject = (mode: LearnMode): boolean => mode === 'chapter' || mode === 'subject' || mode === 'mixed';

/** Index of the first unanswered question (resume point), else 0. */
export function resumeIndex(s: LearnSession): number {
  const fb = s.learn?.feedback ?? {};
  const i = s.questions.findIndex((q) => !fb[q.id]);
  return i < 0 ? 0 : i;
}

export interface LearnTally {
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  /** correct ÷ attempted; null when nothing was attempted. */
  accuracy: number | null;
}

export function tally(total: number, feedback: Record<string, LearnFeedback>): LearnTally {
  const all = Object.values(feedback);
  const correct = all.filter((f) => f.correct).length;
  return {
    total,
    attempted: all.length,
    correct,
    incorrect: all.length - correct,
    accuracy: all.length ? correct / all.length : null,
  };
}

export function performanceTally(p: LearnPerformance): LearnTally {
  const attempts = p.total?.attempts ?? 0;
  const correct = p.total?.correct ?? 0;
  return { total: attempts, attempted: attempts, correct, incorrect: attempts - correct, accuracy: attempts ? correct / attempts : null };
}

/** Reasons shown for wrong options only, when the server sent one per option. */
export function wrongReasons(f: LearnFeedback, optionCount: number): { index: number; text: string }[] {
  const why = f.wrongReasons;
  if (!why || why.length !== optionCount) return [];
  return why
    .map((text, index) => ({ index, text: text.trim() }))
    .filter((r) => r.index !== f.correctIndex && r.text.length > 0);
}

/** Error codes of /learn/start that are situations, not failures. */
export type StartProblem =
  | { kind: 'exhausted' }
  | { kind: 'noWeak'; minAttempts: number }
  | { kind: 'empty' }
  | { kind: 'bank' }
  | null;

export function startProblem(code: string | null, details: Record<string, unknown> | undefined): StartProblem {
  switch (code) {
    case 'UNSEEN_EXHAUSTED':
      return { kind: 'exhausted' };
    case 'NO_WEAK_TOPICS':
      return { kind: 'noWeak', minAttempts: Number(details?.['minAttempts'] ?? 10) || 10 };
    case 'LEARN_EMPTY':
      return { kind: 'empty' };
    case 'BANK_EMPTY':
      return { kind: 'bank' };
    default:
      return null;
  }
}
