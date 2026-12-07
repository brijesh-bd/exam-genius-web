import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { LanguageService } from './core/i18n/language.service';
import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.scss',
  template: `
    @if (auth.user(); as user) {
      <header class="topbar">
        <a routerLink="/" class="brand">ExamGenius AI</a>
        <span class="spacer"></span>
        <span class="muted">{{ user.name }}</span>
        <button type="button" class="btn-text" (click)="auth.logout()">Sign out</button>
      </header>
    }
    <router-outlet />
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  constructor() {
    // Apply the saved/system theme and the <html lang> before any page renders.
    inject(ThemeService);
    inject(LanguageService);
  }
}
