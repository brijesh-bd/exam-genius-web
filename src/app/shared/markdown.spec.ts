import { parseMarkdown } from './markdown';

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
