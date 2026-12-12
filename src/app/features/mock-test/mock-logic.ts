import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody, QuestionReview } from '../../core/api/api.models';
import {
  MockDifficulty,
  MockKind,
  MockProgress,
  MockSection,
  MockSession,
  MockSubject,
  QuestionCount,
} from '../../core/api/mock.models';

/** Exam-style question status (same colours/legend as the real CBT). */
export type CbtStatus = 'notVisited' | 'notAnswered' | 'answered' | 'marked' | 'answeredMarked';

export const CBT_STATUSES: readonly CbtStatus[] = ['answered', 'notAnswered', 'notVisited', 'marked', 'answeredMarked'];

export interface CbtState {
  answers: Record<string, number>;
  marked: string[];
  visited: string[];
  current: number;
}

export function cbtStatus(s: CbtState, id: string): CbtStatus {
  const answered = s.answers[id] !== undefined;
  if (s.marked.includes(id)) return answered ? 'answeredMarked' : 'marked';
  if (answered) return 'answered';
  return s.visited.includes(id) ? 'notAnswered' : 'notVisited';
}

export function statusCounts(s: CbtState, ids: readonly string[]): Record<CbtStatus, number> {
  const out: Record<CbtStatus, number> = { notVisited: 0, notAnswered: 0, answered: 0, marked: 0, answeredMarked: 0 };
  for (const id of ids) out[cbtStatus(s, id)]++;
  return out;
}

/** [start, end) question index of each section; one range when there are no sections. */
export function sectionRanges(sections: readonly MockSection[] | undefined, total: number): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (const s of sections ?? []) {
    if (s.questions <= 0) continue;
    const end = Math.min(total, at + s.questions);
    out.push([at, end]);
    at = end;
  }
  if (!out.length) return [[0, total]];
  // Questions past the declared sections belong to the last one.
  out[out.length - 1][1] = Math.max(out[out.length - 1][1], total);
  return out;
}

/** One row of the summary shown before submit. */
export interface SectionSummary {
  name: string | null;
  total: number;
  counts: Record<CbtStatus, number>;
}

export function sectionSummary(s: CbtState, ids: readonly string[], sections: readonly MockSection[] | undefined): SectionSummary[] {
  const ranges = sectionRanges(sections, ids.length);
  const named = (sections ?? []).filter((x) => x.questions > 0);
  return ranges.map(([from, to], i) => ({
    name: ranges.length > 1 ? (named[i]?.name ?? null) : null,
    total: to - from,
    counts: statusCounts(s, ids.slice(from, to)),
  }));
}

export interface SectionScore {
  name: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  maxScore: number;
}

