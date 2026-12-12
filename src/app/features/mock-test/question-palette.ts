import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { CBT_STATUSES, CbtStatus } from './mock-logic';

export interface PaletteItem {
  id: string;
  /** Index in the whole test. */
  index: number;
  /** Number shown (starts at 1 in every section). */
  n: number;
  status: CbtStatus;
}

const STATUS_KEYS: Record<CbtStatus, I18nKey> = {
  answered: 'mock.stAnswered',
  notAnswered: 'mock.stNotAnswered',
  notVisited: 'mock.stNotVisited',
  marked: 'mock.stMarked',
  answeredMarked: 'mock.stAnsweredMarked',
};

/**
 * Question palette of the open section, in the real CBT colours: a legend with
 * live counts, then a button per question. Presentational only.
 */
@Component({
  selector: 'app-question-palette',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="legend">
      @for (s of statuses; track s) {
        <li>
          <span class="sw" [class]="s">{{ counts()[s] }}@if (s === 'answeredMarked') { <ui-icon class="tick" name="check" [size]="10" /> }</span>{{ t(keys[s]) }}
        </li>
      }
    </ul>
    <div class="grid">
      @for (q of items(); track q.id) {
        <button type="button" class="sw" [class]="q.status" [class.current]="q.index === current()"
                [attr.aria-current]="q.index === current() ? 'step' : null"
                [attr.aria-label]="t('mock.goToQ', { i: q.n, state: t(keys[q.status]) })" (click)="go.emit(q.index)">
          {{ q.n }}@if (q.status === 'answeredMarked') { <ui-icon class="tick" name="check" [size]="10" /> }
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-4); }
    .legend {
      display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2) var(--space-3); margin: 0; padding: 0 0 var(--space-3);
      list-style: none; font-size: var(--fs-xs); border-bottom: 1px solid var(--color-border);
    }
    .legend li { display: flex; align-items: center; gap: var(--space-2); }
    .legend .sw { width: 32px; height: 32px; flex-shrink: 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: var(--space-2); }
    .sw {
      position: relative; display: inline-grid; place-items: center; height: 44px; padding: 0;
      font: inherit; font-size: var(--fs-sm); font-weight: 700; font-variant-numeric: tabular-nums;
      color: var(--color-on-brand); border: 0; border-radius: var(--radius-sm);
    }
    button { cursor: pointer; }
    .current { outline: 3px solid var(--color-text); outline-offset: 2px; }
    /* Real-exam colours; the shapes differ too, so colour is never the only cue. */
    .notVisited { color: var(--color-text); background: var(--cbt-not-visited); }
    .notAnswered { background: var(--cbt-not-answered); border-radius: var(--radius-sm) var(--radius-sm) var(--radius-lg) var(--radius-lg); }
    .answered { background: var(--cbt-answered); border-radius: var(--radius-lg) var(--radius-lg) var(--radius-sm) var(--radius-sm); }
    .marked, .answeredMarked { background: var(--cbt-marked); border-radius: var(--radius-full); }
    .tick {
      position: absolute; right: -2px; bottom: -2px; padding: 3px;
      background: var(--cbt-answered); border-radius: var(--radius-full);
    }
  `,
})
export class QuestionPalette {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly statuses = CBT_STATUSES;
  protected readonly keys = STATUS_KEYS;

  /** Questions of the open section. */
  readonly items = input.required<PaletteItem[]>();
  readonly counts = input.required<Record<CbtStatus, number>>();
  readonly current = input(0);
  readonly go = output<number>();
}
