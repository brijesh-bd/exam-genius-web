import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { ADMIN_PERMISSIONS, AdminRole, AdminUser, AuditEntry } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { CatalogService } from '../../core/api/catalog.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { Load, toLoad } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { PERMISSION_KEYS, adminErrorKey, auditActionKey, roleKey } from './admin-logic';

type Pending = { kind: 'role'; role: AdminRole } | { kind: 'status'; suspend: boolean } | null;

/**
 * One user's details. A Super Admin (not on their own account) can change the
 * role (+ Admin permissions) and suspend / reactivate, each after a confirm
 * step. The server enforces every rule; its refusals are shown as sent.
 */
@Component({
  selector: 'app-admin-user-panel',
  imports: [Button, Icon, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-user-panel.html',
  styleUrl: './admin-user-panel.scss',
})
export class AdminUserPanel {
  private readonly api = inject(AdminApi);
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly roleKey = roleKey;
  protected readonly allPerms = ADMIN_PERMISSIONS;

  readonly user = input.required<AdminUser>();
  readonly canEdit = input(false);
  readonly showHistory = input(false);
  readonly changed = output<AdminUser>();

  protected readonly pending = signal<Pending>(null);
  protected readonly perms = signal<ReadonlySet<string>>(new Set());
  protected readonly reason = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);
  protected readonly history = signal<Load<AuditEntry[]> | null>(null);

  private readonly exams = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly examName = computed(() => {
    const id = this.user().targetExamId;
    return id ? (this.exams().flatMap((c) => c.exams).find((e) => e.id === id)?.name ?? id) : '—';
  });

  protected readonly role = computed<AdminRole>(() => this.user().role ?? 'user');
  protected readonly suspended = computed(() => this.user().status === 'suspended');
  protected readonly permsChanged = computed(() => {
    const now = new Set(this.user().permissions ?? []);
    const next = this.perms();
    return now.size !== next.size || [...next].some((p) => !now.has(p));
  });

  constructor() {
    effect(() => {
      this.perms.set(new Set(this.user().permissions ?? []));
    });
    effect(() => {
      if (this.showHistory()) this.loadHistory();
    });
  }

  protected permKey(p: string): I18nKey {
    return PERMISSION_KEYS[p] ?? 'admin.noPermissions';
  }

  protected togglePerm(p: string, on: boolean): void {
    const next = new Set(this.perms());
    if (on) next.add(p);
    else next.delete(p);
    this.perms.set(next);
  }

  protected ask(p: Pending): void {
    this.message.set(null);
    this.reason.set('');
    this.pending.set(p);
  }

  protected confirmText(): string {
    const p = this.pending();
    const name = this.user().name || this.user().mobile || '';
    if (p?.kind === 'role') return this.t('admin.roleConfirm', { name, role: this.t(roleKey(p.role)) });
    if (p?.kind === 'status') return this.t(p.suspend ? 'admin.suspendConfirm' : 'admin.reactivateConfirm', { name });
    return '';
  }

  protected confirm(): void {
    const p = this.pending();
    if (!p || this.busy()) return;
    const id = this.user().id;
    const req =
      p.kind === 'role'
        ? this.api.setRole(id, p.role, p.role === 'admin' ? [...this.perms()] : [])
        : this.api.setStatus(id, p.suspend ? 'suspended' : 'active', this.reason());
    this.run(req);
  }

  /** Saves the permission checkboxes of an Admin (role stays Admin). */
  protected savePerms(): void {
    if (this.busy()) return;
    this.message.set(null);
    this.run(this.api.setRole(this.user().id, 'admin', [...this.perms()]));
  }

  private run(req: ReturnType<AdminApi['setRole']>): void {
    this.busy.set(true);
    req.subscribe({
      next: (u) => {
        this.busy.set(false);
        this.pending.set(null);
        this.message.set({ text: this.t('admin.saved'), ok: true });
        this.changed.emit(u);
        if (this.showHistory()) this.loadHistory();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const key = adminErrorKey(apiErrorCode(e));
        this.message.set({ text: key ? this.t(key) : this.i18n.apiError(e), ok: false });
      },
    });
  }

  protected loadHistory(): void {
    toLoad(this.api.audit(this.user().id)).subscribe((s) => this.history.set(s));
  }

  protected actionText(e: AuditEntry): string {
    const key = auditActionKey(e.action);
    return key ? this.t(key) : (e.action ?? '');
  }

  /** "Student → Admin" for role changes; status values are translated too. */
  protected changeText(e: AuditEntry): string {
    if (!e.from && !e.to) return '';
    const label = (v: string | null | undefined): string => {
      if (!v) return '—';
      if (v === 'active') return this.t('admin.statusActive');
      if (v === 'suspended') return this.t('admin.statusSuspended');
      return this.t(roleKey(v));
    };
    return this.t('admin.change', { from: label(e.from), to: label(e.to) });
  }

  protected dateTime(iso?: string | null): string {
    return iso
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : this.t('admin.never');
  }
}