/** Score of every section from the reviewed questions; [] for a test without sections. */
export function sectionScores(reviews: readonly QuestionReview[]): SectionScore[] {
  const rows = new Map<string, SectionScore>();
  for (const r of reviews) {
    if (!r.section) continue;
    const row = rows.get(r.section) ?? { name: r.section, total: 0, correct: 0, wrong: 0, skipped: 0, score: 0, maxScore: 0 };
    rows.set(r.section, row);
    row.total++;
    row.maxScore += r.marks ?? 0;
    if (r.selectedIndex === null) row.skipped++;
    else if (r.selectedIndex === r.correctIndex) {
      row.correct++;
      row.score += r.marks ?? 0;
    } else {
      row.wrong++;
      row.score -= r.negative ?? 0;
    }
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return [...rows.values()].map((r) => ({ ...r, score: round(r.score), maxScore: round(r.maxScore) }));
}

/** Officially timed sections: every section has minutes and they add up to the whole test. */
export function isSectional(session: MockSession): boolean {
  const m = session.mock;
  if (!m?.sectionalTiming || !session.timeLimitSeconds) return false;
  const secs = m.sections ?? [];
  return secs.length > 1 && secs.every((s) => (s.minutes ?? 0) > 0)
    && secs.reduce((a, s) => a + (s.minutes ?? 0), 0) * 60 === session.timeLimitSeconds;
}

/**
 * Open section from time used (sections run in order, each for its minutes).
 * Returns the last section once time is over.
 */
export function sectionAt(sections: readonly MockSection[], usedSeconds: number): number {
  let end = 0;
  for (let i = 0; i < sections.length; i++) {
    end += (sections[i].minutes ?? 0) * 60;
    if (usedSeconds < end) return i;
  }
  return Math.max(0, sections.length - 1);
}

/** Seconds left until the end of section [index]. */
export function sectionRemaining(sections: readonly MockSection[], index: number, usedSeconds: number): number {
  const end = sections.slice(0, index + 1).reduce((a, s) => a + (s.minutes ?? 0) * 60, 0);
  return Math.max(0, end - usedSeconds);
}

export type TimerTone = 'normal' | 'warning' | 'danger';

/** Warning colour under 5 minutes, danger under 1 minute. */
export function timerTone(remainingSeconds: number): TimerTone {
  if (remainingSeconds < 60) return 'danger';
  if (remainingSeconds < 300) return 'warning';
  return 'normal';
}

/** h:mm:ss (or m:ss under an hour). */
export function formatClock(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Initial state: the local copy (saved on every change) wins over the server's, then the server's. */
export function restoreState(session: MockSession, local: CbtState | null): CbtState {
  const ids = new Set(session.questions.map((q) => q.id));
  const src: CbtState = local ?? session.progress ?? { answers: {}, marked: [], visited: [], current: 0 };
  const answers: Record<string, number> = {};
  for (const [id, v] of Object.entries(src.answers ?? {})) {
    const q = session.questions.find((x) => x.id === id);
    if (q && Number.isInteger(v) && v >= 0 && v < q.options.length) answers[id] = v;
  }
  const current = Math.max(0, Math.min(src.current ?? 0, session.questions.length - 1));
  const visited = new Set((src.visited ?? []).filter((id) => ids.has(id)));
  const first = session.questions[current];
  if (first) visited.add(first.id);
  return {
    answers,
    marked: (src.marked ?? []).filter((id) => ids.has(id)),
    visited: [...visited],
    current,
  };
}

export function toProgress(s: CbtState, remainingSeconds: number | null): MockProgress {
  return {
    answers: s.answers,
    marked: s.marked,
    visited: s.visited,
    current: s.current,
    remainingSeconds: remainingSeconds === null ? null : Math.max(0, Math.round(remainingSeconds)),
  };
}

// ── Local copy of an active test (never lose answers on reload / offline) ──

const LOCAL_PREFIX = 'eg.mock.';

export function saveLocal(sessionId: string, s: CbtState): void {
  try {
    localStorage.setItem(LOCAL_PREFIX + sessionId, JSON.stringify(s));
  } catch {
    /* storage full or blocked: the server copy is still saved */
  }
}

export function loadLocal(sessionId: string): CbtState | null {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + sessionId);
    return raw ? (JSON.parse(raw) as CbtState) : null;
  } catch {
    return null;
  }
}

export function clearLocal(sessionId: string): void {
  try {
    localStorage.removeItem(LOCAL_PREFIX + sessionId);
  } catch {
    /* ignore */
  }
}

// ── Starting a test ─────────────────────────────────────────────────────────

/** What to start, as carried in the /mock-tests/start query string. */
export interface StartSpec {
  examId: string;
  kind: MockKind;
  patternId?: string;
  paperId?: string;
  subjectIds: string[];
  topicIds: string[];
  difficulty: MockDifficulty;
  count?: number;
  durationMinutes?: number;
}

const KINDS: readonly MockKind[] = ['full', 'subject', 'chapter', 'custom'];
const LEVELS: readonly MockDifficulty[] = ['mixed', 'easy', 'medium', 'hard'];

const list = (v: string | undefined): string[] => (v ? v.split(',').filter(Boolean) : []);
const int = (v: string | undefined): number | undefined => {
  const n = Number(v);
  return v && Number.isInteger(n) && n > 0 ? n : undefined;
};

