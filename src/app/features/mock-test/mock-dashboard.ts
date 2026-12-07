import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { ExamPattern, LibrarySet, MockPaper } from '../../core/api/mock.models';
import { MockApi } from '../../core/api/mock.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { startQuery } from './mock-logic';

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

  protected setScore(s: LibrarySet): string {
    const st = s.stats;
    if (st.latestScore == null || st.latestMaxScore == null) return '';
    return `${this.i18n.number(st.latestScore)} / ${this.i18n.number(st.latestMaxScore)}`;
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected kindLabel(s: LibrarySet): string {
    return this.t(s.mockKind === 'full' ? 'mock.kindFull' : 'mock.kindCustom');
  }
}
