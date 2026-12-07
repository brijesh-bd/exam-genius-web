import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { QuestionVisual } from '../../core/api/api.models';

interface Table {
  title: string | null;
  headers: string[];
  rows: string[][];
}

const cell = (v: unknown): string => (v == null ? '' : typeof v === 'object' ? '' : String(v));

/**
 * Turns the question's chart/table data into a plain table. Handles
 * {headers, rows}, {columns, rows} and {data: [{…}]}; anything else is not shown.
 */
export function toTable(v: QuestionVisual | undefined | null): Table | null {
  if (!v || typeof v !== 'object') return null;
  const title = typeof v['title'] === 'string' ? (v['title'] as string) : null;
  const headers = (v['headers'] ?? v['columns']) as unknown;
  const rows = v['rows'] as unknown;
  if (Array.isArray(headers) && Array.isArray(rows)) {
    return {
      title,
      headers: headers.map(cell),
      rows: rows.filter(Array.isArray).map((r: unknown[]) => r.map(cell)),
    };
  }
  const data = (v['data'] ?? v['series']) as unknown;
  if (Array.isArray(data) && data.length && typeof data[0] === 'object' && data[0]) {
    const keys = Object.keys(data[0] as object);
    return {
      title,
      headers: keys,
      rows: data.map((d) => keys.map((k) => cell((d as Record<string, unknown>)[k]))),
    };
  }
  return null;
}

/** Data table shown with a question (rendered as text, never HTML). */
@Component({
  selector: 'app-question-visual',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (table(); as tb) {
      <figure>
        <figcaption>{{ tb.title || label() }}</figcaption>
        <div class="scroll" tabindex="0" [attr.aria-label]="tb.title || label()">
          <table>
            <thead><tr>@for (h of tb.headers; track $index) { <th scope="col">{{ h }}</th> }</tr></thead>
            <tbody>
              @for (r of tb.rows; track $index) {
                <tr>@for (c of r; track $index) { <td>{{ c }}</td> }</tr>
              }
            </tbody>
          </table>
        </div>
      </figure>
    }
  `,
  styles: `
    figure { margin: 0; }
    figcaption { margin-bottom: var(--space-2); font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted); }
    .scroll { max-width: 100%; overflow-x: auto; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
    th, td { padding: var(--space-2) var(--space-3); text-align: start; white-space: nowrap; border-bottom: 1px solid var(--color-border); }
    th { background: var(--color-bg); font-weight: 600; }
    tr:last-child td { border-bottom: 0; }
  `,
})
export class QuestionVisualView {
  readonly visual = input<QuestionVisual | undefined | null>(null);
  readonly label = input('');
  protected readonly table = computed(() => toTable(this.visual()));
}
