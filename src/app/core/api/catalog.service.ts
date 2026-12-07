import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { Exam, ExamCategory, ExamSyllabus } from './api.models';
import { apiUrl } from './api-url';

/**
 * Static catalogue data (exams, syllabus). Cached in memory for the session;
 * a failed request is dropped from the cache so Retry fetches again.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private categories$?: Observable<ExamCategory[]>;
  private readonly syllabi = new Map<string, Observable<ExamSyllabus>>();

  categories(): Observable<ExamCategory[]> {
    this.categories$ ??= this.http.get<{ categories: ExamCategory[] }>(apiUrl('/exams')).pipe(
      map((r) => r.categories ?? []),
      tap({ error: () => (this.categories$ = undefined) }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.categories$;
  }

  exam(examId: string): Observable<Exam | null> {
    return this.categories().pipe(
      map((cats) => cats.flatMap((c) => c.exams).find((e) => e.id === examId) ?? null),
    );
  }

  syllabus(examId: string): Observable<ExamSyllabus> {
    let s = this.syllabi.get(examId);
    if (!s) {
      s = this.http.get<ExamSyllabus>(apiUrl(`/exams/${encodeURIComponent(examId)}/syllabus`)).pipe(
        map((r) => ({ examId: r.examId, subjects: r.subjects ?? [] })),
        tap({ error: () => this.syllabi.delete(examId) }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.syllabi.set(examId, s);
    }
    return s;
  }
}
