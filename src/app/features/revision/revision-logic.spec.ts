import { RevisionSubject } from '../../core/api/revision.models';
import { canSearch, groupFormulas, leavesOf, presentRevisionSections, subjectProgress, withFlags } from './revision-logic';

const node = (id: string, revised = false) => ({ id, name: id, available: false, bookmarked: false, revised });
const subject: RevisionSubject = {
  id: 's',
  name: 'S',
  kind: 'general',
  chapters: [
    { ...node('c1', true), units: [] },
    { ...node('c2'), units: [node('u1', true), node('u2')] },
  ],
};

describe('revision tree', () => {
  it('revises units of a split chapter, else the chapter itself', () => {
    expect(leavesOf(subject.chapters[0]).map((n) => n.id)).toEqual(['c1']);
    expect(leavesOf(subject.chapters[1]).map((n) => n.id)).toEqual(['u1', 'u2']);
  });

  it('counts revised final-level items', () => {
    expect(subjectProgress(subject)).toEqual({ revised: 2, total: 3 });
  });

  it('updates one item without touching others', () => {
    const next = withFlags([subject], 'u2', { bookmarked: true });
    expect(next[0].chapters[1].units[1].bookmarked).toBe(true);
    expect(next[0].chapters[1].units[0].bookmarked).toBe(false);
    expect(subject.chapters[1].units[1].bookmarked).toBe(false);
  });
});

describe('revision content', () => {
  it('lists only present sections, in reading order', () => {
    expect(presentRevisionSections({ quiz: [{ question: 'q', options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: '' }], overview: 'o', facts: [], diagram: null }))
      .toEqual(['overview', 'quiz']);
    expect(presentRevisionSections(null)).toEqual([]);
    expect(presentRevisionSections({ overview: '  ', diagram: { title: 'd', parts: [{ label: 'a', description: 'b' }] } })).toEqual(['diagram']);
  });

  it('groups formulas by label in order', () => {
    const g = groupFormulas([{ group: 'A', n: 1 }, { group: 'B', n: 2 }, { group: 'A', n: 3 }, { group: '', n: 4 }]);
    expect(g.map((x) => [x.group, x.items.length])).toEqual([['A', 2], ['B', 1], ['', 1]]);
  });

  it('needs two characters to search', () => {
    expect(canSearch(' a ')).toBe(false);
    expect(canSearch('ab')).toBe(true);
  });
});
