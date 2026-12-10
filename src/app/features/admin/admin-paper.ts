import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { PaperDetail, ValidationIssue } from '../../core/api/paper.models';
import { PaperApi } from '../../core/api/paper.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { Load, toLoad } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { QuestionVisualView } from '../practice/question-visual';
import { adminErrorKey } from './admin-logic';
import { PaperNav } from './paper-nav';
import { PAPER_STATUS_KEYS, PaperAction, editable, flaggedQuestions, marks, newWarnings, paperActions, paperTone } from './paper-logic';

/** A step that needs a second look before it is sent. */
type Pending =
  | { kind: 'approve' | 'publish'; warnings: ValidationIssue[] }
  | { kind: 'unpublish' }
  | { kind: 'reject' }
  | null;

const ACTION_UI: Record<PaperAction, { label: I18nKey; icon: IconName; variant: 'primary' | 'secondary' | 'danger' }> = {
  approve: { label: 'paper.approve', icon: 'check', variant: 'primary' },
  publish: { label: 'paper.publish', icon: 'globe', variant: 'primary' },
  unpublish: { label: 'paper.unpublish', icon: 'eyeOff', variant: 'secondary' },
  reject: { label: 'paper.reject', icon: 'x', variant: 'danger' },
  newVersion: { label: 'paper.newVersion', icon: 'layers', variant: 'secondary' },
  revalidate: { label: 'paper.revalidate', icon: 'refresh', variant: 'secondary' },
};

/** /admin/papers/:paperId — full paper with its validation report, review and publishing. */
@Component({
  selector: 'app-admin-paper',
  imports: [RouterLink, Button, Icon, Skeleton, StateMessage, PaperNav, QuestionVisualView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-paper.html',
  styleUrl: './admin-paper.scss',
})
export class AdminPaperPage {
  readonly paperId = input.required<string>();

  private readonly api = inject(PaperApi);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly statusKeys = PAPER_STATUS_KEYS;
  protected readonly tone = paperTone;
  protected readonly ui = ACTION_UI;
  protected readonly marks = marks;
  protected readonly letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  protected readonly paper = signal<Load<PaperDetail>>({ status: 'loading' });
  protected readonly busy = signal<string | null>(null);
  protected readonly pending = signal<Pending>(null);
  protected readonly reason = signal('');
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);

  private readonly data = computed(() => {
    const p = this.paper();
    return p.status === 'ok' ? p.data : null;
  });
  protected readonly actions = computed(() => {
    const p = this.data();
    return p ? paperActions(p.status) : [];
  });
  protected readonly flagged = computed(() => {
    const p = this.data();
    return p ? flaggedQuestions(p) : new Set<number>();
  });
  protected readonly canReplace = computed(() => {
    const p = this.data();
    return !!p && editable(p.status);
  });

  constructor() {
    effect(() => {
      const id = this.paperId();
      untracked(() => this.load(id));
    });
  }

  protected load(id = this.paperId()): void {
    this.pending.set(null);
    this.message.set(null);
    toLoad(this.api.paper(id)).subscribe((l) => this.paper.set(l));
  }

  protected act(a: PaperAction, p: PaperDetail): void {
    this.message.set(null);
    switch (a) {
      case 'approve':
      case 'publish': {
        // Approval shows every warning; publishing only those that appeared after approval.
        const warnings = a === 'approve' ? p.warnings : newWarnings(p);
        if (warnings.length) this.pending.set({ kind: a, warnings });
        else this.send(a, a === 'approve' ? this.api.review(p.id, true) : this.api.publish(p.id), a === 'approve' ? 'paper.statusApproved' : 'paper.statusPublished');
        return;
      }
      case 'unpublish':
        this.pending.set({ kind: 'unpublish' });
        return;
      case 'reject':
        this.reason.set('');
        this.pending.set({ kind: 'reject' });
        return;
      case 'newVersion':
        this.send(a, this.api.newVersion(p.id), 'paper.newVersionDone', true);
        return;
      case 'revalidate':
        this.send(a, this.api.revalidate(p.id), 'admin.saved');
        return;
    }
  }

  protected confirm(p: PaperDetail): void {
    const pend = this.pending();
    if (!pend) return;
    switch (pend.kind) {
      case 'approve':
        this.send('approve', this.api.review(p.id, true, undefined, pend.warnings.map((w) => w.code)), 'paper.statusApproved');
        return;
      case 'publish':
        this.send('publish', this.api.publish(p.id, pend.warnings.map((w) => w.code)), 'paper.statusPublished');
        return;
      case 'unpublish':
        this.send('unpublish', this.api.unpublish(p.id), 'paper.statusUnpublished');
        return;
      case 'reject': {
        const why = this.reason().trim();
        if (why) this.send('reject', this.api.review(p.id, false, why), 'paper.statusRejected');
        return;
      }
    }
  }

  protected replace(p: PaperDetail, index: number): void {
    this.message.set(null);
    this.send(`replace-${index}`, this.api.replaceQuestion(p.id, index), 'paper.replaced');
  }

  private send(id: string, req: Observable<PaperDetail>, done: I18nKey, open = false): void {
    if (this.busy()) return;
    this.busy.set(id);
    req.subscribe({
      next: (d) => {
        this.busy.set(null);
        this.pending.set(null);
        this.message.set({ text: this.t(done), ok: true });
        if (open && d.id && d.id !== this.paperId()) {
          void this.router.navigate(['/admin/mock-setup/papers', d.id]);
        } else {
          this.paper.set({ status: 'ok', data: d });
        }
      },
      error: (e: unknown) => {
        this.busy.set(null);
        this.message.set({ text: this.errorText(e), ok: false });
      },
    });
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected meta(p: PaperDetail): string {
    return [p.examName, p.stage, this.t(p.language === 'hi' ? 'paper.hindi' : 'paper.english')].filter(Boolean).join(' · ');
  }

  protected figures(p: PaperDetail): string {
    return this.t('admin.patternFigures', { questions: p.totalQuestions, marks: marks(p.totalMarks), minutes: p.durationMinutes });
  }

  protected n(v: number): string {
    return this.i18n.number(v);
  }
}
