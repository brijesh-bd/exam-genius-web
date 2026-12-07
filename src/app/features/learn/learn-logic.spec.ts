import { LearnFeedback, LearnSession } from '../../core/api/learn.models';
import { learnReady, resumeIndex, startProblem, tally, wrongReasons } from './learn-logic';

const fb = (questionId: string, correct: boolean, extra: Partial<LearnFeedback> = {}): LearnFeedback => ({
  questionId,
  selectedIndex: correct ? 0 : 1,
  correct,
  correctIndex: 0,
  ...extra,
});

describe('learn logic', () => {
  it('needs chapters for chapter mode and a subject for subject mode', () => {
    expect(learnReady('chapter', 'quant', [])).toBe(false);
    expect(learnReady('chapter', null, ['t1'])).toBe(true);
    expect(learnReady('subject', null, [])).toBe(false);
    expect(learnReady('subject', 'quant', [])).toBe(true);
    expect(learnReady('mixed', null, [])).toBe(true);
    expect(learnReady('weak', null, [])).toBe(true);
  });

  it('resumes at the first unanswered question', () => {
    const s: LearnSession = {
      sessionId: 's',
      questions: ['a', 'b', 'c'].map((id) => ({ id, question: id, options: ['x', 'y'] })),
      learn: { feedback: { a: fb('a', true) } },
    };
    expect(resumeIndex(s)).toBe(1);
    expect(resumeIndex({ ...s, learn: { feedback: { a: fb('a', true), b: fb('b', true), c: fb('c', false) } } })).toBe(0);
    expect(resumeIndex({ ...s, learn: undefined })).toBe(0);
  });

  it('counts answers and accuracy', () => {
    expect(tally(5, {})).toEqual({ total: 5, attempted: 0, correct: 0, incorrect: 0, accuracy: null });
    const t = tally(5, { a: fb('a', true), b: fb('b', false), c: fb('c', true), d: fb('d', true) });
    expect(t).toEqual({ total: 5, attempted: 4, correct: 3, incorrect: 1, accuracy: 0.75 });
  });

  it('shows wrong-option reasons only when one is sent per option', () => {
    expect(wrongReasons(fb('a', true, { wrongReasons: ['ok', 'too big'] }), 4)).toEqual([]);
    expect(wrongReasons(fb('a', true, { wrongReasons: ['ok', 'too big', ' ', 'half'] }), 4)).toEqual([
      { index: 1, text: 'too big' },
      { index: 3, text: 'half' },
    ]);
  });

  it('maps start error codes', () => {
    expect(startProblem('UNSEEN_EXHAUSTED', undefined)).toEqual({ kind: 'exhausted' });
    expect(startProblem('NO_WEAK_TOPICS', { minAttempts: 15 })).toEqual({ kind: 'noWeak', minAttempts: 15 });
    expect(startProblem('NO_WEAK_TOPICS', undefined)).toEqual({ kind: 'noWeak', minAttempts: 10 });
    expect(startProblem('LEARN_EMPTY', undefined)).toEqual({ kind: 'empty' });
    expect(startProblem('BANK_EMPTY', undefined)).toEqual({ kind: 'bank' });
    expect(startProblem('DAILY_SETS', undefined)).toBeNull();
  });
});
