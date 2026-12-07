import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toParagraphs } from '../core/security/plain-text';

/** Renders untrusted AI text as plain text paragraphs. Never as HTML. */
@Component({
  selector: 'app-ai-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (p of paragraphs(); track $index) {
      <p>{{ p }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    p { white-space: pre-line; overflow-wrap: anywhere; margin: 0 0 0.75em; }
  `,
})
export class AiText {
  readonly text = input<unknown>('');
  protected readonly paragraphs = computed(() => toParagraphs(this.text()));
}
