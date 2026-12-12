import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subscription, interval, map } from 'rxjs';
import { MockSession } from '../../core/api/mock.models';
import { CatalogService } from '../../core/api/catalog.service';
import { MockApi } from '../../core/api/mock.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { ConfirmService } from '../../shared/ui/confirm.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { OptionButton } from '../../shared/ui/option-button';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { examBase, injectPlace } from '../catalog/exam-links';
import { LETTERS } from '../practice/practice-runner';
import { QuestionVisualView } from '../practice/question-visual';
import {
  CbtState,
  cbtStatus,
  sectionSummary,
  clearLocal,
  formatClock,
  isSectional,
  loadLocal,
  rememberResultLanguage,
  restoreState,
  saveLocal,
  sectionAt,
  sectionRanges,
  sectionRemaining,
  statusCounts,
  timerTone,
  toProgress,
} from './mock-logic';
import { PaletteItem, QuestionPalette } from './question-palette';
import { ReportQuestion } from './report-question';
import { SubmitSummary } from './submit-summary';

/** Server autosave after the last change, and the retry delay when offline. */
export const SAVE_DEBOUNCE_MS = 1500;
export const SAVE_RETRY_MS = 5000;

type Phase = 'answering' | 'submitting' | 'closed';

const VIEW_LANG = (sessionId: string) => `eg.mockView.${sessionId}`;

/**
 * /mock-tests/exam/:sessionId — a full-length test on the whole screen, like
 * the real CBT. /exams/:category/:examId/test/exam/:sessionId (embedded) — a
 * chapter test in the exam page's right panel. Timed screen: server-based timer (and
 * official section timers), palette, mark for review, autosave (local copy on
 * every change + server), confirm before submit, auto-submit at time over.
 */
