import { LibraryFacets, LibrarySet } from '../../core/api/library.models';
import { SavedItem } from '../../core/api/content.models';
import { libraryQuery } from '../../core/api/library-query';
import {
  EMPTY_FILTER,
  appendPage,
  facetOptions,
  filterActive,
  filterFromQuery,
  filterToQuery,
  filterSaved,
  savedExams,
  savedSubjects,
  scoreText,
  withExam,
  withSubject,
} from './library-logic';

const set = (id: string): LibrarySet => ({
  id,
  category: 'ssc',
  examId: 'cgl',
  examName: 'SSC CGL',
  subjects: [],
  topics: [],
  difficulty: 'medium',
  questionCount: 10,
  createdAt: '2026-01-01T00:00:00Z',
});

describe('library logic', () => {
  it('knows when a filter is active (sort alone is not)', () => {
    expect(filterActive(EMPTY_FILTER)).toBe(false);
    expect(filterActive({ sort: 'oldest' })).toBe(false);
    expect(filterActive({ sort: 'latest', q: '  ' })).toBe(false);
    expect(filterActive({ sort: 'latest', days: 7 })).toBe(true);
  });

  it('round-trips the filter through the URL and drops unknown values', () => {
    const f = filterFromQuery({ exam: 'cgl', subject: 'quant', level: 'hard', lang: 'hi', days: '30', q: ' ratio ', sort: 'oldest' });
    expect(f).toEqual({ examId: 'cgl', subjectId: 'quant', topicId: undefined, difficulty: 'hard', language: 'hi', days: 30, q: 'ratio', sort: 'oldest' });
    expect(filterFromQuery(filterToQuery(f) as Record<string, string>)).toEqual(f);
    expect(filterFromQuery({ level: 'insane', lang: 'fr', days: '3' })).toEqual({ ...EMPTY_FILTER, examId: undefined, subjectId: undefined, topicId: undefined, difficulty: undefined, language: undefined, days: undefined, q: undefined });
  });

  it('clears dependent picks', () => {
    const f = { sort: 'latest' as const, examId: 'a', subjectId: 's', topicId: 't' };
    expect(withExam(f, 'b')).toEqual({ sort: 'latest', examId: 'b', subjectId: undefined, topicId: undefined });
    expect(withSubject(f, 'x')).toEqual({ sort: 'latest', examId: 'a', subjectId: 'x', topicId: undefined });
  });

  it('narrows subject and topic options to the exam and subject', () => {
    const facets: LibraryFacets = {
      exams: [],
      subjects: [{ id: 'quant', name: 'Maths', examIds: ['cgl'] }, { id: 'gk', name: 'GK', examIds: ['ntpc'] }],
      topics: [
        { id: 'pct', name: 'Percent', subjectId: 'quant', examIds: ['cgl'] },
        { id: 'hist', name: 'History', subjectId: 'gk', examIds: ['ntpc', 'cgl'] },
      ],
    };
    expect(facetOptions(facets, { sort: 'latest', examId: 'cgl' }).subjects.map((s) => s.id)).toEqual(['quant']);
    expect(facetOptions(facets, { sort: 'latest', examId: 'cgl' }).topics.map((s) => s.id)).toEqual(['pct', 'hist']);
    expect(facetOptions(facets, { sort: 'latest', subjectId: 'gk' }).topics.map((s) => s.id)).toEqual(['hist']);
    expect(facetOptions(null, EMPTY_FILTER)).toEqual({ subjects: [], topics: [] });
  });

  it('formats scores in quarter marks', () => {
    expect(scoreText(8)).toBe('8');
    expect(scoreText(7.5)).toBe('7.5');
    expect(scoreText(6.25)).toBe('6.25');
    expect(scoreText(null)).toBe('0');
  });

  it('appends pages without duplicates', () => {
    expect(appendPage([set('a'), set('b')], [set('b'), set('c')]).map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });

  it('builds the sets query like the Flutter app', () => {
    const now = new Date(2026, 11, 7, 15, 30).getTime();
    const q = libraryQuery('ssc', { sort: 'latest', examId: 'cgl', days: 7, q: ' ratio ' }, 2, now);
    expect(q['category']).toBe('ssc');
    expect(q['page']).toBe('2');
    expect(q['q']).toBe('ratio');
    expect(new Date(q['from']).getTime()).toBe(new Date(2026, 11, 1).getTime());
    expect(q['subjectId']).toBeUndefined();
  });
});

describe('saved library links', () => {
  it('opens notes, practice and tests', async () => {
    const { savedLink } = await import('./library-logic');
    expect(savedLink({ kind: 'notes', refId: 'x', examId: 'e', nodeId: 'n' })).toEqual({ commands: ['/notes', 'e', 'n'], queryParams: { scope: 'node', from: 'library' } });
    expect(savedLink({ kind: 'notes', refId: 'e:t.a', subjectId: 't', scope: 'topic' })).toEqual({ commands: ['/notes', 'e', 't.a'], queryParams: { scope: 'topic', subject: 't', from: 'library' } });
    expect(savedLink({ kind: 'test', refId: 'r1' }).commands).toEqual(['/mock-tests/result', 'r1']);
    expect(savedLink({ kind: 'practice', refId: 's1' }).commands).toEqual(['/library/practice', 's1']);
  });
});

describe('saved library filters', () => {
  const note = (id: string, examId: string, subjectId: string, title: string, titleHi?: string): SavedItem => ({
    id, kind: 'notes', refId: `${examId}:${id}`, title, titleHi, examId, examName: examId.toUpperCase(), subjectId, subjectName: subjectId,
  });
  const items: SavedItem[] = [
    note('a', 'cgl', 'maths', 'Ratio'),
    note('b', 'po', 'computer', 'Types of Computers', 'कंप्यूटर के प्रकार'),
    note('c', 'po', 'computer', 'Memory'),
    note('d', 'po', 'maths', 'Ratio'),
    { id: 't', kind: 'test', refId: 'r', title: 'Mock', examId: 'gd' },
  ];
  const notes = items.filter((i) => i.kind === 'notes');
  const all = { kind: 'notes' as const, examId: null, subjectId: null, q: '' };
  const ids = (f: Parameters<typeof filterSaved>[1]) => filterSaved(items, f).map((i) => i.id);

  it('counts notes per exam and lists only exams with saved notes', () => {
    expect(savedExams(notes)).toEqual([{ id: 'po', name: 'PO', count: 3 }, { id: 'cgl', name: 'CGL', count: 1 }]);
    expect(savedSubjects(notes, 'po')).toEqual([{ id: 'computer', name: 'computer', count: 2 }, { id: 'maths', name: 'maths', count: 1 }]);
    expect(savedExams([{ id: 'x', kind: 'notes', refId: 'old:n.1', title: 'T' }])).toEqual([{ id: 'old', name: 'old', count: 1 }]);
  });

  it('filters by exam, subject and search (Hindi title too)', () => {
    expect(ids(all)).toEqual(['a', 'b', 'c', 'd']);
    expect(ids({ ...all, examId: 'po' })).toEqual(['b', 'c', 'd']);
    expect(ids({ ...all, examId: 'po', subjectId: 'computer' })).toEqual(['b', 'c']);
    expect(ids({ ...all, examId: 'po', q: ' computers  TYPES' })).toEqual(['b']);
    expect(ids({ ...all, examId: 'po', q: 'प्रकार' })).toEqual(['b']);
    expect(ids({ ...all, kind: 'test' })).toEqual(['t']);
  });
});
