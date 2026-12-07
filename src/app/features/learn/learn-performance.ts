import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LearnStatRow } from '../../core/api/learn.models';
import { LearnApi } from '../../core/api/learn.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Skeleton } from '../../shared/ui/skeleton';
import { performanceTally } from './learn-logic';
import { LearnStats } from './learn-stats';

/** Practice performance for the exam: totals, weak topics, subjects. Hidden on error. */
@Component({
  selector: 'app-learn-performance',
  imports: [Skeleton, LearnStats],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = perf.state();
    @if (s.status !== 'error') {
      <section class="card" aria-labelledby="perf-title">
        <h2 id="perf-title">{{ t('learn.performance') }}</h2>
        @if (s.status === 'loading') {
          <ui-skeleton height="72px" radius="var(--radius-md)" />
        } @else if (!(s.data.total?.attempts ?? 0)) {
          <p class="muted">{{ t('learn.noAttempts') }}</p>
        } @else {
          <app-learn-stats [tally]="tally()!" />
          <p class="muted small">
            {{ t('learn.perfLine', { b: i18n.number(s.data.bookmarked ?? 0), w: i18n.number(s.data.frequentlyWrong ?? 0) }) }}
          </p>
          @if (s.data.weakTopics?.length) {
            <h3>{{ t('learn.weakTopics') }}</h3>
            <ul class="tags">
              @for (w of s.data.weakTopics; track w.topicId) {
                <li lang="en">{{ w.name || w.topicId }}</li>
              }
            </ul>
          }
          @if (s.data.subjects?.length) {
            <ul class="rows">
              @for (r of s.data.subjects; track r.subjectId ?? r.name) {
                <li>
                  <span lang="en">{{ r.name || r.subjectId }}</span>
                  <span class="num">{{ pct(r) }} · {{ i18n.number(r.correct ?? 0) }}/{{ i18n.number(r.attempts ?? 0) }}</span>
                </li>
              }
            </ul>
          }
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .card {
      display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    h2 { margin: 0; font-size: var(--fs-lg); }
    h3 { margin: var(--space-2) 0 0; font-size: var(--fs-sm); }
    p { margin: 0; }
    .small { font-size: var(--fs-sm); }
    .tags { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .tags li {
      padding: var(--space-1) var(--space-3); font-size: var(--fs-sm);
      color: var(--color-danger-ink); background: var(--color-danger-soft); border-radius: var(--radius-full);
    }
    .rows { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
    .rows li {
      display: flex; justify-content: space-between; gap: var(--space-3); padding: var(--space-2) 0;
      border-top: 1px solid var(--color-border); overflow-wrap: anywhere;
    }
    .num { flex-shrink: 0; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
  `,
})
export class LearnPerformanceCard {
  private readonly api = inject(LearnApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly examId = input.required<string>();

  protected readonly perf = loader(this.examId, (id) => this.api.performance(id));
  protected readonly tally = computed(() => {
    const s = this.perf.state();
    return s.status === 'ok' ? performanceTally(s.data) : null;
  });

  protected pct(r: LearnStatRow): string {
    const a = r.attempts ?? 0;
    return a ? this.i18n.number((r.correct ?? 0) / a, { style: 'percent', maximumFractionDigits: 0 }) : '—';
  }
}
