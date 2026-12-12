import { parseMarkdown } from './markdown';
import { diagramLabels } from './ui/mermaid-diagram';

describe('markdown fenced code', () => {
  it('parses a mermaid block with its language and raw lines', () => {
    const md = 'Intro\n\n```mermaid\nflowchart TD\n  A --> B\n```\nAfter';
    expect(parseMarkdown(md)).toEqual([
      { t: 'p', spans: [{ text: 'Intro' }] },
      { t: 'code', lang: 'mermaid', text: 'flowchart TD\n  A --> B' },
      { t: 'p', spans: [{ text: 'After' }] },
    ]);
  });

  it('keeps markdown markers inside code as text', () => {
    const b = parseMarkdown('```\n# not a heading\n- not a bullet\n```');
    expect(b).toEqual([{ t: 'code', lang: '', text: '# not a heading\n- not a bullet' }]);
  });

  it('recognises diagrams written without a proper mermaid fence', () => {
    const want = { t: 'code', lang: 'mermaid', text: 'flowchart TD\nA-->B' };
    expect(parseMarkdown('```mermaid flowchart TD\nA-->B\n```\nAfter')[0]).toEqual(want);
    expect(parseMarkdown('```flowchart TD\nA-->B\n```')).toEqual([want]);
    expect(parseMarkdown('```\nflowchart TD\nA-->B\n```')).toEqual([want]);
    const bare = parseMarkdown('Intro\n\nmermaid\nflowchart TD\nA-->B\n\nAfter');
    expect(bare[1]).toEqual(want);
    expect(bare[2]).toMatchObject({ t: 'p' });
    expect(parseMarkdown('Flowchart of steps\ngraph theory is useful').map((b) => b.t)).toEqual(['p']);
    expect(parseMarkdown('```sql\nSELECT 1\n```')).toEqual([{ t: 'code', lang: 'sql', text: 'SELECT 1' }]);
  });

  it('lists the box texts of a diagram for screen readers', () => {
    expect(diagramLabels('flowchart TD\nA["कंप्यूटर (Types)"] -->|"yes"| B((Hub))\nB --> C{5th Gen: AI & ULSI}\nA --> B')).toEqual([
      'कंप्यूटर (Types)', 'Hub', '5th Gen: AI & ULSI',
    ]);
  });

  it('removes common indentation and accepts ~~~ fences', () => {
    expect(parseMarkdown('  ~~~js\n    a\n      b\n  ~~~')).toEqual([{ t: 'code', lang: 'js', text: 'a\n  b' }]);
  });

  it('runs an unclosed fence to the end', () => {
    expect(parseMarkdown('```mermaid\ngraph LR\nA-->B')).toEqual([{ t: 'code', lang: 'mermaid', text: 'graph LR\nA-->B' }]);
  });

  it('flushes a paragraph before the fence', () => {
    const b = parseMarkdown('line one\n```\ncode\n```');
    expect(b[0]).toEqual({ t: 'p', spans: [{ text: 'line one' }] });
    expect(b[1]).toEqual({ t: 'code', lang: '', text: 'code' });
  });
});
