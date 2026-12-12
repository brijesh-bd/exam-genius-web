import { DOCUMENT } from '@angular/common';
import { ApplicationRef, EnvironmentInjector, Injectable, createComponent, inject } from '@angular/core';

export interface ConfirmText {
  title: string;
  body: string;
  yes: string;
  no: string;
}

/** Asks a Yes / No question in the app's own dialog (loaded on first use). */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly app = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);
  private readonly doc = inject(DOCUMENT);
  private open = false;
  private answer: ((yes: boolean) => void) | null = null;

  /** Closes an open question as "no" (it no longer applies, e.g. the time is over). */
  dismiss(): void {
    this.answer?.(false);
  }

  /** True = yes. A second question while one is open is answered "no". */
  async ask(text: ConfirmText): Promise<boolean> {
    if (this.open) return false;
    this.open = true;
    try {
      const { ConfirmDialog } = await import('./confirm-dialog');
      const hostElement = this.doc.body.appendChild(this.doc.createElement('div'));
      const ref = createComponent(ConfirmDialog, { environmentInjector: this.injector, hostElement });
      ref.setInput('text', text);
      this.app.attachView(ref.hostView);
      return await new Promise<boolean>((resolve) => {
        this.answer = (yes) => {
          this.answer = null;
          ref.destroy();
          hostElement.remove();
          resolve(yes);
        };
        ref.instance.answer.subscribe((yes) => this.answer?.(yes));
      });
    } catch {
      // Offline before the dialog was ever loaded: the browser's own question.
      return globalThis.confirm?.(text.body) ?? true;
    } finally {
      this.open = false;
    }
  }
}
