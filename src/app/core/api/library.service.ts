import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PracticeSession } from './api.models';
import { apiUrl } from './api-url';
import { libraryQuery } from './library-query';
import { LibraryFacets, LibraryFilter, LibraryPage, LibrarySummary, SetAttempt } from './library.models';

const enc = encodeURIComponent;

/** Library endpoints: every call is scoped to the signed-in student on the server. */
@Injectable({ providedIn: 'root' })
export class LibraryApi {
  private readonly http = inject(HttpClient);

  summary(): Observable<LibrarySummary> {
    return this.http.get<LibrarySummary>(apiUrl('/library/summary'));
  }

  sets(category: string, filter: LibraryFilter, page = 1): Observable<LibraryPage> {
    const params = new HttpParams({ fromObject: libraryQuery(category, filter, page) });
    return this.http.get<LibraryPage>(apiUrl('/library/sets'), { params });
  }

  facets(category: string): Observable<LibraryFacets> {
    return this.http.get<LibraryFacets>(apiUrl('/library/facets'), { params: { category } });
  }

  delete(setId: string): Observable<unknown> {
    return this.http.delete(apiUrl(`/library/sets/${enc(setId)}`));
  }

  /** Practice Again: a new test with the set's original questions. */
  start(setId: string): Observable<PracticeSession> {
    return this.http.post<PracticeSession>(apiUrl(`/library/sets/${enc(setId)}/start`), {});
  }

  attempts(setId: string): Observable<SetAttempt[]> {
    return this.http
      .get<{ items?: SetAttempt[] }>(apiUrl(`/library/sets/${enc(setId)}/attempts`))
      .pipe(map((r) => r.items ?? []));
  }
}
