import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { apiUrl } from './api-url';
import {
  AvailabilityMap,
  ContentEstimate,
  ContentJob,
  ContentLang,
  ContentTree,
  ContentUsage,
  GenerateBody,
  JobSummary,
  PublishResult,
  PublishedContent,
  ReviewDetail,
  ReviewKind,
  ReviewPage,
  ReviewQuery,
  SavedItem,
  SavedKind,
} from './content.models';

const enc = encodeURIComponent;

type QuestionText = Pick<ReviewDetail, 'question' | 'options' | 'explanation'>;
type ReviewDetailJson = ReviewDetail & { en?: QuestionText | null; hi?: QuestionText | null };

/** Published content result: null = not published yet (404 coming_soon). */
export type ContentResult = PublishedContent | null;

const comingSoon = (e: unknown) =>
  e instanceof HttpErrorResponse && e.status === 404 ? of(null) : throwError(() => e);

/** Student side: published notes / revision, availability, saved library. */
@Injectable({ providedIn: 'root' })
export class ContentApi {
  private readonly http = inject(HttpClient);

  notes(examId: string, nodeId: string, lang: ContentLang): Observable<ContentResult> {
    return this.http
      .get<{ notes: PublishedContent }>(apiUrl(`/content/notes/${enc(examId)}/${enc(nodeId)}`), { params: { lang } })
      .pipe(map((r) => r.notes ?? null), catchError(comingSoon));
  }

  revision(examId: string, nodeId: string, lang: ContentLang): Observable<ContentResult> {
    return this.http
      .get<{ revision: PublishedContent }>(apiUrl(`/content/revision/${enc(examId)}/${enc(nodeId)}`), { params: { lang } })
      .pipe(map((r) => r.revision ?? null), catchError(comingSoon));
  }

  availability(examId: string, subjectId?: string, lang?: ContentLang): Observable<AvailabilityMap> {
    let params = new HttpParams().set('examId', examId);
    if (subjectId) params = params.set('subjectId', subjectId);
    if (lang) params = params.set('lang', lang);
    return this.http.get<{ nodes?: AvailabilityMap }>(apiUrl('/content/availability'), { params }).pipe(map((r) => r.nodes ?? {}));
  }

  save(item: { kind: SavedKind; refId: string; title: string; examId?: string; nodeId?: string }): Observable<SavedItem> {
    return this.http.post<{ item: SavedItem }>(apiUrl('/library/saved'), item).pipe(map((r) => r.item));
  }

  saved(kind?: SavedKind): Observable<SavedItem[]> {
    const params = kind ? new HttpParams().set('kind', kind) : undefined;
    return this.http.get<{ items?: SavedItem[] }>(apiUrl('/library/saved'), { params }).pipe(map((r) => r.items ?? []));
  }

  unsave(id: string): Observable<unknown> {
    return this.http.delete(apiUrl(`/library/saved/${enc(id)}`));
  }

  /** Published notes read to the end (idempotent): the exam page shows ✓ Read. */
  markRead(examId: string, nodeId: string): Observable<unknown> {
    return this.http.post(apiUrl('/content/notes/read'), { examId, nodeId });
  }

  /** "Mark as read" switched off. */
  unmarkRead(examId: string, nodeId: string): Observable<unknown> {
    return this.http.delete(apiUrl('/content/notes/read'), { body: { examId, nodeId } });
  }
}

/** Admin content generator + review / publish. */
@Injectable({ providedIn: 'root' })
export class ContentAdminApi {
  private readonly http = inject(HttpClient);

  tree(examId: string, subjectId?: string): Observable<ContentTree> {
    let params = new HttpParams().set('examId', examId);
    if (subjectId) params = params.set('subjectId', subjectId);
    return this.http.get<ContentTree>(apiUrl('/admin/content/tree'), { params });
  }

  estimate(body: GenerateBody): Observable<ContentEstimate> {
    return this.http.post<ContentEstimate>(apiUrl('/admin/content/estimate'), body);
  }

  start(body: GenerateBody): Observable<ContentJob> {
    return this.http.post<{ job: ContentJob }>(apiUrl('/admin/content/jobs'), body).pipe(map((r) => r.job));
  }

  jobs(): Observable<JobSummary[]> {
    return this.http.get<{ jobs?: JobSummary[] }>(apiUrl('/admin/content/jobs')).pipe(map((r) => r.jobs ?? []));
  }

  job(id: string): Observable<ContentJob> {
    return this.http.get<{ job: ContentJob }>(apiUrl(`/admin/content/jobs/${enc(id)}`)).pipe(map((r) => r.job));
  }

  cancel(id: string): Observable<unknown> {
    return this.http.post(apiUrl(`/admin/content/jobs/${enc(id)}/cancel`), {});
  }

  resume(id: string): Observable<unknown> {
    return this.http.post(apiUrl(`/admin/content/jobs/${enc(id)}/resume`), {});
  }

  retryItem(jobId: string, itemId: string): Observable<unknown> {
    return this.http.post(apiUrl(`/admin/content/jobs/${enc(jobId)}/items/${enc(itemId)}/retry`), {});
  }

  usage(): Observable<ContentUsage> {
    return this.http.get<ContentUsage>(apiUrl('/admin/content/usage'));
  }

  review(q: ReviewQuery): Observable<ReviewPage> {
    let params = new HttpParams().set('status', q.status).set('page', q.page);
    if (q.kind) params = params.set('kind', q.kind);
    if (q.examId) params = params.set('examId', q.examId);
    return this.http.get<ReviewPage>(apiUrl('/admin/content/review'), { params });
  }

  reviewItem(kind: ReviewKind, id: string): Observable<ReviewDetail> {
    return this.http.get<{ item: ReviewDetailJson }>(apiUrl(`/admin/content/review/${enc(kind)}/${enc(id)}`)).pipe(
      // Bank questions keep their text per language; English first, as in the list.
      map(({ item: { en, hi, ...item } }) => ({ ...item, ...(en ?? hi ?? {}) })),
    );
  }

  publish(items: { kind: ReviewKind; id: string }[]): Observable<PublishResult> {
    return this.http.post<PublishResult>(apiUrl('/admin/content/publish'), { items });
  }

  unpublish(items: { kind: ReviewKind; id: string }[]): Observable<unknown> {
    return this.http.post(apiUrl('/admin/content/unpublish'), { items });
  }

  regenerate(kind: ReviewKind, id: string): Observable<ContentJob> {
    return this.http.post<{ job: ContentJob }>(apiUrl('/admin/content/regenerate'), { kind, id }).pipe(map((r) => r.job));
  }

  /** Makes only the diagrams of notes without a valid one; null = nothing (left) to do. */
  fixDiagrams(target: { ids: string[] } | { all: true; examId?: string }): Observable<ContentJob | null> {
    return this.http.post<{ job: ContentJob | null }>(apiUrl('/admin/content/diagrams/fix'), target).pipe(map((r) => r.job));
  }

  openReports(): Observable<number> {
    return this.http.get<{ count?: number }>(apiUrl('/admin/questions/open-count')).pipe(map((r) => r.count ?? 0));
  }
}
