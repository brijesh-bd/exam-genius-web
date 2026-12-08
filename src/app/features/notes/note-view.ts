import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotesApi } from '../../core/api/notes.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { practiceLink } from '../practice/practice-link';
import { NoteContentView } from './note-content';
import { scopeOf } from './notes-logic';
import { NextStep } from '../catalog/next-step';

/** /notes/view/:id — read a saved note, then practise the topic or revise it. */
@Component({
  selector: 'app-note-view',
  imports: [RouterLink, Breadcrumbs, Icon, Skeleton, StateMessage, NoteContentView, NextStep],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './note-view.html',
  styleUrl: './note-view.scss',
})
export class NoteViewPage {
  private readonly api = inject(NotesApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly id = input.required<string>();

  protected readonly load = loader(this.id, (id) => this.api.get(id));
  protected readonly note = computed(() => {
    const s = this.load.state();
    return s.status === 'ok' ? s.data : null;
  });

  protected readonly date = computed(() => {
    const n = this.note();
    return n ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(n.createdAt)) : '';
  });

  protected readonly title = computed(() => {
    const n = this.note();
    if (!n) return '';
    return n.unitName && n.parentTopicName ? `${n.parentTopicName}: ${n.unitName}` : n.topicName;
  });

  protected readonly scopeOf = scopeOf;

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
}
