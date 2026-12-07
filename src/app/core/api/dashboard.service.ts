import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DashboardSummary } from './api.models';
import { apiUrl } from './api-url';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  /** Per-user activity: fetched on each visit (not cached). */
  summary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(apiUrl('/dashboard/summary'));
  }
}

/** True when the user has done anything the summary can report. */
export function hasActivity(s: DashboardSummary): boolean {
  return s.testsTaken > 0 || s.questionsGenerated > 0;
}
