import { ContentLang, ContentNode, ContentStatus, JobCounts, JobStatus } from '../../core/api/content.models';

/** Pure helpers for the content generator and review pages (unit tested). */

/** Ids of every leaf under (and including) the node. */
export function leafIds(node: Pick<ContentNode, 'id' | 'leaf' | 'children'>): string[] {
  if (node.leaf || !node.children?.length) return [node.id];
  return node.children.flatMap(leafIds);
}

export type CheckState = 'all' | 'some' | 'none';

/** Checkbox state of a node from the selected leaf ids. */
export function checkState(node: Pick<ContentNode, 'id' | 'leaf' | 'children'>, selected: ReadonlySet<string>): CheckState {
  const ids = leafIds(node);
  const n = ids.filter((id) => selected.has(id)).length;
  return n === 0 ? 'none' : n === ids.length ? 'all' : 'some';
}

/** Toggle a node: all its leaves become selected, or (when all already are) unselected. */
export function toggleNode(node: Pick<ContentNode, 'id' | 'leaf' | 'children'>, selected: ReadonlySet<string>): Set<string> {
  const ids = leafIds(node);
  const next = new Set(selected);
  const all = ids.every((id) => next.has(id));
  for (const id of ids) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** Best state over the languages: published > draft > none. */
export function bestStatus(s: Partial<Record<ContentLang, ContentStatus>> | undefined): ContentStatus {
  const v = Object.values(s ?? {});
  return v.includes('published') ? 'published' : v.includes('draft') ? 'draft' : 'none';
}

/** "45s", "12 min", "2 h 5 min" — rough duration for the estimate. */
export function formatEta(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** "$0.42"; tiny amounts show "<$0.01", zero "$0". */
export function formatUsd(usd: number): string {
  if (!usd || usd <= 0) return '$0';
  if (usd < 0.01) return '<$0.01';
  return `$${usd < 10 ? usd.toFixed(2) : usd.toFixed(1)}`;
}

/** The job still runs (poll it). */
export const jobActive = (s: JobStatus): boolean => s === 'queued' || s === 'running';
/** The job can be resumed. */
export const jobPaused = (s: JobStatus): boolean => s === 'paused' || s === 'paused_quota';

/** Finished share of the items (done + failed + skipped), 0–100. */
export function jobPercent(c: Pick<JobCounts, 'total' | 'done' | 'failed' | 'skipped'>): number {
  return c.total > 0 ? Math.round(((c.done + c.failed + c.skipped) * 100) / c.total) : 0;
}
