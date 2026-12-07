import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { budget } from './paper-logic';

/** Used / limit bar for the monthly AI question budget. */
@Component({
  selector: 'app-paper-budget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let b = view();
    <div class="track" role="progressbar" [attr.aria-label]="t('paper.aiThisMonth')"
         aria-valuemin="0" [attr.aria-valuemax]="b.budget" [attr.aria-valuenow]="b.used">
      <span class="fill" [class]="'fill ' + b.tone" [style.transform]="'scaleX(' + b.share + ')'"></span>
    </div>
    <p class="badges">
      <span class="badge" [class]="'badge ' + b.tone">{{ t('paper.budgetUsed', { count: n(b.used) }) }}</span>
      <span class="badge">{{ t('paper.budgetLimit', { count: n(b.budget) }) }}</span>
      <span class="badge" [class.ok]="b.remaining > 0" [class.bad]="b.remaining <= 0">{{ t('paper.budgetRemaining', { count: n(b.remaining) }) }}</span>
    </p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-2); }
    .track { height: 8px; overflow: hidden; background: var(--color-border); border-radius: var(--radius-full); }
    .fill { display: block; height: 100%; background: var(--color-primary); transform-origin: left; transition: transform 250ms ease-out; }
    .fill.warn { background: var(--color-warning); }
    .fill.bad { background: var(--color-danger); }
    :host-context([dir='rtl']) .fill { transform-origin: right; }
    .badges { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-2); margin: 0; }
    .badge {
      padding: 2px var(--space-2); font-size: var(--fs-xs); font-weight: 600; color: var(--color-text-muted);
      background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-full);
    }
    .badge.ai { color: var(--color-primary); background: var(--color-primary-soft); border-color: transparent; }
    .badge.warn { color: var(--color-warning-ink); background: var(--color-warning-soft); border-color: transparent; }
    .badge.ok { color: var(--color-success-ink); background: var(--color-success-soft); border-color: transparent; }
    .badge.bad { color: var(--color-danger-ink); background: var(--color-danger-soft); border-color: transparent; }
    @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
  `,
})
export class PaperBudget {
  readonly used = input.required<number>();
  readonly budget = input.required<number>();

  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly view = computed(() => budget(this.used(), this.budget()));
  protected n(v: number): string {
    return this.i18n.number(v);
  }
}
