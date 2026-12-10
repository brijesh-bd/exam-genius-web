import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { accessOf } from './admin-guard';
import { can } from './admin-logic';

/**
 * /admin/mock-setup — मॉक टेस्ट सेटअप: Exam patterns and the Paper bank
 * (full mock papers, with their jobs and automation as sub-views).
 */
@Component({
  selector: 'app-admin-mock-setup',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="sub" [attr.aria-label]="t('mockSetup.title')">
      @if (patterns()) {
        <a routerLink="/admin/mock-setup/patterns" routerLinkActive="active" ariaCurrentWhenActive="page">
          <ui-icon name="clipboard" [size]="16" />{{ t('admin.patternsTitle') }}
        </a>
      }
      @if (papers()) {
        <a routerLink="/admin/mock-setup/papers" routerLinkActive="active" ariaCurrentWhenActive="page">
          <ui-icon name="fileText" [size]="16" />{{ t('paper.navLabel') }}
        </a>
      }
    </nav>
    <router-outlet />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-4); }
    .sub { display: inline-flex; flex-wrap: wrap; gap: var(--space-2); }
    .sub a {
      display: inline-flex; gap: var(--space-2); align-items: center; min-height: 44px; padding: 0 var(--space-4);
      font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted); text-decoration: none;
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-full);
    }
    .sub a.active { color: var(--color-primary); background: var(--color-primary-soft); border-color: var(--color-primary); }
  `,
})
export class AdminMockSetupPage {
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  private readonly access = computed(() => accessOf(this.auth));
  protected readonly patterns = computed(() => can(this.access(), 'patterns'));
  protected readonly papers = computed(() => can(this.access(), 'papers'));
}
