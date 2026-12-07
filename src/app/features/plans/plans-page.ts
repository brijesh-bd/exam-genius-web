import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PlanOffer, SubscriptionStatus } from '../../core/api/subscription.models';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { PlanStore } from './plan-store';
import { Cell, compareRows, isPro, isTrial, perMonth, savePercent, selectedOffer } from './plans-logic';

/**
 * /plans — Free vs Pro comparison (from the server's limits), the Pro options
 * (popular one pre-selected) and the one-time free trial. Online payment is
 * not wired yet (same as the Flutter app): choosing a plan says so.
 */
@Component({
  selector: 'app-plans-page',
  imports: [Breadcrumbs, Button, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plans-page.html',
  styleUrl: './plans-page.scss',
})
export class PlansPage {
  private readonly store = inject(PlanStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly state = this.store.state;
  protected readonly chosen = signal<string | null>(null);
  protected readonly startingTrial = signal(false);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);

  protected readonly crumbs = computed<Crumb[]>(() => [{ label: this.t('nav.home'), link: '/' }, { label: this.t('plans.name') }]);

  private readonly data = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? s.data : null;
  });
  protected readonly offers = computed(() => this.data()?.offers ?? []);
  protected readonly selected = computed(() => selectedOffer(this.offers(), this.chosen()));
  protected readonly rows = computed(() => {
    const d = this.data();
    return d ? compareRows(d) : [];
  });
  protected readonly pro = computed(() => {
    const d = this.data();
    return !!d && isPro(d);
  });

  constructor() {
    this.store.load(true);
  }

  protected retry(): void {
    this.store.load(true);
  }

  protected proLine(s: SubscriptionStatus): string {
    const date = s.expiresAt
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(s.expiresAt))
      : '';
    return this.t(isTrial(s) ? 'plans.trialUntil' : 'plans.proUntil', { date });
  }

  protected months(o: PlanOffer): string {
    return o.months === 1 ? this.t('plans.month1') : this.t('plans.months', { n: this.i18n.number(o.months) });
  }

  protected save(o: PlanOffer): number | null {
    return savePercent(o, this.offers());
  }

  protected perMonth(o: PlanOffer): string {
    return this.t('plans.perMonth', { price: this.i18n.number(perMonth(o)) });
  }

  protected price(o: PlanOffer): string {
    return this.t('plans.price', { price: this.i18n.number(o.priceInr) });
  }

  protected rowKey(k: string): I18nKey {
    return `plans.row.${k}` as I18nKey;
  }

  protected cellText(c: Cell): string {
    switch (c.kind) {
      case 'perDay':
        return this.t('plans.perDay', { n: this.i18n.number(c.n) });
      case 'upTo':
        return this.t('plans.upTo', { n: this.i18n.number(c.n) });
      case 'count':
        return this.i18n.number(c.n);
      case 'unlimited':
        return this.t('plans.unlimited');
      case 'yes':
        return this.t('plans.included');
      case 'no':
        return this.t('plans.notIncluded');
    }
  }

  protected startTrial(): void {
    if (this.startingTrial()) return;
    this.startingTrial.set(true);
    this.message.set(null);
    this.store.startTrial().subscribe({
      next: () => {
        this.startingTrial.set(false);
        this.message.set({ text: this.t('plans.trialStarted'), ok: true });
      },
      error: () => {
        this.startingTrial.set(false);
        this.message.set({ text: this.t('plans.trialFailed'), ok: false });
      },
    });
  }

  /** Payments (Razorpay) come in a later step. */
  protected choose(): void {
    this.message.set({ text: this.t('plans.paymentsSoon'), ok: false });
  }
}
