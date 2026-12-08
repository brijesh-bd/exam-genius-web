import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryIcon, categoryLine, categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

type Tint = 'violet' | 'amber' | 'sky' | 'green';

/** Card colour per exam category (dashboard design). */
const CATEGORY_TINT: Record<string, Tint> = { railway: 'violet', ssc: 'amber', banking: 'sky' };

/**
 * The category cards (SSC, Railway, Banking) from GET /exams.
 */
@Component({
  selector: 'app-category-cards',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = cats.state();
    @if (s.status === 'loading') {
      <div class="grid" aria-busy="true">
        @for (k of [1, 2, 3]; track k) {
          <ui-skeleton height="132px" radius="var(--radius-lg)" />
        }
      </div>
    } @else if (s.status === 'error') {
      <ui-state variant="error" icon="alert" [title]="t('common.loadError')" [retryLabel]="t('common.retry')"
                (retry)="cats.reload()" />
    } @else if (!s.data.length) {
      <ui-state icon="graduation" [title]="t('category.empty')" />
    } @else {
      <ul class="grid">
        @for (c of s.data; track c.id) {
          <li>
            <a class="card" [attr.data-tint]="tint(c.id)" [routerLink]="['/exams', c.id]">
              <span class="icon"><ui-icon [name]="icon(c.id)" [size]="28" /></span>
              <span class="text">
                <strong>{{ name(c) }}</strong>
                <span class="line" lang="en">{{ line(c) }}</span>
                <span class="count">{{ t('cat.examCount', { n: i18n.number(c.exams.length) }) }}</span>
              </span>
              <ui-icon class="chev" name="chevronRight" />
              <ui-icon class="watermark" [name]="icon(c.id)" [size]="96" />
            </a>
          </li>
        }
      </ul>
    }
  `,
  styleUrl: './category-cards.scss',
})
export class CategoryCards {
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected tint(id: string): Tint {
    return CATEGORY_TINT[id] ?? 'violet';
  }
  protected readonly cats = loader(signal(true), () => this.catalog.categories());
  protected readonly icon = categoryIcon;
  protected readonly line = categoryLine;
  protected name(c: { id: string; name: string }): string {
    return categoryName(c, this.t);
  }
}
