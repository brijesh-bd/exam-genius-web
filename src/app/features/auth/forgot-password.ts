import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { AuthLayout } from './auth-layout';
import { IDENTIFIER } from './login';

/** Seconds before "Send again" is offered. */
export const RESEND_AFTER = 30;

/**
 * /forgot-password — email or mobile → request reset instructions → a
 * confirmation that never says whether the account exists.
 */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-form.scss',
  template: `
    <auth-layout>
      @if (sentTo(); as target) {
        <div class="head" role="status">
          <span class="badge-icon" aria-hidden="true"><ui-icon name="mail" [size]="26" /></span>
          <h1>{{ t('forgot.sentTitle') }}</h1>
          <p>{{ t('forgot.sentBody', { target }) }}</p>
        </div>
        <p class="hint">{{ t('forgot.sentHint') }}</p>
        <div class="stack">
          <ui-button variant="secondary" size="lg" [fullWidth]="true" [loading]="busy()" [disabled]="cooldown() > 0" (click)="send(target)">
            {{ cooldown() > 0 ? t('forgot.resendIn', { s: cooldown() }) : t('forgot.resend') }}
          </ui-button>
          <button type="button" class="link center" (click)="sentTo.set(null)">{{ t('forgot.other') }}</button>
        </div>
      } @else {
        <div class="head">
          <h1>{{ t('forgot.title') }}</h1>
          <p>{{ t('forgot.subtitle') }}</p>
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

          <ui-button type="submit" size="lg" [fullWidth]="true" [loading]="busy()">
            {{ t(busy() ? 'forgot.busy' : 'forgot.submit') }}
          </ui-button>
        </form>
      }

      <p class="alt"><a class="link" routerLink="/login"><ui-icon name="arrowLeft" [size]="16" /> {{ t('forgot.back') }}</a></p>
    </auth-layout>
  `,
  styles: `
    .badge-icon {
      display: grid; place-items: center; width: 56px; height: 56px; margin-bottom: var(--space-4);
      color: var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-full);
    }
    .hint { margin: 0 0 var(--space-5); font-size: var(--fs-sm); color: var(--color-text-muted); }
    .stack { display: flex; flex-direction: column; gap: var(--space-3); }
    .center { align-self: center; min-height: 44px; padding: 0 var(--space-3); font: inherit; font-weight: 600; background: none; border: 0; cursor: pointer; }
    .alt .link { display: inline-flex; align-items: center; gap: var(--space-1); }
  `,
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly busy = signal(false);
  private readonly failure = signal<unknown>(null);
  protected readonly error = computed(() => (this.failure() ? this.i18n.apiError(this.failure()) : null));
  /** Where instructions were requested for (shown on the confirmation). */
  protected readonly sentTo = signal<string | null>(null);
  protected readonly cooldown = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(NonNullableFormBuilder).group({
    identifier: ['', [Validators.required, Validators.pattern(IDENTIFIER)]],
  });

  constructor() {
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
    this.send(this.form.getRawValue().identifier);
  }

  protected send(identifier: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.failure.set(null);
    this.auth.forgotPassword(identifier).subscribe({
      next: () => {
        this.busy.set(false);
        this.sentTo.set(identifier);
        this.startCooldown();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.failure.set(e);
        // Resend failed: back to the form, where the error is shown.
        this.sentTo.set(null);
      },
    });
  }

  private startCooldown(): void {
    this.cooldown.set(RESEND_AFTER);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.cooldown.update((s) => Math.max(0, s - 1));
      if (this.cooldown() === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
