import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PracticeLanguage } from './api.models';
import { apiUrl } from './api-url';
import { RevisionCopy, RevisionLibraryPage, RevisionProgress, RevisionSearchResult, RevisionTree } from './revision.models';

export interface RevisionFlags {
  bookmarked?: boolean;
  revised?: boolean;
}

/** Quick Revision endpoints, as the Flutter app uses them. */
@Injectable({ providedIn: 'root' })
export class RevisionApi {
  private readonly http = inject(HttpClient);

  tree(examId: string, language: PracticeLanguage): Observable<RevisionTree> {
    const params = new HttpParams().set('examId', examId).set('language', language);
    return this.http.get<RevisionTree>(apiUrl('/revision/tree'), { params });
  }

  /** 404 REVISION_NOT_GENERATED when no copy exists yet. */
  content(examId: string, itemId: string, language: PracticeLanguage): Observable<RevisionCopy> {
    const params = new HttpParams().set('examId', examId).set('itemId', itemId).set('language', language);
    return this.http.get<RevisionCopy>(apiUrl('/revision/content'), { params });
  }

  /** Writes the shared copy when none exists (can take a minute); otherwise returns it. */
  generate(examId: string, itemId: string, language: PracticeLanguage): Observable<RevisionCopy> {
    return this.http.post<RevisionCopy>(apiUrl('/revision/generate'), { examId, itemId, language });
  }

  progress(examId: string, itemId: string, language: PracticeLanguage, flags: RevisionFlags): Observable<RevisionProgress> {
    return this.http.put<RevisionProgress>(apiUrl('/revision/progress'), { examId, itemId, language, ...flags });
  }

  search(examId: string, language: PracticeLanguage, q: string): Observable<RevisionSearchResult[]> {
    const params = new HttpParams().set('examId', examId).set('language', language).set('q', q);
    return this.http.get<{ results: RevisionSearchResult[] }>(apiUrl('/revision/search'), { params }).pipe(map((r) => r.results ?? []));
  }

  librarySummary(): Observable<{ category: string; count: number }[]> {
    return this.http
      .get<{ categories: { category: string; count: number }[] }>(apiUrl('/revision/library/summary'))
      .pipe(map((r) => r.categories ?? []));
  }

  library(category: string, bookmarked: boolean): Observable<RevisionLibraryPage> {
    let params = new HttpParams().set('category', category).set('pageSize', '50');
    if (bookmarked) params = params.set('bookmarked', 'true');
    return this.http.get<RevisionLibraryPage>(apiUrl('/revision/library'), { params });
  }
}
