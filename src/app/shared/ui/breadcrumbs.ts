import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

export interface Crumb {
  label: string;
  /** Router link; the last crumb (current page) has none. */
  link?: string | readonly string[];
  queryParams?: Record<string, string>;
  /** Set for API names that are English-only. */
  lang?: 'en' | 'hi';
}

/** Home › Railway › RRB NTPC › Maths. Each step is a real link (browser Back works). */
@Component({
  selector: 'ui-breadcrumbs',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [attr.aria-label]="label()">
      <ol>
        @for (c of items(); track $index; let last = $last) {
          <li>
            @if (c.link && !last) {
              <a [routerLink]="c.link" [queryParams]="c.queryParams" [attr.lang]="c.lang ?? null">{{ c.label }}</a>
              <ui-icon class="sep" name="chevronRight" [size]="14" />
            } @else {
              <span aria-current="page" [attr.lang]="c.lang ?? null">{{ c.label }}</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--space-1); margin: 0; padding: 0; list-style: none; font-size: var(--fs-sm); }
    li { display: inline-flex; align-items: center; gap: var(--space-1); min-width: 0; }
    a, span { overflow-wrap: anywhere; }
    a {
      display: inline-flex; align-items: center; min-height: 44px;
      color: var(--color-text-muted); text-decoration: none; border-radius: var(--radius-sm);
    }
    a:hover { color: var(--color-primary); text-decoration: underline; }
    span { color: var(--color-text); font-weight: 600; padding-block: var(--space-3); }
    .sep { color: var(--color-text-subtle); }
  `,
})
export class Breadcrumbs {
  readonly items = input.required<readonly Crumb[]>();
  readonly label = input('Breadcrumb');
}
