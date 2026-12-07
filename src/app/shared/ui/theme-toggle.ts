import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';
import { Icon } from './icon';

@Component({
  selector: 'theme-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let dark = theme.theme() === 'dark';
    <button type="button" (click)="theme.toggle()"
            [attr.aria-label]="i18n.t(dark ? 'toggle.themeLight' : 'toggle.themeDark')"
            [title]="i18n.t(dark ? 'toggle.themeLight' : 'toggle.themeDark')">
      <ui-icon [name]="dark ? 'sun' : 'moon'" />
    </button>
  `,
  styles: `
    button {
      display: inline-grid; place-items: center; width: 44px; height: 44px;
      color: var(--color-text-muted); background: var(--color-surface);
      border: 1px solid var(--color-border); border-radius: var(--radius-full); cursor: pointer;
    }
    button:hover { color: var(--color-primary); }
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly i18n = inject(LanguageService);
}
