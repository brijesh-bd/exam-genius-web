import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ExamCategory } from '../../core/api/api.models';
import { apiUrl } from '../../core/api/api-url';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { AuthLayout } from './auth-layout';
import { STRENGTH_LABEL, passwordStrength } from './password-strength';

const MOBILE = /^[6-9]\d{9}$/;

/** Group validator: confirmPassword must equal password. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  return confirm && pw !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-form.scss',
  templateUrl: './register.html',
})
export class Register implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly i18n = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly busy = signal(false);
  private readonly failure = signal<unknown>(null);
  protected readonly error = computed(() => (this.failure() ? this.i18n.apiError(this.failure()) : null));
  protected readonly showPassword = signal(false);

  protected readonly categories = signal<ExamCategory[]>([]);
  protected readonly examsLoading = signal(true);
  private readonly examsFailure = signal<unknown>(null);
  protected readonly examsError = computed(() =>
    this.examsFailure() ? this.i18n.apiError(this.examsFailure()) : null,
  );

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
      mobile: ['', [Validators.required, Validators.pattern(MOBILE)]],
      email: ['', Validators.email],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
      confirmPassword: ['', Validators.required],
      targetExamId: ['', Validators.required],
      remember: [false],
    },
    { validators: passwordsMatch },
  );

  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly strength = computed(() => passwordStrength(this.passwordValue()));
  protected readonly strengthLabel = computed(() => {
    const s = this.strength();
    return s === 0 ? '' : this.t(STRENGTH_LABEL[s]);
  });

  ngOnInit(): void {
    this.loadExams();
  }

  protected loadExams(): void {
    this.examsLoading.set(true);
    this.examsFailure.set(null);
    this.http.get<{ categories: ExamCategory[] }>(apiUrl('/exams')).subscribe({
      next: (r) => {
        this.categories.set(r.categories ?? []);
        this.examsLoading.set(false);
      },
      error: (e: unknown) => {
        this.examsFailure.set(e);
        this.examsLoading.set(false);
      },
    });
  }

  /** Mobile field: keep digits only, at most 10. */
  protected onMobileInput(): void {
    const c = this.form.controls.mobile;
    const digits = c.value.replace(/\D/g, '').slice(0, 10);
    if (digits !== c.value) c.setValue(digits);
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  protected get mismatch(): boolean {
    return this.form.controls.confirmPassword.touched && this.form.hasError('mismatch');
  }

  protected submit(): void {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const { remember, email, confirmPassword: _confirm, ...rest } = this.form.getRawValue();
    this.busy.set(true);
    this.failure.set(null);
    this.auth
      .register({ ...rest, name: rest.name.trim(), email: email.trim() || null }, remember)
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: (e: unknown) => {
          this.failure.set(e);
          this.busy.set(false);
        },
      });
  }
}
