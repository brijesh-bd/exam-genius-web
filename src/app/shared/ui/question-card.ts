import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Question header + text; options and extras are projected below. */
@Component({
  selector: 'question-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card">
      @if (meta()) {
        <p class="meta">{{ meta() }}</p>
      }
      <p class="q">{{ question() }}</p>
      <div class="options"><ng-content /></div>
      <ng-content select="[card-footer]" />
    </article>
  `,
  styles: `
    .card {
      display: flex; flex-direction: column; gap: var(--space-3);
      padding: var(--space-5); color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .meta { margin: 0; font-size: var(--fs-xs); font-weight: 600; color: var(--color-primary); text-transform: uppercase; letter-spacing: 0.04em; }
    .q { margin: 0; font-size: var(--fs-base); font-weight: 600; line-height: var(--lh-body); }
    .options { display: flex; flex-direction: column; gap: var(--space-2); }
  `,
})
export class QuestionCard {
  readonly question = input.required<string>();
  readonly meta = input('');
}
