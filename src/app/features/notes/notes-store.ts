import { Injectable, Signal, WritableSignal, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { PracticeLanguage } from '../../core/api/api.models';
import { NotesApi } from '../../core/api/notes.service';
import { apiErrorCode } from '../../core/i18n/language.service';
import { NotesTarget, notesTargetKey } from './notes-logic';

export type NotesPhase = 'idle' | 'generating' | 'error' | 'done';

export interface NotesGenState {
  phase: NotesPhase;
  /** Same key on every retry / reload: the server returns the note it already wrote. */
  requestKey: string | null;
  startedAt: number | null;
  noteId: string | null;
  error: unknown;
}

const STORAGE_PREFIX = 'eg.notesGen.';
const IDLE: NotesGenState = { phase: 'idle', requestKey: null, startedAt: null, noteId: null, error: null };

function newKey(): string {
  return `n-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

/**
 * Note generation per target and language, in a root service so writing
 * continues when the user leaves the page. Saved in sessionStorage: after a
 * reload an unfinished request is sent again with the SAME key (no second note).
 */
@Injectable({ providedIn: 'root' })
export class NotesStore {
  private readonly api = inject(NotesApi);
  private readonly states = new Map<string, WritableSignal<NotesGenState>>();
  private readonly subs = new Map<string, Subscription>();

  state(target: NotesTarget, lang: PracticeLanguage): Signal<NotesGenState> {
    return this.entry(target, lang).asReadonly();
  }

  generate(target: NotesTarget, lang: PracticeLanguage): void {
    const st = this.entry(target, lang);
    if (st().phase === 'generating') return;
    // A failed request keeps its key (the server may still have saved the note),
    // unless the server refused it (limit / rule): then nothing was made.
    const s = st();
    const keep = s.phase === 'error' && s.requestKey && apiErrorCode(s.error) === null;
    this.set(target, lang, { ...IDLE, phase: 'generating', requestKey: keep ? s.requestKey : newKey(), startedAt: Date.now() });
    this.run(target, lang);
  }

  /** Forget a finished/failed generation (e.g. after the note was opened or deleted). */
  reset(target: NotesTarget, lang: PracticeLanguage): void {
    const key = notesTargetKey(target, lang);
    this.subs.get(key)?.unsubscribe();
    this.set(target, lang, IDLE);
  }

  private run(target: NotesTarget, lang: PracticeLanguage): void {
    const key = notesTargetKey(target, lang);
    const st = this.entry(target, lang);
    this.subs.get(key)?.unsubscribe();
    this.subs.set(
      key,
      this.api
        .generate({
          examId: target.examId,
          ...(target.scope === 'node' ? { nodeId: target.id } : { topicId: target.id }),
          language: lang,
          coverage: 'complete',
          requestKey: st().requestKey ?? newKey(),
        })
        .subscribe({
          next: (note) => this.set(target, lang, { ...st(), phase: 'done', noteId: note.id, error: null }),
          error: (error: unknown) => this.set(target, lang, { ...st(), phase: 'error', error }),
        }),
    );
  }

  private set(target: NotesTarget, lang: PracticeLanguage, next: NotesGenState): void {
    const key = notesTargetKey(target, lang);
    this.entry(target, lang).set(next);
    try {
      if (next.phase === 'generating' || next.phase === 'done') {
        const { error: _e, ...rest } = next;
        sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(rest));
      } else {
        sessionStorage.removeItem(STORAGE_PREFIX + key);
      }
    } catch {
      /* storage blocked: memory only */
    }
  }

  private entry(target: NotesTarget, lang: PracticeLanguage): WritableSignal<NotesGenState> {
    const key = notesTargetKey(target, lang);
    let st = this.states.get(key);
    if (!st) {
      st = signal<NotesGenState>(load(key) ?? IDLE);
      this.states.set(key, st);
      // Reloaded while writing: ask again with the same key. Deferred, because
      // this can be reached while a template reads the state.
      if (st().phase === 'generating') queueMicrotask(() => this.run(target, lang));
    }
    return st;
  }
}

function load(key: string): NotesGenState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    return raw ? ({ ...IDLE, ...JSON.parse(raw), error: null } as NotesGenState) : null;
  } catch {
    return null;
  }
}
