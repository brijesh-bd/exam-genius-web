import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from './icon';

/** Search input with icon, clear button and a polite live result count. */
@Component({
  selector: 'ui-search-box',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="box" role="search">
      <label [for]="id()" class="visually-hidden">{{ label() }}</label>
      <ui-icon class="lead" name="search" />
      <input [id]="id()" type="search" [value]="value()" (input)="valueChange.emit($any($event.target).value)"
             [placeholder]="placeholder()" autocomplete="off" enterkeyhint="search" />
      @if (value()) {
        <button type="button" class="clear" [attr.aria-label]="clearLabel()" (click)="valueChange.emit('')">
          <ui-icon name="x" [size]="18" />
        </button>
      }
    </div>
    @if (value()) {
      <p class="visually-hidden" aria-live="polite">{{ resultText() }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    .box { position: relative; display: flex; align-items: center; }
    input {
      width: 100%; height: var(--control-h); appearance: none;
      padding: 0 calc(44px + var(--space-1)) 0 calc(var(--space-3) + 20px + var(--space-2));
      font: inherit; font-size: var(--fs-base); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border-strong); border-radius: var(--radius-md);
    }
    input::placeholder { color: var(--color-text-subtle); }
    input::-webkit-search-cancel-button { display: none; }
    input:focus { outline: none; border-color: var(--color-primary); box-shadow: 0 0 0 3px var(--color-primary-soft); }
    input:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 1px; }
    .lead { position: absolute; inset-inline-start: var(--space-3); color: var(--color-text-muted); pointer-events: none; }
    .clear {
      position: absolute; inset-inline-end: 2px; display: grid; place-items: center; width: 44px; height: 44px;
      color: var(--color-text-muted); background: none; border: 0; border-radius: var(--radius-md); cursor: pointer;
    }
  `,
})
export class SearchBox {
  readonly id = input('search');
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly clearLabel = input.required<string>();
  readonly value = input('');
  /** Screen-reader announcement while a query is active, e.g. "4 exams". */
  readonly resultText = input('');
  readonly valueChange = output<string>();
}
