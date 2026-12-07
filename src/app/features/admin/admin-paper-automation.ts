import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PaperApi } from '../../core/api/paper.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { accessOf } from './admin-guard';
import { adminErrorKey, isSuper } from './admin-logic';
import { PaperBudget } from './paper-budget';
import { PaperNav } from './paper-nav';
import { PaperScopeCard } from './paper-scope-card';

/** /admin/papers/automation — AI budget, emergency stop and per-stage replenishment. */
@Component({
  selector: 'app-admin-paper-automation',
  imports: [Button, Icon, Skeleton, StateMessage, PaperNav, PaperBudget, PaperScopeCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-paper-automation.html',
  styleUrl: './admin-paper-automation.scss',
})
export class AdminPaperAutomationPage {
  private readonly api = inject(PaperApi);
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly superAdmin = computed(() => isSuper(accessOf(this.auth)));
  protected readonly config = loader(computed(() => true), () => this.api.config());

  protected readonly autoOn = computed(() => {
    const s = this.config.state();
    return s.status === 'ok' ? s.data.scopes.filter((x) => x.config.autoPublish).length : 0;
  });

  /** Inline editors / confirmations (Super Admin only). */
  protected readonly editBudget = signal(false);
  protected readonly budgetText = signal('');
  protected readonly stopTo = signal<boolean | null>(null);
  protected readonly saving = signal(false);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);

  protected readonly budgetValue = computed(() => {
    const v = this.budgetText().trim();
    return /^\d{1,7}$/.test(v) ? Number(v) : null;
  });

  protected startBudget(current: number): void {
    this.budgetText.set(String(current));
    this.message.set(null);
    this.editBudget.set(true);
  }

  protected saveBudget(): void {
    const v = this.budgetValue();
    if (v === null) return;
    this.saveGlobal({ monthlyAiQuestionBudget: v }, () => this.editBudget.set(false));
  }

  protected askStop(on: boolean): void {
    this.message.set(null);
    this.stopTo.set(on);
  }

  protected confirmStop(): void {
    const v = this.stopTo();
    if (v === null) return;
    this.saveGlobal({ autoPublishDisabled: v }, () => this.stopTo.set(null));
  }

  private saveGlobal(body: { autoPublishDisabled?: boolean; monthlyAiQuestionBudget?: number }, done: () => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.message.set(null);
    this.api.saveGlobal(body).subscribe({
      next: () => {
        this.saving.set(false);
        done();
        this.message.set({ text: this.t('admin.saved'), ok: true });
        this.config.reload();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.message.set({ text: this.errorText(e), ok: false });
      },
    });
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected n(v: number): string {
    return this.i18n.number(v);
  }
}
