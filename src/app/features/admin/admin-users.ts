import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AdminRole, AdminStatus, AdminUser, AdminUserQuery } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey, isSuper, roleKey } from './admin-logic';
import { accessOf } from './admin-guard';
import { AdminUserPanel } from './admin-user-panel';

/**
 * /admin/users[?q=…&role=…&status=…] — search accounts; a Super Admin can
 * change roles / permissions and suspend or reactivate. Filters live in the URL.
 */
@Component({
  selector: 'app-admin-users',
  imports: [Button, Icon, Skeleton, StateMessage, AdminUserPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsersPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly roleKey = roleKey;

  // Query params.
  readonly q = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();

  protected readonly roles: AdminRole[] = ['user', 'admin', 'super_admin'];
  protected readonly superAdmin = computed(() => isSuper(accessOf(this.auth)));
  protected readonly myId = computed(() => this.auth.user()?.id ?? null);

  private readonly query = computed<AdminUserQuery>(() => ({
    q: this.q() || undefined,
    role: this.roles.includes(this.role() as AdminRole) ? (this.role() as AdminRole) : undefined,
    status: this.status() === 'active' || this.status() === 'suspended' ? (this.status() as AdminStatus) : undefined,
    page: 1,
  }));
  protected readonly first = loader(this.query, (q) => this.api.users(q));

  protected readonly items = signal<AdminUser[]>([]);
  protected readonly total = signal(0);
  private page = 1;
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal<string | null>(null);
  protected readonly hasMore = computed(() => this.items().length < this.total());
  protected readonly openId = signal<string | null>(null);
  protected readonly searchText = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const s = this.first.state();
      if (s.status !== 'ok') return;
      this.items.set(s.data.items);
      this.total.set(s.data.total);
      this.page = s.data.page || 1;
      this.moreError.set(null);
    });
    effect(() => this.searchText.set(this.q() ?? ''));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected setParam(name: 'q' | 'role' | 'status', value: string): void {
    void this.router.navigate([], { queryParams: { [name]: value || null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected onSearch(text: string): void {
    this.searchText.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setParam('q', text.trim()), 350);
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.moreError.set(null);
    this.api.users({ ...this.query(), page: this.page + 1 }).subscribe({
      next: (p) => {
        this.loadingMore.set(false);
        const seen = new Set(this.items().map((u) => u.id));
        this.items.update((cur) => [...cur, ...p.items.filter((u) => !seen.has(u.id))]);
        this.total.set(p.total);
        this.page = p.page;
      },
      error: (e: unknown) => {
        this.loadingMore.set(false);
        this.moreError.set(this.i18n.apiError(e));
      },
    });
  }

  protected toggle(id: string): void {
    this.openId.update((cur) => (cur === id ? null : id));
  }

  /** A changed user from the panel replaces the row. */
  protected updated(u: AdminUser): void {
    this.items.update((cur) => cur.map((x) => (x.id === u.id ? { ...x, ...u } : x)));
  }

  protected date(iso?: string | null): string {
    return iso ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso)) : '';
  }
}
