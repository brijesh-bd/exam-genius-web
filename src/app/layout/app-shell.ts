import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, filter, map, of } from 'rxjs';
import { SubscriptionApi } from '../core/api/subscription.service';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { LanguageService } from '../core/i18n/language.service';
import { Icon } from '../shared/ui/icon';
import { LanguageToggle } from '../shared/ui/language-toggle';
import { Logo } from '../shared/ui/logo';
import { ThemeToggle } from '../shared/ui/theme-toggle';
import { InstallButton } from '../shared/ui/install-button';
import { NAV_ITEMS, NavItem } from './nav-items';
import { ProfileMenu } from './profile-menu';
import { ToastHost } from '../shared/ui/toast-host';

/** Signed-in frame: header, sidebar (md+), bottom nav (mobile). */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, Icon, LanguageToggle, Logo, ThemeToggle, ProfileMenu, InstallButton, ToastHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-shell.scss',
  template: `
    <a class="skip" href="#main" (click)="focusMain($event)">{{ t('common.skip') }}</a>

    <header class="header">
      <a routerLink="/" class="brand" [attr.aria-label]="t('nav.home')"><ui-logo [collapse]="true" /></a>
      <div class="actions">
        <install-button />
        <language-toggle />
        <theme-toggle />
        <app-profile-menu />
      </div>
    </header>

    <nav class="sidebar" [attr.aria-label]="t('nav.main')">
      <a routerLink="/" class="side-brand" [attr.aria-label]="t('nav.home')">
        <ui-logo [inverse]="true" />
        <span class="tagline">{{ t('shell.tagline') }}</span>
      </a>
      @for (item of nav; track item.path) {
        <a [routerLink]="item.path" [class.active]="isActive(item)"
           [attr.aria-current]="isActive(item) ? 'page' : null">
          <ui-icon [name]="item.icon" />
          <span>{{ t(item.label) }}</span>
        </a>
      }
      @if (showPremium()) {
        <aside class="premium" [attr.aria-label]="t('premium.title')">
          <p class="premium-title"><ui-icon name="crown" [size]="20" />{{ t('premium.title') }}</p>
          <ul>
            <li><ui-icon name="check" [size]="14" />{{ t('premium.f1') }}</li>
            <li><ui-icon name="check" [size]="14" />{{ t('premium.f2') }}</li>
            <li><ui-icon name="check" [size]="14" />{{ t('premium.f3') }}</li>
          </ul>
          <a class="premium-cta" routerLink="/plans">{{ t('premium.cta') }} <ui-icon name="chevronRight" [size]="16" /></a>
        </aside>
      }
    </nav>

    <main id="main" class="main" tabindex="-1">
      <router-outlet />
    </main>
    <ui-toast-host />

    <nav class="bottom-nav" [attr.aria-label]="t('nav.main')">
      @for (item of nav; track item.path) {
        <a [routerLink]="item.path" [class.active]="isActive(item)"
           [attr.aria-current]="isActive(item) ? 'page' : null">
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
  /** Premium card in the sidebar: hidden for Pro users (and until the status is known). */
  private readonly sub = toSignal(inject(SubscriptionApi).status().pipe(catchError(() => of(null))), { initialValue: null });
  protected readonly showPremium = computed(() => {
    const s = this.sub();
    return !!s && s.tier !== 'pro';
  });
  private readonly router = inject(Router);
  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)), {
    initialValue: this.router.url,
  });

  protected isActive(item: NavItem): boolean {
    const path = this.url().split(/[?#]/)[0];
    const on = (p: string) => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/'));
    return item.exact ? path === item.path : on(item.path) || (item.activeOn ?? []).some(on);
  }

  protected focusMain(e: Event): void {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }
}
