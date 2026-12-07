import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { PlanStore } from './plan-store';
import { isPro, isTrial, setsLeft } from './plans-logic';

/** Profile card: current plan, today's free sets or Pro expiry, link to Plans. Hidden if the plan can't load. */
@Component({
  selector: 'app-my-plan-card',
  imports: [RouterLink, Icon, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = store.state();
    @if (s.status === 'loading') {
      <ui-skeleton height="72px" radius="var(--radius-lg)" />
    } @else if (s.status === 'ok') {
      <section class="card" [class.pro]="pro()" aria-labelledby="plan-title">
        <span class="badge"><ui-icon [name]="pro() ? 'crown' : 'sparkles'" [size]="22" /></span>
        <div class="text">
          <h2 id="plan-title">{{ t('plans.myPlan') }}: {{ t(pro() ? 'plans.pro' : 'plans.free') }}</h2>
          <p>{{ line() }}</p>
        </div>
        <a class="go" routerLink="/plans">{{ t(pro() ? 'plans.see' : 'plans.upgrade') }}</a>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .card {
      display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; padding: var(--space-4) var(--space-5);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .card.pro { background: var(--color-warning-soft); border-color: var(--color-warning); }
    .badge {
      display: grid; flex-shrink: 0; place-items: center; width: 44px; height: 44px;
      color: var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-full);
    }
    .pro .badge { color: var(--color-warning-ink); background: var(--color-surface); }
    .text { flex: 1; min-width: 180px; }
    h2 { margin: 0; font-size: var(--fs-base); }
    p { margin: var(--space-1) 0 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
    .go {
      display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-4);
      font-weight: 600; color: var(--color-on-primary); text-decoration: none;
      background: var(--color-primary); border-radius: var(--radius-md);
    }
    .go:hover { background: var(--color-primary-hover); }
  `,
})
export class MyPlanCard {
  protected readonly store = inject(PlanStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  constructor() {
    this.store.load();
  }

  protected readonly pro = computed(() => {
    const s = this.store.state();
    return s.status === 'ok' && isPro(s.data);
  });

  protected readonly line = computed(() => {
    const st = this.store.state();
    if (st.status !== 'ok') return '';
    const s = st.data;
    if (isPro(s)) {
      const date = s.expiresAt
        ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(s.expiresAt))
        : '';
      return this.t(isTrial(s) ? 'plans.trialUntil' : 'plans.proUntil', { date });
    }
    return this.t('plans.setsLeft', {
      left: this.i18n.number(setsLeft(s) ?? 0),
      total: this.i18n.number(s.limits.setsPerDay ?? 0),
    });
  });
}
