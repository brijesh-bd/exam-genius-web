import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  AdminOverview,
  AdminRole,
  AdminStatus,
  AdminUser,
  AdminUserPage,
  AdminUserQuery,
  AuditEntry,
  BankQuestionPage,
  BankQuestionStatus,
  PatternStatusRow,
} from './admin.models';
import { apiUrl } from './api-url';

const enc = encodeURIComponent;

/**
 * Admin console endpoints, as the Flutter app uses them. The server checks
 * every role / permission; the web only hides what the account can't use.
 */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  overview(): Observable<AdminOverview> {
    return this.http.get<AdminOverview>(apiUrl('/admin/overview'));
  }

  users(q: AdminUserQuery): Observable<AdminUserPage> {
    let params = new HttpParams().set('page', q.page);
    if (q.q?.trim()) params = params.set('q', q.q.trim());
    if (q.role) params = params.set('role', q.role);
    if (q.status) params = params.set('status', q.status);
    return this.http.get<AdminUserPage>(apiUrl('/admin/users'), { params });
  }

  setRole(userId: string, role: AdminRole, permissions: string[] = []): Observable<AdminUser> {
    return this.http
      .patch<{ user: AdminUser }>(apiUrl(`/admin/users/${enc(userId)}/role`), { role, permissions })
      .pipe(map((r) => r.user));
  }

  setStatus(userId: string, status: AdminStatus, reason?: string): Observable<AdminUser> {
    const body = reason?.trim() ? { status, reason: reason.trim() } : { status };
    return this.http.patch<{ user: AdminUser }>(apiUrl(`/admin/users/${enc(userId)}/status`), body).pipe(map((r) => r.user));
  }

  /** Shared question bank moderation queue (reported questions first by report count). */
  questions(status: BankQuestionStatus, page = 1): Observable<BankQuestionPage> {
    const params = new HttpParams().set('status', status).set('page', page);
    return this.http.get<BankQuestionPage>(apiUrl('/admin/questions'), { params });
  }

  /** approve = visible again; reject = removed for good. An admin may fix the answer key. */
  reviewQuestion(id: string, action: 'approve' | 'reject', correctIndex?: number): Observable<unknown> {
    const body = correctIndex == null ? { action } : { action, correctIndex };
    return this.http.post(apiUrl(`/admin/questions/${enc(id)}/review`), body);
  }

  patterns(): Observable<PatternStatusRow[]> {
    return this.http.get<{ items?: PatternStatusRow[] }>(apiUrl('/admin/patterns')).pipe(map((r) => r.items ?? []));
  }

  /** Newest first; `targetId` = only changes made to that user. Super Admin only. */
  audit(targetId?: string): Observable<AuditEntry[]> {
    const params = targetId ? new HttpParams().set('targetId', targetId) : undefined;
    return this.http.get<{ items?: AuditEntry[] }>(apiUrl('/admin/audit'), { params }).pipe(map((r) => r.items ?? []));
  }
}
