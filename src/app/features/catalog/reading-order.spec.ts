import { describe, expect, it } from 'vitest';
import { SubjectStatus } from '../../core/api/activity.service';
import { SyllabusNode } from '../../core/api/api.models';
import { readingOrder, readNav, withReadMarks } from './reading-order';

const node = (nodeId: string, children: SyllabusNode[] = [], extra: Partial<SyllabusNode> = {}): SyllabusNode => ({
  nodeId,
  parentId: null,
  nodeType: 'chapter',
  titleEn: nodeId,
  titleHi: nodeId,
  hasChildren: children.length > 0,
  children,
  ...extra,
});

const tree = [
  node('c1', [node('c1.a'), node('c1.b')]),
  node('c2', [node('c2.a', [], { locked: true })]),
  node('c3'),
  node('old', [node('old.a')], { retired: true }),
];

describe('readingOrder / readNav', () => {
  const order = readingOrder('notes', tree, [], null);

  it('lists sub-topics chapter by chapter, skipping retired chapters', () => {
    expect(order.map((s) => s.id)).toEqual(['c1.a', 'c1.b', 'c2.a', 'c3']);
    expect(order.map((s) => s.open)).toEqual(['c1', 'c1', 'c2', null]);
    expect(order[2].locked).toBe(true);
  });

  it('first topic has no previous; last has no next', () => {
    expect(readNav(order, 'c1.a').prev).toBeNull();
    expect(readNav(order, 'c1.a').next?.id).toBe('c1.b');
    const last = readNav(order, 'c3');
    expect(last.next).toBeNull();
    expect(last.prev?.id).toBe('c2.a');
    expect(last.lastOfChapter).toBe(true);
  });

  it('next crosses into the next chapter and marks the chapter end', () => {
    const n = readNav(order, 'c1.b');
    expect(n.next?.id).toBe('c2.a');
    expect(n.next?.open).toBe('c2');
    expect(n.lastOfChapter).toBe(true);
    expect(readNav(order, 'c1.a').lastOfChapter).toBe(false);
  });

  it('unknown id has neither', () => {
    expect(readNav(order, 'nope')).toEqual({ prev: null, next: null, lastOfChapter: false, current: null });
  });

  it('revision goes chapter to chapter via chapterOf', () => {
    const status: SubjectStatus = { examId: 'e', subjectId: 's', chapterOf: { c1: 't1', c3: 't3' }, statuses: {} };
    expect(readingOrder('revision', tree, [], status).map((s) => s.id)).toEqual(['t1', 't3']);
  });

  it('flat subjects use the topic list', () => {
    const steps = readingOrder('notes', null, [{ id: 'x', name: 'X' } as never, { id: 'y', name: 'Y', locked: true } as never], null);
    expect(steps.map((s) => [s.id, s.locked])).toEqual([['x', false], ['y', true]]);
  });
});

describe('withReadMarks', () => {
  const status: SubjectStatus = { examId: 'e', subjectId: 's', chapterOf: {}, statuses: { a: { notes: { read: true, at: 'x' } } as never } };

  it('adds and removes read marks at once', () => {
    const out = withReadMarks(status, new Map([['b', true], ['a', false]]), new Date('2026-01-01'))!;
    expect(out.statuses['b'].notes).toEqual({ read: true, at: '2026-01-01T00:00:00.000Z' });
    expect(out.statuses['a'].notes).toBeUndefined();
    expect(status.statuses['a'].notes).toBeDefined();
  });

  it('returns the same status with no marks', () => {
    expect(withReadMarks(status, new Map())).toBe(status);
  });
});
