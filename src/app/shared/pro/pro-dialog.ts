import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../ui/icon';
import { ProUpsell } from './pro-upsell';

/** Opens the "unlocks with Pro" dialog from anywhere (locked rows and buttons). */
@Injectable({ providedIn: 'root' })
export class ProPrompt {
  /** null = closed; 'chapter' = locked chapter; 'full' = the free full-length test was used. */
  readonly open = signal<'chapter' | 'full' | null>(null);

  show(kind: 'chapter' | 'full' = 'chapter'): void {
    this.open.set(kind);
  }

  close(): void {
    this.open.set(null);
  }
}

/**
 * The upgrade dialog (one per app, in the shell). A modal <dialog>: Escape and
 * a click outside the panel close it; focus returns to the opener.
 */
@Component({
  selector: 'app-pro-dialog',
  imports: [Icon, ProUpsell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg class="dlg" aria-labelledby="pro-dialog-title" (close)="prompt.close()" (click)="backdrop($event)">
      @if (prompt.open(); as kind) {
        <div class="panel">
          <button type="button" class="x" [attr.aria-label]="t('common.close')" (click)="prompt.close()">
            <ui-icon name="x" [size]="20" />
          </button>
          <app-pro-upsell [flat]="true" [full]="kind === 'full'" headingId="pro-dialog-title" (upgrade)="prompt.close()" />
        </div>
      }
    </dialog>
  `,
  styles: `
    .dlg {
      width: min(440px, calc(100vw - 2 * var(--space-4)));
      padding: 0; color: var(--color-text);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
      box-shadow: 0 24px 60px rgb(0 0 0 / 0.25);
    }
    .dlg::backdrop { background: rgb(15 23 42 / 0.45); }
    .panel { position: relative; padding: var(--space-6) var(--space-5) var(--space-5); }
    .x {
      position: absolute; top: var(--space-2); inset-inline-end: var(--space-2);
      display: grid; place-items: center; width: 44px; height: 44px;
      color: var(--color-text-muted); background: none; border: 0; border-radius: var(--radius-full); cursor: pointer;
    }
    .x:hover { color: var(--color-text); background: var(--color-bg); }
    /* Phones: a bottom sheet. */
    @media (max-width: 599.98px) {
      .dlg { width: 100vw; max-width: 100vw; margin: auto 0 0; border-radius: var(--radius-lg) var(--radius-lg) 0 0; }
    }
  `,
})
export class ProDialog {
  protected readonly prompt = inject(ProPrompt);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      const open = this.prompt.open() !== null;
      if (open && !d.open) d.showModal();
      else if (!open && d.open) d.close();
    });
  }

  /** A click on the dialog element itself (not the panel) is a click on the backdrop. */
  protected backdrop(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement) this.prompt.close();
  }
}
