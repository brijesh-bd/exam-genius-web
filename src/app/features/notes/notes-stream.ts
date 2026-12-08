import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { NoteContentJson, StudyNote } from '../../core/api/notes.models';

/** State of one part of the notes while they are written. */
export type NotePartState = 'waiting' | 'writing' | 'retrying' | 'done';

/** Events of POST /notes/generate/stream (protocol 2), as the Flutter app reads them. */
export type NotesStreamEvent =
  | { type: 'status'; stage: 'checking' | 'generating' | 'saving'; joined: boolean }
  | { type: 'block'; key: string; index: number; item: unknown }
  | { type: 'draft'; index: number; item: Record<string, unknown> }
  | { type: 'reset' }
  /** Parallel parts (concept, facts, tricks, examples): state of each. */
  | { type: 'progress'; parts: Record<string, NotePartState>; done: number; total: number }
  | { type: 'done'; note: StudyNote; source: string }
  | { type: 'error'; data: Record<string, unknown> };

/**
 * Splits Server-Sent Events text into `{event, data}` pairs. Returns the
 * unfinished tail to prepend to the next chunk. Comments (`: ping`) are skipped.
 */
export function parseSse(text: string): { events: { event: string; data: string }[]; rest: string } {
  const normal = text.replace(/\r\n?/g, '\n');
  const parts = normal.split('\n\n');
  const rest = parts.pop() ?? '';
  const events: { event: string; data: string }[] = [];
  for (const part of parts) {
    let event = 'message';
    const data: string[] = [];
    for (const line of part.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      const at = line.indexOf(':');
      const field = at < 0 ? line : line.slice(0, at);
      const value = at < 0 ? '' : line.slice(at + 1).replace(/^ /, '');
      if (field === 'event') event = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length) events.push({ event, data: data.join('\n') });
  }
  return { events, rest };
}

/** One SSE message → a typed event (null for unknown events or bad JSON). */
export function toStreamEvent(event: string, data: string): NotesStreamEvent | null {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(data) as Record<string, unknown>;
  } catch {
    return null;
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  switch (event) {
    case 'status': {
      const stage = d['stage'] === 'generating' || d['stage'] === 'saving' ? d['stage'] : 'checking';
      return { type: 'status', stage, joined: d['joined'] === true };
    }
    case 'block':
      return { type: 'block', key: typeof d['key'] === 'string' ? d['key'] : '', index: num(d['index']), item: d['item'] };
    case 'draft':
      return d['item'] && typeof d['item'] === 'object'
        ? { type: 'draft', index: num(d['index']), item: d['item'] as Record<string, unknown> }
        : null;
    case 'reset':
      return { type: 'reset' };
    case 'progress': {
      const raw = d['parts'] && typeof d['parts'] === 'object' ? (d['parts'] as Record<string, unknown>) : {};
      const parts: Record<string, NotePartState> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (v === 'waiting' || v === 'writing' || v === 'retrying' || v === 'done') parts[k] = v;
      }
      return { type: 'progress', parts, done: num(d['done']), total: num(d['total']) };
    }
    case 'done':
      return d['note'] ? { type: 'done', note: d['note'] as StudyNote, source: typeof d['source'] === 'string' ? d['source'] : 'ai' } : null;
    case 'error':
      return { type: 'error', data: d };
    default:
      return null;
  }
}

/**
 * Builds the note being written from blocks, stored BY POSITION: a replay
 * after reconnecting (the server resends every block) never duplicates
 * anything. The section being written (draft) shows after the finished ones.
 */
export class LiveNote {
  private overview = '';
  private readonly lists = new Map<string, unknown[]>();
  private draft: { index: number; item: Record<string, unknown> } | null = null;

  /** Applies one event; true when the visible note changed. */
  apply(e: NotesStreamEvent): boolean {
    switch (e.type) {
      case 'block': {
        if (e.key === 'overview') {
          if (typeof e.item !== 'string' || e.item === this.overview) return false;
          this.overview = e.item;
          return true;
        }
        if (!e.key) return false;
        const list = this.lists.get(e.key) ?? [];
        this.lists.set(e.key, list);
        while (list.length <= e.index) list.push(undefined);
        const same = list[e.index] !== undefined && JSON.stringify(list[e.index]) === JSON.stringify(e.item);
        list[e.index] = e.item;
        if (e.key === 'explanation' && this.draft?.index === e.index) this.draft = null;
        return !same;
      }
      case 'draft': {
        const done = this.lists.get('explanation') ?? [];
        if (e.index < done.length && done[e.index] !== undefined) return false;
        this.draft = { index: e.index, item: e.item };
        return true;
      }
      case 'reset':
        this.overview = '';
        this.lists.clear();
        this.draft = null;
        return true;
      default:
        return false;
    }
  }

  get isEmpty(): boolean {
    return !this.overview && [...this.lists.values()].every((l) => l.every((x) => x === undefined)) && !this.draft;
  }

  /** True while a section is being written. */
  get writing(): boolean {
    return this.draft !== null;
  }

  /** The note so far, in the same shape as a saved note's content. */
  content(): NoteContentJson {
    const json: Record<string, unknown> = { overview: this.overview };
    for (const [key, list] of this.lists) json[key] = list.filter((x) => x !== undefined);
    if (this.draft) json['explanation'] = [...((json['explanation'] as unknown[]) ?? []), this.draft.item];
    return json as NoteContentJson;
  }
}

/**
 * POSTs to an SSE endpoint with fetch (HttpClient cannot stream a POST body)
 * and emits typed events; aborts the request on unsubscribe. A failed
 * response or an `error` event becomes an HttpErrorResponse, so the usual
 * error text and retry rules apply. A stream that ends without `done` is a
 * lost connection (status 0).
 */
export function streamNotes(url: string, token: string | null, body: unknown): Observable<NotesStreamEvent> {
  return new Observable<NotesStreamEvent>((sub) => {
    const ctrl = new AbortController();
    const fail = (status: number, error: unknown) => sub.error(new HttpErrorResponse({ status, error, url }));
    (async () => {
      let res: Response;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify(body),
          signal: ctrl.signal,
        });
      } catch {
        if (!ctrl.signal.aborted) fail(0, null);
        return;
      }
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => null);
        fail(res.status, err);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { events, rest } = parseSse(buffer);
          buffer = rest;
          for (const m of events) {
            const e = toStreamEvent(m.event, m.data);
            if (!e) continue;
            if (e.type === 'error') {
              fail(502, e.data);
              return;
            }
            sub.next(e);
            if (e.type === 'done') {
              sub.complete();
              return;
            }
          }
        }
      } catch {
        if (ctrl.signal.aborted) return;
      }
      if (!ctrl.signal.aborted) fail(0, null);
    })();
    return () => ctrl.abort();
  });
}
