export interface User {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  targetExamId: string;
  role: string;
  permissions: string[];
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Exam {
  id: string;
  name: string;
  categoryId: string;
}

export interface ExamCategory {
  id: string;
  name: string;
  exams: Exam[];
}

export interface RegisterRequest {
  name: string;
  mobile: string;
  email?: string | null;
  password: string;
  targetExamId: string;
}

/** Error body the backend sends: `{ error, code?, details? }`. */
export interface ApiErrorBody {
  error?: string;
  code?: string;
  details?: Record<string, unknown>;
}

export interface Topic {
  id: string;
  name: string;
  /** In a free chapter of its subject (Free plan). */
  free?: boolean;
  /** Needs Pro for this student (server-side, per plan). */
  locked?: boolean;
}

export interface Subject {
  id: string;
  name: string;
  topics: Topic[];
  learningOnly?: boolean;
}

/** GET /exams/:examId/syllabus */
export interface ExamSyllabus {
  examId: string;
  subjects: Subject[];
}

export interface RecentResult {
  testName: string;
  score: number;
  maxScore: number;
  accuracy: number;
  takenAt: string;
  questionCount: number;
}

/** GET /dashboard/summary */
export interface DashboardSummary {
  targetExamId: string;
  questionsGenerated: number;
  generations: number;
  testsTaken: number;
  /** 0–1 */
  accuracy: number;
  /** 0–100 */
  avgScore: number;
  recentResults: RecentResult[];
  unreadNotifications: number;
}

/** A node of a subject's concept tree (GET /syllabus/:examId/:subjectId/tree). */
export interface SyllabusNode {
  nodeId: string;
  parentId: string | null;
  nodeType: 'chapter' | 'topic' | 'subtopic' | 'concept' | string;
  titleEn: string;
  titleHi: string;
  hasChildren: boolean;
  retired?: boolean;
  /** Exam weight of a chapter (only where the syllabus sets one). */
  priority?: 'very_high' | 'high' | 'medium' | 'normal';
  /** This chapter's own test defaults (e.g. Digital Logic: 40 questions). */
  testDefaults?: { count: number; levels?: Record<string, number>; marking?: { marks: number; negative: number } };
  /** In a free chapter of its subject (Free plan). */
  free?: boolean;
  /** Needs Pro for this student (server-side, per plan). */
  locked?: boolean;
  children: SyllabusNode[];
}

export interface SyllabusTree {
  examId: string;
  subjectId: string;
  nodes: SyllabusNode[];
}

/** GET /practice/last-config → config */
export interface LastPracticeConfig {
  examId: string;
  mode: 'topics' | 'quick';
  subjectIds?: string[];
  topicIds?: string[];
  selectedNodeIds?: string[];
  count?: number;
  updatedAt: string;
}

/** GET /questions/bank/availability */
export interface BankAvailability {
  available: number;
  unseen: number;
  direct: number;
  inherited: number;
}

export type PracticeLanguage = 'en' | 'hi';

/** POST /questions/generate body (fields the web app sends). */
export interface GenerateRequest {
  examId: string;
  examName?: string;
  mode: 'topics';
  topicIds: string[];
  subjectId?: string;
  selectedNodeIds: string[];
  /** Used for flat topics; a tree topic's level comes from its syllabus (server). */
  difficulty: 'mixed' | 'easy' | 'medium' | 'hard';
  count: number;
  level: 'exam';
  source: 'bank' | 'ai';
  requestKey: string;
  language: PracticeLanguage;
}

/** Table/chart data some questions need (e.g. Data Interpretation). Shape varies. */
export type QuestionVisual = Record<string, unknown>;

export interface PracticeQuestion {
  id: string;
  topicId: string;
  topicName: string;
  nodeId: string | null;
  subjectId?: string;
  subjectName?: string | null;
  question: string;
  visual?: QuestionVisual;
  options: string[];
  /** Language this text is in (a language subject stays in its own). */
  lang?: PracticeLanguage | null;
}

/** POST /questions/generate → 201 (no answer key). */
/** This set repeats questions the student has had before (the new ones ran out). */
export interface PracticeAgain {
  repeats: number;
  unseen: number;
}

export interface PracticeSession {
  sessionId: string;
  examId: string;
  examName: string;
  difficulty: string;
  requestedCount: number;
  timeLimitSeconds: number | null;
  questionSource: string | null;
  practiceAgain?: PracticeAgain | null;
  questions: PracticeQuestion[];
  /** Saved answers of an unfinished set (resume). */
  progress?: { answers?: Record<string, number | null>; current?: number } | null;
}

export interface QuestionReview {
  questionId: string;
  topicName: string;
  question: string;
  visual?: QuestionVisual;
  options: string[];
  correctIndex: number;
  selectedIndex: number | null;
  /** Mock tests: section and marks of the question. */
  section?: string | null;
  marks?: number | null;
  negative?: number | null;
  lang?: PracticeLanguage | null;
  explanation?: string | null;
  formula?: string | null;
  steps?: string[] | null;
  concept?: string | null;
  tip?: string | null;
  wrongReason?: string | null;
}

/** POST /practice/:sessionId/submit */
export interface PracticeResult {
  resultId: string;
  sessionId: string;
  total: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  score: number;
  maxScore: number;
  /** 0–1 of attempted */
  accuracy: number;
  timeTakenSeconds: number;
  completedAt: string;
  reviews: QuestionReview[];
}
