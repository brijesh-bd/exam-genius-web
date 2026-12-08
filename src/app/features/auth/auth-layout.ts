import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { LanguageToggle } from '../../shared/ui/language-toggle';
import { Logo } from '../../shared/ui/logo';
import { ThemeToggle } from '../../shared/ui/theme-toggle';
import { InstallButton } from '../../shared/ui/install-button';
import { AUTH_EXAMS } from './auth-exams';
import { BrandPanel } from './brand-panel';

/** Shared frame for sign-in and sign-up: brand panel (md+) and the form column. */
@Component({
  selector: 'auth-layout',
  imports: [BrandPanel, LanguageToggle, Logo, ThemeToggle, InstallButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <auth-brand-panel class="brand" />

    <div class="column">
      <header class="top">
        <ui-logo class="mobile-logo" />
        <div class="toggles">
          <install-button />
          <language-toggle />
          <theme-toggle />
        </div>
      </header>

      <section class="mobile-intro">
        <p class="tagline">{{ i18n.t('brand.mobileTagline') }}</p>
        <ul class="chips" [attr.aria-label]="i18n.t('brand.examsLabel')">
          @for (e of exams; track e) {
            <li lang="en">{{ e }}</li>
          }
        </ul>
      </section>

      <main class="content">
        <div class="form-wrap"><ng-content /></div>
      </main>

      <footer class="footer">
        <nav aria-label="Legal">
          <!-- Placeholder links until the Terms and Privacy pages exist. -->
          <a href="#" (click)="$event.preventDefault()">{{ i18n.t('footer.terms') }}</a>
          <span aria-hidden="true">·</span>
          <a href="#" (click)="$event.preventDefault()">{{ i18n.t('footer.privacy') }}</a>
        </nav>
        <span>© {{ year }} ExamGenius AI</span>
      </footer>
    </div>
  `,
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  protected readonly i18n = inject(LanguageService);
  protected readonly exams = AUTH_EXAMS;
  protected readonly year = new Date().getFullYear();
}
