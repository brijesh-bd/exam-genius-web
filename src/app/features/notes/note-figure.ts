import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { NoteFigure } from './notes-logic';

/** One note figure as text: a data table, a formula with its variables, or labelled steps. */
@Component({
  selector: 'app-note-figure',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = figure();
    <figure [lang]="lang()">
      @if (f.title) {
        <figcaption class="title">{{ f.title }}</figcaption>
      }
      @switch (f.kind) {
        @case ('table') {
          <div class="scroll" tabindex="0" [attr.aria-label]="f.title || t('notes.figure')">
            <table>
              <thead><tr>@for (h of f.headers; track $index) { <th scope="col">{{ h }}</th> }</tr></thead>
              <tbody>
                @for (r of f.rows; track $index) {
                  <tr>@for (c of r; track $index) { <td>{{ c }}</td> }</tr>
                }
              </tbody>
            </table>
          </div>
        }
        @case ('formula') {
          <p class="formula">{{ f.expression }}</p>
          @if (f.variables.length) {
            <dl class="vars">
              @for (v of f.variables; track $index) {
                <div><dt>{{ v.symbol }}</dt><dd>{{ v.meaning }}@if (v.unit) { ({{ v.unit }}) }</dd></div>
              }
            </dl>
          }
        }
        @case ('steps') {
          <ol class="steps" [class.flow]="f.flow">
            @for (n of f.nodes; track $index) {
              <li><strong>{{ n.label }}</strong>@if (n.description) { <span> — {{ n.description }}</span> }</li>
            }
          </ol>
          @if (f.links.length) {
            <ul class="links" [attr.aria-label]="t('notes.links')">
              @for (l of f.links; track $index) {
                <li>{{ l.from }} <span aria-hidden="true">→</span><span class="visually-hidden">{{ t('notes.leadsTo') }}</span> {{ l.to }}@if (l.label) { <span class="muted"> ({{ l.label }})</span> }</li>
              }
            </ul>
          }
        }
      }
      @if (f.caption) {
        <p class="caption">{{ f.caption }}</p>
      }
    </figure>
  `,
  styles: `
    figure { margin: 0; padding: var(--space-4); background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .title { margin-bottom: var(--space-3); font-size: var(--fs-sm); font-weight: 700; }
    .scroll { max-width: 100%; overflow-x: auto; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
    table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
    th, td { padding: var(--space-2) var(--space-3); text-align: start; vertical-align: top; border-bottom: 1px solid var(--color-border); }
    th { font-weight: 600; background: var(--color-bg); }
    tr:last-child td { border-bottom: 0; }
    .formula {
      margin: 0; padding: var(--space-3); overflow-x: auto; white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: var(--fs-lg); font-weight: 600;
      text-align: center; background: var(--color-surface); border-radius: var(--radius-sm);
    }
    .vars { display: grid; gap: var(--space-1); margin: var(--space-3) 0 0; font-size: var(--fs-sm); }
    .vars div { display: flex; gap: var(--space-2); }
    .vars dt { min-width: 2.5em; font-weight: 700; font-family: ui-monospace, Menlo, Consolas, monospace; }
    .vars dd { margin: 0; color: var(--color-text-muted); }
    .steps { margin: 0; padding-inline-start: 1.4em; line-height: var(--lh-body); }
    .steps li + li { margin-top: var(--space-2); }
    .steps span { color: var(--color-text-muted); }
    .links { margin: var(--space-3) 0 0; padding-inline-start: 1.2em; font-size: var(--fs-sm); line-height: var(--lh-body); }
    .muted { color: var(--color-text-muted); }
    .caption { margin: var(--space-3) 0 0; font-size: var(--fs-sm); color: var(--color-text-muted); line-height: var(--lh-body); }
  `,
})
export class NoteFigureView {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  readonly figure = input.required<NoteFigure>();
  readonly lang = input<'en' | 'hi'>('en');
}
