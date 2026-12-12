import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, WritableSignal, inject, signal } from '@angular/core';
import { Subscription, switchMap } from 'rxjs';
import { ApiErrorBody, PracticeLanguage, PracticeResult, PracticeSession } from '../../core/api/api.models';
import { PracticeApi } from '../../core/api/practice.service';

/** Set sizes offered by the Flutter app (default 10). */
export const SET_SIZES = [5, 10, 20, 30, 40] as const;
export const DEFAULT_SET_SIZE = 10;
/** Largest set the server makes. */
export const MAX_SET_SIZE = 40;

/** Levels of the exam page's practice panel (?level=). */
export const PRACTICE_LEVELS = ['mixed', 'easy', 'medium', 'hard'] as const;
export type PracticeLevel = (typeof PRACTICE_LEVELS)[number];
/** Level asked for when the URL has none. */
export const DEFAULT_LEVEL: PracticeLevel = 'medium';

/** What is practised: a flat syllabus topic, or a leaf node of a concept tree. */
export interface PracticeTarget {
  examId: string;
  examName?: string;
  /** 'set' = a saved Library set, answered again (its session comes from /library/sets/:id/start). */
  scope: 'topic' | 'node' | 'set';
  id: string;
  subjectId?: string;
}

export type PracticePhase = 'setup' | 'generating' | 'error' | 'answering' | 'submitting' | 'result';

export interface PracticeState {
  phase: PracticePhase;
  count: number;
  /** Missing until one is chosen: DEFAULT_LEVEL. */
  level?: PracticeLevel;
  language: PracticeLanguage;
  /** Same key on every retry / return: the backend returns the set it already made. */
  requestKey: string | null;
  generationStartedAt: number | null;
  session: PracticeSession | null;
  answers: Record<string, number>;
  current: number;
  answeringStartedAt: number | null;
  result: PracticeResult | null;
  error: unknown;
  /** Questions the bank has for this target (from the availability check). */
  available: number | null;
}

const STORAGE_PREFIX = 'eg.practice.';

export const targetKey = (t: PracticeTarget): string => `${t.examId}|${t.scope}|${t.id}`;

function initial(language: PracticeLanguage): PracticeState {
  return {
    phase: 'setup',
    count: DEFAULT_SET_SIZE,
    language,
    requestKey: null,
    generationStartedAt: null,
    session: null,
    answers: {},
    current: 0,
    answeringStartedAt: null,
    result: null,
    error: null,
    available: null,
  };
}

function newRequestKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function errorCode(e: unknown): string | null {
  return e instanceof HttpErrorResponse ? ((e.error as ApiErrorBody | null)?.code ?? null) : null;
}

/** Bank questions available, from a BANK_INSUFFICIENT error or the availability check. */
export function offerCount(state: PracticeState): number {
  const fromError =
    state.error instanceof HttpErrorResponse
      ? Number((state.error.error as ApiErrorBody | null)?.details?.['available'] ?? 0)
      : 0;
  const n = Math.max(fromError, state.available ?? 0);
  return n > 0 && n < state.count ? n : 0;
}

/** Answers are synced to the server this long after the last change. */
export const PROGRESS_SYNC_MS = 1500;

class Entry {
  readonly state: WritableSignal<PracticeState>;
  sub: Subscription | null = null;
  syncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    readonly key: string,
    readonly target: PracticeTarget,
    saved: PracticeState | null,
    language: PracticeLanguage,
  ) {
    this.state = signal(saved ?? initial(language));
  }
}

/**
 * Practice sessions per target, kept in a root service so generation keeps
 * running (and answers stay) when the user leaves the page and comes back.
 * State is also saved in sessionStorage so a reload resumes: an interrupted
 * generation is re-requested with the SAME requestKey (no second set).
 */
@Injectable({ providedIn: 'root' })
export class PracticeStore {
  private readonly api = inject(PracticeApi);
  private readonly entries = new Map<string, Entry>();

  state(target: PracticeTarget, language: PracticeLanguage): Signal<PracticeState> {
    return this.entry(target, language).state.asReadonly();
  }

  setCount(target: PracticeTarget, count: number): void {
    this.patch(target, { count });
  }

  setLevel(target: PracticeTarget, level: PracticeLevel): void {
    this.patch(target, { level });
  }

