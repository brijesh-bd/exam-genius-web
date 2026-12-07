import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { PaperScope, ScopeConfig } from '../../core/api/paper.models';
import { PaperApi } from '../../core/api/paper.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { adminErrorKey } from './admin-logic';
import { clampConfig, jobStatusKey, jobTone, sameConfig } from './paper-logic';

type NumField = 'targetInventory' | 'minInventory' | 'batchSize';

/** One exam stage + language: inventory, replenishment, AI top-up and auto-publish. */
@Component({
  selector: 'app-paper-scope-card',
  imports: [Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paper-scope-card.html',
  styleUrl: './paper-scope-card.scss',
})
export class PaperScopeCard {
  readonly scope = input.required<PaperScope>();
  readonly superAdmin = input(false);
  readonly saved = output<void>();

  private readonly api = inject(PaperApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly jobTone = jobTone;

  protected readonly draft = signal<ScopeConfig | null>(null);
  protected readonly confirmAuto = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);

  protected readonly config = computed(() => this.draft() ?? this.scope().config);
  protected readonly dirty = computed(() => !sameConfig(this.config(), this.scope().config));

  protected readonly steppers: { field: NumField; label: I18nKey }[] = [
    { field: 'targetInventory', label: 'paper.target' },
    { field: 'minInventory', label: 'paper.minimum' },
    { field: 'batchSize', label: 'paper.batch' },
  ];

  constructor() {
    // Fresh server data replaces the draft only when nothing is being edited.
    effect(() => {
      this.scope();
      untracked(() => {
        if (!this.dirty()) this.draft.set(null);
      });
    });
  }

  protected count(status: string): number {
    return this.scope().inventory[status] ?? 0;
  }

  protected min(f: NumField): number {
    return f === 'minInventory' ? 0 : 1;
  }

  protected max(f: NumField): number {
    return f === 'targetInventory' ? 100 : f === 'minInventory' ? this.config().targetInventory : 10;
  }

  protected step(f: NumField, by: number): void {
    this.edit({ [f]: this.config()[f] + by });
  }

  protected edit(patch: Partial<ScopeConfig>): void {
    this.message.set(null);
    this.draft.set(clampConfig({ ...this.config(), ...patch }));
  }

  /** Turning auto-publish on needs a second confirmation; off is immediate. */
  protected toggleAuto(on: boolean): void {
    if (on) this.confirmAuto.set(true);
    else this.edit({ autoPublish: false });
  }

  protected acceptAuto(): void {
    this.confirmAuto.set(false);
    this.edit({ autoPublish: true });
  }

  protected save(): void {
    if (!this.dirty() || this.saving()) return;
    const s = this.scope();
    const c = this.config();
    this.saving.set(true);
    this.api.saveScope(s.patternId, s.language, c, this.superAdmin() && c.autoPublish !== s.config.autoPublish).subscribe({
      next: () => {
        this.saving.set(false);
        this.message.set({ text: this.t('admin.saved'), ok: true });
        this.saved.emit();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        const key = adminErrorKey(apiErrorCode(e));
        this.message.set({ text: key ? this.t(key) : this.i18n.apiError(e), ok: false });
      },
    });
  }

  protected jobLabel(s: string): string {
    const k = jobStatusKey(s);
    return this.t('paper.activeJob', { status: k ? this.t(k) : s });
  }

  protected n(v: number): string {
    return this.i18n.number(v);
  }
}
