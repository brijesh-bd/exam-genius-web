import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PracticeLanguage } from './api.models';
import { apiUrl } from './api-url';
import { MockAnalysis, MockDashboard, MockProgress, MockResult, MockSession, MockStartRequest } from './mock.models';

const enc = encodeURIComponent;

/** Mock-test endpoints, as the Flutter app uses them. Submit/result reuse the practice endpoints. */
@Injectable({ providedIn: 'root' })
export class MockApi {
  private readonly http = inject(HttpClient);

  dashboard(examId: string, language: PracticeLanguage): Observable<MockDashboard> {
    const params = new HttpParams().set('examId', examId).set('language', language);
    return this.http.get<MockDashboard>(apiUrl('/mock/dashboard'), { params });
  }

  /** Idempotent per requestKey: a retry returns the same test. */
  start(body: MockStartRequest): Observable<MockSession> {
    return this.http.post<MockSession>(apiUrl('/mock/start'), body);
  }

  session(sessionId: string): Observable<MockSession> {
    return this.http.get<MockSession>(apiUrl(`/mock/sessions/${enc(sessionId)}`));
  }

  /** The same test with its texts in [lang] (same question ids; one-language questions stay as they are). */
  inLanguage(sessionId: string, lang: PracticeLanguage): Observable<MockSession> {
    return this.http.get<MockSession>(apiUrl(`/practice/sessions/${enc(sessionId)}`), { params: { lang } });
  }

  saveProgress(sessionId: string, progress: MockProgress): Observable<void> {
    return this.http.put<void>(apiUrl(`/mock/sessions/${enc(sessionId)}/progress`), progress);
  }

  /** The server uses its own clock and saved answers after the deadline. */
  submit(sessionId: string, answers: Record<string, number>, timeTakenSeconds: number, autoSubmitted: boolean): Observable<MockResult> {
    return this.http.post<MockResult>(apiUrl(`/practice/${enc(sessionId)}/submit`), {
      answers,
      timeTakenSeconds,
      autoSubmitted,
    });
  }

  result(resultId: string): Observable<MockResult> {
    return this.http.get<MockResult>(apiUrl(`/practice/results/${enc(resultId)}`));
  }

  analysis(resultId: string): Observable<MockAnalysis> {
    return this.http.get<MockAnalysis>(apiUrl(`/mock/results/${enc(resultId)}/analysis`));
  }
}
