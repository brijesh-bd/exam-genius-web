import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { GenerateRequest, PracticeSession, SyllabusNode } from '../../core/api/api.models';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryLine, shortExamName } from '../../shared/catalog-ui';
import { matches } from '../../shared/search';
import { findPath, leavesOf } from '../../shared/syllabus-tree';
import { practiceLink } from './practice-link';
import { PracticeStore, PracticeTarget, offerCount } from './practice-store';
import { toTable } from './question-visual';
import { filterReviews, reviewStatus } from './review-status';

const node = (nodeId: string, children: SyllabusNode[] = []): SyllabusNode => ({
  nodeId, parentId: null, nodeType: 'x', titleEn: nodeId, titleHi: `hi-${nodeId}`, hasChildren: children.length > 0, children,
});

describe('catalog helpers', () => {
  it('shortens exam names and builds the category line', () => {
    expect(shortExamName('SSC CGL')).toBe('CGL');
    expect(shortExamName('RRB Group D')).toBe('Group D');
    expect(shortExamName('IBPS PO')).toBe('IBPS PO');
    const cat = { id: 'ssc', name: 'SSC', exams: ['SSC CGL', 'SSC CHSL', 'SSC MTS', 'SSC GD', 'SSC CPO'].map((n, i) => ({ id: `${i}`, name: n, categoryId: 'ssc' })) };
    expect(categoryLine(cat)).toBe('CGL, CHSL, MTS, GD…');
  });

  it('matches Hindi and English text', () => {
    expect(matches(['Percentage', 'प्रतिशत'], 'प्रति')).toBe(true);
    expect(matches('Time & Work', 'WORK')).toBe(true);
    expect(matches('Time & Work', 'speed')).toBe(false);
  });
});

describe('syllabus tree', () => {
  const tree = [node('ch1', [node('t1', [node('s1'), node('s2')]), node('t2')]), node('ch2')];
  it('lists only final-level nodes, with their trail', () => {
    const leaves = leavesOf(tree[0]);
    expect(leaves.map((l) => l.node.nodeId)).toEqual(['s1', 's2', 't2']);
    expect(leaves[0].trail.map((n) => n.nodeId)).toEqual(['t1']);
    expect(leavesOf(tree[1])).toEqual([]);
  });
  it('finds the path to a node', () => {
    expect(findPath(tree, 's2')?.map((n) => n.nodeId)).toEqual(['ch1', 't1', 's2']);
    expect(findPath(tree, 'nope')).toBeNull();
  });
});

describe('practiceLink', () => {
  it('encodes scope and subject as query params', () => {
    expect(practiceLink('rrb_ntpc', 'quant.percentage', { subjectId: 'quant' })).toEqual({
      commands: ['/practice', 'rrb_ntpc', 'quant.percentage'],
      queryParams: { subject: 'quant' },
    });
    expect(practiceLink('e', 'rm.a.b', { scope: 'node', subjectId: 'quant' }).queryParams).toEqual({ scope: 'node', subject: 'quant' });
  });
});

describe('review helpers', () => {
  const r = (selectedIndex: number | null, correctIndex = 1) => ({ selectedIndex, correctIndex });
  it('classifies answers and filters', () => {
    expect(reviewStatus(r(1))).toBe('correct');
    expect(reviewStatus(r(0))).toBe('wrong');
    expect(reviewStatus(r(null))).toBe('skipped');
    const list = [r(1), r(0), r(null)].map((x, i) => ({ ...x, questionId: `${i}`, topicName: '', question: '', options: [] }));
    expect(filterReviews(list, 'wrong').map((x) => x.questionId)).toEqual(['1']);
    expect(filterReviews(list, 'skipped').map((x) => x.questionId)).toEqual(['2']);
    expect(filterReviews(list, 'all')).toHaveLength(3);
  });
});

describe('toTable', () => {
  it('reads headers/rows and data arrays, and ignores unknown shapes', () => {
    expect(toTable({ headers: ['Year', 'Sales'], rows: [[2020, 5]] })?.rows).toEqual([['2020', '5']]);
    expect(toTable({ data: [{ year: 2020, sales: 5 }] })?.headers).toEqual(['year', 'sales']);
    expect(toTable({ foo: 1 })).toBeNull();
    expect(toTable(undefined)).toBeNull();
  });
});

describe('LanguageService.practiceLanguage', () => {
  it('maps the UI language to the API language', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.set('hi');
    expect(i18n.practiceLanguage()).toBe('hi');
    i18n.set('en');
    expect(i18n.practiceLanguage()).toBe('en');
  });
});

