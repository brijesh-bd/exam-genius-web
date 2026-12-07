import { PaperDetail, PaperStatus, PaperSummary, ScopeConfig, ValidationIssue } from '../../core/api/paper.models';
import { I18nKey } from '../../core/i18n/i18n';

/** Pure helpers for the Paper bank pages (unit tested). */

export type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'neutral' | 'ai';

export const PAPER_STATUS_KEYS: Record<PaperStatus, I18nKey> = {
  failed: 'paper.statusFailed',
  pending_review: 'paper.statusPending',
  approved: 'paper.statusApproved',
  published: 'paper.statusPublished',
  unpublished: 'paper.statusUnpublished',
  rejected: 'paper.statusRejected',
};

/** Order of the status filter chips (pending first: that is the work). */
export const PAPER_FILTERS: readonly PaperStatus[] = ['pending_review', 'published', 'approved', 'failed', 'rejected', 'unpublished'];

export function paperTone(s: PaperStatus): Tone {
  switch (s) {
    case 'published':
      return 'ok';
    case 'approved':
      return 'info';
    case 'pending_review':
      return 'warn';
    case 'failed':
    case 'rejected':
      return 'bad';
    default:
      return 'neutral';
  }
}

/** Questions may still be replaced (never once approved). */
export const editable = (s: PaperStatus): boolean => s === 'failed' || s === 'pending_review' || s === 'rejected';

export type PaperAction = 'approve' | 'publish' | 'unpublish' | 'reject' | 'newVersion' | 'revalidate';

/** Buttons the preview shows for a paper in status s (same rules as the Flutter app). */
export function paperActions(s: PaperStatus): PaperAction[] {
  const out: PaperAction[] = [];
  if (s === 'pending_review') out.push('approve');
  if (s === 'approved' || s === 'unpublished') out.push('publish');
  if (s === 'published') out.push('unpublish');
  if (s === 'pending_review' || s === 'approved' || s === 'failed') out.push('reject');
  if (!editable(s)) out.push('newVersion');
  out.push('revalidate');
  return out;
}

/** Warnings nobody has accepted yet (what Publish must show). */
export const newWarnings = (p: PaperDetail): ValidationIssue[] =>
  p.warnings.filter((w) => !p.acknowledgedWarnings.includes(w.code));

/** Indexes of questions an error points at (cards get a red border). */
export const flaggedQuestions = (p: PaperDetail): ReadonlySet<number> =>
  new Set(p.errors.map((e) => e.index).filter((i): i is number => i !== null));

export interface PaperQuery {
  text: string;
  exam: string | null;
  stage: string | null;
  language: string | null;
}

export function filterPapers(rows: readonly PaperSummary[], q: PaperQuery): PaperSummary[] {
  const t = q.text.trim().toLowerCase();
  return rows.filter(
    (p) =>
      (!t || p.title.toLowerCase().includes(t) || p.examName.toLowerCase().includes(t)) &&
      (q.exam === null || p.examName === q.exam) &&
      (q.stage === null || p.stage === q.stage) &&
      (q.language === null || p.language === q.language),
  );
}

const uniqueSorted = (v: Iterable<string>): string[] => [...new Set(v)].filter(Boolean).sort((a, b) => a.localeCompare(b));
export const examsOf = (rows: readonly PaperSummary[]): string[] => uniqueSorted(rows.map((p) => p.examName));
export const stagesOf = (rows: readonly PaperSummary[], exam: string | null): string[] =>
  uniqueSorted(rows.filter((p) => exam === null || p.examName === exam).map((p) => p.stage));

export interface Budget {
  used: number;
  budget: number;
  remaining: number;
  /** 0..1 for the bar. */
  share: number;
  tone: Tone;
}

export function budget(used: number, limit: number): Budget {
  const share = limit <= 0 ? 1 : Math.min(1, Math.max(0, used / limit));
  return {
    used,
    budget: limit,
    remaining: Math.max(0, limit - used),
    share,
    tone: share >= 1 ? 'bad' : share >= 0.8 ? 'warn' : 'ai',
  };
}

export const JOB_FILTERS: readonly (string | null)[] = [null, 'failed', 'queued', 'running', 'succeeded'];

export function jobStatusKey(s: string): I18nKey | null {
  switch (s) {
    case 'queued':
      return 'job.queued';
    case 'running':
      return 'job.running';
    case 'succeeded':
      return 'job.succeeded';
    case 'failed':
      return 'job.statusFailed';
    default:
      return null;
  }
}

export function jobTone(s: string): Tone {
  return s === 'running' ? 'info' : s === 'succeeded' ? 'ok' : s === 'failed' ? 'bad' : 'neutral';
}

export function triggerKey(t: string): I18nKey | null {
  return t === 'manual' ? 'job.triggerManual' : t === 'replenish' ? 'job.triggerReplenish' : t === 'retry' ? 'job.triggerRetry' : null;
}

/** Steppers: target 1..100, minimum 0..target, batch 1..10; lowering the target pulls the minimum down. */
export function clampConfig(c: ScopeConfig): ScopeConfig {
  const targetInventory = Math.min(100, Math.max(1, c.targetInventory));
  return {
    ...c,
    targetInventory,
    minInventory: Math.min(targetInventory, Math.max(0, c.minInventory)),
    batchSize: Math.min(10, Math.max(1, c.batchSize)),
  };
}

export const sameConfig = (a: ScopeConfig, b: ScopeConfig): boolean =>
  a.replenishEnabled === b.replenishEnabled &&
  a.targetInventory === b.targetInventory &&
  a.minInventory === b.minInventory &&
  a.batchSize === b.batchSize &&
  a.allowAiTopUp === b.allowAiTopUp &&
  a.autoPublish === b.autoPublish;

/** "3.5" for marks, never "3.50"; "-" when missing. */
export const marks = (v: number | null | undefined): string =>
  v === null || v === undefined ? '-' : String(Math.round(v * 100) / 100);
