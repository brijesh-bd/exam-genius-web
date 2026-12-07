import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom, map, tap } from 'rxjs';
import { AuthResponse, RegisterRequest, User } from '../api/api.models';
import { apiUrl } from '../api/api-url';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorage);
  private readonly router = inject(Router);

  /** In-memory copy, so a session still works when Storage is blocked. */
  private token: string | null = null;
  private readonly _user = signal<User | null>(null);

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  getToken(): string | null {
    return this.token ?? this.storage.get();
  }

  login(identifier: string, password: string, remember: boolean): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(apiUrl('/auth/login'), { identifier: identifier.trim(), password })
      .pipe(tap((r) => this.startSession(r, remember)));
  }

  register(body: RegisterRequest, remember: boolean): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(apiUrl('/auth/register'), body)
      .pipe(tap((r) => this.startSession(r, remember)));
  }

  /** Saves the user's target exam (PATCH /auth/me) and updates the session user. */
  updateTargetExam(targetExamId: string): Observable<User> {
    return this.http.patch<{ user: User }>(apiUrl('/auth/me'), { targetExamId }).pipe(
      map((r) => r.user),
      tap((user) => this._user.set(user)),
    );
  }

  /**
   * Runs once at startup. A stored token is checked with /auth/me. A rejected
   * token (401/403) is cleared; a network or server failure leaves the user
   * signed out for now but keeps the token for the next visit.
   */
  async restoreSession(): Promise<void> {
    if (!this.storage.get()) return;
    try {
      const { user } = await firstValueFrom(this.http.get<{ user: User }>(apiUrl('/auth/me')));
      this._user.set(user);
    } catch (err) {
      if (err instanceof HttpErrorResponse && (err.status === 401 || err.status === 403)) {
        this.clearSession();
      }
      this._user.set(null);
    }
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/login']);
  }

  /** Called on any 401 from the API: the token is no longer valid. */
  handleUnauthorized(): void {
    const hadSession = this.getToken() !== null || this._user() !== null;
    this.clearSession();
    if (!hadSession) return;
    const current = this.router.url;
    void this.router.navigate(['/login'], {
      queryParams: current && current !== '/' && !current.startsWith('/login') ? { returnUrl: current } : {},
    });
  }

  private startSession(r: AuthResponse, remember: boolean): void {
    this.token = r.token;
    this.storage.set(r.token, remember);
    this._user.set(r.user);
  }

  private clearSession(): void {
    this.token = null;
    this.storage.clear();
    this._user.set(null);
  }
}
