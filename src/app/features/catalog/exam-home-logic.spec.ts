import { SubjectStatus } from '../../core/api/activity.service';
import { SyllabusNode } from '../../core/api/api.models';
import { ExamPattern } from '../../core/api/mock.models';
import { EN, HI, I18nKey } from '../../core/i18n/i18n';
import {
  examPageLink,
  loadLastExam,
  saveLastExam,
  TabContext,
  actionFor,
  isImportant,
  asTab,
  libraryLink,
  loadPlace,
  progressOf,
  savePlace,
  statusFor,
  testMarking,
  testMinutes,
  unitsOf,
  verifiedStages,
} from './exam-home-logic';
import { nextStepLink } from './next-step';

const fill = (dict: Record<string, string>) => (key: I18nKey, p: Record<string, string | number> = {}) =>
  dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? ''));
const en = fill(EN);
const hi = fill(HI);

const node = (nodeId: string, children: SyllabusNode[] = []): SyllabusNode => ({
  nodeId, parentId: null, nodeType: 'chapter', titleEn: nodeId, titleHi: '', hasChildren: children.length > 0, children,
});
// Chapter "rm.ns" with two final sub-topics; chapter "rm.avg" is itself final.
const nodes = [node('rm.ns', [node('rm.ns.a'), node('rm.ns.b')]), node('rm.avg')];

const status: SubjectStatus = {
  examId: 'rrb_ntpc',
  subjectId: 'quant',
  chapterOf: { 'rm.ns': 'quant.ns', 'rm.ns.a': 'quant.ns', 'rm.ns.b': 'quant.ns', 'rm.avg': 'quant.avg' },
  statuses: {
    'rm.ns.a': { notes: { read: true, at: '' }, practice: { attempts: 3, bestCorrect: 8, bestTotal: 10, at: '' } },
    'quant.ns': { revision: { viewed: true, revised: false, at: '' }, mock: { attempts: 1, lastScore: 18, lastMax: 25, bestScore: 20, bestMax: 25, at: '' } },
  },
};

const pattern = (over: Partial<ExamPattern> = {}): ExamPattern => ({
  id: 'ssc_cgl:tier_i', stage: 'Tier-I', available: true, durationMinutes: 60, totalQuestions: 100, totalMarks: 200, sections: [], ...over,
});

const ctx: TabContext = { examId: 'rrb_ntpc', subjectId: 'quant', status, practiceCount: 5, testCount: 50, pattern: pattern() };

describe('exam home: chapter test marking', () => {
  const sec = (subjectId: string, marksPerQuestion: number, negativePerQuestion: number) =>
    ({ name: subjectId, subjectId, questions: 25, marksPerQuestion, negativePerQuestion, available: 0 });

  it('uses the chapter, then the subject section, then the first verified section, then the default', () => {
    const list = [pattern({ available: false, sections: [sec('quant', 9, 9)] }), pattern({ sections: [sec('gk', 2, 0.5), sec('quant', 1, 0)] })];
    expect(testMarking({ marks: 3, negative: 1 }, list, 'quant')).toEqual({ marks: 3, negative: 1 });
    expect(testMarking(undefined, list, 'quant')).toEqual({ marks: 1, negative: 0 });
    expect(testMarking(undefined, list, 'english')).toEqual({ marks: 2, negative: 0.5 });
    expect(testMarking(undefined, [], 'quant')).toEqual({ marks: 1, negative: 0.25 });
  });
});

