import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap } from 'rxjs';
import { apiUrl } from './api-url';
import { SubscriptionStatus } from './subscription.models';

/** Plan status (Free / Pro). */
@Injectable({ providedIn: 'root' })
export class SubscriptionApi {
  private readonly http = inject(HttpClient);
  /** The browser's UTC offset is sent once per app run, so daily limits reset at local midnight. */
  private tzSent = false;

  status(): Observable<SubscriptionStatus> {
    const get = this.http.get<SubscriptionStatus>(apiUrl('/subscription'));
    if (this.tzSent) return get;
    // getTimezoneOffset is minutes BEHIND UTC (India = -330); the server wants minutes ahead.
    const tzOffsetMinutes = -new Date().getTimezoneOffset();
    return this.http.patch(apiUrl('/auth/me'), { tzOffsetMinutes }).pipe(
      map(() => true),
      // Not critical: the server keeps the previous (or India) timezone.
      catchError(() => of(false)),
      switchMap((ok) => {
        if (ok) this.tzSent = true;
        return get;
      }),
    );
  }
}
