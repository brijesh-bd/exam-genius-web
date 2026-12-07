import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/api/admin.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey, can, isSuper, percent } from './admin-logic';
import { accessOf } from './admin-guard';

interface Stat {
  key: I18nKey;
  value: string;
  icon: IconName;
  tone?: 'warn' | 'bad';
  link?: string;
}

/** /admin — overview numbers: users, exams, patterns, question bank, mocks, AI, papers. */
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss',
})
export class AdminDashboardPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly data = loader(computed(() => true), () => this.api.overview());
  private readonly access = computed(() => accessOf(this.auth));

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  private n(v: number | undefined): string {
    return this.i18n.number(v ?? 0);
  }

  protected readonly stats = computed<Stat[]>(() => {
    const s = this.data.state();
    if (s.status !== 'ok') return [];
    const d = s.data;
    const a = this.access();
    return [
      { key: 'admin.statUsers', value: this.n(d.users?.total), icon: 'user', link: can(a, 'users') ? '/admin/users' : undefined },
      { key: 'admin.statActive', value: this.n(d.users?.activeLast30Days), icon: 'chart' },
      { key: 'admin.statAdmins', value: this.n(d.users?.admins), icon: 'lock' },
      { key: 'admin.statSuspended', value: this.n(d.users?.suspended), icon: 'alert', tone: d.users?.suspended ? 'bad' : undefined },
      { key: 'admin.statExams', value: this.n(d.exams?.total), icon: 'graduation' },
      {
        key: 'admin.statPatterns',
        value: `${this.n(d.patterns?.available)} / ${this.n(d.patterns?.total)}`,
        icon: 'clipboard',
        link: can(a, 'patterns') ? '/admin/patterns' : undefined,
      },
      { key: 'admin.statAiCalls', value: this.n(d.ai?.callsLast24h), icon: 'sparkles' },
    ];
  });

  protected readonly bank = computed(() => {
    const s = this.data.state();
    if (s.status !== 'ok') return null;
    const b = s.data.questionBank ?? {};
    const approved = b.approved ?? 0;
    const pending = b.pending ?? 0;
    const rejected = b.rejected ?? 0;
    const total = approved + pending + rejected;
    return { approved, pending, rejected, total, share: percent(approved, total) };
  });

  protected readonly mocks = computed(() => {
    const s = this.data.state();
    if (s.status !== 'ok') return null;
    const started = s.data.mocks?.fullLengthAttempts ?? 0;
    const done = s.data.mocks?.fullLengthCompleted ?? 0;
    return { started, done, rate: percent(done, started) };
  });

  protected readonly papers = computed(() => {
    const s = this.data.state();
    return s.status === 'ok' ? (s.data.papers ?? null) : null;
  });

  protected readonly updated = computed(() => {
    const s = this.data.state();
    if (s.status !== 'ok' || !s.data.generatedAt) return '';
    const time = new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { timeStyle: 'short' }).format(
      new Date(s.data.generatedAt),
    );
    return this.t('admin.generatedAt', { time });
  });

  protected readonly superAdmin = computed(() => isSuper(this.access()));

  /** Bar width (%) of a part, for the stacked bar. */
  protected width(part: number, total: number): number {
    return total ? (part * 100) / total : 0;
  }
}
