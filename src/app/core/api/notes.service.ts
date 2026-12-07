import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiUrl } from './api-url';
import { NotesGenerateRequest, NotesPage, NotesQuery, StudyNote, TopicSummary } from './notes.models';

const enc = encodeURIComponent;

/** Study-notes endpoints, as the Flutter app uses them. */
@Injectable({ providedIn: 'root' })
export class NotesApi {
  private readonly http = inject(HttpClient);

  /** Writes and saves a note (can take a minute). Same requestKey → the same note. */
  generate(body: NotesGenerateRequest): Observable<StudyNote> {
    return this.http.post<StudyNote>(apiUrl('/notes/generate'), body);
  }

  /** A short overview of a topic or concept node (not full notes). */
  topicSummary(body: { examId: string; topicId?: string; nodeId?: string; language: string }): Observable<TopicSummary> {
    return this.http
      .post<{ summary?: TopicSummary }>(apiUrl('/notes/topic-summary'), body)
      .pipe(map((r) => r.summary ?? {}));
  }

  list(q: NotesQuery): Observable<NotesPage> {
    let params = new HttpParams().set('category', q.category);
    for (const k of ['examId', 'subjectId', 'topicId', 'language', 'q'] as const) {
      const v = q[k];
      if (v) params = params.set(k, v);
    }
    if (q.bookmarked !== undefined) params = params.set('bookmarked', String(q.bookmarked));
    params = params.set('page', String(q.page ?? 1)).set('pageSize', String(q.pageSize ?? 20));
    return this.http.get<NotesPage>(apiUrl('/notes'), { params });
  }

  get(id: string): Observable<StudyNote> {
    return this.http.get<StudyNote>(apiUrl(`/notes/${enc(id)}`));
  }

  update(id: string, patch: { bookmarked?: boolean; personalNote?: string }): Observable<StudyNote> {
    return this.http.patch<StudyNote>(apiUrl(`/notes/${enc(id)}`), patch);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(apiUrl(`/notes/${enc(id)}`));
  }
}
