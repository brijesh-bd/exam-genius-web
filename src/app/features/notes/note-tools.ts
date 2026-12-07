import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotesApi } from '../../core/api/notes.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { RevisionBlockKind, flashcardsFrom, revisionBlocks } from './notes-logic';

export type NoteTool = 'revision' | 'flashcards';

/**
 * /notes/view/:id/revision and /notes/view/:id/flashcards — a saved note's
 * last-look points, or its concepts and formulas as flip cards.
 */
@Component({
  selector: 'app-note-tools',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './note-tools.html',
  styleUrl: './note-tools.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class NoteToolsPage {
  private readonly api = inject(NotesApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly id = input.required<string>();
  /** Route data. */
  readonly tool = input<NoteTool>('revision');

  protected readonly load = loader(this.id, (id) => this.api.get(id));
  protected readonly note = computed(() => {
    const s = this.load.state();
    return s.status === 'ok' ? s.data : null;
  });

  protected readonly blocks = computed(() => revisionBlocks(this.note()?.content));
  protected readonly cards = computed(() => flashcardsFrom(this.note()?.content));

  protected readonly index = signal(0);
  protected readonly flipped = signal(false);
  protected readonly card = computed(() => this.cards()[this.index()] ?? null);

  protected readonly title = computed(() => this.t(this.tool() === 'flashcards' ? 'notes.flashcards' : 'notes.revision'));
  protected readonly noteTitle = computed(() => {
    const n = this.note();
    if (!n) return '';
    return n.unitName && n.parentTopicName ? `${n.parentTopicName}: ${n.unitName}` : n.topicName;
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const items: Crumb[] = [{ label: this.t('nav.notes'), link: '/notes' }];
    const n = this.note();
    if (n) items.push({ label: this.noteTitle(), link: ['/notes/view', n.id], lang: n.language });
    items.push({ label: this.title() });
    return items;
  });

  constructor() {
    effect(() => {
      this.cards();
      untracked(() => {
        this.index.set(0);
        this.flipped.set(false);
      });
    });
  }

  protected blockTitle(k: RevisionBlockKind): string {
    return this.t(`notes.rv.${k}` as const);
  }

  protected strings(k: RevisionBlockKind): string[] {
    const v = this.note()?.content?.[k];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
  }

  protected go(step: number): void {
    const n = this.cards().length;
    if (!n) return;
    this.index.set((this.index() + step + n) % n);
    this.flipped.set(false);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.tool() !== 'flashcards' || !this.cards().length) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') this.go(1);
    else if (e.key === 'ArrowLeft') this.go(-1);
  }
}
