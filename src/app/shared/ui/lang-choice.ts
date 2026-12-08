import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * English / हिन्दी switch for what is generated (questions, notes,
 * revision), like the Flutter app's segmented language button.
 */
@Component({
  selector: 'ui-lang-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap" role="group" [attr.aria-label]="label()">
      <span class="label">{{ label() }}</span>
      <div class="seg">
        <button type="button" lang="en" [attr.aria-pressed]="value() === 'en'" [disabled]="disabled()" (click)="pick('en')">English</button>
        <button type="button" lang="hi" [attr.aria-pressed]="value() === 'hi'" [disabled]="disabled()" (click)="pick('hi')">हिन्दी</button>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; }
    .label { font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted); }
    .seg { display: inline-flex; }
    button {
      min-height: 44px;
      padding: 0 var(--space-4);
      font: inherit;
      font-size: var(--fs-sm);
      color: var(--color-text);
      cursor: pointer;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
    }
    button:first-child { border-radius: var(--radius-full) 0 0 var(--radius-full); }
    button:last-child { margin-inline-start: -1px; border-radius: 0 var(--radius-full) var(--radius-full) 0; }
    button[aria-pressed='true'] {
      font-weight: 600;
      color: var(--color-primary);
      background: var(--color-primary-soft);
      border-color: var(--color-primary);
    }
    button:disabled { cursor: default; opacity: 0.6; }
  `,
})
export class LangChoice {
  readonly label = input.required<string>();
  readonly value = input.required<'en' | 'hi'>();
  readonly disabled = input(false);
  readonly valueChange = output<'en' | 'hi'>();

  protected pick(v: 'en' | 'hi'): void {
    if (v !== this.value()) this.valueChange.emit(v);
  }
}
