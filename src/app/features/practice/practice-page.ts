import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { combineLatest, interval, map, of, switchMap } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { findPath } from '../../shared/syllabus-tree';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { PracticeResultView } from './practice-result';
import { PracticeRunner } from './practice-runner';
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

interface PracticeContext {
  categoryId: string;
  categoryLabel: string;
  examId: string;
  examName: string;
  subjectId: string | null;
  subjectName: string | null;
  title: string;
  titleLang: 'en' | 'hi';
}

/**
 * /practice/:examId/:topicId[?scope=node&subject=…] — practice set for one
 * chapter/topic: setup → preparing → questions → result & review.
 */
@Component({
  selector: 'app-practice-page',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, PracticeRunner, PracticeResultView],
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

  private readonly key = computed(() => ({
    examId: this.examId(),
    id: this.topicId(),
    scope: (this.scope() === 'node' ? 'node' : 'topic') as 'node' | 'topic',
    subjectId: this.subject() || undefined,
  }));

  /** Exam, subject and topic names for the header and breadcrumbs. */
  protected readonly context = loader(this.key, (k) =>
    combineLatest([this.catalog.categories(), this.catalog.syllabus(k.examId)]).pipe(
      switchMap(([cats, syllabus]) => {
        const cat = cats.find((c) => c.exams.some((e) => e.id === k.examId));
        const exam = cat?.exams.find((e) => e.id === k.examId);
        if (!cat || !exam) return of(null);
        const base = { categoryId: cat.id, categoryLabel: categoryName(cat, this.t), examId: exam.id, examName: exam.name };
        if (k.scope === 'node') {
          const subject = syllabus.subjects.find((s) => s.id === k.subjectId);
          if (!subject) return of(null);
          return this.practiceApi.tree(exam.id, subject.id).pipe(
            map((tree) => {
              const path = tree ? findPath(tree.nodes, k.id) : null;
              const leaf = path?.at(-1);
              return leaf ? { ...base, subjectId: subject.id, subjectName: subject.name, leaf } : null;
            }),
          );
        }
        const subject = syllabus.subjects.find((s) => s.topics.some((t) => t.id === k.id));
        const topic = subject?.topics.find((t) => t.id === k.id);
        return of(topic && subject ? { ...base, subjectId: subject.id, subjectName: subject.name, topicName: topic.name } : null);
      }),
    ),
  );

  /** Names resolved for the current language (tree titles have Hindi). */
  protected readonly ctx = computed<PracticeContext | null>(() => {
    const s = this.context.state();
    if (s.status !== 'ok' || !s.data) return null;
    const d = s.data;
    if ('leaf' in d) {
      const hi = this.i18n.lang() === 'hi' && !!d.leaf.titleHi;
      return { ...d, title: this.i18n.title(d.leaf), titleLang: hi ? 'hi' : 'en' };
    }
    return { ...d, title: d.topicName, titleLang: 'en' };
  });

  protected readonly target = computed<PracticeTarget>(() => ({
    ...this.key(),
    examName: this.ctx()?.examName,
  }));

  /** Store state for this target (generation keeps running if the user leaves). */
  protected readonly state = computed(() => this.store.state(this.target(), this.i18n.practiceLanguage())());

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
  protected readonly isLimit = computed(() => apiErrorCode(this.state().error) !== null);

  protected readonly languageName = computed(() =>
    this.t(this.i18n.practiceLanguage() === 'hi' ? 'practice.langHi' : 'practice.langEn'),
  );

  protected readonly syllabusLink = computed(() => {
    const c = this.ctx();
    if (!c) return null;
    const queryParams: Record<string, string> = c.subjectId ? { subject: c.subjectId } : {};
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
    this.store.start(this.target(), this.i18n.practiceLanguage(), count);
  }

  protected retry(): void {
    this.store.retry(this.target(), this.i18n.practiceLanguage());
  }

  protected again(): void {
    this.store.reset(this.target(), this.i18n.practiceLanguage());
  }
}
