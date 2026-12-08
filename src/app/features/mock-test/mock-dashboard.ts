import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { ExamPattern, MockPaper, PaperAttemptStatus } from '../../core/api/mock.models';
import { I18nKey } from '../../core/i18n/i18n';
import { MockApi } from '../../core/api/mock.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { startQuery } from './mock-logic';

/** One row of the mock test list. */
interface MockRow {
  id: string;
  title: string;
  minutes: number;
  added: string;
  status: PaperAttemptStatus;
  action: I18nKey;
  link: string[];
  query: Record<string, string>;
}

/**
 * /mock-tests[?exam=…] — resume an unfinished test, start a full-length test
 * (pattern or published paper), build a custom test, see recent tests.
 */
@Component({
  selector: 'app-mock-dashboard',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-dashboard.html',
  styleUrl: './mock-dashboard.scss',
})
export class MockDashboardPage {
  private readonly api = inject(MockApi);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** Query param: exam to show (default: the exam chosen at sign-up). */
  readonly exam = input<string>();

  protected readonly examId = computed(() => this.exam() || this.auth.user()?.targetExamId || '');

  protected readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });

  private readonly key = computed(() => (this.examId() ? { examId: this.examId(), lang: this.i18n.practiceLanguage() } : null));
  protected readonly dash = loader(this.key, (k) => this.api.dashboard(k.examId, k.lang));

  protected pickExam(examId: string): void {
    void this.router.navigate([], { queryParams: { exam: examId }, replaceUrl: true });
  }

  protected fullQuery(p: ExamPattern): Record<string, string> {
    return startQuery({ examId: this.examId(), kind: 'full', patternId: p.id, subjectIds: [], topicIds: [], difficulty: 'mixed' });
  }

  protected paperQuery(p: ExamPattern, paper: MockPaper): Record<string, string> {
    return startQuery({
      examId: this.examId(),
      kind: 'full',
      patternId: p.id,
      paperId: paper.id,
      subjectIds: [],
      topicIds: [],
      difficulty: 'mixed',
    });
  }

  /** Enough approved questions for every section. */
  protected ready(p: ExamPattern): boolean {
    return p.available && p.sections.every((s) => s.available >= s.questions);
  }


  private readonly examName = computed(
    () => this.categories().flatMap((c) => c.exams).find((e) => e.id === this.examId())?.name ?? this.examId(),
  );

  /**
   * Every full-length mock test of the exam, one row each: published papers
   * (newest first), then a fresh full test per pattern that has enough
   * approved questions. Custom tests and recent sets are not shown here.
   */
  protected readonly rows = computed<MockRow[]>(() => {
    const s = this.dash.state();
    if (s.status !== 'ok') return [];
    const papers = s.data.patterns
      .flatMap((p) => (p.papers ?? []).map((paper) => ({ p, paper })))
      .sort((x, y) => (y.paper.publishedAt ?? '').localeCompare(x.paper.publishedAt ?? ''))
      .map(({ p, paper }): MockRow => {
        const st = paper.attempt?.status ?? 'not_attempted';
        const base = { id: paper.id, title: paper.title, minutes: paper.durationMinutes, added: this.shortDate(paper.publishedAt), status: st };
        if ((st === 'in_progress' || st === 'expired') && paper.attempt?.sessionId)
          return { ...base, action: 'mock.resume', link: ['/mock-tests/exam', paper.attempt.sessionId], query: {} };
        if (st === 'completed' && paper.attempt?.resultId)
          return { ...base, action: 'mock.viewResult', link: ['/mock-tests/result', paper.attempt.resultId], query: {} };
        return { ...base, action: 'mock.startShort', link: ['/mock-tests/start'], query: this.paperQuery(p, paper) };
      });
    const fresh = s.data.patterns.filter((p) => this.ready(p)).map((p): MockRow => {
      const name = this.t('mock.fullMock', { exam: this.examName() });
      return {
        id: 'pattern:' + p.id,
        title: s.data.patterns.length > 1 ? `${name} · ${p.stage}` : name,
        minutes: p.durationMinutes ?? 0,
        added: '',
        status: 'not_attempted',
        action: 'mock.startShort',
        link: ['/mock-tests/start'],
        query: this.fullQuery(p),
      };
    });
    return [...papers, ...fresh];
  });

  /** Short badge from the exam name, e.g. IBPS PO → IP. */
  protected readonly badge = computed(() => {
    const words = this.examName().replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/);
    return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  });

  /** "7 Aug" style date. */
  protected shortDate(iso: string | null | undefined): string {
    return iso ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' }).format(new Date(iso)) : '';
  }


}
