import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { LibrarySet } from '../../core/api/library.models';
import { LibraryApi } from '../../core/api/library.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryIcon, categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

/**
 * /library — My Learning Library: totals, one library per category, links to
 * saved notes and revision, recently generated sets. Categories never mix.
 */
@Component({
  selector: 'app-library-home',
  imports: [RouterLink, Breadcrumbs, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './library-home.html',
  styleUrl: './library-home.scss',
})
export class LibraryHomePage {
  private readonly api = inject(LibraryApi);
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly icon = categoryIcon;

  protected readonly summary = loader(computed(() => true), () => this.api.summary());
  private readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });

  protected readonly crumbs = computed<Crumb[]>(() => [{ label: this.t('nav.home'), link: '/' }, { label: this.t('nav.library') }]);

  /** Every catalog category (plus any only the library knows), with its counts. */
  protected readonly categories = computed(() => {
    const s = this.summary.state();
    if (s.status !== 'ok') return [];
    const known = this.cats().map((c) => ({ id: c.id, name: categoryName(c, this.t) }));
    const extra = s.data.categories
      .filter((c) => !known.some((k) => k.id === c.category))
      .map((c) => ({ id: c.category, name: c.category }));
    return [...known, ...extra].map((c) => {
      const n = s.data.categories.find((x) => x.category === c.id);
      return { ...c, sets: n?.sets ?? 0, questions: n?.questions ?? 0 };
    });
  });

  protected readonly stats = computed(() => {
    const s = this.summary.state();
    if (s.status !== 'ok') return [];
    const d = s.data;
    const items: { key: I18nKey; value: number; icon: 'library' | 'clipboard' | 'bookmark' | 'fileText' }[] = [
      { key: 'library.statSets', value: d.totalSets, icon: 'library' },
      { key: 'library.statQuestions', value: d.totalQuestions, icon: 'clipboard' },
      { key: 'library.statBookmarks', value: d.bookmarks ?? 0, icon: 'bookmark' },
      { key: 'library.statNotes', value: d.notes ?? 0, icon: 'fileText' },
    ];
    return items;
  });

  protected compact(n: number): string {
    return this.i18n.number(n, { notation: 'compact' });
  }

  protected setLine(s: LibrarySet): string {
    return [s.examName, s.subjects.map((x) => x.name).join(', ')].filter(Boolean).join(' · ');
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected diffKey(d: string): I18nKey {
    return (['easy', 'medium', 'hard'].includes(d) ? `library.diff.${d}` : 'library.diff.medium') as I18nKey;
  }
}
