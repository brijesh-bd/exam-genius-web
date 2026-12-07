import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AUDIT_SECTIONS, AuditChapter, AuditDetail, AuditNode, AuditRow } from '../../core/api/audit.models';
import { AuditApi } from '../../core/api/audit.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey } from './admin-logic';
import { SECTION_KEYS, STATUS_ORDER, issueTotal, safeUrl, statusKey, statusTone, subjectName, titleOf } from './audit-logic';

/** /admin/syllabus/:examId/:subjectId — one subject tree: chapters, checks and sources. */
@Component({
  selector: 'app-admin-audit-detail',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-audit-detail.html',
  styleUrl: './admin-audit-detail.scss',
})
export class AdminAuditDetailPage {
  readonly examId = input.required<string>();
  readonly subjectId = input.required<string>();

  private readonly api = inject(AuditApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly sections = AUDIT_SECTIONS;
  protected readonly sectionKeys = SECTION_KEYS;
  protected readonly statuses = STATUS_ORDER;
  protected readonly statusTone = statusTone;
  protected readonly safeUrl = safeUrl;

  protected readonly detail = loader(
    computed(() => ({ exam: this.examId(), subject: this.subjectId() })),
    (k) => this.api.detail(k.exam, k.subject),
  );
  /** The overview row gives the names and the issue total; the page works without it. */
  private readonly rows = loader(computed(() => true), () => this.api.overview().pipe(catchError(() => of<AuditRow[]>([]))));
  private readonly row = computed(() => {
    const s = this.rows.state();
    return s.status === 'ok' ? (s.data.find((r) => r.examId === this.examId() && r.subjectId === this.subjectId()) ?? null) : null;
  });

  protected readonly heading = computed(() => {
    const r = this.row();
    return r ? subjectName(r, this.i18n.lang()) : this.subjectId();
  });
  protected readonly examName = computed(() => this.row()?.examName ?? this.examId());

  protected issueCount(d: AuditDetail): number {
    const r = this.row();
    return r ? issueTotal(r) : AUDIT_SECTIONS.reduce((a, k) => a + d.sections[k].length, 0);
  }

  protected problems(d: AuditDetail): string[] {
    return [...d.problems, ...d.unknownSources.map((id) => this.t('audit.unknownSourceLine', { id }))];
  }

  protected title(n: AuditNode): string {
    return titleOf(n, this.i18n.lang());
  }

  protected statusLabel(s: string): string {
    const k = statusKey(s);
    return k ? this.t(k) : s;
  }

  protected chapterMeta(c: AuditChapter): string {
    return [
      c.node.nodeId,
      this.t('audit.chapterCounts', { topics: this.n(c.topics), leaves: this.n(c.leaves) }),
      c.sources.join(', '),
      c.supersededBy ? `→ ${c.supersededBy}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected n(v: number | undefined): string {
    return this.i18n.number(v ?? 0);
  }
}
