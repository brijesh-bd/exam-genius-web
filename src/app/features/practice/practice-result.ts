import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { SaveToLibrary } from '../library/save-to-library';
import { RouterLink } from '@angular/router';
import { QuestionReview } from '../../core/api/api.models';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { StateMessage } from '../../shared/ui/state-message';
import { ReviewItem } from './review-item';
import { ReviewFilter, filterReviews, reviewStatus } from './review-status';
import { PracticeState, formatDuration } from './practice-store';


/** Score, counts and time, then each question with answers and explanation. */
@Component({
  selector: 'app-practice-result',
  imports: [RouterLink, Button, Icon, ReviewItem, StateMessage, SaveToLibrary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-result.html',
  styleUrl: './practice-result.scss',
})
export class PracticeResultView {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly state = input.required<PracticeState>();
  readonly title = input('');
  readonly titleLang = input<'en' | 'hi'>('en');
  readonly syllabusLink = input<{ commands: string[]; queryParams: Record<string, string> } | null>(null);
  readonly again = output<void>();

  protected readonly filter = signal<ReviewFilter>('all');
  protected readonly result = computed(() => this.state().result);
  protected readonly setLang = computed(() => this.state().language);
  /** Index of each review in the full list (numbering stays stable when filtered). */
  private readonly order = computed(() => new Map((this.result()?.reviews ?? []).map((r, i) => [r.questionId, i + 1])));
  protected readonly reviews = computed(() => filterReviews(this.result()?.reviews ?? [], this.filter()));

  protected readonly counts = computed(() => {
    const r = this.result();
    return { all: r?.reviews.length ?? 0, wrong: r?.incorrect ?? 0, skipped: r?.unattempted ?? 0 };
  });

  protected readonly filters: { id: ReviewFilter; key: 'result.all' | 'result.wrongF' | 'result.skippedF' }[] = [
    { id: 'all', key: 'result.all' },
    { id: 'wrong', key: 'result.wrongF' },
    { id: 'skipped', key: 'result.skippedF' },
  ];

  protected readonly time = computed(() => formatDuration(this.result()?.timeTakenSeconds ?? 0));
  protected readonly score = computed(() => {
    const r = this.result();
    return r ? `${this.i18n.number(r.score)} / ${this.i18n.number(r.maxScore)}` : '';
  });
  protected readonly accuracy = computed(() =>
    this.i18n.number(this.result()?.accuracy ?? 0, { style: 'percent', maximumFractionDigits: 0 }),
  );

  protected num(r: QuestionReview): number {
    return this.order().get(r.questionId) ?? 0;
  }

  protected status = reviewStatus;

}
