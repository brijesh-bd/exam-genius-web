import { PracticeLanguage, QuestionVisual } from './api.models';

/** Learning mode (`/api/v1/learn/*`): approved bank questions, instant feedback, no timer. */
export type LearnMode = 'chapter' | 'subject' | 'mixed' | 'weak' | 'wrong' | 'bookmarked';
export const LEARN_MODES: readonly LearnMode[] = ['chapter', 'subject', 'mixed', 'weak', 'wrong', 'bookmarked'];

/** Stored difficulty values (labels: Easy / Intermediate / Advanced / Mixed). */
export type LearnDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export const LEARN_DIFFICULTIES: readonly LearnDifficulty[] = ['easy', 'medium', 'hard', 'mixed'];
export const LEARN_COUNTS = [5, 10, 20, 30] as const;

export interface LearnStage {
  id: string;
  name?: string;
  verified?: boolean;
}

export interface LearnTopic {
  id: string;
  name?: string;
  available?: number;
}

export interface LearnSubject {
  id: string;
  name?: string;
  available?: number;
  topics?: LearnTopic[];
}

/** GET /learn/options */
export interface LearnOptions {
  examId: string;
  stages?: LearnStage[];
  subjects?: LearnSubject[];
}

/** POST /learn/start body. */
export interface LearnStartRequest {
  examId: string;
  mode: LearnMode;
  language: PracticeLanguage;
  stage?: string;
  subjectId?: string;
  topicIds: string[];
  difficulty: LearnDifficulty;
  count: number;
  allowRepeat: boolean;
}

/** In-session question: never carries the answer. */
export interface LearnQuestion {
  id: string;
  question: string;
  options: string[];
  topicName?: string;
  visual?: QuestionVisual;
}

/** Sent only after the student answers. */
export interface LearnFeedback {
  questionId: string;
  selectedIndex: number;
  correct: boolean;
  correctIndex: number;
  explanation?: string | null;
  steps?: string[] | null;
  formula?: string | null;
  concept?: string | null;
  tip?: string | null;
  wrongReasons?: string[] | null;
}

/** POST /learn/start and GET /learn/:sessionId */
export interface LearnSession {
  sessionId: string;
  examName?: string;
  questions: LearnQuestion[];
  shortBy?: number;
  learn?: {
    mode?: LearnMode;
    feedback?: Record<string, LearnFeedback>;
    bookmarks?: string[];
    repeats?: number;
  };
}

export interface LearnStatRow {
  subjectId?: string;
  topicId?: string;
  difficulty?: string;
  name?: string;
  attempts?: number;
  correct?: number;
}

/** GET /learn/performance */
export interface LearnPerformance {
  total?: { attempts?: number; correct?: number };
  subjects?: LearnStatRow[];
  topics?: LearnStatRow[];
  difficulties?: LearnStatRow[];
  weakTopics?: { topicId: string; name?: string }[];
  weakRule?: { minAttempts?: number };
  bookmarked?: number;
  frequentlyWrong?: number;
}

/** POST /mock/questions/report reasons. */
export type ReportReason = 'wrong_answer' | 'unclear' | 'wrong_language' | 'wrong_topic' | 'duplicate' | 'other';
export const REPORT_REASONS: readonly ReportReason[] = [
  'wrong_answer',
  'unclear',
  'wrong_language',
  'wrong_topic',
  'duplicate',
  'other',
];
