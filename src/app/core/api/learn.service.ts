import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PracticeLanguage } from './api.models';
import { apiUrl } from './api-url';
import { LearnFeedback, LearnOptions, LearnPerformance, LearnSession, LearnStartRequest, ReportReason } from './learn.models';

const enc = encodeURIComponent;

/** Learning-mode endpoints, as the Flutter app uses them (no AI, no AI quota). */
@Injectable({ providedIn: 'root' })
export class LearnApi {
  private readonly http = inject(HttpClient);

  options(examId: string, language: PracticeLanguage, stage?: string | null): Observable<LearnOptions> {
    let params = new HttpParams().set('examId', examId).set('language', language);
    if (stage) params = params.set('stage', stage);
    return this.http.get<LearnOptions>(apiUrl('/learn/options'), { params });
  }

  performance(examId: string): Observable<LearnPerformance> {
    return this.http.get<LearnPerformance>(apiUrl('/learn/performance'), { params: { examId } });
  }

  start(body: LearnStartRequest): Observable<LearnSession> {
    return this.http.post<LearnSession>(apiUrl('/learn/start'), body);
  }

  session(sessionId: string): Observable<LearnSession> {
    return this.http.get<LearnSession>(apiUrl(`/learn/${enc(sessionId)}`));
  }

  answer(sessionId: string, questionId: string, selectedIndex: number): Observable<LearnFeedback> {
    return this.http.post<LearnFeedback>(apiUrl(`/learn/${enc(sessionId)}/answer`), { questionId, selectedIndex });
  }

  bookmark(sessionId: string, questionId: string, bookmarked: boolean): Observable<unknown> {
    return this.http.post(apiUrl(`/learn/${enc(sessionId)}/bookmark`), { questionId, bookmarked });
  }

  finish(sessionId: string): Observable<unknown> {
    return this.http.post(apiUrl(`/learn/${enc(sessionId)}/finish`), {});
  }

  report(sessionId: string, questionId: string, reason: ReportReason): Observable<unknown> {
    return this.http.post(apiUrl('/mock/questions/report'), { sessionId, questionId, reason });
  }
}
