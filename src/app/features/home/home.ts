import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardService, hasActivity } from '../../core/api/dashboard.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { CategoryCards } from '../catalog/category-cards';
import { ContinueCard } from './continue-card';

interface Stat {
  label: I18nKey;
  value: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Skeleton, StateMessage, CategoryCards, ContinueCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly summary = loader(computed(() => (this.auth.user() ? true : null)), () =>
    this.dashboard.summary(),
  );

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    const key: I18nKey = h < 12 ? 'home.morning' : h < 17 ? 'home.afternoon' : 'home.evening';
    const first = (this.auth.user()?.name ?? '').trim().split(/\s+/)[0] ?? '';
    return this.t(key, { name: first });
  });

  /** Only stats the API actually has for this user; none for a new user. */
  protected readonly stats = computed<Stat[] | null>(() => {
    const s = this.summary.state();
    if (s.status !== 'ok' || !hasActivity(s.data)) return null;
    const d = s.data;
    const pct = (v: number) => this.i18n.number(v, { style: 'percent', maximumFractionDigits: 0 });
    const out: Stat[] = [];
    if (d.testsTaken > 0) {
      out.push({ label: 'home.statTests', value: this.i18n.number(d.testsTaken) });
      out.push({ label: 'home.statAccuracy', value: pct(d.accuracy) });
      out.push({ label: 'home.statAvg', value: pct(d.avgScore / 100) });
    }
    if (d.questionsGenerated > 0) out.push({ label: 'home.statQuestions', value: this.i18n.number(d.questionsGenerated) });
    return out;
  });
}
