import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PracticeLanguage } from './api.models';
import { apiUrl } from './api-url';

const enc = encodeURIComponent;

export type LearningStatus = 'completed' | 'current' | 'upcoming';

/** One step of a subject's learning path: a topic, or a unit of a broad topic. */
export interface LearningItem {
  id: string;
  name: string;
  topicId: string;
  topicName: string;
  /** Set when the item is a unit of a broad topic. */
  unitName: string | null;
  order: number;
  status: LearningStatus;
  completedAt: string | null;
  latestNoteId: string | null;
  notesCount: number;
  /** Studied section by section (curated outline). */
  hasOutline: boolean;
}

export interface LearningPath {
  examId: string;
  examName: string;
  category: string;
  subjectId: string;
  subjectName: string;
  total: number;
  completed: number;
  currentId: string | null;
  items: LearningItem[];
}

/** A weak topic from the student's practice results. */
export interface ReviseTopic {
  topicId: string;
  name: string;
  /** 0..1 */
  accuracy: number;
  attempted: number;
  /** 'revise_notes' when the notes were studied but practice is still weak. */
  action?: string;
}

export interface LearningRecommendations {
  examId: string;
  next: { type: string; id: string; name: string } | null;
  continue: { name: string; unitId: string; chapterId: string; sectionId: string }[];
  revise: ReviseTopic[];
}

/** Learning-path endpoints, as the Flutter app uses them. */
@Injectable({ providedIn: 'root' })
export class LearningApi {
  private readonly http = inject(HttpClient);

  path(examId: string, subjectId: string): Observable<LearningPath> {
    return this.http.get<LearningPath>(apiUrl(`/learning-path/${enc(examId)}/${enc(subjectId)}`));
  }

  /** 409 COVERAGE_INCOMPLETE when an outlined item still has unread sections. */
  setCompleted(examId: string, itemId: string, completed: boolean): Observable<LearningPath> {
    return this.http.put<LearningPath>(apiUrl(`/learning-path/${enc(examId)}/items/${enc(itemId)}`), { completed });
  }

  recommendations(examId: string, subjectId: string, language: PracticeLanguage): Observable<LearningRecommendations> {
    const params = new HttpParams().set('subjectId', subjectId).set('language', language);
    return this.http.get<LearningRecommendations>(apiUrl(`/learning/recommendations/${enc(examId)}`), { params });
  }
}
