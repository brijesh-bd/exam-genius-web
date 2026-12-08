import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';
import { RouterLink } from '@angular/router';
import { CategoryCards } from '../catalog/category-cards';
import { ContinueCard } from './continue-card';

/**
 * Student home, same as the Flutter dashboard: greeting, then
 * "Choose Your Exam" with the exam categories and the module tiles.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, CategoryCards, ContinueCard],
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
