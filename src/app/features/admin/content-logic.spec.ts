import { ContentNode } from '../../core/api/content.models';
import { bestStatus, checkState, formatEta, formatUsd, jobActive, jobPaused, jobPercent, leafIds, toggleNode } from './content-logic';

const chapter: ContentNode = {
  id: 'quant.mensuration',
  name: 'Mensuration',
  leaf: false,
  children: [
    { id: 'quant.mensuration.circles', name: 'Circles', leaf: true },
    {
      id: 'quant.mensuration.solids',
      name: 'Solids',
      leaf: false,
      children: [{ id: 'quant.mensuration.solids.cube', name: 'Cube', leaf: true }],
    },
  ],
};

describe('content tree selection', () => {
  it('lists leaves of a node', () => {
    expect(leafIds(chapter)).toEqual(['quant.mensuration.circles', 'quant.mensuration.solids.cube']);
    expect(leafIds({ id: 'x', leaf: true })).toEqual(['x']);
  });

  it('reports all / some / none', () => {
    expect(checkState(chapter, new Set())).toBe('none');
    expect(checkState(chapter, new Set(['quant.mensuration.circles']))).toBe('some');
    expect(checkState(chapter, new Set(leafIds(chapter)))).toBe('all');
  });

  it('selects a whole chapter, and clears it when already full', () => {
    const one = new Set(['quant.mensuration.circles', 'other']);
    const all = toggleNode(chapter, one);
    expect([...all].sort()).toEqual(['other', 'quant.mensuration.circles', 'quant.mensuration.solids.cube']);
    expect([...toggleNode(chapter, all)]).toEqual(['other']);
  });

  it('toggles a single leaf', () => {
    const leaf = chapter.children![0];
    expect([...toggleNode(leaf, new Set())]).toEqual([leaf.id]);
    expect([...toggleNode(leaf, new Set([leaf.id]))]).toEqual([]);
  });

  it('picks the best language status', () => {
    expect(bestStatus(undefined)).toBe('none');
    expect(bestStatus({ en: 'draft', hi: 'none' })).toBe('draft');
    expect(bestStatus({ en: 'draft', hi: 'published' })).toBe('published');
  });
});

describe('estimate formatting', () => {
  it('formats time', () => {
    expect(formatEta(42)).toBe('42s');
    expect(formatEta(600)).toBe('10 min');
    expect(formatEta(3600)).toBe('1 h');
    expect(formatEta(7500)).toBe('2 h 5 min');
    expect(formatEta(-5)).toBe('0s');
  });

  it('formats cost', () => {
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(0.004)).toBe('<$0.01');
    expect(formatUsd(0.4235)).toBe('$0.42');
    expect(formatUsd(12.34)).toBe('$12.3');
  });
});

describe('jobs', () => {
  it('knows active and paused states', () => {
    expect(jobActive('running')).toBe(true);
    expect(jobActive('paused_quota')).toBe(false);
    expect(jobPaused('paused_quota')).toBe(true);
    expect(jobPaused('done')).toBe(false);
  });

  it('computes progress', () => {
    expect(jobPercent({ total: 0, done: 0, failed: 0, skipped: 0 })).toBe(0);
    expect(jobPercent({ total: 8, done: 4, failed: 1, skipped: 1 })).toBe(75);
  });
});
