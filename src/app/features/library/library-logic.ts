import { SavedItem, SavedKind } from '../../core/api/content.models';
import { LibraryFacets, LibraryFilter, LibrarySet, NamedRef } from '../../core/api/library.models';

export const EMPTY_FILTER: LibraryFilter = { sort: 'latest' };

/** Any filter besides sort is set. */
export function filterActive(f: LibraryFilter): boolean {
  return !!(f.examId || f.subjectId || f.topicId || f.difficulty || f.language || f.days || f.q?.trim());
}

/** Filter from the URL query (unknown values are ignored). */
export function filterFromQuery(q: Record<string, string | undefined>): LibraryFilter {
  const days = Number(q['days']);
  return {
    examId: q['exam'] || undefined,
    subjectId: q['subject'] || undefined,
    topicId: q['topic'] || undefined,
    difficulty: ['easy', 'medium', 'hard'].includes(q['level'] ?? '') ? q['level'] : undefined,
    language: q['lang'] === 'en' || q['lang'] === 'hi' ? q['lang'] : undefined,
    days: days === 7 || days === 30 ? days : undefined,
    q: q['q']?.trim() || undefined,
    sort: q['sort'] === 'oldest' ? 'oldest' : 'latest',
  };
}

/** URL query for a filter (null clears a param). */
export function filterToQuery(f: LibraryFilter): Record<string, string | null> {
  return {
    exam: f.examId ?? null,
    subject: f.subjectId ?? null,
    topic: f.topicId ?? null,
    level: f.difficulty ?? null,
    lang: f.language ?? null,
    days: f.days ? String(f.days) : null,
    q: f.q?.trim() || null,
    sort: f.sort === 'oldest' ? 'oldest' : null,
  };
}

/** Changing the exam clears subject / topic picks; changing the subject clears the topic. */
export function withExam(f: LibraryFilter, examId: string | undefined): LibraryFilter {
  return { ...f, examId, subjectId: undefined, topicId: undefined };
}

export function withSubject(f: LibraryFilter, subjectId: string | undefined): LibraryFilter {
  return { ...f, subjectId, topicId: undefined };
}

/** Subjects and topics offered for the current exam / subject pick. */
export function facetOptions(facets: LibraryFacets | null, f: LibraryFilter): { subjects: NamedRef[]; topics: NamedRef[] } {
  if (!facets) return { subjects: [], topics: [] };
  const inExam = (ids?: string[]) => !f.examId || (ids ?? []).includes(f.examId);
  return {
    subjects: facets.subjects.filter((s) => inExam(s.examIds)).map(({ id, name }) => ({ id, name })),
    topics: facets.topics
      .filter((t) => inExam(t.examIds) && (!f.subjectId || t.subjectId === f.subjectId))
      .map(({ id, name }) => ({ id, name })),
  };
}

/** 7.5 → "7.5", 8 → "8", 6.25 → "6.25" (marks are in 0.25 steps). */
export function scoreText(v: number | null | undefined): string {
  const n = v ?? 0;
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

export const isMockSet = (s: LibrarySet): boolean => s.kind === 'mock';

/** Appends a page without repeating sets already shown. */
export function appendPage(items: LibrarySet[], next: LibrarySet[]): LibrarySet[] {
  const seen = new Set(items.map((s) => s.id));
  return [...items, ...next.filter((s) => !seen.has(s.id))];
}

/** Where a saved library item opens: notes → topic notes, practice → practice again, test → result. */
export function savedLink(item: { kind: string; refId: string; examId?: string; nodeId?: string | null; scope?: 'node' | 'topic'; subjectId?: string | null }): {
  commands: string[];
  queryParams: Record<string, string>;
} {
  if (item.kind === 'notes') {
    // Older items may lack examId / nodeId: the refId is "examId:nodeId".
    const sep = item.refId.indexOf(':');
    const examId = item.examId || (sep > 0 ? item.refId.slice(0, sep) : '');
    const nodeId = item.nodeId || (sep > 0 ? item.refId.slice(sep + 1) : '');
    if (examId && nodeId) {
      const subject: Record<string, string> = item.subjectId ? { subject: item.subjectId } : {};
      return { commands: ['/notes', examId, nodeId], queryParams: { scope: item.scope ?? 'node', ...subject, from: 'library' } };
    }
  }
  if (item.kind === 'test') return { commands: ['/mock-tests/result', item.refId], queryParams: {} };
  if (item.kind === 'practice') return { commands: ['/library/practice', item.refId], queryParams: {} };
  return { commands: ['/library'], queryParams: {} };
}

/* ---------- Saved items: kind → exam → subject + search ---------- */

/** A filter choice with the number of saved items behind it. */
export interface SavedGroup {
  id: string;
  name: string;
  count: number;
}

/** Exam of a saved item (older ones only have it in the refId "examId:nodeId"). */
const examOf = (i: SavedItem): string => i.examId || (i.kind === 'notes' && i.refId.includes(':') ? i.refId.split(':')[0] : '');

function groups(items: SavedItem[], idOf: (i: SavedItem) => string, nameOf: (i: SavedItem) => string | null | undefined): SavedGroup[] {
  const by = new Map<string, SavedGroup>();
  for (const i of items) {
    const id = idOf(i);
    if (!id) continue;
    const g = by.get(id);
    if (g) g.count++;
    else by.set(id, { id, name: nameOf(i) || id, count: 1 });
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Only exams the student saved something of, the fullest first. */
export const savedExams = (items: SavedItem[]): SavedGroup[] => groups(items, examOf, (i) => i.examName);

/** Subjects of one exam's saved items. */
export const savedSubjects = (items: SavedItem[], examId: string): SavedGroup[] =>
  groups(items.filter((i) => examOf(i) === examId), (i) => i.subjectId ?? '', (i) => i.subjectName);

export interface SavedFilter {
  kind: SavedKind;
  examId: string | null;
  subjectId: string | null;
  q: string;
}

/** Saved items for the filter; every search word must be in the title or subject (English or Hindi). */
export function filterSaved(items: SavedItem[], f: SavedFilter): SavedItem[] {
  const words = f.examId ? f.q.toLowerCase().split(/\s+/).filter(Boolean) : [];
  return items.filter((i) => {
    if (i.kind !== f.kind || (f.examId && examOf(i) !== f.examId)) return false;
    if (f.examId && f.subjectId && i.subjectId !== f.subjectId) return false;
    const text = `${i.title} ${i.titleHi ?? ''} ${i.subjectName ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
