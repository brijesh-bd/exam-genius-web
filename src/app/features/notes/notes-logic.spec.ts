import { HttpErrorResponse } from '@angular/common/http';
import { isRetryableError } from '../../core/i18n/language.service';
import { inline, parseMarkdown } from '../../shared/markdown';
import { flashcardsFrom, isConceptId, itemLink, revisionBlocks, legacyFigures, nextTopics, notesLink, pathGroups, presentSections, scopeOf, toFigure } from './notes-logic';

describe('safe markdown', () => {
  it('parses inline bold, italic and code, leaving unclosed markers as text', () => {
    expect(inline('a **b** *c* `d` **e')).toEqual([
      { text: 'a ' }, { text: 'b', b: true }, { text: ' ' }, { text: 'c', i: true }, { text: ' ' }, { text: 'd', code: true }, { text: ' **e' },
    ]);
  });

  it('parses headings, lists, quotes and tables', () => {
    const md = '## Title\n**Sub heading**\ntext line\nmore\n\n- one\n- two\n1. first\n> quote\n| a | b |\n|---|---|\n| 1 | 2 |';
    const b = parseMarkdown(md);
    expect(b.map((x) => x.t)).toEqual(['h', 'h', 'p', 'ul', 'ol', 'quote', 'table']);
    expect(b[0]).toEqual({ t: 'h', level: 2, spans: [{ text: 'Title' }] });
    expect(b[1]).toMatchObject({ t: 'h', level: 4 });
    expect(b[3]).toMatchObject({ items: [[{ text: 'one' }], [{ text: 'two' }]] });
    expect(b[6]).toMatchObject({ t: 'table', headers: [[{ text: 'a' }], [{ text: 'b' }]], rows: [[[{ text: '1' }], [{ text: '2' }]]] });
  });

  it('keeps a bold label line (ending in a colon) as text, and never produces HTML', () => {
    expect(parseMarkdown('**Note:**')[0].t).toBe('p');
    const b = parseMarkdown('<script>alert(1)</script>');
    expect(b).toEqual([{ t: 'p', spans: [{ text: '<script>alert(1)</script>' }] }]);
  });
});

describe('note figures', () => {
  it('turns a chart into a data table', () => {
    const f = toFigure({ kind: 'chart', title: 'Sales', unit: '₹', xAxisLabel: 'Year', categories: ['2020', '2021'], series: [{ name: 'A', data: [1, 2.5] }] });
    expect(f).toEqual({ kind: 'table', title: 'Sales', caption: '', headers: ['Year', 'A (₹)'], rows: [['2020', '1'], ['2021', '2.5']] });
  });

  it('turns a diagram into steps with links, and rejects broken ones', () => {
    const ok = toFigure({ kind: 'flowchart', title: 'Flow', nodes: [{ id: 'a', label: 'Start' }, { id: 'b', label: 'End' }], edges: [{ from: 'a', to: 'b' }] });
    expect(ok).toMatchObject({ kind: 'steps', flow: true, links: [{ from: 'Start', to: 'End', label: '' }] });
    expect(toFigure({ kind: 'diagram', title: 'X', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'zz' }] })).toBeNull();
  });

  it('checks tables, formulas, titles and the schema version', () => {
    expect(toFigure({ kind: 'table', title: 'T', columns: ['a', 'b'], rows: [['1', '2'], { cells: ['3', '4'] }] })).toMatchObject({ rows: [['1', '2'], ['3', '4']] });
    expect(toFigure({ kind: 'table', title: 'T', columns: ['a', 'b'], rows: [['1']] })).toBeNull();
    expect(toFigure({ kind: 'formula', title: 'F', expression: 'a = b', variables: [{ symbol: 'a', meaning: 'x' }, { meaning: 'no symbol' }] }))
      .toMatchObject({ variables: [{ symbol: 'a', meaning: 'x', unit: '' }] });
    expect(toFigure({ kind: 'table', columns: ['a', 'b'], rows: [['1', '2']] })).toBeNull();
    expect(toFigure({ v: 99, kind: 'formula', title: 'F', expression: 'x' })).toBeNull();
  });

  it('collects older top-level figures', () => {
    const f = legacyFigures({ charts: [{ title: 'C', labels: ['a', 'b'], values: [1, 2] }], flowcharts: [{ title: 'F', steps: ['x', 'y'] }] });
    expect(f.map((x) => x.kind)).toEqual(['steps', 'table']);
  });
});

