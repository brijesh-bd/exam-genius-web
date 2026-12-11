import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { DashboardSummary } from '../../core/api/api.models';
import { DashboardService, hasActivity } from '../../core/api/dashboard.service';
import { SubscriptionApi } from '../../core/api/subscription.service';
import { SubscriptionStatus } from '../../core/api/subscription.models';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';

/**
 * Home → right column (below the main column on phones): the student's
 * progress and, for Free users, the Premium card. Both are non-essential:
 * on an error they simply stay hidden.
 */
@Component({
  selector: 'app-home-side',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = summary();
    @if (s) {
      <section class="card" aria-labelledby="progress-title">
        <h2 id="progress-title" class="title"><ui-icon name="chart" [size]="20" />{{ t('home.progress') }}</h2>
        @if (active()) {
          <dl class="stats">
            <div class="stat">
              <dt>{{ t('home.statTests') }}</dt>
              <dd>{{ i18n.number(s.testsTaken) }}</dd>
            </div>
            <div class="stat good">
              <dt>{{ t('home.statAccuracy') }}</dt>
              <dd>{{ i18n.number(s.accuracy, { style: 'percent', maximumFractionDigits: 0 }) }}</dd>
            </div>
            <div class="stat wide">
              <dt>{{ t('home.statAvg') }}</dt>
              <dd>{{ i18n.number(s.avgScore / 100, { style: 'percent', maximumFractionDigits: 0 }) }}</dd>
              <span class="bar" aria-hidden="true"><span [style.width.%]="barWidth()"></span></span>
            </div>
          </dl>
        } @else {
          <p class="start-title">{{ t('home.startTitle') }}</p>
          <p class="muted">{{ t('home.startText') }}</p>
        }
      </section>
    }

    @if (showPremium()) {
      <section class="card premium" aria-labelledby="premium-title">
        <h2 id="premium-title" class="title"><ui-icon name="crown" [size]="20" />{{ t('premium.title') }}</h2>
        <ul class="perks">
          <li><ui-icon name="check" [size]="16" />{{ t('premium.f1') }}</li>
          <li><ui-icon name="check" [size]="16" />{{ t('premium.f2') }}</li>
          <li><ui-icon name="check" [size]="16" />{{ t('premium.f3') }}</li>
        </ul>
        <a class="cta" routerLink="/plans">{{ t('premium.cta') }}</a>
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-5); }
    .card {
      padding: var(--space-5);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .title {
      display: flex; align-items: center; gap: var(--space-2);
      margin: 0 0 var(--space-4); font-size: var(--fs-lg);
    }
    .title ui-icon { color: var(--color-primary); }
    .stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin: 0; }
    .stat { padding: var(--space-3) var(--space-4); background: var(--color-primary-soft); border-radius: var(--radius-md); }
    .stat.good { background: var(--color-success-soft); }
    .stat.wide { grid-column: 1 / -1; background: var(--color-warning-soft); }
    dt { font-size: var(--fs-sm); color: var(--color-text-muted); }
    dd { margin: var(--space-1) 0 0; font-size: var(--fs-2xl); font-weight: 700; }
    .bar { display: block; height: 6px; margin-top: var(--space-2); overflow: hidden; background: var(--color-surface); border-radius: var(--radius-full); }
    .bar span { display: block; height: 100%; background: var(--color-warning); border-radius: inherit; }
    .start-title { margin: 0; font-weight: 600; }
    .muted { margin: var(--space-1) 0 0; font-size: var(--fs-sm); color: var(--color-text-muted); }

    .premium {
      color: var(--color-on-brand);
      background: linear-gradient(135deg, var(--color-brand-start), var(--color-brand-end));
      border: 0;
      box-shadow: 0 12px 30px var(--color-brand-glow);
    }
    .premium .title ui-icon { color: var(--color-accent); }
    .perks { display: grid; gap: var(--space-2); margin: 0 0 var(--space-5); padding: 0; list-style: none; }
    .perks li { display: flex; align-items: center; gap: var(--space-2); color: var(--color-on-brand-muted); }
    .perks ui-icon { color: var(--color-accent); }
    .cta {
      display: flex; align-items: center; justify-content: center; min-height: 44px;
      font-weight: 700; color: var(--color-brand-start); text-decoration: none;
      background: #fff; border-radius: var(--radius-full);
    }
    .cta:hover { filter: brightness(0.95); }
    .cta:focus-visible { outline: 2px solid var(--color-on-brand); outline-offset: 2px; }
  `,
})
export class HomeSide {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly summary = toSignal(
    inject(DashboardService).summary().pipe(catchError(() => of(null))),
    { initialValue: null as DashboardSummary | null },
  );
  protected readonly active = computed(() => {
    const s = this.summary();
    return !!s && hasActivity(s);
  });
  protected readonly barWidth = computed(() => Math.max(0, Math.min(100, this.summary()?.avgScore ?? 0)));

  private readonly sub = toSignal(inject(SubscriptionApi).status().pipe(catchError(() => of(null))), {
    initialValue: null as SubscriptionStatus | null,
  });
  /** Hidden for Pro users and until the plan is known. */
  protected readonly showPremium = computed(() => {
    const s = this.sub();
    return !!s && s.tier !== 'pro';
  });
}
