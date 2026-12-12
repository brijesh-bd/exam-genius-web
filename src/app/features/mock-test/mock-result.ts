import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { SaveToLibrary } from '../library/save-to-library';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { QuestionReview } from '../../core/api/api.models';
import { MockAnalysis } from '../../core/api/mock.models';
import { MockApi } from '../../core/api/mock.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { AiText } from '../../shared/ai-text';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { formatDuration } from '../practice/practice-store';
import { ReviewItem } from '../practice/review-item';
import { ReviewFilter, filterReviews, reviewStatus } from '../practice/review-status';
import { examBase, injectPlace } from '../catalog/exam-links';
import { resultLanguage, sectionScores } from './mock-logic';

const INSIGHT_KEYS: Record<string, I18nKey> = {
  NO_ATTEMPTS: 'mock.inNoAttempts',
  LOW_ACCURACY: 'mock.inLowAccuracy',
  HIGH_ACCURACY: 'mock.inHighAccuracy',
  LOW_ATTEMPT_RATE: 'mock.inLowAttempt',
  NEGATIVE_MARKS: 'mock.inNegative',
  TIME_RAN_OUT: 'mock.inTimeRanOut',
  FINISHED_EARLY: 'mock.inFinishedEarly',
};

/** /mock-tests/result/:resultId — score, analysis, weak topics, answer review. */
@Component({
  selector: 'app-mock-result',
  imports: [RouterLink, AiText, Icon, Skeleton, StateMessage, ReviewItem, SaveToLibrary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-result.html',
  styleUrl: './mock-result.scss',
})
export class MockResultPage {
  private readonly api = inject(MockApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly resultId = input.required<string>();
  /** In the exam page's right panel (route data), with that page's params. */
  readonly embedded = input(false);
  readonly category = input<string>();
  readonly examId = input<string>();
  private readonly place = injectPlace();
  protected readonly back = computed(() => {
    const cat = this.category();
    const exam = this.examId();
    return this.embedded() && cat && exam ? { commands: examBase(cat, exam), queryParams: this.place() } : null;
  });

  protected readonly res = loader(this.resultId, (id) => this.api.result(id));
  /** Optional: the result still shows when the analysis fails. */
  protected readonly analysis = loader(this.resultId, (id) =>
    this.api.analysis(id).pipe(catchError(() => of<MockAnalysis | null>(null))),
  );

  protected readonly filter = signal<ReviewFilter>('all');
  protected readonly setLang = computed(() => resultLanguage(this.resultId()) ?? this.i18n.practiceLanguage());

  private readonly result = computed(() => {
    const s = this.res.state();
    return s.status === 'ok' ? s.data : null;
  });
  protected readonly an = computed(() => {
    const s = this.analysis.state();
    return s.status === 'ok' ? s.data : null;
  });

  /** Section-wise score (full-length tests with sections). */
  protected readonly sections = computed(() => {
    const rows = sectionScores(this.result()?.reviews ?? []);
    return rows.length > 1 ? rows : [];
  });
  /** Section whose solutions are listed; null = all. */
  protected readonly section = signal<string | null>(null);

  /** Question numbers as in the test: from 1 in every section. */
  private readonly order = computed(() => {
    const seen = new Map<string, number>();
    return new Map(
      (this.result()?.reviews ?? []).map((r) => {
        const key = this.sections().length ? (r.section ?? '') : '';
        const n = (seen.get(key) ?? 0) + 1;
        seen.set(key, n);
        return [r.questionId, n];
      }),
    );
  });
  private readonly inSection = computed(() => {
    const all = this.result()?.reviews ?? [];
    const s = this.section();
    return s === null ? all : all.filter((r) => r.section === s);
  });
  protected readonly reviews = computed(() => filterReviews(this.inSection(), this.filter()));
  protected readonly counts = computed(() => {
    const all = this.inSection();
    return { all: all.length, wrong: filterReviews(all, 'wrong').length, skipped: filterReviews(all, 'skipped').length };
  });
  protected readonly filters: { id: ReviewFilter; key: I18nKey }[] = [
    { id: 'all', key: 'result.all' },
    { id: 'wrong', key: 'result.wrongF' },
    { id: 'skipped', key: 'result.skippedF' },
  ];

  protected readonly score = computed(() => {
    const r = this.result();
    return r ? `${this.i18n.number(r.score)} / ${this.i18n.number(r.maxScore)}` : '';
  });
  protected readonly time = computed(() => formatDuration(this.result()?.timeTakenSeconds ?? 0));
  protected readonly accuracy = computed(() =>
    this.i18n.number(this.result()?.accuracy ?? 0, { style: 'percent', maximumFractionDigits: 0 }),
  );

  protected readonly insights = computed(() =>
    (this.an()?.insights ?? [])
      .filter((i) => INSIGHT_KEYS[i.code])
      .map((i) => this.t(INSIGHT_KEYS[i.code], { n: this.i18n.number(Math.round((i.value ?? 0) * 100) / 100) })),
  );

  protected pct(v: number): string {
    return this.i18n.number(v / 100, { style: 'percent', maximumFractionDigits: 0 });
  }

  protected num(r: QuestionReview): number {
    return this.order().get(r.questionId) ?? 0;
  }

  protected readonly status = reviewStatus;
}
