import { SubjectStatus } from '../../core/api/activity.service';
import { SyllabusNode } from '../../core/api/api.models';
import { isLeaf, leavesOf, visibleChapters } from '../../shared/syllabus-tree';
import { I18nKey } from '../../core/i18n/i18n';
import { ExamPattern } from '../../core/api/mock.models';
import { startQuery } from '../mock-test/mock-logic';
import { notesLink } from '../notes/notes-logic';
import { practiceLink } from '../practice/practice-link';

/** The tabs of an exam page, in this order ('full' = full-length mock tests, no syllabus list). */
export const EXAM_TABS = ['notes', 'revision', 'practice', 'mock', 'full'] as const;
export type ExamTab = (typeof EXAM_TABS)[number];

export const PRACTICE_COUNTS = [5, 10, 20] as const;
export const TEST_COUNTS = [20, 50, 100] as const;
/** Test size when the student has not picked one and the chapter sets none. */
export const DEFAULT_TEST_COUNT = 20;

/** "Important" badge: chapters the syllabus marks very high or high priority. */
export const isImportant = (n: SyllabusNode): boolean => n.priority === 'very_high' || n.priority === 'high';

export const asTab = (v: string | null | undefined): ExamTab | null =>
  (EXAM_TABS as readonly string[]).includes(v ?? '') ? (v as ExamTab) : null;

/** Notes and practice work per final sub-topic; revision and tests per chapter. */
export const perChapter = (tab: ExamTab): boolean => tab === 'revision' || tab === 'mock';

/** A row the tab acts on: a final sub-topic (node), or a chapter / flat topic. */
export interface StudyUnit {
  id: string;
  scope: 'node' | 'topic';
  /** The chapter's own default test size, if it has one. */
  testCount?: number;
}

export interface Link {
  commands: string[];
  queryParams: Record<string, string>;
}

export interface TabContext {
  examId: string;
  subjectId: string;
  status: SubjectStatus | null;
  practiceCount: number;
  /** Test size the student picked; null = the chapter's default, else DEFAULT_TEST_COUNT. */
  testCount: number | null;
  /** Verified full-length pattern (real time per question); null = backend default. */
  pattern: ExamPattern | null;
}

/** Chapter topic used by Quick Revision and chapter tests (a flat topic is its own chapter). */
export function chapterTopic(u: StudyUnit, status: SubjectStatus | null): string | null {
  return u.scope === 'topic' ? u.id : (status?.chapterOf[u.id] ?? null);
}

/** Minutes for a topic test of [count] questions at the exam's real pace (min 5). */
export function testMinutes(count: number, pattern: ExamPattern | null): number | null {
  if (!pattern?.available || !pattern.durationMinutes || !pattern.totalQuestions) return null;
  return Math.max(5, Math.round((pattern.durationMinutes / pattern.totalQuestions) * count));
}

/** App-wide marking when the exam has no verified pattern (as the server does). */
const DEFAULT_MARKING = { marks: 1, negative: 0.25 };

/**
 * Marks of a chapter test, in the server's order: the chapter's own marking,
 * the first verified pattern section of this subject, the first verified
 * section at all, else the default.
 */
export function testMarking(
  own: { marks: number; negative: number } | undefined,
  patterns: readonly ExamPattern[],
  subjectId: string,
): { marks: number; negative: number } {
  if (own) return own;
  const usable = patterns.filter((p) => p.available);
  const s = usable.flatMap((p) => p.sections).find((x) => x.subjectId === subjectId) ?? usable[0]?.sections[0];
  return s ? { marks: s.marksPerQuestion, negative: s.negativePerQuestion } : DEFAULT_MARKING;
}

/**
 * No published content yet for this row on this tab (light "coming soon" mark).
 * Without availability data (still loading / failed) nothing is marked.
 */
export function comingSoon(
  tab: ExamTab,
  u: StudyUnit,
  c: TabContext,
  nodes: Readonly<Record<string, { notes?: boolean; revision?: boolean; questions?: number }>> | null | undefined,
): boolean {
  if (!nodes) return false;
  const id = tab === 'revision' || tab === 'mock' ? (chapterTopic(u, c.status) ?? u.id) : u.id;
  const a = nodes[id];
  if (!a) return true;
  if (tab === 'notes') return !a.notes;
  if (tab === 'revision') return !a.revision;
  return !(a.questions && a.questions > 0);
}

/** Where the tab's button on this row goes, or null when it cannot act yet. */
export function actionFor(tab: ExamTab, u: StudyUnit, c: TabContext): Link | null {
  const opts = { scope: u.scope, subjectId: c.subjectId };
  switch (tab) {
    case 'notes':
      return notesLink(c.examId, u.id, opts);
    case 'practice': {
      const l = practiceLink(c.examId, u.id, opts);
      return { ...l, queryParams: { ...l.queryParams, count: String(c.practiceCount) } };
    }
    case 'revision': {
      const ch = chapterTopic(u, c.status);
      return ch ? { commands: ['/revision', c.examId, ch], queryParams: { subject: c.subjectId } } : null;
    }
    case 'mock': {
      const ch = chapterTopic(u, c.status);
      if (!ch) return null;
      const count = c.testCount ?? u.testCount ?? DEFAULT_TEST_COUNT;
      const minutes = testMinutes(count, c.pattern);
      return {
        commands: ['/mock-tests/start'],
        queryParams: startQuery({
          examId: c.examId, kind: 'chapter', subjectIds: [c.subjectId], topicIds: [ch], difficulty: 'mixed',
          count, ...(minutes ? { durationMinutes: minutes } : {}),
        }),
      };
    }
    case 'full':
      // Full-length tests start from their own cards, not from syllabus rows.
      return null;
  }
}

