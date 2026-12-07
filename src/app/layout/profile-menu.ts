import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { LanguageService } from '../core/i18n/language.service';
import { Icon } from '../shared/ui/icon';
import { accessOf } from '../features/admin/admin-guard';
import { isAdmin } from '../features/admin/admin-logic';

/** Avatar button with a small menu: Profile, Change exam, Sign out. */
@Component({
  selector: 'app-profile-menu',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocClick($event)',
    '(keydown.escape)': 'close(true)',
  },
  template: `
    <button #trigger type="button" class="avatar" [attr.aria-expanded]="open()" aria-haspopup="menu"
            aria-controls="profile-menu" [attr.aria-label]="t('menu.open')" (click)="toggle()">
      {{ initials() }}
    </button>
    @if (open()) {
      <div class="menu" id="profile-menu" role="menu" (keydown)="onMenuKey($event)">
        <div class="who">
          <strong>{{ auth.user()?.name }}</strong>
        </div>
        <a role="menuitem" routerLink="/profile" (click)="close()"><ui-icon name="user" [size]="18" />{{ t('menu.profile') }}</a>
        @if (admin()) {
          <a role="menuitem" routerLink="/admin" (click)="close()"><ui-icon name="lock" [size]="18" />{{ t('admin.menu') }}</a>
        }
        <button role="menuitem" type="button" class="danger" (click)="signOut()">
          <ui-icon name="logOut" [size]="18" />{{ t('menu.signOut') }}
        </button>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .avatar {
      width: 44px; height: 44px; font: inherit; font-weight: 700; font-size: var(--fs-sm);
      color: var(--color-primary); background: var(--color-primary-soft);
      border: 1px solid var(--color-border); border-radius: var(--radius-full); cursor: pointer;
    }
    .menu {
      position: absolute; top: calc(100% + var(--space-2)); inset-inline-end: 0; z-index: var(--z-dropdown);
      display: flex; flex-direction: column; min-width: 220px; padding: var(--space-2);
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-md);
    }
    .who { padding: var(--space-2) var(--space-3) var(--space-3); border-bottom: 1px solid var(--color-border); margin-bottom: var(--space-1);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    a, button[role='menuitem'] {
      display: flex; align-items: center; gap: var(--space-3); min-height: 44px; padding: 0 var(--space-3);
      font: inherit; font-size: var(--fs-sm); color: var(--color-text); text-decoration: none; text-align: start;
      background: none; border: 0; border-radius: var(--radius-md); cursor: pointer;
    }
    a:hover, button[role='menuitem']:hover, a:focus-visible, button[role='menuitem']:focus-visible { background: var(--color-primary-soft); }
    .danger { color: var(--color-danger); }
  `,
})
export class ProfileMenu {
  protected readonly auth = inject(AuthService);
  private readonly i18n = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly open = signal(false);
  protected readonly admin = computed(() => isAdmin(accessOf(this.auth)));

  protected readonly initials = computed(() => {
    const parts = (this.auth.user()?.name ?? '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase() || '?';
  });

  protected toggle(): void {
    this.open.update((o) => !o);
    if (this.open()) queueMicrotask(() => this.items()[0]?.focus());
  }

  protected close(refocus = false): void {
    if (!this.open()) return;
    this.open.set(false);
    if (refocus) this.host.nativeElement.querySelector<HTMLElement>('.avatar')?.focus();
  }

  protected signOut(): void {
    this.open.set(false);
    this.auth.logout();
  }

  protected onDocClick(e: Event): void {
    if (!this.host.nativeElement.contains(e.target as Node)) this.close();
  }

  /** Arrow keys move between menu items. */
  protected onMenuKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = this.items();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  private items(): HTMLElement[] {
    return [...this.host.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  }
}
