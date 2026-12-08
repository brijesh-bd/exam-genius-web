import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { RevisionApi } from '../../core/api/revision.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

/**
 * /revision/saved[?category=…&saved=1] — My Library → Quick Revision: the
 * chapters this student opened, per exam category; bookmarked only on request.
 */
@Component({
  selector: 'app-revision-library',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-library.html',
  styleUrl: './revision-library.scss',
})
export class RevisionLibraryPage {
  private readonly api = inject(RevisionApi);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly category = input<string>();
  readonly saved = input<string>();

  private readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: null });
  protected readonly summary = loader(computed(() => true), () => this.api.librarySummary());

  /** Categories with something saved, named from the catalog. */
  protected readonly cats = computed(() => {
    const s = this.summary.state();
    if (s.status !== 'ok') return [];
    const all = this.categories() ?? [];
    return s.data
      .filter((c) => c.count > 0)
      .map((c) => {
        const cat = all.find((x) => x.id === c.category);
        return { id: c.category, count: c.count, name: cat ? categoryName(cat, this.t) : c.category };
      });
  });

  /** The query param, else the category of the exam chosen at sign-up, else the first with items. */
  protected readonly categoryId = computed(() => {
    if (this.category()) return this.category()!;
    const cats = this.cats();
    const target = this.auth.user()?.targetExamId;
    const mine = this.categories()?.find((c) => c.exams.some((e) => e.id === target))?.id;
    return cats.find((c) => c.id === mine)?.id ?? cats[0]?.id ?? '';
  });
  /** Bookmarks were removed from the web app: an old ?saved=1 link shows everything. */
  protected readonly savedOnly = computed(() => false);

  private readonly key = computed(() => (this.categoryId() ? { category: this.categoryId(), saved: this.savedOnly() } : null));
  protected readonly list = loader(this.key, (k) => this.api.library(k.category, k.saved));

  protected setFilter(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected date(iso: string | null): string {
    return iso ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso)) : '';
  }
}
