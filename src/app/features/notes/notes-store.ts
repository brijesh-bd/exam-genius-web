import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, WritableSignal, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { PracticeLanguage } from '../../core/api/api.models';
import { apiUrl } from '../../core/api/api-url';
import { NoteContentJson } from '../../core/api/notes.models';
import { AuthService } from '../../core/auth/auth.service';
import { isRetryableError } from '../../core/i18n/language.service';
import { NotesTarget, notesTargetKey } from './notes-logic';
import { LiveNote, NotePartState, streamNotes } from './notes-stream';

export type NotesPhase = 'idle' | 'generating' | 'error' | 'done';

export interface NotesGenState {
  phase: NotesPhase;
  /** Same key on every retry / reload: the server returns the note it already wrote. */
  requestKey: string | null;
  startedAt: number | null;
  noteId: string | null;
  error: unknown;
  /** Server stage while writing; the note so far (kept in memory only). */
  stage: 'checking' | 'generating' | 'saving' | null;
  live: NoteContentJson | null;
  /** A section is being written right now. */
  writing: boolean;
  /** Parallel parts of the notes and their state (null until the server reports them). */
  parts: Record<string, NotePartState> | null;
  /** The automatic retry after a temporary failure was already used. */
  retried: boolean;
}

const STORAGE_PREFIX = 'eg.notesGen.';
const IDLE: NotesGenState = { phase: 'idle', requestKey: null, startedAt: null, noteId: null, error: null, stage: null, live: null, writing: false, parts: null, retried: false };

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
  private readonly auth = inject(AuthService);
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
    const keep = s.phase === 'error' && s.requestKey && isRetryableError(s.error);
    this.set(target, lang, { ...IDLE, phase: 'generating', requestKey: keep ? s.requestKey : newKey(), startedAt: Date.now() });
    this.run(target, lang);
  }

  /** Forget a finished/failed generation (e.g. after the note was opened or deleted). */
  reset(target: NotesTarget, lang: PracticeLanguage): void {
    const key = notesTargetKey(target, lang);
    this.subs.get(key)?.unsubscribe();
    this.set(target, lang, IDLE);
  }

  /**
   * Streams the note (POST /notes/generate/stream, protocol 2): finished
   * pieces appear as they are written. Same requestKey on retry / reload →
   * the server returns the saved note or rejoins the running generation.
   */
  private run(target: NotesTarget, lang: PracticeLanguage): void {
    const key = notesTargetKey(target, lang);
    const st = this.entry(target, lang);
    this.subs.get(key)?.unsubscribe();
    const live = new LiveNote();
    const body = {
      examId: target.examId,
      ...(target.scope === 'node' ? { nodeId: target.id } : { topicId: target.id }),
      language: lang,
      ...(target.variant && target.variant !== 'standard' ? { variant: target.variant } : {}),
      coverage: 'complete',
      requestKey: st().requestKey ?? newKey(),
      protocol: 2,
    };
    this.subs.set(
      key,
      streamNotes(apiUrl('/notes/generate/stream'), this.auth.getToken(), body).subscribe({
        next: (e) => {
          if (e.type === 'done') {
            this.set(target, lang, { ...st(), phase: 'done', noteId: e.note.id, error: null, live: null, writing: false });
          } else if (e.type === 'status') {
            st.set({ ...st(), stage: e.stage });
          } else if (e.type === 'progress') {
            st.set({ ...st(), parts: e.parts });
          } else if (live.apply(e)) {
            st.set({ ...st(), live: live.isEmpty ? null : live.content(), writing: live.writing });
          }
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) this.auth.handleUnauthorized();
          // A temporary failure (network, busy AI): try ONCE more by itself, with
          // the same requestKey (the server returns or rejoins, never a second note).
          if (!st().retried && isRetryableError(error)) {
            st.set({ ...st(), retried: true, writing: false });
            setTimeout(() => this.run(target, lang), 1500);
            return;
          }
          this.set(target, lang, { ...st(), phase: 'error', error, writing: false });
        },
      }),
    );
  }

  private set(target: NotesTarget, lang: PracticeLanguage, next: NotesGenState): void {
    const key = notesTargetKey(target, lang);
    this.entry(target, lang).set(next);
    try {
      if (next.phase === 'generating' || next.phase === 'done') {
        const { phase, requestKey, startedAt, noteId } = next;
        sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify({ phase, requestKey, startedAt, noteId }));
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
    return raw ? ({ ...IDLE, ...JSON.parse(raw), error: null, live: null, stage: null, writing: false, parts: null, retried: false } as NotesGenState) : null;
  } catch {
    return null;
  }
}
