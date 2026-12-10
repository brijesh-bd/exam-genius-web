import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../core/ui/toast.service';

/** Renders the current toast (polite live region). Place once in the app shell. */
@Component({
  selector: 'ui-toast-host',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region" role="status" aria-live="polite">
      @if (toasts.current(); as t) {
        <p class="toast">
          <span>{{ t.text }}</span>
          @if (t.action) {
            <span aria-hidden="true">·</span>
            <a [routerLink]="t.action.link" (click)="toasts.dismiss()">{{ t.action.label }}</a>
          }
        </p>
      }
    </div>
  `,
  styles: `
    .region {
      position: fixed; inset-inline: var(--space-4); bottom: calc(80px + env(safe-area-inset-bottom));
      z-index: var(--z-toast); display: flex; justify-content: center; pointer-events: none;
    }
    @media (min-width: 960px) { .region { bottom: var(--space-6); } }
    .toast {
      display: inline-flex; gap: var(--space-2); align-items: center; max-width: 480px; margin: 0;
      padding: var(--space-3) var(--space-4); font-size: var(--fs-sm); color: var(--color-surface);
      background: var(--color-text); border-radius: var(--radius-md); box-shadow: var(--shadow-md); pointer-events: auto;
    }
    a { display: inline-flex; align-items: center; min-height: 32px; font-weight: 600; color: inherit; text-decoration: underline; }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}
