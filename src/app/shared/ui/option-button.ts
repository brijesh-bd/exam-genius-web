import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from './icon';

export type OptionState = 'default' | 'selected' | 'correct' | 'wrong' | 'disabled';

/**
 * One answer option. Correct/wrong are shown with colour AND an icon AND
 * screen-reader text, never colour alone.
 */
@Component({
  selector: 'option-button',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [class]="state()" [disabled]="state() === 'disabled' || readonly()"
            [attr.aria-pressed]="state() === 'selected' || null">
      <span class="key" aria-hidden="true">{{ letter() }}</span>
      <span class="text"><ng-content /></span>
      @if (state() === 'correct') {
        <ui-icon name="check" [size]="18" />
        <span class="visually-hidden">{{ stateLabel() }}</span>
      }
    </button>
  `,
  styles: `
    button {
      display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: 44px;
      padding: var(--space-2) var(--space-3); text-align: start;
      font: inherit; font-size: var(--fs-sm); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
      cursor: pointer;
    }
    button:disabled { cursor: default; }
    .key {
      display: grid; place-items: center; width: 26px; height: 26px; flex-shrink: 0;
      font-size: var(--fs-xs); font-weight: 600; color: var(--color-text-muted);
      border: 1px solid var(--color-border); border-radius: var(--radius-full);
    }
    .text { flex: 1; }
    .selected { border-color: var(--color-primary); background: var(--color-primary-soft); }
    .correct { border-color: var(--color-success); background: var(--color-success-soft); color: var(--color-success-ink); font-weight: 600; }
    .correct .key { color: var(--color-on-primary); background: var(--color-success); border-color: var(--color-success); }
    .wrong { border-color: var(--color-danger); background: var(--color-danger-soft); color: var(--color-danger-ink); }
  `,
})
export class OptionButton {
  readonly letter = input.required<string>();
  readonly state = input<OptionState>('default');
  /** Non-interactive preview (e.g. a sample card). */
  readonly readonly = input(false);
  readonly stateLabel = input('');
}
