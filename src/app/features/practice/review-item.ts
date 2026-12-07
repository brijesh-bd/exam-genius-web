import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { QuestionReview } from '../../core/api/api.models';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { OptionButton, OptionState } from '../../shared/ui/option-button';
import { QuestionVisualView } from './question-visual';
import { LETTERS } from './practice-runner';
import { reviewStatus } from './review-status';

/** One reviewed question: status, options with ✓ / ✗ and labels, explanation. */
@Component({
  selector: 'app-review-item',
  imports: [Icon, OptionButton, QuestionVisualView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './review-item.html',
  styleUrl: './review-item.scss',
})
export class ReviewItem {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  readonly review = input.required<QuestionReview>();
  readonly num = input(0);
  /** Language the set was written in. */
  readonly setLang = input<'en' | 'hi'>('en');

  protected readonly r = this.review;
  protected readonly st = computed(() => reviewStatus(this.review()));

  protected optionState(r: QuestionReview, i: number): OptionState {
    if (i === r.correctIndex) return 'correct';
    if (i === r.selectedIndex) return 'wrong';
    return 'default';
  }

  protected optionLabel(r: QuestionReview, i: number): string {
    if (i === r.correctIndex && i === r.selectedIndex) return `${this.t('result.yourAnswer')} · ${this.t('result.correctAnswer')}`;
    if (i === r.correctIndex) return this.t('result.correctAnswer');
    if (i === r.selectedIndex) return this.t('result.yourAnswer');
    return '';
  }
}
