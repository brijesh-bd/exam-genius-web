import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ContentApi } from '../../core/api/content.service';
import { Location } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, combineLatest, filter, map, of } from 'rxjs';
import { ActivityApi, SubjectStatus } from '../../core/api/activity.service';
import { CatalogService } from '../../core/api/catalog.service';
import { ExamPattern, MockDashboard, MockPaper } from '../../core/api/mock.models';
import { MockApi } from '../../core/api/mock.service';
import { PracticeApi } from '../../core/api/practice.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { findPath } from '../../shared/syllabus-tree';
import { ContentReader } from '../notes/content-reader';
import { Load, loader } from '../../shared/load';
import { subjectIcon } from '../../shared/subject-icon';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { startQuery } from '../mock-test/mock-logic';
import { PlanStore } from '../plans/plan-store';
import { fullMocksLeft } from '../plans/plans-logic';
import { ProPrompt } from '../../shared/pro/pro-dialog';
import {
  EXAM_TABS,
  ExamTab,
  PRACTICE_COUNTS,
  TEST_COUNTS,
  DEFAULT_TEST_COUNT,
  TabContext,
  asTab,
  comingSoon,
  libraryLink,
  loadPlace,
  progressOf,
  saveLastExam,
  savePlace,
  unitsOf,
} from './exam-home-logic';
import { Place, examBase } from './exam-links';
import { PanelUnit, PracticePanel } from './practice-panel';
import { SyllabusBrowser } from './syllabus-browser';
import { ReadStep, readNav, readingOrder, withReadMarks } from './reading-order';
import { NavLink, NavTarget } from '../notes/reader-nav';

/** Answers tagged with what they are for, so a kept one is never shown for another subject / exam. */
interface StatusOf {
  subjectId: string;
  data: SubjectStatus | null;
}
interface DashOf {
  examId: string;
  data: MockDashboard | null;
}

const TAB_LABEL: Record<ExamTab, I18nKey> = {
  notes: 'examHome.tabNotes',
  revision: 'examHome.tabRevision',
  practice: 'examHome.tabPractice',
  mock: 'examHome.tabMock',
  full: 'examHome.tabFull',
};
const PROGRESS_LABEL: Record<ExamTab, I18nKey> = {
  notes: 'examHome.progressNotes',
  revision: 'examHome.progressRevision',
  practice: 'examHome.progressPractice',
  mock: 'examHome.progressMock',
  full: 'examHome.progressMock',
};
const LIBRARY_LABEL: Record<ExamTab, I18nKey> = {
  notes: 'examHome.savedNotes',
  revision: 'examHome.savedRevision',
  practice: 'examHome.myTests',
  mock: 'examHome.myTests',
  full: 'examHome.myTests',
};

/**
 * /exams/:category/:examId[?tab=&subject=&open=&stage=] — the exam's home:
 * pattern line, then four tabs (Notes | Quick Revision | Practice | Mock tests)
 * over the same syllabus. Tab, subject and open chapter live in the URL (Back,
 * reload and shared links work); the last place per exam is restored when the
 * URL has none. Practice sets and chapter tests are child routes shown in the
 * right panel beside the list; full-length tests have a screen of their own.
 */
@Component({
  selector: 'app-exam-syllabus',
  imports: [RouterLink, RouterOutlet, Icon, Skeleton, StateMessage, SyllabusBrowser, ContentReader, PracticePanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.running]': 'run() !== null' },
  templateUrl: './exam-syllabus.html',
  styleUrls: ['./catalog-pages.scss', './exam-syllabus.scss'],
})
export class ExamSyllabus {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly mockApi = inject(MockApi);
  private readonly activity = inject(ActivityApi);
  private readonly content = inject(ContentApi);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly plan = inject(PlanStore);
  private readonly prompt = inject(ProPrompt);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly tabs = EXAM_TABS;
  protected readonly tabLabel = TAB_LABEL;
  protected readonly practiceCounts = PRACTICE_COUNTS;
  protected readonly testCounts = TEST_COUNTS;
  protected readonly subjectIcon = subjectIcon;

