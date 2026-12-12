import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { ContentApi } from '../../core/api/content.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { TopicContext, loadTopicContext, resolveTopicContext } from '../../shared/topic-context';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { ProUpsell, isProRequired } from '../../shared/pro/pro-upsell';
import { SaveToLibrary } from '../library/save-to-library';
import { practiceLink } from '../practice/practice-link';
import { NoteBody } from './note-body';
import { NotesTarget, notesLink } from './notes-logic';
import { NavLink, NavTarget, ReaderNav } from './reader-nav';
import { ActivityApi } from '../../core/api/activity.service';
import { ReadStep, readNav, readingOrder } from '../catalog/reading-order';
import { catchError, combineLatest, map, of } from 'rxjs';

/**
 * /notes/:examId/:topicId[?scope=node&subject=…&lang=…] — the topic's
 * published notes (GET /content/notes). Not published yet → "coming soon".
 */
@Component({
  selector: 'app-topic-notes',
  imports: [LangChoice, RouterLink, Breadcrumbs, Button, Icon, NoteBody, Skeleton, StateMessage, ProUpsell, SaveToLibrary, ReaderNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topic-notes.html',
  styleUrl: './topic-notes.scss',
})
export class TopicNotesPage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly content = inject(ContentApi);
  private readonly activity = inject(ActivityApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** 403 PRO_REQUIRED: the upgrade card instead of an error. */
  protected readonly proRequired = isProRequired;

  readonly examId = input.required<string>();
  readonly topicId = input.required<string>();
  readonly scope = input<string>();
  readonly subject = input<string>();
  /** ?lang= from the notes studio (else the UI language). */
  readonly lang = input<string>();
  /** ?from=library: opened from My Learning Library (breadcrumb back to it). */
  readonly from = input<string>();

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

  // ── Previous / Next: the order of the exam page's syllabus list for this subject ──
  private readonly orderKey = computed(() => {
    const c = this.ctx();
    return c ? { examId: c.examId, subjectId: c.subjectId } : null;
  });
  private readonly orderLoad = loader(this.orderKey, ({ examId, subjectId }) =>
    combineLatest([this.practiceApi.tree(examId, subjectId), this.catalog.syllabus(examId)]).pipe(
      map(([tree, syllabus]) => readingOrder('notes', tree?.nodes ?? null, syllabus.subjects.find((s) => s.id === subjectId)?.topics ?? [], null)),
      catchError(() => of([] as ReadStep[])),
    ),
  );
  private readonly nav = computed(() => {
    const s = this.orderLoad.state();
    return readNav(s.status === 'ok' ? s.data : [], this.topicId());
  });
  protected readonly prevTarget = computed(() => this.navTarget(this.nav().prev));
  protected readonly nextTarget = computed(() => this.navTarget(this.nav().next));
  /** Last topic of its chapter: practise the chapter on the exam page. */
  protected readonly practiceTarget = computed<NavLink | null>(() => {
    const n = this.nav();
    const c = this.ctx();
    if (!c || !n.current || !n.lastOfChapter || n.current.locked) return null;
    return { commands: ['/exams', c.categoryId, c.examId], queryParams: { tab: 'practice', subject: c.subjectId, open: n.current.open } };
  });

  private navTarget(s: ReadStep | null): NavTarget | null {
    const c = this.ctx();
    if (!s || !c) return null;
    const l = notesLink(c.examId, s.id, { scope: s.node ? 'node' : 'topic', subjectId: c.subjectId });
    return { link: l, title: s.node ? this.i18n.title(s.node) : (s.name ?? ''), locked: s.locked };
  }

  // ── Read mark (✓ on the exam page) ──
  private readonly statusLoad = loader(this.orderKey, ({ examId, subjectId }) =>
    this.activity.topicStatus(examId, subjectId).pipe(catchError(() => of(null))),
  );
  /** This visit's mark per topic (wins over the loaded status). */
  private readonly marks = signal<ReadonlyMap<string, boolean>>(new Map());
  protected readonly isRead = computed(() => {
    const id = this.topicId();
    const own = this.marks().get(id);
    if (own !== undefined) return own;
    const s = this.statusLoad.state();
    return s.status === 'ok' && !!s.data?.statuses[id]?.notes?.read;
  });

  /** Read to the end, or Next used: mark once. */
  protected readEnd(): void {
    const n = this.notes.state();
    if (n.status === 'ok' && n.data && !this.isRead()) this.setRead(true);
  }

  protected setRead(on: boolean): void {
    const id = this.topicId();
    const before = this.marks().get(id);
    const put = (v: boolean | undefined) =>
      this.marks.update((m) => {
        const next = new Map(m);
        if (v === undefined) next.delete(id);
        else next.set(id, v);
        return next;
      });
    put(on);
    const req = on ? this.content.markRead(this.examId(), id) : this.content.unmarkRead(this.examId(), id);
    req.subscribe({ error: () => put(before) });
  }

  protected readonly crumbs = computed<Crumb[]>(() => {
    const c = this.ctx();
    if (this.from() === 'library') {
      const back: Crumb = { label: this.t('nav.library'), link: '/library', queryParams: { exam: this.examId() } };
      return c ? [back, { label: c.title, lang: c.titleLang }] : [back];
    }
    const items: Crumb[] = [{ label: this.t('studio.title'), link: '/notes' }];
    if (!c) return items;
    items.push({ label: c.examName, link: ['/exams', c.categoryId, c.examId], lang: 'en' });
    items.push({ label: c.subjectName, link: ['/exams', c.categoryId, c.examId], queryParams: { subject: c.subjectId }, lang: 'en' });
    items.push({ label: c.title, lang: c.titleLang });
    return items;
  });
}
