import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { RevisionNode, RevisionSubject } from '../../core/api/revision.models';
import { RevisionApi } from '../../core/api/revision.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { canSearch, subjectProgress } from './revision-logic';

/**
 * /revision[?exam=…] — Quick Revision: every subject → chapter → unit of an
 * exam with what is ready and what the student has revised, search, and the
 * chapters opened lately. Each item opens the reader.
 */
@Component({
  selector: 'app-revision-home',
  imports: [RouterLink, Icon, SearchBox, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-home.html',
  styleUrl: './revision-home.scss',
})
export class RevisionHomePage {
  private readonly api = inject(RevisionApi);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** Query param: exam to show (default: the exam chosen at sign-up). */
  readonly exam = input<string>();
  /** Query param: revision language (as the app's EN / हिन्दी switch); default the UI language. */
  readonly language = input<string>();

  protected readonly examId = computed(() => this.exam() || this.auth.user()?.targetExamId || '');
  protected readonly lang = computed<'en' | 'hi'>(() => {
    const l = this.language();
    return l === 'en' || l === 'hi' ? l : this.i18n.practiceLanguage();
  });
  protected readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });

  private readonly key = computed(() => (this.examId() ? { examId: this.examId(), lang: this.lang() } : null));
  protected readonly tree = loader(this.key, (k) => this.api.tree(k.examId, k.lang));

  protected readonly query = signal('');
  private readonly q = toSignal(toObservable(this.query).pipe(debounceTime(300)), { initialValue: '' });
  protected readonly searching = computed(() => canSearch(this.q()));
  private readonly searchKey = computed(() => (this.key() && this.searching() ? { ...this.key()!, q: this.q().trim() } : null));
  protected readonly results = loader(this.searchKey, (k) => this.api.search(k.examId, k.lang, k.q));

  protected readonly resultText = computed(() => {
    const r = this.results.state();
    return this.searching() && r.status === 'ok' ? this.t('revision.results', { n: this.i18n.number(r.data.length) }) : '';
  });

  protected pickExam(examId: string): void {
    this.query.set('');
    void this.router.navigate([], { queryParams: { exam: examId }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected pickLang(language: 'en' | 'hi'): void {
    void this.router.navigate([], { queryParams: { language }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** Bookmarked items (chapters and units), as the app's "Bookmarked" list. */
  protected readonly bookmarked = computed(() => {
    const s = this.tree.state();
    if (s.status !== 'ok') return [];
    const out: { node: RevisionNode; name: string }[] = [];
    for (const sub of s.data.subjects) {
      for (const c of sub.chapters) {
        if (c.bookmarked) out.push({ node: c, name: c.name });
        for (const u of c.units) if (u.bookmarked) out.push({ node: u, name: c.name + ' › ' + u.name });
      }
    }
    return out;
  });

  protected progress(s: RevisionSubject): { revised: number; total: number } {
    return subjectProgress(s);
  }

  protected percent(s: RevisionSubject): number {
    const p = subjectProgress(s);
    return p.total ? Math.round((p.revised / p.total) * 100) : 0;
  }

  protected readerLink(itemId: string): string[] {
    return ['/revision', this.examId(), itemId];
  }

  /** Status text for screen readers and the visible badge. */
  protected status(n: RevisionNode): string {
    if (n.revised) return this.t('revision.revised');
    return this.t(n.available ? 'revision.ready' : 'revision.notReady');
  }
}
