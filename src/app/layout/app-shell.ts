import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LanguageService } from '../core/i18n/language.service';
import { Icon } from '../shared/ui/icon';
import { LanguageToggle } from '../shared/ui/language-toggle';
import { Logo } from '../shared/ui/logo';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { NAV_ITEMS } from './nav-items';
import { ProfileMenu } from './profile-menu';

/** Signed-in frame: header, sidebar (md+), bottom nav (mobile). */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, LanguageToggle, Logo, ThemeToggle, ProfileMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-shell.scss',
  template: `
    <a class="skip" href="#main" (click)="focusMain($event)">{{ t('common.skip') }}</a>

    <header class="header">
      <a routerLink="/" class="brand" [attr.aria-label]="t('nav.home')"><ui-logo [collapse]="true" /></a>
      <div class="actions">
        <language-toggle />
        <theme-toggle />
        <app-profile-menu />
      </div>
    </header>

    <nav class="sidebar" [attr.aria-label]="t('nav.main')">
      @for (item of nav; track item.path) {
        <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.exact }"
           ariaCurrentWhenActive="page">
          <ui-icon [name]="item.icon" />
          <span>{{ t(item.label) }}</span>
        </a>
      }
    </nav>

    <main id="main" class="main" tabindex="-1">
      <router-outlet />
    </main>

    <nav class="bottom-nav" [attr.aria-label]="t('nav.main')">
      @for (item of bottomNav; track item.path) {
        <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.exact }"
           ariaCurrentWhenActive="page">
          <ui-icon [name]="item.icon" [size]="22" />
          @if (item.short) {
            <span aria-hidden="true">{{ t(item.short) }}</span>
            <span class="visually-hidden">{{ t(item.label) }}</span>
          } @else {
            <span>{{ t(item.label) }}</span>
          }
        </a>
      }
    </nav>
  `,
})
export class AppShell {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly nav = NAV_ITEMS;
  protected readonly bottomNav = NAV_ITEMS.filter((i) => !i.sidebarOnly);

  protected focusMain(e: Event): void {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }
}
