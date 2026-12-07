import { RevisionChapter, RevisionContentJson, RevisionNode, RevisionSubject } from '../../core/api/revision.models';

/** The items a student revises one by one: a chapter, or its units when it has them. */
export function leavesOf(chapter: RevisionChapter): RevisionNode[] {
  return chapter.units.length ? chapter.units : [chapter];
}

/** Revised / total final-level items of a subject. */
export function subjectProgress(subject: RevisionSubject): { revised: number; total: number } {
  const leaves = subject.chapters.flatMap(leavesOf);
  return { revised: leaves.filter((n) => n.revised).length, total: leaves.length };
}

/** The tree with one item's flags replaced (after a bookmark / revised change). */
export function withFlags(subjects: RevisionSubject[], itemId: string, flags: Partial<Pick<RevisionNode, 'bookmarked' | 'revised' | 'available'>>): RevisionSubject[] {
  const patch = <T extends RevisionNode>(n: T): T => (n.id === itemId ? { ...n, ...flags } : n);
  return subjects.map((s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...patch(c), units: c.units.map(patch) })) }));
}

export type RevisionSection =
  | 'overview' | 'definitions' | 'concepts' | 'formulas' | 'reactions' | 'examples' | 'tables' | 'facts'
  | 'timeline' | 'vocabulary' | 'diagram' | 'tricks' | 'mistakes' | 'confusions' | 'examPoints' | 'lastMinute' | 'quiz';

/** Reading order; the last-minute list and the quiz close the chapter. */
export const SECTION_ORDER: readonly RevisionSection[] = [
  'overview', 'definitions', 'concepts', 'formulas', 'reactions', 'examples', 'tables', 'facts',
  'timeline', 'vocabulary', 'diagram', 'tricks', 'mistakes', 'confusions', 'examPoints', 'lastMinute', 'quiz',
];

/** The sections this copy has, in reading order. */
export function presentRevisionSections(c: RevisionContentJson | null | undefined): RevisionSection[] {
  if (!c) return [];
  return SECTION_ORDER.filter((k) => {
    const v = c[k];
    if (k === 'overview') return typeof v === 'string' && v.trim().length > 0;
    if (k === 'diagram') return !!c.diagram && (c.diagram.parts?.length ?? 0) > 0;
    return Array.isArray(v) && v.length > 0;
  });
}

/** Formulas grouped by their `group` label, keeping the order they were written in. */
export function groupFormulas<T extends { group: string }>(formulas: T[]): { group: string; items: T[] }[] {
  const groups: { group: string; items: T[] }[] = [];
  for (const f of formulas) {
    const g = groups.find((x) => x.group === (f.group || ''));
    if (g) g.items.push(f);
    else groups.push({ group: f.group || '', items: [f] });
  }
  return groups;
}

/** Search needs at least two characters (the API rejects shorter queries). */
export const SEARCH_MIN = 2;
export const canSearch = (q: string): boolean => q.trim().length >= SEARCH_MIN;
