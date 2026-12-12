import { HttpErrorResponse } from '@angular/common/http';
import { MockSession, MockSubject } from '../../core/api/mock.models';
import {
  cbtStatus,
  formatClock,
  insufficientAvailable,
  isSectional,
  parseStartSpec,
  restoreState,
  sectionAt,
  sectionRanges,
  sectionRemaining,
  sectionScores,
  sectionSummary,
  selectionAvailable,
  startQuery,
  statusCounts,
  timerTone,
} from './mock-logic';

const q = (id: string, options = 4) => ({
  id, topicId: 't', topicName: 'T', nodeId: null, question: id, options: Array.from({ length: options }, (_, i) => `o${i}`),
});

const session = (over: Partial<MockSession> = {}): MockSession => ({
  sessionId: 's1',
  examId: 'e',
  examName: 'E',
  timeLimitSeconds: 3600,
  mock: {
    kind: 'full', language: 'en', sectionalTiming: true, totalMarks: 8, marking: [],
    sections: [{ name: 'A', questions: 2, minutes: 20 }, { name: 'B', questions: 2, minutes: 40 }],
  },
  progress: null,
  questions: [q('a'), q('b'), q('c'), q('d')],
  ...over,
});

describe('mock CBT status', () => {
  const st = { answers: { a: 1, d: 0 }, marked: ['c', 'd'], visited: ['a', 'b', 'c', 'd'], current: 0 };

  it('follows the real exam legend', () => {
    expect(cbtStatus(st, 'a')).toBe('answered');
    expect(cbtStatus(st, 'b')).toBe('notAnswered');
    expect(cbtStatus(st, 'c')).toBe('marked');
    expect(cbtStatus(st, 'd')).toBe('answeredMarked');
    expect(cbtStatus(st, 'z')).toBe('notVisited');
  });

  it('counts every status', () => {
    expect(statusCounts(st, ['a', 'b', 'c', 'd', 'z'])).toEqual({
      answered: 1, notAnswered: 1, marked: 1, answeredMarked: 1, notVisited: 1,
    });
  });
});

