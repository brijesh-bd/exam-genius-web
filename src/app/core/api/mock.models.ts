import { PracticeAgain, PracticeLanguage, PracticeQuestion, PracticeResult } from './api.models';

// Mock tests (/mock/*): shapes as the backend sends them.

/** Approved shared-bank questions for a scope. */
export interface QuestionCount {
  total: number;
  easy: number;
  medium: number;
  hard: number;
}

export type MockDifficulty = 'mixed' | 'easy' | 'medium' | 'hard';
export type MockKind = 'full' | 'subject' | 'chapter' | 'custom';

export interface MockChapter {
  id: string;
  name: string;
  available: QuestionCount;
}

export interface MockSubject {
  id: string;
  name: string;
  available: QuestionCount;
  chapters: MockChapter[];
}

export interface PatternSection {
  name: string;
  subjectId?: string | null;
  questions: number;
  marksPerQuestion: number;
  negativePerQuestion: number;
  minutes?: number | null;
  /** Approved questions in this section's subject. */
  available: number;
}

export type PaperAttemptStatus = 'not_attempted' | 'in_progress' | 'expired' | 'completed';

/** A published full-length paper (questions arrive on start). */
export interface MockPaper {
  id: string;
  title: string;
  totalQuestions: number;
  totalMarks?: number | null;
  durationMinutes: number;
  language: PracticeLanguage;
  /** When the paper was published (ISO). */
  publishedAt?: string | null;
  attempt?: {
    status: PaperAttemptStatus;
    attempts: number;
    sessionId: string | null;
    resultId: string | null;
  } | null;
}

/** A full-length exam pattern from the official notification. */
export interface ExamPattern {
  id: string;
  stage: string;
  available: boolean;
  unavailableReason?: string | null;
  durationMinutes?: number | null;
  totalQuestions?: number | null;
  totalMarks?: number | null;
  sectionalTiming?: boolean;
  sections: PatternSection[];
  papers?: MockPaper[];
}

/** A Library set (recent mock tests). */
export interface LibrarySet {
  id: string;
  examName: string;
  questionCount: number;
  mockKind: MockKind | null;
  createdAt: string;
  stats: {
    attempts: number;
    latestScore: number | null;
    latestMaxScore: number | null;
    latestAccuracy: number | null;
    latestResultId: string | null;
  };
}

/** GET /mock/dashboard */
export interface MockDashboard {
  examId: string;
  examName: string;
  categoryId: string;
  patterns: ExamPattern[];
  subjects: MockSubject[];
  totalAvailable: number;
  limits: { minCount: number; maxCount: number; minMinutes: number; maxMinutes: number };
  activeSessionId: string | null;
  recent: LibrarySet[];
  recentTotal: number;
}

/** POST /mock/start body. */
export interface MockStartRequest {
  examId: string;
  kind: MockKind;
  language: PracticeLanguage;
  patternId?: string;
  paperId?: string;
  subjectIds: string[];
  topicIds: string[];
  difficulty: MockDifficulty;
  count?: number;
  durationMinutes?: number;
  acceptAvailable: boolean;
  requestKey: string;
}

export interface MockQuestion extends PracticeQuestion {
  section?: string;
  marks?: number;
  negative?: number;
}

export interface MockSection {
  name: string;
  subjectId?: string | null;
  questions: number;
  minutes?: number | null;
}

/** Saved state of an interrupted mock test. */
export interface MockProgress {
  answers: Record<string, number>;
  marked: string[];
  visited: string[];
  current: number;
  remainingSeconds: number | null;
}

/** Server clock of a timed mock test. */
export interface MockClock {
  governed: boolean;
  startedAt?: string;
  endsAt?: string;
  expired?: boolean;
  remainingSeconds?: number;
  sectionIndex?: number | null;
  serverNow?: string;
}

/** POST /mock/start → 201, GET /mock/sessions/:id */
export interface MockSession {
  sessionId: string;
  examId: string;
  examName: string;
  /** Chapter names of the test. */
  topics?: string[];
  timeLimitSeconds: number | null;
  practiceAgain?: PracticeAgain | null;
  mock: {
    kind: MockKind;
    language: PracticeLanguage;
    stage?: string;
    paperTitle?: string;
    sectionalTiming?: boolean;
    sections: MockSection[];
    totalMarks: number;
    marking: { marks: number; negative: number }[];
  } | null;
  progress: MockProgress | null;
  clock?: MockClock;
  questions: MockQuestion[];
}

export interface MockResult extends PracticeResult {
  examName: string;
  autoSubmitted?: boolean;
  mockKind?: MockKind | null;
}

export interface SubjectAnalysis {
  subjectId: string;
  subjectName: string;
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  /** 0–100 */
  accuracy: number;
  score: number;
  maxScore: number;
}

export interface RevisionRecommendation {
  topicId: string;
  topicName: string;
  subjectId?: string | null;
  subjectName?: string | null;
  incorrect: number;
  attempted: number;
  /** 0–100 */
  accuracy: number;
}

/** GET /mock/results/:resultId/analysis (percentages are 0–100). */
export interface MockAnalysis {
  examId: string | null;
  negativeMarks: number;
  overall: { accuracy: number; attemptRate: number; timeUsedPct: number | null };
  subjects: SubjectAnalysis[];
  recommendations: RevisionRecommendation[];
  insights: { code: string; value?: number }[];
  ai: { summary: string; tips: string[] } | null;
}
