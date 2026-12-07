import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from './icon';

export type OptionState = 'default' | 'selected' | 'correct' | 'wrong' | 'disabled';

/**
 * One answer option. Correct/wrong are shown with colour AND an icon AND
 * text (`stateLabel`), never colour alone. In a question, use `radio` so the
 * options form a radio group (the parent sets role="radiogroup").
 */
@Component({
  selector: 'option-button',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [class]="state()" [disabled]="state() === 'disabled' || readonly()"
            [attr.role]="radio() ? 'radio' : null"
            [attr.aria-checked]="radio() ? state() === 'selected' : null"
            [attr.aria-pressed]="!radio() && state() === 'selected' ? true : null"
            [attr.tabindex]="radio() ? (focusable() ? 0 : -1) : null">
      <span class="key" aria-hidden="true">{{ letter() }}</span>
      <span class="text"><ng-content /></span>
      @if (state() === 'correct' || state() === 'wrong') {
        <span class="mark">
          <ui-icon [name]="state() === 'correct' ? 'check' : 'x'" [size]="18" />
          @if (stateLabel()) {
            <span class="mark-label">{{ stateLabel() }}</span>
          }
        </span>
      }
    </button>
  `,
  styles: `
    button {
      display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: 48px;
      padding: var(--space-2) var(--space-3); text-align: start;
      font: inherit; font-size: var(--fs-base); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border-strong); border-radius: var(--radius-md);
      cursor: pointer; transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
    }
    button:hover:not(:disabled) { border-color: var(--color-primary); }
    button:disabled { cursor: default; }
    .key {
      display: grid; place-items: center; width: 28px; height: 28px; flex-shrink: 0;
      font-size: var(--fs-xs); font-weight: 600; color: var(--color-text-muted);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-full);
    }
    .text { flex: 1; min-width: 0; white-space: pre-line; overflow-wrap: anywhere; }
    .mark { display: inline-flex; align-items: center; gap: var(--space-1); flex-shrink: 0; font-size: var(--fs-xs); font-weight: 600; }
    .selected { border-color: var(--color-primary); background: var(--color-primary-soft); box-shadow: inset 0 0 0 1px var(--color-primary); }
    .selected .key { color: var(--color-on-primary); background: var(--color-primary); border-color: var(--color-primary); }
    .correct { border-color: var(--color-success); background: var(--color-success-soft); color: var(--color-success-ink); }
    .correct .key { color: var(--color-on-primary); background: var(--color-success); border-color: var(--color-success); }
    .wrong { border-color: var(--color-danger); background: var(--color-danger-soft); color: var(--color-danger-ink); }
    .wrong .key { color: var(--color-on-primary); background: var(--color-danger); border-color: var(--color-danger); }
  `,
})
export class OptionButton {
  readonly letter = input.required<string>();
  readonly state = input<OptionState>('default');
  /** Non-interactive (sample card, answer review). */
  readonly readonly = input(false);
  /** Visible text next to the ✓ / ✗ mark, e.g. "Correct answer" / "Your answer". */
  readonly stateLabel = input('');
  /** Radio-group option (role=radio, roving tabindex). */
  readonly radio = input(false);
  /** For radio mode: whether this option is the group's tab stop. */
  readonly focusable = input(true);
}
