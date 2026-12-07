import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ApiErrorBody } from '../../core/api/api.models';
import { CatalogService } from '../../core/api/catalog.service';
import {
  LEARN_COUNTS,
  LEARN_DIFFICULTIES,
  LEARN_MODES,
  LearnDifficulty,
  LearnMode,
  LearnStartRequest,
} from '../../core/api/learn.models';
import { LearnApi } from '../../core/api/learn.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { LearnPerformanceCard } from './learn-performance';
import { StartProblem, learnReady, needsSubject, startProblem } from './learn-logic';

/**
 * /practice/learn[?exam=…] — learning mode setup (not a mock test):
 * exam → stage → mode → subject / chapters → difficulty → count.
 */
@Component({
  selector: 'app-learn-setup',
  imports: [Breadcrumbs, Button, Icon, Skeleton, StateMessage, LearnPerformanceCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './learn-setup.html',
  styleUrl: './learn-setup.scss',
})
export class LearnSetupPage {
  private readonly api = inject(LearnApi);
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly modes = LEARN_MODES;
  protected readonly difficulties = LEARN_DIFFICULTIES;
  protected readonly counts = LEARN_COUNTS;

  /** Query param. */
  readonly exam = input<string>();

  private readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of(null))), { initialValue: undefined });
  protected readonly examGroups = computed(() =>
    (this.cats() ?? []).map((c) => ({ id: c.id, name: categoryName(c, this.t), exams: c.exams })),
  );

  /** Query param, else the exam chosen at sign-up, else the first exam. */
  protected readonly examId = computed(() => {
    const all = (this.cats() ?? []).flatMap((c) => c.exams);
    const want = this.exam() || this.auth.user()?.targetExamId;
    return all.find((e) => e.id === want)?.id ?? all[0]?.id ?? null;
  });

  protected readonly stage = signal<string | null>(null);
  protected readonly mode = signal<LearnMode>('chapter');
  protected readonly subjectId = signal<string | null>(null);
  protected readonly topicIds = signal<readonly string[]>([]);
  protected readonly difficulty = signal<LearnDifficulty>('mixed');
  protected readonly count = signal<number>(10);

  protected readonly starting = signal(false);
  protected readonly problem = signal<StartProblem>(null);
  protected readonly startError = signal<string | null>(null);
  private lastRequest: LearnStartRequest | null = null;

  private readonly optionsKey = computed(() => {
    const examId = this.examId();
    return examId ? { examId, lang: this.i18n.practiceLanguage(), stage: this.stage() } : null;
  });
  protected readonly options = loader(this.optionsKey, (k) => this.api.options(k.examId, k.lang, k.stage));

  protected readonly opts = computed(() => {
    const s = this.options.state();
    return s.status === 'ok' ? s.data : null;
  });
  protected readonly subject = computed(() => this.opts()?.subjects?.find((s) => s.id === this.subjectId()) ?? null);
  protected readonly showSubject = computed(() => needsSubject(this.mode()));
  protected readonly ready = computed(() => learnReady(this.mode(), this.subjectId(), this.topicIds()));

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.home'), link: '/' },
    { label: this.t('nav.practice'), link: '/practice' },
    { label: this.t('learn.cardTitle') },
  ]);

  constructor() {
    // A new exam or stage has its own subjects: clear the picks.
    effect(() => {
      this.optionsKey();
      this.subjectId.set(null);
      this.topicIds.set([]);
    });
  }

  protected modeKey(m: LearnMode): I18nKey {
    return `learn.mode.${m}` as I18nKey;
  }

  protected diffKey(d: LearnDifficulty): I18nKey {
    return `learn.diff.${d}` as I18nKey;
  }

  protected withCount(name: string | undefined, n: number | undefined, fallback: string): string {
    return this.t('learn.withCount', { name: name || fallback, n: this.i18n.number(n ?? 0) });
  }

  protected setExam(id: string): void {
    this.stage.set(null);
    void this.router.navigate([], { queryParams: { exam: id }, replaceUrl: true });
  }

  protected setMode(m: LearnMode): void {
    this.mode.set(m);
    this.clearMessages();
  }

  protected setSubject(id: string): void {
    this.subjectId.set(id || null);
    this.topicIds.set([]);
  }

  protected toggleTopic(id: string, on: boolean): void {
    this.topicIds.update((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
  }

  protected clearMessages(): void {
    this.problem.set(null);
    this.startError.set(null);
  }

  protected start(): void {
    const examId = this.examId();
    if (!examId || !this.ready() || this.starting()) return;
    const mode = this.mode();
    this.send({
      examId,
      mode,
      language: this.i18n.practiceLanguage(),
      stage: this.stage() ?? undefined,
      subjectId: mode === 'chapter' ? undefined : (this.subjectId() ?? undefined),
      topicIds: mode === 'chapter' ? [...this.topicIds()] : [],
      difficulty: this.difficulty(),
      count: this.count(),
      allowRepeat: false,
    });
  }

  /** "Revise earlier questions": the same request, repeats allowed. */
  protected revise(): void {
    if (this.lastRequest) this.send({ ...this.lastRequest, allowRepeat: true });
  }

  private send(req: LearnStartRequest): void {
    this.lastRequest = req;
    this.clearMessages();
    this.starting.set(true);
    this.api.start(req).subscribe({
      next: (s) => {
        this.starting.set(false);
        void this.router.navigate(['/practice/learn', s.sessionId], {
          state: { shortBy: s.shortBy ?? 0, count: s.questions.length },
        });
      },
      error: (e: unknown) => {
        this.starting.set(false);
        const details = e instanceof HttpErrorResponse ? (e.error as ApiErrorBody | null)?.details : undefined;
        const p = startProblem(apiErrorCode(e), details);
        if (p?.kind === 'exhausted') {
          this.problem.set(p);
          return;
        }
        this.startError.set(this.problemText(p) ?? this.i18n.apiError(e));
      },
    });
  }

  private problemText(p: StartProblem): string | null {
    if (!p) return null;
    if (p.kind === 'noWeak') return this.t('learn.noWeak', { n: this.i18n.number(p.minAttempts) });
    if (p.kind === 'empty') return this.t(this.mode() === 'bookmarked' ? 'learn.emptyBookmarked' : 'learn.emptyWrong');
    if (p.kind === 'bank') return this.t('learn.bankEmpty');
    return null;
  }
}
