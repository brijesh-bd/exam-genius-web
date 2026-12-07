import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { CBT_STATUSES, CbtStatus } from './mock-logic';

export interface PaletteGroup {
  name: string | null;
  items: { id: string; index: number; status: CbtStatus; locked: boolean }[];
}

const STATUS_KEYS: Record<CbtStatus, I18nKey> = {
  answered: 'mock.stAnswered',
  notAnswered: 'mock.stNotAnswered',
  notVisited: 'mock.stNotVisited',
  marked: 'mock.stMarked',
  answeredMarked: 'mock.stAnsweredMarked',
};

/**
 * Exam-style question palette: numbered buttons in the real CBT colours,
 * a legend with counts, grouped by section. Presentational only.
 */
@Component({
  selector: 'app-question-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="legend">
      @for (s of statuses; track s) {
        <li><span class="sw" [class]="s" aria-hidden="true">{{ counts()[s] }}</span>{{ t(keys[s]) }}</li>
      }
    </ul>
    @for (g of groups(); track $index) {
      <section class="group">
        @if (g.name) {
          <h3 lang="en">{{ g.name }}</h3>
        }
        <div class="grid">
          @for (q of g.items; track q.id) {
            <button type="button" class="pal" [class]="q.status" [class.current]="q.index === current()"
                    [disabled]="q.locked" [attr.aria-current]="q.index === current() ? 'step' : null"
                    [attr.aria-label]="t('mock.goToQ', { i: q.index + 1, state: t(keys[q.status]) })"
                    (click)="go.emit(q.index)">
              {{ q.index + 1 }}
            </button>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-4); }
    .legend {
      display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2) var(--space-3);
      margin: 0; padding: 0; list-style: none; font-size: var(--fs-xs); color: var(--color-text-muted);
    }
    .legend li { display: flex; align-items: center; gap: var(--space-2); }
    .sw {
      display: inline-grid; place-items: center; flex-shrink: 0; min-width: 28px; height: 28px; padding: 0 var(--space-1);
      font-size: var(--fs-xs); font-weight: 700; border: 1px solid transparent; border-radius: var(--radius-sm);
    }
    .group h3 { margin: 0 0 var(--space-2); font-size: var(--fs-sm); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: var(--space-2); }
    .pal {
      height: 44px; font: inherit; font-size: var(--fs-sm); font-weight: 700; font-variant-numeric: tabular-nums;
      border: 1px solid transparent; border-radius: var(--radius-sm); cursor: pointer;
    }
    .pal:disabled { cursor: not-allowed; opacity: 0.45; }
    .pal.current { outline: 3px solid var(--color-text); outline-offset: 2px; }
    /* Real-exam colours; shapes differ too, so colour is never the only cue. */
    .notVisited { color: var(--color-text-muted); background: var(--color-surface); border-color: var(--color-border-strong); }
    .notAnswered { color: var(--color-danger-ink); background: var(--color-danger-soft); border-color: var(--color-danger); border-radius: var(--radius-sm) var(--radius-sm) var(--radius-lg) var(--radius-lg); }
    .answered { color: var(--color-success-ink); background: var(--color-success-soft); border-color: var(--color-success); border-radius: var(--radius-lg) var(--radius-lg) var(--radius-sm) var(--radius-sm); }
    .marked { color: var(--color-on-primary); background: var(--color-primary); border-radius: var(--radius-full); }
    .answeredMarked { color: var(--color-on-primary); background: var(--color-primary); border-radius: var(--radius-full); box-shadow: inset 0 -4px 0 var(--color-success); }
  `,
})
export class QuestionPalette {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly statuses = CBT_STATUSES;
  protected readonly keys = STATUS_KEYS;

  readonly groups = input.required<PaletteGroup[]>();
  readonly counts = input.required<Record<CbtStatus, number>>();
  readonly current = input(0);
  readonly go = output<number>();
}
