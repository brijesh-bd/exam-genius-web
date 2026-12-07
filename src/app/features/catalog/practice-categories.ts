import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/i18n/language.service';
import { Breadcrumbs } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { CategoryCards } from './category-cards';

/** The Practice tab: Learn mode and My Library, then pick a category (then exam → chapter). */
@Component({
  selector: 'app-practice-categories',
  imports: [RouterLink, Breadcrumbs, Icon, CategoryCards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <ui-breadcrumbs [label]="t('crumb.label')" [items]="[{ label: t('nav.home'), link: '/' }, { label: t('nav.practice') }]" />
      <h1>{{ t('nav.practice') }}</h1>

      <ul class="modes">
        <li>
          <a class="mode" routerLink="/practice/learn">
            <span class="mode-icon"><ui-icon name="brain" [size]="22" /></span>
            <span class="text">
              <strong>{{ t('learn.cardTitle') }}</strong>
              <span>{{ t('learn.cardText') }}</span>
            </span>
            <ui-icon name="chevronRight" [size]="18" class="go" />
          </a>
        </li>
        <li>
          <a class="mode" routerLink="/library">
            <span class="mode-icon"><ui-icon name="library" [size]="22" /></span>
            <span class="text">
              <strong>{{ t('library.title') }}</strong>
              <span>{{ t('library.sub') }}</span>
            </span>
            <ui-icon name="chevronRight" [size]="18" class="go" />
          </a>
        </li>
      </ul>

      <p class="sub">{{ t('practice.pickCategory') }}</p>
      <app-category-cards />
    </div>
  `,
  styles: `
    h1 { margin: 0 0 var(--space-4); font-size: var(--fs-3xl); }
    .sub { margin: 0 0 var(--space-6); color: var(--color-text-muted); }
    .modes {
      display: grid; gap: var(--space-3); margin: 0 0 var(--space-6); padding: 0; list-style: none;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    }
    .mode {
      display: flex; gap: var(--space-3); align-items: center; height: 100%; padding: var(--space-4);
      color: var(--color-text); text-decoration: none;
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
      transition: border-color 150ms ease-out;
    }
    .mode:hover { border-color: var(--color-primary); }
    .mode-icon {
      display: grid; flex-shrink: 0; place-items: center; width: 44px; height: 44px;
      color: var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-md);
    }
    .text { display: flex; flex: 1; flex-direction: column; gap: var(--space-1); min-width: 0; }
    .text span { font-size: var(--fs-sm); color: var(--color-text-muted); }
    .go { flex-shrink: 0; color: var(--color-text-muted); }
  `,
})
export class PracticeCategories {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
}
