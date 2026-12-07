import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { LearnTally } from './learn-logic';

/** Attempted / correct / incorrect / accuracy in one row. */
@Component({
  selector: 'app-learn-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = tally();
    <dl class="stats">
      <div class="stat"><dt>{{ t('learn.attempted') }}</dt><dd>{{ i18n.number(s.attempted) }}</dd></div>
      <div class="stat ok"><dt>{{ t('learn.correctLabel') }}</dt><dd>{{ i18n.number(s.correct) }}</dd></div>
      <div class="stat bad"><dt>{{ t('learn.incorrectLabel') }}</dt><dd>{{ i18n.number(s.incorrect) }}</dd></div>
      <div class="stat">
        <dt>{{ t('learn.accuracy') }}</dt>
        <dd>{{ s.accuracy === null ? '—' : i18n.number(s.accuracy, { style: 'percent', maximumFractionDigits: 0 }) }}</dd>
      </div>
    </dl>
  `,
  styleUrl: './learn-stats.scss',
})
export class LearnStats {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  readonly tally = input.required<LearnTally>();
}
