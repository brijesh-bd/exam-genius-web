import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PatternStatusRow } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { PatternFilter, adminErrorKey, filterPatterns, negativeSummary, num, patternCounts, patternFixes, patternReason } from './admin-logic';

/** /admin/patterns — verification status and section structure of every exam stage (read-only). */
@Component({
  selector: 'app-admin-patterns',
  imports: [Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-patterns.html',
  styleUrl: './admin-patterns.scss',
})
export class AdminPatternsPage {
  private readonly api = inject(AdminApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly num = num;

  protected readonly data = loader(computed(() => true), () => this.api.patterns());
  protected readonly filter = signal<PatternFilter>('all');
  protected readonly text = signal('');
  protected readonly openKey = signal<string | null>(null);

  protected readonly filters: { id: PatternFilter; key: I18nKey }[] = [
    { id: 'all', key: 'admin.filterAll' },
    { id: 'ready', key: 'admin.filterReady' },
    { id: 'pending', key: 'admin.filterPending' },
    { id: 'unverified', key: 'admin.filterUnverified' },
  ];

  private readonly rows = computed(() => {
    const s = this.data.state();
    return s.status === 'ok' ? s.data : [];
  });
  protected readonly counts = computed(() => patternCounts(this.rows()));
  protected readonly items = computed(() => filterPatterns(this.rows(), this.filter(), this.text()));

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected key(r: PatternStatusRow): string {
    return `${r.examId}|${r.stage ?? ''}`;
  }

  protected toggle(r: PatternStatusRow): void {
    const k = this.key(r);
    this.openKey.update((cur) => (cur === k ? null : k));
  }

  protected fixes(r: PatternStatusRow): { reason: string; fix: string }[] {
    return patternFixes(r, this.t);
  }

  protected reason(r: PatternStatusRow): string | null {
    return patternReason(r.unavailableReason, this.t);
  }

  protected figures(r: PatternStatusRow): string {
    return this.t('admin.patternFigures', { questions: num(r.totalQuestions), marks: num(r.totalMarks), minutes: num(r.durationMinutes) });
  }

  protected negative(r: PatternStatusRow): string {
    const n = negativeSummary(r);
    if (n.kind === 'none') return this.t('admin.noNegative');
    if (n.kind === 'varies') return this.t('admin.negativeBySection');
    return `−${num(n.value)}`;
  }
}
