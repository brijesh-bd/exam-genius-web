import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';
import { Logo } from '../../shared/ui/logo';
import { OptionButton, OptionState } from '../../shared/ui/option-button';
import { QuestionCard } from '../../shared/ui/question-card';
import { AUTH_EXAMS } from './auth-exams';

/** Desktop-only left panel: brand, value points and a sample question. */
@Component({
  selector: 'auth-brand-panel',
  imports: [Icon, Logo, OptionButton, QuestionCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inner">
      <ui-logo [inverse]="true" />

      <div class="copy">
        <h2 class="headline">{{ i18n.t('brand.tagline') }}</h2>
        <p class="sub">{{ i18n.t('brand.sub') }}</p>
      </div>

      <ul class="chips" [attr.aria-label]="i18n.t('brand.examsLabel')">
        @for (e of exams; track e) {
          <li lang="en">{{ e }}</li>
        }
      </ul>

      <ul class="features">
        @for (f of features; track f.key) {
          <li>
            <span class="f-icon"><ui-icon [name]="f.icon" [size]="18" /></span>
            {{ i18n.t(f.key) }}
          </li>
        }
      </ul>

      <div class="sample" aria-hidden="true">
        <question-card [meta]="i18n.t('sample.label') + ' · ' + i18n.t('sample.topic')" [question]="i18n.t('sample.q')">
          @for (o of options; track o.letter) {
            <option-button [letter]="o.letter" [state]="o.state" [readonly]="true"
                           [stateLabel]="i18n.t('sample.correct')">{{ i18n.t(o.key) }}</option-button>
          }
          <p card-footer class="ai">
            <span class="ai-chip"><ui-icon name="sparkles" [size]="14" /> {{ i18n.t('sample.ai') }}</span>
            <span class="ai-text">{{ i18n.t('sample.aiText') }}</span>
          </p>
        </question-card>
      </div>

      <p class="bottom">{{ i18n.t('brand.bottom') }}</p>
    </div>
  `,
  styleUrl: './brand-panel.scss',
})
export class BrandPanel {
  protected readonly i18n = inject(LanguageService);
  protected readonly exams = AUTH_EXAMS;
  protected readonly features: { icon: IconName; key: I18nKey }[] = [
    { icon: 'book', key: 'brand.f1' },
    { icon: 'target', key: 'brand.f2' },
    { icon: 'chart', key: 'brand.f3' },
  ];
  protected readonly options: { letter: string; key: I18nKey; state: OptionState }[] = [
    { letter: 'A', key: 'sample.o1', state: 'default' },
    { letter: 'B', key: 'sample.o2', state: 'default' },
    { letter: 'C', key: 'sample.o3', state: 'correct' },
    { letter: 'D', key: 'sample.o4', state: 'default' },
  ];
}
