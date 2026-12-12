import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ProDialog } from '../shared/pro/pro-dialog';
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

/** Signed-in frame: header with the main nav (md+), bottom nav (mobile). */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, Icon, LanguageToggle, Logo, ThemeToggle, ProfileMenu, InstallButton, ToastHost, ProDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app-shell.scss',
  template: `
    <a class="skip" href="#main" (click)="focusMain($event)">{{ t('common.skip') }}</a>

    <header class="header">
      <a routerLink="/" class="brand" [attr.aria-label]="t('nav.home')"><ui-logo [collapse]="true" /></a>

      <!-- Main navigation in the header on md+ (mobile uses the bottom nav). -->
      <nav class="top-nav" [attr.aria-label]="t('nav.main')">
        @for (item of headerNav; track item.path) {
          <a [routerLink]="item.path" [class.active]="isActive(item)"
             [attr.aria-current]="isActive(item) ? 'page' : null">
            <ui-icon [name]="item.icon" [size]="20" />
            <span>{{ t(item.label) }}</span>
          </a>
        }
      </nav>

      <div class="actions">
        @if (showPremium()) {
          <a class="premium-cta" routerLink="/plans" [attr.aria-label]="t('premium.title')">
            <ui-icon name="crown" [size]="18" /><span>{{ t('premium.cta') }}</span>
          </a>
        }
        <install-button />
        <language-toggle />
        <theme-toggle />
        <app-profile-menu />
      </div>
    </header>

    <main id="main" class="main" tabindex="-1">
      <router-outlet />
    </main>
    <ui-toast-host />
    <app-pro-dialog />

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
  /** Header links: Profile is left out, the profile icon menu already opens it. */
  protected readonly headerNav = NAV_ITEMS.filter((i) => i.path !== '/profile');
  /** Premium button in the header: hidden for Pro users (and until the status is known). */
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