describe('mock sections and timer', () => {
  it('splits questions into section ranges', () => {
    expect(sectionRanges([{ name: 'A', questions: 2 }, { name: 'B', questions: 3 }], 5)).toEqual([[0, 2], [2, 5]]);
    expect(sectionRanges([], 4)).toEqual([[0, 4]]);
    expect(sectionRanges([{ name: 'A', questions: 2 }], 3)).toEqual([[0, 3]]);
  });

  it('is sectional only when section minutes add up to the test time', () => {
    expect(isSectional(session())).toBe(true);
    expect(isSectional(session({ timeLimitSeconds: 4000 }))).toBe(false);
    const m = session().mock!;
    expect(isSectional(session({ mock: { ...m, sectionalTiming: false } }))).toBe(false);
  });

  it('finds the open section and its time left', () => {
    const secs = session().mock!.sections;
    expect(sectionAt(secs, 0)).toBe(0);
    expect(sectionAt(secs, 20 * 60 - 1)).toBe(0);
    expect(sectionAt(secs, 20 * 60)).toBe(1);
    expect(sectionAt(secs, 99999)).toBe(1);
    expect(sectionRemaining(secs, 0, 600)).toBe(600);
    expect(sectionRemaining(secs, 1, 1800)).toBe(1800);
  });

  it('warns under 5 minutes and alerts under 1 minute', () => {
    expect(timerTone(301)).toBe('normal');
    expect(timerTone(299)).toBe('warning');
    expect(timerTone(59)).toBe('danger');
  });

  it('formats the clock', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('mock section tables', () => {
  it('summarises every section before submit', () => {
    const st = { answers: { a: 1, c: 0 }, marked: ['c'], visited: ['a', 'b', 'c'], current: 0 };
    const rows = sectionSummary(st, ['a', 'b', 'c', 'd'], session().mock!.sections);
    expect(rows.map((r) => [r.name, r.total])).toEqual([['A', 2], ['B', 2]]);
    expect(rows[0].counts).toEqual({ answered: 1, notAnswered: 1, marked: 0, answeredMarked: 0, notVisited: 0 });
    expect(rows[1].counts).toEqual({ answered: 0, notAnswered: 0, marked: 0, answeredMarked: 1, notVisited: 1 });
  });

  it('scores every section with its own marks', () => {
    const r = (section: string | null, selectedIndex: number | null, marks = 2, negative = 0.5) =>
      ({ questionId: '', topicName: '', question: '', options: [], correctIndex: 0, selectedIndex, section, marks, negative });
    expect(sectionScores([r('A', 0), r('A', 1), r('B', null, 1, 0.25), r('B', 2, 1, 0.25)])).toEqual([
      { name: 'A', total: 2, correct: 1, wrong: 1, skipped: 0, score: 1.5, maxScore: 4 },
      { name: 'B', total: 2, correct: 0, wrong: 1, skipped: 1, score: -0.25, maxScore: 2 },
    ]);
    expect(sectionScores([r(null, 0)])).toEqual([]);
  });
});

describe('mock restore', () => {
  it('prefers the local copy and drops invalid answers', () => {
    const local = { answers: { a: 2, b: 9, zz: 1 }, marked: ['c', 'zz'], visited: ['a'], current: 2 };
    const r = restoreState(session({ progress: { answers: { a: 0 }, marked: [], visited: [], current: 0, remainingSeconds: 10 } }), local);
    expect(r.answers).toEqual({ a: 2 });
    expect(r.marked).toEqual(['c']);
    expect(r.current).toBe(2);
    expect(r.visited).toContain('c');
  });

  it('falls back to the server progress, then to a fresh start', () => {
    const r = restoreState(session({ progress: { answers: { b: 1 }, marked: [], visited: [], current: 1, remainingSeconds: 10 } }), null);
    expect(r.answers).toEqual({ b: 1 });
    expect(r.current).toBe(1);
    expect(restoreState(session(), null)).toEqual({ answers: {}, marked: [], visited: ['a'], current: 0 });
  });
});

describe('mock start', () => {
  it('round-trips the start query', () => {
    const spec = {
      examId: 'ssc-cgl', kind: 'custom' as const, subjectIds: ['m'], topicIds: ['t1', 't2'],
      difficulty: 'hard' as const, count: 25, durationMinutes: 30,
    };
    expect(parseStartSpec(startQuery(spec))).toEqual({ ...spec, patternId: undefined, paperId: undefined });
  });

  it('rejects incomplete links', () => {
    expect(parseStartSpec({ exam: 'x', kind: 'nope' })).toBeNull();
    expect(parseStartSpec({ exam: 'x', kind: 'custom' })).toBeNull();
    expect(parseStartSpec({ exam: 'x', kind: 'full' })?.difficulty).toBe('mixed');
  });

  it('counts a custom selection like the backend', () => {
    const c = (n: number) => ({ total: n, easy: n, medium: 0, hard: 0 });
    const subjects: MockSubject[] = [
      { id: 'm', name: 'M', available: c(30), chapters: [{ id: 'm1', name: 'M1', available: c(10) }, { id: 'm2', name: 'M2', available: c(20) }] },
      { id: 'r', name: 'R', available: c(40), chapters: [] },
    ];
    expect(selectionAvailable(subjects, ['m', 'r'], [], 'mixed')).toBe(70);
    expect(selectionAvailable(subjects, ['m', 'r'], ['m1'], 'mixed')).toBe(50);
    expect(selectionAvailable(subjects, ['m'], [], 'hard')).toBe(0);
  });

  it('reads the available count from MOCK_INSUFFICIENT only', () => {
    const err = (code: string) => new HttpErrorResponse({ status: 409, error: { code, details: { available: 12 } } });
    expect(insufficientAvailable(err('MOCK_INSUFFICIENT'))).toBe(12);
    expect(insufficientAvailable(err('DAILY_MOCKS'))).toBe(0);
    expect(insufficientAvailable(new Error('x'))).toBe(0);
  });
});
