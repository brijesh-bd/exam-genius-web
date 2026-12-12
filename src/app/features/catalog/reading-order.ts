import { SubjectStatus } from '../../core/api/activity.service';
import { SyllabusNode, Topic } from '../../core/api/api.models';
import { isLeaf, leavesOf, visibleChapters } from '../../shared/syllabus-tree';

/**
 * One stop of the reader's Previous / Next, in the order of the syllabus list
 * on the left: notes = the final sub-topics chapter by chapter; Quick Revision
 * = one per chapter (its chapter topic).
 */
export interface ReadStep {
  /** The id the reader opens (?read=). */
  id: string;
  /** Tree node (title in both languages), or null for a flat topic. */
  node: SyllabusNode | null;
  /** Flat topic name (subjects without a tree). */
  name: string | null;
  /** The chapter row to open on the left (?open=); null when it has no sub-rows. */
  open: string | null;
  /** The chapter this step belongs to (for "Practice this chapter"). */
  chapterId: string;
  /** Needs Pro for this student. */
  locked: boolean;
}

export function readingOrder(
  kind: 'notes' | 'revision',
  nodes: readonly SyllabusNode[] | null,
  topics: readonly Topic[],
  status: SubjectStatus | null,
): ReadStep[] {
  if (!nodes) return topics.map((t) => ({ id: t.id, node: null, name: t.name, open: null, chapterId: t.id, locked: !!t.locked }));
  const chapters = visibleChapters(nodes);
  if (kind === 'revision') {
    // A chapter's revision is read by its chapter topic (the status maps it).
    return chapters.flatMap((c): ReadStep[] => {
      const id = status?.chapterOf[c.nodeId];
      return id ? [{ id, node: c, name: null, open: null, chapterId: c.nodeId, locked: !!c.locked }] : [];
    });
  }
  return chapters.flatMap((c): ReadStep[] =>
    isLeaf(c)
      ? [{ id: c.nodeId, node: c, name: null, open: null, chapterId: c.nodeId, locked: !!c.locked }]
      : leavesOf(c).map((l) => ({ id: l.node.nodeId, node: l.node, name: null, open: c.nodeId, chapterId: c.nodeId, locked: !!l.node.locked })),
  );
}

export interface ReadNav {
  prev: ReadStep | null;
  next: ReadStep | null;
  /** The current one is the last of its chapter (offer "Practice this chapter"). */
  lastOfChapter: boolean;
  current: ReadStep | null;
}

/** Previous / next around [id]; an id not in the list has neither. */
export function readNav(order: readonly ReadStep[], id: string | null): ReadNav {
  const i = id ? order.findIndex((s) => s.id === id) : -1;
  if (i < 0) return { prev: null, next: null, lastOfChapter: false, current: null };
  const current = order[i];
  const next = order[i + 1] ?? null;
  return { prev: order[i - 1] ?? null, next, lastOfChapter: !next || next.chapterId !== current.chapterId, current };
}

/**
 * The subject status with this visit's read marks applied (✓ shows at once,
 * before the status is loaded again). true = read, false = un-marked.
 */
export function withReadMarks(status: SubjectStatus | null, marks: ReadonlyMap<string, boolean>, now = new Date()): SubjectStatus | null {
  if (!status || !marks.size) return status;
  const statuses = { ...status.statuses };
  for (const [id, on] of marks) {
    const { notes: _old, ...rest } = statuses[id] ?? {};
    statuses[id] = on ? { ...rest, notes: { read: true, at: now.toISOString() } } : rest;
  }
  return { ...status, statuses };
}
