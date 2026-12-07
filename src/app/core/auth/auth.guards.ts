import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const guestGuard: CanActivateFn = () =>
  inject(AuthService).isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;

/** Only same-app paths are followed after sign-in (no open redirects). */
export function safeReturnUrl(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  return raw;
}

/**
 * First-time users (no target exam saved) must choose one before using the app.
 * Apply after authGuard on the signed-in shell.
 */
export const examSelectedGuard: CanActivateFn = () =>
  inject(AuthService).user()?.targetExamId ? true : inject(Router).createUrlTree(['/exam']);
