import { QuestionVisual } from './api.models';

/** Mock Paper Bank admin types (backend paperBank.js / paperRoutes.js), normalised by PaperApi. */

export type PaperStatus = 'failed' | 'pending_review' | 'approved' | 'published' | 'unpublished' | 'rejected';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface ValidationIssue {
  code: string;
  message: string;
  /** Question index the issue is about, when any. */
  index: number | null;
}

export interface PaperSummary {
  id: string;
  title: string;
  examName: string;
  stage: string;
  language: string;
  status: PaperStatus;
  totalQuestions: number;
  totalMarks: number | null;
  durationMinutes: number;
  version: number;
  validationPassed: boolean;
  errorCount: number;
  warningCount: number;
  aiQuestions: number;
  trigger: string | null;
  autoPublished: boolean;
  createdAt: string | null;
  reviewComment: string | null;
}

export interface PaperQuestion {
  bankId: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  section: string;
  subjectName: string;
  topicName: string;
  difficulty: string;
  marks: number;
  negative: number;
  aiGenerated: boolean;
  visual: QuestionVisual | null;
}

export interface PaperDetail extends PaperSummary {
  questions: PaperQuestion[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  supersedes: string | null;
  /** Warning codes a reviewer already accepted. */
  acknowledgedWarnings: string[];
}

export interface PaperJob {
  id: string;
  scope: string;
  patternId: string | null;
  language: string;
  status: string;
  requested: number;
  produced: number;
  trigger: string;
  failedPapers: number;
  aiQuestions: number;
  attempts: number;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  retryOf: string | null;
  log: { at: string | null; msg: string }[];
}

export interface ScopeConfig {
  replenishEnabled: boolean;
  targetInventory: number;
  minInventory: number;
  batchSize: number;
  allowAiTopUp: boolean;
  autoPublish: boolean;
}

export interface PaperScope {
  scope: string;
  examName: string;
  patternId: string;
  stage: string;
  language: string;
  patternAvailable: boolean;
  unavailableReason: string | null;
  config: ScopeConfig;
  /** Paper count per backend status. */
  inventory: Record<string, number>;
  activeJobStatus: string | null;
}

export interface GlobalPaperConfig {
  autoPublishDisabled: boolean;
  monthlyAiQuestionBudget: number;
  maxJobAttempts: number;
}

export interface PaperConfigOverview {
  global: GlobalPaperConfig;
  aiQuestionsThisMonth: number;
  scopes: PaperScope[];
}

export interface PaperUsage {
  paperId: string;
  title: string;
  attempts: number;
  completed: number;
  averagePercent: number | null;
}

export interface PaperStats {
  papers: Record<string, number>;
  jobs: Record<string, number>;
  aiQuestionsThisMonth: number;
  aiBudget: number;
  topPapers: PaperUsage[];
}