describe('PracticeStore', () => {
  const target: PracticeTarget = { examId: 'ssc_cgl', scope: 'topic', id: 'quant.percentage', subjectId: 'quant' };
  const session: PracticeSession = {
    sessionId: 's1', examId: 'ssc_cgl', examName: 'SSC CGL', difficulty: 'medium', requestedCount: 10,
    timeLimitSeconds: null, questionSource: 'bank',
    questions: [{ id: 'q1', topicId: 'quant.percentage', topicName: 'Percentage', nodeId: null, question: 'Q?', options: ['a', 'b'] }],
  };

  function setup(available: number, generate: (b: GenerateRequest) => Observable<PracticeSession>) {
    sessionStorage.clear();
    const calls: GenerateRequest[] = [];
    const api = {
      availability: () => of({ available, unseen: available, direct: available, inherited: 0 }),
      generate: (b: GenerateRequest) => { calls.push(b); return generate(b); },
      submit: () => of(null),
    };
    TestBed.configureTestingModule({ providers: [{ provide: PracticeApi, useValue: api }] });
    return { store: TestBed.inject(PracticeStore), calls };
  }

  it('always asks the bank (never AI), even when it is short', () => {
    const a = setup(50, () => of(session));
    a.store.start(target, 'en');
    expect(a.calls[0].source).toBe('bank');
    expect(a.calls[0].count).toBe(10);
    expect(a.calls[0].language).toBe('en');
    expect(a.store.state(target, 'en')().phase).toBe('answering');

    TestBed.resetTestingModule();
    const b = setup(3, () => of(session));
    b.store.start(target, 'hi');
    expect(b.calls[0].source).toBe('bank');
    expect(b.calls[0].language).toBe('hi');
  });

  it('asks for the chosen level and keeps it for "Practice again"', () => {
    const { store, calls } = setup(50, () => of(session));
    store.start(target, 'en');
    expect(calls[0].difficulty).toBe('medium');
    store.reset(target, 'en');
    store.setLevel(target, 'hard');
    store.start(target, 'en');
    store.reset(target, 'en');
    store.start(target, 'en');
    expect(calls.slice(1).map((c) => c.difficulty)).toEqual(['hard', 'hard']);
  });

  it('resumes a set by id with its saved answers and syncs new answers to the server', () => {
    vi.useFakeTimers();
    try {
      sessionStorage.clear();
      const saves: [string, Record<string, number>, number][] = [];
      const api = {
        session: (id: string) => of({ ...session, sessionId: id, progress: { answers: { q1: 1, gone: 2 }, current: 0 } }),
        saveProgress: (id: string, answers: Record<string, number>, current: number) => { saves.push([id, answers, current]); return of(undefined); },
        submit: () => of(null),
      };
      TestBed.configureTestingModule({ providers: [{ provide: PracticeApi, useValue: api }] });
      const store = TestBed.inject(PracticeStore);
      store.resume(target, 'en', 's9');
      const st = store.state(target, 'en')();
      expect(st.phase).toBe('answering');
      expect(st.session?.sessionId).toBe('s9');
      expect(st.answers).toEqual({ q1: 1 });

      store.answer(target, 'q1', 0);
      expect(saves).toHaveLength(0);
      vi.advanceTimersByTime(2000);
      expect(saves).toEqual([['s9', { q1: 0 }, 0]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps generating while away and retries with the same requestKey', () => {
    const pending = new Subject<PracticeSession>();
    let fail = true;
    const { store, calls } = setup(50, () => (fail ? throwError(() => new HttpErrorResponse({ status: 0 })) : pending));
    store.start(target, 'en');
    expect(store.state(target, 'en')().phase).toBe('error');
    fail = false;
    store.retry(target, 'en');
    expect(calls).toHaveLength(2);
    expect(calls[1].requestKey).toBe(calls[0].requestKey);
    // Returning to the page gets the same in-flight state (no new request).
    expect(store.state(target, 'en')().phase).toBe('generating');
    pending.next(session);
    expect(store.state(target, 'en')().phase).toBe('answering');
    expect(calls).toHaveLength(2);
  });

  it('offers a smaller set when the bank is short', () => {
    const err = new HttpErrorResponse({ status: 409, error: { code: 'BANK_INSUFFICIENT', details: { available: 4 } } });
    const { store } = setup(0, () => throwError(() => err));
    store.start(target, 'en');
    expect(offerCount(store.state(target, 'en')())).toBe(4);
  });
});
