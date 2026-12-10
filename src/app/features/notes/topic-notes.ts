import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { ContentApi } from '../../core/api/content.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Markdown } from '../../shared/markdown';
import { TopicContext, loadTopicContext, resolveTopicContext } from '../../shared/topic-context';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { SaveToLibrary } from '../library/save-to-library';
import { practiceLink } from '../practice/practice-link';
import { NotesTarget } from './notes-logic';

/**
 * /notes/:examId/:topicId[?scope=node&subject=…&lang=…] — the topic's
 * published notes (GET /content/notes). Not published yet → "coming soon".
 */
@Component({
  selector: 'app-topic-notes',
  imports: [LangChoice, RouterLink, Breadcrumbs, Button, Icon, Markdown, Skeleton, StateMessage, SaveToLibrary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topic-notes.html',
  styleUrl: './topic-notes.scss',
})
export class TopicNotesPage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly content = inject(ContentApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly examId = input.required<string>();
  readonly topicId = input.required<string>();
  readonly scope = input<string>();
  readonly subject = input<string>();
  /** ?lang= from the notes studio (else the UI language). */
  readonly lang = input<string>();

  protected readonly target = computed<NotesTarget>(() => ({
    examId: this.examId(),
    id: this.topicId(),
    scope: this.scope() === 'node' ? 'node' : 'topic',
    subjectId: this.subject() || undefined,
  }));
  /** Language picked on this page (overrides ?lang= and the UI language). */
  protected readonly chosenLang = signal<'en' | 'hi' | null>(null);
  protected readonly noteLang = computed<'en' | 'hi'>(() => {
    const l = this.chosenLang() ?? this.lang();
    return l === 'hi' || l === 'en' ? l : this.i18n.practiceLanguage();
  });

  protected readonly context = loader(this.target, (k) => loadTopicContext(this.catalog, this.practiceApi, this.t, k));
  protected readonly ctx = computed<TopicContext | null>(() => {
    const s = this.context.state();
    return s.status === 'ok' && s.data ? resolveTopicContext(s.data, this.i18n.lang(), (n) => this.i18n.title(n)) : null;
  });

  private readonly notesKey = computed(() => ({ examId: this.examId(), nodeId: this.topicId(), lang: this.noteLang() }));
  protected readonly notes = loader(this.notesKey, (k) => this.content.notes(k.examId, k.nodeId, k.lang));

  protected readonly practice = computed(() => {
    const t = this.target();
    return practiceLink(t.examId, t.id, { scope: t.scope, subjectId: t.subjectId });
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const c = this.ctx();
    const items: Crumb[] = [{ label: this.t('studio.title'), link: '/notes' }];
    if (!c) return items;
    items.push({ label: c.examName, link: ['/exams', c.categoryId, c.examId], lang: 'en' });
    items.push({ label: c.subjectName, link: ['/exams', c.categoryId, c.examId], queryParams: { subject: c.subjectId }, lang: 'en' });
    items.push({ label: c.title, lang: c.titleLang });
    return items;
  });
}
