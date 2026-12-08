import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'ui-logo',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.inverse]': 'inverse()', '[class.collapse]': 'collapse()' },
  template: `
    <img class="mark" src="favicon.png" alt="" width="32" height="32" />
    <span class="word">ExamGenius <span class="ai">AI</span></span>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 700; font-size: var(--fs-lg); color: var(--color-text); }
    .mark { display: block; width: 1.8em; height: 1.8em; min-width: 32px; min-height: 32px; border-radius: var(--radius-md); }
    .ai { color: var(--color-primary); }
    :host(.inverse) { color: var(--color-on-brand); }
    :host(.inverse) .mark { box-shadow: 0 0 0 1px var(--color-glass-border); }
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
