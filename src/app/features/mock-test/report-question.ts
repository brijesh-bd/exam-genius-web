import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { REPORT_REASONS, ReportReason } from '../../core/api/learn.models';
import { LearnApi } from '../../core/api/learn.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';

/** "Report question" tool for the mock exam: pick a reason, sent for admin review. */
@Component({
  selector: 'app-report-question',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="tool" [attr.aria-expanded]="open()" [attr.aria-controls]="'report-' + questionId()"
            [disabled]="disabled()" (click)="toggle()">
      <ui-icon name="flag" [size]="16" />{{ t('report.title') }}
    </button>
    @if (open()) {
      <div class="panel" [id]="'report-' + questionId()" role="group" [attr.aria-label]="t('report.title')">
        @for (r of reasons; track r) {
          <button type="button" class="reason" [disabled]="sending()" (click)="send(r)">{{ t(key(r)) }}</button>
        }
        <button type="button" class="cancel" (click)="open.set(false)">{{ t('report.cancel') }}</button>
      </div>
    }
    <p class="msg" role="status">{{ message() }}</p>
  `,
  styles: `
    :host { display: contents; }
    .tool {
      display: inline-flex; align-items: center; gap: var(--space-1); min-height: 44px; padding: 0 var(--space-3);
      font: inherit; font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted);
      background: none; border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer;
    }
    .tool:hover:not(:disabled) { color: var(--color-primary); border-color: var(--color-primary); }
    .panel {
      display: flex; flex-direction: column; gap: var(--space-1); width: 100%; padding: var(--space-2);
      background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md);
    }
    .reason, .cancel {
      min-height: 44px; padding: 0 var(--space-3); font: inherit; text-align: start; color: var(--color-text);
      background: var(--color-surface); border: 1px solid transparent; border-radius: var(--radius-sm); cursor: pointer;
    }
    .reason:hover { border-color: var(--color-primary); }
    .cancel { align-self: flex-end; color: var(--color-text-muted); background: none; }
    .msg { width: 100%; margin: 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
    .msg:empty { display: none; }
  `,
})
export class ReportQuestion {
  private readonly api = inject(LearnApi);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly reasons = REPORT_REASONS;

  readonly sessionId = input.required<string>();
  readonly questionId = input.required<string>();
  readonly disabled = input(false);

  protected readonly open = signal(false);
  protected readonly sending = signal(false);
  protected readonly message = signal('');

  protected key(r: ReportReason): I18nKey {
    return `report.${r}` as I18nKey;
  }

  protected toggle(): void {
    this.open.update((v) => !v);
    this.message.set('');
  }

  protected send(reason: ReportReason): void {
    this.sending.set(true);
    this.api.report(this.sessionId(), this.questionId(), reason).subscribe({
      next: () => {
        this.sending.set(false);
        this.open.set(false);
        this.message.set(this.t('report.sent'));
      },
      error: (e: unknown) => {
        this.sending.set(false);
        this.message.set(this.i18n.apiError(e));
      },
    });
  }
}
