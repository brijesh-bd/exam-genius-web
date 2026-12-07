import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuditRow } from '../../core/api/audit.models';
import { AuditApi } from '../../core/api/audit.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey } from './admin-logic';
import { STATUS_ORDER, auditExamsOf, auditTotals, categoriesOf, filterAuditRows, issueTotal, statusKey, statusTone, subjectName } from './audit-logic';

/** /admin/syllabus — every exam × subject tree with counts, statuses and open issues. */
@Component({
  selector: 'app-admin-audit',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-audit.html',
  styleUrl: './admin-audit.scss',
})
export class AdminAuditPage {
  private readonly api = inject(AuditApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly statuses = STATUS_ORDER;
  protected readonly statusTone = statusTone;
  protected readonly issues = issueTotal;

  protected readonly data = loader(computed(() => true), () => this.api.overview());
  protected readonly text = signal('');
  protected readonly category = signal<string | null>(null);
  protected readonly exam = signal<string | null>(null);
  protected readonly issuesOnly = signal(false);

  private readonly rows = computed(() => {
    const s = this.data.state();
    return s.status === 'ok' ? s.data : [];
  });
  protected readonly totals = computed(() => auditTotals(this.rows()));
  protected readonly categories = computed(() => categoriesOf(this.rows()));
  protected readonly exams = computed(() => auditExamsOf(this.rows(), this.category()));
  protected readonly items = computed(() =>
    filterAuditRows(this.rows(), {
      text: this.text(),
      category: this.category(),
      exam: this.exam(),
      issuesOnly: this.issuesOnly(),
      lang: this.i18n.lang(),
    }),
  );

  protected setCategory(c: string | null): void {
    this.category.set(c);
    this.exam.set(null);
  }

  protected subject(r: AuditRow): string {
    return subjectName(r, this.i18n.lang());
  }

  protected statusLabel(s: string, count: number): string {
    const k = statusKey(s);
    return `${k ? this.t(k) : s} ${this.n(count)}`;
  }

  protected counts(r: AuditRow): string {
    return this.t('audit.counts', {
      chapters: this.n(r.counts['chapters'] ?? 0),
      topics: this.n(r.counts['topics'] ?? 0),
      leaves: this.n(r.counts['leaves'] ?? 0),
    });
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected n(v: number): string {
    return this.i18n.number(v);
  }
}
