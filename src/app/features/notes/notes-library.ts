import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { StudyNote } from '../../core/api/notes.models';
import { NotesApi } from '../../core/api/notes.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

export const NOTES_PAGE_SIZE = 20;

/**
 * /notes[?category=…&exam=…&saved=1] — the student's saved notes: filter by
 * category, exam and bookmarks, search, load more. Each note opens the reader.
 */
@Component({
  selector: 'app-notes-library',
  imports: [RouterLink, Button, Icon, SearchBox, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notes-library.html',
  styleUrl: './notes-library.scss',
})
export class NotesLibraryPage {
  private readonly api = inject(NotesApi);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  // Query params.
  readonly category = input<string>();
  readonly exam = input<string>();
  readonly saved = input<string>();

  protected readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: null });

  /** Category shown: the query param, else the category of the exam chosen at sign-up. */
  protected readonly categoryId = computed(() => {
    const cats = this.categories();
    if (this.category()) return this.category()!;
    const target = this.auth.user()?.targetExamId;
    return cats?.find((c) => c.exams.some((e) => e.id === target))?.id ?? cats?.[0]?.id ?? '';
  });
  protected readonly exams = computed(() => this.categories()?.find((c) => c.id === this.categoryId())?.exams ?? []);
  /** Bookmarks were removed from the web app: an old ?saved=1 link shows everything. */
  protected readonly savedOnly = computed(() => false);

  protected readonly query = signal('');
  private readonly q = toSignal(toObservable(this.query).pipe(debounceTime(300)), { initialValue: '' });

  /** More pages appended by "Load more" (page 1 comes from the loader). */
  protected readonly more = signal<StudyNote[]>([]);
  protected readonly nextPage = signal(2);
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal<unknown>(null);
  protected readonly hasMore = signal(false);

  private readonly key = computed(() =>
    this.categoryId()
      ? { category: this.categoryId(), examId: this.exam() || undefined, bookmarked: this.savedOnly() || undefined, q: this.q().trim() || undefined }
      : null,
  );
  protected readonly list = loader(this.key, (k) => this.api.list({ ...k, page: 1, pageSize: NOTES_PAGE_SIZE }));

  protected readonly items = computed(() => {
    const s = this.list.state();
    return s.status === 'ok' ? [...s.data.items, ...this.more()] : [];
  });
  protected readonly total = computed(() => {
    const s = this.list.state();
    return s.status === 'ok' ? s.data.total : 0;
  });
  protected readonly filtered = computed(() => !!(this.exam() || this.savedOnly() || this.q().trim()));

  constructor() {
    // New filters → start over.
    effect(() => {
      const s = this.list.state();
      untracked(() => {
        this.more.set([]);
        this.nextPage.set(2);
        this.moreError.set(null);
        this.hasMore.set(s.status === 'ok' && s.data.hasMore);
      });
    });
  }

  protected setFilter(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected pickCategory(id: string): void {
    this.setFilter({ category: id, exam: null });
  }

  protected loadMore(): void {
    const k = this.key();
    if (!k || this.loadingMore()) return;
    this.loadingMore.set(true);
    this.moreError.set(null);
    this.api.list({ ...k, page: this.nextPage(), pageSize: NOTES_PAGE_SIZE }).subscribe({
      next: (p) => {
        this.more.update((m) => [...m, ...p.items]);
        this.nextPage.update((n) => n + 1);
        this.hasMore.set(p.hasMore);
        this.loadingMore.set(false);
      },
      error: (e: unknown) => {
        this.moreError.set(e);
        this.loadingMore.set(false);
      },
    });
  }

  protected catLabel(c: { id: string; name: string }): string {
    return categoryName(c, this.t);
  }

  protected noteTitle(n: StudyNote): string {
    return n.unitName && n.parentTopicName ? `${n.parentTopicName}: ${n.unitName}` : n.topicName;
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }
}
