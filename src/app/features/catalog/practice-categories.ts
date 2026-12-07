import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { Breadcrumbs } from '../../shared/ui/breadcrumbs';
import { CategoryCards } from './category-cards';

/** The Practice tab: pick a category (then exam → chapter). */
@Component({
  selector: 'app-practice-categories',
  imports: [Breadcrumbs, CategoryCards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <ui-breadcrumbs [label]="t('crumb.label')" [items]="[{ label: t('nav.home'), link: '/' }, { label: t('nav.practice') }]" />
      <h1>{{ t('nav.practice') }}</h1>
      <p class="sub">{{ t('practice.pickCategory') }}</p>
      <app-category-cards />
    </div>
  `,
  styles: `
    h1 { margin: 0 0 var(--space-2); font-size: var(--fs-3xl); }
    .sub { margin: 0 0 var(--space-6); color: var(--color-text-muted); }
  `,
})
export class PracticeCategories {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
}
