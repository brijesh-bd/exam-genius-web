import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { safeReturnUrl } from '../../core/auth/auth.guards';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { AuthLayout } from './auth-layout';

/** Same rule as the backend's `identifier`: 10-digit Indian mobile or email. */
export const IDENTIFIER = /^(?:[6-9]\d{9}|[\w.+-]+@[\w-]+\.[\w.-]+)$/;

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-form.scss',
  // Short laptop screens: tighter form so it fits without scrolling.
  styles: '@media (min-width: 960px) and (max-height: 720px) { .head { margin-bottom: var(--space-3); } form { gap: var(--space-3); } }',
  template: `
    <auth-layout>
      <div class="head">
        <h1>{{ t('login.title') }} <span aria-hidden="true">👋</span></h1>
        <p>{{ t('login.subtitle') }}</p>
      </div>

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error()) {
          <p class="alert" role="alert"><ui-icon name="alert" [size]="18" /> {{ error() }}</p>
        }

        @let idc = form.controls.identifier;
        <div class="field">
          <label for="identifier">{{ t('login.identifier') }}</label>
          <div class="control">
            <ui-icon class="lead" name="user" />
            <input id="identifier" formControlName="identifier" autocomplete="username" inputmode="email"
                   autocapitalize="none" spellcheck="false" [placeholder]="t('login.identifierPh')"
                   [attr.aria-invalid]="idc.touched && idc.invalid"
                   [attr.aria-describedby]="idc.touched && idc.invalid ? 'identifier-err' : null" />
          </div>
          @if (idc.touched && idc.invalid) {
            <p class="error" id="identifier-err">{{ t('err.identifier') }}</p>
          }
        </div>

        @let pwc = form.controls.password;
        <div class="field">
          <label for="password">{{ t('login.password') }}</label>
          <div class="control has-toggle">
            <ui-icon class="lead" name="lock" />
            <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password"
                   autocomplete="current-password" [placeholder]="t('login.passwordPh')"
                   [attr.aria-invalid]="pwc.touched && pwc.invalid"
                   [attr.aria-describedby]="pwc.touched && pwc.invalid ? 'password-err' : null" />
            <button type="button" class="reveal" (click)="showPassword.set(!showPassword())"
                    [attr.aria-label]="t(showPassword() ? 'pw.hide' : 'pw.show')"
                    [attr.aria-pressed]="showPassword()" aria-controls="password">
              <ui-icon [name]="showPassword() ? 'eyeOff' : 'eye'" />
            </button>
          </div>
          @if (pwc.touched && pwc.invalid) {
            <p class="error" id="password-err">{{ t('err.password') }}</p>
          }
        </div>

        <div class="row">
          <label class="check">
            <input type="checkbox" formControlName="remember" />
            {{ t('login.remember') }}
          </label>
          <a class="link" routerLink="/forgot-password">{{ t('login.forgot') }}</a>
        </div>

        <ui-button type="submit" size="lg" [fullWidth]="true" [loading]="busy()">
          {{ t(busy() ? 'login.busy' : 'login.submit') }}
          @if (!busy()) { <ui-icon name="chevronRight" [size]="18" /> }
        </ui-button>
      </form>

      <p class="alt">{{ t('login.newHere') }} <a class="link" routerLink="/register">{{ t('login.create') }}</a></p>
    </auth-layout>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly busy = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Raw failure; the message is derived so it follows the language toggle. */
  private readonly failure = signal<unknown>(null);
  protected readonly error = computed(() => (this.failure() ? this.i18n.apiError(this.failure()) : null));
  protected readonly showPassword = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    identifier: ['', [Validators.required, Validators.pattern(IDENTIFIER)]],
    password: ['', Validators.required],
    remember: [false],
  });

  constructor() {
    // Trim pasted spaces so "  98XXXXXXXX " still validates.
    this.form.controls.identifier.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => {
      if (v !== v.trim()) this.form.controls.identifier.setValue(v.trim(), { emitEvent: false });
    });
  }

  protected submit(): void {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const { identifier, password, remember } = this.form.getRawValue();
    this.busy.set(true);
    this.failure.set(null);
    this.auth.login(identifier, password, remember).subscribe({
      next: () => {
        void this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
      },
      error: (e: unknown) => {
        this.failure.set(e);
        this.busy.set(false);
      },
    });
  }
}
