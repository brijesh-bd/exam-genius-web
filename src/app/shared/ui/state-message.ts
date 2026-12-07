import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from './button';
import { Icon, IconName } from './icon';

/**
 * Empty / error / info state: icon, title, optional text and actions.
 * `retryLabel` adds a Retry button that emits `retry`. Error variant is
 * announced (role=alert).
 */
@Component({
  selector: 'ui-state',
  imports: [Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'variant()', '[attr.role]': 'variant() === "error" ? "alert" : null' },
  template: `
    <span class="icon"><ui-icon [name]="icon()" [size]="28" /></span>
    <h2 class="title">{{ title() }}</h2>
    @if (text()) {
      <p class="text">{{ text() }}</p>
    }
    <div class="actions">
      @if (retryLabel()) {
        <ui-button variant="secondary" (click)="retry.emit()">{{ retryLabel() }}</ui-button>
      }
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; align-items: center; gap: var(--space-2);
      padding: var(--space-8) var(--space-4); text-align: center;
      background: var(--color-surface); border: 1px dashed var(--color-border-strong); border-radius: var(--radius-lg);
    }
    .icon {
      display: grid; place-items: center; width: 56px; height: 56px; margin-bottom: var(--space-2);
      color: var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-full);
    }
    :host(.error) { border-style: solid; }
    :host(.error) .icon { color: var(--color-danger); background: var(--color-danger-soft); }
    .title { margin: 0; font-size: var(--fs-lg); font-weight: 600; }
    .text { margin: 0; max-width: 46ch; color: var(--color-text-muted); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); margin-top: var(--space-3); }
    .actions:empty { display: none; }
  `,
})
export class StateMessage {
  readonly variant = input<'empty' | 'error' | 'info'>('empty');
  readonly icon = input<IconName>('layers');
  readonly title = input.required<string>();
  readonly text = input('');
  readonly retryLabel = input('');
  readonly retry = output<void>();
}
