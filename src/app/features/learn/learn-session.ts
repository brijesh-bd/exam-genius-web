import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LearnFeedback, LearnSession, REPORT_REASONS, ReportReason } from '../../core/api/learn.models';
import { LearnApi } from '../../core/api/learn.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { OptionButton, OptionState } from '../../shared/ui/option-button';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { LETTERS } from '../practice/practice-runner';
import { QuestionVisualView } from '../practice/question-visual';
import { resumeIndex, tally, wrongReasons } from './learn-logic';
import { LearnStats } from './learn-stats';

/**
 * /practice/learn/:sessionId — one learning session: answer → instant
 * feedback → next. No timer, no palette, no negative marking. The answer key
 * arrives only after answering; answers are saved on the server as they go.
 */
@Component({
  selector: 'app-learn-session',
  imports: [RouterLink, Button, Icon, OptionButton, Skeleton, StateMessage, QuestionVisualView, LearnStats],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './learn-session.html',
  styleUrl: './learn-session.scss',
})
export class LearnSessionPage {
  private readonly api = inject(LearnApi);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;
  protected readonly reasons = REPORT_REASONS;

  readonly sessionId = input.required<string>();

  protected readonly load = loader(this.sessionId, (id) => this.api.session(id));

  protected readonly session = signal<LearnSession | null>(null);
  protected readonly feedback = signal<Record<string, LearnFeedback>>({});
  protected readonly bookmarks = signal<ReadonlySet<string>>(new Set());
  protected readonly index = signal(0);
  protected readonly pending = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);
  protected readonly reporting = signal(false);
  protected readonly finished = signal(false);
  /** Set by the setup page when fewer new questions were available. */
  protected readonly shortBy = signal(0);

  protected readonly questions = computed(() => this.session()?.questions ?? []);
  protected readonly question = computed(() => this.questions()[this.index()] ?? null);
  protected readonly fb = computed(() => {
    const q = this.question();
    return q ? (this.feedback()[q.id] ?? null) : null;
  });
  protected readonly isLast = computed(() => this.index() === this.questions().length - 1);
  protected readonly marked = computed(() => {
    const q = this.question();
    return !!q && this.bookmarks().has(q.id);
  });
  protected readonly tally = computed(() => tally(this.questions().length, this.feedback()));
  protected readonly progress = computed(() => {
    const n = this.questions().length;
    return n ? Math.round((Object.keys(this.feedback()).length / n) * 100) : 0;
  });
  protected readonly why = computed(() => {
    const f = this.fb();
    const q = this.question();
    return f && q ? wrongReasons(f, q.options.length) : [];
  });

  constructor() {
    const nav = this.router.getCurrentNavigation()?.extras.state as { shortBy?: number } | undefined;
    this.shortBy.set(nav?.shortBy ?? 0);
    effect(() => {
      const s = this.load.state();
      if (s.status !== 'ok') return;
      this.session.set(s.data);
      this.feedback.set({ ...(s.data.learn?.feedback ?? {}) });
      this.bookmarks.set(new Set(s.data.learn?.bookmarks ?? []));
      this.index.set(resumeIndex(s.data));
      this.pending.set(null);
      this.finished.set(false);
    });
  }

  protected optionState(i: number): OptionState {
    const f = this.fb();
    if (!f) return this.pending() === i ? 'selected' : 'default';
    if (i === f.correctIndex) return 'correct';
    if (i === f.selectedIndex) return 'wrong';
    return 'default';
  }

  protected optionLabel(i: number): string {
    const f = this.fb();
    if (!f) return '';
    if (i === f.correctIndex) return this.t('result.correctAnswer');
    if (i === f.selectedIndex) return this.t('result.yourAnswer');
    return '';
  }

  protected pick(i: number): void {
    if (this.fb() || this.busy()) return;
    this.pending.set(i);
  }

  protected check(): void {
    const q = this.question();
    const p = this.pending();
    if (!q || p === null || this.fb() || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.answer(this.sessionId(), q.id, p).subscribe({
      next: (f) => {
        this.busy.set(false);
        this.pending.set(null);
        this.feedback.update((m) => ({ ...m, [f.questionId]: f }));
        queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.feedback')?.focus());
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(this.i18n.apiError(e));
      },
    });
  }

  protected go(i: number): void {
    if (i < 0 || i >= this.questions().length) return;
    this.index.set(i);
    this.pending.set(null);
    this.error.set(null);
    this.reporting.set(false);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.q-text')?.focus());
  }

  /** Optimistic; reverted if the server refuses. */
  protected toggleBookmark(): void {
    const q = this.question();
    if (!q) return;
    const before = this.bookmarks();
    const on = !before.has(q.id);
    const next = new Set(before);
    if (on) next.add(q.id);
    else next.delete(q.id);
    this.bookmarks.set(next);
    this.api.bookmark(this.sessionId(), q.id, on).subscribe({
      error: (e: unknown) => {
        this.bookmarks.set(before);
        this.flash(this.i18n.apiError(e));
      },
    });
  }

  protected report(reason: ReportReason): void {
    const q = this.question();
    if (!q) return;
    this.reporting.set(false);
    this.api.report(this.sessionId(), q.id, reason).subscribe({
      next: () => this.flash(this.t('report.sent')),
      error: (e: unknown) => this.flash(this.i18n.apiError(e)),
    });
  }

  protected reasonKey(r: ReportReason): I18nKey {
    return `report.${r}` as I18nKey;
  }

  /** Finishing is best-effort: the summary comes from answers already saved. */
  protected finish(): void {
    this.api.finish(this.sessionId()).subscribe({ error: () => undefined });
    this.finished.set(true);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.summary h1')?.focus());
  }

  /** Arrow keys move the pick within the radio group (before checking). */
  protected onOptionsKey(e: KeyboardEvent): void {
    const q = this.question();
    if (!q || this.fb()) return;
    const n = q.options.length;
    const cur = this.pending() ?? -1;
    let next: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (cur + 1) % n;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (cur - 1 + n) % n;
    if (next === null) return;
    e.preventDefault();
    this.pick(next);
    queueMicrotask(() => this.host.nativeElement.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus());
  }

  private flash(text: string): void {
    this.toast.set(text);
    setTimeout(() => {
      if (this.toast() === text) this.toast.set(null);
    }, 4000);
  }
}
