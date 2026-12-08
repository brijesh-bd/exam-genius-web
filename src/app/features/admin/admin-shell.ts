import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';
import { accessOf } from './admin-guard';
import { Access, can, isAdmin, isSuper } from './admin-logic';


interface Tab {
  path: string;
  label: I18nKey;
  icon: IconName;
  exact: boolean;
  /** Hidden unless the account may use it. */
  allowed: (a: Access | null) => boolean;
}

const TABS: readonly Tab[] = [
  { path: '/admin', label: 'admin.overview', icon: 'chart', exact: true, allowed: isAdmin },
  { path: '/admin/users', label: 'admin.usersTitle', icon: 'user', exact: false, allowed: (a) => can(a, 'users') },
  { path: '/admin/activity', label: 'admin.activityTitle', icon: 'history', exact: false, allowed: isSuper },
  { path: '/admin/papers', label: 'paper.navLabel', icon: 'fileText', exact: false, allowed: (a) => can(a, 'papers') },
  { path: '/admin/syllabus', label: 'audit.navLabel', icon: 'layers', exact: false, allowed: isAdmin },
  { path: '/admin/questions', label: 'adminQ.title', icon: 'flag', exact: false, allowed: isAdmin },
  { path: '/admin/patterns', label: 'admin.patternsTitle', icon: 'clipboard', exact: false, allowed: (a) => can(a, 'patterns') },
];

/** /admin/* frame: title, role badge and section tabs. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page wrap">
      <header class="head">
        <div>
          <p class="eyebrow">{{ t('admin.menu') }}</p>
          <h1>{{ t('admin.dashboardTitle') }}</h1>
        </div>
        <span class="role" [class.super]="superAdmin()">
          <ui-icon [name]="superAdmin() ? 'crown' : 'lock'" [size]="16" />{{ t(superAdmin() ? 'admin.roleSuper' : 'admin.roleAdmin') }}
        </span>
      </header>
      <nav class="tabs" [attr.aria-label]="t('admin.navLabel')">
        @for (tab of tabs(); track tab.path) {
          <a [routerLink]="tab.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: tab.exact }"
             ariaCurrentWhenActive="page">
            <ui-icon [name]="tab.icon" [size]="18" />{{ t(tab.label) }}
          </a>
        }
      </nav>
      <router-outlet />
    </div>
  `,
  styles: `
    .wrap { display: flex; flex-direction: column; gap: var(--space-5); }
    .head { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-end; justify-content: space-between; }
    .eyebrow {
      margin: 0 0 var(--space-1); font-size: var(--fs-xs); font-weight: 600; letter-spacing: 0.04em;
      text-transform: uppercase; color: var(--color-primary);
    }
    h1 { margin: 0; font-size: var(--fs-3xl); }
    .role {
      display: inline-flex; gap: var(--space-1); align-items: center; padding: var(--space-1) var(--space-3);
      font-size: var(--fs-sm); font-weight: 600; color: var(--color-primary);
      background: var(--color-primary-soft); border-radius: var(--radius-full);
    }
    .role.super { color: var(--color-warning-ink); background: var(--color-warning-soft); }
    .tabs {
      display: flex; gap: var(--space-1); margin: 0 calc(-1 * var(--space-4)); padding: 0 var(--space-4);
      overflow-x: auto; border-bottom: 1px solid var(--color-border); scrollbar-width: thin;
    }
    .tabs a {
      display: inline-flex; flex-shrink: 0; gap: var(--space-2); align-items: center; min-height: 44px;
      padding: 0 var(--space-3); font-weight: 600; color: var(--color-text-muted); text-decoration: none;
      border-bottom: 2px solid transparent;
    }
    .tabs a:hover { color: var(--color-text); }
    .tabs a.active { color: var(--color-primary); border-bottom-color: var(--color-primary); }
  `,
})
export class AdminShell {
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  private readonly access = computed(() => accessOf(this.auth));
  protected readonly superAdmin = computed(() => isSuper(this.access()));
  protected readonly tabs = computed(() => TABS.filter((tab) => tab.allowed(this.access())));
}
