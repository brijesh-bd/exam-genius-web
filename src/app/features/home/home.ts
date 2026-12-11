import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { CategoryCards } from '../catalog/category-cards';
import { ContinueExam } from './continue-exam';
import { HomeSide } from './home-side';
import { RecentActivityList } from './recent-activity';

/**
 * Student home: greeting banner, then two columns from lg. Left: the last
 * opened exam with its four tabs, "Choose Your Exam" and recent activity.
 * Right: progress and (Free users) the Premium card.
 */
@Component({
  selector: 'app-home',
  imports: [Icon, CategoryCards, ContinueExam, HomeSide, RecentActivityList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    const key: I18nKey = h < 12 ? 'home.morning' : h < 17 ? 'home.afternoon' : 'home.evening';
    const first = (this.auth.user()?.name ?? '').trim().split(/\s+/)[0] ?? '';
    return this.t(key, { name: first });
  });
}
