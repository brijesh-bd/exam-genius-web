import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { InstallService } from '../../core/pwa/install.service';
import { Icon } from './icon';

/** "Install app" button; hidden once installed; without a browser offer it shows install steps. */
@Component({
  selector: 'install-button',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pwa.canInstall()) {
      <button type="button" (click)="open()" [attr.aria-expanded]="hint()"
              [title]="i18n.t('install.btn')">
        <ui-icon name="download" [size]="18" />
        <span class="label">{{ i18n.t('install.btn') }}</span>
      </button>
      @if (hint()) {
        <p class="hint" role="status">{{ i18n.t(pwa.isIos ? 'install.ios' : 'install.menu') }}</p>
      }
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    button {
      display: inline-flex; align-items: center; gap: var(--space-2); height: 44px; padding: 0 var(--space-4);
      font: inherit; font-size: var(--fs-sm); font-weight: 600; color: var(--color-primary);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-full); cursor: pointer;
    }
    button:hover { border-color: var(--color-primary); }
    .hint {
      position: absolute; top: calc(100% + var(--space-2)); inset-inline-end: 0; z-index: 1000; width: 240px; margin: 0;
      padding: var(--space-3); font-size: var(--fs-sm); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-md);
    }
    /* Icon only on narrow phones (name stays for screen readers via title/aria). */
    @media (max-width: 599.98px) {
      button { width: 44px; padding: 0; justify-content: center; }
      .label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    }
  `,
})
export class InstallButton {
  protected readonly pwa = inject(InstallService);
  protected readonly i18n = inject(LanguageService);
  protected readonly hint = signal(false);

  protected async open(): Promise<void> {
    if (!(await this.pwa.install())) this.hint.update((v) => !v);
  }
}
