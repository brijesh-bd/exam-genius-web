import { Injectable } from '@angular/core';

export const TOKEN_KEY = 'eg.auth.token';

/**
 * "Remember me" keeps the token in localStorage (survives browser restarts);
 * otherwise it lives in sessionStorage and ends with the tab. Only one copy
 * ever exists: writing one store always clears the other.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  get(): string | null {
    return read(sessionStorage) ?? read(localStorage);
  }

  set(token: string, remember: boolean): void {
    this.clear();
    try {
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    } catch {
      // Storage blocked (private mode / quota): the session stays in memory only.
    }
  }

  clear(): void {
    for (const s of [localStorage, sessionStorage]) {
      try {
        s.removeItem(TOKEN_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }
}

function read(s: Storage): string | null {
  try {
    const v = s.getItem(TOKEN_KEY);
    return v && v.trim() ? v : null;
  } catch {
    return null;
  }
}
