import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SavedItem, SavedKind } from '../../core/api/content.models';
import { ContentApi } from '../../core/api/content.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { savedLink } from './library-logic';

const KINDS: { kind: SavedKind | null; label: I18nKey }[] = [
  { kind: null, label: 'admin.filterAll' },
  { kind: 'notes', label: 'saved.kindNotes' },
  { kind: 'practice', label: 'saved.kindPractice' },
  { kind: 'test', label: 'saved.kindTest' },
];

const ICONS: Record<SavedKind, IconName> = { notes: 'fileText', practice: 'pencil', test: 'clipboard' };

/** /library — only what the student saved: notes, practice sets, tests (GET /library/saved). */
@Component({
  selector: 'app-library-home',
  imports: [RouterLink, Breadcrumbs, Icon, Skeleton, StateMessage],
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

  protected readonly kind = signal<SavedKind | null>(null);
  private readonly key = computed(() => ({ kind: this.kind() }));
  protected readonly items = loader(this.key, (k) => this.api.saved(k.kind ?? undefined));
  /** Removed in this visit (hidden at once). */
  private readonly removed = signal<ReadonlySet<string>>(new Set());
  protected readonly removing = signal<string | null>(null);

  protected readonly list = computed<SavedItem[]>(() => {
    const s = this.items.state();
    const gone = this.removed();
    return s.status === 'ok' ? s.data.filter((x) => !gone.has(x.id)) : [];
  });

  protected readonly crumbs = computed<Crumb[]>(() => [{ label: this.t('nav.home'), link: '/' }, { label: this.t('nav.library') }]);

  protected icon(k: SavedKind): IconName {
    return ICONS[k] ?? 'bookmark';
  }

  protected kindLabel(k: SavedKind): I18nKey {
    return KINDS.find((x) => x.kind === k)?.label ?? 'admin.filterAll';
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
