import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { SavedKind } from '../../core/api/content.models';
import { ContentApi } from '../../core/api/content.service';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { Icon } from '../../shared/ui/icon';

/** Bookmark button: saves the item to the student's library (POST /library/saved, idempotent). */
@Component({
  selector: 'app-save-to-library',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="save" [class.on]="saved()" [disabled]="busy()" [attr.aria-pressed]="saved()"
            [attr.aria-label]="t('saved.save')" [title]="t('saved.save')" (click)="save()">
      <ui-icon name="bookmark" [size]="18" />
      <span>{{ t(saved() ? 'saved.done' : 'saved.save') }}</span>
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .save {
      display: inline-flex; gap: var(--space-2); align-items: center; min-height: 44px; padding: 0 var(--space-3);
      font: inherit; font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer;
    }
    .save:hover:not(:disabled) { color: var(--color-primary); border-color: var(--color-primary); }
    .save.on { color: var(--color-primary); background: var(--color-primary-soft); border-color: var(--color-primary); }
    .save:disabled { cursor: default; }
  `,
})
export class SaveToLibrary {
  private readonly api = inject(ContentApi);
  private readonly toasts = inject(ToastService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly kind = input.required<SavedKind>();
  readonly refId = input.required<string>();
  readonly title = input.required<string>();
  readonly examId = input<string>();
  readonly nodeId = input<string>();

  protected readonly saved = signal(false);
  protected readonly busy = signal(false);

  protected save(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.api
      .save({
        kind: this.kind(),
        refId: this.refId(),
        title: this.title(),
        ...(this.examId() ? { examId: this.examId() } : {}),
        ...(this.nodeId() ? { nodeId: this.nodeId() } : {}),
      })
      .subscribe({
        next: () => {
          this.saved.set(true);
          this.busy.set(false);
          this.toasts.show(this.t('saved.toast'), { label: this.t('saved.view'), link: '/library' });
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.toasts.show(this.i18n.apiError(e));
        },
      });
  }
}
