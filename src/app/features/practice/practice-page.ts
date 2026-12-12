import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService, apiErrorCode, isRetryableError } from '../../core/i18n/language.service';
import { isPlanLimit } from '../plans/plans-logic';
import { loader } from '../../shared/load';
import { ConfirmService } from '../../shared/ui/confirm.service';
import { TopicContext, loadTopicContext, resolveTopicContext } from '../../shared/topic-context';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { ProUpsell, isProRequired } from '../../shared/pro/pro-upsell';
import { PracticeResultView } from './practice-result';
import { PracticeRunner } from './practice-runner';
import { examBase, injectPlace } from '../catalog/exam-links';
import { NextStep } from '../catalog/next-step';
import {
  DEFAULT_LEVEL,
  MAX_SET_SIZE,
  PRACTICE_LEVELS,
  PracticeStore,
  PracticeTarget,
  SET_SIZES,
  offerCount,
} from './practice-store';

/**
 * /exams/:category/:examId/practice/:topicId[?scope=node&subject=…] — in the
 * exam page's right panel (embedded) — practice set for one chapter/topic: setup → preparing → questions → result & review.
 */
@Component({
  selector: 'app-practice-page',
  imports: [NextStep, LangChoice, RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, ProUpsell, PracticeRunner, PracticeResultView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-page.html',
  styleUrl: './practice-page.scss',
})
export class PracticePage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly store = inject(PracticeStore);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly place = injectPlace();
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** 403 PRO_REQUIRED: the upgrade card instead of an error. */
  protected readonly proRequired = isProRequired;
  /** The offered sizes, plus a custom one picked on the exam page (Pro). */
  protected readonly sizes = computed(() => [...new Set<number>([...SET_SIZES, this.state().count])].sort((a, b) => a - b));

  /** Route params / query params. */
  readonly examId = input.required<string>();
  readonly topicId = input.required<string>();
  readonly scope = input<string>();
  /** In the exam page's right panel (route data), with that page's category. */
  readonly embedded = input(false);
  readonly category = input<string>();
  readonly subject = input<string>();
  /** ?resume=<sessionId>: open that unfinished set with its saved answers (Home → Recent activity). */
  readonly resume = input<string>();
  /** ?count= from the exam page: preselected set size while in setup. */
  readonly count = input<string>();
  /** ?level= from the exam page (flat topics); none = the default level. */
  readonly level = input<string>();

  protected readonly key = computed(() => ({
    examId: this.examId(),
    id: this.topicId(),
    scope: (this.scope() === 'node' ? 'node' : 'topic') as 'node' | 'topic',
    subjectId: this.subject() || undefined,
  }));

  /** Exam, subject and topic names for the header and breadcrumbs. */
  protected readonly context = loader(this.key, (k) => loadTopicContext(this.catalog, this.practiceApi, this.t, k));

  /** Names resolved for the current language (tree titles have Hindi). */
  protected readonly ctx = computed<TopicContext | null>(() => {
    const s = this.context.state();
    return s.status === 'ok' && s.data ? resolveTopicContext(s.data, this.i18n.lang(), (n) => this.i18n.title(n)) : null;
  });

  /** Language the questions are written in (chosen here; default the UI language). */
  protected readonly lang = signal<'en' | 'hi'>(this.i18n.practiceLanguage() === 'hi' ? 'hi' : 'en');

  protected readonly target = computed<PracticeTarget>(() => ({
    ...this.key(),
    examName: this.ctx()?.examName,
  }));

  /** "Back to topic": the panel's details of this topic. */
  protected readonly back = computed(() => {
    const cat = this.category();
    return this.embedded() && cat ? { commands: examBase(cat, this.examId()), queryParams: this.place() } : null;
  });

  private readonly countFromUrl = effect(() => {
    const n = Number(this.count());
    const target = this.target();
    if (!Number.isInteger(n) || n < 1 || n > MAX_SET_SIZE) return;
    untracked(() => {
      if (this.store.state(target, this.lang())().phase === 'setup') this.store.setCount(target, n);
    });
  });

  private readonly levelFromUrl = effect(() => {
    const level = PRACTICE_LEVELS.find((l) => l === this.level()) ?? DEFAULT_LEVEL;
    const target = this.target();
    untracked(() => {
      if (this.store.state(target, this.lang())().phase === 'setup') this.store.setLevel(target, level);
    });
  });

  private readonly resumeOnOpen = effect(() => {
    const id = this.resume();
    const key = this.key();
    if (id) untracked(() => this.store.resume(key, this.lang(), id));
  });

  /** Leaving a finished (or failed) set closes it: coming back starts a new attempt. */
  private readonly closeOnLeave = effect((onCleanup) => {
    const key = this.key();
    onCleanup(() =>
      untracked(() => {
        const s = this.store.state(key, this.lang())();
        if (s.phase === 'result' || s.phase === 'error') this.store.reset(key, s.language);
      }),
    );
  });

  /** Store state for this target (generation keeps running if the user leaves). */
  protected readonly state = computed(() => this.store.state(this.target(), this.lang())());

  /** A set started in the exam page's panel keeps the language chosen there. */
  private readonly startedLang = effect(() => {
    const s = this.state();
    if (s.phase !== 'setup') untracked(() => this.lang.set(s.language === 'hi' ? 'hi' : 'en'));
  });

  /** The bank has no approved questions for this topic yet (404 coming_soon). */
  protected readonly comingSoon = computed(() => {
    const e = this.state().error;
    return e instanceof HttpErrorResponse && e.status === 404;
  });
  protected readonly offer = computed(() => offerCount(this.state()));
  protected readonly errorText = computed(() => {
    const e = this.state().error;
    if (e instanceof Error && e.message === 'EMPTY_SET') return this.t('practice.emptySet');
    return this.i18n.apiError(e);
  });
  protected readonly isLimit = computed(() => !isRetryableError(this.state().error));
  /** A daily limit of the Free plan: offer Pro. */
  protected readonly planLimit = computed(() => isPlanLimit(apiErrorCode(this.state().error)));
  /** Today's AI quota is used up: point to this topic's notes (saved ones open directly). */
  protected readonly dailyLimit = computed(() => apiErrorCode(this.state().error) === 'AI_DAILY_LIMIT');
  protected readonly notesLink = computed(() => {
    const k = this.key();
    const queryParams: Record<string, string> = {};
    if (k.scope === 'node') queryParams['scope'] = 'node';
    if (k.subjectId) queryParams['subject'] = k.subjectId;
    return { commands: ['/notes', k.examId, k.id], queryParams };
  });

  protected readonly languageName = computed(() =>
    this.t(this.lang() === 'hi' ? 'practice.langHi' : 'practice.langEn'),
  );

  protected readonly syllabusLink = computed(() => {
    const c = this.ctx();
    if (!c) return null;
    const queryParams: Record<string, string> = { tab: 'practice', ...(c.subjectId ? { subject: c.subjectId } : {}) };
    return { commands: ['/exams', c.categoryId, c.examId], queryParams };
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const c = this.ctx();
    const items: Crumb[] = [{ label: this.t('nav.home'), link: '/' }];
    if (!c) return items;
    items.push({ label: c.categoryLabel, link: ['/exams', c.categoryId] });
    items.push({ label: c.examName, link: ['/exams', c.categoryId, c.examId], lang: 'en' });
    if (c.subjectName) {
      items.push({ label: c.subjectName, link: ['/exams', c.categoryId, c.examId], queryParams: { subject: c.subjectId ?? '' }, lang: 'en' });
    }
    items.push({ label: c.title, lang: c.titleLang });
    return items;
  });

  /** Route guard: leaving a set that is being answered drops it. */
  async canLeave(): Promise<boolean> {
    if (this.state().phase !== 'answering') return true;
    const yes = await this.confirm.ask({
      title: this.t('practice.leaveTitle'),
      body: this.t('practice.leaveText'),
      yes: this.t('leave.yes'),
      no: this.t('leave.no'),
    });
    if (yes && this.state().phase === 'answering') this.store.reset(this.target(), this.lang());
    return yes;
  }

  protected setCount(n: number): void {
    this.store.setCount(this.target(), n);
  }

  protected start(count?: number): void {
    // A new attempt: the resumed set of the link must not come back on refresh.
    if (this.resume()) void this.router.navigate([], { queryParams: { resume: null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.store.start(this.target(), this.lang(), count);
  }

  protected retry(): void {
    this.store.retry(this.target(), this.lang());
  }

  protected again(): void {
    this.store.reset(this.target(), this.lang());
  }
}
