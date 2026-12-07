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
import { MockApi } from '../../core/api/mock.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { OptionButton } from '../../shared/ui/option-button';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { LETTERS } from '../practice/practice-runner';
import { QuestionVisualView } from '../practice/question-visual';
import {
  CbtState,
  cbtStatus,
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
import { PaletteGroup, QuestionPalette } from './question-palette';
import { ReportQuestion } from './report-question';

/** Server autosave after the last change, and the retry delay when offline. */
export const SAVE_DEBOUNCE_MS = 1500;
export const SAVE_RETRY_MS = 5000;

type Phase = 'answering' | 'submitting' | 'closed';

/**
 * /mock-tests/exam/:sessionId — timed CBT screen: server-based timer (and
 * official section timers), palette, mark for review, autosave (local copy on
 * every change + server), confirm before submit, auto-submit at time over.
 */
@Component({
  selector: 'app-mock-exam',
  imports: [RouterLink, Button, Icon, OptionButton, QuestionVisualView, Skeleton, StateMessage, QuestionPalette, ReportQuestion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
  templateUrl: './mock-exam.html',
  styleUrl: './mock-exam.scss',
})
export class MockExamPage {
  private readonly api = inject(MockApi);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  readonly sessionId = input.required<string>();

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
  private deadline: number | null = null;
  private limitSeconds = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saveSub: Subscription | null = null;
  private submitSub: Subscription | null = null;
  private dirty = false;

  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });

  protected readonly questions = computed(() => this.session()?.questions ?? []);
  protected readonly lang = computed(() => this.session()?.mock?.language ?? this.i18n.practiceLanguage());
  protected readonly title = computed(() => {
    const s = this.session();
    return s?.mock?.paperTitle ?? (s?.mock?.stage ? `${s.examName} · ${s.mock.stage}` : (s?.examName ?? ''));
  });

  protected readonly remaining = computed(() =>
    this.deadline === null || !this.session() ? null : Math.max(0, Math.ceil((this.deadline - this.now()) / 1000)),
  );
  protected readonly clock = computed(() => {
    const r = this.remaining();
    return r === null ? '' : formatClock(r);
  });
  protected readonly tone = computed(() => timerTone(this.remaining() ?? Infinity));

  // Sections.
  private readonly sections = computed(() => this.session()?.mock?.sections ?? []);
  protected readonly ranges = computed(() => sectionRanges(this.sections(), this.questions().length));
  protected readonly sectional = computed(() => {
    const s = this.session();
    return !!s && isSectional(s);
  });
  private readonly used = computed(() => this.limitSeconds - (this.remaining() ?? 0));
  protected readonly sectionIndex = computed(() => (this.sectional() ? sectionAt(this.sections(), this.used()) : null));
  protected readonly sectionLeft = computed(() => {
    const i = this.sectionIndex();
    return i === null ? null : formatClock(sectionRemaining(this.sections(), i, this.used()));
  });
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
  protected readonly currentSection = computed(() => {
    const i = this.index();
    const r = this.ranges().findIndex(([a, b]) => i >= a && i < b);
    return r >= 0 && this.sections().length > 1 ? (this.sections()[r]?.name ?? null) : null;
  });
  protected readonly busy = computed(() => this.phase() !== 'answering');

  protected readonly counts = computed(() => statusCounts(this.cbt(), this.questions().map((q) => q.id)));
  protected readonly unanswered = computed(() => this.questions().length - Object.keys(this.cbt().answers).length);

  protected readonly groups = computed<PaletteGroup[]>(() => {
    const qs = this.questions();
    const st = this.cbt();
    const [a, b] = this.openRange();
    const named = this.sections().length > 1;
    return this.ranges().map(([from, to], si) => ({
      name: named ? (this.sections()[si]?.name ?? null) : null,
      items: qs.slice(from, to).map((q, k) => {
        const index = from + k;
        return { id: q.id, index, status: cbtStatus(st, q.id), locked: index < a || index >= b };
      }),
    }));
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
      untracked(() => this.init(s.data));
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

  private init(s: MockSession): void {
    this.session.set(s);
    this.limitSeconds = s.timeLimitSeconds ?? 0;
    const left = s.clock?.governed ? (s.clock.remainingSeconds ?? 0) : (s.progress?.remainingSeconds ?? s.timeLimitSeconds);
    this.deadline = left == null || !s.timeLimitSeconds ? null : Date.now() + left * 1000;
    this.cbt.set(restoreState(s, loadLocal(s.sessionId)));
    saveLocal(s.sessionId, this.cbt());
  }

  // ── Answering ─────────────────────────────────────────────────────────────

  protected choose(option: number): void {
    const q = this.question();
    if (!q || this.busy()) return;
    this.change({ ...this.cbt(), answers: { ...this.cbt().answers, [q.id]: option } });
  }

  protected clear(): void {
    const q = this.question();
    if (!q || this.busy()) return;
    const answers = { ...this.cbt().answers };
    delete answers[q.id];
    this.change({ ...this.cbt(), answers });
  }

  protected toggleMark(): void {
    const q = this.question();
    if (!q || this.busy()) return;
    const marked = this.cbt().marked;
    this.change({ ...this.cbt(), marked: marked.includes(q.id) ? marked.filter((id) => id !== q.id) : [...marked, q.id] });
  }

  /** "Mark for review & Next". */
  protected markAndNext(): void {
    if (!this.isMarked()) this.toggleMark();
    this.next();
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
    this.confirming.set(true);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.confirm')?.focus());
  }

  protected submit(auto = false): void {
    const s = this.session();
    if (!s || this.phase() === 'submitting' || this.phase() === 'closed') return;
    this.confirming.set(false);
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
        void this.router.navigate(['/mock-tests/result', r.resultId], { replaceUrl: true });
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
  canLeave(): boolean {
    if (!this.session() || this.phase() !== 'answering') return true;
    return globalThis.confirm?.(this.t('mock.leaveConfirm')) ?? true;
  }

  protected onBeforeUnload(e: BeforeUnloadEvent): void {
    if (this.session() && this.phase() === 'answering') {
      if (this.dirty) this.flush();
      e.preventDefault();
    }
  }
}
