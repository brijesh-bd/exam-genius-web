import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryIcon, categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { filterByName } from '../../shared/search';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

/** /exams/:category — exam cards of one category. */
@Component({
  selector: 'app-category-exams',
  imports: [RouterLink, Breadcrumbs, Icon, SearchBox, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './category-exams.html',
  styleUrl: './catalog-pages.scss',
})
export class CategoryExams {
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** Route param. */
  readonly category = input.required<string>();

  protected readonly cat = loader(this.category, (id) =>
    this.catalog.categories().pipe(map((cats) => cats.find((c) => c.id === id) ?? null)),
  );
  protected readonly query = signal('');
  protected readonly icon = computed(() => categoryIcon(this.category()));

  protected readonly title = computed(() => {
    const s = this.cat.state();
    return s.status === 'ok' && s.data ? categoryName(s.data, this.t) : '';
  });

  protected readonly exams = computed(() => {
    const s = this.cat.state();
    return s.status === 'ok' && s.data ? filterByName(s.data.exams, this.query()) : [];
  });

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.home'), link: '/' },
    { label: this.title() || '…' },
  ]);
}
