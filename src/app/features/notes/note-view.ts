import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StudyNote } from '../../core/api/notes.models';
import { NotesApi } from '../../core/api/notes.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { practiceLink } from '../practice/practice-link';
import { NoteContentView } from './note-content';
import { scopeOf } from './notes-logic';

export const PERSONAL_NOTE_MAX = 5000;

/** /notes/view/:id — read a saved note; bookmark it, add your own note, delete it. */
@Component({
  selector: 'app-note-view',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, NoteContentView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './note-view.html',
  styleUrl: './note-view.scss',
})
export class NoteViewPage {
  private readonly api = inject(NotesApi);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly max = PERSONAL_NOTE_MAX;

  readonly id = input.required<string>();

  protected readonly load = loader(this.id, (id) => this.api.get(id));
  /** The note, updated in place after a bookmark / personal-note change. */
  protected readonly note = signal<StudyNote | null>(null);

  protected readonly draft = signal('');
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly bookmarking = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly deleting = signal(false);
  protected readonly actionError = signal<unknown>(null);
  private sub: Subscription | null = null;

  protected readonly date = computed(() => {
    const n = this.note();
    return n ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(n.createdAt)) : '';
  });

  protected readonly title = computed(() => {
    const n = this.note();
    if (!n) return '';
    return n.unitName && n.parentTopicName ? `${n.parentTopicName}: ${n.unitName}` : n.topicName;
  });

  protected readonly practice = computed(() => {
    const n = this.note();
    return n ? practiceLink(n.examId, n.topicId, scopeOf(n.topicId, n.subjectId)) : null;
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const n = this.note();
    const items: Crumb[] = [{ label: this.t('nav.notes'), link: '/notes' }];
    if (n) {
      items.push({ label: n.examName, link: ['/exams', n.category, n.examId], lang: 'en' });
      items.push({ label: this.title(), lang: n.language });
    }
    return items;
  });

  constructor() {
    effect(() => {
      const s = this.load.state();
      if (s.status === 'ok') {
        untracked(() => {
          this.note.set(s.data);
          this.draft.set(s.data.personalNote ?? '');
        });
      }
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  protected toggleBookmark(): void {
    const n = this.note();
    if (!n || this.bookmarking()) return;
    this.bookmarking.set(true);
    this.actionError.set(null);
    this.sub = this.api.update(n.id, { bookmarked: !n.bookmarked }).subscribe({
      next: (u) => {
        this.note.set({ ...n, bookmarked: u.bookmarked });
        this.bookmarking.set(false);
      },
      error: (e: unknown) => {
        this.actionError.set(e);
        this.bookmarking.set(false);
      },
    });
  }

  protected savePersonal(): void {
    const n = this.note();
    if (!n || this.saving()) return;
    const text = this.draft().slice(0, PERSONAL_NOTE_MAX);
    this.saving.set(true);
    this.actionError.set(null);
    this.sub = this.api.update(n.id, { personalNote: text }).subscribe({
      next: (u) => {
        this.note.set({ ...n, personalNote: u.personalNote });
        this.saving.set(false);
        this.editing.set(false);
      },
      error: (e: unknown) => {
        this.actionError.set(e);
        this.saving.set(false);
      },
    });
  }

  protected cancelEdit(): void {
    this.draft.set(this.note()?.personalNote ?? '');
    this.editing.set(false);
  }

  protected remove(): void {
    const n = this.note();
    if (!n || this.deleting()) return;
    this.deleting.set(true);
    this.actionError.set(null);
    this.sub = this.api.delete(n.id).subscribe({
      next: () => void this.router.navigate(['/notes'], { replaceUrl: true }),
      error: (e: unknown) => {
        this.actionError.set(e);
        this.deleting.set(false);
        this.confirmDelete.set(false);
      },
    });
  }

  protected print(): void {
    globalThis.print?.();
  }
}
