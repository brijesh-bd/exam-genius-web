import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { Button } from './button';
import { ConfirmText } from './confirm.service';

/** Yes / No question in a modal <dialog> (opened by ConfirmService). Escape = No. */
@Component({
  selector: 'ui-confirm-dialog',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg aria-labelledby="confirm-dlg-title" aria-describedby="confirm-dlg-text" (cancel)="$event.preventDefault(); answer.emit(false)">
      <h2 id="confirm-dlg-title">{{ text().title }}</h2>
      <p id="confirm-dlg-text">{{ text().body }}</p>
      <div class="row">
        <ui-button (click)="answer.emit(false)">{{ text().no }}</ui-button>
        <ui-button variant="secondary" (click)="answer.emit(true)">{{ text().yes }}</ui-button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100vw - 2 * var(--space-4))); padding: var(--space-6); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg);
    }
    dialog::backdrop { background: var(--color-scrim); }
    h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    p { margin: 0 0 var(--space-5); color: var(--color-text-muted); }
    .row { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); }
  `,
})
export class ConfirmDialog {
  readonly text = input.required<ConfirmText>();
  readonly answer = output<boolean>();
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    afterNextRender(() => this.dlg().nativeElement.showModal());
  }
}
