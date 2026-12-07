import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiUrl } from './api-url';
import { parseConfigOverview, parseDetail, parseItems, parseJob, parseStats, parseSummary } from './paper-parse';
import { PaperConfigOverview, PaperDetail, PaperJob, PaperStats, PaperStatus, PaperSummary, ScopeConfig } from './paper.models';

const enc = encodeURIComponent;

/** Mock Paper Bank admin endpoints (the 'papers' permission; the server checks it). */
@Injectable({ providedIn: 'root' })
export class PaperApi {
  private readonly http = inject(HttpClient);

  papers(status: PaperStatus | null): Observable<PaperSummary[]> {
    const q = status ? `&status=${enc(status)}` : '';
    return this.http.get<unknown>(apiUrl(`/admin/papers?pageSize=100${q}`)).pipe(map((r) => parseItems(r, parseSummary)));
  }

  paper(id: string): Observable<PaperDetail> {
    return this.http.get<unknown>(apiUrl(`/admin/papers/${enc(id)}`)).pipe(map(parseDetail));
  }

  stats(): Observable<PaperStats> {
    return this.http.get<unknown>(apiUrl('/admin/papers/stats')).pipe(map(parseStats));
  }

  generate(patternId: string, language: string, count: number): Observable<PaperJob> {
    return this.http
      .post<{ job?: unknown }>(apiUrl('/admin/papers/generate'), { patternId, language, count })
      .pipe(map((r) => parseJob(r?.job)));
  }

  /** acknowledgeWarnings: warning codes the reviewer saw and accepts (required while any is open). */
  review(id: string, approve: boolean, comment?: string, acknowledgeWarnings: readonly string[] = []): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/review`, {
      action: approve ? 'approve' : 'reject',
      ...(comment ? { comment } : {}),
      ...(acknowledgeWarnings.length ? { acknowledgeWarnings } : {}),
    });
  }

  publish(id: string, acknowledgeWarnings: readonly string[] = []): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/publish`, acknowledgeWarnings.length ? { acknowledgeWarnings } : {});
  }

  unpublish(id: string): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/unpublish`, {});
  }

  revalidate(id: string): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/revalidate`, {});
  }

  replaceQuestion(id: string, index: number): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/questions/${index}/replace`, {});
  }

  newVersion(id: string): Observable<PaperDetail> {
    return this.post(`/admin/papers/${enc(id)}/new-version`, {});
  }

  jobs(status: string | null): Observable<PaperJob[]> {
    const q = status ? `&status=${enc(status)}` : '';
    return this.http.get<unknown>(apiUrl(`/admin/paper-jobs?pageSize=50${q}`)).pipe(map((r) => parseItems(r, parseJob)));
  }

  retryJob(id: string): Observable<PaperJob> {
    return this.http.post<{ job?: unknown }>(apiUrl(`/admin/paper-jobs/${enc(id)}/retry`), {}).pipe(map((r) => parseJob(r?.job)));
  }

  config(): Observable<PaperConfigOverview> {
    return this.http.get<unknown>(apiUrl('/admin/paper-config')).pipe(map(parseConfigOverview));
  }

  /** autoPublish is sent only when it changed (Super Admin only). */
  saveScope(patternId: string, language: string, c: ScopeConfig, includeAutoPublish: boolean): Observable<unknown> {
    const { autoPublish, ...rest } = c;
    return this.http.put(apiUrl(`/admin/paper-config/${enc(patternId)}/${enc(language)}`), {
      ...rest,
      ...(includeAutoPublish ? { autoPublish } : {}),
    });
  }

  saveGlobal(body: { autoPublishDisabled?: boolean; monthlyAiQuestionBudget?: number }): Observable<unknown> {
    return this.http.put(apiUrl('/admin/paper-config-global'), body);
  }

  private post(path: string, body: object): Observable<PaperDetail> {
    return this.http.post<unknown>(apiUrl(path), body).pipe(map(parseDetail));
  }
}
