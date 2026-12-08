import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ExamCategory, ExamSyllabus, LastPracticeConfig } from '../../core/api/api.models';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { practiceLink } from '../practice/practice-link';

export interface ContinueItem {
  examName: string;
  title: string;
  commands: string[];
  queryParams: Record<string, string>;
}

/** Builds the card from the backend's "last practice" config; null if it can't be resolved. */
export function toContinueItem(
  cfg: LastPracticeConfig | null,
  cats: ExamCategory[],
  syllabus: ExamSyllabus | null,
): ContinueItem | null {
  if (!cfg || cfg.mode !== 'topics') return null;
  const exam = cats.flatMap((c) => c.exams).find((e) => e.id === cfg.examId);
  if (!exam) return null;
  const topicId = cfg.topicIds?.[0];
  const nodeId = cfg.selectedNodeIds?.[0];
  const subjectId = cfg.subjectIds?.[0];
  const subjects = syllabus?.subjects ?? [];
  if (nodeId) {
    const subject = subjects.find((s) => s.id === subjectId);
    const link = practiceLink(exam.id, nodeId, { scope: 'node', subjectId });
    return { examName: exam.name, title: subject?.name ?? exam.name, ...link };
  }
  if (topicId) {
    const subject = subjects.find((s) => s.topics.some((t) => t.id === topicId));
    const topic = subject?.topics.find((t) => t.id === topicId);
    if (!topic) return null;
    return { examName: exam.name, title: topic.name, ...practiceLink(exam.id, topic.id, { subjectId: subject?.id }) };
  }
  return null;
}

/**
 * "Continue where you left off": shown only when the backend has a last
 * practice for this user. Non-essential, so loading/errors render nothing.
 */
@Component({
  selector: 'app-continue-card',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (item(); as c) {
      <section aria-labelledby="continue-title">
        <h2 id="continue-title" class="section-title">{{ title() || t('home.continue') }}</h2>
        <a class="card" [routerLink]="c.commands" [queryParams]="c.queryParams">
          <span class="icon"><ui-icon name="pencil" /></span>
          <span class="text">
            <strong lang="en">{{ c.title }}</strong>
            <span lang="en">{{ c.examName }}</span>
          </span>
          <span class="cta">{{ t('home.continueAction') }} <ui-icon name="chevronRight" [size]="18" /></span>
        </a>
      </section>
    }
  `,
  styles: `
    .section-title { margin: 0 0 var(--space-4); font-size: var(--fs-xl); }
    .card {
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3) var(--space-4);
      padding: var(--space-4) var(--space-5); color: var(--color-text); text-decoration: none;
      background: linear-gradient(135deg, var(--color-primary-soft), var(--color-surface) 75%);
      border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .card:hover { border-color: var(--color-primary); }
    .icon {
      display: grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0;
      color: var(--color-primary); background: var(--color-surface); border-radius: var(--radius-md);
    }
    .text { display: flex; flex: 1; flex-direction: column; min-width: 0; }
    .text span { font-size: var(--fs-sm); color: var(--color-text-muted); }
    .cta { display: inline-flex; align-items: center; gap: var(--space-1); font-weight: 600; color: var(--color-primary); }
  `,
})
export class ContinueCard {
  /** Heading text (default "Continue where you left off"). */
  readonly title = input<string>();
  private readonly practice = inject(PracticeApi);
  private readonly catalog = inject(CatalogService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly item = toSignal(
    this.practice.lastConfig().pipe(
      switchMap((cfg) =>
        !cfg
          ? of(null)
          : combineLatest([
              this.catalog.categories(),
              this.catalog.syllabus(cfg.examId).pipe(catchError(() => of(null))),
            ]).pipe(map(([cats, syl]) => toContinueItem(cfg, cats, syl))),
      ),
      catchError(() => of(null)),
    ),
    { initialValue: null },
  );
}
