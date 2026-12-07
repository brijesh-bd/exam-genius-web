import { SyllabusNode } from '../core/api/api.models';

export interface Leaf {
  node: SyllabusNode;
  /** Ancestors between the chapter and the leaf (e.g. topic › subtopic). */
  trail: SyllabusNode[];
}

/** Chapters that can be shown (retired ones are hidden). */
export function visibleChapters(nodes: readonly SyllabusNode[]): SyllabusNode[] {
  return nodes.filter((n) => !n.retired);
}

const kids = (n: SyllabusNode) => (n.children ?? []).filter((c) => !c.retired);

/** Final-level nodes under a chapter — the only nodes the backend accepts for practice. */
export function leavesOf(chapter: SyllabusNode): Leaf[] {
  const out: Leaf[] = [];
  const walk = (n: SyllabusNode, trail: SyllabusNode[]) => {
    const c = kids(n);
    if (!c.length) out.push({ node: n, trail });
    else c.forEach((child) => walk(child, n === chapter ? trail : [...trail, n]));
  };
  kids(chapter).forEach((child) => walk(child, []));
  return out;
}

export const isLeaf = (n: SyllabusNode): boolean => kids(n).length === 0;

/** Path from a chapter down to the node with this id, or null. */
export function findPath(nodes: readonly SyllabusNode[], nodeId: string): SyllabusNode[] | null {
  for (const n of nodes) {
    if (n.nodeId === nodeId) return [n];
    const sub = findPath(n.children ?? [], nodeId);
    if (sub) return [n, ...sub];
  }
  return null;
}
