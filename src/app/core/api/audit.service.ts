import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiUrl } from './api-url';
import { parseAuditDetail, parseAuditRow } from './audit-parse';
import { AuditDetail, AuditRow } from './audit.models';

const enc = encodeURIComponent;

/** Syllabus audit endpoints (admins only; the server checks it). */
@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly http = inject(HttpClient);

  overview(): Observable<AuditRow[]> {
    return this.http
      .get<{ rows?: unknown }>(apiUrl('/admin/syllabus/audit'))
      .pipe(map((r) => (Array.isArray(r?.rows) ? r.rows.map(parseAuditRow) : [])));
  }

  detail(examId: string, subjectId: string): Observable<AuditDetail> {
    return this.http.get<unknown>(apiUrl(`/admin/syllabus/audit/${enc(examId)}/${enc(subjectId)}`)).pipe(map(parseAuditDetail));
  }
}
