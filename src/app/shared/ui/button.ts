import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Native <button> wrapper. While `loading`, it is disabled (prevents double
 * submit), shows a spinner and announces busy state.
 */
@Component({
  selector: 'ui-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.full]': 'fullWidth()' },
  template: `
    <button [type]="type()" [class]="variant() + ' ' + size()" [disabled]="disabled() || loading()"
            [attr.aria-busy]="loading() || null">
      @if (loading()) {
        <span class="spinner" aria-hidden="true"></span>
      }
      <ng-content />
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    :host(.full) { display: flex; width: 100%; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
      width: 100%; min-height: 44px; padding: 0 var(--space-5);
      font: inherit; font-weight: 600; font-size: var(--fs-base);
      border: 1px solid transparent; border-radius: var(--radius-md); cursor: pointer;
      transition: background-color var(--duration) var(--ease), transform var(--duration) var(--ease);
    }
    button:active:not(:disabled) { transform: scale(0.98); }
    button:disabled { cursor: not-allowed; opacity: 0.65; }
    button[aria-busy] { cursor: progress; opacity: 0.85; }
    .sm { min-height: 36px; font-size: var(--fs-sm); padding: 0 var(--space-3); }
    .lg { min-height: var(--control-h); }
    .primary { color: var(--color-on-primary); background: var(--color-primary); }
    .primary:hover:not(:disabled) { background: var(--color-primary-hover); }
    .secondary { color: var(--color-text); background: var(--color-surface); border-color: var(--color-border-strong); }
    .secondary:hover:not(:disabled) { background: var(--color-bg); }
    .ghost { color: var(--color-primary); background: transparent; }
    .ghost:hover:not(:disabled) { background: var(--color-primary-soft); }
    .danger { color: var(--color-on-primary); background: var(--color-danger); }
    .spinner {
      width: 18px; height: 18px; border-radius: var(--radius-full);
      border: 2px solid currentColor; border-right-color: transparent;
      animation: spin 700ms linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit'>('button');
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly fullWidth = input(false);
}
