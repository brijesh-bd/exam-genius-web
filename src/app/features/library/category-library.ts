import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { LIBRARY_DIFFICULTIES, LibraryFilter, LibrarySet } from '../../core/api/library.models';
import { LibraryApi } from '../../core/api/library.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { rememberResultLanguage } from '../mock-test/mock-logic';
import { LibrarySetCard } from './library-set-card';
import {
  appendPage,
  facetOptions,
  filterActive,
  filterFromQuery,
  filterToQuery,
  isMockSet,
  withExam,
  withSubject,
} from './library-logic';

/**
 * /library/:category — one category's sets (e.g. Banking only): search,
 * filters (exam, subject, topic, difficulty, language, date), sort, and
 * set cards with Review / Practice again / History / Delete.
 * Filters live in the URL, so Back and reload keep them.
 */
@Component({
  selector: 'app-category-library',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, LibrarySetCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './category-library.html',
  styleUrl: './category-library.scss',
})
export class CategoryLibraryPage {
  private readonly api = inject(LibraryApi);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly difficulties = LIBRARY_DIFFICULTIES;

  readonly category = input.required<string>();
  // Query params.
  readonly exam = input<string>();
  readonly subject = input<string>();
  readonly topic = input<string>();
  readonly level = input<string>();
  readonly lang = input<string>();
  readonly days = input<string>();
  readonly q = input<string>();
  readonly sort = input<string>();

  protected readonly filter = computed<LibraryFilter>(() =>
    filterFromQuery({
      exam: this.exam(),
      subject: this.subject(),
      topic: this.topic(),
      level: this.level(),
      lang: this.lang(),
      days: this.days(),
      q: this.q(),
      sort: this.sort(),
    }),
  );
  protected readonly active = computed(() => filterActive(this.filter()));

  private readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly catLabel = computed(() => {
    const c = this.cats().find((x) => x.id === this.category());
    return c ? categoryName(c, this.t) : this.category();
  });
  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.home'), link: '/' },
    { label: this.t('nav.library'), link: '/library' },
    { label: this.t('library.catTitle', { cat: this.catLabel() }) },
  ]);

  protected readonly facets = loader(this.category, (c) => this.api.facets(c).pipe(catchError(() => of(null))));
  protected readonly facetData = computed(() => {
    const s = this.facets.state();
    return s.status === 'ok' ? s.data : null;
  });
  protected readonly options = computed(() => facetOptions(this.facetData(), this.filter()));

  /** First page for the current filter; later pages are appended below. */
  private readonly key = computed(() => ({ category: this.category(), filter: this.filter() }));
  protected readonly first = loader(this.key, (k) => this.api.sets(k.category, k.filter, 1));

  protected readonly items = signal<LibrarySet[]>([]);
  protected readonly total = signal(0);
  private page = 1;
  private pageSize = 20;
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal<string | null>(null);
  protected readonly hasMore = computed(() => this.items().length < this.total());

  protected readonly toast = signal<string | null>(null);
  protected readonly startingId = signal<string | null>(null);
  protected readonly searchText = signal('');
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const s = this.first.state();
      if (s.status !== 'ok') return;
      this.items.set(s.data.items);
      this.total.set(s.data.total);
      this.page = s.data.page;
      this.pageSize = s.data.pageSize || 20;
      this.moreError.set(null);
    });
    effect(() => this.searchText.set(this.q() ?? ''));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  protected set(f: LibraryFilter): void {
    void this.router.navigate([], { queryParams: filterToQuery(f), queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setExam(v: string): void {
    this.set(withExam(this.filter(), v || undefined));
  }

  protected setSubject(v: string): void {
    this.set(withSubject(this.filter(), v || undefined));
  }

  protected setField(field: 'topicId' | 'difficulty' | 'language', v: string): void {
    this.set({ ...this.filter(), [field]: v || undefined });
  }

  protected setDays(v: string): void {
    const n = Number(v);
    this.set({ ...this.filter(), days: n === 7 || n === 30 ? n : undefined });
  }

  protected setSort(v: string): void {
    this.set({ ...this.filter(), sort: v === 'oldest' ? 'oldest' : 'latest' });
  }

  protected onSearch(text: string): void {
    this.searchText.set(text);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.set({ ...this.filter(), q: text }), 350);
  }

  protected clearAll(): void {
    this.searchText.set('');
    this.set({ sort: this.filter().sort });
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.moreError.set(null);
    this.api.sets(this.category(), this.filter(), this.page + 1).subscribe({
      next: (p) => {
        this.loadingMore.set(false);
        this.items.update((cur) => appendPage(cur, p.items));
        this.total.set(p.total);
        this.page = p.page;
      },
      error: (e: unknown) => {
        this.loadingMore.set(false);
        this.moreError.set(this.i18n.apiError(e));
      },
    });
  }

  /** Answers and explanations of the latest attempt; never before the set was attempted. */
  protected review(s: LibrarySet): void {
    const id = s.stats?.latestResultId;
    if (!(s.stats?.attempts ?? 0) || !id) {
      this.flash(this.t('library.attemptFirst'));
      return;
    }
    this.openResult(s, id);
  }

  protected openResult(s: LibrarySet, resultId: string): void {
    rememberResultLanguage(resultId, s.language ?? 'en');
    void this.router.navigate(['/mock-tests/result', resultId]);
  }

  /** Mock tests restart in the exam screen; practice sets in the practice runner. */
  protected again(s: LibrarySet): void {
    if (!isMockSet(s)) {
      void this.router.navigate(['/library/practice', s.id], {
        queryParams: { lang: s.language ?? 'en', category: s.category },
        state: { title: this.titleOf(s), fresh: true },
      });
      return;
    }
    if (this.startingId()) return;
    this.startingId.set(s.id);
    this.api.start(s.id).subscribe({
      next: (session) => {
        this.startingId.set(null);
        void this.router.navigate(['/mock-tests/exam', session.sessionId]);
      },
      error: (e: unknown) => {
        this.startingId.set(null);
        this.flash(this.i18n.apiError(e));
      },
    });
  }

  /** Removed from the list only after the server confirmed. */
  protected remove(s: LibrarySet): void {
    this.api.delete(s.id).subscribe({
      next: () => {
        this.items.update((cur) => cur.filter((x) => x.id !== s.id));
        this.total.update((n) => Math.max(0, n - 1));
        this.facets.reload();
        this.flash(this.t('library.deleted'));
      },
      error: () => this.flash(this.t('library.deleteFailed')),
    });
  }

  protected titleOf(s: LibrarySet): string {
    return [s.examName, s.subjects.map((x) => x.name).join(', ')].filter(Boolean).join(' · ');
  }

  protected diffKey(d: string): I18nKey {
    return `library.diff.${d}` as I18nKey;
  }

  private flash(text: string): void {
    this.toast.set(text);
    setTimeout(() => {
      if (this.toast() === text) this.toast.set(null);
    }, 4000);
  }
}
