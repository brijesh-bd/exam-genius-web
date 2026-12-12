import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { Icon } from '../ui/icon';

/** The backend refused because the chapter / test needs Pro (403 PRO_REQUIRED). */
export const isProRequired = (err: unknown): boolean => apiErrorCode(err) === 'PRO_REQUIRED';

/**
 * "This chapter unlocks with Pro": three Pro benefits, the starting price and
 * an Upgrade link (/plans). Shown in place of an error when the server answers
 * PRO_REQUIRED, and inside the upgrade dialog (locked rows).
 */
@Component({
  selector: 'app-pro-upsell',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="upsell" [class.flat]="flat()" [attr.aria-labelledby]="headingId()">
      <span class="badge" aria-hidden="true"><ui-icon name="lock" [size]="22" /></span>
      <h2 [id]="headingId()">{{ t(full() ? 'pro.fullTitle' : 'pro.lockedTitle') }}</h2>
      <p class="lead">{{ t(full() ? 'pro.fullText' : 'pro.lockedText') }}</p>
      <ul class="perks">
        <li><ui-icon name="check" [size]="16" />{{ t('pro.perk1') }}</li>
        <li><ui-icon name="check" [size]="16" />{{ t('pro.perk2') }}</li>
        <li><ui-icon name="check" [size]="16" />{{ t('pro.perk3') }}</li>
      </ul>
      <p class="price">{{ t('pro.priceFrom', { price: i18n.number(499) }) }}</p>
      <a class="cta" routerLink="/plans" (click)="upgrade.emit()"><ui-icon name="crown" [size]="18" />{{ t('pro.upgrade') }}</a>
    </section>
  `,
  styles: `
    :host { display: block; }
    .upsell {
      display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3);
      padding: var(--space-5);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .upsell.flat { padding: 0; border: 0; background: none; }
    .badge {
      display: grid; place-items: center; width: 44px; height: 44px;
      color: var(--color-warning-ink); background: var(--color-warning-soft); border-radius: var(--radius-full);
    }
    h2 { margin: 0; font-size: var(--fs-lg); }
    .lead { margin: 0; color: var(--color-text-muted); max-width: 60ch; }
    .perks { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .perks li { display: flex; gap: var(--space-2); align-items: center; }
    .perks ui-icon { flex-shrink: 0; color: var(--color-success-ink); }
    .price { margin: 0; font-weight: 700; }
    .cta {
      display: inline-flex; gap: var(--space-2); align-items: center; justify-content: center;
      min-height: 44px; padding: 0 var(--space-5);
      font-weight: 700; color: var(--color-on-primary); text-decoration: none;
      background: var(--color-primary); border-radius: var(--radius-md);
    }
    .cta:hover { background: var(--color-primary-hover); }
  `,
})
export class ProUpsell {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** No card frame (inside the dialog). */
  readonly flat = input(false);
  /** Full-length tests: the free test was used. */
  readonly full = input(false);
  readonly headingId = input('pro-upsell-title');
  /** The Upgrade link was used (the dialog closes). */
  readonly upgrade = output<void>();
}
