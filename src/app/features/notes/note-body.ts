import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { Markdown } from '../../shared/markdown';
import { Icon } from '../../shared/ui/icon';

/**
 * The text of a note, everywhere it is shown: Study Notes, Quick Revision,
 * Library (full pages), the exam page's reader pane and the admin preview.
 * Text starts at the left edge of its card at a readable line length; a wide
 * diagram (drawn by the Markdown renderer) may use the whole card.
 */
@Component({
  selector: 'app-note-body',
  imports: [Markdown, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (fallback()) {
      <p class="fallback"><ui-icon name="languages" [size]="16" />{{ t('content.fallbackLang') }}</p>
    }
    <article [class.card]="card()" [lang]="lang()">
      <app-md [text]="text()" [headingBase]="headingBase()" />
    </article>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-4); min-width: 0; }
    .fallback { display: flex; gap: var(--space-2); align-items: center; margin: 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
    article { min-width: 0; }
    .card {
      padding: clamp(var(--space-4), 3vw, var(--space-6));
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    app-md { --md-measure: 78ch; line-height: 1.7; }
  `,
})
export class NoteBody {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** Markdown of the note. */
  readonly text = input.required<string>();
  /** Language the note is written in. */
  readonly lang = input<'en' | 'hi'>('en');
  /** The asked language was missing and this one is shown instead. */
  readonly fallback = input(false);
  /** Own card around the text (false: the note already sits in one). */
  readonly card = input(true);
  /** Level of the heading the note sits under. */
  readonly headingBase = input(1);
}
