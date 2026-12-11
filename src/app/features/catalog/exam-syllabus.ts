import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ContentApi } from '../../core/api/content.service';
import { Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of } from 'rxjs';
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
import { loader } from '../../shared/load';
import { subjectIcon } from '../../shared/subject-icon';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { startQuery } from '../mock-test/mock-logic';
import {
  EXAM_TABS,
  ExamTab,
  PRACTICE_COUNTS,
  TEST_COUNTS,
  DEFAULT_TEST_COUNT,
  TabContext,
  asTab,
  libraryLink,
  loadPlace,
  progressOf,
  saveLastExam,
  savePlace,
  unitsOf,
} from './exam-home-logic';
import { SyllabusBrowser } from './syllabus-browser';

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
 * URL has none. Buttons lead to the existing notes / revision / practice /
 * mock pages.
 */
@Component({
  selector: 'app-exam-syllabus',
  imports: [RouterLink, Icon, Skeleton, StateMessage, SyllabusBrowser, ContentReader],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  /** Notes / Quick Revision on md+: id open in the reader pane beside the syllabus. */
  readonly read = input<string>();

  protected readonly tab = computed<ExamTab>(() => asTab(this.tabParam()) ?? 'notes');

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
    this.activity.topicStatus(examId, subjectId).pipe(catchError(() => of(null))),
  );
  protected readonly status = computed<SubjectStatus | null>(() => {
    const s = this.statusLoad.state();
    return s.status === 'ok' ? s.data : null;
  });

  /** Exam patterns (full mocks per stage); a failure only hides the pattern line. */
  private readonly dashLoad = loader(
    computed(() => ({ examId: this.examId(), lang: this.i18n.practiceLanguage() })),
    ({ examId, lang }) => this.mockApi.dashboard(examId, lang).pipe(catchError(() => of(null as MockDashboard | null))),
  );
  private readonly dash = computed(() => {
    const s = this.dashLoad.state();
    return s.status === 'ok' ? s.data : null;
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
  /** Notes and Quick Revision open their content beside the list (phones keep the full pages). */
  protected readonly split = computed(() => this.wide() && (this.tab() === 'notes' || this.tab() === 'revision'));
  protected readonly reading = computed(() => (this.split() ? this.read() || null : null));
  /** Reader title until the content has its own: the node, else the subject's topic. */
  protected readonly readTitle = computed(() => {
    const id = this.reading();
    if (!id) return '';
    const path = findPath(this.nodes() ?? [], id);
    if (path?.length) return this.i18n.title(path[path.length - 1]);
    return this.active()?.topics.find((x) => x.id === id)?.name ?? '';
  });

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

  protected fullQuery(p: ExamPattern): Record<string, string> {
    return startQuery({ examId: this.examId(), kind: 'full', patternId: p.id, subjectIds: [], topicIds: [], difficulty: 'mixed' });
  }
}
