import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiUrl } from './api-url';

export type ActivityType = 'notes' | 'practice' | 'mock' | 'revision';

/** Where the student stands; texts are built in the app (Hindi / English). */
export type ActivityStatus =
  | { state: 'done'; kind: 'read' | 'revised' }
  | { state: 'done'; kind: 'scored'; correct: number; total: number }
  | { state: 'done'; kind: 'scored'; score: number; maxScore: number }
  | { state: 'in_progress'; kind: 'stopped'; answered: number; total: number };

/** One row of GET /me/recent-activity (newest first, one per topic / test). */
export interface RecentActivity {
  key: string;
  type: ActivityType;
  examId: string;
  examName: string;
  subjectName: string | null;
  /** Topic / chapter / test name; null for a full mock test (named by kind). */
  title: string | null;
  titleHi: string | null;
  mockKind?: 'full' | 'subject' | 'chapter' | string;
  status: ActivityStatus;
  /** ISO time of the last activity. */
  at: string;
  /** App URL that opens it (an unfinished set / test resumes). */
  link: string;
}

@Injectable({ providedIn: 'root' })
export class ActivityApi {
  private readonly http = inject(HttpClient);

  recent(): Observable<RecentActivity[]> {
    return this.http.get<{ items: RecentActivity[] }>(apiUrl('/me/recent-activity')).pipe(map((r) => r.items ?? []));
  }

  /** Notes / revision / practice / test status of every topic of one subject (one call). */
  topicStatus(examId: string, subjectId: string): Observable<SubjectStatus> {
    const params = new HttpParams().set('examId', examId).set('subjectId', subjectId);
    return this.http.get<SubjectStatus>(apiUrl('/me/topic-status'), { params });
  }
}

/** Status of one syllabus id for this student (GET /me/topic-status). */
export interface TopicStatus {
  notes?: { read: boolean; at: string };
  revision?: { viewed: boolean; revised: boolean; at: string };
  practice?: { attempts: number; bestCorrect: number; bestTotal: number; at: string };
  mock?: { attempts: number; lastScore: number; lastMax: number; bestScore: number; bestMax: number; at: string };
}

export interface SubjectStatus {
  examId: string;
  subjectId: string;
  /** Tree node → chapter topic (Quick Revision and chapter tests use chapter topics). */
  chapterOf: Record<string, string>;
  statuses: Record<string, TopicStatus>;
}