describe('exam home: tabs and rows', () => {
  it('reads only known tabs', () => {
    expect(asTab('revision')).toBe('revision');
    expect(asTab('x')).toBeNull();
    expect(asTab(undefined)).toBeNull();
  });

  it('counts final sub-topics for notes / practice and chapters for revision / tests', () => {
    expect(unitsOf('notes', nodes, []).map((u) => u.id)).toEqual(['rm.ns.a', 'rm.ns.b', 'rm.avg']);
    expect(unitsOf('mock', nodes, []).map((u) => u.id)).toEqual(['rm.ns', 'rm.avg']);
    expect(unitsOf('practice', null, [{ id: 't1' }])).toEqual([{ id: 't1', scope: 'topic' }]);
  });

  it('links each tab to the existing pages for the same topic', () => {
    const leaf = { id: 'rm.ns.a', scope: 'node' as const };
    expect(actionFor('notes', leaf, ctx)).toEqual({ commands: ['/notes', 'rrb_ntpc', 'rm.ns.a'], queryParams: { scope: 'node', subject: 'quant' } });
    expect(actionFor('practice', leaf, ctx)?.queryParams).toEqual({ scope: 'node', subject: 'quant', count: '5' });
    expect(actionFor('revision', { id: 'rm.ns', scope: 'node' }, ctx)).toEqual({ commands: ['/revision', 'rrb_ntpc', 'quant.ns'], queryParams: { subject: 'quant' } });
    // Real pace: 60 min / 100 questions → 30 min for 50.
    expect(actionFor('mock', { id: 'rm.ns', scope: 'node' }, ctx)).toEqual({
      commands: ['/mock-tests/start'],
      queryParams: { exam: 'rrb_ntpc', kind: 'chapter', subjects: 'quant', topics: 'quant.ns', count: '50', minutes: '30' },
    });
    // Chapter mapping not loaded yet: no button rather than a wrong link.
    expect(actionFor('revision', { id: 'rm.ns', scope: 'node' }, { ...ctx, status: null })).toBeNull();
  });

  it('chapter test size: student choice, else the chapter default (Digital Logic 40), else 20', () => {
    const dl = { id: 'rm.ns', scope: 'node' as const, testCount: 40 };
    expect(actionFor('mock', dl, { ...ctx, testCount: null })?.queryParams['count']).toBe('40');
    expect(actionFor('mock', dl, { ...ctx, testCount: 100 })?.queryParams['count']).toBe('100');
    expect(actionFor('mock', { id: 'rm.ns', scope: 'node' }, { ...ctx, testCount: null })?.queryParams['count']).toBe('20');
  });

  it('"Important" badge only for very high and high priority', () => {
    const n = (priority?: SyllabusNode['priority']) => ({ nodeId: 'x', parentId: null, nodeType: 'topic', titleEn: 'x', titleHi: 'x', hasChildren: false, children: [], priority }) as SyllabusNode;
    expect([n('very_high'), n('high'), n('medium'), n('normal'), n()].map(isImportant)).toEqual([true, true, false, false, false]);
    expect(EN['syllabus.important' as I18nKey]).toBe('Important');
    expect(HI['syllabus.important' as I18nKey]).toBe('ज़रूरी');
  });

  it('shows this student\'s status per tab, in both languages', () => {
    const leaf = { id: 'rm.ns.a', scope: 'node' as const };
    expect(statusFor('notes', leaf, status, hi)).toEqual({ done: true, text: 'पढ़ लिया' });
    expect(statusFor('practice', leaf, status, hi)?.text).toBe('3 बार · बेस्ट 8/10');
    expect(statusFor('practice', leaf, status, en)?.text).toBe('3× · best 8/10');
    expect(statusFor('revision', { id: 'rm.ns', scope: 'node' }, status, hi)?.text).toBe('देख लिया');
    expect(statusFor('mock', { id: 'rm.ns', scope: 'node' }, status, hi)?.text).toBe('आख़िरी स्कोर 18/25');
    expect(statusFor('notes', { id: 'rm.ns.b', scope: 'node' }, status, hi)).toBeNull();
  });

  it('builds the subject progress', () => {
    expect(progressOf('notes', unitsOf('notes', nodes, []), status)).toEqual({ done: 1, total: 3 });
    expect(progressOf('revision', unitsOf('revision', nodes, []), status)).toEqual({ done: 1, total: 2 });
    expect(progressOf('notes', unitsOf('notes', nodes, []), null)).toEqual({ done: 0, total: 3 });
  });

  it('uses the verified pattern for test time and stage cards', () => {
    expect(testMinutes(20, pattern())).toBe(12);
    expect(testMinutes(5, pattern())).toBe(5);
    expect(testMinutes(20, pattern({ available: false }))).toBeNull();
    expect(verifiedStages([pattern(), pattern({ id: 'x', available: false, stage: 'Tier-II' })]).map((p) => p.stage)).toEqual(['Tier-I']);
  });

  it('links the Library with this exam as filter', () => {
    expect(libraryLink('notes', 'railway', 'rrb_ntpc')).toEqual({ commands: ['/notes/saved'], queryParams: { category: 'railway', exam: 'rrb_ntpc' } });
    expect(libraryLink('mock', 'railway', 'rrb_ntpc')).toEqual({ commands: ['/library', 'railway'], queryParams: { exam: 'rrb_ntpc' } });
  });

  it('remembers the last tab, subject and open chapter per exam', () => {
    localStorage.clear();
    expect(loadPlace('rrb_ntpc')).toEqual({ tab: undefined, subject: undefined, open: undefined });
    savePlace('rrb_ntpc', { tab: 'practice', subject: 'quant', open: 'rm.ns' });
    expect(loadPlace('rrb_ntpc')).toEqual({ tab: 'practice', subject: 'quant', open: 'rm.ns' });
    expect(loadPlace('ssc_cgl').tab).toBeUndefined();
  });
});

