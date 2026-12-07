import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'ui-logo',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.inverse]': 'inverse()', '[class.collapse]': 'collapse()' },
  template: `
    <span class="mark"><ui-icon name="sparkles" [size]="18" /></span>
    <span class="word">ExamGenius <span class="ai">AI</span></span>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 700; font-size: var(--fs-lg); color: var(--color-text); }
    .mark {
      display: grid; place-items: center; width: 32px; height: 32px;
      color: var(--color-on-brand); border-radius: var(--radius-md);
      background: linear-gradient(135deg, var(--color-brand-start), var(--color-brand-end));
    }
    .ai { color: var(--color-primary); }
    :host(.inverse) { color: var(--color-on-brand); }
    :host(.inverse) .mark { background: var(--color-glass); border: 1px solid var(--color-glass-border); }
    :host(.inverse) .ai { color: var(--color-on-brand); opacity: 0.9; }
    /* Mark only on narrow phones (the name stays for screen readers). */
    @media (max-width: 599.98px) {
      :host(.collapse) .word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    }
  `,
})
export class Logo {
  readonly inverse = input(false);
  /** Show only the mark below the `sm` breakpoint. */
  readonly collapse = input(false);
}
