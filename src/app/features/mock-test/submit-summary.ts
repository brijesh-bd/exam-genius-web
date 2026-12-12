import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output, viewChild } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { SectionSummary } from './mock-logic';

/** Before submit: every section's question counts, then Submit or back to the test. */
@Component({
  selector: 'app-submit-summary',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg aria-labelledby="submit-title" (close)="cancelled.emit()">
      <h2 id="submit-title">{{ t('mock.confirmTitle') }}</h2>
      @if (clock()) {
        <p class="muted">{{ t('mock.timeLeft', { t: clock() }) }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('mock.section') }}</th>
              <th scope="col">{{ t('mock.total') }}</th>
              <th scope="col">{{ t('mock.stAnswered') }}</th>
              <th scope="col">{{ t('mock.stNotAnswered') }}</th>
              <th scope="col">{{ t('mock.stMarked') }}</th>
              <th scope="col">{{ t('mock.stAnsweredMarked') }}</th>
              <th scope="col">{{ t('mock.stNotVisited') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track $index) {
              <tr>
                <th scope="row">{{ r.name ?? title() }}</th>
                <td>{{ n(r.total) }}</td>
                <td>{{ n(r.counts.answered) }}</td>
                <td>{{ n(r.counts.notAnswered) }}</td>
                <td>{{ n(r.counts.marked) }}</td>
                <td>{{ n(r.counts.answeredMarked) }}</td>
                <td>{{ n(r.counts.notVisited) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">{{ t('mock.markedCount') }}</p>
      <div class="row">
        <ui-button variant="secondary" (click)="dlg.close()">{{ t('practice.keep') }}</ui-button>
        <ui-button (click)="confirmed.emit()">{{ t('mock.submitTest') }}</ui-button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(760px, calc(100vw - 2 * var(--space-4))); max-height: calc(100dvh - 2 * var(--space-4)); padding: var(--space-5);
      color: var(--color-text); background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-lg);
    }
    dialog::backdrop { background: var(--color-scrim); }
    h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    p { margin: 0 0 var(--space-3); font-size: var(--fs-sm); }
    .table-wrap { margin-bottom: var(--space-3); overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
    th, td { padding: var(--space-2) var(--space-3); text-align: center; border: 1px solid var(--color-border); }
    thead th { font-size: var(--fs-xs); background: var(--color-bg); }
    tbody th { text-align: start; min-width: 110px; }
    .row { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); }
  `,
})
export class SubmitSummary {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly n = (v: number) => this.i18n.number(v);

  readonly open = input(false);
  readonly rows = input.required<SectionSummary[]>();
  /** Row name of a test without sections. */
  readonly title = input('');
  readonly clock = input('');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      if (this.open() && !d.open) d.showModal();
      else if (!this.open() && d.open) d.close();
    });
  }
}
