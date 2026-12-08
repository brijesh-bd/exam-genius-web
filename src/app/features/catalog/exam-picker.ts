import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { Breadcrumbs } from '../../shared/ui/breadcrumbs';
import { CategoryCards } from './category-cards';

/** /exams — pick a category (then an exam). "My exam" lands here before any exam was opened. */
@Component({
  selector: 'app-exam-picker',
  imports: [Breadcrumbs, CategoryCards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <ui-breadcrumbs [label]="t('crumb.label')" [items]="[{ label: t('nav.home'), link: '/' }, { label: t('nav.myExam') }]" />
      <h1>{{ t('examPicker.title') }}</h1>
      <p class="sub">{{ t('practice.pickCategory') }}</p>
      <app-category-cards />
    </div>
  `,
  styles: `
    h1 { margin: 0 0 var(--space-4); font-size: var(--fs-3xl); }
    .sub { margin: 0 0 var(--space-6); color: var(--color-text-muted); }
  `,
})
export class ExamPicker {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
}