  /** Starts a new set (new requestKey). */
  start(target: PracticeTarget, language: PracticeLanguage, count?: number): void {
    const e = this.entry(target, language);
    const s = e.state();
    if (s.phase === 'generating') return;
    this.update(e, {
      ...initial(language),
      count: count ?? s.count,
      level: s.level,
      phase: 'generating',
      requestKey: newRequestKey(),
      generationStartedAt: Date.now(),
    });
    this.generate(e);
  }

  /** Retries the failed request with the same requestKey (safe: no duplicate set). */
  retry(target: PracticeTarget, language: PracticeLanguage): void {
    const e = this.entry(target, language);
    const s = e.state();
    if (s.phase !== 'error' || !s.requestKey) return this.start(target, language);
    this.update(e, { ...s, phase: 'generating', error: null, generationStartedAt: Date.now() });
    this.generate(e);
  }

  answer(target: PracticeTarget, questionId: string, option: number): void {
    const s = this.get(target);
    if (s?.phase !== 'answering') return;
    this.patch(target, { answers: { ...s.answers, [questionId]: option } });
    this.scheduleSync(target);
  }

  clearAnswer(target: PracticeTarget, questionId: string): void {
    const s = this.get(target);
    if (s?.phase !== 'answering') return;
    const answers = { ...s.answers };
    delete answers[questionId];
    this.patch(target, { answers });
    this.scheduleSync(target);
  }

  goTo(target: PracticeTarget, index: number): void {
    const s = this.get(target);
    if (!s?.session) return;
    this.patch(target, { current: Math.max(0, Math.min(index, s.session.questions.length - 1)) });
  }

  submit(target: PracticeTarget): void {
    const e = this.entries.get(targetKey(target));
    const s = e?.state();
    if (!e || !s?.session || s.phase !== 'answering') return;
    this.cancelSync(e);
    const spent = Math.round((Date.now() - (s.answeringStartedAt ?? Date.now())) / 1000);
    const limit = s.session.timeLimitSeconds ?? s.session.questions.length * 60;
    const seconds = limit > 0 ? Math.min(spent, limit) : spent;
    this.update(e, { ...s, phase: 'submitting', error: null });
    e.sub = this.api.submit(s.session.sessionId, s.answers, Math.min(seconds, 24 * 3600)).subscribe({
      next: (result) => this.update(e, { ...e.state(), phase: 'result', result }),
      // Submit is idempotent on the server: going back to answering lets the user retry.
      error: (error: unknown) => this.update(e, { ...e.state(), phase: 'answering', error }),
    });
  }

  /** Answers a session made elsewhere (Library "Practice again"): no generation. */
  open(target: PracticeTarget, language: PracticeLanguage, session: PracticeSession): void {
    const e = this.entry(target, language);
    e.sub?.unsubscribe();
    this.update(e, {
      ...initial(language),
      count: session.questions.length,
      phase: 'answering',
      session,
      answeringStartedAt: Date.now(),
    });
  }

  /**
   * Opens an unfinished set by id (Home → Recent activity), with the answers
   * saved on the server. Nothing happens when this set is already open here.
   */
  resume(target: PracticeTarget, language: PracticeLanguage, sessionId: string): void {
    const e = this.entry(target, language);
    const s = e.state();
    if (s.session?.sessionId === sessionId && s.phase !== 'setup') return;
    e.sub?.unsubscribe();
    e.sub = this.api.session(sessionId).subscribe({
      next: (session) => {
        const saved = session.progress?.answers ?? {};
        const ids = new Set(session.questions.map((q) => q.id));
        const answers = Object.fromEntries(
          Object.entries(saved).filter((kv): kv is [string, number] => kv[1] != null && ids.has(kv[0])),
        );
        const last = Math.max(0, session.questions.length - 1);
        this.update(e, {
          ...initial(language),
          count: session.questions.length,
          phase: 'answering',
          session,
          answers,
          current: Math.min(session.progress?.current ?? 0, last),
          answeringStartedAt: Date.now(),
        });
      },
      // Not found / no access: the page simply shows its normal setup.
      error: () => undefined,
    });
  }

  /** "Practice again": back to setup for this target. */
  reset(target: PracticeTarget, language: PracticeLanguage): void {
    const e = this.entry(target, language);
    e.sub?.unsubscribe();
    this.update(e, { ...initial(language), count: e.state().count, level: e.state().level });
  }

