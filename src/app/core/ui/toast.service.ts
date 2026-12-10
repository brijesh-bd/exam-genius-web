import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  text: string;
  /** Optional in-app link shown after the text (e.g. "देखें" → /library). */
  action?: { label: string; link: string };
}

/** App-wide toasts (one at a time); shown by <ui-toast-host> in the app shell. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly current = signal<Toast | null>(null);

  show(text: string, action?: Toast['action'], ms = 4000): void {
    const toast: Toast = { id: ++this.seq, text, action };
    this.current.set(toast);
    setTimeout(() => {
      if (this.current()?.id === toast.id) this.current.set(null);
    }, ms);
  }

  dismiss(): void {
    this.current.set(null);
  }
}
