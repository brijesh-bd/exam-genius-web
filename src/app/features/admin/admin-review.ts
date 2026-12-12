import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { ReviewDetail, ReviewItem, ReviewKind, ReviewQuery } from '../../core/api/content.models';
import { ContentAdminApi } from '../../core/api/content.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { Load, loader, toLoad } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { NoteBody } from '../notes/note-body';

const KINDS: { id: ReviewKind | null; label: I18nKey }[] = [
  { id: null, label: 'admin.filterAll' },
  { id: 'notes', label: 'gen.typeNotes' },
  { id: 'revision', label: 'gen.typeRevision' },
  { id: 'questions', label: 'gen.typeQuestions' },
];

const keyOf = (i: Pick<ReviewItem, 'kind' | 'id'>): string => `${i.kind}:${i.id}`;

/**
 * /admin/review — Review / Publish generated notes, revision and questions.
 * A note is published only with a diagram that can be drawn; the "Diagram
 * missing" tab lists the others and makes just their diagram.
 */
@Component({
  selector: 'app-admin-review',
  imports: [NoteBody, Button, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-review.html',
  styleUrl: './admin-review.scss',
})
export class AdminReviewPage {
  private readonly api = inject(ContentAdminApi);
  private readonly catalog = inject(CatalogService);
  private readonly toasts = inject(ToastService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly kinds = KINDS;
  protected readonly keyOf = keyOf;

  private readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly exams = computed(() => this.cats().flatMap((c) => c.exams.map((e) => ({ id: e.id, name: e.name }))));

  protected readonly status = signal<ReviewQuery['status']>('draft');
  protected readonly kind = signal<ReviewKind | null>(null);
  protected readonly examId = signal<string>('');
  protected readonly page = signal(1);

  private readonly query = computed<ReviewQuery>(() => ({
    status: this.status(),
    kind: this.status() === 'diagram' ? undefined : (this.kind() ?? undefined),
    examId: this.examId() || undefined,
    page: this.page(),
  }));
  protected readonly list = loader(this.query, (q) => this.api.review(q));

  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal<string | null>(null);
  protected readonly openKey = signal<string | null>(null);
  protected readonly preview = signal<Load<ReviewDetail> | null>(null);

  protected readonly items = computed<ReviewItem[]>(() => {
    const s = this.list.state();
    return s.status === 'ok' ? s.data.items : [];
  });
  protected readonly pages = computed(() => {
    const s = this.list.state();
    return s.status === 'ok' ? Math.max(1, Math.ceil(s.data.total / Math.max(1, s.data.pageSize))) : 1;
  });
  protected readonly allChecked = computed(() => this.items().length > 0 && this.items().every((i) => this.selected().has(keyOf(i))));

  protected setStatus(s: ReviewQuery['status']): void {
    this.status.set(s);
    this.reset();
  }

  protected setKind(k: ReviewKind | null): void {
    this.kind.set(k);
    this.reset();
  }

  protected setExam(id: string): void {
    this.examId.set(id);
    this.reset();
  }

  protected goPage(p: number): void {
    this.page.set(p);
    this.selected.set(new Set());
  }

  private reset(): void {
    this.page.set(1);
    this.selected.set(new Set());
    this.openKey.set(null);
  }

  protected toggle(i: ReviewItem, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(keyOf(i));
    else next.delete(keyOf(i));
    this.selected.set(next);
  }

  protected toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.items().map(keyOf)) : new Set());
  }

  protected togglePreview(i: ReviewItem): void {
    const k = keyOf(i);
    if (this.openKey() === k) {
      this.openKey.set(null);
      return;
    }
    this.openKey.set(k);
    this.preview.set(null);
    toLoad(this.api.reviewItem(i.kind, i.id)).subscribe((s) => {
      if (this.openKey() === k) this.preview.set(s);
    });
  }

  private selectedRefs(): { kind: ReviewKind; id: string }[] {
    return this.items()
      .filter((i) => this.selected().has(keyOf(i)))
      .map((i) => ({ kind: i.kind, id: i.id }));
  }

  protected publishSelected(): void {
    const refs = this.selectedRefs();
    if (refs.length) this.publish(refs, 'bulk');
  }

  protected publish(refs: { kind: ReviewKind; id: string }[], busyKey: string): void {
    if (this.busy()) return;
    this.busy.set(busyKey);
    this.api.publish(refs).subscribe({
      next: (r) => {
        const blocked = r.blocked?.length ?? 0;
        const n = this.i18n.number(r.published);
        this.done(blocked ? this.t('review.publishedSome', { n, m: this.i18n.number(blocked) }) : this.t('review.published', { n }));
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected unpublish(i: ReviewItem): void {
    if (this.busy()) return;
    this.busy.set('un:' + keyOf(i));
    this.api.unpublish([{ kind: i.kind, id: i.id }]).subscribe({
      next: () => this.done(this.t('review.unpublished')),
      error: (e: unknown) => this.fail(e),
    });
  }

  protected regenerate(i: ReviewItem): void {
    if (this.busy()) return;
    this.busy.set('re:' + keyOf(i));
    this.api.regenerate(i.kind, i.id).subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.show(this.t('review.regenStarted'), { label: this.t('review.seeJobs'), link: '/admin/content' });
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  /** This note cannot be published as it is. */
  protected noDiagram(i: ReviewItem): boolean {
    return i.kind === 'notes' && (i.diagram === 'missing' || i.diagram === 'invalid');
  }

  protected fixSelected(): void {
    this.fixDiagrams({ ids: this.selectedRefs().map((r) => r.id) }, 'fix-bulk');
  }

  protected fixAll(): void {
    this.fixDiagrams({ all: true, examId: this.examId() || undefined }, 'fix-all');
  }

  /** Makes only the diagram (a background job); the text of the note stays. */
  protected fixDiagrams(target: Parameters<ContentAdminApi['fixDiagrams']>[0], busyKey: string): void {
    if (this.busy()) return;
    this.busy.set(busyKey);
    this.api.fixDiagrams(target).subscribe({
      next: (job) => {
        this.busy.set(null);
        this.selected.set(new Set());
        if (job) this.toasts.show(this.t('review.diagramStarted', { n: this.i18n.number(job.counts.total) }), { label: this.t('review.seeJobs'), link: '/admin/content' });
        else this.toasts.show(this.t('review.diagramNothing'));
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  private done(text: string): void {
    this.busy.set(null);
    this.selected.set(new Set());
    this.openKey.set(null);
    this.toasts.show(text);
    this.list.reload();
  }

  private fail(e: unknown): void {
    this.busy.set(null);
    this.toasts.show(this.i18n.apiError(e));
  }

  protected kindLabel(k: ReviewKind): I18nKey {
    return KINDS.find((x) => x.id === k)?.label ?? 'gen.typeNotes';
  }

  protected dateTime(iso?: string | null): string {
    return iso
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : '';
  }
}
