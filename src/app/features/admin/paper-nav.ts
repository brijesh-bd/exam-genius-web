import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';

/** Papers · Jobs · Automation links shown on every Paper bank page. */
@Component({
  selector: 'app-paper-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="subnav" [attr.aria-label]="t('paper.navLabel')">
      <a routerLink="/admin/mock-setup/papers" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
        <ui-icon name="fileText" [size]="18" />{{ t('paper.listTitle') }}
      </a>
      <a routerLink="/admin/mock-setup/papers/jobs" routerLinkActive="active" ariaCurrentWhenActive="page">
        <ui-icon name="history" [size]="18" />{{ t('paper.jobsTitle') }}
      </a>
      <a routerLink="/admin/mock-setup/papers/automation" routerLinkActive="active" ariaCurrentWhenActive="page">
        <ui-icon name="wrench" [size]="18" />{{ t('paper.automationTitle') }}
      </a>
    </nav>
  `,
  styles: `
    .subnav { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    a {
      display: inline-flex; gap: var(--space-2); align-items: center; min-height: 44px; padding: 0 var(--space-3);
      font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted); text-decoration: none;
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
    }
    a:hover { color: var(--color-text); }
    a.active { color: var(--color-primary); background: var(--color-primary-soft); border-color: var(--color-primary); }
  `,
})
export class PaperNav {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
}
