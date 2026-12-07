import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { DashboardService, hasActivity } from '../../core/api/dashboard.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { subjectIcon } from '../../shared/subject-icon';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

interface Stat {
  label: I18nKey;
  value: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly dashboard = inject(DashboardService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly icon = subjectIcon;

  private readonly examId = computed(() => this.auth.user()?.targetExamId ?? null);
  protected readonly exam = loader(this.examId, (id) => this.catalog.exam(id));
  protected readonly syllabus = loader(this.examId, (id) => this.catalog.syllabus(id));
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
    const out: Stat[] = [];
    if (d.testsTaken > 0) {
      out.push({ label: 'home.statTests', value: this.i18n.number(d.testsTaken) });
      out.push({ label: 'home.statAccuracy', value: this.i18n.number(d.accuracy, { style: 'percent', maximumFractionDigits: 0 }) });
      out.push({ label: 'home.statAvg', value: this.i18n.number(d.avgScore / 100, { style: 'percent', maximumFractionDigits: 0 }) });
    }
    if (d.questionsGenerated > 0) {
      out.push({ label: 'home.statQuestions', value: this.i18n.number(d.questionsGenerated) });
    }
    return out;
  });

  protected readonly actions: { path: string; icon: IconName; title: I18nKey; sub: I18nKey }[] = [
    { path: '/practice', icon: 'pencil', title: 'home.qaPractice', sub: 'home.qaPracticeSub' },
    { path: '/mock-tests', icon: 'clipboard', title: 'home.qaMock', sub: 'home.qaMockSub' },
    { path: '/notes', icon: 'fileText', title: 'home.qaNotes', sub: 'home.qaNotesSub' },
  ];

  protected readonly skeletons = [1, 2, 3, 4, 5, 6];
}