describe('note sections and links', () => {
  it('lists only the sections a note has, in reading order', () => {
    expect(presentSections({ overview: 'o', tips: ['t'], explanation: [{ body: 'b' }], nextTopics: ['n'] })).toEqual(['overview', 'explanation', 'tips', 'more']);
    expect(presentSections({})).toEqual([]);
  });

  it('reads next topics as strings or objects', () => {
    expect(nextTopics({ nextTopics: ['A', { id: 'x', name: 'B' }, { name: '' }, ' '] })).toEqual([{ id: null, name: 'A' }, { id: 'x', name: 'B' }]);
  });

  it('builds topic and concept-node links', () => {
    expect(isConceptId('rm.ratio.1')).toBe(true);
    expect(isConceptId('quant.number_system')).toBe(false);
    expect(isConceptId('ssc-cgl-ratio')).toBe(false);
    expect(notesLink('e', 'ph.a', scopeOf('ph.a', 's'))).toEqual({ commands: ['/notes', 'e', 'ph.a'], queryParams: { scope: 'node', subject: 's' } });
    expect(notesLink('e', 't1', scopeOf('t1', 's'))).toEqual({ commands: ['/notes', 'e', 't1'], queryParams: { subject: 's' } });
  });
});

describe('retryable errors', () => {
  const http = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

  it('lets temporary AI and network failures be retried, but not plan limits', () => {
    expect(isRetryableError(http(503, { code: 'AI_OVERLOADED', retryable: true }))).toBe(true);
    expect(isRetryableError(http(0, null))).toBe(true);
    expect(isRetryableError(http(500, { error: 'x' }))).toBe(true);
    expect(isRetryableError(new Error('x'))).toBe(true);
    expect(isRetryableError(http(503, { code: 'REVISION_BUSY' }))).toBe(true);
    expect(isRetryableError(http(429, { code: 'NOTES_HOURLY' }))).toBe(false);
    expect(isRetryableError(http(502, { code: 'AI_DECLINED', retryable: false }))).toBe(false);
  });
});

describe('learning path', () => {
  const it0 = (id: string, topicId: string, unitName: string | null, latestNoteId: string | null = null) =>
    ({ id, topicId, topicName: topicId.toUpperCase(), unitName, latestNoteId });

  it('groups consecutive units of one topic under a header', () => {
    const g = pathGroups([it0('a', 'a', null), it0('b1', 'b', 'x'), it0('b2', 'b', 'y'), it0('c', 'c', null), it0('d', 'd', null)]);
    expect(g.map((x) => [x.topic, x.items.map((i) => i.id)])).toEqual([[null, ['a']], ['B', ['b1', 'b2']], [null, ['c']], [null, ['d']]]);
  });

  it('opens the latest note, else the topic notes page', () => {
    expect(itemLink('e', 's', it0('quant.ns', 'quant.ns', null, 'n1')).commands).toEqual(['/notes/view', 'n1']);
    expect(itemLink('e', 's', it0('quant.ns', 'quant.ns', null))).toEqual({ commands: ['/notes', 'e', 'quant.ns'], queryParams: { subject: 's' } });
  });
});

describe('note revision tools', () => {
  it('builds flashcards from concepts and formulas', () => {
    expect(flashcardsFrom({
      concepts: [{ term: 'GDP', definition: 'Value of output' }, { term: 'x' }],
      formulas: [{ name: 'SI', expression: 'SI = PRT/100', meaning: 'Simple interest' }, { expression: 'a=b', meaning: 'M' }, { name: 'no back' }],
    })).toEqual([
      { front: 'GDP', back: 'Value of output' },
      { front: 'SI', back: 'SI = PRT/100\n\nSimple interest' },
      { front: 'M', back: 'a=b' },
    ]);
    expect(flashcardsFrom(null)).toEqual([]);
  });

  it('lists revision blocks the note has', () => {
    expect(revisionBlocks({ mistakes: ['m'], keyPoints: [' '], tips: [], quickRevision: ['q'] })).toEqual(['quickRevision', 'mistakes']);
  });
});

describe('topic summary', () => {
  it('keeps only lists with content, as lines', async () => {
    const { summaryBlocks } = await import('./topic-summary');
    const b = summaryBlocks({ keyConcepts: [' '], definitions: [{ term: 'A', definition: 'B' }, { term: 'x' }], formulas: [{ expression: 'a=b' }, { name: 'N', expression: 'c=d' }] });
    expect(b.map((x) => [x.title, x.items])).toEqual([['notes.sumDefinitions', ['A: B']], ['notes.sumFormulas', ['a=b', 'N: c=d']]]);
  });
});
