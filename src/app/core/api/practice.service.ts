import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, effect, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap, throwError } from 'rxjs';
import {
  BankAvailability,
  GenerateRequest,
  LastPracticeConfig,
  PracticeLanguage,
  PracticeResult,
  PracticeSession,
  SyllabusTree,
} from './api.models';
import { apiUrl } from './api-url';
import { AuthService } from '../auth/auth.service';

/** Practice endpoints, as the Flutter app uses them. */
@Injectable({ providedIn: 'root' })
export class PracticeApi {
  private readonly http = inject(HttpClient);
  private readonly trees = new Map<string, Observable<SyllabusTree | null>>();

  constructor() {
    // Tree nodes carry this student's Free / Pro `locked` flags: another
    // student (sign in / out) gets fresh trees.
    const auth = inject(AuthService);
    let userId: string | null | undefined;
    effect(() => {
      const id = auth.user()?.id ?? null;
      if (userId !== undefined && id !== userId) this.trees.clear();
      userId = id;
    });
  }

  /**
   * Concept tree of one subject, or null when the subject has none (404).
   * Static: cached for the session.
   */
  tree(examId: string, subjectId: string): Observable<SyllabusTree | null> {
    const key = `${examId}/${subjectId}`;
    let t = this.trees.get(key);
    if (!t) {
      t = this.http
        .get<SyllabusTree>(apiUrl(`/syllabus/${encodeURIComponent(examId)}/${encodeURIComponent(subjectId)}/tree`))
        .pipe(
          map((r) => ({ examId: r.examId, subjectId: r.subjectId, nodes: r.nodes ?? [] })),
          catchError((e: unknown) => (e instanceof HttpErrorResponse && e.status === 404 ? of(null) : throwError(() => e))),
          tap({ error: () => this.trees.delete(key) }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
      this.trees.set(key, t);
    }
    return t;
  }

  availability(q: {
    examId: string;
    topicIds: string[];
    nodeIds: string[];
    subjectId?: string;
    language: PracticeLanguage;
    /** Flat topics only (the server ignores it for tree nodes). */
    difficulty?: GenerateRequest['difficulty'];
  }): Observable<BankAvailability> {
    let params = new HttpParams().set('examId', q.examId).set('mode', 'topics').set('language', q.language);
    if (q.topicIds.length) params = params.set('topicIds', q.topicIds.join(','));
    if (q.nodeIds.length) params = params.set('nodeIds', q.nodeIds.join(','));
    if (q.subjectId) params = params.set('subjectId', q.subjectId);
    if (q.difficulty) params = params.set('difficulty', q.difficulty);
    return this.http.get<BankAvailability>(apiUrl('/questions/bank/availability'), { params });
  }

  generate(body: GenerateRequest): Observable<PracticeSession> {
    return this.http.post<PracticeSession>(apiUrl('/questions/generate'), body);
  }

  submit(sessionId: string, answers: Record<string, number>, timeTakenSeconds: number): Observable<PracticeResult> {
    return this.http.post<PracticeResult>(apiUrl(`/practice/${encodeURIComponent(sessionId)}/submit`), {
      answers,
      timeTakenSeconds,
    });
  }

  /** Saves the answers of an unfinished set (resume; Home → Recent activity). */
  saveProgress(sessionId: string, answers: Record<string, number>, current: number): Observable<void> {
    return this.http.put<void>(apiUrl(`/practice/sessions/${encodeURIComponent(sessionId)}/progress`), { answers, current });
  }

  /** A set already made (resume), with its saved progress. */
  session(sessionId: string): Observable<PracticeSession> {
    return this.http.get<PracticeSession>(apiUrl(`/practice/sessions/${encodeURIComponent(sessionId)}`));
  }

  lastConfig(): Observable<LastPracticeConfig | null> {
    return this.http
      .get<{ config: LastPracticeConfig | null }>(apiUrl('/practice/last-config'))
      .pipe(map((r) => r.config ?? null));
  }
}
