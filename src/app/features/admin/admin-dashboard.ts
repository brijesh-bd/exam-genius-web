import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Period } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey, can } from './admin-logic';
import { accessOf } from './admin-guard';

interface Stat {
  key: I18nKey;
  value: string;
  icon: IconName;
  tone?: 'bad';
  link?: string;
}

interface PeriodRow {
  key: I18nKey;
  p: Period;
}

/** /admin — business numbers only: sign-ups, active users, subscriptions, open reports. */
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

  protected n(v: number | undefined): string {
    return this.i18n.number(v ?? 0);
  }

  protected readonly stats = computed<Stat[]>(() => {
    const s = this.data.state();
    if (s.status !== 'ok') return [];
    const d = s.data;
    const a = this.access();
    return [
      { key: 'admin.statUsers', value: this.n(d.users?.total), icon: 'user', link: can(a, 'users') ? '/admin/users' : undefined },
      { key: 'admin.statSuspended', value: this.n(d.users?.suspended), icon: 'alert', tone: d.users?.suspended ? 'bad' : undefined },
      { key: 'dash.subsActive', value: this.n(d.subscriptions?.active), icon: 'crown' },
      { key: 'dash.subsPro', value: this.n(d.subscriptions?.pro), icon: 'sparkles' },
      { key: 'dash.subsTrial', value: this.n(d.subscriptions?.trial), icon: 'gift' },
      { key: 'dash.openReports', value: this.n(d.openReports), icon: 'flag', tone: d.openReports ? 'bad' : undefined, link: '/admin/questions' },
    ];
  });

  protected readonly periods = computed<PeriodRow[]>(() => {
    const s = this.data.state();
    if (s.status !== 'ok') return [];
    return [
      { key: 'dash.signups', p: s.data.signups ?? {} },
      { key: 'dash.activeUsers', p: s.data.activeUsers ?? {} },
    ];
  });

  protected readonly updated = computed(() => {
    const s = this.data.state();
    if (s.status !== 'ok' || !s.data.generatedAt) return '';
    const time = new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { timeStyle: 'short' }).format(
      new Date(s.data.generatedAt),
    );
    return this.t('admin.generatedAt', { time });
  });
}
