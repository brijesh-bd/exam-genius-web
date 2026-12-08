import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { ActivityApi, SubjectStatus } from '../../core/api/activity.service';
import { CatalogService } from '../../core/api/catalog.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';
import { startQuery } from '../mock-test/mock-logic';
import { practiceLink } from '../practice/practice-link';
import { Link, TEST_COUNTS } from './exam-home-logic';

export type NextStepKind = 'revision' | 'practice' | 'test';

export interface NextStepInput {
  step: NextStepKind;
  examId: string;
  /** Final sub-topic (scope 'node') or flat / chapter topic (scope 'topic'). */
  id: string;
  scope: 'node' | 'topic';
  subjectId?: string | null;
  /** Revision → practice: the sub-topic the student came from. */
  nodeId?: string | null;
}

/** Root chapter node of a chapter topic (the shortest node mapped to it). */
function chapterNode(status: SubjectStatus, chapterTopic: string): string | null {
  const ids = Object.entries(status.chapterOf).filter(([, t]) => t === chapterTopic).map(([id]) => id);
  return ids.sort((a, b) => a.length - b.length)[0] ?? null;
}

/**
 * Where the learning path goes next for a topic: notes → revision → practice
 * → topic test. Pure: [status] is GET /me/topic-status of the topic's subject,
 * [categoryId] the exam's category. Null when the target cannot be found.
 */
export function nextStepLink(i: NextStepInput, subjectId: string | null, status: SubjectStatus | null, categoryId: string | null): Link | null {
  const chapter = i.scope === 'topic' ? i.id : (status?.chapterOf[i.id] ?? null);
  switch (i.step) {
    case 'revision':
      if (!chapter) return null;
      return {
        commands: ['/revision', i.examId, chapter],
        queryParams: { ...(subjectId ? { subject: subjectId } : {}), ...(i.scope === 'node' ? { node: i.id } : {}) },
      };
    case 'practice': {
      if (i.nodeId) return practiceLink(i.examId, i.nodeId, { scope: 'node', subjectId: subjectId ?? undefined });
      // A subject without a concept tree practises the chapter itself.
      if (status && !Object.keys(status.chapterOf).length) return practiceLink(i.examId, i.id, { subjectId: subjectId ?? undefined });
      // Tree subject: pick a sub-topic of this chapter on the exam page.
      const open = status && chapter ? chapterNode(status, chapter) : null;
      if (!categoryId || !subjectId) return null;
      return { commands: ['/exams', categoryId, i.examId], queryParams: { tab: 'practice', subject: subjectId, ...(open ? { open } : {}) } };
    }
    case 'test':
      if (!chapter) return null;
      return {
        commands: ['/mock-tests/start'],
        queryParams: startQuery({ examId: i.examId, kind: 'chapter', subjectIds: subjectId ? [subjectId] : [], topicIds: [chapter], difficulty: 'mixed', count: TEST_COUNTS[0] }),
      };
  }
}

const LABEL = { revision: 'next.revision', practice: 'next.practice', test: 'next.test' } as const;
const ICON: Record<NextStepKind, IconName> = { revision: 'refresh', practice: 'pencil', test: 'clipboard' };

/** "Now revise this" / "Now practise this" / "Take a test on this topic" — renders nothing until resolved. */
@Component({
  selector: 'app-next-step',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (link(); as l) {
      <a class="next" [routerLink]="l.commands" [queryParams]="l.queryParams">
        <span class="label">{{ t('next.title') }}</span>
        <span class="go"><ui-icon [name]="icon()" [size]="18" />{{ t(label()) }}<ui-icon name="chevronRight" [size]="18" /></span>
      </a>
    }
  `,
  styles: `
    :host { display: block; }
    .next {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2) var(--space-4);
      padding: var(--space-4) var(--space-5); color: var(--color-text); text-decoration: none;
      background: var(--color-primary-soft); border: 1px solid var(--color-primary); border-radius: var(--radius-lg);
    }
    .next:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .label { font-size: var(--fs-sm); color: var(--color-text-muted); }
    .go { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 600; color: var(--color-primary); min-height: 44px; }
  `,
})
export class NextStep {
  private readonly activity = inject(ActivityApi);
  private readonly catalog = inject(CatalogService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly step = input.required<NextStepKind>();
  readonly examId = input.required<string>();
  readonly id = input.required<string>();
  readonly scope = input<'node' | 'topic'>('topic');
  readonly subjectId = input<string | null | undefined>(null);
  readonly nodeId = input<string | null | undefined>(null);

  protected readonly label = computed(() => LABEL[this.step()]);
  protected readonly icon = computed(() => ICON[this.step()]);

  private readonly spec = computed<NextStepInput>(() => ({
    step: this.step(), examId: this.examId(), id: this.id(), scope: this.scope(), subjectId: this.subjectId(), nodeId: this.nodeId(),
  }));

  protected readonly link = toSignal(
    toObservable(this.spec).pipe(switchMap((i) => this.resolve(i).pipe(catchError(() => of(null))))),
    { initialValue: null },
  );

  private resolve(i: NextStepInput): Observable<Link | null> {
    return combineLatest([this.catalog.categories(), this.catalog.syllabus(i.examId)]).pipe(
      switchMap(([cats, syllabus]) => {
        const categoryId = cats.find((c) => c.exams.some((e) => e.id === i.examId))?.id ?? null;
        const subjectId = i.subjectId || syllabus.subjects.find((s) => s.topics.some((t) => t.id === i.id))?.id || null;
        if (!subjectId) return of(nextStepLink(i, null, null, categoryId));
        return this.activity.topicStatus(i.examId, subjectId).pipe(map((st) => nextStepLink(i, subjectId, st, categoryId)));
      }),
    );
  }
}
