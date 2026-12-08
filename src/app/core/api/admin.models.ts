/** Admin console models. JSON keys = backend `src/services/adminAccess.js`. */

export type AdminRole = 'user' | 'admin' | 'super_admin';
export type AdminStatus = 'active' | 'suspended';

/** Permissions a Super Admin can give an Admin. */
export const ADMIN_PERMISSIONS = ['questions', 'papers', 'patterns', 'content', 'analytics', 'users'] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

/** GET /admin/overview */
export interface AdminOverview {
  users?: { total?: number; activeLast30Days?: number; admins?: number; suspended?: number };
  exams?: { total?: number };
  patterns?: { total?: number; verified?: number; available?: number };
  questionBank?: { approved?: number; pending?: number; rejected?: number };
  mocks?: { fullLengthAttempts?: number; fullLengthCompleted?: number };
  ai?: { callsLast24h?: number };
  papers?: { published?: number; pendingReview?: number; failedJobs?: number };
  generatedAt?: string;
}

export interface AdminUser {
  id: string;
  name?: string;
  mobile?: string;
  email?: string | null;
  role?: AdminRole;
  permissions?: string[];
  status?: AdminStatus;
  targetExamId?: string | null;
  createdAt?: string | null;
  lastLoginAt?: string | null;
}

export interface AdminUserPage {
  items: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUserQuery {
  q?: string;
  role?: AdminRole;
  status?: AdminStatus;
  page: number;
}

export interface PatternSection {
  name?: string;
  subjectName?: string | null;
  questions?: number | null;
  marksPerQuestion?: number | null;
  negativePerQuestion?: number | null;
  minutes?: number | null;
}

/** GET /admin/patterns items (read-only). */
export interface PatternStatusRow {
  examId: string;
  examName?: string;
  categoryId?: string;
  stage?: string | null;
  totalQuestions?: number | null;
  totalMarks?: number | null;
  durationMinutes?: number | null;
  version?: number | null;
  verified?: boolean;
  available?: boolean;
  unavailableReason?: string | null;
  /** Every reason it is not ready (check order). */
  problems?: string[];
  /** Section names without a syllabus subject. */
  unmappedSections?: string[];
  /** Research caveats: what is still unconfirmed. */
  caveats?: string;
  verifiedOn?: string | null;
  sourceUrls?: string[];
  sectionDetails?: PatternSection[];
}

/** GET /admin/audit items, newest first. */
export interface AuditEntry {
  id: string;
  action?: string;
  actorName?: string | null;
  actorId?: string | null;
  targetId?: string | null;
  targetName?: string | null;
  reason?: string | null;
  from?: string | null;
  to?: string | null;
  at?: string | null;
}

/** GET /admin/questions — status of a question in the shared bank. */
export type BankQuestionStatus = 'reported' | 'needs_review' | 'pending' | 'approved' | 'rejected';

export interface BankQuestion {
  id: string;
  examId?: string;
  topicId?: string;
  language?: string;
  difficulty?: string;
  model?: string | null;
  status: BankQuestionStatus;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  steps?: string[];
  finalAnswer?: string | null;
  qualityIssues?: string[];
  reportCount?: number;
  reportReasons?: string[];
  createdAt?: string;
}

export interface BankQuestionPage {
  total: number;
  page: number;
  pageSize: number;
  items: BankQuestion[];
}