  private generate(e: Entry): void {
    e.sub?.unsubscribe();
    const s = e.state();
    const t = e.target;
    const topicIds = t.scope === 'topic' ? [t.id] : [];
    const nodeIds = t.scope === 'node' ? [t.id] : [];
    const requestKey = s.requestKey ?? newRequestKey();
    const difficulty = s.level ?? DEFAULT_LEVEL;
    // Bank only: the server serves approved questions (404 coming_soon when there are none).
    e.sub = this.api
      .availability({ examId: t.examId, topicIds, nodeIds, subjectId: t.subjectId, language: s.language, difficulty })
      .pipe(
        switchMap((avail) => {
          this.update(e, { ...e.state(), available: avail.available });
          return this.api.generate({
            examId: t.examId,
            examName: t.examName,
            mode: 'topics',
            topicIds,
            subjectId: t.scope === 'node' ? t.subjectId : undefined,
            selectedNodeIds: nodeIds,
            difficulty,
            count: s.count,
            level: 'exam',
            source: 'bank',
            requestKey,
            language: s.language,
          });
        }),
      )
      .subscribe({
        next: (session) => {
          if (!session.questions?.length) {
            this.update(e, { ...e.state(), phase: 'error', error: new Error('EMPTY_SET') });
            return;
          }
          this.update(e, { ...e.state(), phase: 'answering', session, current: 0, answers: {}, answeringStartedAt: Date.now() });
        },
        error: (error: unknown) => {
          // A limit error means no set was made: a later Retry may use a new key.
          const keep = errorCode(error) === null;
          this.update(e, { ...e.state(), phase: 'error', error, requestKey: keep ? requestKey : null });
        },
      });
  }

  /** Debounced save of the answers so far (server copy for resume / Home). */
  private scheduleSync(target: PracticeTarget): void {
    const e = this.entries.get(targetKey(target));
    if (!e) return;
    this.cancelSync(e);
    e.syncTimer = setTimeout(() => {
      e.syncTimer = null;
      const s = e.state();
      if (s.phase !== 'answering' || !s.session || typeof this.api.saveProgress !== 'function') return;
      // Best effort: a failed save never disturbs the practice.
      this.api.saveProgress(s.session.sessionId, s.answers, s.current).subscribe({ error: () => undefined });
    }, PROGRESS_SYNC_MS);
  }

  private cancelSync(e: Entry): void {
    if (e.syncTimer) clearTimeout(e.syncTimer);
    e.syncTimer = null;
  }

  private get(target: PracticeTarget): PracticeState | undefined {
    return this.entries.get(targetKey(target))?.state();
  }

  private patch(target: PracticeTarget, p: Partial<PracticeState>): void {
    const e = this.entries.get(targetKey(target));
    if (e) this.update(e, { ...e.state(), ...p });
  }

  private update(e: Entry, next: PracticeState): void {
    e.state.set(next);
    save(e.key, next);
  }

  private entry(target: PracticeTarget, language: PracticeLanguage): Entry {
    const key = targetKey(target);
    let e = this.entries.get(key);
    if (!e) {
      e = new Entry(key, target, load(key), language);
      this.entries.set(key, e);
      // Reloaded while generating: resume with the same requestKey. Deferred,
      // because this can be reached while a template/computed reads the state.
      const created = e;
      const phase = created.state().phase;
      if (phase === 'generating' || phase === 'submitting') {
        queueMicrotask(() => {
          const s = created.state();
          if (s.phase === 'submitting') this.update(created, { ...s, phase: 'answering' });
          else if (s.phase === 'generating') this.generate(created);
        });
      }
    }
    return e;
  }
}

function save(key: string, s: PracticeState): void {
  try {
    // Errors are not serialisable; a reload shows setup/retry instead.
    const { error: _error, ...rest } = s;
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify({ ...rest, phase: s.phase === 'error' ? 'setup' : s.phase }));
  } catch {
    /* storage full or blocked: memory only */
  }
}

function load(key: string): PracticeState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    return raw ? ({ ...JSON.parse(raw), error: null } as PracticeState) : null;
  } catch {
    return null;
  }
}

/** Computed helpers shared by the practice screens. */
export function answeredCount(s: PracticeState): number {
  return Object.keys(s.answers).length;
}

export const elapsedSeconds = (from: number | null, now: number): number =>
  from ? Math.max(0, Math.floor((now - from) / 1000)) : 0;

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
