import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SavedItem, SavedKind } from '../../core/api/content.models';
import { ContentApi } from '../../core/api/content.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon, IconName } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { filterSaved, savedExams, savedLink, savedSubjects } from './library-logic';

const KINDS: { kind: SavedKind; label: I18nKey }[] = [
  { kind: 'notes', label: 'saved.kindNotes' },
  { kind: 'practice', label: 'saved.kindPractice' },
  { kind: 'test', label: 'saved.kindTest' },
];

const ICONS: Record<SavedKind, IconName> = { notes: 'fileText', practice: 'pencil', test: 'clipboard' };

/**
 * /library — only what the student saved (GET /library/saved): notes, practice
 * sets or tests; one chip per exam with its count; inside an exam a subject
 * filter and search. The choice is in the URL, so Back from a note returns to it.
 */
@Component({
  selector: 'app-library-home',
  imports: [RouterLink, Breadcrumbs, Icon, SearchBox, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './library-home.html',
  styleUrl: './library-home.scss',
})
export class LibraryHomePage {
  private readonly api = inject(ContentApi);
  private readonly toasts = inject(ToastService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly kinds = KINDS;
  protected readonly link = savedLink;

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly start = this.route.snapshot.queryParamMap;

  private readonly pickedKind = signal<SavedKind | null>(KINDS.find((k) => k.kind === this.start.get('kind'))?.kind ?? null);
  private readonly pickedExam = signal<string | null>(this.start.get('exam'));
  private readonly pickedSubject = signal<string | null>(this.start.get('subject'));
  protected readonly q = signal(this.start.get('q') ?? '');

  protected readonly items = loader(signal({}), () => this.api.saved());
  /** Removed in this visit (hidden at once). */
  private readonly removed = signal<ReadonlySet<string>>(new Set());
  protected readonly removing = signal<string | null>(null);

  private readonly saved = computed<SavedItem[]>(() => {
    const s = this.items.state();
    const gone = this.removed();
    return s.status === 'ok' ? s.data.filter((x) => !gone.has(x.id)) : [];
  });
  /** Notes first; a student who saved no notes starts on what they do have. */
  protected readonly kind = computed<SavedKind>(
    () => this.pickedKind() ?? KINDS.find((k) => this.saved().some((i) => i.kind === k.kind))?.kind ?? 'notes',
  );
  private readonly ofKind = computed(() => this.saved().filter((i) => i.kind === this.kind()));
  protected readonly total = computed(() => this.ofKind().length);
  protected readonly exams = computed(() => savedExams(this.ofKind()));
  /** The picked exam while it still has saved items, else all. */
  protected readonly exam = computed(() => this.exams().find((e) => e.id === this.pickedExam()) ?? null);
  protected readonly subjects = computed(() => (this.exam() ? savedSubjects(this.ofKind(), this.exam()!.id) : []));
  protected readonly subject = computed(() => this.subjects().find((s) => s.id === this.pickedSubject())?.id ?? null);

  protected readonly list = computed<SavedItem[]>(() =>
    filterSaved(this.saved(), { kind: this.kind(), examId: this.exam()?.id ?? null, subjectId: this.subject(), q: this.q() }),
  );

  constructor() {
    effect(() => {
      const queryParams = {
        kind: this.pickedKind(),
        exam: this.pickedExam(),
        subject: this.pickedSubject(),
        q: this.q().trim() || null,
      };
      const now = this.route.snapshot.queryParamMap;
      if (Object.entries(queryParams).every(([k, v]) => (now.get(k) ?? null) === v)) return;
      void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
    });
  }

  protected countOf(k: SavedKind): string {
    return this.i18n.number(this.saved().filter((i) => i.kind === k).length);
  }

  protected setKind(k: SavedKind): void {
    this.pickedKind.set(k);
    this.setExam(null);
  }

  protected setExam(id: string | null): void {
    this.pickedExam.set(id);
    this.pickedSubject.set(null);
    this.q.set('');
  }

  protected setSubject(id: string): void {
    this.pickedSubject.set(id || null);
  }

  protected setQuery(q: string): void {
    this.q.set(q);
  }

  protected itemTitle(i: SavedItem): string {
    return (this.i18n.lang() === 'hi' && i.kind === 'notes' && i.titleHi) || i.title;
  }

  protected readonly crumbs = computed<Crumb[]>(() => [{ label: this.t('nav.home'), link: '/' }, { label: this.t('nav.library') }]);

  protected icon(k: SavedKind): IconName {
    return ICONS[k] ?? 'bookmark';
  }

  protected date(iso: string | undefined): string {
    return iso ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso)) : '';
  }

  protected remove(item: SavedItem): void {
    if (this.removing()) return;
    this.removing.set(item.id);
    this.api.unsave(item.id).subscribe({
      next: () => {
        this.removed.update((s) => new Set([...s, item.id]));
        this.removing.set(null);
        this.toasts.show(this.t('saved.removed'));
      },
      error: (e: unknown) => {
        this.removing.set(null);
        this.toasts.show(this.i18n.apiError(e));
      },
    });
  }
}