describe('learning path: next step', () => {
  it('notes → revision of the same chapter (keeps the sub-topic for practice)', () => {
    expect(nextStepLink({ step: 'revision', examId: 'rrb_ntpc', id: 'rm.ns.a', scope: 'node' }, 'quant', status, 'railway')).toEqual({
      commands: ['/revision', 'rrb_ntpc', 'quant.ns'], queryParams: { subject: 'quant', node: 'rm.ns.a' },
    });
  });
  it('revision → practice of that sub-topic, else the chapter on the exam page', () => {
    expect(nextStepLink({ step: 'practice', examId: 'rrb_ntpc', id: 'quant.ns', scope: 'topic', nodeId: 'rm.ns.a' }, 'quant', status, 'railway')).toEqual({
      commands: ['/practice', 'rrb_ntpc', 'rm.ns.a'], queryParams: { scope: 'node', subject: 'quant' },
    });
    expect(nextStepLink({ step: 'practice', examId: 'rrb_ntpc', id: 'quant.ns', scope: 'topic' }, 'quant', status, 'railway')).toEqual({
      commands: ['/exams', 'railway', 'rrb_ntpc'], queryParams: { tab: 'practice', subject: 'quant', open: 'rm.ns' },
    });
    // Subject without a tree: practise the chapter directly.
    expect(nextStepLink({ step: 'practice', examId: 'e', id: 't1', scope: 'topic' }, 's', { ...status, chapterOf: {} }, 'c')?.commands).toEqual(['/practice', 'e', 't1']);
  });
  it('practice → a topic test of the chapter', () => {
    expect(nextStepLink({ step: 'test', examId: 'rrb_ntpc', id: 'rm.ns.b', scope: 'node' }, 'quant', status, 'railway')?.queryParams).toEqual({
      exam: 'rrb_ntpc', kind: 'chapter', subjects: 'quant', topics: 'quant.ns', count: '20',
    });
  });
});

describe('examPageLink (My exam and the old tab pages)', () => {
  const cat = (id: string) => (id === 'ssc_cgl' ? 'ssc' : null);
  const last = { category: 'railway', examId: 'rrb_ntpc' };
  it('uses the exam named in the URL', () => {
    expect(examPageLink('mock', 'ssc_cgl', last, cat)).toBe('/exams/ssc/ssc_cgl?tab=mock');
  });
  it('else the last opened exam', () => {
    expect(examPageLink('notes', null, last, cat)).toBe('/exams/railway/rrb_ntpc?tab=notes');
    expect(examPageLink(null, null, last, cat)).toBe('/exams/railway/rrb_ntpc');
  });
  it('an unknown URL exam falls back to the last exam', () => {
    expect(examPageLink('practice', 'nope', last, cat)).toBe('/exams/railway/rrb_ntpc?tab=practice');
  });
  it('no exam at all: the exam picker', () => {
    expect(examPageLink('revision', null, null, cat)).toBe('/exams');
  });
});

describe('last exam storage', () => {
  it('round-trips and ignores junk', () => {
    localStorage.setItem('eg.lastExam', '{bad');
    expect(loadLastExam()).toBeNull();
    saveLastExam({ category: 'ssc', examId: 'ssc_cgl' });
    expect(loadLastExam()).toEqual({ category: 'ssc', examId: 'ssc_cgl' });
  });
});

describe('coming soon mark', () => {
  it('marks rows without published content for the tab', async () => {
    const { comingSoon } = await import('./exam-home-logic');
    const u = { id: 'rm.ns', scope: 'node' as const };
    expect(comingSoon('notes', u, ctx, null)).toBe(false);
    expect(comingSoon('notes', u, ctx, {})).toBe(true);
    expect(comingSoon('notes', u, ctx, { 'rm.ns': { notes: true, revision: false, questions: 0 } })).toBe(false);
    expect(comingSoon('practice', u, ctx, { 'rm.ns': { notes: true, revision: false, questions: 0 } })).toBe(true);
    expect(comingSoon('practice', u, ctx, { 'rm.ns': { notes: false, revision: false, questions: 12 } })).toBe(false);
  });
});