export function parseStartSpec(q: Record<string, string | undefined>): StartSpec | null {
  const kind = q['kind'] as MockKind;
  if (!q['exam'] || !KINDS.includes(kind)) return null;
  const difficulty = LEVELS.includes(q['level'] as MockDifficulty) ? (q['level'] as MockDifficulty) : 'mixed';
  const spec: StartSpec = {
    examId: q['exam'],
    kind,
    patternId: q['pattern'] || undefined,
    paperId: q['paper'] || undefined,
    subjectIds: list(q['subjects']),
    topicIds: list(q['topics']),
    difficulty,
    count: int(q['count']),
    durationMinutes: int(q['minutes']),
  };
  if (kind !== 'full' && !spec.subjectIds.length && !spec.topicIds.length) return null;
  return spec;
}

export function startQuery(spec: StartSpec): Record<string, string> {
  const q: Record<string, string> = { exam: spec.examId, kind: spec.kind };
  if (spec.patternId) q['pattern'] = spec.patternId;
  if (spec.paperId) q['paper'] = spec.paperId;
  if (spec.subjectIds.length) q['subjects'] = spec.subjectIds.join(',');
  if (spec.topicIds.length) q['topics'] = spec.topicIds.join(',');
  if (spec.difficulty !== 'mixed') q['level'] = spec.difficulty;
  if (spec.count) q['count'] = String(spec.count);
  if (spec.durationMinutes) q['minutes'] = String(spec.durationMinutes);
  return q;
}

/** Usable questions for a difficulty choice ('mixed' = any level). */
export function forLevel(c: QuestionCount, d: MockDifficulty): number {
  return d === 'mixed' ? c.total : c[d];
}

/**
 * Questions available for a custom selection, as the backend counts it:
 * a subject with some chapters picked = only those chapters, else the whole subject.
 */
export function selectionAvailable(
  subjects: readonly MockSubject[],
  subjectIds: readonly string[],
  topicIds: readonly string[],
  d: MockDifficulty,
): number {
  const picked = new Set(topicIds);
  let n = 0;
  for (const s of subjects) {
    const chapters = s.chapters.filter((c) => picked.has(c.id));
    if (chapters.length) n += chapters.reduce((a, c) => a + forLevel(c.available, d), 0);
    else if (subjectIds.includes(s.id)) n += forLevel(s.available, d);
  }
  return n;
}

/** Default time: one minute per question, at least [min]. */
export function defaultMinutes(count: number, min = 5): number {
  return Math.max(min, count);
}

/** Bank questions the server offered when there were too few (MOCK_INSUFFICIENT). */
export function insufficientAvailable(e: unknown): number {
  if (!(e instanceof HttpErrorResponse)) return 0;
  const body = e.error as ApiErrorBody | null;
  return body?.code === 'MOCK_INSUFFICIENT' ? Number(body.details?.['available'] ?? 0) : 0;
}

/** One request key per start spec, kept for the tab: a retry or reload re-uses it (same test). */
export function requestKeyFor(spec: StartSpec, fresh = false): string {
  const k = 'eg.mockKey.' + JSON.stringify(startQuery(spec));
  try {
    const have = fresh ? null : sessionStorage.getItem(k);
    if (have) return have;
    const key = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(k, key);
    return key;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function forgetRequestKey(spec: StartSpec): void {
  try {
    sessionStorage.removeItem('eg.mockKey.' + JSON.stringify(startQuery(spec)));
  } catch {
    /* ignore */
  }
}

/** Language of a submitted test, kept so the review shows text with the right `lang`. */
export function rememberResultLanguage(resultId: string, lang: string): void {
  try {
    sessionStorage.setItem('eg.mockLang.' + resultId, lang);
  } catch {
    /* ignore */
  }
}

export function resultLanguage(resultId: string): 'en' | 'hi' | null {
  try {
    const v = sessionStorage.getItem('eg.mockLang.' + resultId);
    return v === 'hi' || v === 'en' ? v : null;
  } catch {
    return null;
  }
}
