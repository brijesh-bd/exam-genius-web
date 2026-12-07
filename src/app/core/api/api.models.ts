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
}

export interface Topic {
  id: string;
  name: string;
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
