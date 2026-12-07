import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

/** Category ids from the API mapped to icons (fallback for new ones). */
const CATEGORY_ICONS: Record<string, IconName> = { ssc: 'graduation', banking: 'landmark', bank: 'landmark', railway: 'train' };

@Component({
  selector: 'app-exam-select',
  imports: [RouterLink, Button, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exam-select.html',
  styleUrl: './exam-select.scss',
})
export class ExamSelect {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly categories = loader(signal(true), () => this.catalog.categories());
  protected readonly current = computed(() => this.auth.user()?.targetExamId || null);
  /** Starts at the saved exam; follows it if the user changes elsewhere. */
  protected readonly selected = linkedSignal(() => this.current());
  /** First-time users have nothing to go back to. */
  protected readonly canCancel = computed(() => this.current() !== null);

  protected readonly saving = signal(false);
  private readonly failure = signal<unknown>(null);
  protected readonly error = computed(() => (this.failure() ? this.i18n.apiError(this.failure()) : null));
  protected readonly showPickHint = signal(false);

  protected categoryIcon(id: string): IconName {
    return CATEGORY_ICONS[id.toLowerCase()] ?? 'layers';
  }

  protected save(): void {
    const id = this.selected();
    if (this.saving()) return;
    if (!id) {
      this.showPickHint.set(true);
      return;
    }
    if (id === this.current()) {
      void this.router.navigateByUrl('/');
      return;
    }
    this.saving.set(true);
    this.failure.set(null);
    this.auth.updateTargetExam(id).subscribe({
      next: () => void this.router.navigateByUrl('/'),
      error: (e: unknown) => {
        this.failure.set(e);
        this.saving.set(false);
      },
    });
  }
}
