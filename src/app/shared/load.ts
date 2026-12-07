import { Signal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';

/** Loading / success / error state for one request. */
export type Load<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: unknown };

const LOADING = { status: 'loading' } as const;

export function toLoad<T>(source: Observable<T>): Observable<Load<T>> {
  return source.pipe(
    map((data): Load<T> => ({ status: 'ok', data })),
    startWith<Load<T>>(LOADING),
    catchError((error: unknown) => of<Load<T>>({ status: 'error', error })),
  );
}

export interface Loader<T> {
  state: Signal<Load<T>>;
  reload: () => void;
}

/**
 * Runs `fetch` whenever `key` changes (or `reload()` is called) and exposes
 * the state as a signal. Call in an injection context. `key` null = idle (loading).
 */
export function loader<K, T>(key: Signal<K | null>, fetch: (key: K) => Observable<T>): Loader<T> {
  const tick = signal(0);
  const state = toSignal(
    combineLatest([toObservable(key), toObservable(tick)]).pipe(
      switchMap(([k]) => (k === null ? of<Load<T>>(LOADING) : toLoad(fetch(k)))),
    ),
    { initialValue: LOADING as Load<T> },
  );
  return { state, reload: () => tick.update((n) => n + 1) };
}