  /** Route params + query params. */
  readonly category = input.required<string>();
  readonly examId = input.required<string>();
  readonly subject = input<string>();
  readonly tabParam = input<string>(undefined, { alias: 'tab' });
  readonly open = input<string>();
  readonly stage = input<string>();
  /** md+: id open in the pane beside the syllabus (content, or the practice / test panel). */
  readonly read = input<string>();

  /** A practice set or chapter test (child route) is open in the right panel. */
  protected readonly run = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.childKind())),
    { initialValue: this.childKind() },
  );
  private childKind(): 'practice' | 'test' | null {
    const path = this.route.snapshot.firstChild?.routeConfig?.path;
    return !path ? null : path.startsWith('practice') ? 'practice' : 'test';
  }

  protected readonly tab = computed<ExamTab>(() => {
    const run = this.run();
    return run === 'practice' ? 'practice' : run === 'test' ? 'mock' : (asTab(this.tabParam()) ?? 'notes');
  });
  /** This page's address and place: links leave an open set / test (which then asks). */
  protected readonly base = computed(() => examBase(this.category(), this.examId()));
  protected readonly place = computed<Place>(() => ({
    tab: this.tab(), subject: this.active()?.id ?? this.subject(), stage: this.stage(), open: this.open(), read: this.read(),
  }));
  /** Topic list hidden to give the panel the whole width (md+). */
  protected readonly collapsed = signal(false);

  private readonly key = computed(() => ({ category: this.category(), examId: this.examId() }));
  protected readonly data = loader(this.key, ({ category, examId }) =>
    combineLatest([this.catalog.categories(), this.catalog.syllabus(examId)]).pipe(
      map(([cats, syllabus]) => {
        const cat = cats.find((c) => c.id === category) ?? null;
        const exam = cat?.exams.find((e) => e.id === examId) ?? null;
        return cat && exam ? { cat, exam, subjects: syllabus.subjects } : null;
      }),
    ),
  );

  protected readonly subjects = computed(() => {
    const s = this.data.state();
    return s.status === 'ok' && s.data ? s.data.subjects : [];
  });
  /** ?subject= if valid, else the first subject. */
  protected readonly active = computed(() => {
    const list = this.subjects();
    return list.find((x) => x.id === this.subject()) ?? list[0] ?? null;
  });

  private readonly treeKey = computed(() => {
    const a = this.active();
    return a ? { examId: this.examId(), subjectId: a.id } : null;
  });
  protected readonly tree = loader(this.treeKey, ({ examId, subjectId }) => this.practiceApi.tree(examId, subjectId));
  /** Published content per node: rows without it get a light "coming soon" mark. */
  private readonly availabilityLoad = loader(
    computed(() => {
      const k = this.treeKey();
      return k ? { ...k, lang: this.i18n.practiceLanguage() } : null;
    }),
    ({ examId, subjectId, lang }) => this.content.availability(examId, subjectId, lang).pipe(catchError(() => of(null))),
  );
  protected readonly availability = computed(() => {
    const s = this.availabilityLoad.state();
    return s.status === 'ok' ? s.data : null;
  });

  /** This student's status of every topic of the subject (non-essential: errors = no status). */
  private readonly statusLoad = loader(this.treeKey, ({ examId, subjectId }) =>
    this.activity.topicStatus(examId, subjectId).pipe(catchError(() => of(null)), map((data) => ({ subjectId, data }))),
  );
  /** Kept while it is loaded again (after a set or test), so the list does not flicker. */
  private readonly statusKept = linkedSignal<Load<StatusOf>, StatusOf | null>({
    source: this.statusLoad.state,
    computation: (state, prev) => (state.status === 'ok' ? state.data : (prev?.value ?? null)),
  });
  /** Read marks of this visit (✓ at once; the server has them too). */
  private readonly readMarks = signal<ReadonlyMap<string, boolean>>(new Map());
  protected readonly status = computed<SubjectStatus | null>(() => {
    const kept = this.statusKept();
    return withReadMarks(kept?.subjectId === this.active()?.id ? (kept?.data ?? null) : null, this.readMarks());
  });

  /** Exam patterns (full mocks per stage); a failure only hides the pattern line. */
  private readonly dashLoad = loader(
    computed(() => ({ examId: this.examId(), lang: this.i18n.practiceLanguage() })),
    ({ examId, lang }) => this.mockApi.dashboard(examId, lang).pipe(catchError(() => of(null)), map((data) => ({ examId, data }))),
  );
  private readonly dashKept = linkedSignal<Load<DashOf>, DashOf | null>({
    source: this.dashLoad.state,
    computation: (state, prev) => (state.status === 'ok' ? state.data : (prev?.value ?? null)),
  });
  private readonly dash = computed(() => {
    const kept = this.dashKept();
    return kept?.examId === this.examId() ? kept.data : null;
  });
  protected readonly patterns = computed<ExamPattern[]>(() => this.dash()?.patterns ?? []);
  /** An unfinished mock test of this exam (resume card in the mock tab). */
  protected readonly activeSession = computed(() => this.dash()?.activeSessionId ?? null);
  /** Published papers of every stage, newest first, with this student's attempt. */
  protected readonly papers = computed(() =>
    this.patterns()
      .flatMap((p) => (p.papers ?? []).map((paper) => ({ p, paper })))
      .sort((x, y) => (y.paper.publishedAt ?? '').localeCompare(x.paper.publishedAt ?? ''))
      .map(({ p, paper }) => ({ paper, ...this.paperAction(p, paper) })),
  );
  /** Stage chosen for the pattern line (?stage=, else the first). */
  protected readonly pattern = computed<ExamPattern | null>(() => {
    const list = this.patterns();
    return list.find((p) => p.id === this.stage()) ?? list[0] ?? null;
  });
  /** Pace / marking of topic tests: the chosen verified stage, else any verified one. */
  private readonly verified = computed(() => (this.pattern()?.available ? this.pattern() : (this.patterns().find((p) => p.available) ?? null)));

  protected readonly practiceCount = signal<number>(10);
  /** null until the student picks a size: each chapter then uses its own default. */
  protected readonly testCount = signal<number | null>(null);
  protected readonly defaultTestCount = DEFAULT_TEST_COUNT;

  protected readonly ctx = computed<TabContext | null>(() => {
    const a = this.active();
    return a
      ? { examId: this.examId(), subjectId: a.id, status: this.status(), practiceCount: this.practiceCount(), testCount: this.testCount(), pattern: this.verified() }
      : null;
  });

  protected readonly nodes = computed(() => {
    const s = this.tree.state();
    return s.status === 'ok' ? (s.data?.nodes ?? null) : null;
  });

  /** md+ (960px): wide enough for the syllabus and the reader side by side. */
  private readonly wide = signal(false);
  /** Every syllabus tab opens its row beside the list (phones go straight to the full pages). */
  protected readonly split = computed(() => this.wide() && this.tab() !== 'full');
  protected readonly reading = computed(() => (this.split() ? this.read() || null : null));
  /** Practice / Mock Test: the row open in the panel (null when ?read= is not a row of this tab). */
  protected readonly panelUnit = computed<PanelUnit | null>(() => {
    const id = this.reading();
    const a = this.active();
    const tab = this.tab();
    if (!id || !a || (tab !== 'practice' && tab !== 'mock')) return null;
    const u = unitsOf(tab, this.nodes(), a.topics).find((x) => x.id === id);
    if (!u) return null;
    const node = findPath(this.nodes() ?? [], id)?.at(-1) ?? null;
    const topic = node ? null : (a.topics.find((x) => x.id === id) ?? null);
    return { ...u, testCount: node?.testDefaults?.count, node, topic, locked: !!(node ?? topic)?.locked };
  });
  protected readonly panelSoon = computed(() => {
    const u = this.panelUnit();
    const c = this.ctx();
    return !!u && !!c && comingSoon(this.tab(), u, c, this.availability());
  });
  /** Reader title until the content has its own: the node, else the subject's topic. */
  protected readonly readTitle = computed(() => {
    const id = this.reading();
    if (!id) return '';
    const path = findPath(this.nodes() ?? [], id);
    if (path?.length) return this.i18n.title(path[path.length - 1]);
    return this.active()?.topics.find((x) => x.id === id)?.name ?? '';
  });

  /** Previous / Next of the reader pane: the order of the list on the left. */
  private readonly readOrder = computed<ReadStep[]>(() => {
    const tab = this.tab();
    const a = this.active();
    if (!a || (tab !== 'notes' && tab !== 'revision')) return [];
    return readingOrder(tab, this.nodes(), a.topics, this.status());
  });
  private readonly nav = computed(() => readNav(this.readOrder(), this.reading()));
  protected readonly prevTarget = computed(() => this.target(this.nav().prev));
  protected readonly nextTarget = computed(() => this.target(this.nav().next));
  /** End of a chapter (notes): practise it next. */
  protected readonly practiceTarget = computed<NavLink | null>(() => {
    const n = this.nav();
    if (this.tab() !== 'notes' || !n.current || !n.lastOfChapter || n.current.locked) return null;
    return { commands: [], queryParams: { tab: 'practice', open: n.current.open, read: null } };
  });
  protected readonly readingDone = computed(() => {
    const id = this.reading();
    return !!id && !!this.status()?.statuses[id]?.notes?.read;
  });

  /** Only ?read= (and ?open= for the next chapter) change: no page reload. */
  private target(s: ReadStep | null): NavTarget | null {
    if (!s) return null;
    return {
      link: { commands: [], queryParams: { read: s.id, open: s.open } },
      title: s.node ? this.i18n.title(s.node) : (s.name ?? ''),
      locked: s.locked,
    };
  }

  /** Notes read to the end, or Next used: ✓ once per topic. */
  protected readEnd(): void {
    const id = this.reading();
    if (id && !this.readingDone()) this.setRead(id, true);
  }

  /** "Mark as read" on / off: ✓ at once, saved on the server (undone if that fails). */
  protected setRead(id: string, on: boolean): void {
    const mark = (v: boolean | undefined) =>
      this.readMarks.update((m) => {
        const next = new Map(m);
        if (v === undefined) next.delete(id);
        else next.set(id, v);
        return next;
      });
    const before = this.readMarks().get(id);
    mark(on);
    const req = on ? this.content.markRead(this.examId(), id) : this.content.unmarkRead(this.examId(), id);
    req.subscribe({ error: () => mark(before) });
  }

  protected readonly progress = computed(() => {
    const a = this.active();
    if (!a || this.tree.state().status !== 'ok') return null;
    const p = progressOf(this.tab(), unitsOf(this.tab(), this.nodes(), a.topics), this.status());
    return p.total ? { ...p, text: this.t(PROGRESS_LABEL[this.tab()], { n: this.i18n.number(p.done), total: this.i18n.number(p.total) }) } : null;
  });

  protected readonly library = computed(() => {
    const s = this.data.state();
    const d = s.status === 'ok' ? s.data : null;
    return d ? { ...libraryLink(this.tab(), d.cat.id, d.exam.id), label: LIBRARY_LABEL[this.tab()] } : null;
  });

  /** Back arrow: the previous page; opened directly (no history) → the exam's category. */
  protected goBack(): void {
    if (typeof window !== 'undefined' && window.history.length > 1) this.location.back();
    else void this.router.navigate(['/exams', this.category()]);
  }

  constructor() {
    this.plan.load();
    // A set / test opened: bring the panel to the top. Closed: its score is new.
    let was = this.run();
    effect(() => {
      const run = this.run();
      if (run === was) return;
      const before = was;
      was = run;
      if (run && run !== before) setTimeout(() => this.el.nativeElement.querySelector('.reader-layout')?.scrollIntoView({ block: 'start' }));
      if (!run) {
        untracked(() => {
          this.statusLoad.reload();
          this.dashLoad.reload();
        });
      }
    });
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(min-width: 960px)');
      this.wide.set(mq.matches);
      const onChange = (e: MediaQueryListEvent) => this.wide.set(e.matches);
      mq.addEventListener('change', onChange);
      inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', onChange));
    }
    // No tab / subject in the URL: reopen where the student was last time in this exam.
    effect(() => {
      const examId = this.examId();
      if (this.tabParam() || this.subject()) return;
      const place = loadPlace(examId);
      if (!place.tab && !place.subject) return;
      untracked(() =>
        void this.router.navigate([], {
          queryParams: { tab: place.tab ?? null, subject: place.subject ?? null, open: place.open ?? null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        }),
      );
    });
    // "My exam" and the old tab pages open this exam next time.
    effect(() => saveLastExam({ category: this.category(), examId: this.examId() }));
    // Remember the place (tab, subject, open chapter) for the next visit.
    effect(() => {
      const a = this.active();
      if (!a) return;
      savePlace(this.examId(), { tab: this.tab(), subject: a.id, open: this.open() || undefined });
    });
  }

  protected closeReader(): void {
    void this.router.navigate([], { queryParams: { read: null }, queryParamsHandling: 'merge' });
  }

  protected setOpen(id: string | null): void {
    void this.router.navigate([], { queryParams: { open: id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** Line under the title: questions · marks · time · negative marking (verified patterns only). */
  protected patternLine(p: ExamPattern): string {
    const n = (v: number) => this.i18n.number(v);
    const parts = [
      p.totalQuestions ? this.t('examHome.questions', { n: n(p.totalQuestions) }) : null,
      p.totalMarks ? this.t('examHome.marks', { n: n(p.totalMarks) }) : null,
      p.durationMinutes ? this.t('examHome.minutes', { n: n(p.durationMinutes) }) : null,
    ];
    const negs = [...new Set(p.sections.map((s) => s.negativePerQuestion))];
    // Banking: a share of each question's marks (marks differ per section, the share does not).
    const shares = [...new Set(p.sections.map((s) => (s.marksPerQuestion ? Math.round((s.negativePerQuestion / s.marksPerQuestion) * 1000) / 1000 : -1)))];
    if (negs.length === 1) parts.push(negs[0] ? this.t('examHome.negative', { n: this.fraction(negs[0]) }) : this.t('examHome.noNegative'));
    else if (shares.length === 1 && shares[0] > 0) parts.push(this.t('examHome.negativeShare', { n: this.fraction(shares[0]) }));
    return parts.filter(Boolean).join(' · ');
  }

  private fraction(v: number): string {
    for (const d of [2, 3, 4, 5]) if (Math.abs(v * d - 1) < 0.01) return `1/${d}`;
    return this.i18n.number(Math.round(v * 100) / 100);
  }

  /** Enough approved questions in every section for a fresh full test. */
  protected ready(p: ExamPattern): boolean {
    return p.available && p.sections.every((s) => s.available >= s.questions);
  }

  private paperAction(p: ExamPattern, paper: MockPaper): { action: I18nKey; link: string[]; query: Record<string, string> } {
    const a = paper.attempt;
    if ((a?.status === 'in_progress' || a?.status === 'expired') && a.sessionId) return { action: 'mock.resume', link: ['/mock-tests/exam', a.sessionId], query: {} };
    if (a?.status === 'completed' && a.resultId) return { action: 'mock.viewResult', link: ['/mock-tests/result', a.resultId], query: {} };
    const query = startQuery({ examId: this.examId(), kind: 'full', patternId: p.id, paperId: paper.id, subjectIds: [], topicIds: [], difficulty: 'mixed' });
    return { action: 'mock.startShort', link: ['/mock-tests/start'], query };
  }

  /** Free plan: full-length tests left on this account (null = Pro / unknown). */
  protected readonly fullLeft = computed(() => {
    const s = this.plan.state();
    return fullMocksLeft(s.status === 'ok' ? s.data : null);
  });
  protected readonly fullTotal = computed(() => {
    const s = this.plan.state();
    return s.status === 'ok' ? (s.data.fullMocks?.total ?? null) : null;
  });

  /** The free full-length test was used: a start opens the upgrade dialog. */
  protected showFullPro(): void {
    this.prompt.show('full');
  }

  protected fullQuery(p: ExamPattern): Record<string, string> {
    return startQuery({ examId: this.examId(), kind: 'full', patternId: p.id, subjectIds: [], topicIds: [], difficulty: 'mixed' });
  }
}
