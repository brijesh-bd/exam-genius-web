import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BankQuestion, BankQuestionStatus } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { LETTERS } from '../practice/practice-runner';
import { adminErrorKey } from './admin-logic';

/**
 * /admin/questions — questions students reported (hidden from every set at
 * once) and fallback-model questions waiting for review. Approve puts a
 * question back (optionally with a corrected answer key); reject removes it.
 */
@Component({
  selector: 'app-admin-questions',
  imports: [Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-questions.html',
  styleUrl: './admin-questions.scss',
})
export class AdminQuestionsPage {
  private readonly api = inject(AdminApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  protected readonly filters: { id: BankQuestionStatus; key: I18nKey }[] = [
    { id: 'reported', key: 'adminQ.reported' },
    { id: 'needs_review', key: 'adminQ.needsReview' },
    { id: 'pending', key: 'adminQ.pending' },
    { id: 'rejected', key: 'adminQ.rejected' },
  ];

  protected readonly status = signal<BankQuestionStatus>('reported');
  protected readonly page = signal(1);
  private readonly query = computed(() => ({ status: this.status(), page: this.page() }));
  protected readonly data = loader(this.query, (q) => this.api.questions(q.status, q.page));

  /** Answer key the admin picked per question (before approving). */
  protected readonly keyFix = signal<Record<string, number>>({});
  protected readonly busyId = signal<string | null>(null);
  protected readonly message = signal('');

  protected setStatus(s: BankQuestionStatus): void {
    this.status.set(s);
    this.page.set(1);
    this.message.set('');
  }

  protected chosen(q: BankQuestion): number {
    return this.keyFix()[q.id] ?? q.correctIndex;
  }

  protected pick(q: BankQuestion, i: number): void {
    this.keyFix.update((m) => ({ ...m, [q.id]: i }));
  }

  protected reasonText(r: string): string {
    return this.t(`report.${r}` as I18nKey);
  }

  protected review(q: BankQuestion, action: 'approve' | 'reject'): void {
    const fixed = this.chosen(q) !== q.correctIndex ? this.chosen(q) : undefined;
    this.busyId.set(q.id);
    this.api.reviewQuestion(q.id, action, action === 'approve' ? fixed : undefined).subscribe({
      next: () => {
        this.busyId.set(null);
        this.message.set(this.t(action === 'approve' ? 'adminQ.approved' : 'adminQ.removed'));
        this.data.reload();
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.message.set(this.errorText(e));
      },
    });
  }

  protected pages(total: number, size: number): number {
    return Math.max(1, Math.ceil(total / size));
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }
}
