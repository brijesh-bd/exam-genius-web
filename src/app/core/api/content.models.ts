/** Published topic content + content generator (see backend content contract). */

export type ContentLang = 'en' | 'hi';
export type ContentType = 'notes' | 'revision' | 'questions';
export type ContentStatus = 'none' | 'draft' | 'published';

/** GET /content/notes|revision/:examId/:nodeId */
export interface PublishedContent {
  nodeId: string;
  title?: string;
  lang: ContentLang;
  markdown: string;
  publishedAt?: string | null;
  /** Set when the asked language was missing and the other one is served. */
  fallbackLang?: ContentLang | null;
}

/** GET /content/availability */
export interface NodeAvailability {
  notes: boolean;
  revision: boolean;
  questions: number;
}
export type AvailabilityMap = Record<string, NodeAvailability>;

/* ---------- Admin ---------- */

export interface LeafStatus {
  notes?: Partial<Record<ContentLang, ContentStatus>>;
  revision?: Partial<Record<ContentLang, ContentStatus>>;
  questions?: { approved?: number; pending?: number };
}

export interface ContentNode {
  id: string;
  type?: string;
  name: string;
  leaf: boolean;
  children?: ContentNode[];
  status?: LeafStatus;
}

export interface ContentTree {
  exam: { id: string; name: string };
  subjects: { id: string; name: string; children: ContentNode[] }[];
}

export interface GenerateBody {
  examId: string;
  nodeIds: string[];
  types: ContentType[];
  count: 20 | 50 | 100;
  langs: ContentLang[];
  skipExisting: boolean;
}

export interface ContentEstimate {
  units: number;
  items: number;
  skipped: number;
  aiCalls: number;
  estSeconds: number;
  estCostUsd: number;
}

export type JobStatus = 'queued' | 'running' | 'paused_quota' | 'paused' | 'cancelled' | 'done' | 'partial' | 'failed';
export type JobItemStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';

export interface JobCounts {
  total: number;
  done: number;
  failed: number;
  skipped: number;
  running: number;
  queued: number;
}

export interface JobSummary {
  id: string;
  status: JobStatus;
  createdAt?: string;
  counts: JobCounts;
  request?: Partial<GenerateBody>;
}

export interface JobItem {
  id: string;
  nodeId: string;
  name?: string;
  type: ContentType;
  lang: ContentLang;
  status: JobItemStatus;
  /** 'diagram' = only the diagram of an existing note is made. */
  mode?: 'diagram';
  error?: string | null;
  attempts?: number;
}

export interface ContentJob extends JobSummary {
  items: JobItem[];
}

export interface ContentUsage {
  today: { calls: number; inputTokens?: number; outputTokens?: number; estCostUsd: number };
  last7: { date: string; calls: number; estCostUsd: number }[];
  concurrency?: number;
  pausedUntil?: string | null;
}

export type ReviewKind = 'notes' | 'revision' | 'questions';

export interface ReviewItem {
  kind: ReviewKind;
  id: string;
  nodeId?: string;
  title?: string;
  lang?: ContentLang;
  status: string;
  lite?: boolean;
  model?: string | null;
  updatedAt?: string | null;
  preview?: string;
  /** Notes: the state of its diagram (a note is published only with 'ok'). */
  diagram?: 'ok' | 'missing' | 'invalid' | null;
  /** A published note whose new diagram waits for approval. */
  update?: boolean;
}

/** POST /admin/content/publish: notes without a valid diagram come back in `blocked`. */
export interface PublishResult {
  published: number;
  blocked?: { kind: ReviewKind; id: string; title?: string; diagram: 'missing' | 'invalid' }[];
}

export interface ReviewPage {
  items: ReviewItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ReviewQuery {
  /** 'diagram' = notes of any status whose diagram is missing or broken. */
  status: 'draft' | 'published' | 'diagram';
  kind?: ReviewKind;
  examId?: string;
  page: number;
}

/** GET /admin/content/review/:kind/:id: notes/revision carry markdown, questions the bank question. */
export interface ReviewDetail extends Partial<ReviewItem> {
  markdown?: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

/* ---------- Library (saved by the student) ---------- */

export type SavedKind = 'notes' | 'practice' | 'test';

export interface SavedItem {
  id: string;
  kind: SavedKind;
  refId: string;
  title: string;
  examId?: string;
  nodeId?: string | null;
  savedAt?: string;
  examName?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  /** Hindi name of the syllabus node, when it has one. */
  titleHi?: string;
  /** How the notes page opens nodeId: syllabus-tree node or flat topic. */
  scope?: 'node' | 'topic';
}