@Component({
  selector: 'app-mock-exam',
  imports: [RouterLink, Button, Icon, OptionButton, QuestionVisualView, Skeleton, StateMessage, QuestionPalette, ReportQuestion, SubmitSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.embedded]': 'embedded()', '(window:beforeunload)': 'onBeforeUnload($event)' },
  templateUrl: './mock-exam.html',
  styleUrl: './mock-exam.scss',
})
export class MockExamPage {
  private readonly api = inject(MockApi);
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);
  private readonly confirm = inject(ConfirmService);
  private readonly place = injectPlace();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  readonly sessionId = input.required<string>();
  /** In the exam page's right panel (route data), with that page's params. */
  readonly embedded = input(false);
  readonly category = input<string>();
  readonly examId = input<string>();

  protected readonly load = loader(this.sessionId, (id) => this.api.session(id));

  /** Loaded test (set once, from the loader). */
  protected readonly session = signal<MockSession | null>(null);
  protected readonly cbt = signal<CbtState>({ answers: {}, marked: [], visited: [], current: 0 });
  protected readonly phase = signal<Phase>('answering');
  protected readonly submitError = signal<unknown>(null);
  protected readonly confirming = signal(false);
  protected readonly paletteOpen = signal(false);
  /** Last server save failed: answers are kept on this device and retried. */
  protected readonly offline = signal(false);
  protected readonly timeUp = signal(false);

  /** Client time the test ends (from the server's remaining seconds); null = untimed. */
  private readonly deadline = signal<number | null>(null);
  private limitSeconds = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saveSub: Subscription | null = null;
  private submitSub: Subscription | null = null;
  private dirty = false;

  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });

  protected readonly questions = computed(() => this.session()?.questions ?? []);
  /** Language the questions are shown in (switched in the header; same questions and answers). */
  private readonly viewLang = signal<'en' | 'hi' | null>(null);
  protected readonly lang = computed(() => this.viewLang() ?? this.session()?.mock?.language ?? this.i18n.practiceLanguage());
  protected readonly switching = signal(false);
  protected readonly langError = signal(false);
  protected readonly title = computed(() => {
    const s = this.session();
    if (s?.mock?.kind === 'chapter' && s.topics?.length === 1) return s.topics[0];
    return s?.mock?.paperTitle ?? (s?.mock?.stage ? `${s.examName} · ${s.mock.stage}` : (s?.examName ?? ''));
  });

  protected readonly remaining = computed(() => {
    const end = this.deadline();
    return end === null ? null : Math.max(0, Math.ceil((end - this.now()) / 1000));
  });
  protected readonly clock = computed(() => {
    const r = this.remaining();
    return r === null ? '' : formatClock(r);
  });
  protected readonly totalTone = computed(() => timerTone(this.remaining() ?? Infinity));

  // Sections.
  private readonly sections = computed(() => this.session()?.mock?.sections ?? []);
  protected readonly ranges = computed(() => sectionRanges(this.sections(), this.questions().length));
  protected readonly sectional = computed(() => {
    const s = this.session();
    return !!s && isSectional(s);
  });
  private readonly used = computed(() => this.limitSeconds - (this.remaining() ?? 0));
  protected readonly sectionIndex = computed(() => (this.sectional() ? sectionAt(this.sections(), this.used()) : null));
  private readonly sectionSeconds = computed(() => {
    const i = this.sectionIndex();
    return i === null ? null : sectionRemaining(this.sections(), i, this.used());
  });
  /** Officially timed sections: the open section's own clock. */
  protected readonly sectionLeft = computed(() => {
    const s = this.sectionSeconds();
    return s === null ? null : formatClock(s);
  });
  /** Colour of the clock shown big (the section's, else the whole test's). */
  protected readonly tone = computed(() => timerTone(this.sectionSeconds() ?? this.remaining() ?? Infinity));
  /** Questions the student may open now. */
  protected readonly openRange = computed<[number, number]>(() => {
    const i = this.sectionIndex();
    return i === null ? [0, this.questions().length] : this.ranges()[i];
  });

  // Current question.
  protected readonly index = computed(() => this.cbt().current);
  protected readonly question = computed(() => this.questions()[this.index()] ?? null);
  protected readonly selected = computed(() => {
    const q = this.question();
    return q ? (this.cbt().answers[q.id] ?? null) : null;
  });
  protected readonly isMarked = computed(() => {
    const q = this.question();
    return !!q && this.cbt().marked.includes(q.id);
  });
  /** Section of the question on screen. */
  protected readonly section = computed(() => Math.max(0, this.ranges().findIndex(([a, b]) => this.index() >= a && this.index() < b)));
  private readonly range = computed(() => this.ranges()[this.section()]);
  /** Question number, from 1 in every section (as in the palette). */
  protected readonly number = computed(() => this.index() - this.range()[0] + 1);
  protected readonly busy = computed(() => this.phase() !== 'answering');

  /** Every section's counts (tabs, and the summary before submit). */
  protected readonly summary = computed(() => sectionSummary(this.cbt(), this.questions().map((q) => q.id), this.sections()));
  protected readonly tabs = computed(() => {
    const [a, b] = this.openRange();
    return this.summary().map((s, i) => {
      const from = this.ranges()[i][0];
      return { name: s.name, count: s.total, from, locked: from < a || from >= b };
    });
  });
  protected readonly sectionName = computed(() => this.summary()[this.section()]?.name ?? null);
  protected readonly counts = computed(() => {
    const [from, to] = this.range();
    return statusCounts(this.cbt(), this.questions().slice(from, to).map((q) => q.id));
  });
  protected readonly paletteItems = computed<PaletteItem[]>(() => {
    const [from, to] = this.range();
    const st = this.cbt();
    return this.questions().slice(from, to).map((q, k) => ({ id: q.id, index: from + k, n: k + 1, status: cbtStatus(st, q.id) }));
  });

  protected readonly closedReason = computed(() => {
    const s = this.load.state();
    return s.status === 'error' && apiErrorCode(s.error) === 'MOCK_CLOSED';
  });

  constructor() {
    // Start from the loaded session (once).
    effect(() => {
      const s = this.load.state();
      if (s.status !== 'ok' || untracked(this.session)) return;
      untracked(() => this.open(s.data));
    });

    // Time over → submit without asking (the official rule).
    effect(() => {
      if (this.remaining() === 0 && this.phase() === 'answering' && !this.timeUp()) {
        untracked(() => {
          this.timeUp.set(true);
          this.submit(true);
        });
      }
    });

    // A new section opened → go to its first question.
    effect(() => {
      const [a, b] = this.openRange();
      const cur = untracked(this.index);
      if (this.sectional() && (cur < a || cur >= b) && untracked(this.phase) === 'answering') {
        untracked(() => this.go(a, false));
      }
    });

    inject(DestroyRef).onDestroy(() => {
      // Leaving: push the latest answers now (the local copy is already saved).
      if (this.dirty && this.phase() === 'answering') this.flush();
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.submitSub?.unsubscribe();
    });
  }

  /** Full-length tests run on the whole screen, every other test in its exam page. */
  private open(s: MockSession): void {
    const full = s.mock?.kind === 'full';
    if (full && this.embedded()) {
      void this.router.navigate(['/mock-tests/exam', s.sessionId], { replaceUrl: true });
    } else if (!full && !this.embedded()) {
      this.catalog.categories().subscribe({
        next: (cats) => {
          const cat = cats.find((c) => c.exams.some((e) => e.id === s.examId));
          if (!cat) return this.init(s);
          void this.router.navigate([...examBase(cat.id, s.examId), 'test', 'exam', s.sessionId], { queryParams: { tab: 'mock' }, replaceUrl: true });
        },
        error: () => this.init(s),
      });
    } else this.init(s);
  }

  private init(s: MockSession): void {
    this.session.set(s);
    this.limitSeconds = s.timeLimitSeconds ?? 0;
    const left = s.clock?.governed ? (s.clock.remainingSeconds ?? 0) : (s.progress?.remainingSeconds ?? s.timeLimitSeconds);
    this.deadline.set(left == null || !s.timeLimitSeconds ? null : Date.now() + left * 1000);
    this.cbt.set(restoreState(s, loadLocal(s.sessionId)));
    saveLocal(s.sessionId, this.cbt());
    const view = readView(s.sessionId);
    if (view && view !== s.mock?.language) this.setLang(view);
  }

  /** Shows the same questions in the other language; answers, marks and time stay. */
  protected setLang(lang: 'en' | 'hi'): void {
    const s = this.session();
    if (!s || this.switching() || lang === this.lang()) return;
    this.switching.set(true);
    this.langError.set(false);
    this.api.inLanguage(s.sessionId, lang).subscribe({
      next: (tr) => {
        const byId = new Map(tr.questions.map((q) => [q.id, q]));
        this.session.update((cur) => cur && {
          ...cur,
          topics: tr.topics ?? cur.topics,
          mock: cur.mock && { ...cur.mock, sections: tr.mock?.sections ?? cur.mock.sections },
          questions: cur.questions.map((q) => byId.get(q.id) ?? q),
        });
        this.viewLang.set(lang);
        this.switching.set(false);
        try {
          sessionStorage.setItem(VIEW_LANG(s.sessionId), lang);
        } catch {
          /* storage blocked: only a reload forgets the choice */
        }
      },
      error: () => {
        this.switching.set(false);
        this.langError.set(true);
      },
    });
  }

  // ── Answering ─────────────────────────────────────────────────────────────

  protected choose(option: number): void {
    const q = this.question();
    if (!q || this.busy()) return;
    this.change({ ...this.cbt(), answers: { ...this.cbt().answers, [q.id]: option } });
  }

  /** "Clear Response": no answer and no review mark, so the question is "Not Answered" again. */
  protected clear(): void {
    const q = this.question();
    if (!q || this.busy()) return;
    const answers = { ...this.cbt().answers };
    delete answers[q.id];
    this.change({ ...this.cbt(), answers, marked: this.cbt().marked.filter((id) => id !== q.id) });
  }

  private setMark(on: boolean): void {
    const q = this.question();
    if (!q || on === this.isMarked()) return;
    const marked = this.cbt().marked;
    this.change({ ...this.cbt(), marked: on ? [...marked, q.id] : marked.filter((id) => id !== q.id) });
  }

  /** "Mark for Review & Next". */
  protected markAndNext(): void {
    if (this.busy()) return;
    this.setMark(true);
    this.next();
  }

  /** "Save & Next": a review mark is removed, as in the real CBT. After the last question: the summary. */
  protected saveAndNext(): void {
    if (this.busy()) return;
    this.setMark(false);
    if (this.index() === this.questions().length - 1) this.askSubmit();
    else this.next();
  }

  protected next(): void {
    const [, b] = this.openRange();
    if (this.index() < b - 1) this.go(this.index() + 1);
  }

  protected prev(): void {
    const [a] = this.openRange();
    if (this.index() > a) this.go(this.index() - 1);
  }

  protected go(i: number, focus = true): void {
    const [a, b] = this.openRange();
    const q = this.questions()[i];
    if (!q || i < a || i >= b) return;
    this.confirming.set(false);
    this.paletteOpen.set(false);
    const s = this.cbt();
    this.change({ ...s, current: i, visited: s.visited.includes(q.id) ? s.visited : [...s.visited, q.id] });
    if (focus) queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.q-text')?.focus());
  }

  /** Arrow keys move the selection within the radio group. */
  protected onOptionsKey(e: KeyboardEvent): void {
    const q = this.question();
    if (!q) return;
    const n = q.options.length;
    const cur = this.selected() ?? -1;
    let next: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (cur + 1) % n;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (cur - 1 + n) % n;
    if (next === null) return;
    e.preventDefault();
    this.choose(next);
    queueMicrotask(() => this.host.nativeElement.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus());
  }

  // ── Saving ────────────────────────────────────────────────────────────────

  private change(next: CbtState): void {
    const s = this.session();
    if (!s) return;
    this.cbt.set(next);
    saveLocal(s.sessionId, next);
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), SAVE_DEBOUNCE_MS);
  }

  private flush(): void {
    const s = this.session();
    if (!s || this.phase() !== 'answering') return;
    this.saveTimer = null;
    this.dirty = false;
    this.saveSub?.unsubscribe();
    this.saveSub = this.api.saveProgress(s.sessionId, toProgress(this.cbt(), this.remaining())).subscribe({
      next: () => this.offline.set(false),
      error: (e: unknown) => {
        const code = apiErrorCode(e);
        if (code === 'MOCK_EXPIRED') return this.submit(true);
        if (code === 'MOCK_CLOSED') {
          clearLocal(s.sessionId);
          return this.phase.set('closed');
        }
        // Offline or server trouble: keep the local copy and try again.
        this.offline.set(true);
        this.dirty = true;
        if (!this.saveTimer) this.saveTimer = setTimeout(() => this.flush(), SAVE_RETRY_MS);
      },
    });
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  protected askSubmit(): void {
    if (this.busy()) return;
    this.paletteOpen.set(false);
    this.confirming.set(true);
  }

  protected submit(auto = false): void {
    const s = this.session();
    if (!s || this.phase() === 'submitting' || this.phase() === 'closed') return;
    this.confirming.set(false);
    this.confirm.dismiss();
    this.phase.set('submitting');
    this.submitError.set(null);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.saveSub?.unsubscribe();
    const used = Math.min(24 * 3600, Math.max(0, this.limitSeconds - (this.remaining() ?? 0)));
    this.submitSub = this.api.submit(s.sessionId, this.cbt().answers, used, auto).subscribe({
      next: (r) => {
        clearLocal(s.sessionId);
        rememberResultLanguage(r.resultId, this.lang());
        this.phase.set('closed');
        const cat = this.category();
        const exam = this.examId();
        if (this.embedded() && cat && exam) {
          void this.router.navigate([...examBase(cat, exam), 'test', 'result', r.resultId], { queryParams: this.place(), replaceUrl: true });
        } else void this.router.navigate(['/mock-tests/result', r.resultId], { replaceUrl: true });
      },
      // Submit is safe to repeat: back to answering with a Retry.
      error: (e: unknown) => {
        this.phase.set('answering');
        this.submitError.set(e);
        if (auto) this.timeUp.set(true);
      },
    });
  }

  protected retrySubmit(): void {
    this.submit(this.timeUp());
  }

  protected submitErrorText(): string {
    const e = this.submitError();
    if (e instanceof HttpErrorResponse && e.status === 0) return this.t('mock.submitOffline');
    return this.i18n.apiError(e);
  }

  // ── Leaving ───────────────────────────────────────────────────────────────

  /** Used by the route's leave guard. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.session() || this.phase() !== 'answering') return true;
    return this.confirm.ask({
      title: this.t('mock.leaveTitle'),
      body: this.t('mock.leaveConfirm'),
      yes: this.t('leave.yes'),
      no: this.t('leave.no'),
    });
  }

  protected onBeforeUnload(e: BeforeUnloadEvent): void {
    if (this.session() && this.phase() === 'answering') {
      if (this.dirty) this.flush();
      e.preventDefault();
    }
  }
}

function readView(sessionId: string): 'en' | 'hi' | null {
  try {
    const v = sessionStorage.getItem(VIEW_LANG(sessionId));
    return v === 'en' || v === 'hi' ? v : null;
  } catch {
    return null;
  }
}
