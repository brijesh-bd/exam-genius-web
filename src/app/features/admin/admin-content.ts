import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { ContentEstimate, ContentLang, ContentNode, ContentType, GenerateBody } from '../../core/api/content.models';
import { ContentAdminApi } from '../../core/api/content.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { AdminContentJobs } from './admin-content-jobs';
import { bestStatus, checkState, formatEta, formatUsd, leafIds, toggleNode } from './content-logic';
import { SyllabusCheck } from './syllabus-check';

const TYPES: { id: ContentType; label: I18nKey }[] = [
  { id: 'notes', label: 'gen.typeNotes' },
  { id: 'revision', label: 'gen.typeRevision' },
  { id: 'questions', label: 'gen.typeQuestions' },
];
const COUNTS = [20, 50, 100] as const;
type LangChoice = 'hi' | 'en' | 'both';
const LANGS: { id: LangChoice; label: I18nKey }[] = [
  { id: 'hi', label: 'gen.langHi' },
  { id: 'en', label: 'gen.langEn' },
  { id: 'both', label: 'gen.langBoth' },
];

/**
 * /admin/content — कंटेंट जनरेटर: pick exam → subjects / chapters / subtopics,
 * choose what to make, see the estimate, confirm, then follow the job.
 */
@Component({
  selector: 'app-admin-content',
  imports: [NgTemplateOutlet, Button, Icon, Skeleton, StateMessage, SyllabusCheck, AdminContentJobs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-content.html',
  styleUrl: './admin-content.scss',
})
export class AdminContentPage {
  private readonly api = inject(ContentAdminApi);
  private readonly catalog = inject(CatalogService);
  private readonly toasts = inject(ToastService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly types = TYPES;
  protected readonly counts = COUNTS;
  protected readonly langs = LANGS;
  protected readonly checkState = checkState;
  protected readonly bestStatus = bestStatus;
  protected readonly usd = formatUsd;

  /** undefined while loading, null on error. */
  protected readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of(null))), { initialValue: undefined });
  protected readonly exams = computed(() => (this.cats() ?? []).flatMap((c) => c.exams.map((e) => ({ id: e.id, name: e.name, group: c.name }))));
  protected readonly catsFailed = computed(() => this.cats() === null);

  protected readonly examId = signal<string | null>(null);
  protected readonly tree = loader(this.examId, (id) => this.api.tree(id));
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly checking = signal(false);
  private readonly jobsPanel = viewChild(AdminContentJobs);

  // Options
  protected readonly chosenTypes = signal<ReadonlySet<ContentType>>(new Set(['notes', 'revision', 'questions']));
  protected readonly count = signal<20 | 50 | 100>(50);
  protected readonly lang = signal<LangChoice>('hi');
  protected readonly skipExisting = signal(true);

  // Estimate → confirm → start
  protected readonly estimate = signal<ContentEstimate | null>(null);
  protected readonly estimating = signal(false);
  protected readonly starting = signal(false);
  protected readonly formError = signal<unknown>(null);

  protected readonly canEstimate = computed(() => !!this.examId() && this.selected().size > 0 && this.chosenTypes().size > 0);

  private readonly body = computed<GenerateBody | null>(() => {
    const examId = this.examId();
    if (!examId) return null;
    const l = this.lang();
    const langs: ContentLang[] = l === 'both' ? ['hi', 'en'] : [l];
    return {
      examId,
      nodeIds: [...this.selected()],
      types: TYPES.map((x) => x.id).filter((x) => this.chosenTypes().has(x)),
      count: this.count(),
      langs,
      skipExisting: this.skipExisting(),
    };
  });

  constructor() {
    // Any change to the request invalidates the shown estimate.
    effect(() => {
      this.body();
      untracked(() => this.estimate.set(null));
    });
    // A new exam: fresh selection.
    effect(() => {
      this.examId();
      untracked(() => {
        this.selected.set(new Set());
        this.expanded.set(new Set());
        this.checking.set(false);
      });
    });
  }

  protected pickExam(id: string): void {
    this.examId.set(id || null);
  }

  protected isOpen(id: string): boolean {
    return this.expanded().has(id);
  }

  protected toggleOpen(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected toggle(node: Pick<ContentNode, 'id' | 'leaf' | 'children'>): void {
    this.selected.set(toggleNode(node, this.selected()));
  }

  protected subjectNode(s: { id: string; children: ContentNode[] }): ContentNode {
    return { id: s.id, name: '', leaf: false, children: s.children };
  }

  protected leafCount(node: Pick<ContentNode, 'id' | 'leaf' | 'children'>): number {
    return leafIds(node).length;
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  protected toggleType(id: ContentType, on: boolean): void {
    const next = new Set(this.chosenTypes());
    if (on) next.add(id);
    else next.delete(id);
    this.chosenTypes.set(next);
  }

  protected questionsText(n: ContentNode): string {
    const approved = n.status?.questions?.approved ?? 0;
    return `${this.i18n.number(approved)}/${this.i18n.number(this.count())}`;
  }

  protected eta(sec: number): string {
    return formatEta(sec);
  }

  protected getEstimate(): void {
    const b = this.body();
    if (!b || !this.canEstimate() || this.estimating()) return;
    this.estimating.set(true);
    this.formError.set(null);
    this.api.estimate(b).subscribe({
      next: (e) => {
        this.estimate.set(e);
        this.estimating.set(false);
      },
      error: (e: unknown) => {
        this.formError.set(e);
        this.estimating.set(false);
      },
    });
  }

  protected start(): void {
    const b = this.body();
    if (!b || !this.estimate() || this.starting()) return;
    this.starting.set(true);
    this.formError.set(null);
    this.api.start(b).subscribe({
      next: (job) => {
        this.starting.set(false);
        this.estimate.set(null);
        this.toasts.show(this.t('gen.started'));
        this.jobsPanel()?.follow(job.id);
      },
      error: (e: unknown) => {
        this.formError.set(e);
        this.starting.set(false);
      },
    });
  }
}
