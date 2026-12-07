import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page">
      <h1>Welcome, {{ auth.user()?.name }}</h1>
      <p class="muted">Your dashboard will appear here.</p>
    </main>
  `,
})
export class Home {
  protected readonly auth = inject(AuthService);
}
