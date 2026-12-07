import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogService } from '../../core/api/catalog.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { LanguageToggle } from '../../shared/ui/language-toggle';
import { Skeleton } from '../../shared/ui/skeleton';
import { MyPlanCard } from '../plans/my-plan-card';

/** Shows only the last 4 digits: "9876543210" → "••••••3210". */
export function maskMobile(mobile: string | null | undefined): string {
  const digits = (mobile ?? '').replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return '•'.repeat(digits.length - 4) + digits.slice(-4);
}

@Component({
  selector: 'app-profile',
  imports: [Button, Icon, LanguageToggle, Skeleton, MyPlanCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly theme = inject(ThemeService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly user = this.auth.user;
  protected readonly mobile = computed(() => maskMobile(this.user()?.mobile));
  protected readonly initial = computed(() => (this.user()?.name.trim()[0] ?? '?').toUpperCase());
  protected readonly exam = loader(
    computed(() => this.user()?.targetExamId ?? null),
    (id) => this.catalog.exam(id),
  );
}
