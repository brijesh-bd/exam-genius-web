import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { SubscriptionStatus } from '../../core/api/subscription.models';
import { SubscriptionApi } from '../../core/api/subscription.service';
import { AuthService } from '../../core/auth/auth.service';
import { Load, toLoad } from '../../shared/load';

/** The student's plan, shared by the Plans page and the Profile card (refreshed after a trial). */
@Injectable({ providedIn: 'root' })
export class PlanStore {
  private readonly api = inject(SubscriptionApi);
  readonly state = signal<Load<SubscriptionStatus>>({ status: 'loading' });
  private loaded = false;

  constructor() {
    // Another student signed in (or signed out): forget the previous plan.
    const auth = inject(AuthService);
    let userId: string | null | undefined;
    effect(() => {
      const id = auth.user()?.id ?? null;
      if (userId !== undefined && id !== userId) untracked(() => this.clear());
      userId = id;
    });
  }

  /** Loads once per app run unless `force` (Retry, or reopening the Plans page). */
  load(force = false): void {
    if (this.loaded && !force && this.state().status !== 'error') return;
    this.loaded = true;
    toLoad(this.api.status()).subscribe((s) => {
      // Keep showing the last status while a refresh runs.
      if (s.status === 'loading' && this.state().status === 'ok') return;
      this.state.set(s);
    });
  }

  startTrial(): Observable<SubscriptionStatus> {
    return this.api.startTrial().pipe(tap((s) => this.state.set({ status: 'ok', data: s })));
  }

  private clear(): void {
    this.loaded = false;
    this.state.set({ status: 'loading' });
  }
}
