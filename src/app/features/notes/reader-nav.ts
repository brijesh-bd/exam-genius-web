import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon } from '../../shared/ui/icon';

export interface NavLink {
  commands: unknown[];
  queryParams: Record<string, string | null>;
}

/** Where Previous / Next go: the link, the topic's title, and whether it needs Pro. */
export interface NavTarget {
  link: NavLink;
  title: string;
  locked: boolean;
}

/**
 * Previous / Next for the notes and Quick Revision readers (exam page pane
 * and the full notes page), below the content: small Previous (left) and Next
 * (right) buttons, with the topic's name only in the label and tooltip. Above
 * them the "Mark as read" toggle and, at a chapter's end, "Practice this
 * chapter". `reachedEnd` fires once the bar scrolls into view.
 */
@Component({
  selector: 'app-reader-nav',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="nav" [attr.aria-label]="t('reader.navLabel')">
      @if (read() !== null || practice()) {
        <div class="extras">
          @if (read() !== null) {
            <button type="button" class="btn mark" [class.on]="read()" [attr.aria-pressed]="read()" (click)="readChange.emit(!read())">
              <ui-icon name="check" [size]="16" />{{ t(read() ? 'reader.markedRead' : 'reader.markRead') }}
            </button>
          }
          @if (practice(); as pr) {
            <a class="btn" [routerLink]="pr.commands" [queryParams]="pr.queryParams" [queryParamsHandling]="merge() ? 'merge' : null">
              <ui-icon name="pencil" [size]="16" />{{ t('reader.practiceChapter') }}
            </a>
          }
        </div>
      }
      <div class="row">
        @if (prev(); as p) {
          <a class="btn" [routerLink]="p.link.commands" [queryParams]="p.link.queryParams" [queryParamsHandling]="merge() ? 'merge' : null"
             [attr.aria-label]="t('reader.prevTo', { topic: p.title })" [title]="p.title">
            <ui-icon name="arrowLeft" [size]="16" />{{ t('reader.prev') }}
          </a>
        }
        @if (next(); as n) {
          <a class="btn next" [routerLink]="n.link.commands" [queryParams]="n.link.queryParams" [queryParamsHandling]="merge() ? 'merge' : null"
             [attr.aria-label]="t('reader.nextTo', { topic: n.title })" [title]="n.title" (click)="nextClicked.emit()">
            @if (n.locked) { <ui-icon name="lock" [size]="14" /> }
            {{ t('reader.next') }}<ui-icon class="flip" name="arrowLeft" [size]="16" />
          </a>
        }
      </div>
    </nav>
  `,
  styles: `
    :host { display: block; }
    .nav { display: flex; flex-direction: column; gap: var(--space-3); padding-top: var(--space-4); border-top: 1px solid var(--color-border); }
    .extras { display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: center; }
    .row { display: flex; gap: var(--space-2); align-items: center; justify-content: space-between; }
    .btn {
      display: inline-flex; gap: var(--space-1); align-items: center; min-height: 40px; padding: 0 var(--space-3);
      font: inherit; font-size: var(--fs-sm); font-weight: 600; color: var(--color-text-muted); text-decoration: none;
      background: transparent; border: 1px solid var(--color-border-strong); border-radius: var(--radius-md); cursor: pointer;
    }
    .btn:hover { color: var(--color-primary); border-color: var(--color-primary); }
    /* On the right even when there is no Previous. */
    .next { margin-inline-start: auto; }
    .flip { transform: scaleX(-1); }
    .mark.on { color: var(--color-success-ink); background: var(--color-success-soft); border-color: transparent; }
    .btn:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  `,
})
export class ReaderNav {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly prev = input<NavTarget | null>(null);
  readonly next = input<NavTarget | null>(null);
  /** "Practice this chapter" (at the end of a chapter). */
  readonly practice = input<NavLink | null>(null);
  /** Links only change the query (?read=) of the current page. */
  readonly merge = input(false);
  /** Read state for the "Mark as read" toggle; null = no toggle. */
  readonly read = input<boolean | null>(null);

  readonly readChange = output<boolean>();
  readonly nextClicked = output<void>();
  /** The bar scrolled into view: the student reached the end. */
  readonly reachedEnd = output<void>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) this.reachedEnd.emit();
      }, { threshold: 0.5 });
      io.observe(host);
      destroy.onDestroy(() => io.disconnect());
    });
  }
}
