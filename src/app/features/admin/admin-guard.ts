import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Access, can, isAdmin } from './admin-logic';

/** The signed-in account's role, as /auth/me sent it. */
export function accessOf(auth: AuthService): Access | null {
  const u = auth.user();
  return u ? { role: u.role ?? (u.isAdmin ? 'admin' : 'user'), permissions: u.permissions ?? [] } : null;
}

/** Students never see the admin pages (the server refuses them anyway). */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return isAdmin(accessOf(auth)) ? true : inject(Router).createUrlTree(['/']);
};

/** Pages behind one admin permission (Super Admins have all of them). */
export const permissionGuard =
  (perm: string): CanActivateFn =>
  () =>
    can(accessOf(inject(AuthService)), perm) ? true : inject(Router).createUrlTree(['/admin']);
