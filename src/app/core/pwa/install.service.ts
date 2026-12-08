import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

/** Chrome/Edge/Android's install offer (not yet in TypeScript's DOM types). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Lets people install the web app on their phone or computer. */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly win = inject(DOCUMENT).defaultView;
  private readonly deferred = signal<BeforeInstallPromptEvent | null>(null);
  private readonly installed = signal(this.isStandalone());

  /** iPhone/iPad Safari has no install offer; people add it from the Share menu. */
  readonly isIos = /iphone|ipad|ipod/i.test(this.win?.navigator.userAgent ?? '');

  /** Show the button until the app is installed (without an offer it explains the browser-menu steps). */
  readonly canInstall = computed(() => !this.installed());

  constructor() {
    this.win?.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // keep the offer for our own button
      this.deferred.set(e as BeforeInstallPromptEvent);
    });
    this.win?.addEventListener('appinstalled', () => {
      this.installed.set(true);
      this.deferred.set(null);
    });
  }

  /** Opens the browser's install dialog. Resolves false on iOS (show the Share hint instead). */
  async install(): Promise<boolean> {
    const e = this.deferred();
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    this.deferred.set(null); // an offer can be used only once
    if (outcome === 'accepted') this.installed.set(true);
    return true;
  }

  private isStandalone(): boolean {
    const nav = this.win?.navigator as (Navigator & { standalone?: boolean }) | undefined;
    return !!this.win?.matchMedia('(display-mode: standalone)').matches || nav?.standalone === true;
  }
}
