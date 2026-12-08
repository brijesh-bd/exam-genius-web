import { I18nKey } from '../../core/i18n/i18n';
import { NotePartState } from './notes-stream';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { interval, map, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { NotesApi } from '../../core/api/notes.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService, apiErrorCode, isRetryableError } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { TopicContext, loadTopicContext, resolveTopicContext } from '../../shared/topic-context';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { practiceLink } from '../practice/practice-link';
import { elapsedSeconds, formatDuration } from '../practice/practice-store';
import { NotesTarget, isNoteVariant } from './notes-logic';
import { NotesStore } from './notes-store';
import { TopicSummaryPanel } from './topic-summary';
import { NoteContentView } from './note-content';

/** After this long the waiting screen says writing can take a couple of minutes. */
export const NOTES_SLOW_AFTER = 20;

/**
 * /notes/:examId/:topicId[?scope=node&subject=…] — the topic's notes: opens
 * the saved note when there is one, otherwise offers to write it.
 */
@Component({
  selector: 'app-topic-notes',
  imports: [LangChoice, RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, TopicSummaryPanel, NoteContentView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topic-notes.html',
  styleUrl: './topic-notes.scss',
})
export class TopicNotesPage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly api = inject(NotesApi);
  private readonly store = inject(NotesStore);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly examId = input.required<string>();
  readonly topicId = input.required<string>();
  readonly scope = input<string>();
  readonly subject = input<string>();
  /** ?lang= and ?variant= from the AI Study Notes studio (else UI language, standard). */
  readonly lang = input<string>();
  readonly variant = input<string>();
  /** ?auto=1: start writing at once (the studio's Generate button). */
  readonly auto = input<string>();

  protected readonly target = computed<NotesTarget>(() => ({
    examId: this.examId(),
    id: this.topicId(),
    scope: this.scope() === 'node' ? 'node' : 'topic',
    subjectId: this.subject() || undefined,
    ...(this.personalVariant() ? { variant: this.personalVariant()! } : {}),
  }));
  private readonly personalVariant = computed(() => {
    const v = this.variant();
    return isNoteVariant(v) && v !== 'standard' ? v : null;
  });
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

  /** A note already saved for this topic in this language. */
  // A personal style is always written fresh (it never reuses the shared note).
  private readonly existingKey = computed(() => {
    const c = this.ctx();
    return c && !this.target().variant ? { category: c.categoryId, examId: c.examId, topicId: this.topicId(), lang: this.noteLang() } : null;
  });
  protected readonly existing = loader(this.existingKey, (k) =>
    k ? this.api.list({ category: k.category, examId: k.examId, topicId: k.topicId, language: k.lang, pageSize: 1 }) : of(null),
  );

  protected readonly gen = computed(() => this.store.state(this.target(), this.noteLang())());

  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });
  protected readonly waited = computed(() => elapsedSeconds(this.gen().startedAt, this.now()));
  protected readonly waitedText = computed(() => formatDuration(this.waited()));
  protected readonly slow = computed(() => this.waited() >= NOTES_SLOW_AFTER);
  /** Parts of the notes, written in parallel by the server (shown as they finish). */
  protected readonly partOrder = ['concept', 'facts', 'tricks', 'examples'] as const;
  protected partKey(part: string, state: NotePartState): I18nKey {
    const word = state === 'done' ? 'done' : state === 'retrying' ? 'retrying' : state === 'waiting' ? 'waiting' : 'writing';
    return `notes.part.${part}.${word}` as I18nKey;
  }
  protected readonly isLimit = computed(() => !isRetryableError(this.gen().error));
  /** Today's AI quota is used up: point to what is already prepared for this topic. */
  protected readonly dailyLimit = computed(() => apiErrorCode(this.gen().error) === 'AI_DAILY_LIMIT');

  protected readonly languageName = computed(() => this.t(this.noteLang() === 'hi' ? 'practice.langHi' : 'practice.langEn'));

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

  private autoStarted = false;

  constructor() {
    // From the studio's Generate: start once no saved note was found.
    effect(() => {
      if (this.auto() !== '1' || this.autoStarted || !this.ctx()) return;
      const e = this.existing.state();
      const none = !this.existingKey() || (e.status === 'ok' && !e.data?.items.length) || e.status === 'error';
      if (!none || this.gen().phase !== 'idle') return;
      this.autoStarted = true;
      untracked(() => this.create());
    });
    // A saved note (found, or just written) → open it.
    effect(() => {
      const e = this.existing.state();
      const found = e.status === 'ok' ? e.data?.items[0]?.id : null;
      const gen = this.gen();
      const id = gen.phase === 'done' ? gen.noteId : found;
      if (!id) return;
      untracked(() => {
        if (gen.phase === 'done') this.store.reset(this.target(), this.noteLang());
        void this.router.navigate(['/notes/view', id], { replaceUrl: true });
      });
    });
  }

  protected create(): void {
    this.store.generate(this.target(), this.noteLang());
  }
}
