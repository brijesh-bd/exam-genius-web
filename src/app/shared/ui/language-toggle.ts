import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Lang, LanguageService } from '../../core/i18n/language.service';

/** हिंदी / English segmented switch. */
@Component({
  selector: 'language-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="seg" role="group" [attr.aria-label]="i18n.t('toggle.lang')">
      @for (o of options; track o.value) {
        <button type="button" [lang]="o.value" [attr.aria-pressed]="i18n.lang() === o.value"
                (click)="i18n.set(o.value)">{{ o.label }}</button>
      }
    </div>
  `,
  styles: `
    .seg {
      display: inline-flex; padding: 2px; gap: 2px;
      border: 1px solid var(--color-border); border-radius: var(--radius-full); background: var(--color-surface);
    }
    button {
      min-height: 40px; min-width: 44px; padding: 0 var(--space-3);
      font: inherit; font-size: var(--fs-sm); font-weight: 500; line-height: 1;
      color: var(--color-text-muted); background: none; border: 0; border-radius: var(--radius-full); cursor: pointer;
    }
    button[aria-pressed='true'] { color: var(--color-primary); background: var(--color-primary-soft); font-weight: 600; }
  `,
})
export class LanguageToggle {
  protected readonly i18n = inject(LanguageService);
  protected readonly options: { value: Lang; label: string }[] = [
    { value: 'hi', label: 'हिंदी' },
    { value: 'en', label: 'English' },
  ];
}
