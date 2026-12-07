import { LiveNote, parseSse, toStreamEvent } from './notes-stream';

describe('notes stream', () => {
  it('splits SSE text, skips pings and keeps the unfinished tail', () => {
    const { events, rest } = parseSse(': ping\n\nevent: status\ndata: {"stage":"generating"}\n\nevent: block\r\ndata: {"key":');
    expect(events).toEqual([{ event: 'status', data: '{"stage":"generating"}' }]);
    expect(rest).toBe('event: block\ndata: {"key":');
  });

  it('reads typed events and ignores unknown or broken ones', () => {
    expect(toStreamEvent('status', '{"stage":"saving","joined":true}')).toEqual({ type: 'status', stage: 'saving', joined: true });
    expect(toStreamEvent('block', '{"key":"tips","index":1,"item":"x"}')).toEqual({ type: 'block', key: 'tips', index: 1, item: 'x' });
    expect(toStreamEvent('draft', '{"index":0,"item":"no"}')).toBeNull();
    expect(toStreamEvent('partial', '{}')).toBeNull();
    expect(toStreamEvent('block', '{bad')).toBeNull();
  });

  it('builds the note by position, so a replay never duplicates', () => {
    const n = new LiveNote();
    expect(n.isEmpty).toBe(true);
    n.apply({ type: 'block', key: 'overview', index: 0, item: 'O' });
    n.apply({ type: 'block', key: 'tips', index: 1, item: 'b' });
    n.apply({ type: 'block', key: 'tips', index: 0, item: 'a' });
    expect(n.apply({ type: 'block', key: 'tips', index: 0, item: 'a' })).toBe(false);
    n.apply({ type: 'draft', index: 0, item: { heading: 'H' } });
    expect(n.writing).toBe(true);
    expect(n.content()).toEqual({ overview: 'O', tips: ['a', 'b'], explanation: [{ heading: 'H' }] });
    n.apply({ type: 'block', key: 'explanation', index: 0, item: { heading: 'H', body: 'B' } });
    expect(n.writing).toBe(false);
    expect(n.content()['explanation']).toEqual([{ heading: 'H', body: 'B' }]);
    expect(n.apply({ type: 'draft', index: 0, item: { heading: 'late' } })).toBe(false);
    n.apply({ type: 'reset' });
    expect(n.isEmpty).toBe(true);
  });
});
