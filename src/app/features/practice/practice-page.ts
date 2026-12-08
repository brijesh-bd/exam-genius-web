import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { LangChoice } from '../../shared/ui/lang-choice';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { interval, map } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService, apiErrorCode, isRetryableError } from '../../core/i18n/language.service';
import { isPlanLimit } from '../plans/plans-logic';
import { loader } from '../../shared/load';
import { TopicContext, loadTopicContext, resolveTopicContext } from '../../shared/topic-context';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { PracticeResultView } from './practice-result';
import { PracticeRunner } from './practice-runner';
import { NextStep } from '../catalog/next-step';
import {
  PracticeStore,
  PracticeTarget,
  SET_SIZES,
  elapsedSeconds,
  formatDuration,
  offerCount,
} from './practice-store';

/** After this long, the waiting screen explains that AI is writing questions. */
export const SLOW_AFTER_SECONDS = 8;

/**
 * /practice/:examId/:topicId[?scope=node&subject=…] — practice set for one
 * chapter/topic: setup → preparing → questions → result & review.
 */
@Component({
  selector: 'app-practice-page',
  imports: [NextStep, LangChoice, RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, PracticeRunner, PracticeResultView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-page.html',
  styleUrl: './practice-page.scss',
})
export class PracticePage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly store = inject(PracticeStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly sizes = SET_SIZES;

  /** Route params / query params. */
  readonly examId = input.required<string>();
  readonly topicId = input.required<string>();
  readonly scope = input<string>();
  readonly subject = input<string>();
  /** ?resume=<sessionId>: open that unfinished set with its saved answers (Home → Recent activity). */
  readonly resume = input<string>();
  /** ?count= from the exam page (5 / 10 / 20): preselected set size while in setup. */
  readonly count = input<string>();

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

  private readonly countFromUrl = effect(() => {
    const n = Number(this.count());
    const target = this.target();
    if (!(SET_SIZES as readonly number[]).includes(n)) return;
    untracked(() => {
      if (this.store.state(target, this.lang())().phase === 'setup') this.store.setCount(target, n);
    });
  });

  private readonly resumeOnOpen = effect(() => {
    const id = this.resume();
    const key = this.key();
    if (id) untracked(() => this.store.resume(key, this.lang(), id));
  });

  /** Store state for this target (generation keeps running if the user leaves). */
  protected readonly state = computed(() => this.store.state(this.target(), this.lang())());

  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });
  protected readonly waited = computed(() => elapsedSeconds(this.state().generationStartedAt, this.now()));
  protected readonly waitedText = computed(() => formatDuration(this.waited()));
  protected readonly slow = computed(() => this.waited() >= SLOW_AFTER_SECONDS);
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

  protected setCount(n: number): void {
    this.store.setCount(this.target(), n);
  }

  protected start(count?: number): void {
    this.store.start(this.target(), this.lang(), count);
  }

  protected retry(): void {
    this.store.retry(this.target(), this.lang());
  }

  protected again(): void {
    this.store.reset(this.target(), this.lang());
  }
}