export interface UnitStatus {
  done: boolean;
  text: string;
}

type T = (key: I18nKey, params?: Record<string, string | number>) => string;

/** This student's status of the row in this tab, or null (not started). */
export function statusFor(tab: ExamTab, u: StudyUnit, status: SubjectStatus | null, t: T): UnitStatus | null {
  if (!status) return null;
  const own = status.statuses[u.id];
  const ch = chapterTopic(u, status);
  const chapter = ch ? status.statuses[ch] : undefined;
  switch (tab) {
    case 'notes':
      return own?.notes ? { done: true, text: t('examHome.read') } : null;
    case 'revision': {
      const r = chapter?.revision ?? own?.revision;
      return r ? { done: true, text: t(r.revised ? 'activity.revised' : 'examHome.seen') } : null;
    }
    case 'practice': {
      const p = own?.practice;
      return p ? { done: true, text: t('examHome.practiceStat', { n: p.attempts, best: p.bestCorrect, total: p.bestTotal }) } : null;
    }
    case 'mock': {
      const m = chapter?.mock ?? own?.mock;
      return m ? { done: true, text: t('examHome.lastScore', { n: m.lastScore, total: m.lastMax }) } : null;
    }
    case 'full':
      return null;
  }
}

/** Every row the tab counts in a subject: chapters (revision / tests) or final sub-topics (notes / practice). */
export function unitsOf(tab: ExamTab, nodes: readonly SyllabusNode[] | null, topics: readonly { id: string }[]): StudyUnit[] {
  if (!nodes) return topics.map((x) => ({ id: x.id, scope: 'topic' }));
  const chapters = visibleChapters(nodes);
  if (perChapter(tab)) return chapters.map((c) => ({ id: c.nodeId, scope: 'node' }));
  return chapters.flatMap((c) => (isLeaf(c) ? [c] : leavesOf(c).map((l) => l.node))).map((n) => ({ id: n.nodeId, scope: 'node' }));
}

/** "12 of 47" for the subject's progress bar. */
export function progressOf(tab: ExamTab, units: StudyUnit[], status: SubjectStatus | null): { done: number; total: number } {
  const done = units.filter((u) => statusFor(tab, u, status, () => '')?.done).length;
  return { done, total: units.length };
}

/** Saved items of this kind in the Library, filtered to this exam. */
export function libraryLink(tab: ExamTab, categoryId: string, examId: string): Link {
  switch (tab) {
    case 'notes':
      return { commands: ['/notes/saved'], queryParams: { category: categoryId, exam: examId } };
    case 'revision':
      return { commands: ['/revision/saved'], queryParams: { category: categoryId } };
    default:
      return { commands: ['/library', categoryId], queryParams: { exam: examId } };
  }
}

// ── Last tab / subject / open chapter per exam (restored when the URL has none) ──

export interface ExamPlace {
  tab?: ExamTab;
  subject?: string;
  open?: string;
}

const PLACE_KEY = (examId: string) => `eg.examPlace.${examId}`;

export function loadPlace(examId: string): ExamPlace {
  try {
    const raw = localStorage.getItem(PLACE_KEY(examId));
    const v = raw ? (JSON.parse(raw) as ExamPlace) : {};
    return { tab: asTab(v.tab) ?? undefined, subject: typeof v.subject === 'string' ? v.subject : undefined, open: typeof v.open === 'string' ? v.open : undefined };
  } catch {
    return {};
  }
}

export function savePlace(examId: string, place: ExamPlace): void {
  try {
    localStorage.setItem(PLACE_KEY(examId), JSON.stringify(place));
  } catch {
    /* storage blocked: URL still keeps the place */
  }
}

/** Verified patterns only, one per stage, in the backend's order. */
export function verifiedStages(patterns: readonly ExamPattern[]): ExamPattern[] {
  const seen = new Set<string>();
  return patterns.filter((p) => p.available && !seen.has(p.stage) && seen.add(p.stage));
}

/** The exam the student opened last (for "My exam" and the old tab pages). */
export interface LastExam {
  category: string;
  examId: string;
}
const LAST_KEY = 'eg.lastExam';

export function loadLastExam(): LastExam | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as Partial<LastExam> | null;
    return v && typeof v.category === 'string' && typeof v.examId === 'string' && v.category && v.examId
      ? { category: v.category, examId: v.examId }
      : null;
  } catch {
    return null;
  }
}

export function saveLastExam(v: LastExam): void {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: "My exam" falls back to the exam picker */
  }
}

/**
 * Where an old page (/notes, /revision, /practice, /mock-tests) or "My exam"
 * goes: the exam named in the URL (?exam= / ?examId=), else the last opened
 * exam, else the exam picker. `categoryOf` finds an exam's category.
 */
export function examPageLink(
  tab: ExamTab | null,
  urlExam: string | null,
  last: LastExam | null,
  categoryOf: (examId: string) => string | null,
): string {
  const q = tab ? `?tab=${tab}` : '';
  if (urlExam) {
    const cat = last?.examId === urlExam ? last.category : categoryOf(urlExam);
    if (cat) return `/exams/${encodeURIComponent(cat)}/${encodeURIComponent(urlExam)}${q}`;
  }
  if (last) return `/exams/${encodeURIComponent(last.category)}/${encodeURIComponent(last.examId)}${q}`;
  return '/exams';
}
